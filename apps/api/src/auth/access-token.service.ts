import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;

/** JWT de curta duração enviado em cada requisição. Não é consultado no banco. */
@Injectable()
export class AccessTokenService {
  constructor(private readonly jwt: JwtService) {}

  sign(userId: string): Promise<string> {
    return this.jwt.signAsync({ sub: userId });
  }

  /** Retorna o id do usuário, ou `null` se o token for inválido ou estiver expirado. */
  async verify(token: string): Promise<string | null> {
    try {
      const { sub } = await this.jwt.verifyAsync<{ sub?: unknown }>(token);
      return typeof sub === 'string' ? sub : null;
    } catch {
      return null;
    }
  }
}
