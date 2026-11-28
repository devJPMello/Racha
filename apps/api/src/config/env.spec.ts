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
      TRUST_PROXY: 0,
      PUSH_ENABLED: false,
      LOG_LEVEL: 'info',
    });
  });

  it('converte PORT para número', () => {
    expect(validateEnv({ ...required, PORT: '4000' }).PORT).toBe(4000);
  });

  it('usa o endereço informado pelo Render quando WEB_URL não é definida', () => {
    const RENDER_EXTERNAL_URL = 'https://racha.onrender.com';

    expect(validateEnv({ ...required, RENDER_EXTERNAL_URL }).WEB_URL).toBe(RENDER_EXTERNAL_URL);
    expect(
      validateEnv({ ...required, RENDER_EXTERNAL_URL, WEB_URL: 'https://racha.example' }).WEB_URL,
    ).toBe('https://racha.example');
  });

  it('aceita apenas um número de proxies plausível', () => {
    expect(validateEnv({ ...required, TRUST_PROXY: '2' }).TRUST_PROXY).toBe(2);
    expect(() => validateEnv({ ...required, TRUST_PROXY: '-1' })).toThrow(/TRUST_PROXY/);
    expect(() => validateEnv({ ...required, TRUST_PROXY: 'true' })).toThrow(/TRUST_PROXY/);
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
