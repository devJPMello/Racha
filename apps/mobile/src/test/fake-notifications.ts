/** Faz o papel do `expo-notifications`, que é um módulo nativo. */
import { useSyncExternalStore } from 'react';

interface Response {
  actionIdentifier: string;
  notification: { request: { content: { data: unknown } } };
}

type Listener = () => void;

const DEFAULT_ACTION_IDENTIFIER = 'tocou';

function createState() {
  return {
    permission: { granted: true, canAskAgain: true },
    /** O que a pessoa responde quando o app pede permissão. */
    answer: true,
    token: 'ExponentPushToken[teste]' as string | Error,
    response: null as Response | null,
    /** O Expo Go do Android recusa o canal e lança ao observar o token. */
    expoGo: false,
  };
}

let state = createState();
const responseListeners = new Set<Listener>();
const received = new Set<Listener>();
const rotated = new Set<Listener>();

const subscribe = (set: Set<Listener>) => (listener: Listener) => {
  set.add(listener);
  return { remove: () => set.delete(listener) };
};

function setResponse(response: Response | null): void {
  state.response = response;
  responseListeners.forEach((listener) => listener());
}

export const module = {
  AndroidImportance: { HIGH: 6 },
  DEFAULT_ACTION_IDENTIFIER,
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(() =>
    state.expoGo ? Promise.reject(new Error('canal recusado')) : Promise.resolve(null),
  ),
  getPermissionsAsync: jest.fn(() => Promise.resolve({ ...state.permission })),
  requestPermissionsAsync: jest.fn(() => {
    state.permission = { granted: state.answer, canAskAgain: true };
    return Promise.resolve({ ...state.permission });
  }),
  getExpoPushTokenAsync: jest.fn(() =>
    state.token instanceof Error
      ? Promise.reject(state.token)
      : Promise.resolve({ data: state.token }),
  ),
  addNotificationReceivedListener: subscribe(received),
  addPushTokenListener: (listener: Listener) => {
    if (state.expoGo) throw new Error('Push indisponível no Expo Go');
    return subscribe(rotated)(listener);
  },
  useLastNotificationResponse: () =>
    useSyncExternalStore(
      (listener) => {
        responseListeners.add(listener);
        return () => responseListeners.delete(listener);
      },
      () => state.response,
    ),
  clearLastNotificationResponse: jest.fn(() => setResponse(null)),
  dismissAllNotificationsAsync: jest.fn(() => Promise.resolve()),
};

/** Controles dos testes. */
export const fakeNotifications = {
  reset(): void {
    state = createState();
    received.clear();
    rotated.clear();
    responseListeners.clear();
  },
  configure(changes: Partial<ReturnType<typeof createState>>): void {
    Object.assign(state, changes);
  },
  /** Como se a pessoa tocasse em uma notificação com estes dados. */
  tap(data: unknown): void {
    setResponse({
      actionIdentifier: DEFAULT_ACTION_IDENTIFIER,
      notification: { request: { content: { data } } },
    });
  },
  receive(): void {
    received.forEach((listener) => listener());
  },
  rotateToken(token: string): void {
    state.token = token;
    rotated.forEach((listener) => listener());
  },
};
