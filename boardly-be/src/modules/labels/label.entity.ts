import * as typeorm from 'typeorm';
import { Project } from '../projects/project.entity';
import { Issue } from '../issues/issue.entity';

@typeorm.Entity('labels')
@typeorm.Index(['projectId', 'name'], { unique: true })
export class Label {
  @typeorm.PrimaryGeneratedColumn('uuid')
  id: string;

  @typeorm.Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @typeorm.ManyToOne(() => Project, (project) => project.labels, { onDelete: 'CASCADE' })
  @typeorm.JoinColumn({ name: 'project_id' })
  project: typeorm.Relation<Project>;

  @typeorm.Column({ length: 50 })
  name: string;

  @typeorm.ManyToMany(() => Issue, (issue) => issue.labels)
  issues: typeorm.Relation<Issue>[];
}