import { WEB_DIST } from './utils/published-env';
import { rmSync } from 'node:fs';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { createTestApp } from './utils/test-app';

describe('aplicação publicada', () => {
  let app: NestExpressApplication;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp({ rateLimit: true });
  });

  afterAll(async () => {
    await app.close();
    rmSync(WEB_DIST, { recursive: true, force: true });
    delete process.env.WEB_DIST_PATH;
    delete process.env.TRUST_PROXY;
  });

  describe('web', () => {
    it.each(['/', '/entrar', '/grupos/123/saldos', '/invite/um-token-de-convite'])(
      'entrega a aplicação em %s',
      async (path) => {
        const response = await http().get(path).set('Accept', 'text/html').expect(200);

        expect(response.text).toContain('<title>Racha</title>');
        expect(response.headers['cache-control']).toBe('no-cache');
        expect(response.headers['content-security-policy']).toBeDefined();
      },
    );

    it('guarda em cache só os arquivos que mudam de nome a cada versão', async () => {
      const asset = await http().get('/assets/app-abc123.js').expect(200);
      const favicon = await http().get('/favicon.svg').expect(200);

      expect(asset.headers['cache-control']).toBe('public, max-age=31536000, immutable');
      expect(favicon.headers['cache-control']).toBe('public, max-age=0');
    });

    it.each(['/api/nao-existe', '/API/nao-existe'])(
      'mantém o erro da API, e não a página, em %s',
      async (path) => {
        const response = await http().get(path).set('Accept', 'text/html,*/*').expect(404);

        expect(response.body).toMatchObject({ code: 'NOT_FOUND' });
      },
    );

    it('responde 404 para um arquivo de uma versão anterior', async () => {
      const response = await http().get('/assets/versao-antiga.js').expect(404);

      expect(response.text).not.toContain('<title>Racha</title>');
    });

    it('não responde com a página a quem não a pede', async () => {
      await http().get('/qualquer').set('Accept', 'application/json').expect(404);
      await http().post('/qualquer').expect(404);
    });

    it('mantém a verificação de saúde e a documentação', async () => {
      const health = await http().get('/health').expect(200);
      const docs = await http().get('/docs-json').expect(200);

      expect(health.body).toEqual({ status: 'ok', database: 'up' });
      expect(docs.body).toMatchObject({ info: { title: 'Racha API' } });
    });
  });

  describe('atrás de um proxy', () => {
    const login = (forwardedFor: string) =>
      http()
        .post('/api/auth/login')
        .set('X-Forwarded-For', forwardedFor)
        .send({ email: 'ninguem@racha.test', password: 'senha-errada-123' });

    it('conta as tentativas de cada visitante em separado', async () => {
      for (let attempt = 0; attempt < 10; attempt += 1) {
        await login('203.0.113.1').expect(401);
      }

      await login('203.0.113.1').expect(429);
      await login('203.0.113.2').expect(401);
    });

    it('ignora os endereços que o próprio visitante inventa', async () => {
      // O proxy acrescenta o endereço real no fim; o que vem antes é o que o cliente enviou.
      for (let attempt = 0; attempt < 10; attempt += 1) {
        await login(`10.0.0.${attempt}, 203.0.113.9`).expect(401);
      }

      await login('10.0.0.99, 203.0.113.9').expect(429);
    });
  });
});
