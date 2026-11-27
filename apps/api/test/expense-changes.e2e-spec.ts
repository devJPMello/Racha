import type { NestExpressApplication } from '@nestjs/platform-express';
import { expensePageSchema, expenseSchema } from '@racha/shared';
import { PrismaService } from '../src/prisma/prisma.service';
import type { TestUser } from './utils/api';
import { createHousehold, equalSplit, expensePayload, type Household } from './utils/expenses';
import { createGroup } from './utils/groups';
import { createTestApp } from './utils/test-app';

describe('despesas: edição e exclusão', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let home: Household;
  /** Lançada pela Bia, que não é admin. */
  let expensePath: string;
  let expenseId: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(() => app.close());

  beforeEach(async () => {
    home = await createHousehold(app);
    const response = await home.bia.api.post(home.path, expensePayload(home)).expect(201);
    expenseId = expenseSchema.parse(response.body).id;
    expensePath = `${home.path}/${expenseId}`;
  });

  const change = (overrides: object = {}) =>
    expensePayload(home, { version: 1, description: 'Feira', ...overrides });

  const put = (user: TestUser, overrides: object = {}) =>
    user.api.put(expensePath, change(overrides));

  const current = async () =>
    expenseSchema.parse((await home.ana.api.get(expensePath).expect(200)).body);

  describe('edição', () => {
    it('substitui os dados, recalcula as partes e avança a versão', async () => {
      const { ana, bia } = home.ids;

      const response = await put(home.bia, {
        amountCents: 5_001,
        split: equalSplit(ana, bia),
      }).expect(200);

      expect(expenseSchema.parse(response.body)).toMatchObject({
        description: 'Feira',
        amountCents: 5_001,
        version: 2,
        shares: [
          { memberId: ana, amountCents: 2_501 },
          { memberId: bia, amountCents: 2_500 },
        ],
      });
      await expect(prisma.expenseShare.count()).resolves.toBe(2);
    });

    it('registra o antes e o depois no feed', async () => {
      await put(home.bia, { amountCents: 20_000 }).expect(200);

      await expect(
        prisma.activity.findFirstOrThrow({ where: { type: 'EXPENSE_UPDATED' } }),
      ).resolves.toMatchObject({
        actorId: home.ids.bia,
        subjectId: expenseId,
        metadata: {
          description: 'Feira',
          amountCents: 20_000,
          previous: { description: 'Mercado', amountCents: 10_000 },
          changes: ['description', 'amount'],
        },
      });
    });

    it('não registra uma edição que não mudou nada', async () => {
      await put(home.bia, { description: 'Mercado' }).expect(200);

      await expect(prisma.activity.count({ where: { type: 'EXPENSE_UPDATED' } })).resolves.toBe(0);
    });

    it('permite ao admin editar a despesa de outra pessoa, sem mudar o autor', async () => {
      const response = await put(home.ana).expect(200);

      expect(response.body).toMatchObject({ createdById: home.ids.bia });
    });

    it('proíbe os demais membros', async () => {
      await put(home.caio).expect(403);

      await expect(current()).resolves.toMatchObject({ version: 1, description: 'Mercado' });
    });

    it('recusa uma versão desatualizada', async () => {
      await put(home.bia).expect(200);

      const response = await put(home.ana, { description: 'Atrasada' }).expect(409);

      expect(response.body).toMatchObject({ code: 'VERSION_CONFLICT' });
      await expect(current()).resolves.toMatchObject({ version: 2, description: 'Feira' });
    });

    it('aceita só uma de duas edições simultâneas', async () => {
      const responses = await Promise.all([
        put(home.bia, { amountCents: 3_000 }),
        put(home.ana, { amountCents: 6_000 }),
      ]);

      expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
      const expense = await current();
      const total = expense.shares.reduce((sum, share) => sum + share.amountCents, 0);
      expect(total).toBe(expense.amountCents);
    });

    it('mantém a despesa intacta se a nova divisão não fechar', async () => {
      const split = { type: 'EXACT', participants: [{ memberId: home.ids.ana, amountCents: 1 }] };

      await put(home.bia, { split }).expect(422);

      const expense = await current();
      expect(expense).toMatchObject({ version: 1, splitType: 'EQUAL' });
      expect(expense.shares).toHaveLength(3);
    });

    it.each(['version', 'category'])('exige o campo %s', async (field) => {
      await put(home.bia, { [field]: undefined }).expect(400);
    });
  });

  describe('exclusão', () => {
    const remove = (user: TestUser) => user.api.delete(expensePath);

    it('esconde a despesa, mas mantém o registro e as partes', async () => {
      await remove(home.bia).expect(204);

      await home.ana.api.get(expensePath).expect(404);
      const list = await home.ana.api.get(home.path).expect(200);
      expect(expensePageSchema.parse(list.body).items).toEqual([]);
      const stored = await prisma.expense.findUniqueOrThrow({
        where: { id: expenseId },
        include: { shares: true },
      });
      expect(stored.deletedAt).toBeInstanceOf(Date);
      expect(stored.shares).toHaveLength(3);
    });

    it('aparece no feed', async () => {
      await remove(home.ana).expect(204);

      await expect(
        prisma.activity.findFirstOrThrow({ where: { type: 'EXPENSE_DELETED' } }),
      ).resolves.toMatchObject({
        actorId: home.ids.ana,
        subjectId: expenseId,
        metadata: { description: 'Mercado', amountCents: 10_000 },
      });
    });

    it('proíbe quem não lançou e não é admin', async () => {
      await remove(home.caio).expect(403);

      await current();
    });

    it('não permite excluir de novo nem editar o que foi excluído', async () => {
      await remove(home.bia).expect(204);

      await remove(home.bia).expect(404);
      await put(home.bia).expect(404);
    });

    it('não alcança a despesa por outro grupo', async () => {
      const other = await createGroup(home.ana, 'Outro');

      await home.ana.api.delete(`/api/groups/${other.id}/expenses/${expenseId}`).expect(404);
    });
  });
});
