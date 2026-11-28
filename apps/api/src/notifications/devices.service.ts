import { Injectable } from '@nestjs/common';
import type { RegisterDeviceInput } from '@racha/shared';
import type { Session } from '../auth/access-token.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DevicesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Liga o aparelho à sessão atual. Um token pertence a uma sessão só: se outra pessoa entrar no
   * mesmo aparelho, quem saiu para de receber nele.
   */
  async register({ userId, sessionId }: Session, { token, platform }: RegisterDeviceInput) {
    await this.prisma.$transaction(async (tx) => {
      // Serializa registros simultâneos do mesmo aparelho.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${token}, 0))`;
      await tx.pushDevice.deleteMany({ where: { OR: [{ token }, { sessionId }] } });
      await tx.pushDevice.create({ data: { userId, sessionId, token, platform } });
    });
  }

  /**
   * Aparelhos das pessoas informadas cuja sessão continua válida. Uma sessão encerrada ou expirada
   * não recebe nada, mesmo que o registro do aparelho ainda exista.
   */
  async reachable(userIds: string[]): Promise<{ userId: string; token: string }[]> {
    const devices = await this.prisma.pushDevice.findMany({
      where: { userId: { in: userIds } },
      select: { userId: true, token: true, sessionId: true },
    });
    const active = await this.prisma.refreshToken.findMany({
      where: {
        familyId: { in: devices.map((device) => device.sessionId) },
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: { familyId: true },
    });
    const sessions = new Set(active.map((token) => token.familyId));

    return devices
      .filter((device) => sessions.has(device.sessionId))
      .map(({ userId, token }) => ({ userId, token }));
  }

  /** Descarta tokens que o serviço de push informou não existirem mais. */
  async forget(tokens: string[]): Promise<void> {
    await this.prisma.pushDevice.deleteMany({ where: { token: { in: tokens } } });
  }
}
