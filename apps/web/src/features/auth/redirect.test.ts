import { describe, expect, it } from 'vitest';
import { safeReturnPath, withReturnPath } from './redirect';

describe('safeReturnPath', () => {
  it.each(['/', '/grupos/1', '/invite/abc?x=1'])('aceita %s', (path) => {
    expect(safeReturnPath(path)).toBe(path);
  });

  it.each([
    null,
    '',
    '//site-falso.com',
    '/\\site-falso.com',
    'https://site-falso.com',
    'javascript:alert(1)',
    'grupos',
  ])('troca %s pela página inicial', (path) => {
    expect(safeReturnPath(path)).toBe('/');
  });
});

describe('withReturnPath', () => {
  it('codifica o endereço de volta', () => {
    expect(withReturnPath('/entrar', '/invite/a b')).toBe('/entrar?voltar=%2Finvite%2Fa+b');
  });

  it('omite o parâmetro quando o destino é a página inicial', () => {
    expect(withReturnPath('/entrar', '/')).toBe('/entrar');
  });
});
