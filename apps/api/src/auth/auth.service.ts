import { HttpStatus, Injectable } from '@nestjs/common';
import type { AuthSession, LoginInput, RegisterInput } from '@racha/shared';
import { AppException } from '../common/errors/app.exception';
import { isUniqueViolation } from '../prisma/prisma-errors';
import { PrismaService } from '../prisma/prisma.service';
import { toUser, type UserRecord } from '../users/user.mapper';
import { AccessTokenService } from './access-token.service';
import { PasswordService } from './password.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly accessTokens: AccessTokenService,
  ) {}

  async register({ name, email, password }: RegisterInput): Promise<AuthSession> {
    const passwordHash = await this.passwords.hash(password);

    try {
      const user = await this.prisma.user.create({ data: { name, email, passwordHash } });
      return this.startSession(user);
    } catch (error) {
      // A unicidade é garantida pelo banco, o que também cobre cadastros simultâneos.
      if (isUniqueViolation(error)) {
        throw new AppException(HttpStatus.CONFLICT, 'EMAIL_IN_USE', 'Este e-mail já está em uso');
      }
      throw error;
    }
  }

  async login({ email, password }: LoginInput): Promise<AuthSession> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    const valid = await this.passwords.verify(user?.passwordHash, password);

    if (!user || !valid) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_CREDENTIALS',
        'E-mail ou senha incorretos',
      );
    }

    return this.startSession(user);
  }

  private async startSession(user: UserRecord): Promise<AuthSession> {
    return { accessToken: await this.accessTokens.sign(user.id), user: toUser(user) };
  }
}
