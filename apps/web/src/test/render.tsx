import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { App } from '../app/app';
import { createQueryClient } from '../app/query-client';
import { routes } from '../app/routes';
import { session } from '../lib/api/session';
import { authSession } from './api';

/** Renderiza o app inteiro em um endereço, como o navegador faria. */
export function renderApp(path = '/', { signedIn = false } = {}) {
  if (signedIn) session.signIn(authSession());

  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const queryClient = createQueryClient();
  // Nos testes, uma falha aparece de imediato.
  queryClient.setDefaultOptions({ queries: { retry: false } });

  const user = userEvent.setup();
  render(<App router={router} queryClient={queryClient} />);
  return { router, user };
}
