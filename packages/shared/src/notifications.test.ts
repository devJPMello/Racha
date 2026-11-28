import { describe, expect, it } from 'vitest';
import { pushTokenSchema } from './notifications.js';

describe('token de notificação', () => {
  it.each(['ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]', 'ExpoPushToken[abc-123_XY]'])(
    'aceita %s',
    (token) => {
      expect(pushTokenSchema.safeParse(token).success).toBe(true);
    },
  );

  it.each([
    '',
    'abc',
    'ExponentPushToken[]',
    'ExponentPushToken[a b]',
    'ExponentPushToken[a][b]',
    `ExponentPushToken[${'a'.repeat(200)}]`,
  ])('recusa "%s"', (token) => {
    expect(pushTokenSchema.safeParse(token).success).toBe(false);
  });
});
