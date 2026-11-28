import type { GroupBalances, Settlement } from '@racha/shared';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { apiError, url } from '../../test/api';
import { groupRoute, IDS, makeGroup, page } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import { server } from '../../test/server';

const path = `/grupos/${IDS.group}/saldos`;
const api = (suffix: string) => url(`/groups/${IDS.group}/${suffix}`);

const balanceRow = (memberId: string, name: string, balanceCents: number) => ({
  memberId,
  name,
  active: true,
  paidCents: Math.max(balanceCents, 0),
  shareCents: Math.max(-balanceCents, 0),
  sentCents: 0,
  receivedCents: 0,
  balanceCents,
});

/** Ana tem R$ 50,00 a receber: Bia deve R$ 30,00 e Caio, R$ 20,00. */
const balances: GroupBalances = {
  members: [
    balanceRow(IDS.ana, 'Ana Souza', 5_000),
    balanceRow(IDS.bia, 'Bia Lima', -3_000),
    balanceRow(IDS.caio, 'Caio Reis', -2_000),
  ],
  transfers: [
    { fromMemberId: IDS.bia, toMemberId: IDS.ana, amountCents: 3_000 },
    { fromMemberId: IDS.caio, toMemberId: IDS.ana, amountCents: 2_000 },
  ],
  strategy: 'EXACT',
};

const settlement: Settlement = {
  id: '01900000-0000-7000-8000-0000000000f1',
  groupId: IDS.group,
  fromMemberId: IDS.bia,
  toMemberId: IDS.ana,
  createdById: IDS.bia,
  amountCents: 1_000,
  note: 'Primeira parte',
  paidAt: '2026-03-10T12:00:00.000Z',
  canDelete: true,
};

const routes = (data = balances, history: Settlement[] = []) => [
  http.get(api('balances'), () => HttpResponse.json(data)),
  http.get(api('settlements'), () => HttpResponse.json(page(history))),
];

const open = () => renderApp(path, { signedIn: true });
const normalized = (element: HTMLElement) => element.textContent.replace(/\s/g, ' ');
const suggested = async () =>
  within(await screen.findByRole('list', { name: 'Pagamentos sugeridos' }));

describe('saldos', () => {
  it('mostra o seu saldo e quem deve pra quem', async () => {
    server.use(groupRoute(), ...routes());

    open();

    const list = await suggested();
    const [first, second] = list.getAllByRole('listitem').map(normalized);
    expect(first).toContain('Bia Lima paga você R$ 30,00Quitar');
    expect(second).toContain('Caio Reis paga você R$ 20,00Quitar');
    // O saldo de quem está usando fica no cabeçalho do grupo.
    expect(screen.getByText(/Você recebe/).closest('p')).toHaveTextContent('50,00');
    expect(screen.getByText(/menor número de pagamentos/)).toBeInTheDocument();
  });

  it('não promete o mínimo quando o cálculo é aproximado', async () => {
    server.use(groupRoute(), ...routes({ ...balances, strategy: 'GREEDY' }));

    open();

    await suggested();
    expect(screen.queryByText(/menor número/)).not.toBeInTheDocument();
  });

  it('informa quando não há nada a pagar', async () => {
    server.use(groupRoute(), ...routes({ ...balances, transfers: [] }));

    open();

    expect(await screen.findByText('Está todo mundo em dia.')).toBeInTheDocument();
  });

  it('só oferece quitar a quem participa da transferência', async () => {
    const asBia = makeGroup({ role: 'MEMBER', myMemberId: IDS.bia });
    server.use(groupRoute(asBia), ...routes());

    open();

    const list = await suggested();
    expect(list.getAllByRole('button', { name: 'Quitar' })).toHaveLength(1);
    expect(normalized(list.getAllByRole('listitem')[0]!)).toContain('Você paga Ana Souza');
  });
});

describe('registro de pagamento', () => {
  async function startPayment() {
    server.use(groupRoute(), ...routes());
    const rendered = open();
    await rendered.user.click((await suggested()).getAllByRole('button', { name: 'Quitar' })[0]!);
    const dialog = within(screen.getByRole('dialog', { name: 'Bia Lima paga você' }));
    return { ...rendered, dialog, amount: dialog.getByLabelText('Valor (R$)') };
  }

  it('começa com o valor sugerido e envia um pagamento parcial', async () => {
    const { user, dialog, amount } = await startPayment();
    let body: unknown;
    server.use(
      http.post(api('settlements'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(settlement, { status: 201 });
      }),
    );
    expect(amount).toHaveValue('30,00');

    await user.clear(amount);
    await user.type(amount, '1000');
    await user.type(dialog.getByLabelText('Observação (opcional)'), ' Em dinheiro ');
    await user.click(dialog.getByRole('button', { name: 'Registrar como pago' }));

    await expect.poll(() => screen.queryByRole('dialog')).toBeNull();
    expect(body).toEqual({
      fromMemberId: IDS.bia,
      toMemberId: IDS.ana,
      amountCents: 1_000,
      note: 'Em dinheiro',
    });
  });

  it('não envia um valor acima da dívida', async () => {
    const { user, dialog, amount } = await startPayment();

    await user.type(amount, '0');
    await user.click(dialog.getByRole('button', { name: 'Registrar como pago' }));

    // Sem resposta declarada para o POST: se enviasse, o teste falharia.
    expect(amount).toHaveAccessibleDescription(/O máximo é R\$\s30,00/);
  });

  it('mostra a recusa da API e mantém a janela aberta', async () => {
    const { user, dialog } = await startPayment();
    server.use(
      http.post(api('settlements'), () =>
        apiError(422, 'SETTLEMENT_EXCEEDS_BALANCE', 'Não há o que Bia pagar'),
      ),
    );

    await user.click(dialog.getByRole('button', { name: 'Registrar como pago' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent('Não há o que Bia pagar');
  });
});

describe('histórico de pagamentos', () => {
  const undoPath = api(`settlements/${settlement.id}`);

  it('desfaz depois de confirmar', async () => {
    let deleted = false;
    server.use(
      groupRoute(),
      ...routes(balances, [settlement]),
      http.delete(undoPath, () => {
        deleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = open();

    expect(await screen.findByText(/Primeira parte/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Desfazer' }));
    expect(deleted).toBe(false);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Desfazer' }));

    await expect.poll(() => screen.queryByRole('dialog')).toBeNull();
    expect(deleted).toBe(true);
  });

  it('explica por que não pôde desfazer', async () => {
    server.use(
      groupRoute(),
      ...routes(balances, [settlement]),
      http.delete(undoPath, () =>
        apiError(409, 'FORMER_MEMBER_BALANCE', 'Mudaria o saldo de quem já saiu'),
      ),
    );
    const { user } = open();

    await user.click(await screen.findByRole('button', { name: 'Desfazer' }));
    const dialog = within(screen.getByRole('dialog'));
    await user.click(dialog.getByRole('button', { name: 'Desfazer' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent('quem já saiu');
  });

  it('não oferece desfazer a quem não pode', async () => {
    server.use(groupRoute(), ...routes(balances, [{ ...settlement, canDelete: false }]));

    open();

    await screen.findByText(/Primeira parte/);
    expect(screen.queryByRole('button', { name: 'Desfazer' })).not.toBeInTheDocument();
  });
});
