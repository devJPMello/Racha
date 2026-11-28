/** @type {import('jest').Config} */
module.exports = {
  // O app é testado como no Android, a plataforma em que ele é distribuído.
  preset: 'jest-expo/android',
  setupFilesAfterEnv: ['<rootDir>/src/test/setup.ts'],
  // Telas inteiras com navegação levam alguns segundos na primeira execução.
  testTimeout: 20_000,
};
