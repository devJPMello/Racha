import { validateEnv } from './env';

const DATABASE_URL = 'postgresql://user:secret@localhost:5432/racha';
const JWT_ACCESS_SECRET = 'segredo-de-teste-com-pelo-menos-32-caracteres';
const required = { DATABASE_URL, JWT_ACCESS_SECRET };

describe('validateEnv', () => {
  it('aplica os valores padrão', () => {
    expect(validateEnv(required)).toEqual({
      NODE_ENV: 'development',
      PORT: 3000,
      DATABASE_URL,
      JWT_ACCESS_SECRET,
      WEB_URL: 'http://localhost:5173',
      PUSH_ENABLED: false,
      LOG_LEVEL: 'info',
    });
  });

  it('converte PORT para número', () => {
    expect(validateEnv({ ...required, PORT: '4000' }).PORT).toBe(4000);
  });

  it('só liga as notificações quando pedido', () => {
    expect(validateEnv({ ...required, PUSH_ENABLED: 'true' }).PUSH_ENABLED).toBe(true);
    expect(validateEnv({ ...required, PUSH_ENABLED: 'false' }).PUSH_ENABLED).toBe(false);
    expect(() => validateEnv({ ...required, PUSH_ENABLED: 'talvez' })).toThrow(/PUSH_ENABLED/);
  });

  it('exige DATABASE_URL', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
  });

  it('recusa um segredo de JWT curto', () => {
    expect(() => validateEnv({ ...required, JWT_ACCESS_SECRET: 'curto' })).toThrow(
      /JWT_ACCESS_SECRET/,
    );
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
