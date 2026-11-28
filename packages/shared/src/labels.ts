import type { ExpenseCategory, PixKeyType, SplitType } from './enums.js';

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

export const SPLIT_LABELS: Record<SplitType, string> = {
  EQUAL: 'Igualmente',
  EXACT: 'Valores',
  PERCENTAGE: 'Porcentagem',
  SHARES: 'Partes',
};

export const PIX_KEY_LABELS: Record<PixKeyType, string> = {
  CPF: 'CPF',
  CNPJ: 'CNPJ',
  EMAIL: 'E-mail',
  PHONE: 'Celular',
  RANDOM: 'Chave aleatória',
};
