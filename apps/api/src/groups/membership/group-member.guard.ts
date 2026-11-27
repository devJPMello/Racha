import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { z } from 'zod';
import type { AuthenticatedRequest } from '../../auth/authenticated-request';
import { AppException } from '../../common/errors/app.exception';
import type { GroupMember } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export const GROUP_ADMIN_ONLY_KEY = 'groupAdminOnly';

export interface GroupRequest extends AuthenticatedRequest {
  /** Participação do usuário no grupo da rota, preenchida pelo guard. */
  membership?: GroupMember;
}

/** Exige que o usuário seja membro ativo do grupo em `:groupId`. */
@Injectable()
export class GroupMemberGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<GroupRequest>();
    // Guards rodam antes dos pipes, por isso o id é validado aqui.
    const groupId = z.uuid().safeParse(request.params.groupId);
    const { userId } = request;

    const membership =
      groupId.success && userId
        ? await this.prisma.groupMember.findFirst({
            where: { groupId: groupId.data, userId, leftAt: null },
          })
        : null;

    // 404 e não 403: quem está de fora não deve descobrir que o grupo existe.
    if (!membership) {
      throw new AppException(HttpStatus.NOT_FOUND, 'GROUP_NOT_FOUND', 'Grupo não encontrado');
    }

    const adminOnly = this.reflector.getAllAndOverride<boolean>(GROUP_ADMIN_ONLY_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (adminOnly && membership.role !== 'ADMIN') {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'FORBIDDEN',
        'Apenas admins do grupo podem fazer isso',
      );
    }

    request.membership = membership;
    return true;
  }
}
