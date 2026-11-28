import { setTimeout as sleep } from 'node:timers/promises';
import { NOTIFICATION_CHANNEL_ID } from '@racha/shared';
import { z } from 'zod';
import { PushGateway, type PushMessage, type PushReceipt, type PushTicket } from './push-gateway';

const BASE_URL = 'https://exp.host/--/api/v2/push';
/** Limite do serviço por requisição. */
export const MESSAGES_PER_REQUEST = 100;
const ATTEMPTS = 3;
const TIMEOUT_MS = 10_000;

const failureSchema = z.object({
  status: z.literal('error'),
  message: z.string().optional(),
  details: z.object({ error: z.string().optional() }).optional(),
});

const sendResponseSchema = z.object({
  data: z.array(
    z.discriminatedUnion('status', [
      z.object({ status: z.literal('ok'), id: z.string() }),
      failureSchema,
    ]),
  ),
});

const receiptsResponseSchema = z.object({
  data: z.record(
    z.string(),
    z.discriminatedUnion('status', [z.object({ status: z.literal('ok') }), failureSchema]),
  ),
});

const toFailure = ({ message, details }: z.infer<typeof failureSchema>) => ({
  status: 'error' as const,
  error: details?.error ?? message ?? 'erro desconhecido',
});

export interface ExpoPushOptions {
  /** Obrigatório só se a "segurança reforçada" de push estiver ligada no projeto da Expo. */
  accessToken?: string;
  /** Espera antes da segunda tentativa; dobra a cada nova. */
  retryDelayMs?: number;
}

/** Serviço de push da Expo, que repassa as mensagens ao FCM (Android) e à APNs (iOS). */
export class ExpoPushGateway extends PushGateway {
  readonly enabled = true;

  constructor(private readonly options: ExpoPushOptions = {}) {
    super();
  }

  async send(messages: PushMessage[]): Promise<PushTicket[]> {
    const tickets: PushTicket[] = [];

    for (let start = 0; start < messages.length; start += MESSAGES_PER_REQUEST) {
      const batch = messages.slice(start, start + MESSAGES_PER_REQUEST);
      try {
        const { data } = sendResponseSchema.parse(
          await this.post(
            'send',
            batch.map((message) => ({
              ...message,
              channelId: NOTIFICATION_CHANNEL_ID,
              priority: 'high',
              sound: 'default',
            })),
          ),
        );
        tickets.push(
          ...data.map((ticket) => (ticket.status === 'ok' ? ticket : toFailure(ticket))),
        );
      } catch (error) {
        // Um lote que falhou não descarta os tickets dos lotes já aceitos.
        const reason = error instanceof Error ? error.message : String(error);
        tickets.push(...batch.map(() => ({ status: 'error' as const, error: reason })));
      }
    }

    return tickets;
  }

  async receipts(ticketIds: string[]): Promise<Map<string, PushReceipt>> {
    const { data } = receiptsResponseSchema.parse(
      await this.post('getReceipts', { ids: ticketIds }),
    );
    return new Map(
      Object.entries(data).map(([id, receipt]) => [
        id,
        receipt.status === 'ok' ? receipt : toFailure(receipt),
      ]),
    );
  }

  /** Repete em falhas passageiras (rede, 429 e 5xx), esperando cada vez mais. */
  private async post(path: string, body: unknown): Promise<unknown> {
    const { retryDelayMs = 1_000 } = this.options;

    for (let attempt = 1; ; attempt++) {
      const result = await this.attempt(path, body);
      if (!('error' in result)) {
        return result.body;
      }
      if (!result.transient || attempt === ATTEMPTS) {
        throw result.error;
      }
      await sleep(retryDelayMs * 2 ** (attempt - 1));
    }
  }

  private async attempt(
    path: string,
    body: unknown,
  ): Promise<{ body: unknown } | { error: Error; transient: boolean }> {
    const { accessToken } = this.options;

    try {
      const response = await fetch(`${BASE_URL}/${path}`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.ok) {
        return { body: await response.json() };
      }
      return {
        error: new Error(`O serviço de push respondeu ${response.status}`),
        transient: response.status === 429 || response.status >= 500,
      };
    } catch (error) {
      // Rede indisponível ou tempo esgotado.
      return {
        error: error instanceof Error ? error : new Error(String(error)),
        transient: true,
      };
    }
  }
}
