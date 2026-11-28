import { z } from 'zod';
import { devicePlatformSchema } from './enums.js';

/** Endereço do aparelho no serviço de push da Expo, como `ExponentPushToken[...]`. */
export const pushTokenSchema = z
  .string()
  .max(200)
  .regex(/^Expo(nent)?PushToken\[[^[\]\s]+\]$/, 'Token de notificação inválido');

/** Canal do Android em que o app recebe os avisos. */
export const NOTIFICATION_CHANNEL_ID = 'activity';

/**
 * O que acompanha a notificação, para o app abrir a tela certa. Campos desconhecidos são
 * ignorados, para uma versão antiga do app continuar entendendo uma API mais nova.
 */
export const notificationDataSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('EXPENSE_CREATED'), groupId: z.uuid(), expenseId: z.uuid() }),
  z.object({ type: z.literal('SETTLEMENT_CREATED'), groupId: z.uuid() }),
]);
export type NotificationData = z.infer<typeof notificationDataSchema>;

export const registerDeviceSchema = z.strictObject({
  token: pushTokenSchema,
  platform: devicePlatformSchema,
});
export type RegisterDeviceInput = z.output<typeof registerDeviceSchema>;
