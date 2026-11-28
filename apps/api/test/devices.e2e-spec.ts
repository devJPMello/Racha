import type { NestExpressApplication } from '@nestjs/platform-express';
import { authSessionSchema } from '@racha/shared';
import { REUSE_GRACE_PERIOD_MS } from '../src/auth/refresh-token.service';
import { DevicesService } from '../src/notifications/devices.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { api, PASSWORD, registerUser, type TestUser } from './utils/api';
import { resetDatabase } from './utils/database';
import { createTestApp } from './utils/test-app';

const PHONE = 'ExponentPushToken[celular-da-ana]';
const TABLET = 'ExponentPushToken[tablet-da-ana]';

describe('aparelhos para notificação', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let devices: DevicesService;
  let ana: TestUser;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    devices = app.get(DevicesService);
  });

  afterAll(() => app.close());

  beforeEach(async () => {
    await resetDatabase(app);
    ana = await registerUser(app, 'Ana');
  });

  const register = (user: Pick<TestUser, 'api'>, token = PHONE) =>
    user.api.put('/api/notifications/device', { token, platform: 'ANDROID' });

  const reachable = async (...users: TestUser[]) =>
    (await devices.reachable(users.map((user) => user.id))).map((device) => device.token).sort();

  /** Um segundo login da mesma conta: outra sessão. */
  async function signIn(user: TestUser) {
    const response = await api(app)
      .post('/api/auth/login', { email: user.email, password: PASSWORD })
      .expect(200);
    const session = authSessionSchema.parse(response.body);
    return { api: api(app, session.accessToken), refreshToken: session.refreshToken! };
  }

  it('registra o aparelho da sessão', async () => {
    await register(ana).expect(204);

    expect(await reachable(ana)).toEqual([PHONE]);
  });

  it('aceita o mesmo registro de novo, sem duplicar', async () => {
    await register(ana).expect(204);
    await register(ana).expect(204);

    expect(await prisma.pushDevice.count()).toBe(1);
  });

  it('aguenta registros simultâneos do mesmo aparelho', async () => {
    const other = await signIn(ana);

    await Promise.all([ana, other, ana, other].map((user) => register(user).expect(204)));

    expect(await prisma.pushDevice.count()).toBe(1);
  });

  it('troca o token quando o aparelho ganha um novo', async () => {
    await register(ana).expect(204);
    await register(ana, TABLET).expect(204);

    expect(await reachable(ana)).toEqual([TABLET]);
  });

  it('mantém um registro por sessão', async () => {
    const tablet = await signIn(ana);
    await register(ana).expect(204);
    await register(tablet, TABLET).expect(204);

    expect(await reachable(ana)).toEqual([PHONE, TABLET].sort());
  });

  it('passa o aparelho para quem entrou nele por último', async () => {
    const bia = await registerUser(app, 'Bia');
    await register(ana).expect(204);

    await register(bia).expect(204);

    expect(await reachable(ana)).toEqual([]);
    expect(await reachable(bia)).toEqual([PHONE]);
  });

  it('continua alcançando o aparelho depois de renovar a sessão', async () => {
    const session = await signIn(ana);
    await register(session).expect(204);

    await api(app).post('/api/auth/refresh', { refreshToken: session.refreshToken }).expect(200);

    expect(await reachable(ana)).toEqual([PHONE]);
  });

  it('deixa de alcançar o aparelho quando a pessoa sai', async () => {
    const session = await signIn(ana);
    await register(session).expect(204);

    await api(app).post('/api/auth/logout', { refreshToken: session.refreshToken }).expect(204);

    expect(await reachable(ana)).toEqual([]);
    expect(await prisma.pushDevice.count()).toBe(0);
  });

  it('deixa de alcançar o aparelho quando a sessão é derrubada por reuso do token', async () => {
    const session = await signIn(ana);
    await register(session).expect(204);
    const refresh = () =>
      api(app).post('/api/auth/refresh', { refreshToken: session.refreshToken });
    await refresh().expect(200);
    await prisma.refreshToken.updateMany({
      where: { revokedAt: { not: null } },
      data: { revokedAt: new Date(Date.now() - REUSE_GRACE_PERIOD_MS - 1) },
    });

    await refresh().expect(401);

    expect(await reachable(ana)).toEqual([]);
  });

  it('deixa de alcançar o aparelho quando a sessão expira', async () => {
    await register(ana).expect(204);

    await prisma.refreshToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1) } });

    expect(await reachable(ana)).toEqual([]);
  });

  it('não registra o aparelho de uma sessão já encerrada para receber', async () => {
    const session = await signIn(ana);
    await api(app).post('/api/auth/logout', { refreshToken: session.refreshToken }).expect(204);

    // O access token ainda vale por alguns minutos, mas a sessão não.
    await register(session).expect(204);

    expect(await reachable(ana)).toEqual([]);
  });

  it('valida o token e a plataforma', async () => {
    await register(ana, 'qualquer-coisa').expect(400);
    await ana.api
      .put('/api/notifications/device', { token: PHONE, platform: 'WINDOWS' })
      .expect(400);
  });

  it('exige autenticação', async () => {
    await register({ api: api(app) }).expect(401);
  });
});
