import type { Expense } from '@racha/shared';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { apiError, url } from '../../test/api';
import { groupRoute, IDS, makeGroup, member, page } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import { server } from '../../test/server';

const group = `/grupos/${IDS.group}`;
const expensesUrl = url(`/groups/${IDS.group}/expenses`);
const EXPENSE_ID = '01900000-0000-7000-8000-0000000000e1';

function makeExpense(overrides: Partial<Expense> = {}): Expense {
  return {
    id: EXPENSE_ID,
    groupId: IDS.group,
    description: 'Mercado',
    amountCents: 9_000,
    date: '2026-03-15',
    category: 'GROCERIES',
    splitType: 'EQUAL',
    payerId: IDS.bia,
    createdById: IDS.bia,
    version: 3,
    createdAt: '2026-03-15T12:00:00.000Z',
    updatedAt: '2026-03-15T12:00:00.000Z',
    shares: [IDS.ana, IDS.bia, IDS.caio].map((memberId) => ({
      memberId,
      amountCents: 3_000,
      inputValue: null,
    })),
    canEdit: true,
    ...overrides,
  };
}

const listRoute = (items: Expense[] = []) =>
  http.get(expensesUrl, () => HttpResponse.json(page(items)));

const detailRoute = (expense = makeExpense()) =>
  http.get(`${expensesUrl}/${EXPENSE_ID}`, () => HttpResponse.json(expense));

/** Captura o corpo enviado. */
function capture(method: 'post' | 'put', path: string) {
  const sent: { body?: unknown } = {};
  server.use(
    http[method](path, async ({ request }) => {
      sent.body = await request.json();
      return HttpResponse.json(makeExpense(), { status: 201 });
    }),
  );
  return sent;
}

const open = (path: string) => renderApp(path, { signedIn: true });
const normalized = (element: HTMLElement) => element.textContent.replace(/\s/g, ' ');

describe('lista de despesas', () => {
  it('mostra quem pagou, o total e a sua parte', async () => {
    server.use(groupRoute(), listRoute([makeExpense()]));

    open(group);

    const list = await screen.findByRole('list', { name: 'Despesas' });
    const item = await within(list).findByRole('link');
    expect(normalized(item)).toContain('Bia Lima pagou');
    expect(normalized(item)).toContain('R$ 90,00');
    expect(normalized(item)).toContain('sua parte R$ 30,00');
    expect(normalized(item)).toContain('Mercado');
  });

  it('convida a lançar a primeira', async () => {
    server.use(groupRoute(), listRoute());

    open(group);

    expect(await screen.findByText(/Nenhuma despesa ainda/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Nova despesa' })).toHaveAttribute(
      'href',
      `${group}/despesas/nova`,
    );
  });
});

describe('nova despesa', () => {
  async function start() {
    server.use(groupRoute(), listRoute());
    const rendered = open(`${group}/despesas/nova`);
    await rendered.user.type(await screen.findByLabelText('Descrição'), 'Jantar');
    await rendered.user.type(screen.getByLabelText('Valor (R$)'), '10000');
    return rendered;
  }

  const save = () => screen.getByRole('button', { name: 'Salvar despesa' });
  const outputs = () => screen.getAllByRole('status').map(normalized);

  it('mostra a prévia e envia a divisão igual', async () => {
    const { user, router } = await start();
    const sent = capture('post', expensesUrl);
    expect(screen.getByLabelText('Valor (R$)')).toHaveValue('100,00');
    expect(outputs()).toEqual(['R$ 33,34', 'R$ 33,33', 'R$ 33,33']);

    await user.click(screen.getByRole('checkbox', { name: /Caio/ }));
    expect(outputs()).toEqual(['R$ 50,00', 'R$ 50,00']);
    await user.selectOptions(screen.getByLabelText('Quem pagou'), IDS.bia);
    await user.selectOptions(screen.getByLabelText('Categoria'), 'FOOD');
    await user.click(save());

    await expect.poll(() => router.state.location.pathname).toBe(group);
    expect(sent.body).toMatchObject({
      description: 'Jantar',
      amountCents: 10_000,
      category: 'FOOD',
      payerId: IDS.bia,
      split: { type: 'EQUAL', participants: [{ memberId: IDS.ana }, { memberId: IDS.bia }] },
    });
  });

  it('não envia enquanto a porcentagem não fechar', async () => {
    const { user } = await start();
    await user.click(screen.getByRole('radio', { name: 'Porcentagem' }));
    await user.type(screen.getByLabelText('Porcentagem de Você'), '50');
    await user.type(screen.getByLabelText('Porcentagem de Bia Lima'), '40');
    await user.click(screen.getByRole('checkbox', { name: /Caio/ }));

    await user.click(save());

    // Sem resposta declarada para o POST: se enviasse, o teste falharia.
    expect(await screen.findByRole('alert')).toHaveTextContent('Faltam 10%');
  });

  it('envia valores exatos em centavos', async () => {
    const { user, router } = await start();
    const sent = capture('post', expensesUrl);

    await user.click(screen.getByRole('radio', { name: 'Valores' }));
    await user.type(screen.getByLabelText('Valor de Você'), '7050');
    await user.type(screen.getByLabelText('Valor de Bia Lima'), '2950');
    await user.click(screen.getByRole('checkbox', { name: /Caio/ }));
    await user.click(save());

    await expect.poll(() => router.state.location.pathname).toBe(group);
    expect(sent.body).toMatchObject({
      split: {
        type: 'EXACT',
        participants: [
          { memberId: IDS.ana, amountCents: 7_050 },
          { memberId: IDS.bia, amountCents: 2_950 },
        ],
      },
    });
  });

  it('mostra a recusa da API sem perder o que foi digitado', async () => {
    const { user } = await start();
    server.use(
      http.post(expensesUrl, () =>
        apiError(422, 'INVALID_MEMBER', 'Há pessoas que não fazem parte do grupo'),
      ),
    );

    await user.click(save());

    expect(await screen.findByRole('alert')).toHaveTextContent('não fazem parte do grupo');
    expect(screen.getByLabelText('Descrição')).toHaveValue('Jantar');
  });

  it('repete o identificador do envio ao tentar de novo', async () => {
    const { user, router } = await start();
    const sent: unknown[] = [];
    server.use(
      http.post(expensesUrl, async ({ request }) => {
        sent.push(await request.json());
        return sent.length === 1
          ? HttpResponse.error()
          : HttpResponse.json(makeExpense(), { status: 201 });
      }),
    );

    await user.click(save());
    await screen.findByRole('alert');
    await user.click(save());

    await expect.poll(() => router.state.location.pathname).toBe(group);
    const [first, second] = sent as { clientRequestId: string }[];
    expect(first!.clientRequestId).toMatch(/^[0-9a-f-]{36}$/);
    expect(second!.clientRequestId).toBe(first!.clientRequestId);
  });

  it('não oferece quem já saiu do grupo', async () => {
    const left = member(IDS.caio, 'Caio Reis', { leftAt: '2026-02-01T00:00:00.000Z' });
    const base = makeGroup();
    server.use(groupRoute({ ...base, members: [...base.members.slice(0, 2), left] }));

    open(`${group}/despesas/nova`);

    await screen.findByLabelText('Descrição');
    expect(screen.queryByRole('checkbox', { name: /Caio/ })).not.toBeInTheDocument();
  });
});

describe('despesa existente', () => {
  const path = `${group}/despesas/${EXPENSE_ID}`;

  it('salva a edição com a versão que foi carregada', async () => {
    server.use(groupRoute(), listRoute(), detailRoute());
    const sent = capture('put', `${expensesUrl}/${EXPENSE_ID}`);
    const { user, router } = open(path);

    const description = await screen.findByLabelText('Descrição');
    expect(screen.getByLabelText('Valor (R$)')).toHaveValue('90,00');
    await user.clear(description);
    await user.type(description, 'Feira');
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    await expect.poll(() => router.state.location.pathname).toBe(group);
    expect(sent.body).toMatchObject({ description: 'Feira', version: 3 });
  });

  it('em conflito, recarrega a versão atual', async () => {
    let current = makeExpense();
    server.use(
      groupRoute(),
      http.get(`${expensesUrl}/${EXPENSE_ID}`, () => HttpResponse.json(current)),
      http.put(`${expensesUrl}/${EXPENSE_ID}`, () => {
        current = makeExpense({ description: 'Alterada por outra pessoa', version: 4 });
        return apiError(409, 'VERSION_CONFLICT', 'A despesa foi alterada');
      }),
    );
    const { user } = open(path);

    await user.click(await screen.findByRole('button', { name: 'Salvar alterações' }));
    await user.click(await screen.findByRole('button', { name: 'Recarregar' }));

    await expect
      .poll(() => screen.getByLabelText<HTMLInputElement>('Descrição').value)
      .toBe('Alterada por outra pessoa');
  });

  it('exclui depois de confirmar', async () => {
    let deleted = false;
    server.use(
      groupRoute(),
      listRoute(),
      detailRoute(),
      http.delete(`${expensesUrl}/${EXPENSE_ID}`, () => {
        deleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user, router } = open(path);

    await user.click(await screen.findByRole('button', { name: 'Excluir' }));
    expect(deleted).toBe(false);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Excluir' }));

    await expect.poll(() => router.state.location.pathname).toBe(group);
    expect(deleted).toBe(true);
  });

  it('é só leitura para quem não pode editar', async () => {
    server.use(groupRoute(), detailRoute(makeExpense({ canEdit: false })));

    open(path);

    expect(await screen.findByLabelText('Descrição')).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Salvar|Excluir/ })).not.toBeInTheDocument();
    expect(screen.getByText(/pode alterar/)).toHaveTextContent('Bia Lima');
  });
});
