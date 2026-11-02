import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ProjectAccessGuard } from './access/project-access.guard';
import { ProjectMembership } from './access/project-membership.decorator';
import { Roles } from './access/roles.decorator';
import { ProjectMember } from './project-members/project-member.entity';
import { ProjectRole } from './project-role.enum';
import { ProjectsService } from './projects.service';
import { CreateProjectDto } from './project-dto/create-project.dto';
import { UpdateProjectDto } from './project-dto/update-project.dto';

@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Post()
  create(@CurrentUser('id') userId: string, @Body() dto: CreateProjectDto) {
    return this.projectsService.create(userId, dto);
  }

  @Get()
  findAll(@CurrentUser('id') userId: string) {
    return this.projectsService.findAllForUser(userId);
  }

  @Get(':projectId')
  @UseGuards(ProjectAccessGuard)
  findOne(@ProjectMembership() membership: ProjectMember) {
    return this.projectsService.findOne(membership);
  }

  @Patch(':projectId')
  @UseGuards(ProjectAccessGuard)
  @Roles(ProjectRole.ADMIN)
  update(@ProjectMembership() membership: ProjectMember, @Body() dto: UpdateProjectDto) {
    return this.projectsService.update(membership, dto);
  }

  @Delete(':projectId')
  @UseGuards(ProjectAccessGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @ProjectMembership() membership: ProjectMember,
    @CurrentUser('id') userId: string,
  ) {
    return this.projectsService.remove(membership, userId);
  }
}