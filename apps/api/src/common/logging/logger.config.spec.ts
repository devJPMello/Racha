import { redactUrl, serializeRequest } from './logger.config';

describe('redactUrl', () => {
  it.each([
    ['/api/invites/abc123', '/api/invites/[redacted]'],
    ['/api/invites/abc123/accept', '/api/invites/[redacted]/accept'],
    ['/api/invites/abc123?x=1', '/api/invites/[redacted]?x=1'],
  ])('oculta o token de convite em %s', (url, expected) => {
    expect(redactUrl(url)).toBe(expected);
  });

  it.each(['/api/groups/1/invites/2', '/api/groups', '/health'])('mantém %s', (url) => {
    expect(redactUrl(url)).toBe(url);
  });
});

describe('serializeRequest', () => {
  it('não leva para o log cabeçalhos com segredos', () => {
    const logged = serializeRequest({
      id: '1',
      method: 'POST',
      url: '/api/invites/token-secreto/accept',
      raw: { ip: '203.0.113.7' },
      headers: {
        'user-agent': 'teste',
        'x-forwarded-for': '203.0.113.7',
        authorization: 'Bearer token-secreto',
        cookie: 'racha_refresh=token-secreto',
        referer: 'http://localhost:5173/invite/token-secreto',
      },
    });

    expect(JSON.stringify(logged)).not.toContain('token-secreto');
    expect(logged).toMatchObject({ method: 'POST', userAgent: 'teste', ip: '203.0.113.7' });
  });
});
