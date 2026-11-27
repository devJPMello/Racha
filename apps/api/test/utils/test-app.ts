import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';

interface TestAppOptions {
  /** Desligado por padrão: as suítes fazem muitos cadastros em sequência. */
  rateLimit?: boolean;
}

/** Sobe a aplicação com a mesma configuração HTTP de produção. */
export async function createTestApp({ rateLimit = false }: TestAppOptions = {}) {
  const builder = Test.createTestingModule({ imports: [AppModule] });
  if (!rateLimit) {
    builder.overrideGuard(ThrottlerGuard).useValue({ canActivate: () => true });
  }

  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ logger: false });
  configureApp(app);
  await app.init();
  return app;
}
