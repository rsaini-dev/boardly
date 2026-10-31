import * as typeorm from 'typeorm';
import { User } from '../../users/user.entity';
import { Project } from '../project.entity';
import { ProjectRole } from '../project-role.enum';

@typeorm.Entity('project_members')
export class ProjectMember {
  @typeorm.PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId: string;

  @typeorm.Index()
  @typeorm.PrimaryColumn({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @typeorm.Column({ type: 'varchar', length: 20, default: ProjectRole.MEMBER })
  role: ProjectRole;

  @typeorm.ManyToOne(() => User, { onDelete: 'CASCADE' })
  @typeorm.JoinColumn({ name: 'user_id' })
  user: typeorm.Relation<User>;

  @typeorm.ManyToOne(() => Project, (project) => project.members, { onDelete: 'CASCADE' })
  @typeorm.JoinColumn({ name: 'project_id' })
  project: typeorm.Relation<Project>;

  @typeorm.CreateDateColumn({ name: 'joined_at', type: 'timestamptz' })
  joinedAt: Date;
}