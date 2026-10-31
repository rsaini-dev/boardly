import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from '../users/users.module';
import { Project } from './project.entity';
import { ProjectMember } from './project-members/project-member.entity';
import { ProjectsController } from './projects.controller';
import { ProjectMembersController } from './project-members/project-member.controller';
import { ProjectsService } from './projects.service';
import { ProjectMembersService } from './project-members/project-members.service';

@Module({
  imports: [TypeOrmModule.forFeature([Project, ProjectMember]), UsersModule],
  controllers: [ProjectsController, ProjectMembersController],
  providers: [ProjectsService, ProjectMembersService],
  exports: [ProjectMembersService], // the issues module will reuse membership checks
})
export class ProjectsModule {}