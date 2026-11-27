import type { SpendingReport } from '@racha/shared';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { apiError, url } from '../../test/api';
import { groupRoute, IDS } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import { server } from '../../test/server';

const path = `/grupos/${IDS.group}/resumo`;
const spendingUrl = url(`/groups/${IDS.group}/spending`);

const report: SpendingReport = {
  totalCents: 30_000,
  expenseCount: 3,
  byCategory: [
    { category: 'HOUSING', amountCents: 20_000, expenseCount: 1 },
    { category: 'GROCERIES', amountCents: 10_000, expenseCount: 2 },
  ],
  byMember: [
    { memberId: IDS.bia, name: 'Bia Lima', paidCents: 20_000, shareCents: 18_000 },
    { memberId: IDS.ana, name: 'Ana Souza', paidCents: 10_000, shareCents: 12_000 },
  ],
};

const empty: SpendingReport = { totalCents: 0, expenseCount: 0, byCategory: [], byMember: [] };

/** Responde com o relatório e guarda a query de cada pedido. */
function spendingRoute(data = report) {
  const queries: string[] = [];
  server.use(
    groupRoute(),
    http.get(spendingUrl, ({ request }) => {
      queries.push(new URL(request.url).search);
      return HttpResponse.json(data);
    }),
  );
  return queries;
}

const open = (search = '') => renderApp(`${path}${search}`, { signedIn: true });
const normalized = (element: HTMLElement) => element.textContent.replace(/\s/g, ' ');

/** A página é carregada sob demanda, então a primeira busca espera um pouco mais. */
const section = (name: string) => screen.findByRole('region', { name }, { timeout: 5_000 });

async function tableOf(name: string) {
  const table = within(await section(name)).getByRole('table', { hidden: true });
  return within(table)
    .getAllByRole('row', { hidden: true })
    .slice(1)
    .map((row) =>
      Array.from(row.children, (cell) => cell.textContent.replace(/\s/g, ' ')).join(' | '),
    );
}

describe('resumo de gastos', () => {
  it('mostra o total, a sua parte e a quantidade', async () => {
    spendingRoute();

    open();

    await section('Gastos por categoria');
    const figures = screen.getAllByRole('term').map((term) => normalized(term.parentElement!));
    expect(figures).toEqual(['Total do grupoR$ 300,00', 'Sua parteR$ 120,00', 'Despesas3']);
  });

  it('oferece os dados de cada gráfico em tabela', async () => {
    spendingRoute();

    open();

    await expect(tableOf('Gastos por categoria')).resolves.toEqual([
      'Moradia | 1 | R$ 200,00',
      'Mercado | 2 | R$ 100,00',
    ]);
    await expect(tableOf('Gastos por pessoa')).resolves.toEqual([
      'Bia Lima | R$ 200,00 | R$ 180,00',
      'Você | R$ 100,00 | R$ 120,00',
    ]);
  });

  it('desenha uma barra por categoria e duas por pessoa, com legenda', async () => {
    // Sem tamanho, o gráfico não desenha nada; no jsdom todo elemento mede zero.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 320, 240),
    );
    spendingRoute();

    open();

    const categories = await section('Gastos por categoria');
    const people = await section('Gastos por pessoa');
    const bars = (element: HTMLElement) =>
      element.querySelectorAll('.recharts-bar-rectangle').length;
    await expect.poll(() => bars(categories)).toBe(2);
    expect(bars(people)).toBe(4);
    const legend = within(people).getByRole('list', { name: 'Legenda' });
    expect(within(legend).getAllByRole('listitem').map(normalized)).toEqual(['Pagou', 'Consumiu']);
  });

  it('filtra por período e guarda a escolha no endereço', async () => {
    const queries = spendingRoute();
    const { user, router } = open();
    await section('Gastos por categoria');

    await user.selectOptions(screen.getByLabelText('Período'), 'mes');

    await expect.poll(() => queries.length).toBe(2);
    expect(queries[0]).toBe('');
    expect(queries[1]).toMatch(/^\?from=\d{4}-\d{2}-01&to=\d{4}-\d{2}-\d{2}$/);
    expect(router.state.location.search).toBe('?periodo=mes');
  });

  it('aceita datas escolhidas, vindas do endereço', async () => {
    const queries = spendingRoute();

    open('?periodo=intervalo&de=2026-01-01&ate=2026-01-31');

    await section('Gastos por categoria');
    expect(queries).toEqual(['?from=2026-01-01&to=2026-01-31']);
    expect(screen.getByLabelText('De')).toHaveValue('2026-01-01');
  });

  it('não consulta um intervalo invertido', async () => {
    const queries = spendingRoute();

    open('?periodo=intervalo&de=2026-02-01&ate=2026-01-01');

    expect(await screen.findByRole('alert', {}, { timeout: 5_000 })).toHaveTextContent(
      'A data final',
    );
    expect(queries).toEqual([]);
  });

  it('informa um período sem despesas, sem gráficos vazios', async () => {
    spendingRoute(empty);

    open();

    expect(
      await screen.findByText('Nenhuma despesa neste período.', {}, { timeout: 5_000 }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /Gastos/ })).not.toBeInTheDocument();
  });

  it('mostra a falha ao carregar', async () => {
    server.use(
      groupRoute(),
      http.get(spendingUrl, () => apiError(500, 'INTERNAL_ERROR', 'Ops')),
    );

    open();

    expect(await screen.findByRole('alert', {}, { timeout: 5_000 })).toHaveTextContent('Ops');
  });
});
