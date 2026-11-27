import type { ExpenseCategory, PixKeyType, SplitType } from '@racha/shared';

// `Record` obriga a dar um nome a cada valor novo que surgir no `shared`.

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
