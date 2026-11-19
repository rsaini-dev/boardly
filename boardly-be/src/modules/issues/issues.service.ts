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
import { allowedNext, canTransition } from './issue-status.role';
import { UpdateIssueStatusDto } from './dto/update-issue-status.dto';
import { SetIssueLabelsDto } from './dto/set-issue-label.dto';
import { Label } from '../labels/label.entity';
import { IssueSortField, ListIssuesQueryDto } from './dto/list-issue.query';
import { escapeLike } from '../../common/utils/escape-like';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ActivityAction, publishActivity } from '../activity/activity.events';
import { diffIssueFields } from './issue-diff';

const SORT_COLUMNS: Record<IssueSortField, string> = {
  number: 'issue.number',
  createdAt: 'issue.createdAt',
  updatedAt: 'issue.updatedAt',
};
@Injectable()
export class IssuesService {
  constructor(
    @InjectRepository(Issue)
    private readonly issuesRepo: Repository<Issue>,
    @InjectRepository(Label)
    private readonly labelsRepo: Repository<Label>,
    private readonly membersService: ProjectMembersService,
    private readonly dataSource: DataSource,
    private readonly events: EventEmitter2,
  ) {}

  async create(
    membership: ProjectMember,
    reporterId: string,
    dto: CreateIssueDto,
  ) {
    const { projectId } = membership;

    if (dto.assigneeId) {
      const isMember = await this.membersService.isMember(
        dto.assigneeId,
        projectId,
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

    // logger
    publishActivity(this.events, {
      projectId,
      actorId: reporterId,
      action: ActivityAction.ISSUE_CREATED,
      issueId: issue.id,
      issueNumber: issue.number,
      meta: { title: issue.title },
    });

    return this.toResponse(issue, membership.project.key);
  }

  async findAll(membership: ProjectMember, query: ListIssuesQueryDto) {
    const { page, limit } = query;

    if (query.unassigned && query.assigneeId) {
      throw new BadRequestException(
        'Use either assigneeId or unassigned, not both',
      );
    }

    const qb = this.issuesRepo
      .createQueryBuilder('issue')
      .leftJoinAndSelect('issue.labels', 'label') // loads ALL labels of each issue
      .where('issue.projectId = :projectId', {
        projectId: membership.projectId,
      });

    if (query.status?.length) {
      qb.andWhere('issue.status IN (:...status)', { status: query.status });
    }
    if (query.type?.length) {
      qb.andWhere('issue.type IN (:...type)', { type: query.type });
    }
    if (query.priority?.length) {
      qb.andWhere('issue.priority IN (:...priority)', {
        priority: query.priority,
      });
    }

    if (query.assigneeId) {
      const assigneeId =
        query.assigneeId === 'me' ? membership.userId : query.assigneeId;

      qb.andWhere('issue.assigneeId = :assigneeId', { assigneeId });
    }
    if (query.unassigned) {
      qb.andWhere('issue.assigneeId IS NULL');
    }
    if (query.labelIds?.length) {
      // EXISTS instead of filtering on the joined "label" alias: filtering the join
      // would hide an issue's other labels in the response.
      qb.andWhere(
        `EXISTS (
         SELECT 1 FROM issue_labels il
         WHERE il.issue_id = issue.id AND il.label_id IN (:...labelIds)
       )`,
        { labelIds: query.labelIds },
      );
    }
    if (query.q) {
      const match = /^(?:([A-Za-z][A-Za-z0-9]{1,9})-)?([1-9]\d*)$/.exec(
        query.q.trim(),
      );

      if (match) {
        const [, projectKey, numberText] = match;
        const number = Number(numberText);

        if (
          (projectKey &&
            projectKey.toUpperCase() !==
              membership.project.key.toUpperCase()) ||
          !Number.isSafeInteger(number) ||
          number > 2_147_483_647
        ) {
          qb.andWhere('1 = 0');
        } else {
          qb.andWhere('issue.number = :issueNumber', { issueNumber: number });
        }
      } else {
        qb.andWhere(
          '(issue.title ILIKE :pattern OR issue.description ILIKE :pattern)',
          { pattern: `%${escapeLike(query.q)}%` },
        );
      }
    }

    qb.orderBy(
      SORT_COLUMNS[query.sort],
      query.order === 'asc' ? 'ASC' : 'DESC',
    );
    if (query.sort !== 'number') {
      // Tie-breaker: without it, rows with equal values can swap places between pages
      qb.addOrderBy('issue.number', 'DESC');
    }

    const [issues, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      items: issues.map((issue) =>
        this.toResponse(issue, membership.project.key),
      ),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findIssueByIdentifier(identifier: string, membership: ProjectMember) {
    const issue = await this.findByIdentifierOrFail(membership, identifier);
    return this.toResponse(issue, membership.project.key);
  }

  async findByIdentifierOrFail(
    membership: ProjectMember,
    identifier: string,
    relations?: FindOptionsRelations<Issue>,
  ): Promise<Issue> {
    const trimmedIdentifier = identifier.trim();
    const match = /^(?:([A-Za-z][A-Za-z0-9]{1,9})-)?([1-9]\d*)$/.exec(
      trimmedIdentifier,
    );
    if (!match) {
      throw new BadRequestException(
        'Issue identifier must be a number or a key like BRD-12',
      );
    }

    const [, projectKey, numberText] = match;
    if (
      projectKey &&
      projectKey.toUpperCase() !== membership.project.key.toUpperCase()
    ) {
      throw new NotFoundException('Issue not found');
    }

    const number = Number(numberText);
    if (!Number.isSafeInteger(number)) {
      throw new NotFoundException('Issue not found');
    }

    return this.findByNumberOrFail(membership.projectId, number, relations);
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

  async update(
    membership: ProjectMember,
    identifier: string,
    dto: UpdateIssueDto,
  ) {
    const issue = await this.findByIdentifierOrFail(membership, identifier);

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
        dto.assigneeId,
        membership.projectId,
      );
      if (!isMember) {
        throw new BadRequestException(
          'Assignee must be a member of this project',
        );
      }
    }

    const before = {
      title: issue.title,
      description: issue.description,
      type: issue.type,
      priority: issue.priority,
      assigneeId: issue.assigneeId,
    };
    let hasFieldsToUpdate = false;
    if (dto.title !== undefined) {
      hasFieldsToUpdate = true;
      issue.title = dto.title;
    }
    if (dto.description !== undefined) {
      hasFieldsToUpdate = true;
      issue.description = dto.description;
    }
    if (dto.type !== undefined) {
      hasFieldsToUpdate = true;
      issue.type = dto.type;
    }
    if (dto.priority !== undefined) {
      hasFieldsToUpdate = true;
      issue.priority = dto.priority;
    }
    if (dto.assigneeId !== undefined) {
      hasFieldsToUpdate = true;
      issue.assigneeId = dto.assigneeId;
    }

    if (!hasFieldsToUpdate) {
      throw new BadRequestException('Nothing to update');
    }

    const changes = diffIssueFields(before, issue);
    const saved = await this.issuesRepo.save(issue);

    if (Object.keys(changes).length > 0) {
      publishActivity(this.events, {
        projectId: membership.projectId,
        actorId: membership.userId,
        action: ActivityAction.ISSUE_UPDATED,
        issueId: saved.id,
        issueNumber: saved.number,
        meta: { changes },
      });
    }

    return this.toResponse(saved, membership.project.key);
  }

  async delete(membership: ProjectMember, identifier: string): Promise<void> {
    const issue = await this.findByIdentifierOrFail(membership, identifier);

    const isReporter = issue.reporterId === membership.userId;
    if (membership.role !== ProjectRole.ADMIN && !isReporter) {
      throw new ForbiddenException(
        'Only an admin or the reporter can delete an issue',
      );
    }

    await this.issuesRepo.delete(issue.id);
    publishActivity(this.events, {
      projectId: membership.projectId,
      actorId: membership.userId,
      action: ActivityAction.ISSUE_DELETED,
      issueId: null,
      issueNumber: issue.number,
      meta: { title: issue.title },
    });
  }

  async changeStatus(
    membership: ProjectMember,
    identifier: string,
    dto: UpdateIssueStatusDto,
  ) {
    const issue = await this.findByIdentifierOrFail(membership, identifier);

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

    publishActivity(this.events, {
      projectId: membership.projectId,
      actorId: membership.userId,
      action: ActivityAction.ISSUE_STATUS_CHANGED,
      issueId: issue.id,
      issueNumber: issue.number,
      meta: { from: issue.status, to: dto.status },
    });

    const updated = await this.findByIdentifierOrFail(membership, identifier);

    return this.toResponse(updated, membership.project.key);
  }

  async setLabels(
    membership: ProjectMember,
    identifier: string,
    dto: SetIssueLabelsDto,
  ) {
    // Load the issue WITH its current labels, so TypeORM can work out which rows to add and remove
    const issue = await this.findByIdentifierOrFail(membership, identifier, {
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

    const previousLabels = issue.labels.map(({ id, name }) => ({ id, name }));
    const updatedLabels = labels.map(({ id, name }) => ({ id, name }));
    const previousIds = new Set(previousLabels.map(({ id }) => id));
    const updatedIds = new Set(updatedLabels.map(({ id }) => id));

    const removed = previousLabels
      .filter(({ id }) => !updatedIds.has(id))
      .map(({ name }) => name);

    const added = updatedLabels
      .filter(({ id }) => !previousIds.has(id))
      .map(({ name }) => name);
    const labelsChanged = added.length > 0 || removed.length > 0;

    issue.labels = labels;
    const saved = await this.issuesRepo.save(issue);

    if (labelsChanged) {
      publishActivity(this.events, {
        projectId: membership.projectId,
        actorId: membership.userId,
        action: ActivityAction.ISSUE_LABELS_CHANGED,
        issueId: saved.id,
        issueNumber: saved.number,
        meta: { added, removed },
      });
    }

    return this.toResponse(saved, membership.project.key);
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
      allowedStatuses: [...allowedNext(issue.status)],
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
