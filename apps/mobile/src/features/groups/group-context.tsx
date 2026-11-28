import type { Group } from '@racha/shared';
import { createContext, type ReactNode, useContext } from 'react';
import { useUuidParam } from '../../lib/use-uuid-param';
import { LoadError, Loading } from '../../ui/feedback';
import { useGroupQuery } from './api';
import { NotFound } from './not-found';

const GroupContext = createContext<Group | null>(null);

/** O grupo da tela atual, já carregado. */
export function useGroup(): Group {
  const group = useContext(GroupContext);
  if (!group) throw new Error('Use dentro de <WithGroup>');
  return group;
}

function LoadGroup({ groupId, children }: { groupId: string; children: ReactNode }) {
  const group = useGroupQuery(groupId);

  if (group.isPending) return <Loading />;
  // Uma falha ao atualizar não derruba a tela que já carregou, a não ser a perda do acesso.
  const lostAccess = group.error && 'status' in group.error && group.error.status === 404;
  if (!group.data || lostAccess) {
    return <LoadError error={group.error} onRetry={() => void group.refetch()} />;
  }
  return <GroupContext value={group.data}>{children}</GroupContext>;
}

/** Carrega o grupo do endereço e só então mostra a tela. */
export function WithGroup({ children }: { children: ReactNode }) {
  const groupId = useUuidParam('groupId');
  return groupId ? <LoadGroup groupId={groupId}>{children}</LoadGroup> : <NotFound />;
}
