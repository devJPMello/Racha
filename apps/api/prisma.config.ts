import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// O Prisma 7 não carrega o .env sozinho. Variáveis já definidas têm precedência.
if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // Vazio é aceitável para `prisma generate`, que não conecta ao banco.
    url: process.env.DATABASE_URL ?? '',
  },
});
