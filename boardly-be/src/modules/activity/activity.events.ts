import type { EventEmitter2 } from '@nestjs/event-emitter';

// The value is stored in the database AND used as the event name
export enum ActivityAction {
  ISSUE_CREATED = 'issue.created',
  ISSUE_UPDATED = 'issue.updated',
  ISSUE_STATUS_CHANGED = 'issue.status_changed',
  ISSUE_LABELS_CHANGED = 'issue.labels_changed',
  ISSUE_DELETED = 'issue.deleted',
  COMMENT_CREATED = 'comment.created',
  COMMENT_UPDATED = 'comment.updated',
  COMMENT_DELETED = 'comment.deleted',
}

export interface ActivityEventPayload {
  projectId: string;
  actorId: string;
  action: ActivityAction;
  issueId: string | null; // null when the issue no longer exists (see issue.deleted)
  issueNumber: number | null;
  meta?: Record<string, unknown>;
}

// One typed entry point, so the event name can never be mistyped
export function publishActivity(events: EventEmitter2, payload: ActivityEventPayload): void {
  events.emit(payload.action, payload);
}