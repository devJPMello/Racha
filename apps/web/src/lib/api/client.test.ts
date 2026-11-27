import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { apiError, authSession, refreshFails, refreshSucceeds, url } from '../../test/api';
import { server } from '../../test/server';
import { api } from './client';
import { session } from './session';

/** Rota protegida que só aceita o token informado. */
const protectedRoute = (validToken: string) =>
  http.get(url('/groups'), ({ request }) =>
    request.headers.get('Authorization') === `Bearer ${validToken}`
      ? HttpResponse.json({ ok: true })
      : apiError(401, 'UNAUTHENTICATED'),
  );

/** Conta quantas vezes a sessão foi renovada. */
function countingRefresh(accessToken: string) {
  const counter = { calls: 0 };
  server.use(
    http.post(url('/auth/refresh'), () => {
      counter.calls += 1;
      return HttpResponse.json(authSession(accessToken));
    }),
  );
  return counter;
}

describe('api', () => {
  it('envia o token, o modo de cookie e a query', async () => {
    session.signIn(authSession('token-1'));
    let received: Request | undefined;
    server.use(
      http.get(url('/groups'), ({ request }) => {
        received = request;
        return HttpResponse.json({});
      }),
    );

    await api('/groups', { query: { limit: 5, cursor: undefined } });

    expect(received?.headers.get('Authorization')).toBe('Bearer token-1');
    expect(received?.headers.get('x-auth-transport')).toBe('cookie');
    expect(new URL(received!.url).search).toBe('?limit=5');
  });

  it('traduz o erro da API, com os detalhes por campo', async () => {
    const details = [{ field: 'name', message: 'Obrigatório' }];
    server.use(
      http.post(url('/groups'), () =>
        apiError(400, 'VALIDATION_ERROR', 'Dados inválidos', details),
      ),
    );

    await expect(api('/groups', { method: 'POST', body: {} })).rejects.toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Dados inválidos',
      details,
    });
  });

  it('explica uma resposta que não veio da API', async () => {
    server.use(http.get(url('/groups'), () => new HttpResponse('Bad Gateway', { status: 502 })));

    await expect(api('/groups')).rejects.toMatchObject({ status: 502, code: 'INTERNAL_ERROR' });
  });

  it('explica a falta de conexão', async () => {
    server.use(http.get(url('/groups'), () => HttpResponse.error()));

    await expect(api('/groups')).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  });

  it('aceita resposta sem corpo', async () => {
    server.use(http.delete(url('/groups/1'), () => new HttpResponse(null, { status: 204 })));

    await expect(api('/groups/1', { method: 'DELETE' })).resolves.toBeUndefined();
  });
});

describe('renovação da sessão', () => {
  it('renova o token vencido e repete a chamada', async () => {
    session.signIn(authSession('vencido'));
    server.use(refreshSucceeds('novo'), protectedRoute('novo'));

    await expect(api('/groups')).resolves.toEqual({ ok: true });
    expect(session.accessToken).toBe('novo');
  });

  it('faz uma única renovação para várias chamadas simultâneas', async () => {
    session.signIn(authSession('vencido'));
    const refresh = countingRefresh('novo');
    server.use(protectedRoute('novo'));

    await Promise.all([api('/groups'), api('/groups'), api('/groups')]);

    expect(refresh.calls).toBe(1);
  });

  it('encerra a sessão quando não dá para renovar', async () => {
    session.signIn(authSession('vencido'));
    server.use(refreshFails(), protectedRoute('novo'));

    await expect(api('/groups')).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });

    expect(session.getState()).toEqual({ status: 'anonymous' });
    expect(session.accessToken).toBeNull();
  });

  it('mantém a sessão em uma falha temporária', async () => {
    session.signIn(authSession('vencido'));
    server.use(
      http.post(url('/auth/refresh'), () => HttpResponse.error()),
      protectedRoute('novo'),
    );

    await expect(api('/groups')).rejects.toMatchObject({ code: 'NETWORK_ERROR' });

    expect(session.getState().status).toBe('authenticated');
  });

  it('repete uma vez quando outra renovação chegou primeiro', async () => {
    let calls = 0;
    server.use(
      http.post(url('/auth/refresh'), () =>
        ++calls === 1
          ? apiError(401, 'REFRESH_TOKEN_ALREADY_USED')
          : HttpResponse.json(authSession('novo')),
      ),
    );

    await expect(session.refresh()).resolves.toBe('novo');
  });

  it('não ressuscita uma sessão encerrada durante a renovação', async () => {
    session.signIn(authSession('token-1'));
    server.use(refreshSucceeds('novo'));

    const pending = session.refresh();
    session.end();

    await expect(pending).resolves.toBeNull();
    expect(session.getState()).toEqual({ status: 'anonymous' });
  });
});

describe('abertura e saída', () => {
  it('recupera a sessão pelo cookie', async () => {
    server.use(refreshSucceeds());

    await session.restore();

    expect(session.getState()).toMatchObject({
      status: 'authenticated',
      user: { name: 'Ana Souza' },
    });
  });

  it('fica anônimo sem cookie válido', async () => {
    server.use(refreshFails());

    await session.restore();

    expect(session.getState()).toEqual({ status: 'anonymous' });
  });

  it('distingue servidor fora do ar de falta de sessão', async () => {
    server.use(http.post(url('/auth/refresh'), () => HttpResponse.error()));

    await session.restore();

    expect(session.getState()).toEqual({ status: 'offline' });
  });

  it('revoga o token no servidor ao sair', async () => {
    session.signIn(authSession());
    let loggedOut = false;
    server.use(
      http.post(url('/auth/logout'), () => {
        loggedOut = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await session.signOut();

    expect(loggedOut).toBe(true);
    expect(session.getState()).toEqual({ status: 'anonymous', signedOut: true });
  });
});
