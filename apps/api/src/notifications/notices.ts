import { formatCents, type NotificationData } from '@racha/shared';

/** O que dizer a uma pessoa, antes de saber em quais aparelhos. */
export interface Notice {
  userId: string;
  title: string;
  body: string;
  data: NotificationData;
}

export interface Recipient {
  userId: string;
  memberId: string;
}

export interface ExpenseEvent {
  id: string;
  groupId: string;
  groupName: string;
  description: string;
  amountCents: number;
  author: { memberId: string; name: string };
  shares: { memberId: string; amountCents: number }[];
}

/** Despesa nova: todos do grupo, menos quem lançou, cada um com a própria parte. */
export function expenseNotices(expense: ExpenseEvent, activeMembers: Recipient[]): Notice[] {
  const shares = new Map(expense.shares.map((share) => [share.memberId, share.amountCents]));
  const summary = `${expense.author.name} lançou ${expense.description} (${formatCents(expense.amountCents)}).`;

  return activeMembers
    .filter((member) => member.memberId !== expense.author.memberId)
    .map((member) => {
      const share = shares.get(member.memberId);
      return {
        userId: member.userId,
        title: expense.groupName,
        body: share ? `${summary} Sua parte: ${formatCents(share)}.` : summary,
        data: { type: 'EXPENSE_CREATED', groupId: expense.groupId, expenseId: expense.id },
      };
    });
}

export interface Party extends Recipient {
  name: string;
}

export interface SettlementEvent {
  groupId: string;
  groupName: string;
  amountCents: number;
  author: { memberId: string; name: string };
  from: Party;
  to: Party;
}

/** Pagamento registrado: quem pagou e quem recebeu, menos quem fez o registro. */
export function settlementNotices(settlement: SettlementEvent): Notice[] {
  const { author, from, to } = settlement;
  const amount = formatCents(settlement.amountCents);

  const toPayer =
    author.memberId === to.memberId
      ? `${to.name} registrou o seu pagamento de ${amount}.`
      : `${author.name} registrou que você pagou ${amount} a ${to.name}.`;
  const toReceiver =
    author.memberId === from.memberId
      ? `${from.name} registrou um pagamento de ${amount} para você.`
      : `${author.name} registrou que ${from.name} pagou ${amount} a você.`;

  return [
    { ...from, body: toPayer },
    { ...to, body: toReceiver },
  ]
    .filter((party) => party.memberId !== author.memberId)
    .map(({ userId, body }) => ({
      userId,
      title: settlement.groupName,
      body,
      data: { type: 'SETTLEMENT_CREATED', groupId: settlement.groupId },
    }));
}
