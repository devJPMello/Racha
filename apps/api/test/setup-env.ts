import { TEST_DATABASE_URL } from './database-url';

// Definidas antes de o AppModule ser importado; têm precedência sobre o .env.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.WEB_URL = 'http://localhost:5173';
process.env.LOG_LEVEL = 'silent';
