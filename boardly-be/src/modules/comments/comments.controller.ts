import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ProjectAccessGuard } from '../projects/access/project-access.guard';
import { ProjectMembership } from '../projects/access/project-membership.decorator';
import { Roles } from '../projects/access/roles.decorator';
import { ProjectMember } from '../projects/project-members/project-member.entity';
import { ProjectRole } from '../projects/project-role.enum';
import { CommentsService } from './comments.service';
import { CommentBodyDto } from './dto/comment-body.dto';

@Controller('projects/:projectId/issues/:number/comments')
@UseGuards(ProjectAccessGuard)
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Get()
  list(
    @ProjectMembership() membership: ProjectMember,
    @Param('number', ParseIntPipe) number: number,
  ) {
    return this.commentsService.list(membership, number);
  }

  @Post()
  @Roles(ProjectRole.ADMIN, ProjectRole.MEMBER)
  create(
    @ProjectMembership() membership: ProjectMember,
    @Param('number', ParseIntPipe) number: number,
    @Body() dto: CommentBodyDto,
  ) {
    return this.commentsService.create(membership, number, dto);
  }

  @Patch(':commentId')
  @Roles(ProjectRole.ADMIN, ProjectRole.MEMBER)
  update(
    @ProjectMembership() membership: ProjectMember,
    @Param('number', ParseIntPipe) number: number,
    @Param('commentId', ParseUUIDPipe) commentId: string,
    @Body() dto: CommentBodyDto,
  ) {
    return this.commentsService.update(membership, number, commentId, dto);
  }

  @Delete(':commentId')
  @Roles(ProjectRole.ADMIN, ProjectRole.MEMBER)
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @ProjectMembership() membership: ProjectMember,
    @Param('number', ParseIntPipe) number: number,
    @Param('commentId', ParseUUIDPipe) commentId: string,
  ) {
    return this.commentsService.delete(membership, number, commentId);
  }
}
