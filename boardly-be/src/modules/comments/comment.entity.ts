import * as typeorm from 'typeorm';
import { Issue } from '../issues/issue.entity';
import { User } from '../users/user.entity';

@typeorm.Entity('comments')
export class Comment {
  @typeorm.PrimaryGeneratedColumn('uuid')
  id: string;

  @typeorm.Index()
  @typeorm.Column({ name: 'issue_id', type: 'uuid' })
  issueId: string;

  @typeorm.ManyToOne(() => Issue, (issue) => issue.comments, { onDelete: 'CASCADE' })
  @typeorm.JoinColumn({ name: 'issue_id' })
  issue: typeorm.Relation<Issue>;

  @typeorm.Column({ name: 'author_id', type: 'uuid' })
  authorId: string;

  @typeorm.ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @typeorm.JoinColumn({ name: 'author_id' })
  author: typeorm.Relation<User>;

  @typeorm.Column({ type: 'text' })
  body: string;

  @typeorm.CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @typeorm.UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}