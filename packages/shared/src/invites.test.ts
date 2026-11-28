import { describe, expect, it } from 'vitest';
import { inviteTokenFrom } from './invites.js';

const token = 'Zk3_9a-QpLmN0vXcRtYuIoPasDfGhJkLzXcVbNm1234';

describe('inviteTokenFrom', () => {
  it.each([
    token,
    `  ${token}\n`,
    `http://localhost:5173/invite/${token}`,
    `https://racha.example/invite/${token}?utm=zap`,
    `racha://invite/${token}`,
    `Entra no grupo: https://racha.example/invite/${token}`,
  ])('encontra o token em "%s"', (text) => {
    expect(inviteTokenFrom(text)).toBe(token);
  });

  it.each([
    '',
    'convite',
    'https://racha.example/grupos/1',
    'https://racha.example/invite/curto',
    `${token} ${token}`,
    `https://racha.example/invite/${token}%2F..`,
  ])('não inventa um token a partir de "%s"', (text) => {
    expect(inviteTokenFrom(text)).toBeNull();
  });
});
