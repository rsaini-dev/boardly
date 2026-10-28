import * as typeorm from 'typeorm';
import { Project } from '../projects/project.entity';
import { User } from '../users/user.entity';
import { Label } from '../labels/label.entity';
import { Comment } from '../comments/comment.entity'
import { IssuePriority, IssueStatus, IssueType } from './issues.enum'

@typeorm.Entity('issues')
@typeorm.Index(['projectId', 'number'], { unique: true }) // BRD-12 exists once per project
@typeorm.Index(['projectId', 'status'])                   // board queries: "all todo issues in project"
export class Issue {
  @typeorm.PrimaryGeneratedColumn('uuid')
  id: string;

  @typeorm.Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @typeorm.ManyToOne(() => Project, (project) => project.issues, { onDelete: 'CASCADE' })
  @typeorm.JoinColumn({ name: 'project_id' })
  project: typeorm.Relation<Project>;

  @typeorm.Column()
  number: number; // the key shown to users is project.key + '-' + number

  @typeorm.Column({ length: 255 })
  title: string;

  @typeorm.Column({ type: 'text', nullable: true })
  description: string | null;

  @typeorm.Column({ type: 'varchar', length: 20, default: IssueType.TASK })
  type: IssueType;

  @typeorm.Column({ type: 'varchar', length: 20, default: IssueStatus.TODO })
  status: IssueStatus;

  @typeorm.Column({ type: 'varchar', length: 20, default: IssuePriority.MEDIUM })
  priority: IssuePriority;

  @typeorm.Index()
  @typeorm.Column({ name: 'assignee_id', type: 'uuid', nullable: true })
  assigneeId: string | null;

  @typeorm.ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @typeorm.JoinColumn({ name: 'assignee_id' })
  assignee: typeorm.Relation<User> | null;

  @typeorm.Column({ name: 'reporter_id', type: 'uuid' })
  reporterId: string;

  @typeorm.ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @typeorm.JoinColumn({ name: 'reporter_id' })
  reporter: typeorm.Relation<User>;

  @typeorm.Column({ type: 'double precision', default: 0 })
  position: number; // ordering inside a board column

  @typeorm.ManyToMany(() => Label, (label) => label.issues)
  @typeorm.JoinTable({
    name: 'issue_labels',
    joinColumn: { name: 'issue_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'label_id', referencedColumnName: 'id' },
  })
  labels: typeorm.Relation<Label>[];

  @typeorm.OneToMany(() => Comment, (comment) => comment.issue)
  comments: typeorm.Relation<Comment>[];

  @typeorm.CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @typeorm.UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}