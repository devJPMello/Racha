import type { AuthSession, User } from '@racha/shared';
import * as SecureStore from 'expo-secure-store';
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
}
