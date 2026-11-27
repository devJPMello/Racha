import type { Activity } from '@racha/shared';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { apiError, url } from '../../test/api';
import { groupRoute, IDS, page } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import { server } from '../../test/server';

const path = `/grupos/${IDS.group}/atividade`;
const activityUrl = url(`/groups/${IDS.group}/activity`);
const EXPENSE_ID = '01900000-0000-7000-8000-0000000000e1';

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

function event(id: string, overrides: Partial<Activity> = {}): Activity {
  return {
    id,
    type: 'EXPENSE_CREATED',
    createdAt: new Date().toISOString(),
    actor: { memberId: IDS.bia, name: 'Bia Lima' },
    expenseId: EXPENSE_ID,
    metadata: { description: 'Mercado', amountCents: 10_000 },
    ...overrides,
  } as Activity;
}

const joined = event('2', {
  type: 'MEMBER_JOINED',
  expenseId: null,
  createdAt: hoursAgo(72),
  metadata: { name: 'Bia Lima' },
});

const open = () => renderApp(path, { signedIn: true });

describe('atividade do grupo', () => {
  it('agrupa por dia e liga às despesas que existem', async () => {
    server.use(
      groupRoute(),
      http.get(activityUrl, () => HttpResponse.json(page([event('1'), joined]))),
    );

    open();

    const today = within(await screen.findByRole('region', { name: 'Hoje' }));
    expect(today.getByRole('link', { name: /Bia Lima lançou “Mercado”/ })).toHaveAttribute(
      'href',
      `/grupos/${IDS.group}/despesas/${EXPENSE_ID}`,
    );
    // Entrar no grupo não leva a lugar nenhum.
    const older = screen.getByText('Bia Lima entrou no grupo');
    expect(older.closest('a')).toBeNull();
    expect(screen.getAllByRole('region')).toHaveLength(2);
  });

  it('não liga a uma despesa excluída', async () => {
    const deleted = event('1', { type: 'EXPENSE_DELETED', expenseId: null });
    server.use(
      groupRoute(),
      http.get(activityUrl, () => HttpResponse.json(page([deleted]))),
    );

    open();

    const title = await screen.findByText('Bia Lima excluiu “Mercado”');
    expect(title.closest('a')).toBeNull();
  });

  it('carrega eventos mais antigos sob demanda', async () => {
    server.use(
      groupRoute(),
      http.get(activityUrl, ({ request }) =>
        HttpResponse.json(
          new URL(request.url).searchParams.has('cursor')
            ? page([joined])
            : page([event('1')], 'abc'),
        ),
      ),
    );
    const { user } = open();

    await user.click(await screen.findByRole('button', { name: 'Carregar mais' }));

    expect(await screen.findByText('Bia Lima entrou no grupo')).toBeInTheDocument();
  });

  it('mostra a falha e permite tentar de novo', async () => {
    server.use(
      groupRoute(),
      http.get(activityUrl, () => apiError(500, 'INTERNAL_ERROR', 'Ops')),
    );
    const { user } = open();
    expect(await screen.findByRole('alert')).toHaveTextContent('Ops');

    server.use(http.get(activityUrl, () => HttpResponse.json(page([]))));
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByText('Nada aconteceu por aqui ainda.')).toBeInTheDocument();
  });
});
