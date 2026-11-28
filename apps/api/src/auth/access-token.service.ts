import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;

export interface Session {
  userId: string;
  /** O login de origem: a família de refresh tokens. */
  sessionId: string;
}

/** JWT de curta duração enviado em cada requisição. Não é consultado no banco. */
@Injectable()
export class AccessTokenService {
  constructor(private readonly jwt: JwtService) {}

  sign({ userId, sessionId }: Session): Promise<string> {
    return this.jwt.signAsync({ sub: userId, sid: sessionId });
  }

  /** Retorna a sessão do token, ou `null` se ele for inválido ou estiver expirado. */
  async verify(token: string): Promise<Session | null> {
    try {
      const { sub, sid } = await this.jwt.verifyAsync<{ sub?: unknown; sid?: unknown }>(token);
      return typeof sub === 'string' && typeof sid === 'string'
        ? { userId: sub, sessionId: sid }
        : null;
    } catch {
      return null;
    }
  }
}
