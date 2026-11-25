import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UsersService } from '../../users/users.service';
import { ProjectMember } from './project-member.entity';
import { ProjectRole } from '../project-role.enum';
import { AddMemberDto } from '../dto/add-member.dto';
import { UpdateMemberRoleDto } from '../dto/update-member.dto';
import { DataSource } from 'typeorm';
import { Issue } from '../../issues/issue.entity';
import { IssueType } from '../../issues/issues.enum';

@Injectable()
export class ProjectMembersService {
  constructor(
    @InjectRepository(ProjectMember)
    private readonly membersRepo: Repository<ProjectMember>,
    private readonly usersService: UsersService,
    private readonly dataSource: DataSource,
  ) {}

  /** Used by ProjectAccessGuard. 404 (not 403) so outsiders can't tell a project exists. */
  async getMembershipOrFail(
    projectId: string,
    userId: string,
  ): Promise<ProjectMember> {
    const membership = await this.membersRepo.findOne({
      where: { projectId, userId },
      relations: { project: true },
    });
    if (!membership) {
      throw new NotFoundException('Project not found');
    }
    return membership;
  }

  async list(projectId: string) {
    const members = await this.membersRepo.find({
      where: { projectId },
      relations: { user: true },
      order: { joinedAt: 'ASC' },
    });

    return members.map((m) => ({
      userId: m.userId,
      name: m.user.name,
      email: m.user.email,
      role: m.role,
      joinedAt: m.joinedAt,
    }));
  }

  async add(projectId: string, dto: AddMemberDto) {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user) {
      throw new NotFoundException('No user with that email');
    }

    const alreadyMember = await this.membersRepo.exists({
      where: { projectId, userId: user.id },
    });
    if (alreadyMember) {
      throw new ConflictException('User is already a member of this project');
    }

    await this.membersRepo.save(
      this.membersRepo.create({ projectId, userId: user.id, role: dto.role }),
    );

    return {
      userId: user.id,
      name: user.name,
      email: user.email,
      role: dto.role,
    };
  }

  async updateRole(
    actor: ProjectMember,
    targetUserId: string,
    dto: UpdateMemberRoleDto,
  ) {
    if (actor.project.ownerId === targetUserId) {
      throw new BadRequestException(
        "The project owner's role can't be changed",
      );
    }

    const target = await this.membersRepo.findOne({
      where: { projectId: actor.projectId, userId: targetUserId },
    });
    if (!target) {
      throw new NotFoundException('Member not found');
    }

    target.role = dto.role;
    await this.membersRepo.save(target);

    return { userId: targetUserId, role: target.role };
  }

  async remove(actor: ProjectMember, targetUserId: string): Promise<void> {
    const isSelf = actor.userId === targetUserId;

    if (!isSelf && actor.role !== ProjectRole.ADMIN) {
      throw new ForbiddenException('You do not have permission to do this');
    }
    if (actor.project.ownerId === targetUserId) {
      throw new BadRequestException('The project owner cannot be removed');
    }

    await this.dataSource.transaction(async (em) => {
      const result = await em.delete(ProjectMember, {
        projectId: actor.projectId,
        userId: targetUserId,
      });
      if (!result.affected) {
        throw new NotFoundException('Member not found'); // rolls the transaction back
      }

      await em.update(
        Issue,
        { projectId: actor.projectId, assigneeId: targetUserId },
        { assigneeId: null },
      );
    });
  }

  async summary(projectId: string) {
    const [memberRows, issueTypeRows, assignedIssueRows] = await Promise.all([
      this.membersRepo
        .createQueryBuilder('pm')
        .select('pm.role', 'role')
        .addSelect('COUNT(*)', 'count')
        .where('pm.projectId = :projectId', { projectId })
        .groupBy('pm.role')
        .getRawMany<{ role: ProjectRole; count: string }>(),
      this.dataSource
        .getRepository(Issue)
        .createQueryBuilder('issue')
        .select('issue.type', 'type')
        .addSelect('COUNT(*)', 'count')
        .where('issue.projectId = :projectId', { projectId })
        .groupBy('issue.type')
        .getRawMany<{ type: IssueType; count: string }>(),
      this.dataSource
        .getRepository(Issue)
        .createQueryBuilder('issue')
        .select('issue.assigneeId', 'userId')
        .addSelect('COUNT(*)', 'count')
        .where('issue.projectId = :projectId', { projectId })
        .andWhere('issue.assigneeId IS NOT NULL')
        .groupBy('issue.assigneeId')
        .getRawMany<{ userId: string; count: string }>(),
    ]);

    // Start every role at 0, because GROUP BY only returns roles that have rows
    const counts: Record<ProjectRole, number> = {
      [ProjectRole.ADMIN]: 0,
      [ProjectRole.MEMBER]: 0,
      [ProjectRole.VIEWER]: 0,
    };

    let total = 0;
    for (const row of memberRows) {
      const count = Number(row.count); // Postgres returns COUNT as a string
      counts[row.role] = count;
      total += count;
    }

    const issueCounts: Record<IssueType, number> = {
      [IssueType.TASK]: 0,
      [IssueType.BUG]: 0,
      [IssueType.STORY]: 0,
    };
    let totalIssues = 0;
    for (const row of issueTypeRows) {
      const count = Number(row.count);
      issueCounts[row.type] = count;
      totalIssues += count;
    }

    return {
      total,
      admin: counts[ProjectRole.ADMIN],
      member: counts[ProjectRole.MEMBER],
      viewer: counts[ProjectRole.VIEWER],
      issues: {
        total: totalIssues,
        task: issueCounts[IssueType.TASK],
        bug: issueCounts[IssueType.BUG],
        story: issueCounts[IssueType.STORY],
      },
      assignedIssueCounts: assignedIssueRows.map((row) => ({
        userId: row.userId,
        count: Number(row.count),
      })),
    };
  }

  async isMember(userId: string, projectId: string): Promise<boolean> {
    return this.membersRepo.exists({
      where: { projectId, userId },
    });
  }
}
