import {
  PushGateway,
  type PushMessage,
  type PushReceipt,
  type PushTicket,
} from '../../src/notifications/push-gateway';

/** Guarda o que seria enviado, sem sair da máquina. */
export class FakePushGateway extends PushGateway {
  readonly enabled = true;
  sent: PushMessage[] = [];
  /** Como responder a cada token. Sem entrada, a mensagem é aceita. */
  refused = new Map<string, string>();
  answers = new Map<string, PushReceipt>();
  failing = false;
  private count = 0;

  send(messages: PushMessage[]): Promise<PushTicket[]> {
    if (this.failing) {
      return Promise.reject(new Error('serviço fora do ar'));
    }
    this.sent.push(...messages);
    return Promise.resolve(
      messages.map(({ to }) => {
        const error = this.refused.get(to);
        return error ? { status: 'error', error } : { status: 'ok', id: `ticket-${++this.count}` };
      }),
    );
  }

  receipts(ticketIds: string[]): Promise<Map<string, PushReceipt>> {
    return Promise.resolve(
      new Map(
        ticketIds.flatMap((id) => {
          const receipt = this.answers.get(id);
          return receipt ? [[id, receipt] as const] : [];
        }),
      ),
    );
  }

  reset(): void {
    this.sent = [];
    this.refused.clear();
    this.answers.clear();
    this.failing = false;
    this.count = 0;
  }
}
