import type { NestExpressApplication } from '@nestjs/platform-express';
import { authSessionSchema } from '@racha/shared';
import request from 'supertest';

export const PASSWORD = 'senha-de-teste';

/** Atalhos para chamar a API como um cliente chamaria. */
export function api(app: NestExpressApplication, accessToken?: string) {
  const authorize = (test: request.Test) =>
    accessToken ? test.set('Authorization', `Bearer ${accessToken}`) : test;
  const server = () => request(app.getHttpServer());

  return {
    get: (path: string) => authorize(server().get(path)),
    post: (path: string, body?: object) => authorize(server().post(path)).send(body),
    put: (path: string, body?: object) => authorize(server().put(path)).send(body),
    patch: (path: string, body?: object) => authorize(server().patch(path)).send(body),
    delete: (path: string) => authorize(server().delete(path)),
  };
}

export async function registerUser(app: NestExpressApplication, name: string) {
  const email = `${name.toLowerCase()}@example.com`;
  const response = await api(app)
    .post('/api/auth/register', { name, email, password: PASSWORD })
    .expect(201);
  const { accessToken, user } = authSessionSchema.parse(response.body);
  return { ...user, accessToken, api: api(app, accessToken) };
}

export type TestUser = Awaited<ReturnType<typeof registerUser>>;
