import { describe, expect, it } from 'vitest';
import { errorFromResponse, errorMessage, networkError } from './request-error.js';

describe('errorFromResponse', () => {
  it('usa o código e a mensagem da API, mesmo com campos que ainda não conhece', () => {
    const error = errorFromResponse(409, {
      statusCode: 409,
      code: 'VERSION_CONFLICT',
      message: 'A despesa foi alterada',
      novo: true,
    });

    expect(error).toMatchObject({ status: 409, code: 'VERSION_CONFLICT', details: [] });
    expect(errorMessage(error)).toBe('A despesa foi alterada');
  });

  it.each([
    [502, 'INTERNAL_ERROR'],
    [404, 'BAD_REQUEST'],
  ])('explica uma resposta %i que não veio da API', (status, code) => {
    const error = errorFromResponse(status, '<html>');

    expect(error.code).toBe(code);
    expect(error.message).toMatch(/não respondeu como esperado/);
  });
});

describe('errorMessage', () => {
  it('não mostra detalhes de uma falha inesperada', () => {
    expect(errorMessage(new TypeError('x is undefined'))).toBe('Algo deu errado. Tente novamente.');
    expect(errorMessage(networkError())).toMatch(/Sem conexão/);
  });
});
