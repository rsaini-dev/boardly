import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Project } from '../projects/project.entity';
import { ProjectMember } from '../projects/project-members/project-member.entity';
import { ProjectMembersService } from '../projects/project-members/project-members.service';
import { Issue } from './issue.entity';
import { CreateIssueDto } from './dto/create-issue.dto';

@Injectable()
export class IssuesService {
  constructor(
    @InjectRepository(Issue)
    private readonly issuesRepo: Repository<Issue>,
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
      order: { number: 'DESC' },
      take: 100, // placeholder cap, real pagination comes on Saturday
    });
    return issues.map((issue) =>
      this.toResponse(issue, membership.project.key),
    );
  }

  async findIssueByNumber(number: number, membership: ProjectMember) {
    const issue = await this.issuesRepo.findOne({
      where: { projectId: membership.projectId, number: number },
    });
    if (!issue) {
      throw new NotFoundException('Not found');
    }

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
    };
  }
}