import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  createdInviteSchema,
  expenseSchema,
  groupBalancesSchema,
  settlementSchema,
} from '@racha/shared';
import { createHousehold, equalSplit, expensePayload, type Household } from './utils/expenses';
import { createTestApp } from './utils/test-app';

describe('histórico de quem saiu do grupo', () => {
  let app: NestExpressApplication;
  let home: Household;
  let base: string;
  let expensePath: string;
  let settlementPath: string;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(() => app.close());

  // Ana paga R$ 90,00 divididos entre os três; Caio quita a parte dele e sai.
  beforeEach(async () => {
    home = await createHousehold(app);
    base = `/api/groups/${home.group.id}`;
    const { ana, caio } = home.ids;

    const expense = await home.ana.api
      .post(home.path, expensePayload(home, { amountCents: 9_000 }))
      .expect(201);
    expensePath = `${home.path}/${expenseSchema.parse(expense.body).id}`;

    const settlement = await home.caio.api
      .post(`${base}/settlements`, { fromMemberId: caio, toMemberId: ana, amountCents: 3_000 })
      .expect(201);
    settlementPath = `${base}/settlements/${settlementSchema.parse(settlement.body).id}`;

    await home.caio.api.post(`${base}/leave`).expect(204);
  });

  const edit = (overrides: object = {}) =>
    home.ana.api.put(
      expensePath,
      expensePayload(home, { amountCents: 9_000, version: 1, ...overrides }),
    );

  async function balanceOfCaio() {
    const response = await home.ana.api.get(`${base}/balances`).expect(200);
    const { members } = groupBalancesSchema.parse(response.body);
    return members.find((m) => m.memberId === home.ids.caio)!;
  }

  it('permite corrigir o que não muda o saldo da pessoa', async () => {
    const response = await edit({ description: 'Feira', category: 'FOOD' }).expect(200);

    expect(expenseSchema.parse(response.body).shares).toHaveLength(3);
    await expect(balanceOfCaio()).resolves.toMatchObject({ active: false, balanceCents: 0 });
  });

  it('permite mudar a despesa mantendo a mesma parte de quem saiu', async () => {
    const participants = [
      { memberId: home.ids.ana, amountCents: 1_000 },
      { memberId: home.ids.bia, amountCents: 5_000 },
      { memberId: home.ids.caio, amountCents: 3_000 },
    ];

    await edit({ split: { type: 'EXACT', participants } }).expect(200);
  });

  it.each([
    ['mudar o valor', () => ({ amountCents: 12_000 })],
    ['tirar a pessoa da divisão', () => ({ split: equalSplit(home.ids.ana, home.ids.bia) })],
  ])('bloqueia %s e não altera nada', async (_case, overrides) => {
    const response = await edit(overrides()).expect(409);

    expect(response.body).toMatchObject({
      code: 'FORMER_MEMBER_BALANCE',
      message: expect.stringContaining('Caio') as string,
    });
    const current = expenseSchema.parse((await home.ana.api.get(expensePath)).body);
    expect(current).toMatchObject({ version: 1, amountCents: 9_000 });
    expect(current.shares).toHaveLength(3);
  });

  it('bloqueia a exclusão da despesa', async () => {
    const response = await home.ana.api.delete(expensePath).expect(409);

    expect(response.body).toMatchObject({ code: 'FORMER_MEMBER_BALANCE' });
    await home.ana.api.get(expensePath).expect(200);
  });

  it('bloqueia desfazer a quitação', async () => {
    const response = await home.ana.api.delete(settlementPath).expect(409);

    expect(response.body).toMatchObject({ code: 'FORMER_MEMBER_BALANCE' });
    await expect(balanceOfCaio()).resolves.toMatchObject({ balanceCents: 0, sentCents: 3_000 });
  });

  it('não permite incluir quem saiu em uma despesa em que não estava', async () => {
    const { ana, bia, caio } = home.ids;
    const response = await home.ana.api
      .post(home.path, expensePayload(home, { split: equalSplit(ana, bia) }))
      .expect(201);
    const other = expenseSchema.parse(response.body);

    const refused = await home.ana.api
      .put(
        `${home.path}/${other.id}`,
        expensePayload(home, { version: 1, split: equalSplit(ana, caio) }),
      )
      .expect(422);

    expect(refused.body).toMatchObject({ code: 'INVALID_MEMBER' });
  });

  it('não interfere em despesas das quais a pessoa não participou', async () => {
    const split = equalSplit(home.ids.ana, home.ids.bia);
    const response = await home.ana.api
      .post(home.path, expensePayload(home, { split }))
      .expect(201);

    await home.ana.api.delete(`${home.path}/${expenseSchema.parse(response.body).id}`).expect(204);
  });

  it('libera a alteração quando a pessoa volta', async () => {
    const response = await home.ana.api.post(`${base}/invites`).expect(201);
    const { token } = createdInviteSchema.parse(response.body);
    await home.caio.api.post(`/api/invites/${token}/accept`).expect(200);

    await home.ana.api.delete(expensePath).expect(204);

    // Caio já tinha pago: agora tem esse valor a receber.
    await expect(balanceOfCaio()).resolves.toMatchObject({ active: true, balanceCents: 3_000 });
  });
});
