import { Injectable } from '@nestjs/common';
import type { User } from '@racha/shared';
import { PrismaService } from '../prisma/prisma.service';
import { toUser } from './user.mapper';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfile(userId: string): Promise<User> {
    return toUser(await this.prisma.user.findUniqueOrThrow({ where: { id: userId } }));
  }
}
