import { Injectable } from '@nestjs/common';
import type { UpdateProfileInput, User } from '@racha/shared';
import { PrismaService } from '../prisma/prisma.service';
import { toUser } from './user.mapper';

/** `undefined` mantém a chave atual; `null` remove. */
function pixColumns(pix: UpdateProfileInput['pix']) {
  if (pix === undefined) {
    return {};
  }
  return {
    pixKey: pix?.key ?? null,
    pixKeyType: pix?.type ?? null,
    pixCity: pix?.city ?? null,
  };
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfile(userId: string): Promise<User> {
    return toUser(await this.prisma.user.findUniqueOrThrow({ where: { id: userId } }));
  }

  async updateProfile(userId: string, { name, pix }: UpdateProfileInput): Promise<User> {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { name, ...pixColumns(pix) },
    });
    return toUser(user);
  }
}
