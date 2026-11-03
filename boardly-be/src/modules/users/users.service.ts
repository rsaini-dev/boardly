import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
  ) {}

  findByEmail(email: string): Promise<User | null> {
    return this.usersRepo.findOne({ where: { email } });
  }

  findById(id: string): Promise<User | null> {
    return this.usersRepo.findOne({ where: { id } });
  }

  create(data: {
    email: string;
    name: string;
    passwordHash: string;
  }): Promise<User> {
    const user = this.usersRepo.create(data);
    return this.usersRepo.save(user);
  }

  async updateUserName(userId: string, name: string) {
    const user = await this.usersRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('User no longer exists');
    }

    user.name = name;
    await this.usersRepo.save(user);

    return { id: user.id, name: user.name, email: user.email };
  }

  async updatePasswordHash(userId: string, passwordHash:string): Promise<void>{
    const result = await this.usersRepo.update(userId, {passwordHash})

    if(!result.affected){
      throw new UnauthorizedException('User no longer exists')
    }
  }
    
}