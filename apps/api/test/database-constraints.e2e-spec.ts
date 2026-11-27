import { ConfigService } from '@nestjs/config';
import type { Env } from '../src/config/env';
import { PrismaService } from '../src/prisma/prisma.service';
import { TEST_DATABASE_URL } from './database-url';

/** Garante que o próprio banco recusa dados inconsistentes, mesmo que a API falhe em validar. */
describe('restrições do banco', () => {
  const prisma = new PrismaService(
    new ConfigService<Env, true>({ DATABASE_URL: TEST_DATABASE_URL }),
  );

  beforeAll(() => prisma.$connect());
  afterAll(() => prisma.$disconnect());

  beforeEach(async () => {
    await prisma.group.deleteMany();
    await prisma.user.deleteMany();
  });

  async function createMember(groupId: string, email: string) {
    const user = await prisma.user.create({
      data: { name: email, email, passwordHash: 'irrelevante' },
    });
    return prisma.groupMember.create({ data: { groupId, userId: user.id } });
  }

  async function createGroupWithMembers(prefix: string) {
    const group = await prisma.group.create({ data: { name: prefix } });
    const ana = await createMember(group.id, `ana.${prefix}@example.com`);
    const bia = await createMember(group.id, `bia.${prefix}@example.com`);
    return { group, ana, bia };
  }

  function expenseData(groupId: string, memberId: string, amountCents: number) {
    return {
      groupId,
      payerId: memberId,
      createdById: memberId,
      amountCents,
      description: 'Mercado',
      date: new Date('2026-01-10'),
      splitType: 'EQUAL' as const,
    };
  }

  it.each([0, -1])('recusa despesa com valor %i', async (amountCents) => {
    const { group, ana } = await createGroupWithMembers('apto');

    await expect(
      prisma.expense.create({ data: expenseData(group.id, ana.id, amountCents) }),
    ).rejects.toThrow(/Expense_amountCents_positive/);
  });

  it('recusa pagador que pertence a outro grupo', async () => {
    const apto = await createGroupWithMembers('apto');
    const viagem = await createGroupWithMembers('viagem');

    await expect(
      prisma.expense.create({ data: expenseData(apto.group.id, viagem.ana.id, 1000) }),
    ).rejects.toMatchObject({ code: 'P2003' });
  });

  it('recusa participante que pertence a outro grupo', async () => {
    const apto = await createGroupWithMembers('apto');
    const viagem = await createGroupWithMembers('viagem');
    const expense = await prisma.expense.create({
      data: expenseData(apto.group.id, apto.ana.id, 1000),
    });

    await expect(
      prisma.expenseShare.create({
        data: {
          expenseId: expense.id,
          groupId: apto.group.id,
          memberId: viagem.ana.id,
          amountCents: 1000,
        },
      }),
    ).rejects.toMatchObject({ code: 'P2003' });
  });

  it('recusa quitação de um membro para si mesmo', async () => {
    const { group, ana } = await createGroupWithMembers('apto');

    await expect(
      prisma.settlement.create({
        data: {
          groupId: group.id,
          fromMemberId: ana.id,
          toMemberId: ana.id,
          createdById: ana.id,
          amountCents: 500,
        },
      }),
    ).rejects.toThrow(/Settlement_distinct_members/);
  });

  it('recusa chave Pix sem o tipo', async () => {
    await expect(
      prisma.user.create({
        data: {
          name: 'Ana',
          email: 'ana@example.com',
          passwordHash: 'irrelevante',
          pixKey: 'ana@example.com',
        },
      }),
    ).rejects.toThrow(/User_pixKey_with_type/);
  });

  it('impede apagar um membro que tem histórico', async () => {
    const { group, ana } = await createGroupWithMembers('apto');
    await prisma.expense.create({ data: expenseData(group.id, ana.id, 1000) });

    await expect(prisma.groupMember.delete({ where: { id: ana.id } })).rejects.toMatchObject({
      code: 'P2003',
    });
  });

  it('permite apagar o grupo inteiro com todo o seu histórico', async () => {
    const { group, ana, bia } = await createGroupWithMembers('apto');
    await prisma.expense.create({
      data: {
        ...expenseData(group.id, ana.id, 1000),
        shares: {
          create: [
            { memberId: ana.id, amountCents: 500 },
            { memberId: bia.id, amountCents: 500 },
          ],
        },
      },
    });

    await prisma.group.delete({ where: { id: group.id } });

    await expect(prisma.expense.count()).resolves.toBe(0);
    await expect(prisma.expenseShare.count()).resolves.toBe(0);
    await expect(prisma.groupMember.count()).resolves.toBe(0);
  });
});
