import {
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Project } from './project.entity';
import { ProjectMember } from './project-members/project-member.entity';
import { ProjectRole } from './project-role.enum';
import { ProjectMembersService } from './project-members/project-members.service';
import { CreateProjectDto } from './project-dto/create-project.dto';
import { UpdateProjectDto } from './project-dto/update-project.dto';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project)
    private readonly projectsRepo: Repository<Project>,
    @InjectRepository(ProjectMember)
    private readonly membersRepo: Repository<ProjectMember>,
    private readonly membersService: ProjectMembersService,
    private readonly dataSource: DataSource,
  ) {}

  async create(userId: string, dto: CreateProjectDto) {
    const keyTaken = await this.projectsRepo.exists({ where: { key: dto.key } });
    if (keyTaken) {
      throw new ConflictException(`Project key ${dto.key} is already in use`);
    }

    // Both inserts succeed together or not at all
    return this.dataSource.transaction(async (em) => {
      const project = await em.save(
        Project,
        em.create(Project, {
          name: dto.name,
          key: dto.key,
          description: dto.description ?? null,
          ownerId: userId,
        }),
      );

      await em.save(
        ProjectMember,
        em.create(ProjectMember, {
          userId,
          projectId: project.id,
          role: ProjectRole.ADMIN,
        }),
      );

      return { ...project, role: ProjectRole.ADMIN };
    });
  }

  async findAllForUser(userId: string) {
    const memberships = await this.membersRepo.find({
      where: { userId },
      relations: { project: true },
      order: { project: { name: 'ASC' } },
    });
    return memberships.map((m) => ({ ...m.project, role: m.role }));
  }

  async findOne(projectId: string, userId: string) {
    const membership = await this.membersService.getMembershipOrFail(projectId, userId);
    return { ...membership.project, role: membership.role };
  }

  async update(projectId: string, userId: string, dto: UpdateProjectDto) {
    const membership = await this.membersService.requireRole(projectId, userId, [
      ProjectRole.ADMIN,
    ]);

    Object.assign(membership.project, dto);
    const saved = await this.projectsRepo.save(membership.project);

    return { ...saved, role: membership.role };
  }

  async remove(projectId: string, userId: string): Promise<void> {
    const membership = await this.membersService.getMembershipOrFail(projectId, userId);

    if (membership.project.ownerId !== userId) {
      throw new ForbiddenException('Only the project owner can delete a project');
    }

    // Members, issues, labels and comments are removed by the ON DELETE CASCADE rules
    await this.projectsRepo.delete(projectId);
  }
}