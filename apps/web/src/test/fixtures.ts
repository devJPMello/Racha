import type { Group, GroupMember, GroupSummary } from '@racha/shared';
import { http, HttpResponse } from 'msw';
import { ANA, url } from './api';

export const IDS = {
  group: '01900000-0000-7000-8000-000000000001',
  ana: '01900000-0000-7000-8000-0000000000a1',
  bia: '01900000-0000-7000-8000-0000000000b1',
  caio: '01900000-0000-7000-8000-0000000000c1',
};

export function member(id: string, name: string, overrides: Partial<GroupMember> = {}) {
  return {
    id,
    userId: id === IDS.ana ? ANA.id : id,
    name,
    role: 'MEMBER',
    joinedAt: '2026-01-01T12:00:00.000Z',
    leftAt: null,
    hasPixKey: false,
    ...overrides,
  } satisfies GroupMember;
}

/** Grupo com três pessoas; quem está logada é a Ana, admin. */
export function makeGroup(overrides: Partial<Group> = {}): Group {
  return {
    id: IDS.group,
    name: 'Apê',
    description: 'Contas da casa',
    createdAt: '2026-01-01T12:00:00.000Z',
    role: 'ADMIN',
    myMemberId: IDS.ana,
    members: [
      member(IDS.ana, 'Ana Souza', { role: 'ADMIN' }),
      member(IDS.bia, 'Bia Lima'),
      member(IDS.caio, 'Caio Reis'),
    ],
    ...overrides,
  };
}

export function makeSummary(overrides: Partial<GroupSummary> = {}): GroupSummary {
  return {
    id: IDS.group,
    name: 'Apê',
    description: null,
    createdAt: '2026-01-01T12:00:00.000Z',
    role: 'ADMIN',
    memberCount: 3,
    myBalanceCents: 0,
    ...overrides,
  };
}

export const page = <T>(items: T[], nextCursor: string | null = null) => ({ items, nextCursor });

export const groupRoute = (group: Group = makeGroup()) =>
  http.get(url(`/groups/${group.id}`), () => HttpResponse.json(group));

export const groupListRoute = (items: GroupSummary[] = []) =>
  http.get(url('/groups'), () => HttpResponse.json(page(items)));

/** A página do grupo abre na aba de despesas, que busca a lista. */
export const noExpensesRoute = http.get(url(`/groups/${IDS.group}/expenses`), () =>
  HttpResponse.json(page([])),
);
