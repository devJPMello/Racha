import { TEST_DATABASE_URL } from './database-url';

// Definidas antes de o AppModule ser importado; têm precedência sobre o .env.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.JWT_ACCESS_SECRET = 'segredo-exclusivo-dos-testes-e2e-nao-use-fora-deles';
process.env.WEB_URL = 'http://localhost:5173';
process.env.LOG_LEVEL = 'silent';
// Nenhum teste fala com o serviço de push de verdade, mesmo que o .env o ligue.
process.env.PUSH_ENABLED = 'false';
