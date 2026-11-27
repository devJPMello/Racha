import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect } from 'react';
import type { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { session } from '../lib/api/session';

interface AppProps {
  router: ReturnType<typeof createBrowserRouter>;
  queryClient: QueryClient;
}

const currentUserId = () => {
  const state = session.getState();
  return state.status === 'authenticated' ? state.user.id : null;
};

export function App({ router, queryClient }: AppProps) {
  useEffect(() => {
    if (session.getState().status === 'loading') void session.restore();
  }, []);

  // Os dados em cache pertencem a um usuário: ao trocar de conta, são descartados.
  useEffect(() => {
    let userId = currentUserId();
    return session.subscribe(() => {
      const next = currentUserId();
      if (userId && next !== userId) queryClient.clear();
      userId = next;
    });
  }, [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
