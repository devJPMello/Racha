import type { NestExpressApplication } from '@nestjs/platform-express';
import { apiErrorSchema, expensePageSchema, expenseSchema } from '@racha/shared';
import { ActivityService } from '../src/activity/activity.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { registerUser } from './utils/api';
import { createHousehold, equalSplit, expensePayload, type Household } from './utils/expenses';
import { createGroup } from './utils/groups';
import { createTestApp } from './utils/test-app';

describe('despesas: lançamento e consulta', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let home: Household;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(() => app.close());

  beforeEach(async () => {
    home = await createHousehold(app);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const post = (overrides: object = {}) =>
    home.ana.api.post(home.path, expensePayload(home, overrides));

  async function create(overrides: object = {}) {
    return expenseSchema.parse((await post(overrides).expect(201)).body);
  }

  const amounts = (expense: { shares: { memberId: string; amountCents: number }[] }) =>
    expense.shares.map((share) => [share.memberId, share.amountCents]);

  describe('tipos de divisão', () => {
    it('igual: a sobra vai para quem entrou primeiro, seja qual for a ordem enviada', async () => {
      const { ana, bia, caio } = home.ids;

      const expense = await create({ split: equalSplit(caio, bia, ana) });

      expect(expense.splitType).toBe('EQUAL');
      expect(amounts(expense)).toEqual([
        [ana, 3_334],
        [bia, 3_333],
        [caio, 3_333],
      ]);
    });

    it('valores exatos', async () => {
      const { ana, bia } = home.ids;
      const participants = [
        { memberId: ana, amountCents: 7_000 },
        { memberId: bia, amountCents: 3_000 },
      ];

      const expense = await create({ split: { type: 'EXACT', participants } });

      expect(amounts(expense)).toEqual([
        [ana, 7_000],
        [bia, 3_000],
      ]);
    });

    it('porcentagem, guardando o que foi informado', async () => {
      const { ana, bia } = home.ids;
      const participants = [
        { memberId: ana, basisPoints: 6_667 },
        { memberId: bia, basisPoints: 3_333 },
      ];

      const expense = await create({
        amountCents: 999,
        split: { type: 'PERCENTAGE', participants },
      });

      expect(expense.shares).toEqual([
        { memberId: ana, amountCents: 666, inputValue: 6_667 },
        { memberId: bia, amountCents: 333, inputValue: 3_333 },
      ]);
    });

    it('partes', async () => {
      const { ana, bia } = home.ids;
      const participants = [
        { memberId: ana, shares: 2 },
        { memberId: bia, shares: 1 },
      ];

      const expense = await create({ amountCents: 100, split: { type: 'SHARES', participants } });

      expect(expense.shares).toEqual([
        { memberId: ana, amountCents: 67, inputValue: 2 },
        { memberId: bia, amountCents: 33, inputValue: 1 },
      ]);
    });

    it.each([
      ['EXACT', { amountCents: 9_999 }],
      ['PERCENTAGE', { basisPoints: 9_999 }],
    ])('rejeita %s que não fecha, sem gravar nada', async (type, value) => {
      const split = { type, participants: [{ memberId: home.ids.ana, ...value }] };

      const response = await post({ split }).expect(422);

      expect(response.body).toMatchObject({ code: 'SPLIT_MISMATCH' });
      await expect(prisma.expense.count()).resolves.toBe(0);
    });
  });

  describe('regras', () => {
    it('permite lançar em nome de outro pagador que não participa da divisão', async () => {
      const { bia, caio } = home.ids;

      const expense = await create({ payerId: bia, split: equalSplit(caio) });

      expect(expense).toMatchObject({ payerId: bia, createdById: home.ids.ana });
    });

    it('usa a categoria OTHER quando não informada', async () => {
      await expect(create({ category: undefined })).resolves.toMatchObject({ category: 'OTHER' });
    });

    it('recusa quem é de outro grupo', async () => {
      const dani = await registerUser(app, 'Dani');
      const other = await createGroup(dani);

      const response = await post({ split: equalSplit(home.ids.ana, other.myMemberId) }).expect(
        422,
      );

      expect(apiErrorSchema.parse(response.body)).toMatchObject({
        code: 'INVALID_MEMBER',
        details: [{ field: 'split.participants.1.memberId' }],
      });
    });

    it('recusa quem já saiu do grupo', async () => {
      await prisma.groupMember.update({
        where: { id: home.ids.caio },
        data: { leftAt: new Date() },
      });

      await post({ payerId: home.ids.caio, split: equalSplit(home.ids.ana) }).expect(422);
    });

    it.each([
      ['valor com fração de centavo', { amountCents: 10.5 }],
      ['valor negativo', { amountCents: -1 }],
      ['data impossível', { date: '2026-02-30' }],
      ['descrição vazia', { description: ' ' }],
      ['categoria inexistente', { category: 'PETS' }],
      ['sem participantes', { split: equalSplit() }],
      ['campo desconhecido', { createdById: '019a0000-0000-7000-8000-000000000001' }],
    ])('recusa %s', async (_case, overrides) => {
      const response = await post(overrides).expect(400);

      expect(response.body).toMatchObject({ code: 'VALIDATION_ERROR' });
    });

    it('é fechada para quem está de fora do grupo', async () => {
      const dani = await registerUser(app, 'Dani');

      await dani.api.get(home.path).expect(404);
      await dani.api.post(home.path, expensePayload(home)).expect(404);
    });

    it('registra o lançamento no feed', async () => {
      const expense = await create();

      await expect(
        prisma.activity.findFirstOrThrow({ where: { type: 'EXPENSE_CREATED' } }),
      ).resolves.toMatchObject({
        actorId: home.ids.ana,
        subjectId: expense.id,
        metadata: { description: 'Mercado', amountCents: 10_000 },
      });
    });

    it('desfaz tudo se uma parte da transação falhar', async () => {
      jest.spyOn(app.get(ActivityService), 'record').mockRejectedValue(new Error('falha simulada'));

      await post().expect(500);

      await expect(prisma.expense.count()).resolves.toBe(0);
      await expect(prisma.expenseShare.count()).resolves.toBe(0);
    });
  });

  describe('consulta', () => {
    const list = async (query = '') =>
      expensePageSchema.parse((await home.ana.api.get(`${home.path}${query}`).expect(200)).body);

    it('pagina por data, sem repetir nem pular despesas do mesmo dia', async () => {
      const dates = ['2026-01-10', '2026-03-01', '2026-02-01', '2026-02-01', '2026-02-01'];
      for (const [index, date] of dates.entries()) {
        await create({ date, description: `#${index}` });
      }

      const seen: string[] = [];
      let cursor: string | null = null;
      do {
        const page = await list(`?limit=2${cursor ? `&cursor=${cursor}` : ''}`);
        seen.push(...page.items.map((expense) => expense.description));
        cursor = page.nextCursor;
      } while (cursor);

      expect(seen).toEqual(['#1', '#4', '#3', '#2', '#0']);
    });

    it('recusa um cursor adulterado', async () => {
      const response = await home.ana.api.get(`${home.path}?cursor=abc`).expect(400);

      expect(response.body).toMatchObject({ code: 'INVALID_CURSOR' });
    });

    it('indica quem pode editar', async () => {
      const { id } = expenseSchema.parse(
        (await home.bia.api.post(home.path, expensePayload(home)).expect(201)).body,
      );
      const canEdit = async (user: Household['ana']) =>
        expenseSchema.parse((await user.api.get(`${home.path}/${id}`)).body).canEdit;

      await expect(canEdit(home.bia)).resolves.toBe(true); // quem lançou
      await expect(canEdit(home.ana)).resolves.toBe(true); // admin
      await expect(canEdit(home.caio)).resolves.toBe(false);
    });

    it('não alcança a despesa de outro grupo', async () => {
      const { id } = await create();
      const other = await createGroup(home.ana, 'Outro');

      const response = await home.ana.api.get(`/api/groups/${other.id}/expenses/${id}`).expect(404);

      expect(response.body).toMatchObject({ code: 'EXPENSE_NOT_FOUND' });
    });
  });
});
