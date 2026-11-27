/** Os testes e2e usam um banco próprio, nunca o de desenvolvimento. */
export const TEST_DATABASE_URL =
  process.env.DATABASE_URL_TEST ?? 'postgresql://racha:racha@localhost:5442/racha_test';
