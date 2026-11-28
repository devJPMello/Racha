import type { GroupSummary } from '@racha/shared';
import { screen } from 'expo-router/testing-library';
import { apiError, fakeApi, ok } from '../../test/fake-api';
import { expense, group, IDS, page, serveGroup, signedIn } from '../../test/fixtures';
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

/** `formatCents` separa o "R$" com um espaço que não quebra linha. */
const money = (text: string) => new RegExp(text.replace('$', '\\$').replace(/ /g, '\\s'));

describe('lista de grupos', () => {
  it('mostra o saldo de cada um e abre o grupo', async () => {
    await signedIn();
    fakeApi.on('GET /groups', ok(page([summary])));
    serveGroup();
    const { user } = await renderApp();

    expect(await screen.findByText(money('Você deve R$ 45,50'))).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: /Apê/ }));

    expect(await screen.findByText(money('Você recebe R$ 60,00'))).toBeOnTheScreen();
    expect(screen).toHavePathname(`/groups/${IDS.group}`);
  });

  it('explica o que fazer quando não há grupos', async () => {
    await signedIn();

    await renderApp();

    expect(await screen.findByText(/Nenhum grupo ainda/)).toBeOnTheScreen();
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
});

describe('tela do grupo', () => {
  const path = `/groups/${IDS.group}`;

  it('mostra as despesas com quem pagou e a sua parte', async () => {
    await signedIn();
    serveGroup();

    await renderApp(path);

    expect(await screen.findByText('Mercado')).toBeOnTheScreen();
    expect(screen.getByText(/Bia Lima pagou/)).toBeOnTheScreen();
    expect(screen.getByText(money('Sua parte: R$ 30,00'))).toBeOnTheScreen();
  });

  it('avisa quando ainda não há despesas', async () => {
    await signedIn();
    serveGroup([]);

    await renderApp(path);

    expect(await screen.findByText('Nenhuma despesa ainda.')).toBeOnTheScreen();
  });

  it('abre o detalhe de uma despesa', async () => {
    await signedIn();
    serveGroup();
    fakeApi.on(`GET /groups/${IDS.group}/expenses/${IDS.expense}`, ok(expense));
    const { user } = await renderApp(path);

    await user.press(await screen.findByRole('button', { name: /Mercado/ }));

    expect(await screen.findByText('Divisão')).toBeOnTheScreen();
    expect(screen.getByText('Caio Reis')).toBeOnTheScreen();
  });

  it('não leva um endereço inventado para dentro das chamadas à API', async () => {
    await signedIn();

    await renderApp('/groups/..%2F..%2Fusers%2Fme');

    expect(await screen.findByRole('alert')).toHaveTextContent('Página não encontrada.');
    expect(fakeApi.calls.map((call) => call.route)).toEqual(['POST /auth/refresh']);
  });
});
