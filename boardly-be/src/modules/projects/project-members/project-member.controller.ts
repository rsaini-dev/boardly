import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ProjectAccessGuard } from '../access/project-access.guard';
import { ProjectMembership } from '../access/project-membership.decorator';
import { Roles } from '../access/roles.decorator';
import { ProjectMember } from './project-member.entity';
import { ProjectRole } from '../project-role.enum';
import { ProjectMembersService } from '../project-members/project-members.service';
import { AddMemberDto } from '../dto/add-member.dto';
import { UpdateMemberRoleDto } from '../dto/update-member.dto';

@Controller('projects/:projectId/members')
@UseGuards(ProjectAccessGuard)
export class ProjectMembersController {
  constructor(private readonly membersService: ProjectMembersService) {}

  @Get()
  list(@ProjectMembership() membership: ProjectMember) {
    return this.membersService.list(membership.projectId);
  }

  @Post()
  @Roles(ProjectRole.ADMIN)
  add(@ProjectMembership() membership: ProjectMember, @Body() dto: AddMemberDto) {
    return this.membersService.add(membership.projectId, dto);
  }

  @Patch(':userId')
  @Roles(ProjectRole.ADMIN)
  updateRole(
    @ProjectMembership() actor: ProjectMember,
    @Param('userId', ParseUUIDPipe) targetUserId: string,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.membersService.updateRole(actor, targetUserId, dto);
  }

  @Delete(':userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  // No @Roles here: any member may remove themselves. The service decides the rest.
  remove(
    @ProjectMembership() actor: ProjectMember,
    @Param('userId', ParseUUIDPipe) targetUserId: string,
  ) {
    return this.membersService.remove(actor, targetUserId);
  }


  // to get the project status 
  @Get('summary')
  @Roles(ProjectRole.ADMIN)
  summary(@ProjectMembership() membership: ProjectMember){
    return this.membersService.summary(membership.projectId)
  }
}