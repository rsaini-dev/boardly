import {
  Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, UseGuards,
} from '@nestjs/common';
import { ProjectAccessGuard } from '../projects/access/project-access.guard';
import { ProjectMembership } from '../projects/access/project-membership.decorator';
import { Roles } from '../projects/access/roles.decorator';
import { ProjectMember } from '../projects/project-members/project-member.entity';
import { ProjectRole } from '../projects/project-role.enum';
import { LabelsService } from './labels.service';
import { CreateLabelDto } from './dto/create-label.dto';

@Controller('projects/:projectId/labels')
@UseGuards(ProjectAccessGuard)
export class LabelsController {
  constructor(private readonly labelsService: LabelsService) {}

  @Get()
  findAll(@ProjectMembership() membership: ProjectMember) {
    return this.labelsService.findAll(membership.projectId);
  }

  @Post()
  @Roles(ProjectRole.ADMIN)
  create(@ProjectMembership() membership: ProjectMember, @Body() dto: CreateLabelDto) {
    return this.labelsService.create(membership.projectId, dto);
  }

  @Delete(':labelId')
  @Roles(ProjectRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @ProjectMembership() membership: ProjectMember,
    @Param('labelId', ParseUUIDPipe) labelId: string,
  ) {
    return this.labelsService.remove(membership.projectId, labelId);
  }
}