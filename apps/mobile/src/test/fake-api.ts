import type { ErrorCode } from '@racha/shared';
import { API_URL } from '../lib/config';

export interface FakeRequest {
  body: unknown;
  query: string;
  authorization: string | undefined;
}

export interface FakeResponse {
  status: number;
  body?: unknown;
}

type Handler = (request: FakeRequest) => FakeResponse | Promise<FakeResponse>;

export const ok = (body?: unknown, status = body === undefined ? 204 : 200): FakeResponse => ({
  status,
  body,
});

export const apiError = (status: number, code: ErrorCode, message: string): FakeResponse => ({
  status,
  body: { statusCode: status, code, message },
});

/** Responde no lugar da rede. As rotas são declaradas como `'GET /groups'`. */
class FakeApi {
  private routes = new Map<string, Handler>();
  /** Requisições recebidas, na ordem. */
  calls: (FakeRequest & { route: string })[] = [];
  unexpected: string[] = [];

  install(): void {
    this.routes.clear();
    this.calls = [];
    this.unexpected = [];
    jest.spyOn(globalThis, 'fetch').mockImplementation((input, init) => this.answer(input, init));
  }

  on(route: string, response: FakeResponse | Handler): void {
    this.routes.set(route, typeof response === 'function' ? response : () => response);
  }

  private async answer(input: unknown, init?: RequestInit): Promise<Response> {
    const [path = '', query = ''] = String(input).replace(`${API_URL}/api`, '').split('?');
    const route = `${init?.method ?? 'GET'} ${path}`;
    const request: FakeRequest = {
      body: typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined,
      query,
      authorization: (init?.headers as Record<string, string> | undefined)?.Authorization,
    };
    this.calls.push({ route, ...request });

    const handler = this.routes.get(route);
    if (!handler) {
      this.unexpected.push(route);
      throw new Error(`Requisição sem resposta no teste: ${route}`);
    }
    const { status, body } = await handler(request);
    return {
      ok: status >= 200 && status < 300,
      status,
      json: () => Promise.resolve(body),
    } as Response;
  }
}

export const fakeApi = new FakeApi();
