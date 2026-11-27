import type { NestExpressApplication } from '@nestjs/platform-express';
import { apiErrorSchema, userSchema } from '@racha/shared';
import { api, registerUser, type TestUser } from './utils/api';
import { resetDatabase } from './utils/database';
import { createTestApp } from './utils/test-app';

describe('perfil', () => {
  let app: NestExpressApplication;
  let ana: TestUser;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(() => app.close());

  beforeEach(async () => {
    await resetDatabase(app);
    ana = await registerUser(app, 'Ana');
  });

  const updateMe = (body: object) => ana.api.patch('/api/users/me', body);
  const me = async () => userSchema.parse((await ana.api.get('/api/users/me').expect(200)).body);

  it('começa sem chave Pix', async () => {
    await expect(me()).resolves.toMatchObject({ name: 'Ana', pix: null });
  });

  it('grava a chave normalizada', async () => {
    await updateMe({ pix: { type: 'PHONE', key: '(63) 99999-8888', city: 'Palmas' } }).expect(200);

    await expect(me()).resolves.toMatchObject({
      pix: { type: 'PHONE', key: '+5563999998888', city: 'Palmas' },
    });
  });

  it('muda o nome sem apagar a chave', async () => {
    await updateMe({ pix: { type: 'EMAIL', key: 'ana@example.com' } }).expect(200);

    await updateMe({ name: 'Ana Souza' }).expect(200);

    await expect(me()).resolves.toMatchObject({
      name: 'Ana Souza',
      pix: { type: 'EMAIL', key: 'ana@example.com', city: null },
    });
  });

  it('remove a chave com null', async () => {
    await updateMe({ pix: { type: 'EMAIL', key: 'ana@example.com' } }).expect(200);

    await updateMe({ pix: null }).expect(200);

    await expect(me()).resolves.toMatchObject({ pix: null });
  });

  it('rejeita uma chave que não combina com o tipo', async () => {
    const response = await updateMe({ pix: { type: 'CPF', key: '123.456.789-00' } }).expect(400);

    expect(apiErrorSchema.parse(response.body).details).toEqual([
      { field: 'pix.key', message: 'Chave Pix inválida para o tipo escolhido' },
    ]);
  });

  it('não permite trocar o e-mail por esta rota', async () => {
    await updateMe({ email: 'outra@example.com' }).expect(400);
  });

  it('exige autenticação', async () => {
    await api(app).patch('/api/users/me', { name: 'Intruso' }).expect(401);
  });
});
