import { z } from 'zod';

// Espelham os enums do schema do Prisma. Um teste na API garante que continuam iguais.

export const groupRoleSchema = z.enum(['ADMIN', 'MEMBER']);
export type GroupRole = z.infer<typeof groupRoleSchema>;

export const pixKeyTypeSchema = z.enum(['CPF', 'CNPJ', 'EMAIL', 'PHONE', 'RANDOM']);
export type PixKeyType = z.infer<typeof pixKeyTypeSchema>;

export const devicePlatformSchema = z.enum(['ANDROID', 'IOS']);
export type DevicePlatform = z.infer<typeof devicePlatformSchema>;

export const splitTypeSchema = z.enum(['EQUAL', 'EXACT', 'PERCENTAGE', 'SHARES']);
export type SplitType = z.infer<typeof splitTypeSchema>;

export const expenseCategorySchema = z.enum([
  'FOOD',
  'GROCERIES',
  'HOUSING',
  'UTILITIES',
  'TRANSPORT',
  'ACCOMMODATION',
  'LEISURE',
  'HEALTH',
  'SHOPPING',
  'OTHER',
]);
export type ExpenseCategory = z.infer<typeof expenseCategorySchema>;

export const activityTypeSchema = z.enum([
  'GROUP_CREATED',
  'GROUP_UPDATED',
  'MEMBER_JOINED',
  'MEMBER_LEFT',
  'MEMBER_REMOVED',
  'MEMBER_ROLE_CHANGED',
  'EXPENSE_CREATED',
  'EXPENSE_UPDATED',
  'EXPENSE_DELETED',
  'SETTLEMENT_CREATED',
  'SETTLEMENT_DELETED',
]);
export type ActivityType = z.infer<typeof activityTypeSchema>;
