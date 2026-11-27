import { randomUUID } from 'node:crypto';
import type { Params } from 'nestjs-pino';
import type { Env } from '../../config/env';

const REQUEST_ID_PATTERN = /^[\w-]{8,64}$/;

/** O token de convite vai na URL e dá acesso ao grupo, então não pode ficar no log. */
export function redactUrl(url: string): string {
  return url.replace(/^(\/api\/invites\/)[^/?]+/, '$1[redacted]');
}

interface SerializedRequest {
  id: unknown;
  method: string;
  url: string;
  remoteAddress?: string;
  headers: Record<string, unknown>;
}

/**
 * Escolhe o que entra no log, em vez de ocultar campo a campo: cabeçalhos carregam credenciais
 * (`Authorization`, `Cookie`) e até o link de convite (`Referer`).
 */
export function serializeRequest({ id, method, url, remoteAddress, headers }: SerializedRequest) {
  return {
    id,
    method,
    url: redactUrl(url),
    remoteAddress,
    userAgent: headers['user-agent'],
  };
}

export function loggerParams(options: Pick<Env, 'NODE_ENV' | 'LOG_LEVEL'>): Params {
  return {
    pinoHttp: {
      level: options.LOG_LEVEL,
      // Reaproveita o id enviado por um proxy, desde que tenha um formato seguro.
      genReqId: (request, response) => {
        const incoming = request.headers['x-request-id'];
        const id =
          typeof incoming === 'string' && REQUEST_ID_PATTERN.test(incoming)
            ? incoming
            : randomUUID();
        response.setHeader('x-request-id', id);
        return id;
      },
      serializers: {
        req: serializeRequest,
        res: ({ statusCode }: { statusCode: number }) => ({ statusCode }),
      },
      autoLogging: { ignore: (request) => request.url === '/health' },
      // Saída legível no terminal durante o desenvolvimento; JSON nos demais ambientes.
      transport:
        options.NODE_ENV === 'development'
          ? { target: 'pino-pretty', options: { singleLine: true } }
          : undefined,
    },
  };
}
