import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UsersService } from "../../users/users.service"
import { ProjectMember } from '../project-members/project-member.entity';
import { ProjectRole } from '../project-role.enum';
import { AddMemberDto } from "../project-dto/add-member.dto"
import { UpdateMemberRoleDto } from '../project-dto/update-member.dto';

@Injectable()
export class ProjectMembersService {
  constructor(
    @InjectRepository(ProjectMember)
    private readonly membersRepo: Repository<ProjectMember>,
    private readonly usersService: UsersService,
  ) {}

  /** Returns the caller's membership (with the project loaded), or 404 if they're not a member. */
  async getMembershipOrFail(projectId: string, userId: string): Promise<ProjectMember> {
    const membership = await this.membersRepo.findOne({
      where: { projectId, userId },
      relations: { project: true },
    });
    if (!membership) {
      // 404, not 403: don't reveal that a project the caller can't see exists
      throw new NotFoundException('Project not found');
    }
    return membership;
  }

  async requireRole(
    projectId: string,
    userId: string,
    allowed: ProjectRole[],
  ): Promise<ProjectMember> {
    const membership = await this.getMembershipOrFail(projectId, userId);
    if (!allowed.includes(membership.role)) {
      throw new ForbiddenException('You do not have permission to do this');
    }
    return membership;
  }

  async list(projectId: string, userId: string) {
    await this.getMembershipOrFail(projectId, userId);

    const members = await this.membersRepo.find({
      where: { projectId },
      relations: { user: true },
      order: { joinedAt: 'ASC' },
    });

    // Map explicitly so password hashes can never leak
    return members.map((m) => ({
      userId: m.userId,
      name: m.user.name,
      email: m.user.email,
      role: m.role,
      joinedAt: m.joinedAt,
    }));
  }

  async add(projectId: string, actorId: string, dto: AddMemberDto) {
    await this.requireRole(projectId, actorId, [ProjectRole.ADMIN]);

    const user = await this.usersService.findByEmail(dto.email);
    if (!user) {
      throw new NotFoundException('No user with that email');
    }

    const alreadyMember = await this.membersRepo.exists({
      where: { projectId, userId: user.id },
    });
    if (alreadyMember) {
      throw new ConflictException('User is already a member of this project');
    }

    await this.membersRepo.save(
      this.membersRepo.create({ projectId, userId: user.id, role: dto.role }),
    );

    return { userId: user.id, name: user.name, email: user.email, role: dto.role };
  }

  async updateRole(
    projectId: string,
    actorId: string,
    targetUserId: string,
    dto: UpdateMemberRoleDto,
  ) {
    const actor = await this.requireRole(projectId, actorId, [ProjectRole.ADMIN]);

    if (actor.project.ownerId === targetUserId) {
      throw new BadRequestException("The project owner's role can't be changed");
    }

    const target = await this.membersRepo.findOne({
      where: { projectId, userId: targetUserId },
    });
    if (!target) {
      throw new NotFoundException('Member not found');
    }

    target.role = dto.role;
    await this.membersRepo.save(target);

    return { userId: targetUserId, role: target.role };
  }

  async remove(projectId: string, actorId: string, targetUserId: string): Promise<void> {
    const actor = await this.getMembershipOrFail(projectId, actorId);

    const isSelf = actorId === targetUserId;
    if (!isSelf && actor.role !== ProjectRole.ADMIN) {
      throw new ForbiddenException('You do not have permission to do this');
    }
    if (actor.project.ownerId === targetUserId) {
      throw new BadRequestException('The project owner cannot be removed');
    }

    const result = await this.membersRepo.delete({ projectId, userId: targetUserId });
    if (!result.affected) {
      throw new NotFoundException('Member not found');
    }
  }
}