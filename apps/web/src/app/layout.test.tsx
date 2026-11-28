import { act, screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { url } from '../test/api';
import {
  groupListRoute,
  groupRoute,
  IDS,
  makeSummary,
  noExpensesRoute,
  page,
} from '../test/fixtures';
import { renderApp } from '../test/render';
import { server } from '../test/server';

let wide = false;
const listeners = new Set<() => void>();

/** O jsdom não tem `matchMedia`: aqui a largura da janela é escolhida pelo teste. */
function resize(toWide: boolean) {
  wide = toWide;
  listeners.forEach((notify) => notify());
}

beforeEach(() => {
  resize(false);
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return wide;
    },
    addEventListener: (_: string, notify: () => void) => listeners.add(notify),
    removeEventListener: (_: string, notify: () => void) => listeners.delete(notify),
  }));
  return () => vi.unstubAllGlobals();
});

const open = (path: string) => renderApp(path, { signedIn: true });
const groupPath = `/grupos/${IDS.group}`;

describe('navegação conforme a largura', () => {
  it('em tela larga, leva os grupos e as telas do grupo para a barra lateral', async () => {
    resize(true);
    server.use(
      groupRoute(),
      noExpensesRoute,
      groupListRoute([makeSummary(), makeSummary({ id: '2', name: 'Viagem' })]),
    );

    open(groupPath);

    const groups = await screen.findByRole('list', { name: 'Grupos' });
    expect(await within(groups).findByRole('link', { name: 'Viagem' })).toBeInTheDocument();
    // Um único menu de seções, sob o grupo aberto.
    const sections = within(groups).getByRole('navigation', { name: 'Seções do grupo' });
    expect(screen.getAllByRole('navigation', { name: 'Seções do grupo' })).toHaveLength(1);
    expect(within(sections).getByRole('link', { name: 'Despesas' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(await screen.findByRole('heading', { name: 'Apê' })).toBeInTheDocument();
    // A volta aos grupos está só na barra.
    expect(screen.getAllByRole('link', { name: 'Meus grupos' })).toHaveLength(1);
  });

  it('mostra o grupo aberto mesmo quando ele não veio na primeira página', async () => {
    resize(true);
    server.use(
      groupRoute(),
      noExpensesRoute,
      http.get(url('/groups'), () =>
        HttpResponse.json(page([makeSummary({ id: '2', name: 'Viagem' })], 'abc')),
      ),
    );

    open(groupPath);

    const groups = await screen.findByRole('list', { name: 'Grupos' });
    expect(await within(groups).findByRole('link', { name: 'Apê' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver todos os grupos' })).toBeInTheDocument();
  });

  it('em tela estreita, mantém as seções na própria página', async () => {
    server.use(groupRoute(), noExpensesRoute);

    open(groupPath);

    expect(await screen.findByRole('navigation', { name: 'Seções do grupo' })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Grupos' })).not.toBeInTheDocument();
  });

  it('não perde o que foi digitado quando a janela muda de largura', async () => {
    server.use(groupRoute(), groupListRoute([makeSummary()]));
    const { user } = open(`${groupPath}/despesas/nova`);

    await user.type(await screen.findByLabelText('Descrição'), 'Jantar');
    act(() => resize(true));

    expect(await screen.findByRole('list', { name: 'Grupos' })).toBeInTheDocument();
    expect(screen.getByLabelText('Descrição')).toHaveValue('Jantar');
  });
});
