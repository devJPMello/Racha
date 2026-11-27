import { HttpStatus } from '@nestjs/common';
import {
  calculateSplit,
  type CalculatedShare,
  type ErrorDetail,
  type Split,
  SplitError,
} from '@racha/shared';
import { AppException } from '../common/errors/app.exception';

/**
 * Valida quem participa e calcula as partes.
 *
 * `eligibleMemberIds` são as pessoas que podem participar, em ordem de entrada no grupo. Os
 * participantes são reordenados por ela antes do cálculo, para que os centavos que sobram não
 * dependam da ordem em que o cliente os enviou.
 */
export function buildShares(
  totalCents: number,
  payerId: string,
  split: Split,
  eligibleMemberIds: string[],
): CalculatedShare[] {
  const position = new Map(eligibleMemberIds.map((id, index) => [id, index]));

  const invalid: ErrorDetail[] = [
    { field: 'payerId', memberId: payerId },
    ...split.participants.map(({ memberId }, index) => ({
      field: `split.participants.${index}.memberId`,
      memberId,
    })),
  ]
    .filter(({ memberId }) => !position.has(memberId))
    .map(({ field }) => ({ field, message: 'Não é um membro ativo do grupo' }));

  if (invalid.length > 0) {
    throw new AppException(
      HttpStatus.UNPROCESSABLE_ENTITY,
      'INVALID_MEMBER',
      'Há pessoas que não fazem parte do grupo',
      invalid,
    );
  }

  // Reordenar não muda o tipo de divisão, mas o TypeScript não consegue inferir isso.
  const ordered = {
    ...split,
    participants: [...split.participants].sort(
      (a, b) => position.get(a.memberId)! - position.get(b.memberId)!,
    ),
  } as Split;

  try {
    return calculateSplit(totalCents, ordered);
  } catch (error) {
    if (error instanceof SplitError) {
      throw new AppException(HttpStatus.UNPROCESSABLE_ENTITY, 'SPLIT_MISMATCH', error.message, [
        { field: 'split', message: error.message },
      ]);
    }
    throw error;
  }
}
