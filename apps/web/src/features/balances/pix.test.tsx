import { buildPixPayload, type GroupBalances, type PixCharge } from '@racha/shared';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { url } from '../../test/api';
import { groupRoute, IDS, makeGroup, member, page } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import { server } from '../../test/server';

const api = (suffix: string) => url(`/groups/${IDS.group}/${suffix}`);

const balances: GroupBalances = {
  members: [IDS.ana, IDS.bia].map((memberId, index) => ({
    memberId,
    name: index ? 'Bia Lima' : 'Ana Souza',
    active: true,
    paidCents: 0,
    shareCents: 0,
    sentCents: 0,
    receivedCents: 0,
    balanceCents: index ? 3_000 : -3_000,
  })),
  transfers: [{ fromMemberId: IDS.ana, toMemberId: IDS.bia, amountCents: 3_000 }],
  strategy: 'EXACT',
};

const groupWithKey = (hasPixKey: boolean) =>
  makeGroup({
    members: [member(IDS.ana, 'Ana Souza'), member(IDS.bia, 'Bia Lima', { hasPixKey })],
  });

/** Responde como a API, gerando o código do valor pedido. */
function pixRoute() {
  const requested: number[] = [];
  server.use(
    http.get(api('pix'), ({ request }) => {
      const amountCents = Number(new URL(request.url).searchParams.get('amountCents'));
      requested.push(amountCents);
      return HttpResponse.json<PixCharge>({
        payload: buildPixPayload({
          key: 'bia@example.com',
          amountCents,
          receiverName: 'Bia Lima',
        }),
        amountCents,
        receiver: {
          memberId: IDS.bia,
          name: 'Bia Lima',
          pixKeyType: 'EMAIL',
          pixKey: 'bia@example.com',
        },
      });
    }),
  );
  return requested;
}

async function openPayment(hasPixKey = true) {
  server.use(
    groupRoute(groupWithKey(hasPixKey)),
    http.get(api('balances'), () => HttpResponse.json(balances)),
    http.get(api('settlements'), () => HttpResponse.json(page([]))),
  );
  const rendered = renderApp(`/grupos/${IDS.group}/saldos`, { signedIn: true });
  await rendered.user.click(await screen.findByRole('button', { name: 'Quitar' }));
  return { ...rendered, dialog: within(screen.getByRole('dialog')) };
}

const code = (dialog: Awaited<ReturnType<typeof openPayment>>['dialog']) =>
  dialog.findByRole<HTMLTextAreaElement>(
    'textbox',
    { name: 'Pix copia e cola' },
    { timeout: 3_000 },
  );

describe('Pix na quitação', () => {
  it('mostra o QR Code, o recebedor e o código do valor sugerido', async () => {
    const requested = pixRoute();
    const { dialog } = await openPayment();

    expect((await code(dialog)).value).toContain('540530.00');
    expect(dialog.getByTitle('QR Code Pix para Bia Lima')).toBeInTheDocument();
    expect(dialog.getByText(/bia@example.com/, { selector: 'p' })).toBeInTheDocument();
    expect(requested).toEqual([3_000]);
  });

  it('copia o código', async () => {
    pixRoute();
    const { dialog, user } = await openPayment();
    const textarea = await code(dialog);

    await user.click(dialog.getByRole('button', { name: 'Copiar código Pix' }));

    expect(await navigator.clipboard.readText()).toBe(textarea.value);
    expect(dialog.getByRole('button', { name: 'Copiado!' })).toBeInTheDocument();
  });

  it('gera outro código quando o valor muda, sem pedir a cada tecla', async () => {
    const requested = pixRoute();
    const { dialog, user } = await openPayment();
    await code(dialog);
    const amount = dialog.getByLabelText('Valor (R$)');

    await user.clear(amount);
    await user.type(amount, '1250');
    // O código antigo some enquanto o novo não chega.
    expect(dialog.queryByRole('textbox', { name: 'Pix copia e cola' })).not.toBeInTheDocument();

    expect((await code(dialog)).value).toContain('540512.50');
    expect(requested).toEqual([3_000, 1_250]);
  });

  it('não gera código para um valor acima da dívida', async () => {
    const requested = pixRoute();
    const { dialog, user } = await openPayment();
    await code(dialog);

    await user.type(dialog.getByLabelText('Valor (R$)'), '0');

    await expect.poll(() => dialog.queryByRole('textbox', { name: 'Pix copia e cola' })).toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(requested).toEqual([3_000]);
  });

  it('orienta o registro manual quando não há chave', async () => {
    const { dialog } = await openPayment(false);

    expect(dialog.getByText(/não cadastrou uma chave Pix/)).toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Registrar como pago' })).toBeEnabled();
  });
});
