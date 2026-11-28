import { describe, expect, it } from 'vitest';
import { notificationDataSchema, pushTokenSchema } from './notifications.js';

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

describe('dados da notificação', () => {
  const groupId = '019b0000-0000-7000-8000-000000000001';

  it('ignora o que não conhece', () => {
    expect(
      notificationDataSchema.parse({ type: 'SETTLEMENT_CREATED', groupId, novo: true }),
    ).toEqual({ type: 'SETTLEMENT_CREATED', groupId });
  });

  it.each([
    undefined,
    {},
    { type: 'OUTRO', groupId },
    { type: 'EXPENSE_CREATED', groupId },
    { type: 'SETTLEMENT_CREATED', groupId: '../perfil' },
  ])('recusa %o', (data) => {
    expect(notificationDataSchema.safeParse(data).success).toBe(false);
  });
});
