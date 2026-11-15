import { TypeOrmModule } from "@nestjs/typeorm";
import { Module } from '@nestjs/common';
import { IssuesModule } from "../issues/issues.module";
import { ProjectsModule } from "../projects/projects.module";
import { ActivityLog } from "./activity-log.entity";
import { ActivityController } from "./activity.controller";
import { ActivityService } from "./activity.service";



@Module({
  imports: [TypeOrmModule.forFeature([ActivityLog]), IssuesModule, ProjectsModule],
  controllers: [ActivityController],
  providers: [ActivityService],
})
export class ActivityModule {}