import { today } from '@racha/shared';
import { screen } from 'expo-router/testing-library';
import { apiError, fakeApi, ok } from '../../test/fake-api';
import { expense, IDS, serveGroup, signedIn } from '../../test/fixtures';
import { renderApp } from '../../test/render';

const expensesRoute = `/groups/${IDS.group}/expenses`;

async function start() {
  await signedIn();
  serveGroup([]);
  const rendered = await renderApp(`/groups/${IDS.group}`);
  await rendered.user.press(await screen.findByRole('button', { name: 'Nova despesa' }));
  await screen.findByLabelText('Valor (R$)');
  return rendered;
}

async function fill(user: Awaited<ReturnType<typeof start>>['user']) {
  await user.type(screen.getByLabelText('Valor (R$)'), '10000');
  await user.type(screen.getByLabelText('Descrição'), 'Jantar');
}

const save = () => screen.getByRole('button', { name: 'Salvar despesa' });
const person = (name: RegExp) => screen.getByRole('checkbox', { name });
const sent = () =>
  fakeApi.calls.filter((call) => call.route === `POST ${expensesRoute}`).map((call) => call.body);

describe('lançamento rápido', () => {
  it('já vem com você pagando, hoje e divisão entre quem está no grupo', async () => {
    const { user } = await start();
    fakeApi.on(`POST ${expensesRoute}`, ok(expense, 201));
    await fill(user);

    expect(screen.getByLabelText('Valor (R$)')).toHaveDisplayValue('100,00');
    // O centavo que sobra fica com quem entrou primeiro, como na API.
    expect(person(/Você, R\$\s33,34/)).toBeChecked();
    expect(person(/Bia Lima, R\$\s33,33/)).toBeChecked();
    expect(screen.queryByRole('checkbox', { name: /Duda/ })).not.toBeOnTheScreen();

    await user.press(save());

    expect(await screen.findByText('Nenhuma despesa ainda.')).toBeOnTheScreen();
    expect(screen).toHavePathname(`/groups/${IDS.group}`);
    expect(sent()).toEqual([
      {
        description: 'Jantar',
        amountCents: 10_000,
        date: today(),
        category: 'OTHER',
        payerId: IDS.ana,
        split: {
          type: 'EQUAL',
          participants: [{ memberId: IDS.ana }, { memberId: IDS.bia }, { memberId: IDS.caio }],
        },
        clientRequestId: expect.stringMatching(/^[0-9a-f-]{36}$/) as string,
      },
    ]);
  });

  it('envia o que foi escolhido', async () => {
    const { user } = await start();
    fakeApi.on(`POST ${expensesRoute}`, ok(expense, 201));
    await fill(user);
    const now = new Date();
    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);

    await user.press(screen.getByRole('radio', { name: 'Alimentação' }));
    await user.press(screen.getByRole('radio', { name: 'Ontem' }));
    await user.press(screen.getByRole('radio', { name: 'Bia Lima' }));
    await user.press(person(/Caio/));
    expect(person(/Você, R\$\s50,00/)).toBeChecked();
    await user.press(save());

    await screen.findByText('Nenhuma despesa ainda.');
    expect(sent()[0]).toMatchObject({
      category: 'FOOD',
      date: today(yesterday),
      payerId: IDS.bia,
      split: { participants: [{ memberId: IDS.ana }, { memberId: IDS.bia }] },
    });
  });

  it('não envia sem valor, descrição e participantes', async () => {
    const { user } = await start();
    for (const name of [/Você/, /Bia Lima/, /Caio/]) await user.press(person(name));

    await user.press(save());

    expect(await screen.findByText('Informe o valor')).toBeOnTheScreen();
    expect(screen.getByText('Descreva a despesa')).toBeOnTheScreen();
    expect(screen.getByText('Escolha pelo menos uma pessoa')).toBeOnTheScreen();
    expect(sent()).toEqual([]);
  });

  it('ao falhar a conexão, mantém o formulário e repete o mesmo envio', async () => {
    const { user } = await start();
    fakeApi.on(`POST ${expensesRoute}`, () => Promise.reject(new TypeError('sem rede')));
    await fill(user);

    await user.press(save());
    expect(await screen.findByRole('alert')).toHaveTextContent(/Sem conexão/);

    fakeApi.on(`POST ${expensesRoute}`, ok(expense, 201));
    await user.press(save());

    await screen.findByText('Nenhuma despesa ainda.');
    const [first, second] = sent();
    expect(second).toEqual(first);
  });

  it('mostra a recusa da API', async () => {
    const { user } = await start();
    fakeApi.on(
      `POST ${expensesRoute}`,
      apiError(422, 'INVALID_MEMBER', 'Há pessoas que não fazem parte do grupo'),
    );
    await fill(user);

    await user.press(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(/não fazem parte do grupo/);
    expect(screen.getByLabelText('Descrição')).toHaveDisplayValue('Jantar');
  });
});
