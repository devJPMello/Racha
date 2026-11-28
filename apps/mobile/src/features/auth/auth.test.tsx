import { act, screen } from 'expo-router/testing-library';
import { Alert } from 'react-native';
import { apiError, fakeApi, ok } from '../../test/fake-api';
import { authSession, page, signedIn, storedToken } from '../../test/fixtures';
import { renderApp } from '../../test/render';

async function fillCredentials() {
  const rendered = await renderApp();
  await rendered.user.type(await screen.findByLabelText('E-mail'), 'Ana@Example.com ');
  await rendered.user.type(screen.getByLabelText('Senha'), 'senha-de-teste');
  return rendered;
}

const signInButton = () => screen.getByRole('button', { name: 'Entrar' });

describe('entrar', () => {
  it('abre na tela de entrada quando não há sessão', async () => {
    await renderApp();

    expect(await screen.findByLabelText('E-mail')).toBeOnTheScreen();
    expect(fakeApi.calls).toEqual([]);
  });

  it('entra, guarda o refresh token no cofre e mostra o app', async () => {
    fakeApi.on('POST /auth/login', ok(authSession()));
    fakeApi.on('GET /groups', ok(page([])));
    const { user } = await fillCredentials();

    await user.press(signInButton());

    expect(await screen.findByText('Meus grupos')).toBeOnTheScreen();
    expect(fakeApi.calls[0]!.body).toEqual({
      email: 'ana@example.com',
      password: 'senha-de-teste',
    });
    expect(await storedToken()).toBe('refresh-1');
  });

  it('mostra a recusa sem apagar o que foi digitado', async () => {
    fakeApi.on('POST /auth/login', apiError(401, 'INVALID_CREDENTIALS', 'E-mail ou senha errados'));
    const { user } = await fillCredentials();

    await user.press(signInButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha errados');
    expect(screen.getByLabelText('Senha')).toHaveDisplayValue('senha-de-teste');
  });

  it('não envia um formulário incompleto', async () => {
    const { user } = await renderApp();

    await user.press(await screen.findByRole('button', { name: 'Entrar' }));

    expect(await screen.findByText('Informe um e-mail válido')).toBeOnTheScreen();
    expect(screen.getByText('Informe a senha')).toBeOnTheScreen();
  });
});

describe('sessão guardada', () => {
  it('entra direto e troca o refresh token por um novo', async () => {
    await signedIn();

    await renderApp();

    expect(await screen.findByText('Meus grupos')).toBeOnTheScreen();
    expect(fakeApi.calls[0]!.body).toEqual({ refreshToken: 'refresh-0' });
    expect(await storedToken()).toBe('refresh-1');
  });

  it('esquece um token que a API recusa', async () => {
    await signedIn();
    fakeApi.on('POST /auth/refresh', apiError(401, 'REFRESH_TOKEN_REUSED', 'Entre novamente'));

    await renderApp();

    expect(await screen.findByLabelText('E-mail')).toBeOnTheScreen();
    expect(await storedToken()).toBeNull();
  });

  it('mantém o token quando o servidor está fora do ar, e tenta de novo', async () => {
    await signedIn();
    fakeApi.on('POST /auth/refresh', { status: 503, body: 'indisponível' });
    const { user } = await renderApp();
    expect(await screen.findByRole('alert')).toBeOnTheScreen();
    expect(await storedToken()).toBe('refresh-0');

    fakeApi.on('POST /auth/refresh', ok(authSession()));
    await user.press(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByText('Meus grupos')).toBeOnTheScreen();
  });
});

describe('criar conta', () => {
  async function fill() {
    const rendered = await renderApp();
    await rendered.user.press(await screen.findByRole('button', { name: 'Criar uma conta' }));
    await rendered.user.type(await screen.findByLabelText('Nome'), 'Ana Souza');
    await rendered.user.type(screen.getByLabelText('E-mail'), 'ana@example.com');
    await rendered.user.type(screen.getByLabelText('Senha'), 'senha-de-teste');
    return rendered;
  }

  it('cria a conta pelo app e já entra', async () => {
    fakeApi.on('POST /auth/register', ok(authSession(), 201));
    fakeApi.on('GET /groups', ok(page([])));
    fakeApi.on('PUT /notifications/device', ok());
    const { user } = await fill();

    await user.press(screen.getByRole('button', { name: 'Criar conta' }));

    expect(await screen.findByText('Meus grupos')).toBeOnTheScreen();
    expect(fakeApi.calls[0]).toMatchObject({
      route: 'POST /auth/register',
      body: { name: 'Ana Souza', email: 'ana@example.com', password: 'senha-de-teste' },
    });
    expect(await storedToken()).toBe('refresh-1');
  });

  it('mostra no campo que o e-mail já está em uso', async () => {
    fakeApi.on('POST /auth/register', apiError(409, 'EMAIL_IN_USE', 'Este e-mail já está em uso'));
    const { user } = await fill();

    await user.press(screen.getByRole('button', { name: 'Criar conta' }));

    expect(await screen.findByText('Este e-mail já está em uso')).toBeOnTheScreen();
    expect(screen.getByLabelText('Nome')).toHaveDisplayValue('Ana Souza');
  });

  it('valida antes de enviar', async () => {
    const { user } = await renderApp('/sign-up');

    await user.press(await screen.findByRole('button', { name: 'Criar conta' }));

    expect(
      await screen.findByText('A senha precisa ter pelo menos 8 caracteres'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Informe um e-mail válido')).toBeOnTheScreen();
  });
});

describe('sair', () => {
  async function open() {
    await signedIn();
    const rendered = await renderApp('/profile');
    await screen.findByLabelText('Nome');
    return rendered;
  }

  it('revoga a sessão no servidor e limpa o cofre', async () => {
    const { user } = await open();
    fakeApi.on('POST /auth/logout', ok());

    await user.press(screen.getByRole('button', { name: 'Sair da conta' }));

    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeOnTheScreen();
    expect(fakeApi.calls.at(-1)).toMatchObject({
      route: 'POST /auth/logout',
      body: { refreshToken: 'refresh-1' },
    });
    expect(await storedToken()).toBeNull();
  });

  it('continua dentro se o servidor não puder ser avisado', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const { user } = await open();
    fakeApi.on('POST /auth/logout', () => Promise.reject(new TypeError('sem rede')));

    await user.press(screen.getByRole('button', { name: 'Sair da conta' }));
    await act(() => Promise.resolve());

    expect(alert).toHaveBeenCalledWith(
      'Não foi possível sair',
      expect.stringContaining('Sem conexão'),
    );
    expect(screen.getByLabelText('Nome')).toBeOnTheScreen();
    expect(await storedToken()).toBe('refresh-1');
  });
});
