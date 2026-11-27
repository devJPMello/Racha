import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { DEMO_EMAILS, DEMO_PASSWORD, seedDemoData } from './demo-data';

async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });

  try {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('O seed cria contas com senha pública e não roda em produção.');
    }
    const created = await seedDemoData(app);
    console.log(created ? 'Dados de demonstração criados.' : 'Os dados já existem; nada a fazer.');
    console.log(`Contas: ${DEMO_EMAILS.join(', ')}\nSenha: ${DEMO_PASSWORD}`);
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
