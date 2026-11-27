import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { apiError, authSession, refreshFails, url } from '../../test/api';
import { groupRoute, IDS } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import { server } from '../../test/server';

const TOKEN = 'token-do-convite';
const path = `/invite/${TOKEN}`;

const previewRoute = http.get(url(`/invites/${TOKEN}`), () =>
  HttpResponse.json({
    group: { name: 'Viagem Jalapão', memberCount: 4 },
    invitedBy: 'Ana Souza',
    expiresAt: '2026-03-08T12:00:00.000Z',
  }),
);

const acceptRoute = http.post(url(`/invites/${TOKEN}/accept`), () =>
  HttpResponse.json({ groupId: IDS.group, memberId: IDS.bia }),
);

const expensesRoute = http.get(url(`/groups/${IDS.group}/expenses`), () =>
  HttpResponse.json({ items: [], nextCursor: null }),
);

describe('página de convite', () => {
  it('mostra o grupo a quem ainda não tem conta', async () => {
    server.use(refreshFails(), previewRoute);

    renderApp(path);

    expect(await screen.findByRole('heading', { name: 'Viagem Jalapão' })).toBeInTheDocument();
    expect(screen.getByText('Ana Souza convidou você para')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Criar conta e entrar' })).toHaveAttribute(
      'href',
      `/criar-conta?voltar=%2Finvite%2F${TOKEN}`,
    );
  });

  it('entra no grupo com quem já está logado', async () => {
    server.use(previewRoute, acceptRoute, groupRoute(), expensesRoute);
    const { user, router } = renderApp(path, { signedIn: true });

    await user.click(await screen.findByRole('button', { name: 'Entrar no grupo' }));

    await expect.poll(() => router.state.location.pathname).toBe(`/grupos/${IDS.group}`);
  });

  it('volta ao convite depois do login', async () => {
    server.use(
      refreshFails(),
      previewRoute,
      http.post(url('/auth/login'), () => HttpResponse.json(authSession())),
    );
    const { user, router } = renderApp(path);

    await user.click(await screen.findByRole('link', { name: 'Já tenho conta' }));
    await user.type(await screen.findByLabelText('E-mail'), 'ana@example.com');
    await user.type(screen.getByLabelText('Senha'), 'senha-segura');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('button', { name: 'Entrar no grupo' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(path);
  });

  it('explica um link vencido', async () => {
    server.use(
      refreshFails(),
      http.get(url(`/invites/${TOKEN}`), () =>
        apiError(404, 'INVITE_NOT_FOUND', 'Convite inválido ou expirado. Peça um novo link.'),
      ),
    );

    renderApp(path);

    expect(await screen.findByText(/Convite inválido ou expirado/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Entrar no grupo' })).not.toBeInTheDocument();
  });
});
