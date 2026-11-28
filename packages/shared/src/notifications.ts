import { z } from 'zod';
import { devicePlatformSchema } from './enums.js';

/** Endereço do aparelho no serviço de push da Expo, como `ExponentPushToken[...]`. */
export const pushTokenSchema = z
  .string()
  .max(200)
  .regex(/^Expo(nent)?PushToken\[[^[\]\s]+\]$/, 'Token de notificação inválido');

export const registerDeviceSchema = z.strictObject({
  token: pushTokenSchema,
  platform: devicePlatformSchema,
});
export type RegisterDeviceInput = z.output<typeof registerDeviceSchema>;
