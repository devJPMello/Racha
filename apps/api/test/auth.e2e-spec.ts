import { JwtService } from '@nestjs/jwt';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { apiErrorSchema, authSessionSchema, userSchema } from '@racha/shared';
import { PrismaService } from '../src/prisma/prisma.service';
import { api, PASSWORD, registerUser } from './utils/api';
import { resetDatabase } from './utils/database';
import { createTestApp } from './utils/test-app';

describe('autenticação', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(() => app.close());
  beforeEach(() => resetDatabase(app));

  const credentials = { email: 'ana@example.com', password: PASSWORD };

  describe('POST /api/auth/register', () => {
    it('cria a conta, guarda só o hash da senha e devolve a sessão', async () => {
      const response = await api(app)
        .post('/api/auth/register', { ...credentials, name: 'Ana' })
        .expect(201);

      // O schema é estrito: um campo a mais (como o hash) faria o teste falhar.
      expect(authSessionSchema.parse(response.body).user.email).toBe('ana@example.com');
      const stored = await app.get(PrismaService).user.findFirstOrThrow();
      expect(stored.passwordHash).toMatch(/^\$argon2id\$/);
    });

    it('trata o e-mail sem diferenciar maiúsculas e espaços', async () => {
      await registerUser(app, 'Ana');

      const response = await api(app)
        .post('/api/auth/register', {
          name: 'Outra Ana',
          email: '  ANA@Example.com ',
          password: PASSWORD,
        })
        .expect(409);

      expect(response.body).toMatchObject({ code: 'EMAIL_IN_USE' });
    });

    it('aponta cada campo inválido', async () => {
      const response = await api(app)
        .post('/api/auth/register', { name: 'A', email: 'sem-arroba', password: '123' })
        .expect(400);

      const error = apiErrorSchema.parse(response.body);
      expect(error.code).toBe('VALIDATION_ERROR');
      expect(error.details?.map((detail) => detail.field)).toEqual(['name', 'email', 'password']);
    });

    it('recusa campos desconhecidos', async () => {
      await api(app)
        .post('/api/auth/register', { ...credentials, name: 'Ana', role: 'ADMIN' })
        .expect(400);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(() => registerUser(app, 'Ana'));

    it('inicia a sessão', async () => {
      const response = await api(app).post('/api/auth/login', credentials).expect(200);

      authSessionSchema.parse(response.body);
    });

    it('responde igual para senha errada e e-mail inexistente', async () => {
      const wrongPassword = await api(app)
        .post('/api/auth/login', { ...credentials, password: 'outra-senha' })
        .expect(401);
      const unknownEmail = await api(app)
        .post('/api/auth/login', { ...credentials, email: 'ninguem@example.com' })
        .expect(401);

      // O id da requisição é a única diferença esperada entre as duas respostas.
      const comparable = (body: unknown) => ({ ...apiErrorSchema.parse(body), requestId: null });
      expect(comparable(unknownEmail.body)).toEqual(comparable(wrongPassword.body));
      expect(unknownEmail.body).toMatchObject({ code: 'INVALID_CREDENTIALS' });
    });
  });

  describe('rotas protegidas', () => {
    it('devolve o perfil com um token válido', async () => {
      const ana = await registerUser(app, 'Ana');

      const response = await ana.api.get('/api/users/me').expect(200);

      expect(userSchema.parse(response.body).id).toBe(ana.id);
    });

    it('exige o token', async () => {
      const response = await api(app).get('/api/users/me').expect(401);

      expect(response.body).toMatchObject({ code: 'UNAUTHENTICATED' });
    });

    it('recusa token adulterado, expirado ou assinado com outra chave', async () => {
      const { id, accessToken } = await registerUser(app, 'Ana');
      const jwt = app.get(JwtService, { strict: false });
      const invalid = [
        `${accessToken}x`,
        await jwt.signAsync({ sub: id }, { expiresIn: -10 }),
        await new JwtService().signAsync({ sub: id }, { secret: 'outra-chave'.repeat(4) }),
      ];

      for (const token of invalid) {
        await api(app, token).get('/api/users/me').expect(401);
      }
    });
  });
});

describe('limite de tentativas', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp({ rateLimit: true });
  });

  afterAll(() => app.close());

  it('bloqueia o 11º login no mesmo minuto', async () => {
    const attempt = () =>
      api(app).post('/api/auth/login', { email: 'ninguem@example.com', password: PASSWORD });

    for (let i = 0; i < 10; i++) {
      await attempt().expect(401);
    }
    const response = await attempt().expect(429);

    expect(response.body).toMatchObject({ code: 'TOO_MANY_REQUESTS' });
  });
});
