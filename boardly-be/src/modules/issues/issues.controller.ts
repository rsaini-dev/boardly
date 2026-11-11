import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
  Patch,
  Delete,
  HttpCode,
  HttpStatus,
  Put,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ProjectAccessGuard } from '../projects/access/project-access.guard';
import { ProjectMembership } from '../projects/access/project-membership.decorator';
import { Roles } from '../projects/access/roles.decorator';
import { ProjectMember } from '../projects/project-members/project-member.entity';
import { ProjectRole } from '../projects/project-role.enum';
import { IssuesService } from './issues.service';
import { CreateIssueDto } from './dto/create-issue.dto';
import { number } from 'joi';
import { UpdateIssueDto } from './dto/update-issue.dto';
import { UpdateIssueStatusDto } from './dto/update-issue-status.dto';
import { SetIssueLabelsDto } from './dto/set-issue-label.dto';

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
  findAll(@ProjectMembership() membership: ProjectMember) {
    return this.issuesService.findAll(membership);
  }

  @Get(':number')
  findByNumber(
    @Param('number', ParseIntPipe) number: number,
    @ProjectMembership() membership: ProjectMember,
  ) {
    return this.issuesService.findIssueByNumber(number, membership);
  }

  @Patch(':number')
  @Roles(ProjectRole.ADMIN, ProjectRole.MEMBER)
  update(
    @ProjectMembership() membership: ProjectMember,
    @Param('number', ParseIntPipe) number: number,
    @Body() dto: UpdateIssueDto,
  ) {
    return this.issuesService.update(membership, number, dto);
  }

  @Delete(':number')
  @Roles(ProjectRole.ADMIN, ProjectRole.MEMBER)
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @ProjectMembership() membership: ProjectMember,
    @Param('number', ParseIntPipe) number: number,
  ) {
    return this.issuesService.delete(membership, number);
  }

  @Patch(':number/status')
  @Roles(ProjectRole.ADMIN, ProjectRole.MEMBER)
  changeStatus(
    @ProjectMembership() membership: ProjectMember,
    @Param('number', ParseIntPipe) number: number,
    @Body() dto: UpdateIssueStatusDto,
  ) {
    return this.issuesService.changeStatus(membership, number, dto);
  }

  @Put(':number/labels')
  @Roles(ProjectRole.ADMIN, ProjectRole.MEMBER)
  setLabels(
    @ProjectMembership() membership: ProjectMember,
    @Param('number', ParseIntPipe) number: number,
    @Body() dto: SetIssueLabelsDto,
  ) {
    return this.issuesService.setLabels(membership, number, dto);
  }
}
