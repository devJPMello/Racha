import type { CreatedInvite, InvitePreview } from '@racha/shared';
import { screen, waitFor } from 'expo-router/testing-library';
import * as Clipboard from 'expo-clipboard';
import { Alert, Share } from 'react-native';
import { apiError, fakeApi, ok } from '../../test/fake-api';
import {
  authSession,
  confirmAlert,
  group,
  IDS,
  page,
  serveGroup,
  signedIn,
} from '../../test/fixtures';
import { renderApp } from '../../test/render';

const base = `/groups/${IDS.group}`;
const TOKEN = 'Zk3_9a-QpLmN0vXcRtYuIoPasDfGhJkLzXcVbNm1234';
const link = `http://localhost:5173/invite/${TOKEN}`;
const preview: InvitePreview = {
  group: { name: 'Viagem', memberCount: 2 },
  invitedBy: 'Bia Lima',
  expiresAt: '2026-04-01T12:00:00.000Z',
};
const created: CreatedInvite = {
  id: '019b0000-0000-7000-8000-0000000000c9',
  token: TOKEN,
  url: link,
  expiresAt: preview.expiresAt,
};

const sent = (route: string) => fakeApi.calls.filter((call) => call.route === route);

async function openMembers(role: 'ADMIN' | 'MEMBER' = 'ADMIN') {
  await signedIn();
  serveGroup();
  fakeApi.on(`GET ${base}`, ok({ ...group, role }));
  fakeApi.on(`GET ${base}/invites`, ok({ items: [] }));
  const rendered = await renderApp(`${base}/members`);
  await screen.findByText('Quem está no grupo');
  return rendered;
}

describe('membros', () => {
  it('dá ao admin as ações sobre os outros', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const { user } = await openMembers();
    const route = `DELETE ${base}/members/${IDS.bia}`;
    fakeApi.on(route, ok());

    expect(screen.queryByRole('button', { name: 'Remover Ana Souza' })).not.toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Remover Bia Lima' }));
    await confirmAlert(alert, 'Remover');

    await waitFor(() => expect(sent(route)).toHaveLength(1));
    expect(screen.getByText('Já saíram: Duda Melo.')).toBeOnTheScreen();
  });

  it('não mostra ações de admin a um membro comum', async () => {
    await openMembers('MEMBER');

    expect(screen.queryByRole('button', { name: /Remover|admin/ })).not.toBeOnTheScreen();
  });

  it('promove alguém', async () => {
    const { user } = await openMembers();
    const route = `PATCH ${base}/members/${IDS.bia}`;
    fakeApi.on(route, ok(group.members[1]));

    await user.press(screen.getByRole('button', { name: 'Tornar admin: Bia Lima' }));

    await waitFor(() => expect(sent(route)[0]?.body).toEqual({ role: 'ADMIN' }));
  });

  it('gera um link para compartilhar ou copiar', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    const { user } = await openMembers();
    fakeApi.on(`POST ${base}/invites`, ok(created, 201));

    await user.press(screen.getByRole('button', { name: 'Gerar link de convite' }));
    await user.press(await screen.findByRole('button', { name: 'Compartilhar' }));
    await user.press(screen.getByRole('button', { name: 'Copiar link' }));

    expect(share).toHaveBeenCalledWith({ message: expect.stringContaining(link) as string });
    expect(await Clipboard.getStringAsync()).toBe(link);
  });

  it('explica por que não dá para sair com saldo', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const { user } = await openMembers();
    fakeApi.on(
      `POST ${base}/leave`,
      apiError(409, 'MEMBER_HAS_BALANCE', 'Zere o seu saldo antes de sair'),
    );

    await user.press(screen.getByRole('button', { name: 'Sair do grupo' }));
    await confirmAlert(alert, 'Sair');

    await waitFor(() =>
      expect(alert).toHaveBeenLastCalledWith(
        'Não foi possível concluir',
        'Zere o seu saldo antes de sair',
      ),
    );
  });
});

describe('convite', () => {
  const accept = `POST /invites/${TOKEN}/accept`;

  function serveInvite() {
    fakeApi.on(`GET /invites/${TOKEN}`, ok(preview));
    fakeApi.on(accept, ok({ groupId: IDS.group, memberId: IDS.ana }));
    serveGroup([]);
  }

  it('abre a partir do link colado e entra no grupo', async () => {
    await signedIn();
    serveInvite();
    const { user } = await renderApp();

    await user.press(await screen.findByRole('button', { name: 'Tenho um convite' }));
    await user.type(await screen.findByLabelText('Link ou código do convite'), link);
    await user.press(screen.getByRole('button', { name: 'Ver convite' }));
    expect(await screen.findByText('Bia Lima convidou você para')).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Entrar no grupo' }));

    expect(await screen.findByText('Nenhuma despesa ainda. Lance a primeira.')).toBeOnTheScreen();
    expect(sent(accept)).toHaveLength(1);
  });

  it('avisa quando o texto colado não tem um convite', async () => {
    await signedIn();
    const { user } = await renderApp('/join');

    await user.type(await screen.findByLabelText('Link ou código do convite'), 'oi');
    await user.press(screen.getByRole('button', { name: 'Ver convite' }));

    expect(screen.getByText('Não encontrei um convite nesse texto')).toBeOnTheScreen();
  });

  it('leva quem não tem conta a criar uma e voltar ao convite', async () => {
    serveInvite();
    fakeApi.on('POST /auth/register', ok(authSession(), 201));
    fakeApi.on('GET /groups', ok(page([])));
    fakeApi.on('PUT /notifications/device', ok());
    const { user } = await renderApp(`/invite/${TOKEN}`);

    await user.press(await screen.findByRole('button', { name: 'Criar conta e entrar' }));
    await user.type(await screen.findByLabelText('Nome'), 'Ana Souza');
    await user.type(screen.getByLabelText('E-mail'), 'ana@example.com');
    await user.type(screen.getByLabelText('Senha'), 'senha-de-teste');
    await user.press(screen.getByRole('button', { name: 'Criar conta' }));
    await user.press(await screen.findByRole('button', { name: 'Entrar no grupo' }));

    expect(await screen.findByText('Nenhuma despesa ainda. Lance a primeira.')).toBeOnTheScreen();
  });

  it('explica um convite vencido', async () => {
    await signedIn();
    fakeApi.on(
      `GET /invites/${TOKEN}`,
      apiError(404, 'INVITE_NOT_FOUND', 'Convite inválido ou expirado'),
    );

    await renderApp(`/invite/${TOKEN}`);

    expect(await screen.findByText('Convite inválido ou expirado')).toBeOnTheScreen();
  });

  it('não consulta um endereço que não é um convite', async () => {
    await signedIn();

    await renderApp('/invite/..%2Fusers');

    expect(await screen.findByText('Convite inválido ou expirado')).toBeOnTheScreen();
    expect(fakeApi.calls.map((call) => call.route)).not.toContainEqual(
      expect.stringContaining('/invites'),
    );
  });
});
