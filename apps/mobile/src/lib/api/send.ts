import { errorFromResponse, networkError, RequestError } from '@racha/shared';
import { API_URL } from '../config';

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  signal?: AbortSignal;
}

/** Em rede de celular uma conexão pode ficar pendurada sem nunca falhar. */
export const REQUEST_TIMEOUT_MS = 15_000;

function buildUrl(path: string, query: RequestOptions['query'] = {}): string {
  const search = Object.entries(query)
    .filter((entry): entry is [string, string | number] => entry[1] !== undefined)
    .map(([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(value)}`)
    .join('&');
  return `${API_URL}/api${path}${search ? `?${search}` : ''}`;
}

/** Uma chamada à API, sem renovação de sessão. Use `api()` nas telas. */
export async function send<T>(
  path: string,
  { method = 'GET', body, query, signal }: RequestOptions = {},
  accessToken?: string | null,
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, REQUEST_TIMEOUT_MS);
  signal?.addEventListener('abort', abort);

  try {
    const response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) {
      const problem: unknown = await response.json().catch(() => undefined);
      throw errorFromResponse(response.status, problem);
    }
    return (response.status === 204 ? undefined : await response.json()) as T;
  } catch (error) {
    // Cancelamento pedido por quem chamou não é uma falha.
    if (error instanceof RequestError || signal?.aborted) throw error;
    throw networkError();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}
