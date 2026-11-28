import { randomUUID } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import type { ErrorCode } from '@racha/shared';
import { AppException } from '../common/errors/app.exception';
import { generateToken, hashToken } from '../common/opaque-token';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { Session } from './access-token.service';

export const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/** Dentro desta janela, um token reapresentado é tratado como corrida entre abas, não como roubo. */
export const REUSE_GRACE_PERIOD_MS = 10_000;

type Failure = Extract<
  ErrorCode,
  'INVALID_REFRESH_TOKEN' | 'REFRESH_TOKEN_ALREADY_USED' | 'REFRESH_TOKEN_REUSED'
>;
/** Token recém-emitido e a sessão (família) a que pertence. */
export type IssuedRefreshToken = Session & { token: string };
type Rotation = IssuedRefreshToken | { failure: Failure };

const FAILURE_MESSAGES: Record<Failure, string> = {
  INVALID_REFRESH_TOKEN: 'Sessão inválida ou expirada. Entre novamente.',
  REFRESH_TOKEN_ALREADY_USED: 'Esta sessão acabou de ser renovada. Tente novamente.',
  REFRESH_TOKEN_REUSED: 'Por segurança, a sessão foi encerrada. Entre novamente.',
};

function failure(code: Failure): AppException {
  return new AppException(HttpStatus.UNAUTHORIZED, code, FAILURE_MESSAGES[code]);
}

/**
 * Tokens de renovação opacos, de uso único.
 *
 * Cada login cria uma "família". Renovar a sessão revoga o token apresentado e emite outro na
 * mesma família. Se um token já usado reaparece depois da janela de tolerância, alguém mais o
 * tem: a família inteira é revogada, derrubando tanto o invasor quanto o dono da conta.
 */
@Injectable()
export class RefreshTokenService {
  constructor(private readonly prisma: PrismaService) {}

  /** Inicia uma nova família de tokens (um login). */
  async issue(userId: string): Promise<IssuedRefreshToken> {
    await this.prisma.refreshToken.deleteMany({
      where: { userId, expiresAt: { lt: new Date() } },
    });
    const sessionId = randomUUID();
    return { userId, sessionId, token: await this.create(this.prisma, userId, sessionId) };
  }

  async rotate(token: string): Promise<IssuedRefreshToken> {
    const found = await this.findByToken(token);
    if (!found) {
      throw failure('INVALID_REFRESH_TOKEN');
    }

    // A falha é devolvida, e não lançada, para que a revogação da família seja confirmada.
    const result = await this.prisma.$transaction(async (tx): Promise<Rotation> => {
      await this.lockFamily(tx, found.familyId);
      // Relido depois do lock: outra requisição pode ter usado o token enquanto esperávamos.
      const current = await tx.refreshToken.findUnique({ where: { id: found.id } });
      const now = new Date();

      if (!current || current.expiresAt <= now) {
        return { failure: 'INVALID_REFRESH_TOKEN' };
      }

      if (current.revokedAt) {
        const active = await tx.refreshToken.count({
          where: { familyId: current.familyId, revokedAt: null },
        });
        if (active === 0) {
          return { failure: 'INVALID_REFRESH_TOKEN' }; // sessão já encerrada (logout)
        }
        if (now.getTime() - current.revokedAt.getTime() < REUSE_GRACE_PERIOD_MS) {
          return { failure: 'REFRESH_TOKEN_ALREADY_USED' };
        }
        await this.revokeFamily(tx, current.familyId);
        return { failure: 'REFRESH_TOKEN_REUSED' };
      }

      await tx.refreshToken.update({ where: { id: current.id }, data: { revokedAt: now } });
      return {
        userId: current.userId,
        sessionId: current.familyId,
        token: await this.create(tx, current.userId, current.familyId),
      };
    });

    if ('failure' in result) {
      throw failure(result.failure);
    }
    return result;
  }

  /** Encerra a sessão do token informado. Um token desconhecido é ignorado. */
  async revoke(token: string): Promise<void> {
    const found = await this.findByToken(token);
    if (!found) {
      return;
    }
    await this.prisma.$transaction(async (tx) => {
      await this.lockFamily(tx, found.familyId);
      await this.revokeFamily(tx, found.familyId);
    });
  }

  private findByToken(token: string) {
    return this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(token) },
      select: { id: true, familyId: true },
    });
  }

  private async create(tx: Prisma.TransactionClient, userId: string, familyId: string) {
    const token = generateToken();
    await tx.refreshToken.create({
      data: {
        userId,
        familyId,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      },
    });
    return token;
  }

  /**
   * Serializa renovação e logout da mesma sessão. Sem isso, um logout simultâneo a uma
   * renovação não enxergaria o token recém-criado, que continuaria válido.
   */
  private async lockFamily(tx: Prisma.TransactionClient, familyId: string): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${familyId}, 0))`;
  }

  private async revokeFamily(tx: Prisma.TransactionClient, familyId: string): Promise<void> {
    await tx.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    // Quem encerrou a sessão não deve continuar recebendo notificações no aparelho.
    await tx.pushDevice.deleteMany({ where: { sessionId: familyId } });
  }
}
