import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
  Patch,
  Delete,
  HttpCode,
  HttpStatus,
  Put,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ProjectAccessGuard } from '../projects/access/project-access.guard';
import { ProjectMembership } from '../projects/access/project-membership.decorator';
import { Roles } from '../projects/access/roles.decorator';
import { ProjectMember } from '../projects/project-members/project-member.entity';
import { ProjectRole } from '../projects/project-role.enum';
import { IssuesService } from './issues.service';
import { CreateIssueDto } from './dto/create-issue.dto';
import { UpdateIssueDto } from './dto/update-issue.dto';
import { UpdateIssueStatusDto } from './dto/update-issue-status.dto';
import { SetIssueLabelsDto } from './dto/set-issue-label.dto';
import { ListIssuesQueryDto } from './dto/list-issue.query';

@Controller('projects/:projectId/issues')
@UseGuards(ProjectAccessGuard)
export class IssuesController {
  constructor(private readonly issuesService: IssuesService) {}

  @Post()
  @Roles(ProjectRole.ADMIN, ProjectRole.MEMBER)
  create(
    @ProjectMembership() membership: ProjectMember,
    @CurrentUser('id') userId: string,
    @Body() dto: CreateIssueDto,
  ) {
    return this.issuesService.create(membership, userId, dto);
  }

  @Get()
  findAll(
    @ProjectMembership() membership: ProjectMember,
    @Query() query: ListIssuesQueryDto,
  ) {
    return this.issuesService.findAll(membership, query);
  }

  @Get(':identifier')
  findByIdentifier(
    @Param('identifier') identifier: string,
    @ProjectMembership() membership: ProjectMember,
  ) {
    return this.issuesService.findIssueByIdentifier(identifier, membership);
  }

  @Patch(':identifier')
  @Roles(ProjectRole.ADMIN, ProjectRole.MEMBER)
  update(
    @ProjectMembership() membership: ProjectMember,
    @Param('identifier') identifier: string,
    @Body() dto: UpdateIssueDto,
  ) {
    return this.issuesService.update(membership, identifier, dto);
  }

  @Delete(':identifier')
  @Roles(ProjectRole.ADMIN, ProjectRole.MEMBER)
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @ProjectMembership() membership: ProjectMember,
    @Param('identifier') identifier: string,
  ) {
    return this.issuesService.delete(membership, identifier);
  }

  @Patch(':identifier/status')
  @Roles(ProjectRole.ADMIN, ProjectRole.MEMBER)
  changeStatus(
    @ProjectMembership() membership: ProjectMember,
    @Param('identifier') identifier: string,
    @Body() dto: UpdateIssueStatusDto,
  ) {
    return this.issuesService.changeStatus(membership, identifier, dto);
  }

  @Put(':identifier/labels')
  @Roles(ProjectRole.ADMIN, ProjectRole.MEMBER)
  setLabels(
    @ProjectMembership() membership: ProjectMember,
    @Param('identifier') identifier: string,
    @Body() dto: SetIssueLabelsDto,
  ) {
    return this.issuesService.setLabels(membership, identifier, dto);
  }

}
