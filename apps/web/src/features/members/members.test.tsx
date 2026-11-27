import type { InviteList } from '@racha/shared';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { apiError, url } from '../../test/api';
import { groupListRoute, groupRoute, IDS, makeGroup } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import { server } from '../../test/server';

const path = `/grupos/${IDS.group}/membros`;
const api = (suffix: string) => url(`/groups/${IDS.group}/${suffix}`);

const invite = {
  id: '01900000-0000-7000-8000-0000000000d1',
  createdAt: '2026-03-01T12:00:00.000Z',
  expiresAt: '2026-03-08T12:00:00.000Z',
  createdBy: { memberId: IDS.bia, name: 'Bia Lima' },
  canRevoke: true,
};

const invitesRoute = (items: InviteList['items'] = []) =>
  http.get(api('invites'), () => HttpResponse.json({ items }));

const noContent = () => new HttpResponse(null, { status: 204 });

function open(group = makeGroup(), invites: InviteList['items'] = []) {
  server.use(groupRoute(group), invitesRoute(invites));
  return renderApp(path, { signedIn: true });
}

async function row(name: string) {
  const list = await screen.findByRole('list', { name: 'Membros' });
  return within(
    within(list)
      .getAllByRole('listitem')
      .find((item) => item.textContent.includes(name))!,
  );
}

describe('membros', () => {
  it('dá ao admin as ações sobre cada pessoa, sem remover a si mesmo', async () => {
    open();

    const me = await row('Ana Souza');
    expect(me.getByRole('button', { name: 'Deixar de ser admin' })).toBeInTheDocument();
    expect(me.queryByRole('button', { name: 'Remover' })).not.toBeInTheDocument();
    const bia = await row('Bia Lima');
    expect(bia.getByRole('button', { name: 'Tornar admin' })).toBeInTheDocument();
    expect(bia.getByRole('button', { name: 'Remover' })).toBeInTheDocument();
  });

  it('não mostra ações de admin a um membro comum', async () => {
    open(makeGroup({ role: 'MEMBER' }));

    const bia = await row('Bia Lima');
    expect(bia.queryByRole('button')).not.toBeInTheDocument();
  });

  it('promove alguém', async () => {
    const { user } = open();
    let body: unknown;
    server.use(
      http.patch(api(`members/${IDS.bia}`), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(makeGroup().members[1]);
      }),
    );

    await user.click((await row('Bia Lima')).getByRole('button', { name: 'Tornar admin' }));

    await expect.poll(() => body).toEqual({ role: 'ADMIN' });
  });

  it('explica por que não pode rebaixar o último admin', async () => {
    const { user } = open();
    server.use(
      http.patch(api(`members/${IDS.ana}`), () =>
        apiError(409, 'LAST_ADMIN', 'O grupo precisa de um admin'),
      ),
    );

    await user.click((await row('Ana Souza')).getByRole('button', { name: 'Deixar de ser admin' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('O grupo precisa de um admin');
  });

  it('mostra a recusa de remover quem tem saldo', async () => {
    const { user } = open();
    server.use(
      http.delete(api(`members/${IDS.bia}`), () =>
        apiError(409, 'MEMBER_HAS_BALANCE', 'Bia precisa zerar o saldo'),
      ),
    );

    await user.click((await row('Bia Lima')).getByRole('button', { name: 'Remover' }));
    const dialog = within(screen.getByRole('dialog'));
    await user.click(dialog.getByRole('button', { name: 'Remover' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent('zerar o saldo');
  });

  it('sai do grupo e volta para a lista', async () => {
    const { user, router } = open();
    server.use(http.post(api('leave'), noContent), groupListRoute());

    await user.click(await screen.findByRole('button', { name: 'Sair do grupo' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Sair' }));

    await expect.poll(() => router.state.location.pathname).toBe('/');
    expect(await screen.findByText(/não participa de nenhum grupo/)).toBeInTheDocument();
  });
});

describe('convites', () => {
  it('gera um link e permite copiá-lo', async () => {
    const link = 'http://localhost:5173/invite/segredo';
    const { user } = open();
    server.use(
      http.post(api('invites'), () =>
        HttpResponse.json(
          { id: invite.id, token: 'segredo', url: link, expiresAt: invite.expiresAt },
          { status: 201 },
        ),
      ),
    );

    await user.click(await screen.findByRole('button', { name: 'Gerar link de convite' }));
    expect(await screen.findByLabelText('Link de convite')).toHaveValue(link);
    await user.click(screen.getByRole('button', { name: 'Copiar link' }));

    expect(await navigator.clipboard.readText()).toBe(link);
  });

  it('revoga um convite ativo', async () => {
    let revoked = false;
    const { user } = open(makeGroup(), [invite]);
    server.use(
      http.delete(api(`invites/${invite.id}`), () => {
        revoked = true;
        return noContent();
      }),
    );

    expect(await screen.findByText(/Convite de Bia Lima/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Revogar' }));

    await expect.poll(() => revoked).toBe(true);
  });

  it('não oferece revogar o que a pessoa não pode', async () => {
    open(makeGroup(), [{ ...invite, canRevoke: false }]);

    await screen.findByText(/Convite de Bia Lima/);
    expect(screen.queryByRole('button', { name: 'Revogar' })).not.toBeInTheDocument();
  });
});
