import { redactUrl } from './logger.config';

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
