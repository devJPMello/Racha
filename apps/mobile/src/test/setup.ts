import { forgetInvite } from '../features/members/pending-invite';
import { forgetPermissionRequest } from '../features/notifications/push';
import { session } from '../lib/api/session';
import { fakeApi } from './fake-api';
import { fakeNotifications } from './fake-notifications';

// O cofre do sistema não existe no Node: um mapa em memória faz o papel dele.
jest.mock('expo-secure-store', () => {
  const items = new Map<string, string>();
  return {
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 0,
    getItemAsync: (key: string) => Promise.resolve(items.get(key) ?? null),
    setItemAsync: (key: string, value: string) => Promise.resolve(void items.set(key, value)),
    deleteItemAsync: (key: string) => Promise.resolve(void items.delete(key)),
  };
});

// Também é um módulo nativo. Uma sequência basta para os testes.
jest.mock('expo-crypto', () => {
  let count = 0;
  return {
    randomUUID: () => `00000000-0000-4000-8000-${String(++count).padStart(12, '0')}`,
  };
});

// As fontes são carregadas pelo sistema; nos testes, já estão prontas.
jest.mock('expo-font', () => ({
  ...jest.requireActual<typeof import('expo-font')>('expo-font'),
  useFonts: () => [true, null],
}));

jest.mock('expo-clipboard', () => {
  let content = '';
  return {
    getStringAsync: () => Promise.resolve(content),
    setStringAsync: (text: string) => {
      content = text;
      return Promise.resolve(true);
    },
  };
});

jest.mock('@react-native-community/datetimepicker', () =>
  jest.requireActual<typeof import('./fake-date-picker')>('./fake-date-picker'),
);

jest.mock(
  'expo-notifications',
  () => jest.requireActual<typeof import('./fake-notifications')>('./fake-notifications').module,
);

beforeEach(async () => {
  fakeNotifications.reset();
  session.reset();
  const SecureStore = jest.requireMock<typeof import('expo-secure-store')>('expo-secure-store');
  await SecureStore.deleteItemAsync('racha.refresh-token');
  fakeApi.install();
});

afterEach(() => {
  // Uma requisição sem resposta declarada é um erro do teste ou da tela.
  expect(fakeApi.unexpected).toEqual([]);
  jest.restoreAllMocks();
  jest.clearAllMocks();
  forgetPermissionRequest();
  forgetInvite();
});
