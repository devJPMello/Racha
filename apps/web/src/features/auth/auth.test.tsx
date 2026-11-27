import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { apiError, authSession, refreshFails, refreshSucceeds, url } from '../../test/api';
import { groupListRoute } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import { server } from '../../test/server';

const heading = (name: string) => screen.findByRole('heading', { name });

// A tela inicial, para onde o login leva, carrega os grupos.
beforeEach(() => server.use(groupListRoute()));

describe('login', () => {
  it('leva quem não entrou para a tela de login', async () => {
    server.use(refreshFails());

    const { router } = renderApp('/');

    expect(await heading('Entrar')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/entrar');
  });

  it('entra e volta para o endereço que a pessoa queria', async () => {
    let body: unknown;
    server.use(
      refreshFails(),
      http.post(url('/auth/login'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(authSession());
      }),
    );
    const { router, user } = renderApp('/entrar?voltar=%2F%3Faba%3D1');

    await user.type(await screen.findByLabelText('E-mail'), ' Ana@Example.com ');
    await user.type(screen.getByLabelText('Senha'), 'senha-segura');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await heading('Meus grupos')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?aba=1');
    // O schema compartilhado normaliza o e-mail antes do envio.
    expect(body).toEqual({ email: 'ana@example.com', password: 'senha-segura' });
  });

  it('valida os campos antes de chamar a API', async () => {
    server.use(refreshFails());
    const { user } = renderApp('/entrar');

    await user.click(await screen.findByRole('button', { name: 'Entrar' }));

    expect(await screen.findByText('Informe um e-mail válido')).toBeInTheDocument();
    expect(screen.getByText('Informe a senha')).toBeInTheDocument();
    expect(screen.getByLabelText('E-mail')).toHaveAttribute('aria-invalid', 'true');
  });

  it('mostra a recusa da API', async () => {
    server.use(
      refreshFails(),
      http.post(url('/auth/login'), () =>
        apiError(401, 'INVALID_CREDENTIALS', 'E-mail ou senha incorretos'),
      ),
    );
    const { user } = renderApp('/entrar');

    await user.type(await screen.findByLabelText('E-mail'), 'ana@example.com');
    await user.type(screen.getByLabelText('Senha'), 'errada');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos');
  });

  it('pula o login quando o cookie ainda vale', async () => {
    server.use(refreshSucceeds());

    const { router } = renderApp('/entrar');

    expect(await heading('Meus grupos')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('oferece tentar de novo quando o servidor não responde', async () => {
    server.use(http.post(url('/auth/refresh'), () => HttpResponse.error()));
    const { user } = renderApp('/');
    expect(await heading('Sem conexão com o servidor')).toBeInTheDocument();

    server.use(refreshSucceeds());
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await heading('Meus grupos')).toBeInTheDocument();
  });

  it('sai da conta sem guardar a página para o próximo login', async () => {
    server.use(http.post(url('/auth/logout'), () => new HttpResponse(null, { status: 204 })));
    const { user, router } = renderApp('/perfil', { signedIn: true });

    await user.click(await screen.findByRole('button', { name: 'Sair da conta' }));

    expect(await heading('Entrar')).toBeInTheDocument();
    expect(router.state.location.search).toBe('');
  });
});

describe('cadastro', () => {
  async function fill(password: string) {
    const rendered = renderApp('/criar-conta');
    await rendered.user.type(await screen.findByLabelText('Nome'), 'Ana Souza');
    await rendered.user.type(screen.getByLabelText('E-mail'), 'ana@example.com');
    await rendered.user.type(screen.getByLabelText('Senha'), password);
    await rendered.user.click(screen.getByRole('button', { name: 'Criar conta' }));
    return rendered;
  }

  it('cria a conta e entra', async () => {
    server.use(
      refreshFails(),
      http.post(url('/auth/register'), () => HttpResponse.json(authSession(), { status: 201 })),
    );

    await fill('senha-segura');

    expect(await heading('Meus grupos')).toBeInTheDocument();
  });

  it('exige uma senha com 8 caracteres', async () => {
    server.use(refreshFails());

    await fill('curta');

    expect(
      await screen.findByText('A senha precisa ter pelo menos 8 caracteres'),
    ).toBeInTheDocument();
  });

  it('aponta o e-mail já usado no próprio campo', async () => {
    server.use(
      refreshFails(),
      http.post(url('/auth/register'), () =>
        apiError(409, 'EMAIL_IN_USE', 'Este e-mail já está em uso'),
      ),
    );

    await fill('senha-segura');

    expect(await screen.findByLabelText('E-mail')).toHaveAccessibleDescription(
      'Este e-mail já está em uso',
    );
  });
});
