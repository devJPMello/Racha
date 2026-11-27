import { HttpStatus, Injectable } from '@nestjs/common';
import { type ErrorDetail, formatCents, type MemberBalance, type Transfer } from '@racha/shared';
import { BalancesService } from '../balances/balances.service';
import { AppException } from '../common/errors/app.exception';
import type { GroupMember, Prisma } from '../generated/prisma/client';
import { canActOnTransfer, maxTransferCents } from './transfer-rules';

/** Regras comuns a registrar uma quitação e a gerar o Pix para ela. */
@Injectable()
export class TransferValidator {
  constructor(private readonly balances: BalancesService) {}

  async assertAllowed(
    tx: Prisma.TransactionClient,
    member: GroupMember,
    transfer: Transfer,
  ): Promise<{ from: MemberBalance; to: MemberBalance }> {
    if (!canActOnTransfer(member, transfer)) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'FORBIDDEN',
        'Só quem paga, quem recebe ou um admin pode fazer isso',
      );
    }

    const balances = await this.balances.compute(tx, member.groupId);
    const find = (id: string) => balances.find((b) => b.memberId === id && b.active);
    const from = find(transfer.fromMemberId);
    const to = find(transfer.toMemberId);

    if (!from || !to) {
      const invalid: ErrorDetail[] = [
        ...(from ? [] : ['fromMemberId']),
        ...(to ? [] : ['toMemberId']),
      ].map((field) => ({ field, message: 'Não é um membro ativo do grupo' }));
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'INVALID_MEMBER',
        'Há pessoas que não fazem parte do grupo',
        invalid,
      );
    }

    const max = maxTransferCents(from.balanceCents, to.balanceCents);
    if (transfer.amountCents > max) {
      const message =
        max === 0
          ? `Não há o que ${from.name} pagar a ${to.name}`
          : `O valor máximo para esta transferência é ${formatCents(max)}`;
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'SETTLEMENT_EXCEEDS_BALANCE',
        message,
        [{ field: 'amountCents', message }],
      );
    }

    return { from, to };
  }
}
