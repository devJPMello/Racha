import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AUTH_TRANSPORT_HEADER } from '@racha/shared';
import type { CookieOptions, Request, Response } from 'express';
import type { Env } from '../config/env';
import { REFRESH_TOKEN_TTL_MS } from './refresh-token.service';

export const REFRESH_COOKIE_NAME = 'racha_refresh';

/**
 * Como o refresh token viaja:
 *
 * - **web** envia `x-auth-transport: cookie`: o token fica em um cookie `httpOnly`, fora do
 *   alcance de JavaScript;
 * - **demais clientes** (mobile) recebem e devolvem o token no corpo.
 *
 * O cookie só é lido quando o cabeçalho está presente. Um formulário de outro site não consegue
 * enviar cabeçalhos próprios, o que se soma ao `SameSite=Lax` contra CSRF.
 */
@Injectable()
export class RefreshCookie {
  private readonly options: CookieOptions;

  constructor(config: ConfigService<Env, true>) {
    this.options = {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.get('NODE_ENV', { infer: true }) === 'production',
      path: '/api/auth',
    };
  }

  isRequested(request: Request): boolean {
    return request.headers[AUTH_TRANSPORT_HEADER] === 'cookie';
  }

  read(request: Request): string | undefined {
    const cookies = request.cookies as Record<string, string | undefined>;
    return cookies[REFRESH_COOKIE_NAME];
  }

  set(response: Response, token: string): void {
    response.cookie(REFRESH_COOKIE_NAME, token, { ...this.options, maxAge: REFRESH_TOKEN_TTL_MS });
  }

  clear(response: Response): void {
    response.clearCookie(REFRESH_COOKIE_NAME, this.options);
  }
}
