import type { NestExpressApplication } from '@nestjs/platform-express';
import { groupPageSchema, groupSchema } from '@racha/shared';
import { PrismaService } from '../src/prisma/prisma.service';
import { api, registerUser, type TestUser } from './utils/api';
import { resetDatabase } from './utils/database';
import { addMember, createGroup } from './utils/groups';
import { createTestApp } from './utils/test-app';

describe('grupos', () => {
  let app: NestExpressApplication;
  let ana: TestUser;
  let bia: TestUser;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(() => app.close());

  beforeEach(async () => {
    await resetDatabase(app);
    ana = await registerUser(app, 'Ana');
    bia = await registerUser(app, 'Bia');
  });

  describe('criação', () => {
    it('torna o autor admin e registra no feed', async () => {
      const group = await createGroup(ana, 'Viagem Jalapão');

      expect(group).toMatchObject({ name: 'Viagem Jalapão', role: 'ADMIN' });
      expect(group.members).toEqual([
        expect.objectContaining({ id: group.myMemberId, userId: ana.id, name: 'Ana' }),
      ]);
      await expect(app.get(PrismaService).activity.findMany()).resolves.toEqual([
        expect.objectContaining({ type: 'GROUP_CREATED', actorId: group.myMemberId }),
      ]);
    });

    it('exige nome', async () => {
      await ana.api.post('/api/groups', { name: '   ' }).expect(400);
    });

    it('exige autenticação', async () => {
      await api(app).post('/api/groups', { name: 'Apê' }).expect(401);
    });
  });

  describe('listagem', () => {
    it('mostra só os grupos do usuário, com o número de membros', async () => {
      const shared = await createGroup(ana, 'Dividido');
      await addMember(app, shared, bia);
      await createGroup(ana, 'Só da Ana');

      const response = await bia.api.get('/api/groups').expect(200);

      expect(groupPageSchema.parse(response.body)).toEqual({
        items: [
          expect.objectContaining({
            name: 'Dividido',
            role: 'MEMBER',
            memberCount: 2,
            myBalanceCents: 0,
          }),
        ],
        nextCursor: null,
      });
    });

    it('mostra o saldo de quem pediu em cada grupo', async () => {
      const trip = await createGroup(ana, 'Viagem');
      const biaOnTrip = await addMember(app, trip, bia);
      const home = await createGroup(bia, 'Casa');
      const anaAtHome = await addMember(app, home, ana);
      const spend = (groupId: string, payerId: string, amountCents: number, others: string[]) =>
        ana.api
          .post(`/api/groups/${groupId}/expenses`, {
            description: 'Mercado',
            amountCents,
            date: '2026-03-15',
            payerId,
            split: { type: 'EQUAL', participants: others.map((memberId) => ({ memberId })) },
          })
          .expect(201);
      await spend(trip.id, trip.myMemberId, 1_000, [trip.myMemberId, biaOnTrip]);
      await spend(home.id, home.myMemberId, 300, [anaAtHome]);

      const response = await ana.api.get('/api/groups').expect(200);

      const { items } = groupPageSchema.parse(response.body);
      expect(items.map((group) => [group.name, group.myBalanceCents])).toEqual([
        ['Casa', -300],
        ['Viagem', 500],
      ]);
    });

    it('pagina dos mais novos para os mais antigos', async () => {
      for (const name of ['Primeiro', 'Segundo', 'Terceiro']) {
        await createGroup(ana, name);
      }

      const first = groupPageSchema.parse((await ana.api.get('/api/groups?limit=2')).body);
      const second = groupPageSchema.parse(
        (await ana.api.get(`/api/groups?limit=2&cursor=${first.nextCursor}`)).body,
      );

      expect(first.items.map((group) => group.name)).toEqual(['Terceiro', 'Segundo']);
      expect(second.items.map((group) => group.name)).toEqual(['Primeiro']);
      expect(second.nextCursor).toBeNull();
    });

    it.each(['limit=0', 'limit=101', 'cursor=abc', 'pagina=2'])('recusa %s', async (query) => {
      await ana.api.get(`/api/groups?${query}`).expect(400);
    });
  });

  describe('acesso', () => {
    it('responde 404 a quem não é membro, sem revelar que o grupo existe', async () => {
      const group = await createGroup(ana);

      const response = await bia.api.get(`/api/groups/${group.id}`).expect(404);

      expect(response.body).toMatchObject({ code: 'GROUP_NOT_FOUND' });
    });

    it('responde 404 a quem saiu do grupo', async () => {
      const group = await createGroup(ana);
      const memberId = await addMember(app, group, bia);
      await app
        .get(PrismaService)
        .groupMember.update({ where: { id: memberId }, data: { leftAt: new Date() } });

      await bia.api.get(`/api/groups/${group.id}`).expect(404);
    });

    it('responde 404 para um id malformado', async () => {
      await ana.api.get('/api/groups/nao-e-uuid').expect(404);
    });

    it('lista os membros em ordem de entrada, sem e-mail nem chave Pix', async () => {
      await bia.api.patch('/api/users/me', { pix: { type: 'EMAIL', key: bia.email } }).expect(200);
      const group = await createGroup(ana);
      await addMember(app, group, bia);

      const response = await ana.api.get(`/api/groups/${group.id}`).expect(200);

      // O schema estrito falharia se algum campo extra fosse exposto.
      const { members } = groupSchema.parse(response.body);
      expect(members.map(({ name, hasPixKey }) => ({ name, hasPixKey }))).toEqual([
        { name: 'Ana', hasPixKey: false },
        { name: 'Bia', hasPixKey: true },
      ]);
      expect(JSON.stringify(response.body)).not.toContain(bia.email);
    });
  });

  describe('edição', () => {
    it('permite ao admin renomear', async () => {
      const group = await createGroup(ana);

      const response = await ana.api
        .patch(`/api/groups/${group.id}`, { name: 'Casa', description: 'Contas do apê' })
        .expect(200);

      expect(response.body).toMatchObject({ name: 'Casa', description: 'Contas do apê' });
    });

    it('proíbe um membro comum', async () => {
      const group = await createGroup(ana);
      await addMember(app, group, bia);

      const response = await bia.api
        .patch(`/api/groups/${group.id}`, { name: 'Tomado' })
        .expect(403);

      expect(response.body).toMatchObject({ code: 'FORBIDDEN' });
    });
  });
});
