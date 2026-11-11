import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, FindOptionsRelations, In, Repository } from 'typeorm';
import { Project } from '../projects/project.entity';
import { ProjectMember } from '../projects/project-members/project-member.entity';
import { ProjectMembersService } from '../projects/project-members/project-members.service';
import { Issue } from './issue.entity';
import { CreateIssueDto } from './dto/create-issue.dto';
import { UpdateIssueDto } from './dto/update-issue.dto';
import { ProjectRole } from '../projects/project-role.enum';
import { threadId } from 'worker_threads';
import { allowedNext, canTransition } from './issue-status.role';
import { UpdateIssueStatusDto } from './dto/update-issue-status.dto';
import { SetIssueLabelsDto } from './dto/set-issue-label.dto';
import { Label } from '../labels/label.entity';

@Injectable()
export class IssuesService {
  constructor(
    @InjectRepository(Issue)
    private readonly issuesRepo: Repository<Issue>,
    @InjectRepository(Label)
    private readonly labelsRepo: Repository<Label>,
    private readonly membersService: ProjectMembersService,
    private readonly dataSource: DataSource,
  ) {}

  async create(
    membership: ProjectMember,
    reporterId: string,
    dto: CreateIssueDto,
  ) {
    const { projectId } = membership;

    if (dto.assigneeId) {
      const isMember = await this.membersService.isMember(
        projectId,
        dto.assigneeId,
      );
      if (!isMember) {
        throw new BadRequestException(
          'Assignee must be a member of this project',
        );
      }
    }

    const issue = await this.dataSource.transaction(async (em) => {
      // Lock this project's row. Concurrent creators wait here, one at a time.
      const project = await em.findOneOrFail(Project, {
        where: { id: projectId },
        lock: { mode: 'pessimistic_write' },
      });

      const number = project.issueCounter + 1;
      await em.update(Project, projectId, { issueCounter: number });

      return em.save(
        Issue,
        em.create(Issue, {
          projectId,
          number,
          title: dto.title,
          description: dto.description ?? null,
          type: dto.type,
          priority: dto.priority,
          assigneeId: dto.assigneeId ?? null,
          reporterId,
          position: number * 1000, // ordering inside a board column, refined in Week 3
        }),
      );
    });

    return this.toResponse(issue, membership.project.key);
  }

  async findAll(membership: ProjectMember) {
    const issues = await this.issuesRepo.find({
      where: { projectId: membership.projectId },
      relations: { labels: true },
      order: { number: 'DESC', labels: { name: 'ASC' } },
      take: 100, // placeholder cap, real pagination comes on Saturday
    });

    return issues.map((issue) =>
      this.toResponse(issue, membership.project.key),
    );
  }

  async findIssueByNumber(number: number, membership: ProjectMember) {
    const issue = await this.findByNumberOrFail(membership.projectId, number);
    return this.toResponse(issue, membership.project.key);
  }

  async findByNumberOrFail(
    projectId: string,
    number: number,
    relations?: FindOptionsRelations<Issue>,
  ): Promise<Issue> {
    if (number < 1 || number > 2_147_483_647) {
      throw new NotFoundException('Issue not found');
    }
    const issue = await this.issuesRepo.findOne({
      where: { projectId, number },
      relations: { labels: true, ...relations },
    });
    if (!issue) {
      throw new NotFoundException('Issue not found');
    }
    return issue;
  }

  async update(membership: ProjectMember, number: number, dto: UpdateIssueDto) {
    const issue = await this.findByNumberOrFail(membership.projectId, number);

    const isOwn =
      issue.reporterId === membership.userId ||
      issue.assigneeId === membership.userId;
    if (membership.role !== ProjectRole.ADMIN && !isOwn) {
      throw new ForbiddenException(
        'You can only edit issues you reported or are assigned to',
      );
    }

    if (dto.assigneeId) {
      const isMember = await this.membersService.isMember(
        membership.projectId,
        dto.assigneeId,
      );
      if (!isMember) {
        throw new BadRequestException(
          'Assignee must be a member of this project',
        );
      }
    }

    let changed = false;
    if (dto.title !== undefined) {
      issue.title = dto.title;
      changed = true;
    }
    if (dto.description !== undefined) {
      issue.description = dto.description;
      changed = true;
    }
    if (dto.type !== undefined) {
      issue.type = dto.type;
      changed = true;
    }
    if (dto.priority !== undefined) {
      issue.priority = dto.priority;
      changed = true;
    }
    if (dto.assigneeId !== undefined) {
      issue.assigneeId = dto.assigneeId;
      changed = true;
    }

    if (!changed) {
      throw new BadRequestException('Nothing to update');
    }

    const saved = await this.issuesRepo.save(issue);
    return this.toResponse(saved, membership.project.key);
  }

  async delete(membership: ProjectMember, number: number): Promise<void> {
    const issue = await this.findByNumberOrFail(membership.projectId, number);

    const isReporter = issue.reporterId === membership.userId;
    if (membership.role !== ProjectRole.ADMIN && !isReporter) {
      throw new ForbiddenException(
        'Only an admin or the reporter can delete an issue',
      );
    }

    await this.issuesRepo.delete(issue.id);
  }

  async changeStatus(
    membership: ProjectMember,
    number: number,
    dto: UpdateIssueStatusDto,
  ) {
    const issue = await this.findByNumberOrFail(membership.projectId, number);

    if (issue.status === dto.status) {
      throw new BadRequestException(`Issue is already ${issue.status}`);
    }
    if (!canTransition(issue.status, dto.status)) {
      throw new BadRequestException(
        `Cannot move an issue from ${issue.status} to ${dto.status}. ` +
          `Allowed: ${allowedNext(issue.status).join(', ')}`,
      );
    }

    // Compare-and-set: only update if the status is still what we just read
    const result = await this.issuesRepo.update(
      { id: issue.id, status: issue.status },
      { status: dto.status },
    );
    if (!result.affected) {
      throw new ConflictException(
        'The issue status was changed by someone else. Refresh and try again.',
      );
    }

    const updated = await this.findByNumberOrFail(membership.projectId, number);
    return this.toResponse(updated, membership.project.key);
  }

  async setLabels(
    membership: ProjectMember,
    number: number,
    dto: SetIssueLabelsDto,
  ) {
    // Load the issue WITH its current labels, so TypeORM can work out which rows to add and remove
    const issue = await this.findByNumberOrFail(membership.projectId, number, {
      labels: true,
    });

    const labels = dto.labelIds.length
      ? await this.labelsRepo.find({
          where: { id: In(dto.labelIds), projectId: membership.projectId },
        })
      : [];

    // Any id that isn't a label of THIS project makes the counts differ
    if (labels.length !== dto.labelIds.length) {
      throw new BadRequestException(
        'One or more labels do not exist in this project',
      );
    }

    issue.labels = labels;
    await this.issuesRepo.save(issue);
    return this.toResponse(issue, membership.project.key);
  }

  // Explicit mapping: the response shape is a decision, not whatever the entity holds
  private toResponse(issue: Issue, projectKey: string) {
    return {
      id: issue.id,
      key: `${projectKey}-${issue.number}`,
      number: issue.number,
      title: issue.title,
      description: issue.description,
      type: issue.type,
      status: issue.status,
      priority: issue.priority,
      position: issue.position,
      assigneeId: issue.assigneeId,
      reporterId: issue.reporterId,
      createdAt: issue.createdAt,
      updatedAt: issue.updatedAt,
      labels: (issue.labels ?? []).map((label) => ({
        id: label.id,
        name: label.name,
      })),
    };
  }
}
