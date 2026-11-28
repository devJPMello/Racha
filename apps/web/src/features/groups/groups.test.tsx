import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { apiError, url } from '../../test/api';
import {
  groupListRoute,
  groupRoute,
  IDS,
  makeGroup,
  makeSummary,
  noExpensesRoute,
  page,
} from '../../test/fixtures';
import { renderApp } from '../../test/render';
import { server } from '../../test/server';

const open = (path = '/') => renderApp(path, { signedIn: true });

describe('meus grupos', () => {
  it('mostra o saldo em cada grupo', async () => {
    server.use(
      groupListRoute([
        makeSummary({ id: '1', name: 'Viagem', myBalanceCents: 12_345 }),
        makeSummary({ id: '2', name: 'Apê', myBalanceCents: -500, memberCount: 1 }),
        makeSummary({ id: '3', name: 'Churrasco' }),
      ]),
    );

    open();

    const links = await screen.findAllByRole('link', { name: /pessoa/ });
    // O nome acessível ignora o enfeite com as iniciais do grupo.
    expect(links).toHaveLength(3);
    expect(links[0]).toHaveAccessibleName(/^Viagem ?3 pessoas ?Você recebe R\$\s123,45$/);
    expect(links[1]).toHaveAccessibleName(/^Apê ?1 pessoa ?Você deve R\$\s5,00$/);
    expect(links[2]).toHaveAccessibleName(/^Churrasco ?3 pessoas ?Você está em dia$/);
  });

  it('orienta quem ainda não tem grupos', async () => {
    server.use(groupListRoute());

    open();

    expect(await screen.findByText(/não participa de nenhum grupo/)).toBeInTheDocument();
  });

  it('carrega as páginas seguintes sob demanda', async () => {
    server.use(
      http.get(url('/groups'), ({ request }) => {
        const second = new URL(request.url).searchParams.get('cursor') === 'abc';
        return HttpResponse.json(
          second
            ? page([makeSummary({ id: '2', name: 'Antigo' })])
            : page([makeSummary({ id: '1', name: 'Novo' })], 'abc'),
        );
      }),
    );
    const { user } = open();

    await user.click(await screen.findByRole('button', { name: 'Carregar mais' }));

    expect(await screen.findByText('Antigo')).toBeInTheDocument();
    expect(screen.getByText('Novo')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).not.toBeInTheDocument();
  });

  it('cria um grupo e abre a página dele', async () => {
    let body: unknown;
    server.use(
      groupListRoute(),
      groupRoute(),
      noExpensesRoute,
      http.post(url('/groups'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(makeGroup(), { status: 201 });
      }),
    );
    const { user, router } = open();

    await user.click(await screen.findByRole('button', { name: 'Novo grupo' }));
    const dialog = screen.getByRole('dialog', { name: 'Novo grupo' });
    await user.type(within(dialog).getByLabelText('Nome do grupo'), '  Apê ');
    await user.click(within(dialog).getByRole('button', { name: 'Criar grupo' }));

    expect(await screen.findByRole('heading', { name: 'Apê' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/grupos/${IDS.group}`);
    // A descrição vazia não é enviada.
    expect(body).toEqual({ name: 'Apê' });
  });

  it('exige um nome', async () => {
    server.use(groupListRoute());
    const { user } = open();

    await user.click(await screen.findByRole('button', { name: 'Novo grupo' }));
    await user.click(screen.getByRole('button', { name: 'Criar grupo' }));

    expect(await screen.findByText('Dê um nome ao grupo')).toBeInTheDocument();
  });

  it('oferece tentar de novo quando a lista falha', async () => {
    server.use(http.get(url('/groups'), () => apiError(500, 'INTERNAL_ERROR', 'Erro interno')));
    const { user } = open();
    expect(await screen.findByRole('alert')).toHaveTextContent('Erro interno');

    server.use(groupListRoute([makeSummary()]));
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByText('Apê')).toBeInTheDocument();
  });
});

describe('página do grupo', () => {
  const path = `/grupos/${IDS.group}`;

  it('explica quando o grupo não existe ou a pessoa não participa', async () => {
    server.use(http.get(url(`/groups/${IDS.group}`), () => apiError(404, 'GROUP_NOT_FOUND')));

    open(path);

    expect(await screen.findByText(/Grupo não encontrado/)).toBeInTheDocument();
  });

  it('permite ao admin editar, removendo a descrição', async () => {
    let body: unknown;
    server.use(
      groupRoute(),
      noExpensesRoute,
      http.patch(url(`/groups/${IDS.group}`), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(makeGroup());
      }),
    );
    const { user } = open(path);

    await user.click(await screen.findByRole('button', { name: 'Editar' }));
    await user.clear(screen.getByLabelText('Descrição (opcional)'));
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    await expect.poll(() => screen.queryByRole('dialog')).toBeNull();
    expect(body).toEqual({ name: 'Apê', description: null });
  });

  it('não mostra a edição para quem não é admin', async () => {
    server.use(groupRoute(makeGroup({ role: 'MEMBER' })), noExpensesRoute);

    open(path);

    await screen.findByRole('heading', { name: 'Apê' });
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument();
  });
});
