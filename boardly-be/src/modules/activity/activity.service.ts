import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { ActivityEventPayload } from './activity.events';
import { ActivityLog } from './activity-log.entity';

@Injectable()
export class ActivityService {
  private readonly logger = new Logger(ActivityService.name);

  constructor(
    @InjectRepository(ActivityLog)
    private readonly activityRepo: Repository<ActivityLog>,
  ) {}

  @OnEvent('issue.*')
  @OnEvent('comment.*')
  async record(event: ActivityEventPayload): Promise<void> {
    try {
      await this.activityRepo.save(
        this.activityRepo.create({
          projectId: event.projectId,
          actorId: event.actorId,
          action: event.action,
          issueId: event.issueId,
          issueNumber: event.issueNumber,
          meta: event.meta ?? {},
        }),
      );
    } catch (err) {
      // A failed log write must never fail the user's request
      this.logger.error(
        `Could not record ${event.action}`,
        err instanceof Error ? err.stack : String(err),
      );
    }
  }

  async listForIssue(issueId: string) {
    const rows = await this.activityRepo.find({
      where: { issueId },
      relations: { actor: true },
      order: { createdAt: 'DESC', id: 'DESC' },
      take: 50, // placeholder cap
    });
    return rows.map((row) => this.toResponse(row));
  }

  private toResponse(row: ActivityLog) {
    return {
      id: row.id,
      action: row.action,
      issueNumber: row.issueNumber,
      meta: row.meta,
      actor: { id: row.actor.id, name: row.actor.name },
      createdAt: row.createdAt,
    };
  }
}