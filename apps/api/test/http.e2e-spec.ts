import type { NestExpressApplication } from '@nestjs/platform-express';
import { apiErrorSchema } from '@racha/shared';
import request from 'supertest';
import { createTestApp } from './utils/test-app';

describe('comportamento HTTP geral', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('responde rota inexistente no formato padrão de erro', async () => {
    const response = await request(app.getHttpServer()).get('/api/nao-existe').expect(404);

    expect(apiErrorSchema.parse(response.body)).toMatchObject({
      code: 'NOT_FOUND',
      requestId: response.headers['x-request-id'],
    });
  });

  it('responde 400 para JSON malformado', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/nao-existe')
      .set('Content-Type', 'application/json')
      .send('{"quebrado":')
      .expect(400);

    expect(response.body).toMatchObject({ code: 'BAD_REQUEST' });
  });

  it('reaproveita um id de requisição válido', async () => {
    const response = await request(app.getHttpServer())
      .get('/health')
      .set('x-request-id', 'proxy-request-1234');

    expect(response.headers['x-request-id']).toBe('proxy-request-1234');
  });

  it('descarta um id de requisição fora do formato', async () => {
    const response = await request(app.getHttpServer())
      .get('/health')
      .set('x-request-id', 'inválido com espaços');

    expect(response.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('envia cabeçalhos de segurança', async () => {
    const response = await request(app.getHttpServer()).get('/health');

    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['content-security-policy']).toBeDefined();
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('libera o CORS apenas para a aplicação web', async () => {
    const response = await request(app.getHttpServer())
      .options('/api/groups')
      .set('Origin', 'https://site-qualquer.example')
      .set('Access-Control-Request-Method', 'GET');

    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('publica o documento OpenAPI', async () => {
    const response = await request(app.getHttpServer()).get('/docs-json').expect(200);

    expect(response.body).toMatchObject({
      info: { title: 'Racha API' },
      paths: { '/health': { get: expect.any(Object) as unknown } },
    });
  });
});
