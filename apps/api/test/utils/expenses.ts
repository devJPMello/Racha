import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Group } from '@racha/shared';
import { registerUser, type TestUser } from './api';
import { resetDatabase } from './database';
import { addMember, createGroup } from './groups';

export interface Household {
  group: Group;
  /** Admin do grupo. Entrou primeiro. */
  ana: TestUser;
  bia: TestUser;
  caio: TestUser;
  /** Ids de membro, usados nas despesas. */
  ids: { ana: string; bia: string; caio: string };
  path: string;
}

/** Grupo com três pessoas, o cenário comum dos testes de despesas. */
export async function createHousehold(app: NestExpressApplication): Promise<Household> {
  await resetDatabase(app);
  const ana = await registerUser(app, 'Ana');
  const bia = await registerUser(app, 'Bia');
  const caio = await registerUser(app, 'Caio');
  const group = await createGroup(ana);
  const ids = {
    ana: group.myMemberId,
    bia: await addMember(app, group, bia),
    caio: await addMember(app, group, caio),
  };

  return { group, ana, bia, caio, ids, path: `/api/groups/${group.id}/expenses` };
}

export function equalSplit(...memberIds: string[]) {
  return { type: 'EQUAL' as const, participants: memberIds.map((memberId) => ({ memberId })) };
}

export function expensePayload({ ids }: Household, overrides: object = {}) {
  return {
    description: 'Mercado',
    amountCents: 10_000,
    date: '2026-03-15',
    category: 'GROCERIES',
    payerId: ids.ana,
    split: equalSplit(ids.ana, ids.bia, ids.caio),
    ...overrides,
  };
}
