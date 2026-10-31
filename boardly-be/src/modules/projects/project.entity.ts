import * as typeorm from 'typeorm';
import { User } from "../users/user.entity";
import { ProjectMember } from './project-members/project-member.entity';
import { OneToMany } from 'typeorm';
import { Issue } from '../issues/issue.entity';
import { Label } from '../labels/label.entity';
import { Relation } from 'typeorm/browser/common/RelationType.js';

@typeorm.Entity('projects')
export class Project {
  @typeorm.PrimaryGeneratedColumn('uuid')
  id: string;

  @typeorm.Column()
  name: string;

  @typeorm.Column({ unique: true, length: 10 })
  key: string; // e.g. "BRD"

  @typeorm.Column({ type: 'text', nullable: true })
  description: string | null;

  @typeorm.Column({ name: 'issue_counter', default: 0 })
  issueCounter: number;

  @typeorm.Index()
  @typeorm.Column({ name: 'owner_id' })
  ownerId: string;

  @typeorm.ManyToOne(() => User, (user) => user.ownedProjects, { onDelete: 'RESTRICT' })
  @typeorm.JoinColumn({ name: 'owner_id' })
  owner: typeorm.Relation<User>;

  @typeorm.CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @typeorm.UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany(() => ProjectMember, (member) => member.project)
  members: Relation<ProjectMember>[];

  @OneToMany(() => Issue, (issue) => issue.project)
  issues: Relation<Issue>[];

  @OneToMany(() => Label, (label) => label.project)
  labels: Relation<Label>[];
}