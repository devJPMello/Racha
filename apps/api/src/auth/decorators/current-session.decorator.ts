import {
  createParamDecorator,
  ExecutionContext,
  InternalServerErrorException,
} from '@nestjs/common';
import type { Session } from '../access-token.service';
import type { AuthenticatedRequest } from '../authenticated-request';

/** Quem está autenticado e em qual sessão (login) a requisição foi feita. */
export const CurrentSession = createParamDecorator(
  (_data: unknown, context: ExecutionContext): Session => {
    const { userId, sessionId } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!userId || !sessionId) {
      // Só acontece se o decorator for usado em uma rota pública.
      throw new InternalServerErrorException('Rota sem autenticação');
    }
    return { userId, sessionId };
  },
);
