import { apiErrorSchema, type ErrorCode, type ErrorDetail } from './errors.js';

export type RequestErrorCode = ErrorCode | 'NETWORK_ERROR';

/** Falha em uma chamada à API, do ponto de vista do cliente. A mensagem pode ir para a tela. */
export class RequestError extends Error {
  override readonly name = 'RequestError';

  constructor(
    readonly status: number,
    readonly code: RequestErrorCode,
    message: string,
    /** Problemas por campo, para mostrar junto ao formulário. */
    readonly details: ErrorDetail[] = [],
  ) {
    super(message);
  }
}

// Aceita campos novos, para uma API mais recente não quebrar um cliente antigo.
const errorBody = apiErrorSchema.loose();

/** O erro correspondente a uma resposta que não deu certo, a partir do status e do corpo. */
export function errorFromResponse(status: number, body: unknown): RequestError {
  const parsed = errorBody.safeParse(body);

  if (parsed.success) {
    const { code, message, details } = parsed.data;
    return new RequestError(status, code, message, details);
  }
  // Resposta que não veio da API, como a de um proxy com o servidor fora do ar.
  return new RequestError(
    status,
    status >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST',
    'O servidor não respondeu como esperado. Tente novamente em instantes.',
  );
}

export function networkError(): RequestError {
  return new RequestError(
    0,
    'NETWORK_ERROR',
    'Sem conexão com o servidor. Verifique a internet e tente de novo.',
  );
}

export function errorMessage(error: unknown): string {
  return error instanceof RequestError ? error.message : 'Algo deu errado. Tente novamente.';
}
