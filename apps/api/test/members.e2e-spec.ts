import type { NestExpressApplication } from '@nestjs/platform-express';
import { createdInviteSchema, groupMemberSchema } from '@racha/shared';
import { PrismaService } from '../src/prisma/prisma.service';
import { api, type TestUser } from './utils/api';
import { createHousehold, expensePayload, type Household } from './utils/expenses';
import { createGroup } from './utils/groups';
import { createTestApp } from './utils/test-app';

describe('membros', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let home: Household;
  let base: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(() => app.close());

  beforeEach(async () => {
    home = await createHousehold(app);
    base = `/api/groups/${home.group.id}`;
  });

  const leave = (user: TestUser) => user.api.post(`${base}/leave`);
  const remove = (user: TestUser, memberId: string) =>
    user.api.delete(`${base}/members/${memberId}`);
  const setRole = (user: TestUser, memberId: string, role: 'ADMIN' | 'MEMBER') =>
    user.api.patch(`${base}/members/${memberId}`, { role });

  const membership = (id: string) => prisma.groupMember.findUniqueOrThrow({ where: { id } });
  const activities = (type: 'MEMBER_LEFT' | 'MEMBER_REMOVED' | 'MEMBER_ROLE_CHANGED') =>
    prisma.activity.findMany({ where: { type } });

  const spend = () =>
    home.ana.api.post(home.path, expensePayload(home, { amountCents: 9_000 })).expect(201);

  async function invite(user: TestUser) {
    const response = await user.api.post(`${base}/invites`).expect(201);
    return createdInviteSchema.parse(response.body).token;
  }

  const preview = (token: string) => api(app).get(`/api/invites/${token}`);

  describe('sair do grupo', () => {
    it('é permitido com saldo zero e preserva o histórico', async () => {
      await leave(home.bia).expect(204);

      await home.bia.api.get(base).expect(404);
      await expect(membership(home.ids.bia)).resolves.toMatchObject({
        leftAt: expect.any(Date) as Date,
      });
      await expect(activities('MEMBER_LEFT')).resolves.toEqual([
        expect.objectContaining({ actorId: home.ids.bia, metadata: { name: 'Bia' } }),
      ]);
    });

    it.each([
      ['deve', 'bia' as const],
      ['tem a receber', 'ana' as const],
    ])('é recusado para quem %s', async (_case, who) => {
      await setRole(home.ana, home.ids.caio, 'ADMIN').expect(200);
      await spend();

      const response = await leave(home[who]).expect(409);

      expect(response.body).toMatchObject({ code: 'MEMBER_HAS_BALANCE' });
      await expect(membership(home.ids[who])).resolves.toMatchObject({ leftAt: null });
    });

    it('é permitido depois de quitar a dívida', async () => {
      await spend();
      await home.bia.api
        .post(`${base}/settlements`, {
          fromMemberId: home.ids.bia,
          toMemberId: home.ids.ana,
          amountCents: 3_000,
        })
        .expect(201);

      await leave(home.bia).expect(204);
    });

    it('exige que o último admin promova alguém antes', async () => {
      const refused = await leave(home.ana).expect(409);
      expect(refused.body).toMatchObject({ code: 'LAST_ADMIN' });

      await setRole(home.ana, home.ids.bia, 'ADMIN').expect(200);

      await leave(home.ana).expect(204);
    });

    it('permite que o único membro saia', async () => {
      const solo = await createGroup(home.ana, 'Só eu');

      await home.ana.api.post(`/api/groups/${solo.id}/leave`).expect(204);
    });

    it('invalida os convites da pessoa, mesmo que ela volte', async () => {
      const hers = await invite(home.bia);
      const other = await invite(home.ana);
      await leave(home.bia).expect(204);

      await preview(other).expect(200);
      await home.bia.api.post(`/api/invites/${other}/accept`).expect(200);

      await preview(hers).expect(404);
    });

    it('não deixa o grupo sem admin quando dois saem ao mesmo tempo', async () => {
      await setRole(home.ana, home.ids.bia, 'ADMIN').expect(200);

      const responses = await Promise.all([leave(home.ana), leave(home.bia)]);

      expect(responses.map((r) => r.status).sort()).toEqual([204, 409]);
      await expect(
        prisma.groupMember.count({
          where: { groupId: home.group.id, role: 'ADMIN', leftAt: null },
        }),
      ).resolves.toBe(1);
    });
  });

  describe('remover um membro', () => {
    it('tira o acesso, registra no feed e revoga todos os convites', async () => {
      const token = await invite(home.ana);

      await remove(home.ana, home.ids.bia).expect(204);

      await home.bia.api.get(base).expect(404);
      // Nem o link do admin permite voltar: é preciso gerar outro.
      await home.bia.api.post(`/api/invites/${token}/accept`).expect(404);
      await expect(activities('MEMBER_REMOVED')).resolves.toEqual([
        expect.objectContaining({ actorId: home.ids.ana, subjectId: home.ids.bia }),
      ]);
    });

    it('é recusado enquanto houver saldo', async () => {
      await spend();

      const response = await remove(home.ana, home.ids.bia).expect(409);

      expect(response.body).toMatchObject({ code: 'MEMBER_HAS_BALANCE' });
    });

    it('é exclusivo de admins', async () => {
      await remove(home.bia, home.ids.caio).expect(403);
    });

    it('não serve para sair do grupo', async () => {
      await remove(home.ana, home.ids.ana).expect(400);
    });

    it('responde 404 para quem já saiu ou é de outro grupo', async () => {
      const other = await createGroup(home.ana, 'Outro');
      await remove(home.ana, home.ids.bia).expect(204);

      await remove(home.ana, home.ids.bia).expect(404);
      await remove(home.ana, other.myMemberId).expect(404);
    });
  });

  describe('papéis', () => {
    it('promove e rebaixa, registrando no feed', async () => {
      const promoted = await setRole(home.ana, home.ids.bia, 'ADMIN').expect(200);
      expect(groupMemberSchema.parse(promoted.body)).toMatchObject({ name: 'Bia', role: 'ADMIN' });

      await setRole(home.bia, home.ids.ana, 'MEMBER').expect(200);

      await expect(activities('MEMBER_ROLE_CHANGED')).resolves.toHaveLength(2);
    });

    it('não registra nada se o papel já é o mesmo', async () => {
      await setRole(home.ana, home.ids.bia, 'MEMBER').expect(200);

      await expect(activities('MEMBER_ROLE_CHANGED')).resolves.toEqual([]);
    });

    it('não permite rebaixar o último admin', async () => {
      const response = await setRole(home.ana, home.ids.ana, 'MEMBER').expect(409);

      expect(response.body).toMatchObject({ code: 'LAST_ADMIN' });
    });

    it('é exclusivo de admins', async () => {
      await setRole(home.bia, home.ids.bia, 'ADMIN').expect(403);
    });

    it('não deixa dois admins se rebaixarem ao mesmo tempo', async () => {
      await setRole(home.ana, home.ids.bia, 'ADMIN').expect(200);

      const responses = await Promise.all([
        setRole(home.ana, home.ids.bia, 'MEMBER'),
        setRole(home.bia, home.ids.ana, 'MEMBER'),
      ]);

      expect(responses.map((r) => r.status).sort()).toEqual([200, 403]);
    });
  });
});
