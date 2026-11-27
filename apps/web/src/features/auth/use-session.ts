import type { User } from '@racha/shared';
import { useSyncExternalStore } from 'react';
import { session } from '../../lib/api/session';

export function useSession() {
  return useSyncExternalStore(session.subscribe, session.getState);
}

/** Usuário logado, ou `null`. */
export function useCurrentUser(): User | null {
  const state = useSession();
  return state.status === 'authenticated' ? state.user : null;
}
