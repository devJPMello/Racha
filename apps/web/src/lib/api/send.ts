import { AUTH_TRANSPORT_HEADER, errorFromResponse, networkError } from '@racha/shared';

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  signal?: AbortSignal;
}

function buildUrl(path: string, query: RequestOptions['query']): URL {
  const url = new URL(`/api${path}`, window.location.origin);
  for (const [name, value] of Object.entries(query ?? {})) {
    if (value !== undefined) {
      url.searchParams.set(name, String(value));
    }
  }
  return url;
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
    throw networkError();
  }

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => undefined);
    throw errorFromResponse(response.status, body);
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}
