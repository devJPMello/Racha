import { ExpoPushGateway, MESSAGES_PER_REQUEST } from './expo-push.gateway';
import type { PushMessage } from './push-gateway';

const message = (index: number): PushMessage => ({
  to: `ExponentPushToken[${index}]`,
  title: 'Apê',
  body: 'Ana lançou Mercado',
  data: { type: 'SETTLEMENT_CREATED', groupId: '019b0000-0000-7000-8000-000000000001' },
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** Responde um ticket aceito para cada mensagem recebida. */
const accept = (_url: unknown, init?: RequestInit) => {
  const sent = JSON.parse(init!.body as string) as PushMessage[];
  return Promise.resolve(json({ data: sent.map(({ to }) => ({ status: 'ok', id: `id-${to}` })) }));
};

describe('ExpoPushGateway', () => {
  let fetchMock: jest.SpiedFunction<typeof fetch>;
  const gateway = new ExpoPushGateway({ retryDelayMs: 0 });

  beforeEach(() => {
    fetchMock = jest.spyOn(global, 'fetch').mockRejectedValue(new Error('chamada inesperada'));
  });

  afterEach(() => jest.restoreAllMocks());

  const request = (call = 0) => {
    const [url, init] = fetchMock.mock.calls[call]!;
    return {
      url: url as string,
      headers: init!.headers as Record<string, string>,
      body: JSON.parse(init!.body as string) as unknown,
    };
  };

  it('envia as mensagens para o canal do app e devolve os tickets em ordem', async () => {
    fetchMock.mockImplementation(accept);

    const tickets = await gateway.send([message(1), message(2)]);

    expect(tickets).toEqual([
      { status: 'ok', id: 'id-ExponentPushToken[1]' },
      { status: 'ok', id: 'id-ExponentPushToken[2]' },
    ]);
    expect(request().url).toBe('https://exp.host/--/api/v2/push/send');
    expect(request().headers).not.toHaveProperty('Authorization');
    expect(request().body).toEqual([
      { ...message(1), channelId: 'activity', priority: 'high', sound: 'default' },
      { ...message(2), channelId: 'activity', priority: 'high', sound: 'default' },
    ]);
  });

  it('se identifica quando há um access token', async () => {
    fetchMock.mockImplementation(accept);

    await new ExpoPushGateway({ accessToken: 'segredo' }).send([message(1)]);

    expect(request().headers.Authorization).toBe('Bearer segredo');
  });

  it('divide em lotes do tamanho que o serviço aceita', async () => {
    fetchMock.mockImplementation(accept);

    const tickets = await gateway.send(
      Array.from({ length: MESSAGES_PER_REQUEST + 1 }, (_, index) => message(index)),
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(tickets).toHaveLength(MESSAGES_PER_REQUEST + 1);
  });

  it('traduz a recusa de uma mensagem', async () => {
    fetchMock.mockResolvedValue(
      json({
        data: [
          { status: 'error', message: 'não existe', details: { error: 'DeviceNotRegistered' } },
        ],
      }),
    );

    expect(await gateway.send([message(1)])).toEqual([
      { status: 'error', error: 'DeviceNotRegistered' },
    ]);
  });

  it.each([429, 503])('tenta de novo depois de um %i', async (status) => {
    fetchMock.mockResolvedValueOnce(json({}, status)).mockImplementation(accept);

    const [ticket] = await gateway.send([message(1)]);

    expect(ticket!.status).toBe('ok');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('tenta de novo quando a rede falha, e desiste na terceira', async () => {
    fetchMock.mockRejectedValue(new Error('sem rede'));

    expect(await gateway.send([message(1)])).toEqual([{ status: 'error', error: 'sem rede' }]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('não insiste em um pedido recusado', async () => {
    fetchMock.mockResolvedValue(json({ errors: [] }, 400));

    const [ticket] = await gateway.send([message(1)]);

    expect(ticket).toEqual({ status: 'error', error: 'O serviço de push respondeu 400' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('mantém os tickets dos lotes que deram certo', async () => {
    fetchMock.mockImplementationOnce(accept).mockResolvedValue(json({}, 400));

    const tickets = await gateway.send(
      Array.from({ length: MESSAGES_PER_REQUEST + 1 }, (_, index) => message(index)),
    );

    expect(tickets.filter((ticket) => ticket.status === 'ok')).toHaveLength(MESSAGES_PER_REQUEST);
    expect(tickets.at(-1)!.status).toBe('error');
  });

  it('consulta os recibos', async () => {
    fetchMock.mockResolvedValue(
      json({
        data: {
          a: { status: 'ok' },
          b: { status: 'error', details: { error: 'DeviceNotRegistered' } },
        },
      }),
    );

    const receipts = await gateway.receipts(['a', 'b', 'c']);

    expect(request().url).toBe('https://exp.host/--/api/v2/push/getReceipts');
    expect(request().body).toEqual({ ids: ['a', 'b', 'c'] });
    expect([...receipts]).toEqual([
      ['a', { status: 'ok' }],
      ['b', { status: 'error', error: 'DeviceNotRegistered' }],
    ]);
  });
});
