import type { GroupSummary } from '@racha/shared';
import { screen } from 'expo-router/testing-library';
import { apiError, fakeApi, ok } from '../../test/fake-api';
import { group, IDS, money, page, serveGroup, signedIn } from '../../test/fixtures';
import { renderApp } from '../../test/render';

const summary: GroupSummary = {
  id: IDS.group,
  name: 'Apê',
  description: null,
  createdAt: group.createdAt,
  role: 'ADMIN',
  memberCount: 3,
  myBalanceCents: -4_550,
};

describe('lista de grupos', () => {
  it('mostra o saldo de cada um e abre o grupo', async () => {
    await signedIn();
    fakeApi.on('GET /groups', ok(page([summary])));
    serveGroup();
    const { user } = await renderApp();

    expect(await screen.findByText(money('Você deve R$ 45,50'))).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: /Apê/ }));

    expect(await screen.findByText('Você recebe')).toBeOnTheScreen();
    expect(screen.getByText(money('R$ 60,00'))).toBeOnTheScreen();
    expect(screen).toHavePathname(`/groups/${IDS.group}`);
  });

  it('oferece criar um grupo ou usar um convite quando não há nenhum', async () => {
    await signedIn();

    await renderApp();

    expect(await screen.findByText(/não participa de nenhum grupo/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Novo grupo' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Tenho um convite' })).toBeOnTheScreen();
  });

  it('permite tentar de novo quando a lista não carrega', async () => {
    await signedIn();
    fakeApi.on('GET /groups', apiError(403, 'FORBIDDEN', 'Sem acesso'));
    const { user } = await renderApp();
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem acesso');

    fakeApi.on('GET /groups', ok(page([summary])));
    await user.press(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByText('Apê')).toBeOnTheScreen();
  });

  it('leva ao perfil', async () => {
    await signedIn();
    const { user } = await renderApp();

    await user.press(await screen.findByRole('button', { name: 'Meu perfil' }));

    expect(await screen.findByText('ana@example.com')).toBeOnTheScreen();
  });
});

describe('criar e editar grupo', () => {
  it('cria um grupo e abre a página dele', async () => {
    await signedIn();
    serveGroup([]);
    fakeApi.on('POST /groups', ok(group, 201));
    const { user } = await renderApp();

    await user.press(await screen.findByRole('button', { name: 'Novo grupo' }));
    await user.type(await screen.findByLabelText('Nome do grupo'), 'Apê');
    await user.press(screen.getByRole('button', { name: 'Criar grupo' }));

    expect(await screen.findByText('Nenhuma despesa ainda. Lance a primeira.')).toBeOnTheScreen();
    expect(screen).toHavePathname(`/groups/${IDS.group}`);
    const sent = fakeApi.calls.find((call) => call.route === 'POST /groups');
    expect(sent?.body).toEqual({ name: 'Apê' });
  });

  it('não cria sem nome', async () => {
    await signedIn();
    const { user } = await renderApp('/new-group');

    await user.press(await screen.findByRole('button', { name: 'Criar grupo' }));

    expect(await screen.findByText('Dê um nome ao grupo')).toBeOnTheScreen();
  });

  it('permite ao admin editar, removendo a descrição', async () => {
    await signedIn();
    serveGroup([]);
    fakeApi.on(`GET /groups/${IDS.group}`, ok({ ...group, description: 'Contas' }));
    fakeApi.on(`PATCH /groups/${IDS.group}`, ok(group));
    const { user } = await renderApp(`/groups/${IDS.group}`);

    await user.press(await screen.findByRole('button', { name: 'Editar grupo' }));
    await user.clear(await screen.findByLabelText('Descrição (opcional)'));
    await user.press(screen.getByRole('button', { name: 'Salvar' }));

    await screen.findByText('Nenhuma despesa ainda. Lance a primeira.');
    const sent = fakeApi.calls.find((call) => call.route === `PATCH /groups/${IDS.group}`);
    expect(sent?.body).toEqual({ name: 'Apê', description: null });
  });

  it('não leva um endereço inventado para dentro das chamadas à API', async () => {
    await signedIn();

    await renderApp('/groups/..%2F..%2Fusers%2Fme');

    expect(await screen.findByRole('alert')).toHaveTextContent('Página não encontrada.');
    expect(fakeApi.calls.map((call) => call.route)).not.toContainEqual(
      expect.stringContaining('users'),
    );
  });
});
