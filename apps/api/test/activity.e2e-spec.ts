import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  type Activity,
  activityPageSchema,
  activityTypeSchema,
  createdInviteSchema,
  expenseSchema,
  settlementSchema,
} from '@racha/shared';
import { registerUser } from './utils/api';
import { createHousehold, expensePayload, type Household } from './utils/expenses';
import { createTestApp } from './utils/test-app';

describe('feed de atividades', () => {
  let app: NestExpressApplication;
  let home: Household;
  let base: string;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(() => app.close());

  beforeEach(async () => {
    home = await createHousehold(app);
    base = `/api/groups/${home.group.id}`;
  });

  async function feed(query = '') {
    const response = await home.ana.api.get(`${base}/activity${query}`).expect(200);
    // O schema estrito confere o formato de cada tipo de evento.
    return activityPageSchema.parse(response.body);
  }

  async function spend(overrides: object = {}) {
    const response = await home.bia.api
      .post(home.path, expensePayload(home, overrides))
      .expect(201);
    return expenseSchema.parse(response.body);
  }

  const ofType = <T extends Activity['type']>(items: Activity[], type: T) =>
    items.find((item) => item.type === type) as Extract<Activity, { type: T }> | undefined;

  it('começa com a criação do grupo', async () => {
    const { items, nextCursor } = await feed();

    expect(items).toEqual([
      expect.objectContaining({
        type: 'GROUP_CREATED',
        actor: { memberId: home.ids.ana, name: 'Ana' },
        expenseId: null,
        metadata: { name: 'Apê' },
      }),
    ]);
    expect(nextCursor).toBeNull();
  });

  it('conta tudo o que acontece, do mais recente ao mais antigo', async () => {
    const { ana, bia, caio } = home.ids;
    const expense = await spend({ amountCents: 9_000 });
    const path = `${home.path}/${expense.id}`;
    await home.bia.api
      .put(path, expensePayload(home, { amountCents: 6_000, version: 1 }))
      .expect(200);
    const payment = await home.caio.api
      .post(`${base}/settlements`, { fromMemberId: caio, toMemberId: ana, amountCents: 2_000 })
      .expect(201);
    await home.ana.api
      .delete(`${base}/settlements/${settlementSchema.parse(payment.body).id}`)
      .expect(204);
    await home.ana.api.delete(path).expect(204);
    await home.ana.api.patch(base, { name: 'Casa' }).expect(200);
    await home.ana.api.patch(`${base}/members/${bia}`, { role: 'ADMIN' }).expect(200);
    await home.ana.api.delete(`${base}/members/${caio}`).expect(204);
    await home.bia.api.post(`${base}/leave`).expect(204);
    const invite = await home.ana.api.post(`${base}/invites`).expect(201);
    const dani = await registerUser(app, 'Dani');
    await dani.api
      .post(`/api/invites/${createdInviteSchema.parse(invite.body).token}/accept`)
      .expect(200);

    const { items } = await feed();

    expect(items.map((item) => item.type)).toEqual([
      'MEMBER_JOINED',
      'MEMBER_LEFT',
      'MEMBER_REMOVED',
      'MEMBER_ROLE_CHANGED',
      'GROUP_UPDATED',
      'EXPENSE_DELETED',
      'SETTLEMENT_DELETED',
      'SETTLEMENT_CREATED',
      'EXPENSE_UPDATED',
      'EXPENSE_CREATED',
      'GROUP_CREATED',
    ]);
    expect(new Set(items.map((item) => item.type)).size).toBe(activityTypeSchema.options.length);
    expect(ofType(items, 'EXPENSE_UPDATED')).toMatchObject({
      actor: { name: 'Bia' },
      metadata: {
        amountCents: 6_000,
        previous: { amountCents: 9_000 },
        changes: ['amount'],
      },
    });
    expect(ofType(items, 'SETTLEMENT_CREATED')).toMatchObject({
      actor: { memberId: caio },
      metadata: { fromName: 'Caio', toName: 'Ana', amountCents: 2_000 },
    });
    // Quem saiu continua identificado no histórico.
    expect(ofType(items, 'MEMBER_LEFT')).toMatchObject({ actor: { name: 'Bia' } });
  });

  it('liga o evento à despesa só enquanto ela existe', async () => {
    const kept = await spend();
    const removed = await spend();
    await home.bia.api.delete(`${home.path}/${removed.id}`).expect(204);

    const { items } = await feed();

    expect(items.slice(0, 3).map((item) => [item.type, item.expenseId])).toEqual([
      ['EXPENSE_DELETED', null],
      ['EXPENSE_CREATED', null],
      ['EXPENSE_CREATED', kept.id],
    ]);
  });

  it('pagina sem repetir nem pular eventos', async () => {
    for (const description of ['um', 'dois', 'três', 'quatro']) {
      await spend({ description });
    }

    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const result = await feed(`?limit=2${cursor ? `&cursor=${cursor}` : ''}`);
      seen.push(...result.items.map((item) => item.id));
      cursor = result.nextCursor;
    } while (cursor);

    expect(new Set(seen).size).toBe(5);
    expect(seen).toEqual((await feed()).items.map((item) => item.id));
  });

  it('recusa um cursor inválido', async () => {
    await home.ana.api.get(`${base}/activity?cursor=abc`).expect(400);
  });

  it('é fechado para quem está de fora', async () => {
    const dani = await registerUser(app, 'Dani');

    await dani.api.get(`${base}/activity`).expect(404);
  });
});
