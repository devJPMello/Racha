import type { NotificationData } from '@racha/shared';

export interface PushMessage {
  to: string;
  title: string;
  body: string;
  data: NotificationData;
}

/** Problema informado pelo serviço. `DeviceNotRegistered`: o token não existe mais. */
export interface PushFailure {
  status: 'error';
  error: string;
}

/** Resposta imediata: o serviço aceitou a mensagem para entrega, ou recusou. */
export type PushTicket = { status: 'ok'; id: string } | PushFailure;

/** Resposta posterior: se a mensagem aceita chegou ao provedor do aparelho. */
export type PushReceipt = { status: 'ok' } | PushFailure;

/** Serviço de entrega de notificações. Classe abstrata para servir de token de injeção. */
export abstract class PushGateway {
  /** `false` quando o envio está desligado, para nem montar as mensagens. */
  abstract readonly enabled: boolean;

  /** Um ticket por mensagem, na mesma ordem. */
  abstract send(messages: PushMessage[]): Promise<PushTicket[]>;

  /** Por id de ticket. Os que ainda não têm recibo ficam de fora. */
  abstract receipts(ticketIds: string[]): Promise<Map<string, PushReceipt>>;
}

export class DisabledPushGateway extends PushGateway {
  readonly enabled = false;

  send(): Promise<PushTicket[]> {
    return Promise.resolve([]);
  }

  receipts(): Promise<Map<string, PushReceipt>> {
    return Promise.resolve(new Map<string, PushReceipt>());
  }
}
