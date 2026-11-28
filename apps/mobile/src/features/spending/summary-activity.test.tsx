import type { Activity, SpendingReport } from '@racha/shared';
import { screen, waitFor } from 'expo-router/testing-library';
import { fakeApi, ok } from '../../test/fake-api';
import { expense, IDS, money, page, serveGroup, signedIn } from '../../test/fixtures';
import { renderApp } from '../../test/render';

const base = `/groups/${IDS.group}`;

const report: SpendingReport = {
  totalCents: 9_000,
  expenseCount: 1,
  byCategory: [{ category: 'GROCERIES', amountCents: 9_000, expenseCount: 1 }],
  byMember: [
    { memberId: IDS.bia, name: 'Bia Lima', paidCents: 9_000, shareCents: 3_000 },
    { memberId: IDS.ana, name: 'Ana Souza', paidCents: 0, shareCents: 3_000 },
  ],
};

const spending = () => fakeApi.calls.filter((call) => call.route === `GET ${base}/spending`);

describe('resumo', () => {
  async function open() {
    await signedIn();
    serveGroup();
    fakeApi.on(`GET ${base}/spending`, ok(report));
    const rendered = await renderApp(`${base}/summary`);
    await screen.findByText('Total do grupo');
    return rendered;
  }

  it('mostra o total, a sua parte e os gastos por categoria e por pessoa', async () => {
    await open();

    expect(screen.getByLabelText(money('Sua parte: R$ 30,00'))).toBeOnTheScreen();
    expect(screen.getByLabelText('Despesas: 1')).toBeOnTheScreen();
    expect(screen.getByLabelText(money('Mercado: R$ 90,00'))).toBeOnTheScreen();
    expect(
      screen.getByLabelText(/Bia Lima: Pagou R\$\s90,00, Consumiu R\$\s30,00/),
    ).toBeOnTheScreen();
  });

  it('filtra por período', async () => {
    const { user } = await open();

    await user.press(screen.getByRole('radio', { name: 'Este mês' }));

    await waitFor(() => expect(spending().at(-1)!.query).toMatch(/from=\d{4}-\d{2}-01&to=/));
  });

  it('aceita datas escolhidas', async () => {
    const { user } = await open();

    await user.press(screen.getByRole('radio', { name: 'Escolher datas' }));
    await user.press(screen.getByRole('button', { name: 'De: Escolher' }));
    await user.press(screen.getByText('Escolher 10 de janeiro'));

    await waitFor(() => expect(spending().at(-1)!.query).toBe('from=2026-01-10'));
  });
});

describe('atividade', () => {
  const event: Activity = {
    id: '019b0000-0000-7000-8000-0000000000b9',
    createdAt: new Date().toISOString(),
    actor: { memberId: IDS.bia, name: 'Bia Lima' },
    expenseId: IDS.expense,
    type: 'EXPENSE_CREATED',
    metadata: { description: 'Mercado', amountCents: 9_000 },
  };

  it('agrupa por dia e abre a despesa do evento', async () => {
    await signedIn();
    serveGroup();
    fakeApi.on(`GET ${base}/activity`, ok(page([event])));
    fakeApi.on(`GET ${base}/expenses/${IDS.expense}`, ok(expense));
    const { user } = await renderApp(`${base}/activity`);

    expect(await screen.findByText('Hoje')).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: /Bia Lima lançou “Mercado”/ }));

    expect(await screen.findByText('Divisão')).toBeOnTheScreen();
  });

  it('avisa quando nada aconteceu', async () => {
    await signedIn();
    serveGroup();
    fakeApi.on(`GET ${base}/activity`, ok(page([])));

    await renderApp(`${base}/activity`);

    expect(await screen.findByText('Nada aconteceu por aqui ainda.')).toBeOnTheScreen();
  });
});
