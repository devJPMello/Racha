import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import type { Env } from './config/env';
import { setupOpenApi } from './openapi';
import { serveWeb } from './web/serve-web';

/** Configuração HTTP compartilhada entre o servidor e os testes e2e. */
export function configureApp(app: NestExpressApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  app.useLogger(app.get(Logger));
  app.setGlobalPrefix('api', { exclude: ['health'] });
  // Atrás de um proxy, o IP de quem chama vem no cabeçalho; o limite de tentativas depende dele.
  app.set('trust proxy', config.get('TRUST_PROXY', { infer: true }));
  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({
    origin: new URL(config.get('WEB_URL', { infer: true })).origin,
    credentials: true,
  });
  setupOpenApi(app);

  const webDist = config.get('WEB_DIST_PATH', { infer: true });
  if (webDist) serveWeb(app, webDist);
}
