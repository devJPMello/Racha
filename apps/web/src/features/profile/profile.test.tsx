import type { User } from '@racha/shared';
import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { ANA, apiError, authSession, url } from '../../test/api';
import { session } from '../../lib/api/session';
import { renderApp } from '../../test/render';
import { server } from '../../test/server';

/** Captura o corpo enviado e responde com o usuário informado. */
function saveRoute(response: User) {
  const sent: { body?: unknown } = {};
  server.use(
    http.patch(url('/users/me'), async ({ request }) => {
      sent.body = await request.json();
      return HttpResponse.json(response);
    }),
  );
  return sent;
}

const open = () => renderApp('/perfil', { signedIn: true });
const save = () => screen.getByRole('button', { name: 'Salvar' });

describe('perfil', () => {
  it('cadastra a chave e mostra a versão normalizada pela API', async () => {
    const sent = saveRoute({
      ...ANA,
      pix: { type: 'PHONE', key: '+5563999990000', city: 'Palmas' },
    });
    const { user } = open();

    await user.selectOptions(await screen.findByLabelText('Tipo de chave'), 'PHONE');
    await user.type(screen.getByLabelText('Chave'), '(63) 99999-0000');
    await user.type(screen.getByLabelText('Cidade (opcional)'), 'Palmas');
    await user.click(save());

    expect(await screen.findByText('Perfil salvo.')).toBeInTheDocument();
    expect(screen.getByLabelText('Chave')).toHaveValue('+5563999990000');
    expect(sent.body).toEqual({
      name: 'Ana Souza',
      pix: { type: 'PHONE', key: '(63) 99999-0000', city: 'Palmas' },
    });
  });

  it('não envia uma chave que não combina com o tipo', async () => {
    const { user } = open();

    await user.selectOptions(await screen.findByLabelText('Tipo de chave'), 'CPF');
    await user.type(screen.getByLabelText('Chave'), '123.456.789-00');
    await user.click(save());

    expect(screen.getByLabelText('Chave')).toHaveAccessibleDescription(
      'Chave Pix inválida para o tipo escolhido',
    );
  });

  it('remove a chave', async () => {
    const sent = saveRoute(ANA);
    session.signIn(
      authSession('token-1', {
        ...ANA,
        pix: { type: 'EMAIL', key: 'ana@example.com', city: null },
      }),
    );
    const { user } = renderApp('/perfil');

    await user.selectOptions(await screen.findByLabelText('Tipo de chave'), '');
    await user.click(save());

    await screen.findByText('Perfil salvo.');
    expect(sent.body).toEqual({ name: 'Ana Souza', pix: null });
    expect(screen.queryByLabelText('Chave')).not.toBeInTheDocument();
  });

  it('atualiza o nome no topo da tela', async () => {
    saveRoute({ ...ANA, name: 'Ana Clara' });
    const { user } = open();

    const name = await screen.findByLabelText('Nome');
    await user.clear(name);
    await user.type(name, 'Ana Clara');
    await user.click(save());

    expect(await screen.findByRole('link', { name: 'Ana Clara' })).toBeInTheDocument();
  });

  it('mostra a recusa da API', async () => {
    server.use(http.patch(url('/users/me'), () => apiError(500, 'INTERNAL_ERROR', 'Erro interno')));
    const { user } = open();

    await screen.findByLabelText('Nome');
    await user.click(save());

    expect(await screen.findByRole('alert')).toHaveTextContent('Erro interno');
  });
});
