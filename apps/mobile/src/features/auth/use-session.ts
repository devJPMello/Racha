import type { User } from '@racha/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { session, type SessionState } from '../../lib/api/session';
import { discardNotifications } from '../notifications/notification-bridge';

/** Estado da sessão, recuperando-a na abertura do app. */
export function useSession(): SessionState {
  const state = useSyncExternalStore(session.subscribe, session.getState);
  const queryClient = useQueryClient();

  useEffect(() => {
    void session.restore();
  }, []);

  // Quem entrar depois não pode ver nada do que esta pessoa carregou.
  const wasSignedIn = useRef(false);
  useEffect(() => {
    if (state.status === 'authenticated') wasSignedIn.current = true;
    if (state.status !== 'anonymous') return;
    discardNotifications();
    // Só depois de alguém sair: limpar na abertura descartaria o que uma tela pública, como a
    // do convite, já está carregando.
    if (wasSignedIn.current) {
      wasSignedIn.current = false;
      queryClient.clear();
    }
  }, [state.status, queryClient]);

  return state;
}

/** A pessoa logada, ou `null`. */
export function useCurrentUser(): User | null {
  const state = useSyncExternalStore(session.subscribe, session.getState);
  return state.status === 'authenticated' ? state.user : null;
}
