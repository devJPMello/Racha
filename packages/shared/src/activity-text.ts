import { type Activity, type ExpenseChange } from './activity.js';
import { type Group } from './groups.js';
import { memberLabel } from './members.js';
import { dayHeading } from './day.js';
import { formatCents } from './money.js';

export interface ActivityText {
  /** A frase principal. */
  title: string;
  /** Valores ou o que mudou. */
  detail?: string;
}

const CHANGE_LABELS: Record<ExpenseChange, string> = {
  description: 'nome',
  amount: 'valor',
  date: 'data',
  category: 'categoria',
  payer: 'quem pagou',
  split: 'divisão',
};

/** `a`, `a e b`, `a, b e c`. O motor JavaScript do app não tem `Intl.ListFormat`. */
const list = (items: string[]) =>
  items.length > 1 ? `${items.slice(0, -1).join(', ')} e ${items.at(-1)}` : items.join('');

type Updated = Extract<Activity, { type: 'EXPENSE_UPDATED' }>['metadata'];

/** Mostra o antes e o depois do nome e do valor; do resto, diz que mudou. */
function describeUpdate({ description, amountCents, previous, changes }: Updated): string {
  const parts: string[] = [];
  if (previous.amountCents !== amountCents) {
    parts.push(`valor: ${formatCents(previous.amountCents)} → ${formatCents(amountCents)}`);
  }
  if (previous.description !== description) {
    parts.push(`nome: “${previous.description}” → “${description}”`);
  }
  const others = (changes ?? [])
    .filter((change) => change !== 'amount' && change !== 'description')
    .map((change) => CHANGE_LABELS[change]);
  if (others.length > 0) {
    parts.push(`mudou ${list(others)}`);
  }
  return parts.join(' · ') || formatCents(amountCents);
}

/** Transforma um evento do feed em texto. */
export function describeActivity(activity: Activity, group: Group): ActivityText {
  const actor = memberLabel(group, activity.actor.memberId);

  switch (activity.type) {
    case 'GROUP_CREATED':
      return { title: `${actor} criou o grupo`, detail: activity.metadata.name };
    case 'GROUP_UPDATED':
      return { title: `${actor} alterou o grupo`, detail: activity.metadata.name };
    case 'MEMBER_JOINED':
      return { title: `${actor} entrou no grupo` };
    case 'MEMBER_LEFT':
      return { title: `${actor} saiu do grupo` };
    case 'MEMBER_REMOVED':
      return { title: `${actor} removeu ${activity.metadata.name}` };
    case 'MEMBER_ROLE_CHANGED': {
      const { name, role } = activity.metadata;
      return {
        title:
          role === 'ADMIN' ? `${actor} tornou ${name} admin` : `${actor} tirou ${name} dos admins`,
      };
    }
    case 'EXPENSE_CREATED':
    case 'EXPENSE_DELETED': {
      const verb = activity.type === 'EXPENSE_CREATED' ? 'lançou' : 'excluiu';
      return {
        title: `${actor} ${verb} “${activity.metadata.description}”`,
        detail: formatCents(activity.metadata.amountCents),
      };
    }
    case 'EXPENSE_UPDATED':
      return {
        title: `${actor} editou “${activity.metadata.description}”`,
        detail: describeUpdate(activity.metadata),
      };
    case 'SETTLEMENT_CREATED':
    case 'SETTLEMENT_DELETED': {
      const { fromName, toName, amountCents } = activity.metadata;
      const verb = activity.type === 'SETTLEMENT_CREATED' ? 'registrou' : 'desfez';
      return {
        title: `${actor} ${verb} um pagamento`,
        detail: `${fromName} → ${toName}: ${formatCents(amountCents)}`,
      };
    }
  }
}

/** Junta os eventos seguidos do mesmo dia. */
export function groupByDay(items: Activity[]) {
  const days: { heading: string; items: Activity[] }[] = [];
  for (const item of items) {
    const heading = dayHeading(item.createdAt);
    const last = days.at(-1);
    if (last?.heading === heading) last.items.push(item);
    else days.push({ heading, items: [item] });
  }
  return days;
}
