import type { NestExpressApplication } from '@nestjs/platform-express';
import { expenseSchema, groupBalancesSchema } from '@racha/shared';
import { PrismaService } from '../src/prisma/prisma.service';
import { registerUser } from './utils/api';
import { createHousehold, equalSplit, expensePayload, type Household } from './utils/expenses';
import { createTestApp } from './utils/test-app';

describe('saldos', () => {
  let app: NestExpressApplication;
  let home: Household;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(() => app.close());

  beforeEach(async () => {
    home = await createHousehold(app);
  });

  const balancesPath = () => `/api/groups/${home.group.id}/balances`;

  async function getBalances() {
    const response = await home.ana.api.get(balancesPath()).expect(200);
    return groupBalancesSchema.parse(response.body);
  }

  async function spend(overrides: object = {}) {
    const response = await home.ana.api
      .post(home.path, expensePayload(home, overrides))
      .expect(201);
    return expenseSchema.parse(response.body);
  }

  const summary = (balances: Awaited<ReturnType<typeof getBalances>>) =>
    balances.members.map((m) => [m.name, m.balanceCents]);

  it('começa zerado, sem transferências', async () => {
    const balances = await getBalances();

    expect(summary(balances)).toEqual([
      ['Ana', 0],
      ['Bia', 0],
      ['Caio', 0],
    ]);
    expect(balances.transfers).toEqual([]);
  });

  it('mostra quanto cada um pagou, consumiu e quem deve a quem', async () => {
    const { ana, bia, caio } = home.ids;
    await spend({ amountCents: 9_000 }); // Ana paga, três dividem
    await spend({ amountCents: 3_000, payerId: bia, split: equalSplit(bia, caio) });

    const balances = await getBalances();

    expect(balances.members[1]).toEqual({
      memberId: bia,
      name: 'Bia',
      active: true,
      paidCents: 3_000,
      shareCents: 4_500,
      sentCents: 0,
      receivedCents: 0,
      balanceCents: -1_500,
    });
    expect(summary(balances)).toEqual([
      ['Ana', 6_000],
      ['Bia', -1_500],
      ['Caio', -4_500],
    ]);
    expect(balances.strategy).toBe('EXACT');
    expect(balances.transfers).toEqual([
      { fromMemberId: caio, toMemberId: ana, amountCents: 4_500 },
      { fromMemberId: bia, toMemberId: ana, amountCents: 1_500 },
    ]);
  });

  it('soma zero mesmo com centavos que não dividem', async () => {
    await spend({ amountCents: 100 });
    await spend({ amountCents: 10_001, payerId: home.ids.caio });

    const { members } = await getBalances();

    expect(members.reduce((sum, member) => sum + member.balanceCents, 0)).toBe(0);
  });

  it('acompanha edições e ignora despesas excluídas', async () => {
    const first = await spend({ amountCents: 9_000 });
    const second = await spend({ amountCents: 600 });
    await home.ana.api
      .put(`${home.path}/${first.id}`, expensePayload(home, { amountCents: 3_000, version: 1 }))
      .expect(200);
    await home.ana.api.delete(`${home.path}/${second.id}`).expect(204);

    expect(summary(await getBalances())).toEqual([
      ['Ana', 2_000],
      ['Bia', -1_000],
      ['Caio', -1_000],
    ]);
  });

  it('considera as quitações não excluídas', async () => {
    const { ana, bia, caio } = home.ids;
    await spend({ amountCents: 9_000 });
    const payment = (fromMemberId: string, amountCents: number, deletedAt: Date | null) => ({
      groupId: home.group.id,
      fromMemberId,
      toMemberId: ana,
      createdById: fromMemberId,
      amountCents,
      deletedAt,
    });
    await app.get(PrismaService).settlement.createMany({
      data: [payment(bia, 3_000, null), payment(caio, 3_000, new Date())],
    });

    const balances = await getBalances();

    expect(summary(balances)).toEqual([
      ['Ana', 3_000],
      ['Bia', 0],
      ['Caio', -3_000],
    ]);
    expect(balances.members[0]).toMatchObject({ receivedCents: 3_000 });
    expect(balances.members[1]).toMatchObject({ sentCents: 3_000 });
    expect(balances.transfers).toEqual([
      { fromMemberId: caio, toMemberId: ana, amountCents: 3_000 },
    ]);
  });

  it('é fechado para quem está de fora', async () => {
    const dani = await registerUser(app, 'Dani');

    await dani.api.get(balancesPath()).expect(404);
  });
});
