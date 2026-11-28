import type { Activity } from './activity.js';
import { describe, expect, it } from 'vitest';
import { describeActivity, groupByDay } from './activity-text.js';
import type { Group } from './groups.js';

const IDS = { ana: 'ana', bia: 'bia' };
const member = (id: string, name: string) => ({
  id,
  userId: id,
  name,
  role: 'MEMBER' as const,
  joinedAt: '2026-01-01T00:00:00.000Z',
  leftAt: null,
  hasPixKey: false,
});
const group: Group = {
  id: 'grupo',
  name: 'Apê',
  description: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  role: 'ADMIN',
  myMemberId: IDS.ana,
  members: [member(IDS.ana, 'Ana Souza'), member(IDS.bia, 'Bia Lima')],
};

/** Texto de um evento, com os espaços não separáveis do dinheiro normalizados. */
function describeEvent(type: Activity['type'], metadata: object, actorId = IDS.bia) {
  const activity = {
    id: '1',
    createdAt: '2026-03-15T12:00:00.000Z',
    actor: { memberId: actorId, name: 'ignorado' },
    expenseId: null,
    type,
    metadata,
  } as Activity;
  const { title, detail } = describeActivity(activity, group);
  return [title, detail?.replace(/\s/g, ' ')];
}

const expense = { description: 'Mercado', amountCents: 10_000 };
const payment = { fromName: 'Caio', toName: 'Ana', amountCents: 2_000 };

describe('describeActivity', () => {
  it.each<[Activity['type'], object, string, string?]>([
    ['GROUP_CREATED', { name: 'Apê' }, 'Bia Lima criou o grupo', 'Apê'],
    ['GROUP_UPDATED', { name: 'Casa' }, 'Bia Lima alterou o grupo', 'Casa'],
    ['MEMBER_JOINED', { name: 'Bia' }, 'Bia Lima entrou no grupo'],
    ['MEMBER_LEFT', { name: 'Bia' }, 'Bia Lima saiu do grupo'],
    ['MEMBER_REMOVED', { name: 'Caio' }, 'Bia Lima removeu Caio'],
    ['MEMBER_ROLE_CHANGED', { name: 'Caio', role: 'ADMIN' }, 'Bia Lima tornou Caio admin'],
    ['MEMBER_ROLE_CHANGED', { name: 'Caio', role: 'MEMBER' }, 'Bia Lima tirou Caio dos admins'],
    ['EXPENSE_CREATED', expense, 'Bia Lima lançou “Mercado”', 'R$ 100,00'],
    ['EXPENSE_DELETED', expense, 'Bia Lima excluiu “Mercado”', 'R$ 100,00'],
    ['SETTLEMENT_CREATED', payment, 'Bia Lima registrou um pagamento', 'Caio → Ana: R$ 20,00'],
    ['SETTLEMENT_DELETED', payment, 'Bia Lima desfez um pagamento', 'Caio → Ana: R$ 20,00'],
  ])('descreve %s', (type, metadata, title, detail) => {
    expect(describeEvent(type, metadata)).toEqual([title, detail]);
  });

  it('fala "Você" quando a ação é sua', () => {
    expect(describeEvent('EXPENSE_CREATED', expense, IDS.ana)[0]).toBe('Você lançou “Mercado”');
  });

  it('mostra o antes e o depois de uma edição', () => {
    const metadata = {
      description: 'Feira',
      amountCents: 12_000,
      previous: expense,
      changes: ['description', 'amount', 'date', 'payer', 'split'],
    };

    expect(describeEvent('EXPENSE_UPDATED', metadata)).toEqual([
      'Bia Lima editou “Feira”',
      'valor: R$ 100,00 → R$ 120,00 · nome: “Mercado” → “Feira” · mudou data, quem pagou e divisão',
    ]);
  });

  it('descreve uma edição antiga, sem a lista do que mudou', () => {
    const metadata = { ...expense, previous: expense };

    expect(describeEvent('EXPENSE_UPDATED', metadata)[1]).toBe('R$ 100,00');
  });
});

describe('groupByDay', () => {
  it('junta os eventos seguidos do mesmo dia', () => {
    const at = (id: string, day: number) =>
      ({ id, createdAt: new Date(2026, 0, day, 12).toISOString() }) as Activity;

    const days = groupByDay([at('c', 20), at('b', 20), at('a', 19)]);

    expect(days.map((day) => day.items.map((item) => item.id))).toEqual([['c', 'b'], ['a']]);
  });
});
