import type { AuthSession, Expense, Group, GroupBalances, User } from '@racha/shared';
import * as SecureStore from 'expo-secure-store';
import { act } from 'expo-router/testing-library';
import { Alert } from 'react-native';
import { fakeApi, ok } from './fake-api';

export const user: User = {
  id: '019b0000-0000-7000-8000-00000000000a',
  name: 'Ana Souza',
  email: 'ana@example.com',
  pix: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

export const authSession = (suffix = '1'): AuthSession => ({
  accessToken: `access-${suffix}`,
  refreshToken: `refresh-${suffix}`,
  user,
});

export const storedToken = () => SecureStore.getItemAsync('racha.refresh-token');

/** Como se a pessoa já tivesse entrado antes: há um token no cofre e ele ainda vale. */
export async function signedIn(): Promise<void> {
  await SecureStore.setItemAsync('racha.refresh-token', 'refresh-0');
  fakeApi.on('POST /auth/refresh', ok(authSession()));
  fakeApi.on('GET /groups', ok({ items: [], nextCursor: null }));
  fakeApi.on('PUT /notifications/device', ok());
}

export const IDS = {
  group: '019b0000-0000-7000-8000-0000000000f0',
  ana: '019b0000-0000-7000-8000-0000000000a1',
  bia: '019b0000-0000-7000-8000-0000000000b2',
  caio: '019b0000-0000-7000-8000-0000000000c3',
  expense: '019b0000-0000-7000-8000-0000000000e1',
};

const member = (id: string, name: string, leftAt: string | null = null) => ({
  id,
  userId: id === IDS.ana ? user.id : id,
  name,
  role: 'MEMBER' as const,
  joinedAt: '2026-01-01T00:00:00.000Z',
  leftAt,
  hasPixKey: false,
});

/** Ana (quem usa o app), Bia, Caio e alguém que já saiu. */
export const group: Group = {
  id: IDS.group,
  name: 'Apê',
  description: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  role: 'ADMIN',
  myMemberId: IDS.ana,
  members: [
    member(IDS.ana, 'Ana Souza'),
    member(IDS.bia, 'Bia Lima'),
    member(IDS.caio, 'Caio Reis'),
    member('019b0000-0000-7000-8000-0000000000d4', 'Duda Melo', '2026-02-01T00:00:00.000Z'),
  ],
};

export const balances: GroupBalances = {
  members: [
    {
      memberId: IDS.ana,
      name: 'Ana Souza',
      active: true,
      paidCents: 9_000,
      shareCents: 3_000,
      sentCents: 0,
      receivedCents: 0,
      balanceCents: 6_000,
    },
  ],
  transfers: [],
  strategy: 'EXACT',
};

export const expense: Expense = {
  id: IDS.expense,
  groupId: IDS.group,
  description: 'Mercado',
  amountCents: 9_000,
  date: '2026-03-15',
  category: 'GROCERIES',
  splitType: 'EQUAL',
  payerId: IDS.bia,
  createdById: IDS.bia,
  version: 1,
  createdAt: '2026-03-15T12:00:00.000Z',
  updatedAt: '2026-03-15T12:00:00.000Z',
  shares: [IDS.ana, IDS.bia, IDS.caio].map((memberId) => ({
    memberId,
    amountCents: 3_000,
    inputValue: null,
  })),
  canEdit: false,
};

export const page = <T>(items: T[], nextCursor: string | null = null) => ({ items, nextCursor });

/** As leituras que a tela de um grupo faz. */
export function serveGroup(expenses: Expense[] = [expense]): void {
  fakeApi.on(`GET /groups/${IDS.group}`, ok(group));
  fakeApi.on(`GET /groups/${IDS.group}/balances`, ok(balances));
  fakeApi.on(`GET /groups/${IDS.group}/expenses`, ok(page(expenses)));
}

/** `formatCents` separa o "R$" com um espaço que não quebra linha. */
export const money = (text: string) => new RegExp(text.replace('$', '\\$').replace(/ /g, '\\s'));

/** Toca em um botão do último diálogo aberto com `Alert.alert`. */
export async function confirmAlert(
  alert: jest.SpiedFunction<typeof Alert.alert>,
  label: string,
): Promise<void> {
  const button = alert.mock.calls.at(-1)?.[2]?.find((item) => item.text === label);
  expect(button).toBeDefined();
  await act(() => {
    button!.onPress?.();
  });
}
