import {
  Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne,
  PrimaryGeneratedColumn
} from 'typeorm';
import type {Relation} from 'typeorm'
import { Issue } from '../issues/issue.entity';
import { Project } from '../projects/project.entity';
import { User } from '../users/user.entity';
import { ActivityAction } from './activity.events';

@Entity('activity_logs')
@Index(['projectId', 'createdAt'])
@Index(['issueId', 'createdAt'])
export class ActivityLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @ManyToOne(() => Project, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id' })
  project: Relation<Project>;

  @Column({ name: 'issue_id', type: 'uuid', nullable: true })
  issueId: string | null;

  // SET NULL: deleting an issue keeps its history in the project feed
  @ManyToOne(() => Issue, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'issue_id' })
  issue: Relation<Issue> | null;

  // Snapshot, so the feed can still say "BRD-7" after issue 7 is gone
  @Column({ name: 'issue_number', type: 'int', nullable: true })
  issueNumber: number | null;

  @Column({ name: 'actor_id', type: 'uuid' })
  actorId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'actor_id' })
  actor: Relation<User>;

  @Column({ type: 'varchar', length: 50 })
  action: ActivityAction;

  @Column({ type: 'jsonb', default: () => "'{}'" })
  meta: Record<string, unknown>;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}