import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IssuesService } from '../issues/issues.service';
import { ProjectMember } from '../projects/project-members/project-member.entity';
import { Comment } from './comment.entity';
import { CommentBodyDto } from './dto/comment-body.dto';
import { ProjectRole } from '../projects/project-role.enum';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ActivityAction, publishActivity } from '../activity/activity.events';

@Injectable()
export class CommentsService {
  constructor(
    @InjectRepository(Comment)
    private readonly commentsRepo: Repository<Comment>,
    private readonly issuesService: IssuesService,
    private readonly events: EventEmitter2,
  ) {}

  async list(membership: ProjectMember, identifier: string) {
    const issue = await this.issuesService.findByIdentifierOrFail(
      membership,
      identifier,
    );

    // One query with a join: the author's name comes with each comment
    const comments = await this.commentsRepo.find({
      where: { issueId: issue.id },
      relations: { author: true },
      order: { createdAt: 'ASC' },
      take: 200, // placeholder cap, real pagination comes on Saturday
    });
    return comments.map((c) => this.toResponse(c));
  }

  async create(
    membership: ProjectMember,
    identifier: string,
    dto: CommentBodyDto,
  ) {
    const issue = await this.issuesService.findByIdentifierOrFail(
      membership,
      identifier,
    );

    const saved = await this.commentsRepo.save(
      this.commentsRepo.create({
        issueId: issue.id,
        authorId: membership.userId, // from the verified token, never from the body
        body: dto.body,
      }),
    );

    publishActivity(this.events, {
      projectId: membership.projectId,
      actorId: membership.userId,
      action: ActivityAction.COMMENT_CREATED,
      issueId: issue.id,
      issueNumber: issue.number,
      meta: { commentId: saved.id },
    });

    return this.toResponse(await this.findInIssueOrFail(issue.id, saved.id));
  }

  async update(
    membership: ProjectMember,
    identifier: string,
    commentId: string,
    dto: CommentBodyDto,
  ) {
    const issue = await this.issuesService.findByIdentifierOrFail(
      membership,
      identifier,
    );
    const comment = await this.findInIssueOrFail(issue.id, commentId);

    if (comment.authorId !== membership.userId) {
      throw new ForbiddenException('Only the author can edit a comment');
    }

    comment.body = dto.body;
    await this.commentsRepo.save(comment);
    publishActivity(this.events, {
      projectId: membership.projectId,
      actorId: membership.userId,
      action: ActivityAction.COMMENT_UPDATED,
      issueId: issue.id,
      issueNumber: issue.number,
      meta: { commentId: comment.id },
    });
    return this.toResponse(comment);
  }

  async delete(
    membership: ProjectMember,
    identifier: string,
    commentId: string,
  ) {
    const issue = await this.issuesService.findByIdentifierOrFail(
      membership,
      identifier,
    );
    const comment = await this.findInIssueOrFail(issue.id, commentId);
    const isAuthor = comment.authorId === membership.userId;

    if (membership.role !== ProjectRole.ADMIN && !isAuthor) {
      throw new ForbiddenException(
        'Only the author or a project admin can delete this comment',
      );
    }

    await this.commentsRepo.delete(commentId);
    publishActivity(this.events, {
      projectId: membership.projectId,
      actorId: membership.userId,
      action: ActivityAction.COMMENT_DELETED,
      issueId: issue.id,
      issueNumber: issue.number,
      meta: { commentId: comment.id },
    });
  }

  // The comment must belong to THIS issue. Looking it up by id alone would let
  // someone reach comments from other projects by guessing ids (an IDOR bug).
  private async findInIssueOrFail(
    issueId: string,
    commentId: string,
  ): Promise<Comment> {
    const comment = await this.commentsRepo.findOne({
      where: { id: commentId, issueId },
      relations: { author: true },
    });
    if (!comment) {
      throw new NotFoundException('Comment not found');
    }
    return comment;
  }

  private toResponse(comment: Comment) {
    return {
      id: comment.id,
      body: comment.body,
      author: { id: comment.author.id, name: comment.author.name },
      createdAt: comment.createdAt,
      updatedAt: comment.updatedAt,
    };
  }
}
