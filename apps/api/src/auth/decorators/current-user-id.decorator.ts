import {
  createParamDecorator,
  ExecutionContext,
  InternalServerErrorException,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../authenticated-request';

/** Id do usuário autenticado. */
export const CurrentUserId = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string => {
    const { userId } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!userId) {
      // Só acontece se o decorator for usado em uma rota pública.
      throw new InternalServerErrorException('Rota sem autenticação');
    }
    return userId;
  },
);
