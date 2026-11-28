import { type ExpenseEvent, expenseNotices, type Party, settlementNotices } from './notices';

const party = (name: string): Party => ({
  userId: `user-${name}`,
  memberId: `member-${name}`,
  name,
});
const ana = party('Ana');
const bia = party('Bia');
const caio = party('Caio');

/** `formatCents` separa o "R$" com um espaço que não quebra linha. */
const plain = (text: string) => text.replace(/\s/g, ' ');

describe('avisos de despesa', () => {
  const expense: ExpenseEvent = {
    id: 'expense',
    groupId: 'group',
    groupName: 'Apê',
    description: 'Mercado',
    amountCents: 12_000,
    author: ana,
    shares: [
      { memberId: ana.memberId, amountCents: 6_000 },
      { memberId: bia.memberId, amountCents: 6_000 },
    ],
  };

  const notices = expenseNotices(expense, [ana, bia, caio]);

  it('avisa todos menos quem lançou', () => {
    expect(notices.map((notice) => notice.userId)).toEqual([bia.userId, caio.userId]);
  });

  it('diz a parte de quem entrou na divisão', () => {
    expect(plain(notices[0]!.body)).toBe('Ana lançou Mercado (R$ 120,00). Sua parte: R$ 60,00.');
    expect(plain(notices[1]!.body)).toBe('Ana lançou Mercado (R$ 120,00).');
  });

  it('leva o nome do grupo e o caminho até a despesa', () => {
    expect(notices[0]).toMatchObject({
      title: 'Apê',
      data: { type: 'EXPENSE_CREATED', groupId: 'group', expenseId: 'expense' },
    });
  });
});

describe('avisos de pagamento', () => {
  const notices = (author: Party) =>
    settlementNotices({
      groupId: 'group',
      groupName: 'Apê',
      amountCents: 5_000,
      author,
      from: bia,
      to: ana,
    }).map((notice) => [notice.userId, plain(notice.body)]);

  it('quando quem pagou registra, avisa só quem recebeu', () => {
    expect(notices(bia)).toEqual([
      [ana.userId, 'Bia registrou um pagamento de R$ 50,00 para você.'],
    ]);
  });

  it('quando quem recebeu registra, avisa só quem pagou', () => {
    expect(notices(ana)).toEqual([[bia.userId, 'Ana registrou o seu pagamento de R$ 50,00.']]);
  });

  it('quando um admin registra, avisa os dois', () => {
    expect(notices(caio)).toEqual([
      [bia.userId, 'Caio registrou que você pagou R$ 50,00 a Ana.'],
      [ana.userId, 'Caio registrou que Bia pagou R$ 50,00 a você.'],
    ]);
  });
});
