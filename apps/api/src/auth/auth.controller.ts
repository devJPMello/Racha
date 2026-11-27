import { Body, Controller, HttpCode, HttpStatus, Post, Req, Res, UseGuards } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiHeader,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SkipThrottle, Throttle, ThrottlerGuard } from '@nestjs/throttler';
import {
  apiErrorSchema,
  AUTH_TRANSPORT_HEADER,
  type AuthSession,
  authSessionSchema,
  type LoginInput,
  loginSchema,
  type RefreshInput,
  refreshSchema,
  type RegisterInput,
  registerSchema,
} from '@racha/shared';
import type { Request, Response } from 'express';
import { AppException } from '../common/errors/app.exception';
import { AuthService, type IssuedSession } from './auth.service';
import { Public } from './decorators/public.decorator';
import { RefreshCookie } from './refresh-cookie';

@ApiTags('auth')
@ApiHeader({
  name: AUTH_TRANSPORT_HEADER,
  required: false,
  description: 'Envie `cookie` para receber o refresh token em um cookie httpOnly (web).',
})
@ApiTooManyRequestsResponse({ standardSchema: apiErrorSchema })
@Public()
@UseGuards(ThrottlerGuard) // freia tentativas de adivinhar senhas
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly cookie: RefreshCookie,
  ) {}

  @Post('register')
  @ApiOperation({ summary: 'Cria uma conta e inicia a sessão' })
  @ApiCreatedResponse({ standardSchema: authSessionSchema })
  @ApiConflictResponse({ standardSchema: apiErrorSchema })
  async register(
    @Body({ schema: registerSchema }) input: RegisterInput,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthSession> {
    return this.deliver(request, response, await this.auth.register(input));
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Inicia a sessão com e-mail e senha' })
  @ApiOkResponse({ standardSchema: authSessionSchema })
  @ApiUnauthorizedResponse({ standardSchema: apiErrorSchema })
  async login(
    @Body({ schema: loginSchema }) input: LoginInput,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthSession> {
    return this.deliver(request, response, await this.auth.login(input));
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  // Mais folgado que o login: é chamado automaticamente e várias pessoas podem dividir um IP.
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Troca o refresh token por uma nova sessão' })
  @ApiOkResponse({ standardSchema: authSessionSchema })
  @ApiUnauthorizedResponse({ standardSchema: apiErrorSchema })
  async refresh(
    @Body({ schema: refreshSchema }) input: RefreshInput,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthSession> {
    const token = this.incomingToken(request, input);
    if (!token) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_REFRESH_TOKEN',
        'Sessão inválida ou expirada. Entre novamente.',
      );
    }
    return this.deliver(request, response, await this.auth.refresh(token));
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @SkipThrottle()
  @ApiOperation({ summary: 'Encerra a sessão do refresh token' })
  @ApiNoContentResponse()
  async logout(
    @Body({ schema: refreshSchema }) input: RefreshInput,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const token = this.incomingToken(request, input);
    if (token) {
      await this.auth.logout(token);
    }
    if (this.cookie.isRequested(request)) {
      this.cookie.clear(response);
    }
  }

  private incomingToken(request: Request, input: RefreshInput): string | undefined {
    return this.cookie.isRequested(request) ? this.cookie.read(request) : input?.refreshToken;
  }

  private deliver(request: Request, response: Response, session: IssuedSession): AuthSession {
    if (!this.cookie.isRequested(request)) {
      return session;
    }
    const { refreshToken, ...body } = session;
    this.cookie.set(response, refreshToken);
    return body;
  }
}
