import type { ErrorCode, ErrorDetail } from '@racha/shared';

export type RequestErrorCode = ErrorCode | 'NETWORK_ERROR';

/** Falha em uma chamada à API. A mensagem já está pronta para ser mostrada. */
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

export function errorMessage(error: unknown): string {
  return error instanceof RequestError ? error.message : 'Algo deu errado. Tente novamente.';
}
