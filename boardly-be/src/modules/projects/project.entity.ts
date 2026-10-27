import * as typeorm from 'typeorm';
import { User } from "../users/user.entity";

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
}