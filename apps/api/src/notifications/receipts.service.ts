import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DevicesService } from './devices.service';
import { PushGateway } from './push-gateway';

/** A Expo recomenda consultar o recibo uns 15 minutos depois do envio. */
export const RECEIPT_DELAY_MS = 15 * 60 * 1000;
/** Passado este tempo, a Expo já apagou o recibo. */
export const RECEIPT_LIFETIME_MS = 24 * 60 * 60 * 1000;
const CHECK_INTERVAL_MS = 5 * 60 * 1000;
/** Limite do serviço por consulta. */
const RECEIPTS_PER_REQUEST = 1000;

/**
 * Confere se as notificações aceitas chegaram ao provedor do aparelho. É assim que se descobre
 * que o app foi desinstalado e o token deve ser esquecido.
 */
@Injectable()
export class ReceiptsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ReceiptsService.name);
  private timer?: NodeJS.Timeout;
  private running: Promise<void> = Promise.resolve();

  constructor(
    private readonly prisma: PrismaService,
    private readonly devices: DevicesService,
    private readonly gateway: PushGateway,
  ) {}

  onModuleInit(): void {
    if (!this.gateway.enabled) {
      return;
    }
    this.timer = setInterval(() => {
      this.running = this.check().catch((error: unknown) => {
        this.logger.error(
          'Falha ao conferir os recibos',
          error instanceof Error ? error.stack : String(error),
        );
      });
    }, CHECK_INTERVAL_MS);
    // O temporizador sozinho não mantém o processo de pé.
    this.timer.unref();
  }

  async onModuleDestroy(): Promise<void> {
    clearInterval(this.timer);
    await this.running;
  }

  /** Confere os envios mais antigos que já devem ter recibo. */
  async check(now = new Date()): Promise<void> {
    const before = (age: number) => new Date(now.getTime() - age);
    await this.prisma.pushTicket.deleteMany({
      where: { createdAt: { lt: before(RECEIPT_LIFETIME_MS) } },
    });

    const tickets = await this.prisma.pushTicket.findMany({
      where: { createdAt: { lte: before(RECEIPT_DELAY_MS) } },
      orderBy: { createdAt: 'asc' },
      take: RECEIPTS_PER_REQUEST,
    });
    if (tickets.length === 0) {
      return;
    }

    const receipts = await this.gateway.receipts(tickets.map((ticket) => ticket.id));
    const gone: string[] = [];
    const errors = new Set<string>();

    for (const { id, token } of tickets) {
      const receipt = receipts.get(id);
      if (receipt?.status !== 'error') continue;
      if (receipt.error === 'DeviceNotRegistered') gone.push(token);
      else errors.add(receipt.error);
    }

    if (errors.size > 0) {
      this.logger.warn(`Notificações não entregues: ${[...errors].join('; ')}`);
    }
    await this.devices.forget(gone);
    // Os que ainda não têm recibo ficam para a próxima vez.
    await this.prisma.pushTicket.deleteMany({ where: { id: { in: [...receipts.keys()] } } });
  }
}
