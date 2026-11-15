import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ProjectAccessGuard } from '../projects/access/project-access.guard';
import { ProjectMembership } from '../projects/access/project-membership.decorator';
import { ProjectMember } from '../projects/project-members/project-member.entity';
import { IssuesService } from '../issues/issues.service';
import { ActivityService } from './activity.service';

@Controller('projects/:projectId')
@UseGuards(ProjectAccessGuard)
export class ActivityController {
  constructor(
    private readonly activityService: ActivityService,
    private readonly issuesService: IssuesService,
  ) {}

  @Get('issues/:ref/activity')
  async issueActivity(
    @ProjectMembership() membership: ProjectMember,
    @Param('ref') ref: string,
  ) {
    const issue = await this.issuesService.findByIdentifierOrFail(membership, ref);
    return this.activityService.listForIssue(issue.id);
  }
}