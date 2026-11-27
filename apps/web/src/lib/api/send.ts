import { apiErrorSchema, AUTH_TRANSPORT_HEADER } from '@racha/shared';
import { RequestError } from './errors';

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  signal?: AbortSignal;
}

// Aceita campos novos, para uma API mais recente não quebrar uma aba aberta há tempo.
const errorBody = apiErrorSchema.loose();

function buildUrl(path: string, query: RequestOptions['query']): URL {
  const url = new URL(`/api${path}`, window.location.origin);
  for (const [name, value] of Object.entries(query ?? {})) {
    if (value !== undefined) {
      url.searchParams.set(name, String(value));
    }
  }
  return url;
}

async function toError(response: Response): Promise<RequestError> {
  const parsed = errorBody.safeParse(await response.json().catch(() => undefined));

  if (parsed.success) {
    const { code, message, details } = parsed.data;
    return new RequestError(response.status, code, message, details);
  }
  // Resposta que não veio da API, como a de um proxy com o servidor fora do ar.
  return new RequestError(
    response.status,
    response.status >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST',
    'O servidor não respondeu como esperado. Tente novamente em instantes.',
  );
}

/** Uma chamada à API, sem renovação de sessão. Use `api()` nas telas. */
export async function send<T>(
  path: string,
  { method = 'GET', body, query, signal }: RequestOptions = {},
  accessToken?: string | null,
): Promise<T> {
  const headers = new Headers({ [AUTH_TRANSPORT_HEADER]: 'cookie' });
  if (body !== undefined) headers.set('Content-Type', 'application/json');
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      signal,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new RequestError(
      0,
      'NETWORK_ERROR',
      'Sem conexão com o servidor. Verifique a internet e tente de novo.',
    );
  }

  if (!response.ok) {
    throw await toError(response);
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}
