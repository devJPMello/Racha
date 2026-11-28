import { z } from 'zod';

/** Códigos estáveis: os clientes decidem o que fazer por eles, não pelo texto da mensagem. */
export const errorCodeSchema = z.enum([
  'VALIDATION_ERROR',
  'BAD_REQUEST',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'PAYLOAD_TOO_LARGE',
  'TOO_MANY_REQUESTS',
  'INTERNAL_ERROR',
  'DATABASE_UNAVAILABLE',
  'EMAIL_IN_USE',
  'INVALID_CREDENTIALS',
  'INVALID_REFRESH_TOKEN',
  'REFRESH_TOKEN_ALREADY_USED',
  'REFRESH_TOKEN_REUSED',
  'INVALID_CURSOR',
  'GROUP_NOT_FOUND',
  'INVITE_NOT_FOUND',
  'EXPENSE_NOT_FOUND',
  'REQUEST_ID_REUSED',
  'INVALID_MEMBER',
  'SPLIT_MISMATCH',
  'VERSION_CONFLICT',
  'SETTLEMENT_NOT_FOUND',
  'SETTLEMENT_EXCEEDS_BALANCE',
  'MEMBER_NOT_FOUND',
  'MEMBER_HAS_BALANCE',
  'LAST_ADMIN',
  'FORMER_MEMBER_BALANCE',
  'PIX_KEY_MISSING',
]);
export type ErrorCode = z.infer<typeof errorCodeSchema>;

export const errorDetailSchema = z.strictObject({
  field: z.string(),
  message: z.string(),
});
export type ErrorDetail = z.infer<typeof errorDetailSchema>;

/** Corpo de toda resposta de erro da API. */
export const apiErrorSchema = z.strictObject({
  statusCode: z.int(),
  code: errorCodeSchema,
  message: z.string(),
  details: z.array(errorDetailSchema).optional(),
  requestId: z.string().optional(),
});
export type ApiError = z.infer<typeof apiErrorSchema>;
