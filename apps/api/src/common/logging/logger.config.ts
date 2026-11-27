import { randomUUID } from 'node:crypto';
import type { Params } from 'nestjs-pino';
import type { Env } from '../../config/env';

const REQUEST_ID_PATTERN = /^[\w-]{8,64}$/;

/** O token de convite vai na URL e dá acesso ao grupo, então não pode ficar no log. */
export function redactUrl(url: string): string {
  return url.replace(/^(\/api\/invites\/)[^/?]+/, '$1[redacted]');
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
      redact: {
        paths: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
        censor: '[redacted]',
      },
      serializers: {
        req: (request: { url: string }) => ({
          ...request,
          url: redactUrl(request.url),
          // Repetem o que está na URL, sem a ocultação acima.
          params: undefined,
          query: undefined,
        }),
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
