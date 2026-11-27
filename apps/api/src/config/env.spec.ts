import { validateEnv } from './env';

const DATABASE_URL = 'postgresql://user:secret@localhost:5432/racha';

describe('validateEnv', () => {
  it('aplica os valores padrão', () => {
    expect(validateEnv({ DATABASE_URL })).toEqual({
      NODE_ENV: 'development',
      PORT: 3000,
      DATABASE_URL,
      WEB_URL: 'http://localhost:5173',
      LOG_LEVEL: 'info',
    });
  });

  it('converte PORT para número', () => {
    expect(validateEnv({ DATABASE_URL, PORT: '4000' }).PORT).toBe(4000);
  });

  it('exige DATABASE_URL', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
  });

  it('rejeita um banco que não seja PostgreSQL', () => {
    expect(() => validateEnv({ DATABASE_URL: 'mysql://localhost/racha' })).toThrow(/DATABASE_URL/);
  });

  it('lista todos os problemas de uma vez', () => {
    expect(() => validateEnv({ PORT: 'abc' })).toThrow(/PORT[\s\S]*DATABASE_URL/);
  });

  it('não vaza o valor recebido na mensagem de erro', () => {
    const validate = () => validateEnv({ DATABASE_URL: 'mysql://user:secret@host/db' });

    expect(validate).toThrow(/DATABASE_URL/);
    expect(validate).not.toThrow(/secret/);
  });
});
