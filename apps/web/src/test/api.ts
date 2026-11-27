import type { ApiError, AuthSession, User } from '@racha/shared';
import { http, HttpResponse } from 'msw';

export const ANA: User = {
  id: '01900000-0000-7000-8000-00000000000a',
  name: 'Ana Souza',
  email: 'ana@example.com',
  pix: null,
  createdAt: '2026-01-01T12:00:00.000Z',
};

export const authSession = (accessToken = 'token-1', user = ANA): AuthSession => ({
  accessToken,
  user,
});

export function apiError(
  statusCode: number,
  code: ApiError['code'],
  message = 'Erro simulado',
  details?: ApiError['details'],
) {
  return HttpResponse.json<ApiError>(
    { statusCode, code, message, details },
    { status: statusCode },
  );
}

/** Caminho completo de uma rota da API, para declarar respostas simuladas. */
export const url = (path: string) => `${window.location.origin}/api${path}`;

export const refreshSucceeds = (accessToken = 'token-1', user = ANA) =>
  http.post(url('/auth/refresh'), () => HttpResponse.json(authSession(accessToken, user)));

export const refreshFails = () =>
  http.post(url('/auth/refresh'), () => apiError(401, 'INVALID_REFRESH_TOKEN'));
