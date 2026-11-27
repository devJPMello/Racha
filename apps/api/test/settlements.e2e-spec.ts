import type { NestExpressApplication } from '@nestjs/platform-express';
import { groupBalancesSchema, settlementPageSchema, settlementSchema } from '@racha/shared';
import { PrismaService } from '../src/prisma/prisma.service';
import type { TestUser } from './utils/api';
import { createHousehold, equalSplit, expensePayload, type Household } from './utils/expenses';
import { createGroup } from './utils/groups';
import { createTestApp } from './utils/test-app';

describe('quitações', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let home: Household;
  let path: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(() => app.close());

  // Ana pagou R$ 90,00 divididos entre os três: Bia e Caio devem R$ 30,00 cada.
  beforeEach(async () => {
    home = await createHousehold(app);
    path = `/api/groups/${home.group.id}/settlements`;
    await home.ana.api.post(home.path, expensePayload(home, { amountCents: 9_000 })).expect(201);
  });

  const payment = (
    from: keyof Household['ids'],
    to: keyof Household['ids'],
    amountCents = 3_000,
  ) => ({
    fromMemberId: home.ids[from],
    toMemberId: home.ids[to],
    amountCents,
  });

  async function pay(user: TestUser, body: object = payment('bia', 'ana')) {
    return settlementSchema.parse((await user.api.post(path, body).expect(201)).body);
  }

  async function balances() {
    const response = await home.ana.api.get(`/api/groups/${home.group.id}/balances`).expect(200);
    return groupBalancesSchema.parse(response.body);
  }

  const amounts = async () => (await balances()).members.map((m) => m.balanceCents);

  describe('registro', () => {
    it('quem paga registra um pagamento parcial', async () => {
      const settlement = await pay(home.bia, { ...payment('bia', 'ana', 1_000), note: ' Pix ' });

      expect(settlement).toMatchObject({
        amountCents: 1_000,
        note: 'Pix',
        createdById: home.ids.bia,
        canDelete: true,
      });
      await expect(amounts()).resolves.toEqual([5_000, -2_000, -3_000]);
    });

    it('quem recebe também pode registrar', async () => {
      await pay(home.ana);

      await expect(amounts()).resolves.toEqual([3_000, 0, -3_000]);
    });

    it('um admin registra entre outras duas pessoas', async () => {
      // Caio passa a dever à Bia.
      await pay(home.bia);
      await home.ana.api
        .post(
          home.path,
          expensePayload(home, { payerId: home.ids.bia, split: equalSplit(home.ids.caio) }),
        )
        .expect(201);

      await pay(home.ana, payment('caio', 'bia', 500));
    });

    it('proíbe quem não participa da transferência', async () => {
      await home.caio.api.post(path, payment('bia', 'ana')).expect(403);
    });

    it.each([
      ['acima da dívida', () => payment('bia', 'ana', 3_001), /R\$\s30,00/],
      ['de quem não deve', () => payment('ana', 'bia', 1), /Não há/],
      ['para quem não tem a receber', () => payment('bia', 'caio', 1), /Não há/],
    ])('recusa um valor %s', async (_case, body, message) => {
      const response = await home.ana.api.post(path, body()).expect(422);

      expect(response.body).toMatchObject({
        code: 'SETTLEMENT_EXCEEDS_BALANCE',
        message: expect.stringMatching(message) as string,
      });
      await expect(prisma.settlement.count()).resolves.toBe(0);
    });

    it('limita ao que o recebedor tem a receber', async () => {
      await pay(home.bia);
      await pay(home.caio, payment('caio', 'ana', 2_999));

      await home.caio.api.post(path, payment('caio', 'ana', 2)).expect(422);
    });

    it('não quita a mesma dívida duas vezes em registros simultâneos', async () => {
      const responses = await Promise.all([
        home.bia.api.post(path, payment('bia', 'ana')),
        home.ana.api.post(path, payment('bia', 'ana')),
      ]);

      expect(responses.map((r) => r.status).sort()).toEqual([201, 422]);
      await expect(amounts()).resolves.toEqual([3_000, 0, -3_000]);
    });

    it.each([
      ['para si mesmo', () => payment('bia', 'bia')],
      ['de valor zero', () => payment('bia', 'ana', 0)],
      ['sem recebedor', () => ({ fromMemberId: home.ids.bia, amountCents: 1 })],
    ])('recusa um pagamento %s', async (_case, body) => {
      await home.bia.api.post(path, body()).expect(400);
    });

    it('recusa quem não é membro ativo', async () => {
      const other = await createGroup(home.ana, 'Outro');

      const response = await home.ana.api
        .post(path, { ...payment('bia', 'ana'), toMemberId: other.myMemberId })
        .expect(422);

      expect(response.body).toMatchObject({
        code: 'INVALID_MEMBER',
        details: [{ field: 'toMemberId' }],
      });
    });

    it('registra no feed', async () => {
      const { id } = await pay(home.bia);

      await expect(
        prisma.activity.findFirstOrThrow({ where: { type: 'SETTLEMENT_CREATED' } }),
      ).resolves.toMatchObject({
        actorId: home.ids.bia,
        subjectId: id,
        metadata: { fromName: 'Bia', toName: 'Ana', amountCents: 3_000 },
      });
    });

    it('zera o grupo ao pagar as transferências sugeridas', async () => {
      for (const transfer of (await balances()).transfers) {
        await home.ana.api.post(path, transfer).expect(201);
      }

      const result = await balances();

      expect(result.transfers).toEqual([]);
      expect(result.members.every((m) => m.balanceCents === 0)).toBe(true);
    });
  });

  describe('consulta e desfazer', () => {
    const list = async (user: TestUser, query = '') =>
      settlementPageSchema.parse((await user.api.get(`${path}${query}`).expect(200)).body);

    it('lista das mais recentes para as mais antigas, em páginas', async () => {
      await pay(home.bia, payment('bia', 'ana', 100));
      await pay(home.bia, payment('bia', 'ana', 200));
      await pay(home.bia, payment('bia', 'ana', 300));

      const first = await list(home.ana, '?limit=2');
      const second = await list(home.ana, `?limit=2&cursor=${first.nextCursor}`);

      expect([...first.items, ...second.items].map((s) => s.amountCents)).toEqual([300, 200, 100]);
      expect(second.nextCursor).toBeNull();
    });

    it('indica quem pode desfazer', async () => {
      await pay(home.bia);
      const canDelete = async (user: TestUser) => (await list(user)).items[0]!.canDelete;

      await expect(canDelete(home.bia)).resolves.toBe(true);
      await expect(canDelete(home.ana)).resolves.toBe(true);
      await expect(canDelete(home.caio)).resolves.toBe(false);
    });

    it('restaura a dívida, esconde da lista e registra no feed', async () => {
      const { id } = await pay(home.bia);

      await home.ana.api.delete(`${path}/${id}`).expect(204);

      await expect(amounts()).resolves.toEqual([6_000, -3_000, -3_000]);
      await expect(list(home.ana)).resolves.toMatchObject({ items: [] });
      await expect(prisma.settlement.count()).resolves.toBe(1);
      await expect(
        prisma.activity.count({ where: { type: 'SETTLEMENT_DELETED', subjectId: id } }),
      ).resolves.toBe(1);
      await home.ana.api.delete(`${path}/${id}`).expect(404);
    });

    it('proíbe um terceiro de desfazer', async () => {
      const { id } = await pay(home.bia);

      await home.caio.api.delete(`${path}/${id}`).expect(403);
    });

    it('não alcança a quitação por outro grupo', async () => {
      const { id } = await pay(home.bia);
      const other = await createGroup(home.ana, 'Outro');

      await home.ana.api.delete(`/api/groups/${other.id}/settlements/${id}`).expect(404);
    });
  });
});
