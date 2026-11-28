import type { ExpenseCategory } from './enums.js';

/** Nome de cada categoria na tela. O `Record` obriga a nomear toda categoria nova. */
export const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  FOOD: 'Alimentação',
  GROCERIES: 'Mercado',
  HOUSING: 'Moradia',
  UTILITIES: 'Contas da casa',
  TRANSPORT: 'Transporte',
  ACCOMMODATION: 'Hospedagem',
  LEISURE: 'Lazer',
  HEALTH: 'Saúde',
  SHOPPING: 'Compras',
  OTHER: 'Outros',
};
