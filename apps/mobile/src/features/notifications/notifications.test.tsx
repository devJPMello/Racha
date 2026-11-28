import { focusManager } from '@tanstack/react-query';
import { act, screen, waitFor } from 'expo-router/testing-library';
import * as config from '../../lib/config';
import { apiError, fakeApi, ok } from '../../test/fake-api';
import { fakeNotifications, module as notifications } from '../../test/fake-notifications';
import { expense, IDS, page, serveGroup, signedIn } from '../../test/fixtures';
import { renderApp } from '../../test/render';

const DEVICE = 'PUT /notifications/device';
const registrations = () =>
  fakeApi.calls.filter((call) => call.route === DEVICE).map((call) => call.body);

async function open(path = '/') {
  const rendered = await renderApp(path);
  await screen.findByText(/Meus grupos|Mercado|Divisão|Salvar/);
  return rendered;
}

beforeEach(async () => {
  jest.spyOn(config, 'easProjectId').mockReturnValue('projeto-de-teste');
  await signedIn();
  fakeApi.on(DEVICE, ok());
});

describe('registro do aparelho', () => {
  it('diz à API para onde enviar os avisos', async () => {
    await open();

    await waitFor(() =>
      expect(registrations()).toEqual([{ token: 'ExponentPushToken[teste]', platform: 'ANDROID' }]),
    );
    expect(notifications.setNotificationChannelAsync).toHaveBeenCalledWith(
      'activity',
      expect.objectContaining({ name: 'Atividade dos grupos' }),
    );
    expect(notifications.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(screen.queryByText(/notificações/i)).not.toBeOnTheScreen();
  });

  it('pede permissão quando ainda não tem', async () => {
    fakeNotifications.configure({ permission: { granted: false, canAskAgain: true } });

    await open();

    await waitFor(() => expect(registrations()).toHaveLength(1));
    expect(notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  });

  it('explica como ligar quando a pessoa não permite', async () => {
    fakeNotifications.configure({
      permission: { granted: false, canAskAgain: true },
      answer: false,
    });

    await open();

    expect(await screen.findByText('Notificações desligadas')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Abrir configurações' })).toBeOnTheScreen();
    expect(registrations()).toEqual([]);
  });

  it('registra quando a pessoa permite nas configurações e volta ao app', async () => {
    fakeNotifications.configure({
      permission: { granted: false, canAskAgain: false },
    });
    await open();
    await screen.findByText('Notificações desligadas');

    fakeNotifications.configure({ permission: { granted: true, canAskAgain: true } });
    await act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });

    await waitFor(() =>
      expect(screen.queryByText('Notificações desligadas')).not.toBeOnTheScreen(),
    );
    expect(registrations()).toHaveLength(1);
    expect(notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('segue funcionando em uma instalação que não recebe notificações', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    fakeNotifications.configure({ token: new Error('Firebase não configurado') });

    await open();

    expect(await screen.findByText(/não recebe notificações/)).toBeOnTheScreen();
    expect(registrations()).toEqual([]);
  });

  it('abre no Expo Go, onde o push não existe', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    fakeNotifications.configure({ expoGo: true });

    await open();

    expect(await screen.findByText(/não recebe notificações/)).toBeOnTheScreen();
  });

  it('não pede token sem um projeto da Expo', async () => {
    jest.spyOn(config, 'easProjectId').mockReturnValue(undefined);

    await open();

    expect(await screen.findByText(/não recebe notificações/)).toBeOnTheScreen();
    expect(notifications.getExpoPushTokenAsync).not.toHaveBeenCalled();
  });

  it('registra de novo quando o sistema troca o token', async () => {
    await open();
    await waitFor(() => expect(registrations()).toHaveLength(1));

    await act(() => fakeNotifications.rotateToken('ExponentPushToken[novo]'));

    await waitFor(() =>
      expect(registrations().at(-1)).toMatchObject({ token: 'ExponentPushToken[novo]' }),
    );
  });

  it('não impede o uso do app se a API recusar o registro', async () => {
    fakeApi.on(DEVICE, apiError(400, 'VALIDATION_ERROR', 'Token inválido'));

    await open();

    await waitFor(() => expect(registrations()).toHaveLength(1));
    expect(screen.getByText(/Meus grupos/)).toBeOnTheScreen();
  });
});

describe('toque na notificação', () => {
  const expensePath = `/groups/${IDS.group}/expenses/${IDS.expense}`;

  beforeEach(() => {
    serveGroup();
    fakeApi.on(`GET /groups/${IDS.group}/expenses/${IDS.expense}`, ok(expense));
  });

  it('abre a despesa avisada', async () => {
    await open();

    await act(() =>
      fakeNotifications.tap({
        type: 'EXPENSE_CREATED',
        groupId: IDS.group,
        expenseId: IDS.expense,
      }),
    );

    expect(await screen.findByText('Divisão')).toBeOnTheScreen();
    expect(screen).toHavePathname(expensePath);
  });

  it('abre os saldos do grupo de um pagamento registrado', async () => {
    fakeApi.on(`GET /groups/${IDS.group}/settlements`, ok(page([])));
    await open();

    await act(() => fakeNotifications.tap({ type: 'SETTLEMENT_CREATED', groupId: IDS.group }));

    expect(await screen.findByText('Pagamentos registrados')).toBeOnTheScreen();
    expect(screen).toHavePathname(`/groups/${IDS.group}/balances`);
  });

  it('funciona quando o toque abriu o app', async () => {
    fakeNotifications.tap({
      type: 'EXPENSE_CREATED',
      groupId: IDS.group,
      expenseId: IDS.expense,
    });

    await renderApp();

    expect(await screen.findByText('Divisão')).toBeOnTheScreen();
    expect(notifications.clearLastNotificationResponse).toHaveBeenCalled();
  });

  it('ignora dados que não reconhece', async () => {
    await open();

    await act(() =>
      fakeNotifications.tap({ type: 'EXPENSE_CREATED', groupId: '../users/me', expenseId: 'x' }),
    );

    expect(screen).toHavePathname('/');
  });
});

describe('aviso recebido com o app aberto', () => {
  it('atualiza o que está na tela', async () => {
    serveGroup([]);
    await renderApp(`/groups/${IDS.group}`);
    await screen.findByText('Nenhuma despesa ainda. Lance a primeira.');

    serveGroup([expense]);
    await act(() => fakeNotifications.receive());

    expect(await screen.findByText('Mercado')).toBeOnTheScreen();
  });
});

describe('sair', () => {
  it('apaga os avisos de quem saiu', async () => {
    fakeApi.on('POST /auth/logout', ok());
    const { user } = await renderApp('/profile');
    await screen.findByLabelText('Nome');
    notifications.dismissAllNotificationsAsync.mockClear();

    await user.press(screen.getByRole('button', { name: 'Sair da conta' }));

    await screen.findByRole('button', { name: 'Entrar' });
    expect(notifications.dismissAllNotificationsAsync).toHaveBeenCalled();
  });
});
