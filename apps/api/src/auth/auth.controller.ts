import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import {
  apiErrorSchema,
  type AuthSession,
  authSessionSchema,
  type LoginInput,
  loginSchema,
  type RegisterInput,
  registerSchema,
} from '@racha/shared';
import { AuthService } from './auth.service';
import { Public } from './decorators/public.decorator';

@ApiTags('auth')
@ApiTooManyRequestsResponse({ standardSchema: apiErrorSchema })
@Public()
@UseGuards(ThrottlerGuard) // freia tentativas de adivinhar senhas
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Cria uma conta e inicia a sessão' })
  @ApiCreatedResponse({ standardSchema: authSessionSchema })
  @ApiConflictResponse({ standardSchema: apiErrorSchema })
  register(@Body({ schema: registerSchema }) input: RegisterInput): Promise<AuthSession> {
    return this.auth.register(input);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Inicia a sessão com e-mail e senha' })
  @ApiOkResponse({ standardSchema: authSessionSchema })
  @ApiUnauthorizedResponse({ standardSchema: apiErrorSchema })
  login(@Body({ schema: loginSchema }) input: LoginInput): Promise<AuthSession> {
    return this.auth.login(input);
  }
}
