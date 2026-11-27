import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  acceptedInviteSchema,
  createdInviteSchema,
  type Group,
  inviteListSchema,
  invitePreviewSchema,
} from '@racha/shared';
import { lockGroup } from '../src/groups/lock-group';
import { PrismaService } from '../src/prisma/prisma.service';
import { api, registerUser, type TestUser } from './utils/api';
import { resetDatabase } from './utils/database';
import { createGroup } from './utils/groups';
import { createTestApp } from './utils/test-app';

describe('convites', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let ana: TestUser;
  let bia: TestUser;
  let caio: TestUser;
  let group: Group;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(() => app.close());

  beforeEach(async () => {
    await resetDatabase(app);
    ana = await registerUser(app, 'Ana');
    bia = await registerUser(app, 'Bia');
    caio = await registerUser(app, 'Caio');
    group = await createGroup(ana, 'Viagem Jalapão');
  });

  const invitesPath = () => `/api/groups/${group.id}/invites`;

  async function invite(by = ana) {
    const response = await by.api.post(invitesPath()).expect(201);
    return createdInviteSchema.parse(response.body);
  }

  async function join(user: TestUser, token: string) {
    const response = await user.api.post(`/api/invites/${token}/accept`).expect(200);
    return acceptedInviteSchema.parse(response.body);
  }

  const leave = (memberId: string) =>
    prisma.groupMember.update({ where: { id: memberId }, data: { leftAt: new Date() } });

  async function expectUnusable(token: string) {
    const preview = await api(app).get(`/api/invites/${token}`).expect(404);
    expect(preview.body).toMatchObject({ code: 'INVITE_NOT_FOUND' });
    await bia.api.post(`/api/invites/${token}/accept`).expect(404);
  }

  describe('link', () => {
    it('aponta para a web, vence em 7 dias e não é gravado em texto puro', async () => {
      const { token, url, expiresAt } = await invite();

      expect(url).toBe(`http://localhost:5173/invite/${token}`);
      const days = (new Date(expiresAt).getTime() - Date.now()) / 86_400_000;
      expect(days).toBeCloseTo(7, 2);
      const stored = await prisma.groupInvite.findFirstOrThrow();
      expect(stored.tokenHash).not.toContain(token);
    });

    it('mostra a prévia sem exigir conta', async () => {
      const { token } = await invite();

      const response = await api(app).get(`/api/invites/${token}`).expect(200);

      expect(invitePreviewSchema.parse(response.body)).toMatchObject({
        group: { name: 'Viagem Jalapão', memberCount: 1 },
        invitedBy: 'Ana',
      });
    });
  });

  describe('entrada no grupo', () => {
    it('exige autenticação', async () => {
      const { token } = await invite();

      await api(app).post(`/api/invites/${token}/accept`).expect(401);
    });

    it('adiciona várias pessoas com o mesmo link e registra no feed', async () => {
      const { token } = await invite();

      const membership = await join(bia, token);
      await join(caio, token);

      await expect(
        prisma.groupMember.findUniqueOrThrow({ where: { id: membership.memberId } }),
      ).resolves.toMatchObject({ userId: bia.id, role: 'MEMBER', leftAt: null });
      await expect(prisma.activity.count({ where: { type: 'MEMBER_JOINED' } })).resolves.toBe(2);
      await bia.api.get(`/api/groups/${group.id}`).expect(200);
    });

    it('não faz nada para quem já participa', async () => {
      const { token } = await invite();

      const membership = await join(ana, token);

      expect(membership.memberId).toBe(group.myMemberId);
      await expect(prisma.activity.count({ where: { type: 'MEMBER_JOINED' } })).resolves.toBe(0);
      await expect(
        prisma.groupMember.findUniqueOrThrow({ where: { id: group.myMemberId } }),
      ).resolves.toMatchObject({ role: 'ADMIN' });
    });

    it('reativa quem tinha saído, mantendo a participação e sem o papel de admin', async () => {
      const { token } = await invite();
      const first = await join(bia, token);
      await prisma.groupMember.update({ where: { id: first.memberId }, data: { role: 'ADMIN' } });
      await leave(first.memberId);

      const again = await join(bia, token);

      expect(again.memberId).toBe(first.memberId);
      await expect(
        prisma.groupMember.findUniqueOrThrow({ where: { id: first.memberId } }),
      ).resolves.toMatchObject({ role: 'MEMBER', leftAt: null });
    });

    it('recusa um convite revogado enquanto a entrada esperava o grupo', async () => {
      const { token } = await invite();
      let pending: Promise<{ status: number }> | undefined;

      await prisma.$transaction(async (tx) => {
        await lockGroup(tx, group.id);
        // A requisição começa agora e fica parada na trava.
        pending = Promise.resolve(bia.api.post(`/api/invites/${token}/accept`));
        await new Promise((resolve) => setTimeout(resolve, 300));
        await tx.groupInvite.updateMany({ data: { revokedAt: new Date() } });
      });

      await expect(pending).resolves.toMatchObject({ status: 404 });
    });

    it('suporta cliques simultâneos sem duplicar a participação', async () => {
      const { token } = await invite();

      const [first, second] = await Promise.all([join(bia, token), join(bia, token)]);

      expect(first.memberId).toBe(second.memberId);
      await expect(prisma.activity.count({ where: { type: 'MEMBER_JOINED' } })).resolves.toBe(1);
    });
  });

  describe('convite inutilizável', () => {
    it('inexistente', () => expectUnusable('token-que-nao-existe'));

    it('vencido', async () => {
      const { token } = await invite();
      await prisma.groupInvite.updateMany({ data: { expiresAt: new Date(Date.now() - 1) } });

      await expectUnusable(token);
    });

    it('revogado', async () => {
      const { id, token } = await invite();
      await ana.api.delete(`${invitesPath()}/${id}`).expect(204);

      await expectUnusable(token);
    });

    it('de quem saiu do grupo', async () => {
      const membership = await join(caio, (await invite()).token);
      const { token } = await invite(caio);
      await leave(membership.memberId);

      await expectUnusable(token);
    });
  });

  describe('gestão', () => {
    beforeEach(async () => {
      await join(bia, (await invite()).token);
      await prisma.groupInvite.deleteMany();
    });

    it('lista os ativos indicando quais podem ser revogados', async () => {
      await invite(ana);
      await invite(bia);

      const response = await bia.api.get(invitesPath()).expect(200);

      const { items } = inviteListSchema.parse(response.body);
      expect(items.map((item) => [item.createdBy.name, item.canRevoke])).toEqual([
        ['Bia', true],
        ['Ana', false],
      ]);
    });

    it('permite revogar a quem criou, e repetir não é erro', async () => {
      const { id } = await invite(bia);

      await bia.api.delete(`${invitesPath()}/${id}`).expect(204);
      await bia.api.delete(`${invitesPath()}/${id}`).expect(204);

      const response = await ana.api.get(invitesPath()).expect(200);
      expect(inviteListSchema.parse(response.body).items).toEqual([]);
    });

    it('permite ao admin revogar o convite de outra pessoa', async () => {
      const { id } = await invite(bia);

      await ana.api.delete(`${invitesPath()}/${id}`).expect(204);
    });

    it('proíbe um membro comum de revogar o convite de outra pessoa', async () => {
      const { id } = await invite(ana);

      await bia.api.delete(`${invitesPath()}/${id}`).expect(403);
    });

    it('não alcança convites de outro grupo', async () => {
      const { id } = await invite(ana);
      const other = await createGroup(caio, 'Outro');

      await caio.api.delete(`/api/groups/${other.id}/invites/${id}`).expect(404);
    });

    it('não é acessível a quem está de fora', async () => {
      await caio.api.get(invitesPath()).expect(404);
      await caio.api.post(invitesPath()).expect(404);
    });
  });
});
