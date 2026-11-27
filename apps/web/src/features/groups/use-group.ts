import type { Group } from '@racha/shared';
import { useOutletContext } from 'react-router';

export interface GroupContext {
  group: Group;
}

/** O grupo da rota. Só funciona dentro de `GroupLayout`. */
export function useGroup(): Group {
  return useOutletContext<GroupContext>().group;
}
