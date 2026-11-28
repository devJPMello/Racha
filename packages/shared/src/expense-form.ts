import { z } from 'zod';
import { expenseCategorySchema, splitTypeSchema } from './enums.js';
import {
  type CreateExpenseInput,
  createExpenseSchema,
  type Expense,
  expenseDateSchema,
} from './expenses.js';
import { formatHundredths, parseHundredths } from './hundredths.js';
import { centsSchema, formatCents } from './money.js';
import { calculateSplit, MAX_SHARES_PER_MEMBER, type Split, TOTAL_BASIS_POINTS } from './split.js';

/** O que cada pessoa tem no formulário. Cada tipo de divisão usa um dos campos. */
const participantSchema = z.object({
  selected: z.boolean(),
  amountCents: z.number().nullable(),
  percent: z.string(),
  shares: z.string(),
});
export type ParticipantValues = z.infer<typeof participantSchema>;

const fields = z.object({
  description: createExpenseSchema.shape.description,
  amountCents: z
    .number()
    .nullable()
    // O `boolean` explícito mantém o tipo com `null`, que é o que o formulário guarda.
    .refine((cents): boolean => cents !== null, 'Informe o valor')
    .refine(
      (cents) => cents === null || centsSchema.safeParse(cents).success,
      'O valor máximo é R$ 1.000.000,00',
    ),
  date: expenseDateSchema,
  category: expenseCategorySchema,
  payerId: z.string().min(1, 'Escolha quem pagou'),
  splitType: splitTypeSchema,
  /** Por id de membro, em ordem de entrada no grupo. */
  participants: z.record(z.string(), participantSchema),
});
export type ExpenseFormValues = z.infer<typeof fields>;

const blankParticipant: ParticipantValues = {
  selected: false,
  amountCents: null,
  percent: '',
  shares: '1',
};

export function newExpenseValues(
  memberIds: string[],
  payerId: string,
  date: string,
): ExpenseFormValues {
  return {
    description: '',
    amountCents: null,
    date,
    category: 'OTHER',
    payerId,
    splitType: 'EQUAL',
    participants: Object.fromEntries(
      memberIds.map((id) => [id, { ...blankParticipant, selected: true }]),
    ),
  };
}

export function valuesFromExpense(expense: Expense, memberIds: string[]): ExpenseFormValues {
  const shares = new Map(expense.shares.map((share) => [share.memberId, share]));

  const participant = (id: string): ParticipantValues => {
    const share = shares.get(id);
    if (!share) return { ...blankParticipant };
    const input = share.inputValue;
    return {
      selected: true,
      // Preenchido em qualquer tipo: se a pessoa trocar para "Valores", já parte do atual.
      amountCents: share.amountCents || null,
      percent: expense.splitType === 'PERCENTAGE' && input !== null ? formatHundredths(input) : '',
      shares: expense.splitType === 'SHARES' && input !== null ? String(input) : '1',
    };
  };

  return {
    description: expense.description,
    amountCents: expense.amountCents,
    date: expense.date,
    category: expense.category,
    payerId: expense.payerId,
    splitType: expense.splitType,
    participants: Object.fromEntries(memberIds.map((id) => [id, participant(id)])),
  };
}

const selectedIn = (values: ExpenseFormValues, memberIds: string[]) =>
  memberIds.flatMap((memberId) => {
    const participant = values.participants[memberId];
    return participant?.selected ? [{ memberId, ...participant }] : [];
  });

const parseShares = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : 0);

/** Converte o formulário na divisão que a API espera. Campos vazios viram zero. */
export function toSplit(values: ExpenseFormValues, memberIds: string[]): Split {
  const selected = selectedIn(values, memberIds);

  switch (values.splitType) {
    case 'EQUAL':
      return { type: 'EQUAL', participants: selected.map(({ memberId }) => ({ memberId })) };
    case 'EXACT':
      return {
        type: 'EXACT',
        participants: selected.map(({ memberId, amountCents }) => ({
          memberId,
          amountCents: amountCents ?? 0,
        })),
      };
    case 'PERCENTAGE':
      return {
        type: 'PERCENTAGE',
        participants: selected.map(({ memberId, percent }) => ({
          memberId,
          basisPoints: parseHundredths(percent) ?? 0,
        })),
      };
    case 'SHARES':
      return {
        type: 'SHARES',
        participants: selected.map(({ memberId, shares }) => ({
          memberId,
          shares: parseShares(shares),
        })),
      };
  }
}

export interface SplitPreview {
  /** Quanto cada pessoa vai dever. Vazio enquanto a divisão estiver incompleta. */
  amounts: Map<string, number>;
  /** O que falta para a despesa poder ser salva, ou `null`. */
  problem: string | null;
}

function difference(informed: number, expected: number, format: (value: number) => string) {
  const missing = expected - informed;
  return missing > 0 ? `Faltam ${format(missing)}` : `Sobram ${format(-missing)}`;
}

/** Diz o que impede a divisão de fechar, em palavras de quem está preenchendo. */
function splitProblem(totalCents: number, split: Split): string | null {
  if (split.participants.length === 0) return 'Escolha pelo menos um participante';

  switch (split.type) {
    case 'EQUAL':
      return null;
    case 'EXACT': {
      const sum = split.participants.reduce((total, p) => total + p.amountCents, 0);
      if (sum !== totalCents) return difference(sum, totalCents, formatCents);
      return split.participants.some((p) => p.amountCents === 0)
        ? 'Desmarque quem não vai pagar nada'
        : null;
    }
    case 'PERCENTAGE': {
      const sum = split.participants.reduce((total, p) => total + p.basisPoints, 0);
      if (sum !== TOTAL_BASIS_POINTS) {
        return difference(sum, TOTAL_BASIS_POINTS, (value) => `${formatHundredths(value)}%`);
      }
      return split.participants.some((p) => p.basisPoints === 0)
        ? 'Desmarque quem não vai pagar nada'
        : null;
    }
    case 'SHARES':
      return split.participants.some((p) => p.shares < 1 || p.shares > MAX_SHARES_PER_MEMBER)
        ? `Cada pessoa precisa de 1 a ${MAX_SHARES_PER_MEMBER} partes`
        : null;
  }
}

/** Prévia calculada com a mesma função que a API usa. */
export function previewSplit(values: ExpenseFormValues, memberIds: string[]): SplitPreview {
  const total = values.amountCents;
  if (total === null || !centsSchema.safeParse(total).success) {
    return { amounts: new Map(), problem: 'Informe o valor da despesa' };
  }

  const split = toSplit(values, memberIds);
  const problem = splitProblem(total, split);
  const amounts = problem
    ? []
    : calculateSplit(total, split).map((share) => [share.memberId, share.amountCents] as const);

  return { amounts: new Map(amounts), problem };
}

export const expenseFormSchema = fields.superRefine((values, context) => {
  const { problem } = previewSplit(values, Object.keys(values.participants));
  if (problem) {
    context.addIssue({ code: 'custom', path: ['splitType'], message: problem });
  }
});

export function toExpenseInput(values: ExpenseFormValues, memberIds: string[]): CreateExpenseInput {
  const { description, amountCents, date, category, payerId } = values;
  return {
    description: description.trim(),
    amountCents: amountCents!,
    date,
    category,
    payerId,
    split: toSplit(values, memberIds),
  };
}
