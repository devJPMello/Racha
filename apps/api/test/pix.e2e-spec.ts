import type { NestExpressApplication } from '@nestjs/platform-express';
import { crc16, pixChargeSchema } from '@racha/shared';
import { PrismaService } from '../src/prisma/prisma.service';
import { registerUser, type TestUser } from './utils/api';
import { createHousehold, equalSplit, expensePayload, type Household } from './utils/expenses';
import { createTestApp } from './utils/test-app';

describe('Pix copia e cola', () => {
  let app: NestExpressApplication;
  let home: Household;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(() => app.close());

  // Ana (com chave Pix) pagou R$ 90,00: Bia e Caio devem R$ 30,00 cada.
  beforeEach(async () => {
    home = await createHousehold(app);
    await home.ana.api
      .patch('/api/users/me', {
        pix: { type: 'EMAIL', key: 'ana@example.com', city: 'Goiânia' },
      })
      .expect(200);
    await home.ana.api.post(home.path, expensePayload(home, { amountCents: 9_000 })).expect(201);
  });

  function charge(
    user: TestUser,
    from: keyof Household['ids'] = 'bia',
    to: keyof Household['ids'] = 'ana',
    amountCents: number | string = 3_000,
  ) {
    const query = new URLSearchParams({
      fromMemberId: home.ids[from],
      toMemberId: home.ids[to],
      amountCents: String(amountCents),
    });
    return user.api.get(`/api/groups/${home.group.id}/pix?${query.toString()}`);
  }

  it('gera o código com a chave, o valor e o checksum do recebedor', async () => {
    const response = await charge(home.bia).expect(200);

    const { payload, receiver, amountCents } = pixChargeSchema.parse(response.body);
    expect(receiver).toEqual({
      memberId: home.ids.ana,
      name: 'Ana',
      pixKeyType: 'EMAIL',
      pixKey: 'ana@example.com',
    });
    expect(amountCents).toBe(3_000);
    expect(payload).toContain('0115ana@example.com');
    expect(payload).toContain('540530.00');
    expect(payload).toContain('5903Ana6007Goiania');
    expect(payload.slice(-4)).toBe(crc16(payload.slice(0, -4)));
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('aceita um valor parcial', async () => {
    const response = await charge(home.bia, 'bia', 'ana', 1).expect(200);

    expect(pixChargeSchema.parse(response.body).payload).toContain('54040.01');
  });

  it('não registra nenhum pagamento', async () => {
    await charge(home.bia).expect(200);

    await expect(app.get(PrismaService).settlement.count()).resolves.toBe(0);
  });

  it('também atende quem vai receber', async () => {
    await charge(home.ana).expect(200);
  });

  it('atende um admin que não participa da transferência', async () => {
    // Caio passa a dever à Bia, que cadastra uma chave.
    await home.bia.api
      .patch('/api/users/me', { pix: { type: 'PHONE', key: '63999998888' } })
      .expect(200);
    await home.ana.api
      .post(
        home.path,
        expensePayload(home, {
          amountCents: 5_000,
          payerId: home.ids.bia,
          split: equalSplit(home.ids.caio),
        }),
      )
      .expect(201);

    const response = await charge(home.ana, 'caio', 'bia', 2_000).expect(200);

    expect(pixChargeSchema.parse(response.body).payload).toContain('0114+5563999998888');
  });

  it('não revela a chave a quem não participa', async () => {
    const response = await charge(home.caio, 'bia', 'ana').expect(403);

    expect(JSON.stringify(response.body)).not.toContain('ana@example.com');
  });

  it('não revela a chave a quem não deve nada à pessoa', async () => {
    const response = await charge(home.bia, 'bia', 'caio', 1).expect(422);

    expect(response.body).toMatchObject({ code: 'SETTLEMENT_EXCEEDS_BALANCE' });
  });

  it('recusa um valor acima da dívida', async () => {
    await charge(home.bia, 'bia', 'ana', 3_001).expect(422);
  });

  it('orienta o registro manual quando não há chave', async () => {
    await home.ana.api.patch('/api/users/me', { pix: null }).expect(200);

    const response = await charge(home.bia).expect(422);

    expect(response.body).toMatchObject({ code: 'PIX_KEY_MISSING' });
  });

  it.each([0, -1, 10.5, 'abc', ''])('recusa o valor "%s"', async (amount) => {
    await charge(home.bia, 'bia', 'ana', amount).expect(400);
  });

  it('é fechado para quem está de fora do grupo', async () => {
    const dani = await registerUser(app, 'Dani');

    await charge(dani).expect(404);
  });
});
