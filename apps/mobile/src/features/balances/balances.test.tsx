import type { GroupBalances, PixCharge, Settlement } from '@racha/shared';
import { screen, waitFor } from 'expo-router/testing-library';
import * as Clipboard from 'expo-clipboard';
import { Alert } from 'react-native';
import { apiError, fakeApi, ok } from '../../test/fake-api';
import {
  balances,
  confirmAlert,
  group,
  IDS,
  money,
  page,
  serveGroup,
  signedIn,
} from '../../test/fixtures';
import { renderApp } from '../../test/render';

const base = `/groups/${IDS.group}`;
const row = (memberId: string, name: string, balanceCents: number) => ({
  ...balances.members[0]!,
  memberId,
  name,
  balanceCents,
});

/** Bia e Caio devem para Ana, quem está usando. */
const owed: GroupBalances = {
  members: [
    row(IDS.ana, 'Ana Souza', 5_000),
    row(IDS.bia, 'Bia Lima', -3_000),
    row(IDS.caio, 'Caio Reis', -2_000),
  ],
  transfers: [
    { fromMemberId: IDS.bia, toMemberId: IDS.ana, amountCents: 3_000 },
    { fromMemberId: IDS.caio, toMemberId: IDS.ana, amountCents: 2_000 },
  ],
  strategy: 'EXACT',
};

const settlement: Settlement = {
  id: '019b0000-0000-7000-8000-0000000000d1',
  groupId: IDS.group,
  fromMemberId: IDS.bia,
  toMemberId: IDS.ana,
  amountCents: 1_000,
  note: 'Primeira parte',
  paidAt: '2026-03-20T12:00:00.000Z',
  createdById: IDS.bia,
  canDelete: true,
};

const charge: PixCharge = {
  payload: '00020126330014br.gov.bcb.pix0111teste520400006304ABCD',
  amountCents: 3_000,
  receiver: {
    memberId: IDS.ana,
    name: 'Ana Souza',
    pixKey: 'ana@example.com',
    pixKeyType: 'EMAIL',
  },
};

async function open({ settlements = [] as Settlement[], hasPixKey = false } = {}) {
  await signedIn();
  serveGroup();
  fakeApi.on(
    `GET ${base}`,
    ok({
      ...group,
      members: group.members.map((member) => ({ ...member, hasPixKey })),
    }),
  );
  fakeApi.on(`GET ${base}/balances`, ok(owed));
  fakeApi.on(`GET ${base}/settlements`, ok(page(settlements)));
  const rendered = await renderApp(`${base}/balances`);
  await screen.findByText('Quem deve pra quem');
  return rendered;
}

const sent = (route: string) => fakeApi.calls.filter((call) => call.route === route);

describe('saldos', () => {
  it('mostra o seu saldo, quem deve pra quem e o saldo de cada pessoa', async () => {
    await open();

    expect(await screen.findByText('Bia Lima paga você')).toBeOnTheScreen();
    expect(screen.getByText('Você recebe')).toBeOnTheScreen();
    expect(screen.getByText(/menor número de pagamentos/)).toBeOnTheScreen();
    expect(screen.getByText(money('deve R$ 30,00'))).toBeOnTheScreen();
  });

  it('desfaz um pagamento depois de confirmar', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const { user } = await open({ settlements: [settlement] });
    fakeApi.on(`DELETE ${base}/settlements/${settlement.id}`, ok());
    expect(await screen.findByText(/Primeira parte/)).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'Desfazer' }));
    await confirmAlert(alert, 'Desfazer');

    await waitFor(() =>
      expect(sent(`DELETE ${base}/settlements/${settlement.id}`)).toHaveLength(1),
    );
  });
});

describe('quitar', () => {
  const quit = () => screen.findByRole('button', { name: 'Quitar: Bia Lima paga você' });

  it('registra um pagamento sem Pix quando não há chave', async () => {
    const { user } = await open();
    fakeApi.on(`POST ${base}/settlements`, ok(settlement, 201));

    await user.press(await quit());
    expect(
      await screen.findByText(/não cadastrou uma chave Pix|Cadastre sua chave/),
    ).toBeOnTheScreen();
    await user.type(screen.getByLabelText('Observação (opcional)'), 'em dinheiro');
    await user.press(screen.getByRole('button', { name: 'Registrar como pago' }));

    expect(await screen.findByText('Quem deve pra quem')).toBeOnTheScreen();
    expect(sent(`POST ${base}/settlements`)[0]!.body).toEqual({
      fromMemberId: IDS.bia,
      toMemberId: IDS.ana,
      amountCents: 3_000,
      note: 'em dinheiro',
    });
  });

  it('gera o Pix do valor escolhido e copia o código', async () => {
    const { user } = await open({ hasPixKey: true });
    fakeApi.on(`GET ${base}/pix`, ok(charge));

    await user.press(await quit());

    expect(await screen.findByText(charge.payload)).toBeOnTheScreen();
    expect(screen.getByLabelText('QR Code Pix para Ana Souza')).toBeOnTheScreen();
    expect(sent(`GET ${base}/pix`)[0]!.query).toContain('amountCents=3000');
    await user.press(screen.getByRole('button', { name: 'Copiar código Pix' }));
    expect(await Clipboard.getStringAsync()).toBe(charge.payload);
    expect(screen.getByRole('button', { name: 'Copiado!' })).toBeOnTheScreen();
  });

  it('não aceita pagar mais do que se deve', async () => {
    const { user } = await open();

    await user.press(await quit());
    await user.type(await screen.findByLabelText('Valor (R$)'), '1');

    expect(screen.getByText(money('O máximo é R$ 30,00'))).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Registrar como pago' })).toBeDisabled();
  });

  it('mostra a recusa da API', async () => {
    const { user } = await open();
    fakeApi.on(
      `POST ${base}/settlements`,
      apiError(422, 'SETTLEMENT_EXCEEDS_BALANCE', 'O valor passa do saldo atual'),
    );

    await user.press(await quit());
    await user.press(await screen.findByRole('button', { name: 'Registrar como pago' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/passa do saldo/);
  });
});
