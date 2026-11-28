import { type Expense, today } from '@racha/shared';
import { screen } from 'expo-router/testing-library';
import { Alert } from 'react-native';
import { apiError, fakeApi, ok } from '../../test/fake-api';
import { PICKED_DATE } from '../../test/fake-date-picker';
import { confirmAlert, expense, IDS, money, serveGroup, signedIn } from '../../test/fixtures';
import { renderApp } from '../../test/render';

const group = `/groups/${IDS.group}`;
const expensesRoute = `${group}/expenses`;
const detailRoute = `${expensesRoute}/${IDS.expense}`;

async function start() {
  await signedIn();
  serveGroup([]);
  const rendered = await renderApp(group);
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
const radio = (name: string) => screen.getByRole('radio', { name });
const sent = (route = `POST ${expensesRoute}`) =>
  fakeApi.calls.filter((call) => call.route === route).map((call) => call.body);
const saved = () => screen.findByText('Nenhuma despesa ainda. Lance a primeira.');

describe('lista de despesas', () => {
  it('mostra quem pagou, o total e a sua parte', async () => {
    await signedIn();
    serveGroup();

    await renderApp(group);

    expect(await screen.findByText('Mercado')).toBeOnTheScreen();
    expect(screen.getByText('Bia Lima pagou')).toBeOnTheScreen();
    expect(screen.getByText(money('Sua parte R$ 30,00'))).toBeOnTheScreen();
  });
});

describe('nova despesa', () => {
  it('já vem com você pagando, hoje e divisão igual entre quem está no grupo', async () => {
    const { user } = await start();
    fakeApi.on(`POST ${expensesRoute}`, ok(expense, 201));
    await fill(user);

    expect(screen.getByLabelText('Valor (R$)')).toHaveDisplayValue('100,00');
    // O centavo que sobra fica com quem entrou primeiro, como na API.
    expect(person(/Você, R\$\s33,34/)).toBeChecked();
    expect(person(/Bia Lima, R\$\s33,33/)).toBeChecked();
    expect(screen.queryByRole('checkbox', { name: /Duda/ })).not.toBeOnTheScreen();

    await user.press(save());

    expect(await saved()).toBeOnTheScreen();
    expect(screen).toHavePathname(group);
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

  it('envia a categoria, a data, quem pagou e quem participa', async () => {
    const { user } = await start();
    fakeApi.on(`POST ${expensesRoute}`, ok(expense, 201));
    await fill(user);

    await user.press(radio('Alimentação'));
    await user.press(screen.getByRole('button', { name: /^Data:/ }));
    await user.press(screen.getByText('Escolher 10 de janeiro'));
    await user.press(radio('Bia Lima'));
    await user.press(person(/Caio/));
    await user.press(save());

    await saved();
    expect(sent()[0]).toMatchObject({
      category: 'FOOD',
      date: PICKED_DATE,
      payerId: IDS.bia,
      split: { participants: [{ memberId: IDS.ana }, { memberId: IDS.bia }] },
    });
  });

  it('divide por valores exatos e avisa o que falta', async () => {
    const { user } = await start();
    fakeApi.on(`POST ${expensesRoute}`, ok(expense, 201));
    await fill(user);

    await user.press(radio('Valores'));
    await user.press(person(/Caio/));
    await user.type(screen.getByLabelText('Valor de Você'), '7000');
    expect(screen.getByText(money('Faltam R$ 30,00'))).toBeOnTheScreen();
    await user.press(save());
    expect(await screen.findByRole('alert')).toHaveTextContent(/Faltam/);
    expect(sent()).toEqual([]);

    await user.type(screen.getByLabelText('Valor de Bia Lima'), '3000');
    await user.press(save());

    await saved();
    expect(sent()[0]).toMatchObject({
      split: {
        type: 'EXACT',
        participants: [
          { memberId: IDS.ana, amountCents: 7_000 },
          { memberId: IDS.bia, amountCents: 3_000 },
        ],
      },
    });
  });

  it('divide por porcentagem', async () => {
    const { user } = await start();
    fakeApi.on(`POST ${expensesRoute}`, ok(expense, 201));
    await fill(user);

    await user.press(radio('Porcentagem'));
    await user.press(person(/Caio/));
    await user.type(screen.getByLabelText('Porcentagem de Você'), '66,67');
    await user.type(screen.getByLabelText('Porcentagem de Bia Lima'), '33,33');
    await user.press(save());

    await saved();
    expect(sent()[0]).toMatchObject({
      split: {
        type: 'PERCENTAGE',
        participants: [{ basisPoints: 6_667 }, { basisPoints: 3_333 }],
      },
    });
  });

  it('divide por partes', async () => {
    const { user } = await start();
    fakeApi.on(`POST ${expensesRoute}`, ok(expense, 201));
    await fill(user);

    await user.press(radio('Partes'));
    await user.clear(screen.getByLabelText('Partes de Você'));
    await user.type(screen.getByLabelText('Partes de Você'), '2');
    await user.press(save());

    await saved();
    expect(sent()[0]).toMatchObject({
      split: { type: 'SHARES', participants: [{ shares: 2 }, { shares: 1 }, { shares: 1 }] },
    });
  });

  it('não envia sem valor e descrição', async () => {
    const { user } = await start();

    await user.press(save());

    expect(await screen.findByText('Informe o valor')).toBeOnTheScreen();
    expect(screen.getByText('Descreva a despesa')).toBeOnTheScreen();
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

    await saved();
    const [first, second] = sent();
    expect(second).toEqual(first);
  });
});

describe('despesa existente', () => {
  async function open(changes: Partial<Expense> = {}) {
    await signedIn();
    serveGroup();
    fakeApi.on(`GET ${detailRoute}`, ok({ ...expense, canEdit: true, ...changes }));
    const rendered = await renderApp(group);
    await rendered.user.press(await screen.findByRole('button', { name: /Mercado/ }));
    return rendered;
  }

  it('é só leitura para quem não pode editar', async () => {
    await open({ canEdit: false });

    expect(await screen.findByText('Divisão')).toBeOnTheScreen();
    expect(screen.getByText(/Só Bia Lima, que lançou, ou um admin/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Salvar|Excluir/ })).not.toBeOnTheScreen();
  });

  it('salva a edição com a versão que foi carregada', async () => {
    const { user } = await open({ version: 3 });
    fakeApi.on(`PUT ${detailRoute}`, ok(expense));

    await user.clear(await screen.findByLabelText('Descrição'));
    await user.type(screen.getByLabelText('Descrição'), 'Feira');
    await user.press(screen.getByRole('button', { name: 'Salvar alterações' }));

    await screen.findByRole('button', { name: 'Nova despesa' });
    expect(sent(`PUT ${detailRoute}`)[0]).toMatchObject({ description: 'Feira', version: 3 });
  });

  it('em conflito, recarrega a versão atual', async () => {
    const { user } = await open();
    await screen.findByLabelText('Descrição');
    fakeApi.on(`PUT ${detailRoute}`, apiError(409, 'VERSION_CONFLICT', 'A despesa foi alterada'));
    fakeApi.on(
      `GET ${detailRoute}`,
      ok({ ...expense, canEdit: true, description: 'Alterada', version: 2 }),
    );

    await user.press(screen.getByRole('button', { name: 'Salvar alterações' }));
    await user.press(await screen.findByRole('button', { name: 'Recarregar' }));

    expect(await screen.findByDisplayValue('Alterada')).toBeOnTheScreen();
  });

  it('exclui depois de confirmar', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const { user } = await open();
    fakeApi.on(`DELETE ${detailRoute}`, ok());

    await user.press(await screen.findByRole('button', { name: 'Excluir despesa' }));
    expect(sent(`DELETE ${detailRoute}`)).toHaveLength(0);
    await confirmAlert(alert, 'Excluir');

    expect(await screen.findByRole('button', { name: 'Nova despesa' })).toBeOnTheScreen();
    expect(sent(`DELETE ${detailRoute}`)).toHaveLength(1);
  });
});
