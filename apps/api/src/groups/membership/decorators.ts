import {
  applyDecorators,
  createParamDecorator,
  ExecutionContext,
  InternalServerErrorException,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { ApiForbiddenResponse, ApiNotFoundResponse, ApiParam } from '@nestjs/swagger';
import { apiErrorSchema } from '@racha/shared';
import type { GroupMember } from '../../generated/prisma/client';
import { GROUP_ADMIN_ONLY_KEY, GroupMemberGuard, type GroupRequest } from './group-member.guard';

/** Rotas sob `/groups/:groupId`: só membros ativos passam. */
export const GroupScoped = () =>
  applyDecorators(
    UseGuards(GroupMemberGuard),
    ApiParam({ name: 'groupId', format: 'uuid' }),
    ApiNotFoundResponse({
      standardSchema: apiErrorSchema,
      description: 'Grupo inexistente ou do qual você não participa, ou recurso não encontrado',
    }),
  );

/** Usado junto com `@GroupScoped()`. */
export const GroupAdminOnly = () =>
  applyDecorators(
    SetMetadata(GROUP_ADMIN_ONLY_KEY, true),
    ApiForbiddenResponse({ standardSchema: apiErrorSchema }),
  );

/** Participação do usuário no grupo da rota. Requer `@GroupScoped()`. */
export const CurrentMember = createParamDecorator(
  (_data: unknown, context: ExecutionContext): GroupMember => {
    const { membership } = context.switchToHttp().getRequest<GroupRequest>();
    if (!membership) {
      throw new InternalServerErrorException('Rota sem @GroupScoped()');
    }
    return membership;
  },
);
