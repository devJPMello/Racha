import { HttpException, HttpStatus } from '@nestjs/common';
import type { ApiError, ErrorCode } from '@racha/shared';
import { Prisma } from '../../generated/prisma/client';
import { AppException } from './app.exception';

interface Fallback {
  code: ErrorCode;
  message: string;
}

const INTERNAL: Fallback = { code: 'INTERNAL_ERROR', message: 'Erro interno. Tente novamente.' };

// Erros que não são do domínio (framework, biblioteca) ganham um texto padrão por status,
// para não repassar ao cliente detalhes internos.
const BY_STATUS: Partial<Record<number, Fallback>> = {
  [HttpStatus.BAD_REQUEST]: { code: 'BAD_REQUEST', message: 'Requisição inválida' },
  [HttpStatus.UNAUTHORIZED]: { code: 'UNAUTHENTICATED', message: 'Autenticação necessária' },
  [HttpStatus.FORBIDDEN]: { code: 'FORBIDDEN', message: 'Você não tem permissão para isso' },
  [HttpStatus.NOT_FOUND]: { code: 'NOT_FOUND', message: 'Recurso não encontrado' },
  [HttpStatus.CONFLICT]: { code: 'CONFLICT', message: 'Conflito com um registro existente' },
  [HttpStatus.PAYLOAD_TOO_LARGE]: { code: 'PAYLOAD_TOO_LARGE', message: 'Requisição muito grande' },
  [HttpStatus.TOO_MANY_REQUESTS]: {
    code: 'TOO_MANY_REQUESTS',
    message: 'Muitas tentativas. Aguarde um pouco e tente de novo.',
  },
};

const PRISMA_STATUS: Partial<Record<string, number>> = {
  P2002: HttpStatus.CONFLICT, // violação de unicidade
  P2025: HttpStatus.NOT_FOUND, // registro inexistente
};

function fromStatus(statusCode: number): ApiError {
  const fallback = BY_STATUS[statusCode] ?? (statusCode < 500 ? BY_STATUS[400]! : INTERNAL);
  return { statusCode, ...fallback };
}

/** Erros do `body-parser` (JSON malformado, corpo grande demais) trazem o status em `status`. */
function clientErrorStatus(exception: unknown): number | undefined {
  if (typeof exception !== 'object' || exception === null || !('status' in exception)) {
    return undefined;
  }
  const { status } = exception;
  return typeof status === 'number' && status >= 400 && status < 500 ? status : undefined;
}

export function toApiError(exception: unknown): ApiError {
  if (exception instanceof AppException) {
    const { code, message, details } = exception;
    return { statusCode: exception.getStatus(), code, message, ...(details && { details }) };
  }

  if (exception instanceof HttpException) {
    return fromStatus(exception.getStatus());
  }

  if (exception instanceof Prisma.PrismaClientKnownRequestError) {
    return fromStatus(PRISMA_STATUS[exception.code] ?? HttpStatus.INTERNAL_SERVER_ERROR);
  }

  return fromStatus(clientErrorStatus(exception) ?? HttpStatus.INTERNAL_SERVER_ERROR);
}
