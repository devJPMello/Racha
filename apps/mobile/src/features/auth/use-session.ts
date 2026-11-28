import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useSyncExternalStore } from 'react';
import { session, type SessionState } from '../../lib/api/session';

/** Estado da sessão, recuperando-a na abertura do app. */
export function useSession(): SessionState {
  const state = useSyncExternalStore(session.subscribe, session.getState);
  const queryClient = useQueryClient();

  useEffect(() => {
    void session.restore();
  }, []);

  // Quem entrar depois não pode ver nada do que esta pessoa carregou.
  useEffect(() => {
    if (state.status === 'anonymous') queryClient.clear();
  }, [state.status, queryClient]);

  return state;
}
