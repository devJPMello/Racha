import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { apiErrorSchema, expenseSchema } from '@racha/shared';
import { PrismaService } from '../src/prisma/prisma.service';
import { createHousehold, equalSplit, expensePayload, type Household } from './utils/expenses';
import { createTestApp } from './utils/test-app';

describe('despesas: repetição de um envio', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let home: Household;
  let clientRequestId: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(() => app.close());

  beforeEach(async () => {
    home = await createHousehold(app);
    clientRequestId = randomUUID();
  });

  const post = (overrides: object = {}, user = home.ana) =>
    user.api.post(home.path, expensePayload(home, { clientRequestId, ...overrides }));

  const parsed = async (test: ReturnType<typeof post>) =>
    expenseSchema.parse((await test.expect(201)).body);

  const recorded = async () => ({
    expenses: await prisma.expense.count(),
    events: await prisma.activity.count({ where: { type: 'EXPENSE_CREATED' } }),
  });

  it('devolve a despesa já criada, sem lançar outra nem repetir no feed', async () => {
    const first = await parsed(post());

    // A ordem dos participantes não faz do reenvio um pedido novo.
    const { ana, bia, caio } = home.ids;
    const again = await parsed(post({ split: equalSplit(caio, ana, bia) }));

    expect(again).toEqual(first);
    expect(await recorded()).toEqual({ expenses: 1, events: 1 });
  });

  it('cria uma só despesa quando os envios chegam juntos', async () => {
    const responses = await Promise.all([parsed(post()), parsed(post()), parsed(post())]);

    expect(new Set(responses.map((expense) => expense.id)).size).toBe(1);
    expect(await recorded()).toEqual({ expenses: 1, events: 1 });
  });

  it('recusa o mesmo identificador com outros dados', async () => {
    await parsed(post());

    const response = await post({ amountCents: 20_000 }).expect(409);

    expect(apiErrorSchema.parse(response.body).code).toBe('REQUEST_ID_REUSED');
    expect(await recorded()).toEqual({ expenses: 1, events: 1 });
  });

  it('devolve a versão atual se a despesa foi editada nesse meio-tempo', async () => {
    const first = await parsed(post());
    await home.ana.api
      .put(`${home.path}/${first.id}`, {
        ...expensePayload(home, { description: 'Feira' }),
        version: first.version,
      })
      .expect(200);

    const again = await parsed(post());

    expect(again).toMatchObject({ id: first.id, description: 'Feira', version: 2 });
  });

  it('avisa se a despesa foi excluída, em vez de recriá-la', async () => {
    const first = await parsed(post());
    await home.ana.api.delete(`${home.path}/${first.id}`).expect(204);

    const response = await post().expect(409);

    expect(apiErrorSchema.parse(response.body).code).toBe('REQUEST_ID_REUSED');
    expect(await recorded()).toEqual({ expenses: 1, events: 1 });
  });

  it('trata o identificador de cada pessoa separadamente', async () => {
    const fromAna = await parsed(post());
    const fromBia = await parsed(post({}, home.bia));

    expect(fromBia.id).not.toBe(fromAna.id);
  });

  it('continua lançando duas vezes quando não há identificador', async () => {
    await parsed(post({ clientRequestId: undefined }));
    await parsed(post({ clientRequestId: undefined }));

    expect(await recorded()).toEqual({ expenses: 2, events: 2 });
  });

  it('não grava o identificador de um envio recusado', async () => {
    await post({ payerId: randomUUID() }).expect(422);

    await parsed(post());
  });

  it('exige um UUID', async () => {
    await post({ clientRequestId: 'abc' }).expect(400);
  });
});
