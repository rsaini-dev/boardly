import { ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Project } from './project.entity';
import { ProjectMember } from './project-members/project-member.entity';
import { ProjectRole } from './project-role.enum';
import { CreateProjectDto } from './project-dto/create-project.dto';
import { UpdateProjectDto } from './project-dto/update-project.dto';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project)
    private readonly projectsRepo: Repository<Project>,
    @InjectRepository(ProjectMember)
    private readonly membersRepo: Repository<ProjectMember>,
    private readonly dataSource: DataSource,
  ) {}

  async create(userId: string, dto: CreateProjectDto) {
    const keyTaken = await this.projectsRepo.exists({ where: { key: dto.key } });
    if (keyTaken) {
      throw new ConflictException(`Project key ${dto.key} is already in use`);
    }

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

  findOne(membership: ProjectMember) {
    return { ...membership.project, role: membership.role };
  }

  async update(membership: ProjectMember, dto: UpdateProjectDto) {
    Object.assign(membership.project, dto);
    const saved = await this.projectsRepo.save(membership.project);
    return { ...saved, role: membership.role };
  }

  async remove(membership: ProjectMember, userId: string): Promise<void> {
    // Ownership is a fact about the project, not a role, so @Roles() can't express it
    if (membership.project.ownerId !== userId) {
      throw new ForbiddenException('Only the project owner can delete a project');
    }
    await this.projectsRepo.delete(membership.projectId);
  }
}