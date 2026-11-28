/** @type {import('jest').Config} */
module.exports = {
  // O app é testado como no Android, a plataforma em que ele é distribuído.
  preset: 'jest-expo/android',
  setupFilesAfterEnv: ['<rootDir>/src/test/setup.ts'],
  moduleNameMapper: {
    // Para o React Native, o pacote entrega um módulo ES que o Jest não executa.
    '^lucide-react-native$':
      '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
  },
  // Telas inteiras com navegação levam alguns segundos na primeira execução.
  testTimeout: 20_000,
};
