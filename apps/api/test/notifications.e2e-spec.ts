import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { expenseSchema, notificationDataSchema } from '@racha/shared';
import { NotificationsService } from '../src/notifications/notifications.service';
import {
  RECEIPT_DELAY_MS,
  RECEIPT_LIFETIME_MS,
  ReceiptsService,
} from '../src/notifications/receipts.service';
import { PrismaService } from '../src/prisma/prisma.service';
import type { TestUser } from './utils/api';
import { createHousehold, equalSplit, expensePayload, type Household } from './utils/expenses';
import { FakePushGateway } from './utils/push';
import { createTestApp } from './utils/test-app';

const phone = (user: TestUser) => `ExponentPushToken[${user.name.toLowerCase()}]`;

describe('notificações', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let notifications: NotificationsService;
  let receipts: ReceiptsService;
  const push = new FakePushGateway();
  let home: Household;

  beforeAll(async () => {
    app = await createTestApp({ push });
    prisma = app.get(PrismaService);
    notifications = app.get(NotificationsService);
    receipts = app.get(ReceiptsService);
  });

  afterAll(() => app.close());

  beforeEach(async () => {
    await notifications.idle();
    home = await createHousehold(app);
    await prisma.pushTicket.deleteMany();
    for (const user of [home.ana, home.bia, home.caio]) {
      await user.api
        .put('/api/notifications/device', { token: phone(user), platform: 'ANDROID' })
        .expect(204);
    }
    push.reset();
  });

  afterEach(() => jest.restoreAllMocks());

  async function spend(overrides: object = {}) {
    const response = await home.ana.api
      .post(home.path, expensePayload(home, overrides))
      .expect(201);
    await notifications.idle();
    return expenseSchema.parse(response.body);
  }

  const recipients = () => push.sent.map((message) => message.to).sort();

  it('avisa os outros membros sobre uma despesa nova, com a parte de cada um', async () => {
    const { ana, bia } = home.ids;

    const expense = await spend({ split: equalSplit(ana, bia) });

    expect(recipients()).toEqual([phone(home.bia), phone(home.caio)]);
    const toBia = push.sent.find((message) => message.to === phone(home.bia))!;
    expect(toBia.title).toBe('Apê');
    expect(toBia.body.replace(/\s/g, ' ')).toBe(
      'Ana lançou Mercado (R$ 100,00). Sua parte: R$ 50,00.',
    );
    expect(notificationDataSchema.parse(toBia.data)).toEqual({
      type: 'EXPENSE_CREATED',
      groupId: home.group.id,
      expenseId: expense.id,
    });
  });

  it('não avisa de novo quando o envio é repetido', async () => {
    const clientRequestId = randomUUID();
    await spend({ clientRequestId });
    push.reset();

    await spend({ clientRequestId });

    expect(push.sent).toEqual([]);
  });

  it('não avisa sobre edição nem exclusão', async () => {
    const expense = await spend();
    push.reset();

    await home.ana.api
      .put(`${home.path}/${expense.id}`, {
        ...expensePayload(home, { description: 'Feira' }),
        version: expense.version,
      })
      .expect(200);
    await home.ana.api.delete(`${home.path}/${expense.id}`).expect(204);
    await notifications.idle();

    expect(push.sent).toEqual([]);
  });

  it('não avisa quem saiu do grupo', async () => {
    await home.caio.api.post(`/api/groups/${home.group.id}/leave`).expect(204);

    await spend({ split: equalSplit(home.ids.ana, home.ids.bia) });

    expect(recipients()).toEqual([phone(home.bia)]);
  });

  it('avisa quem recebeu quando alguém registra um pagamento', async () => {
    await spend();
    push.reset();

    await home.bia.api
      .post(`/api/groups/${home.group.id}/settlements`, {
        fromMemberId: home.ids.bia,
        toMemberId: home.ids.ana,
        amountCents: 1_000,
      })
      .expect(201);
    await notifications.idle();

    expect(recipients()).toEqual([phone(home.ana)]);
    expect(push.sent[0]!.data).toEqual({ type: 'SETTLEMENT_CREATED', groupId: home.group.id });
  });

  it('lança a despesa mesmo com o serviço de push fora do ar', async () => {
    const logged = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    push.failing = true;

    await spend();

    expect(await prisma.expense.count()).toBe(1);
    expect(logged).toHaveBeenCalledWith('Falha ao enviar notificações', expect.anything());
  });

  it('esquece na hora o aparelho que o serviço diz não existir', async () => {
    push.refused.set(phone(home.bia), 'DeviceNotRegistered');

    await spend();

    expect((await prisma.pushDevice.findMany()).map((device) => device.token).sort()).toEqual([
      phone(home.ana),
      phone(home.caio),
    ]);
    expect(await prisma.pushTicket.count()).toBe(1);
  });

  it('mantém o aparelho quando a recusa é por outro motivo', async () => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    push.refused.set(phone(home.bia), 'MessageRateExceeded');

    await spend();

    expect(await prisma.pushDevice.count()).toBe(3);
  });

  describe('recibos', () => {
    const later = (milliseconds: number) => new Date(Date.now() + milliseconds + 1_000);

    beforeEach(() => spend()); // dois tickets: Bia e Caio

    const ticketOf = async (user: TestUser) =>
      (await prisma.pushTicket.findFirstOrThrow({ where: { token: phone(user) } })).id;

    it('espera antes de consultar', async () => {
      push.answers.set(await ticketOf(home.bia), { status: 'ok' });

      await receipts.check();

      expect(await prisma.pushTicket.count()).toBe(2);
    });

    it('esquece o aparelho desinstalado e encerra os conferidos', async () => {
      push.answers.set(await ticketOf(home.bia), { status: 'error', error: 'DeviceNotRegistered' });
      push.answers.set(await ticketOf(home.caio), { status: 'ok' });

      await receipts.check(later(RECEIPT_DELAY_MS));

      expect(await prisma.pushTicket.count()).toBe(0);
      expect(await prisma.pushDevice.count({ where: { token: phone(home.bia) } })).toBe(0);
      expect(await prisma.pushDevice.count()).toBe(2);
    });

    it('guarda os que ainda não têm recibo', async () => {
      push.answers.set(await ticketOf(home.bia), { status: 'ok' });

      await receipts.check(later(RECEIPT_DELAY_MS));

      expect(await prisma.pushTicket.count()).toBe(1);
    });

    it('desiste dos que o serviço já apagou', async () => {
      await receipts.check(later(RECEIPT_LIFETIME_MS));

      expect(await prisma.pushTicket.count()).toBe(0);
    });
  });
});
