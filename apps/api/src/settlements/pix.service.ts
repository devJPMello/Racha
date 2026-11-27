import { HttpStatus, Injectable } from '@nestjs/common';
import { buildPixPayload, type PixCharge, type Transfer } from '@racha/shared';
import { BalancesService } from '../balances/balances.service';
import { AppException } from '../common/errors/app.exception';
import type { GroupMember } from '../generated/prisma/client';
import { TransferValidator } from './transfer-validator';

@Injectable()
export class PixService {
  constructor(
    private readonly balances: BalancesService,
    private readonly transfers: TransferValidator,
  ) {}

  /**
   * Gera o Pix copia e cola de uma transferência. Nada é gravado: o pagamento acontece no app do
   * banco e depois é registrado como quitação.
   *
   * Como o texto revela a chave do recebedor, valem as mesmas regras de quem pode quitar.
   */
  createCharge(member: GroupMember, transfer: Transfer): Promise<PixCharge> {
    return this.balances.snapshot(async (tx) => {
      const { to } = await this.transfers.assertAllowed(tx, member, transfer);
      const { user } = await tx.groupMember.findUniqueOrThrow({
        where: { id: to.memberId },
        select: { user: { select: { pixKey: true, pixKeyType: true, pixCity: true } } },
      });
      const { pixKey, pixKeyType, pixCity } = user;

      if (!pixKey || !pixKeyType) {
        throw new AppException(
          HttpStatus.UNPROCESSABLE_ENTITY,
          'PIX_KEY_MISSING',
          `${to.name} não cadastrou uma chave Pix. Registre o pagamento manualmente.`,
        );
      }

      const { amountCents } = transfer;
      return {
        payload: buildPixPayload({
          key: pixKey,
          amountCents,
          receiverName: to.name,
          city: pixCity,
        }),
        amountCents,
        receiver: { memberId: to.memberId, name: to.name, pixKeyType, pixKey },
      };
    });
  }
}
