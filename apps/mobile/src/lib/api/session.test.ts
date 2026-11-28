import { apiError, fakeApi, ok } from '../../test/fake-api';
import { authSession, signedIn, storedToken } from '../../test/fixtures';
import { api } from './client';
import { REQUEST_TIMEOUT_MS, send } from './send';
import { session } from './session';

describe('sessão', () => {
  it('faz uma só renovação para chamadas simultâneas', async () => {
    await signedIn();

    await Promise.all([session.refresh(), session.refresh(), session.refresh()]);

    expect(fakeApi.calls).toHaveLength(1);
  });

  it('renova o access token vencido e repete a chamada uma vez', async () => {
    await signedIn();
    await session.restore();
    fakeApi.on('POST /auth/refresh', ok(authSession('2')));
    fakeApi.on('GET /groups', ({ authorization }) =>
      authorization === 'Bearer access-2'
        ? ok({ items: [] })
        : apiError(401, 'UNAUTHENTICATED', 'Autenticação necessária'),
    );

    await expect(Promise.all([api('/groups'), api('/groups')])).resolves.toHaveLength(2);

    expect(fakeApi.calls.filter((call) => call.route === 'POST /auth/refresh')).toHaveLength(2);
    expect(await storedToken()).toBe('refresh-2');
  });

  it('encerra a sessão quando nem a renovação é aceita', async () => {
    await signedIn();
    await session.restore();
    fakeApi.on('POST /auth/refresh', apiError(401, 'INVALID_REFRESH_TOKEN', 'Entre novamente'));
    fakeApi.on('GET /groups', apiError(401, 'UNAUTHENTICATED', 'Autenticação necessária'));

    await expect(api('/groups')).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });

    expect(session.getState()).toEqual({ status: 'anonymous' });
    expect(await storedToken()).toBeNull();
  });

  it('sai só depois da renovação em andamento, revogando o token mais novo', async () => {
    await signedIn();
    fakeApi.on('POST /auth/logout', ok());

    await Promise.all([session.refresh(), session.signOut()]);

    expect(fakeApi.calls.at(-1)).toMatchObject({
      route: 'POST /auth/logout',
      body: { refreshToken: 'refresh-1' },
    });
    expect(session.getState()).toEqual({ status: 'anonymous' });
  });
});

describe('send', () => {
  it('desiste de uma requisição que não responde', async () => {
    jest.useFakeTimers();
    jest.spyOn(globalThis, 'fetch').mockImplementation(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init!.signal!.addEventListener('abort', () => reject(new Error('abortada')));
        }),
    );

    const failure = expect(send('/groups')).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
    await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);

    await failure;
    jest.useRealTimers();
  });

  it('monta a consulta, ignorando o que não foi informado', async () => {
    fakeApi.on('GET /groups', ok({}));

    await send('/groups', { query: { cursor: 'a b&c', limit: 20, other: undefined } });

    expect(fakeApi.calls[0]!.query).toBe('cursor=a%20b%26c&limit=20');
  });
});
