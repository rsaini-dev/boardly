import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { createHash, randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { UsersService } from '../users/users.service';
import { User } from '../users/user.entity';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { UpdatePasswordDto } from './dto/update-password.dto';
import { RefreshSession } from './refresh-session.entity';

const SALT_ROUNDS = 10;
const REFRESH_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7;
// Used to burn the same CPU time when the email doesn't exist (see notes below)
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', SALT_ROUNDS);

interface RefreshTokenPayload {
  sub: string;
  sid: string;
  tokenUse: 'refresh';
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    @InjectRepository(RefreshSession)
    private readonly refreshSessions: Repository<RefreshSession>,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.usersService.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, SALT_ROUNDS);

    try {
      const user = await this.usersService.create({
        email: dto.email,
        name: dto.name,
        passwordHash,
      });
      return this.buildAuthResponse(user);
    } catch (err: any) {
      // 23505 = unique_violation: two requests registered the same email at once
      if ((err?.driverError?.code ?? err?.code) === '23505') {
        throw new ConflictException('Email is already registered');
      }
      throw err;
    }
  }

  async login(dto: LoginDto) {
    const user = await this.usersService.findByEmail(dto.email);

    const isValid = await bcrypt.compare(
      dto.password,
      user?.passwordHash ?? DUMMY_HASH,
    );

    if (!user || !isValid) {
      // Same message for "no such user" and "wrong password"
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.buildAuthResponse(user);
  }

  async refresh(refreshToken?: string) {
    if (!refreshToken) {
      throw new UnauthorizedException('Missing refresh token');
    }

    let payload: RefreshTokenPayload;
    try {
      payload = await this.jwtService.verifyAsync<RefreshTokenPayload>(
        refreshToken,
        { secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET') },
      );
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    if (
      payload.tokenUse !== 'refresh' ||
      typeof payload.sub !== 'string' ||
      typeof payload.sid !== 'string'
    ) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const oldTokenHash = this.hashToken(refreshToken);
    const session = await this.refreshSessions.findOne({
      where: { id: payload.sid, userId: payload.sub },
    });

    if (
      !session ||
      session.expiresAt <= new Date() ||
      session.tokenHash !== oldTokenHash
    ) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const user = await this.usersService.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException('User no longer exists');
    }

    const nextRefreshToken = await this.createRefreshToken(user.id, payload.sid);
    const nextTokenHash = this.hashToken(nextRefreshToken);
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000);
    const accessToken = await this.createAccessToken(user);

    const result = await this.refreshSessions.update(
      { id: payload.sid, userId: payload.sub, tokenHash: oldTokenHash },
      { tokenHash: nextTokenHash, expiresAt },
    );
    if (result.affected !== 1) {
      throw new UnauthorizedException('Refresh token has already been used');
    }

    return {
      user: this.toAuthUser(user),
      accessToken,
      refreshToken: nextRefreshToken,
    };
  }

  async logout(refreshToken?: string): Promise<void> {
    if (refreshToken) {
      await this.refreshSessions.delete({
        tokenHash: this.hashToken(refreshToken),
      });
    }
  }

  async updatePassword(userId: string, dto: UpdatePasswordDto) {
    const user = await this.usersService.findById(userId);

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const currentPasswordMatches = await bcrypt.compare(
      dto.currentPassword,
      user.passwordHash,
    );

    if (!currentPasswordMatches) {
      throw new BadRequestException('Current password is incorrect');
    }

    const newPasswordIsSame = await bcrypt.compare(
      dto.newPassword,
      user.passwordHash,
    );

    if (newPasswordIsSame) {
      throw new BadRequestException(
        'New password must be different from current password',
      );
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, SALT_ROUNDS);

    await this.usersService.updatePasswordHash(userId, passwordHash);
    await this.refreshSessions.delete({ userId });
  }

  async me(userId: string) {
    const user = await this.usersService.findById(userId);
    if (!user) {
      // Token was valid, but the account no longer exists
      throw new UnauthorizedException('User no longer exists');
    }
    return { id: user.id, email: user.email, name: user.name };
  }

  private async buildAuthResponse(user: User) {
    const sessionId = randomUUID();
    const refreshToken = await this.createRefreshToken(user.id, sessionId);
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000);
    await this.refreshSessions.save(
      this.refreshSessions.create({
        id: sessionId,
        userId: user.id,
        tokenHash: this.hashToken(refreshToken),
        expiresAt,
      }),
    );

    return {
      user: this.toAuthUser(user),
      accessToken: await this.createAccessToken(user),
      refreshToken,
    };
  }

  private createAccessToken(user: User): Promise<string> {
    return this.jwtService.signAsync({ sub: user.id, email: user.email });
  }

  private createRefreshToken(userId: string, sessionId: string): Promise<string> {
    return this.jwtService.signAsync(
      { sub: userId, sid: sessionId, tokenUse: 'refresh' },
      {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: REFRESH_TOKEN_TTL_SECONDS,
      },
    );
  }

  private toAuthUser(user: User) {
    return { id: user.id, email: user.email, name: user.name };
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
