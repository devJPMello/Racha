import type { INestApplicationContext } from '@nestjs/common';
import {
  createExpenseSchema,
  type ExpenseCategory,
  pixInputSchema,
  type Split,
} from '@racha/shared';
import { AuthService } from '../auth/auth.service';
import { BalancesService } from '../balances/balances.service';
import { ExpensesService } from '../expenses/expenses.service';
import type { GroupMember } from '../generated/prisma/client';
import { GroupsService } from '../groups/groups.service';
import { InvitesService } from '../groups/invites/invites.service';
import { PrismaService } from '../prisma/prisma.service';
import { SettlementsService } from '../settlements/settlements.service';
import { UsersService } from '../users/users.service';

/** Senha de todas as contas de demonstração. Só existe em bancos de desenvolvimento. */
export const DEMO_PASSWORD = 'racha-demo-123';

// Chaves e telefones fictícios.
const PEOPLE = {
  ana: { name: 'Ana Souza', pix: { type: 'EMAIL', key: 'ana@racha.test', city: 'Palmas' } },
  bruno: { name: 'Bruno Lima', pix: { type: 'PHONE', key: '63999990000', city: 'Palmas' } },
  carla: {
    name: 'Carla Mendes',
    pix: { type: 'RANDOM', key: '123e4567-e89b-12d3-a456-426614174000', city: 'Goiânia' },
  },
  // Sem chave Pix: quitações para o Diego são só registradas manualmente.
  diego: { name: 'Diego Alves', pix: null },
} as const;

type Person = keyof typeof PEOPLE;

interface DemoExpense {
  description: string;
  amountCents: number;
  daysAgo: number;
  category: ExpenseCategory;
  paidBy: Person;
  /** Omitido: igualmente entre todos do grupo. */
  split?: (id: (person: Person) => string) => Split;
}

interface DemoGroup {
  name: string;
  description: string;
  /** O primeiro cria o grupo; os demais entram por convite, nesta ordem. */
  members: [Person, ...Person[]];
  expenses: DemoExpense[];
  /** Quitação da primeira transferência sugerida, para o histórico não começar vazio. */
  payment: { portion: 'half' | 'full'; note: string };
}

const GROUPS: DemoGroup[] = [
  {
    name: 'Viagem Jalapão',
    description: 'Quatro dias de estrada, dunas e fervedouros',
    members: ['ana', 'bruno', 'carla', 'diego'],
    payment: { portion: 'half', note: 'Primeira parte' },
    expenses: [
      {
        description: 'Aluguel da caminhonete 4x4',
        amountCents: 192_000,
        daysAgo: 20,
        category: 'TRANSPORT',
        paidBy: 'ana',
      },
      {
        description: 'Combustível',
        amountCents: 48_735,
        daysAgo: 19,
        category: 'TRANSPORT',
        paidBy: 'bruno',
      },
      {
        description: 'Pousada em Mateiros',
        amountCents: 126_000,
        daysAgo: 18,
        category: 'ACCOMMODATION',
        paidBy: 'carla',
        // O Diego ficou no quarto individual e paga uma parte maior.
        split: (id) => ({
          type: 'SHARES',
          participants: [
            { memberId: id('ana'), shares: 2 },
            { memberId: id('bruno'), shares: 2 },
            { memberId: id('carla'), shares: 2 },
            { memberId: id('diego'), shares: 3 },
          ],
        }),
      },
      {
        description: 'Jantar no povoado',
        amountCents: 23_890,
        daysAgo: 18,
        category: 'FOOD',
        paidBy: 'diego',
        split: (id) => ({
          type: 'EXACT',
          participants: [
            { memberId: id('ana'), amountCents: 6_450 },
            { memberId: id('bruno'), amountCents: 7_290 },
            { memberId: id('diego'), amountCents: 10_150 },
          ],
        }),
      },
      {
        description: 'Ingressos dos fervedouros',
        amountCents: 16_000,
        daysAgo: 17,
        category: 'LEISURE',
        paidBy: 'ana',
      },
    ],
  },
  {
    name: 'Apê',
    description: 'Contas fixas e compras da casa',
    members: ['bruno', 'ana', 'carla'],
    payment: { portion: 'full', note: 'Pix do mês' },
    expenses: [
      {
        description: 'Aluguel',
        amountCents: 240_000,
        daysAgo: 12,
        category: 'HOUSING',
        paidBy: 'bruno',
        // A suíte paga uma fatia maior.
        split: (id) => ({
          type: 'PERCENTAGE',
          participants: [
            { memberId: id('bruno'), basisPoints: 4_000 },
            { memberId: id('ana'), basisPoints: 3_000 },
            { memberId: id('carla'), basisPoints: 3_000 },
          ],
        }),
      },
      {
        description: 'Conta de luz',
        amountCents: 21_347,
        daysAgo: 8,
        category: 'UTILITIES',
        paidBy: 'ana',
      },
      {
        description: 'Mercado do mês',
        amountCents: 68_452,
        daysAgo: 5,
        category: 'GROCERIES',
        paidBy: 'carla',
      },
      {
        description: 'Internet',
        amountCents: 11_990,
        daysAgo: 2,
        category: 'UTILITIES',
        paidBy: 'ana',
      },
    ],
  },
];

const emailOf = (person: Person) => `${person}@racha.test`;

function dateDaysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Cria os dados de demonstração passando pelos mesmos serviços da API, então eles obedecem às
 * mesmas regras e aparecem no feed. Retorna `false` se já existirem.
 */
export async function seedDemoData(app: INestApplicationContext): Promise<boolean> {
  const prisma = app.get(PrismaService);
  if (await prisma.user.findUnique({ where: { email: emailOf('ana') } })) {
    return false;
  }

  const auth = app.get(AuthService, { strict: false });
  const users = app.get(UsersService, { strict: false });
  const groups = app.get(GroupsService, { strict: false });
  const invites = app.get(InvitesService, { strict: false });
  const expenses = app.get(ExpensesService, { strict: false });
  const balances = app.get(BalancesService, { strict: false });
  const settlements = app.get(SettlementsService, { strict: false });

  const userIds = new Map<Person, string>();
  for (const [key, { name, pix }] of Object.entries(PEOPLE)) {
    const person = key as Person;
    const { user } = await auth.register({ name, email: emailOf(person), password: DEMO_PASSWORD });
    userIds.set(person, user.id);
    if (pix) {
      await users.updateProfile(user.id, { pix: pixInputSchema.parse(pix) });
    }
  }

  for (const { name, description, members, expenses: list, payment } of GROUPS) {
    const [owner, ...guests] = members;
    const group = await groups.create(userIds.get(owner)!, { name, description });
    const admin = await prisma.groupMember.findUniqueOrThrow({ where: { id: group.myMemberId } });
    const memberships = new Map<Person, GroupMember>([[owner, admin]]);

    const { token } = await invites.create(admin);
    for (const guest of guests) {
      const { memberId } = await invites.accept(userIds.get(guest)!, token);
      memberships.set(
        guest,
        await prisma.groupMember.findUniqueOrThrow({ where: { id: memberId } }),
      );
    }

    const id = (person: Person) => memberships.get(person)!.id;
    for (const { daysAgo, paidBy, split, ...expense } of list) {
      const input = createExpenseSchema.parse({
        ...expense,
        date: dateDaysAgo(daysAgo),
        payerId: id(paidBy),
        split: split?.(id) ?? {
          type: 'EQUAL',
          participants: members.map((person) => ({ memberId: id(person) })),
        },
      });
      await expenses.create(memberships.get(paidBy)!, input);
    }

    const [suggested] = (await balances.get(group.id)).transfers;
    if (suggested) {
      const debtor = [...memberships.values()].find((m) => m.id === suggested.fromMemberId)!;
      const amountCents =
        payment.portion === 'half' ? Math.ceil(suggested.amountCents / 2) : suggested.amountCents;
      await settlements.create(debtor, { ...suggested, amountCents, note: payment.note });
    }
  }

  return true;
}

export const DEMO_EMAILS = (Object.keys(PEOPLE) as Person[]).map(emailOf);
