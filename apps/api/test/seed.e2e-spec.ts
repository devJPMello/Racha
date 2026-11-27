import type { NestExpressApplication } from '@nestjs/platform-express';
import { authSessionSchema, splitTypeSchema } from '@racha/shared';
import { BalancesService } from '../src/balances/balances.service';
import { DEMO_EMAILS, DEMO_PASSWORD, seedDemoData } from '../src/database/demo-data';
import { PrismaService } from '../src/prisma/prisma.service';
import { api } from './utils/api';
import { resetDatabase } from './utils/database';
import { createTestApp } from './utils/test-app';

describe('seed de demonstração', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await resetDatabase(app);
    await seedDemoData(app);
  });

  afterAll(() => app.close());

  it('cria grupos com todos os tipos de divisão', async () => {
    const used = await prisma.expense.groupBy({ by: ['splitType'] });

    expect(used.map((row) => row.splitType).sort()).toEqual([...splitTypeSchema.options].sort());
    await expect(prisma.group.count()).resolves.toBe(2);
  });

  it('mantém a soma das partes igual ao total em todas as despesas', async () => {
    const expenses = await prisma.expense.findMany({ include: { shares: true } });

    for (const expense of expenses) {
      const total = expense.shares.reduce((sum, share) => sum + share.amountCents, 0);
      expect([expense.description, total]).toEqual([expense.description, expense.amountCents]);
    }
  });

  it('deixa quitações no histórico e dívidas ainda em aberto', async () => {
    await expect(prisma.settlement.count()).resolves.toBe(2);

    const balances = app.get(BalancesService, { strict: false });
    for (const group of await prisma.group.findMany()) {
      const { members, transfers } = await balances.get(group.id);
      expect(members.reduce((sum, m) => sum + m.balanceCents, 0)).toBe(0);
      expect(transfers.length).toBeGreaterThan(0);
    }
  });

  it('permite entrar com as contas criadas', async () => {
    const response = await api(app)
      .post('/api/auth/login', { email: DEMO_EMAILS[0], password: DEMO_PASSWORD })
      .expect(200);

    authSessionSchema.parse(response.body);
  });

  it('não duplica nada ao rodar de novo', async () => {
    const before = await prisma.expense.count();

    await expect(seedDemoData(app)).resolves.toBe(false);

    await expect(prisma.expense.count()).resolves.toBe(before);
  });
});
