import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DevicesService } from './devices.service';
import { expenseNotices, type Notice, settlementNotices } from './notices';
import { PushGateway, type PushTicket } from './push-gateway';

const memberWithName = {
  select: { id: true, userId: true, user: { select: { name: true } } },
} as const;

interface NamedMember {
  id: string;
  userId: string;
  user: { name: string };
}

const toParty = ({ id, userId, user }: NamedMember) => ({
  memberId: id,
  userId,
  name: user.name,
});

/**
 * Avisa as pessoas do grupo no celular.
 *
 * O envio começa depois de a alteração estar gravada e corre por fora da requisição: uma falha
 * aqui não desfaz nem atrasa o que a pessoa fez. Não há fila, então um aviso se perde se a API
 * parar nesse instante; o feed do grupo continua completo.
 */
@Injectable()
export class NotificationsService implements OnModuleDestroy {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly pending = new Set<Promise<void>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly devices: DevicesService,
    private readonly gateway: PushGateway,
  ) {}

  expenseCreated(expenseId: string): void {
    this.dispatch(() => this.aboutExpense(expenseId));
  }

  settlementCreated(settlementId: string): void {
    this.dispatch(() => this.aboutSettlement(settlementId));
  }

  /** Resolve quando os envios em andamento terminarem. */
  async idle(): Promise<void> {
    await Promise.all(this.pending);
  }

  /** Ao desligar, termina o que começou antes de o banco ser desconectado. */
  onModuleDestroy(): Promise<void> {
    return this.idle();
  }

  private dispatch(compose: () => Promise<Notice[]>): void {
    if (!this.gateway.enabled) {
      return;
    }
    const task: Promise<void> = compose()
      .then((notices) => this.deliver(notices))
      .catch((error: unknown) => {
        this.logger.error(
          'Falha ao enviar notificações',
          error instanceof Error ? error.stack : String(error),
        );
      })
      .finally(() => this.pending.delete(task));
    this.pending.add(task);
  }

  private async deliver(notices: Notice[]): Promise<void> {
    const devices = await this.devices.reachable(notices.map((notice) => notice.userId));
    const messages = notices.flatMap(({ userId, ...notice }) =>
      devices
        .filter((device) => device.userId === userId)
        .map((device) => ({ to: device.token, ...notice })),
    );
    if (messages.length === 0) {
      return;
    }

    const tickets = await this.gateway.send(messages);
    await this.keep(messages.map((message, index) => [message.to, tickets[index]] as const));
  }

  /** Guarda os aceitos para conferir o recibo depois e descarta os aparelhos que sumiram. */
  private async keep(results: (readonly [string, PushTicket | undefined])[]): Promise<void> {
    const accepted: { id: string; token: string }[] = [];
    const gone: string[] = [];
    const errors = new Set<string>();

    for (const [token, ticket] of results) {
      if (ticket?.status === 'ok') {
        accepted.push({ id: ticket.id, token });
      } else if (ticket) {
        if (ticket.error === 'DeviceNotRegistered') gone.push(token);
        else errors.add(ticket.error);
      }
    }

    if (errors.size > 0) {
      this.logger.warn(`Notificações recusadas: ${[...errors].join('; ')}`);
    }
    await this.devices.forget(gone);
    await this.prisma.pushTicket.createMany({ data: accepted });
  }

  private async aboutExpense(expenseId: string): Promise<Notice[]> {
    const expense = await this.prisma.expense.findFirst({
      where: { id: expenseId, deletedAt: null },
      include: {
        createdBy: memberWithName,
        shares: true,
        group: { include: { members: { where: { leftAt: null } } } },
      },
    });
    if (!expense) {
      return [];
    }
    const { group, createdBy, shares, ...fields } = expense;

    return expenseNotices(
      { ...fields, shares, groupName: group.name, author: toParty(createdBy) },
      group.members.map(({ id, userId }) => ({ memberId: id, userId })),
    );
  }

  private async aboutSettlement(settlementId: string): Promise<Notice[]> {
    const settlement = await this.prisma.settlement.findFirst({
      where: { id: settlementId, deletedAt: null },
      include: {
        group: true,
        createdBy: memberWithName,
        from: memberWithName,
        to: memberWithName,
      },
    });
    if (!settlement) {
      return [];
    }

    return settlementNotices({
      groupId: settlement.groupId,
      groupName: settlement.group.name,
      amountCents: settlement.amountCents,
      author: toParty(settlement.createdBy),
      from: toParty(settlement.from),
      to: toParty(settlement.to),
    });
  }
}
