import type { NestExpressApplication } from '@nestjs/platform-express';
import { expenseSchema, spendingReportSchema } from '@racha/shared';
import { registerUser } from './utils/api';
import { createHousehold, equalSplit, expensePayload, type Household } from './utils/expenses';
import { createGroup } from './utils/groups';
import { createTestApp } from './utils/test-app';

describe('resumo de gastos', () => {
  let app: NestExpressApplication;
  let home: Household;
  let path: string;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(() => app.close());

  beforeEach(async () => {
    home = await createHousehold(app);
    path = `/api/groups/${home.group.id}/spending`;
  });

  async function report(query = '') {
    const response = await home.ana.api.get(`${path}${query}`).expect(200);
    return spendingReportSchema.parse(response.body);
  }

  async function spend(overrides: object) {
    const response = await home.ana.api
      .post(home.path, expensePayload(home, overrides))
      .expect(201);
    return expenseSchema.parse(response.body);
  }

  /** Três despesas em meses diferentes. */
  async function seedExpenses() {
    const { ana, bia, caio } = home.ids;
    await spend({ amountCents: 9_000, date: '2026-01-31', category: 'GROCERIES' });
    await spend({
      amountCents: 20_000,
      date: '2026-02-01',
      category: 'HOUSING',
      payerId: bia,
      split: equalSplit(ana, bia),
    });
    await spend({
      amountCents: 1_001,
      date: '2026-02-28',
      category: 'GROCERIES',
      payerId: caio,
      split: equalSplit(caio),
    });
  }

  const people = (result: Awaited<ReturnType<typeof report>>) =>
    result.byMember.map((m) => [m.name, m.paidCents, m.shareCents]);

  it('vem zerado em um grupo sem despesas', async () => {
    await expect(report()).resolves.toEqual({
      totalCents: 0,
      expenseCount: 0,
      byCategory: [],
      byMember: [],
    });
  });

  it('soma por categoria e por pessoa, do maior para o menor', async () => {
    await seedExpenses();

    const result = await report();

    expect(result).toMatchObject({ totalCents: 30_001, expenseCount: 3 });
    expect(result.byCategory).toEqual([
      { category: 'HOUSING', amountCents: 20_000, expenseCount: 1 },
      { category: 'GROCERIES', amountCents: 10_001, expenseCount: 2 },
    ]);
    expect(people(result)).toEqual([
      ['Ana', 9_000, 13_000],
      ['Bia', 20_000, 13_000],
      ['Caio', 1_001, 4_001],
    ]);
  });

  it('fecha o total pelos dois lados', async () => {
    await seedExpenses();

    const { totalCents, byCategory, byMember } = await report();

    const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
    expect(sum(byCategory.map((row) => row.amountCents))).toBe(totalCents);
    expect(sum(byMember.map((row) => row.paidCents))).toBe(totalCents);
    expect(sum(byMember.map((row) => row.shareCents))).toBe(totalCents);
  });

  it.each([
    ['?from=2026-02-01&to=2026-02-28', 21_001],
    ['?from=2026-02-02', 1_001],
    ['?to=2026-01-31', 9_000],
    ['?from=2026-03-01', 0],
  ])('filtra pela data da despesa, incluindo as pontas (%s)', async (query, total) => {
    await seedExpenses();

    await expect(report(query)).resolves.toMatchObject({ totalCents: total });
  });

  it('só lista quem aparece no período', async () => {
    await seedExpenses();

    const result = await report('?from=2026-02-28&to=2026-02-28');

    expect(people(result)).toEqual([['Caio', 1_001, 1_001]]);
  });

  it('ignora despesas excluídas e quitações', async () => {
    const { ana, bia } = home.ids;
    await spend({ amountCents: 9_000 });
    const removed = await spend({ amountCents: 500 });
    await home.ana.api.delete(`${home.path}/${removed.id}`).expect(204);
    await home.ana.api
      .post(`/api/groups/${home.group.id}/settlements`, {
        fromMemberId: bia,
        toMemberId: ana,
        amountCents: 3_000,
      })
      .expect(201);

    await expect(report()).resolves.toMatchObject({ totalCents: 9_000, expenseCount: 1 });
  });

  it('não mistura grupos', async () => {
    await seedExpenses();
    const other = await createGroup(home.ana, 'Outro');

    const response = await home.ana.api.get(`/api/groups/${other.id}/spending`).expect(200);

    expect(response.body).toMatchObject({ totalCents: 0 });
  });

  it.each(['?from=2026-02-30', '?from=2026-03-01&to=2026-02-01', '?mes=2'])(
    'recusa %s',
    async (query) => {
      await home.ana.api.get(`${path}${query}`).expect(400);
    },
  );

  it('é fechado para quem está de fora', async () => {
    const dani = await registerUser(app, 'Dani');

    await dani.api.get(path).expect(404);
  });
});
