import type { NestExpressApplication } from '@nestjs/platform-express';
import { AUTH_TRANSPORT_HEADER, authSessionSchema } from '@racha/shared';
import request from 'supertest';
import { REUSE_GRACE_PERIOD_MS } from '../src/auth/refresh-token.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { api, PASSWORD } from './utils/api';
import { resetDatabase } from './utils/database';
import { createTestApp } from './utils/test-app';

describe('sessões', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(() => app.close());
  beforeEach(() => resetDatabase(app));

  const credentials = { email: 'ana@example.com', password: PASSWORD };
  const account = { ...credentials, name: 'Ana' };

  async function signUp(): Promise<string> {
    const response = await api(app).post('/api/auth/register', account).expect(201);
    return authSessionSchema.parse(response.body).refreshToken!;
  }

  const refresh = (refreshToken: string) => api(app).post('/api/auth/refresh', { refreshToken });

  async function rotate(refreshToken: string): Promise<string> {
    const response = await refresh(refreshToken).expect(200);
    return authSessionSchema.parse(response.body).refreshToken!;
  }

  /** Simula a passagem do tempo desde que os tokens foram revogados. */
  async function ageRevocations(milliseconds: number): Promise<void> {
    await prisma.refreshToken.updateMany({
      where: { revokedAt: { not: null } },
      data: { revokedAt: new Date(Date.now() - milliseconds) },
    });
  }

  describe('refresh token no corpo (mobile)', () => {
    it('não guarda o token em texto puro', async () => {
      const token = await signUp();

      const stored = await prisma.refreshToken.findFirstOrThrow();
      expect(stored.tokenHash).not.toBe(token);
      expect(stored.tokenHash).toHaveLength(64);
    });

    it('troca o token a cada renovação e emite um access token utilizável', async () => {
      const first = await signUp();

      const response = await refresh(first).expect(200);
      const session = authSessionSchema.parse(response.body);

      expect(session.refreshToken).not.toBe(first);
      await api(app, session.accessToken).get('/api/users/me').expect(200);
      await rotate(session.refreshToken!);
    });

    it('recusa o token já usado sem derrubar a sessão logo após a troca', async () => {
      const first = await signUp();
      const second = await rotate(first);

      const response = await refresh(first).expect(401);

      expect(response.body).toMatchObject({ code: 'REFRESH_TOKEN_ALREADY_USED' });
      await rotate(second);
    });

    it('derruba a sessão inteira se um token antigo reaparece depois', async () => {
      const first = await signUp();
      const second = await rotate(first);
      await ageRevocations(REUSE_GRACE_PERIOD_MS + 1_000);

      const reuse = await refresh(first).expect(401);
      const legitimate = await refresh(second).expect(401);

      expect(reuse.body).toMatchObject({ code: 'REFRESH_TOKEN_REUSED' });
      expect(legitimate.body).toMatchObject({ code: 'INVALID_REFRESH_TOKEN' });
    });

    it('não afeta as sessões de outros logins', async () => {
      const first = await signUp();
      const login = await api(app).post('/api/auth/login', credentials).expect(200);
      const otherDevice = authSessionSchema.parse(login.body).refreshToken!;
      await rotate(first);
      await ageRevocations(REUSE_GRACE_PERIOD_MS + 1_000);

      await refresh(first).expect(401);

      await rotate(otherDevice);
    });

    it('aceita só uma de duas renovações simultâneas', async () => {
      const token = await signUp();

      const responses = await Promise.all([refresh(token), refresh(token)]);

      expect(responses.map((r) => r.status).sort()).toEqual([200, 401]);
      const winner = responses.find((r) => r.status === 200)!;
      await rotate(authSessionSchema.parse(winner.body).refreshToken!);
    });

    it.each([
      ['desconhecido', { refreshToken: 'nao-existe' }],
      ['ausente', {}],
    ])('recusa token %s', async (_case, body) => {
      const response = await api(app).post('/api/auth/refresh', body).expect(401);

      expect(response.body).toMatchObject({ code: 'INVALID_REFRESH_TOKEN' });
    });

    it('recusa token expirado', async () => {
      const token = await signUp();
      await prisma.refreshToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1) } });

      await refresh(token).expect(401);
    });

    it('invalida o token no logout', async () => {
      const token = await signUp();

      await api(app).post('/api/auth/logout', { refreshToken: token }).expect(204);
      const response = await refresh(token).expect(401);

      expect(response.body).toMatchObject({ code: 'INVALID_REFRESH_TOKEN' });
    });

    it('aceita logout sem sessão', async () => {
      await api(app).post('/api/auth/logout').expect(204);
    });
  });

  describe('refresh token em cookie (web)', () => {
    const webAgent = () => request.agent(app.getHttpServer()).set(AUTH_TRANSPORT_HEADER, 'cookie');

    it('entrega o token em um cookie httpOnly, fora do corpo', async () => {
      const response = await webAgent().post('/api/auth/register').send(account).expect(201);

      expect(authSessionSchema.parse(response.body).refreshToken).toBeUndefined();
      const cookie = response.headers['set-cookie']![0];
      expect(cookie).toMatch(/^racha_refresh=[\w-]+;/);
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('SameSite=Lax');
      expect(cookie).toContain('Path=/api/auth');
    });

    it('renova e encerra a sessão usando o cookie', async () => {
      const agent = webAgent();
      await agent.post('/api/auth/register').send(account).expect(201);

      await agent.post('/api/auth/refresh').expect(200);
      await agent.post('/api/auth/refresh').expect(200);
      const logout = await agent.post('/api/auth/logout').expect(204);

      expect(logout.headers['set-cookie']![0]).toMatch(/^racha_refresh=;/);
      await agent.post('/api/auth/refresh').expect(401);
    });

    it('ignora o cookie sem o cabeçalho, contra requisições forjadas por outro site', async () => {
      const response = await webAgent().post('/api/auth/register').send(account).expect(201);
      const cookie = response.headers['set-cookie']![0]!.split(';')[0]!;

      await api(app).post('/api/auth/refresh').set('Cookie', cookie).expect(401);
    });
  });
});
