import { screen } from 'expo-router/testing-library';
import { apiError, fakeApi, ok } from '../../test/fake-api';
import { signedIn, user as ana } from '../../test/fixtures';
import { renderApp } from '../../test/render';

async function open() {
  await signedIn();
  const rendered = await renderApp('/profile');
  await screen.findByLabelText('Nome');
  return rendered;
}

const save = () => screen.getByRole('button', { name: 'Salvar' });
const sent = () => fakeApi.calls.filter((call) => call.route === 'PATCH /users/me');

describe('perfil', () => {
  it('cadastra a chave Pix e mostra como ela foi registrada', async () => {
    const { user } = await open();
    fakeApi.on(
      'PATCH /users/me',
      ok({ ...ana, pix: { type: 'PHONE', key: '+5563999990000', city: 'Palmas' } }),
    );

    await user.press(screen.getByRole('radio', { name: 'Celular' }));
    await user.type(screen.getByLabelText('Chave'), '(63) 99999-0000');
    await user.type(screen.getByLabelText('Cidade (opcional)'), 'Palmas');
    await user.press(save());

    expect(await screen.findByText('Perfil salvo.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Chave')).toHaveDisplayValue('+5563999990000');
    expect(sent()[0]!.body).toEqual({
      name: 'Ana Souza',
      pix: { type: 'PHONE', key: '(63) 99999-0000', city: 'Palmas' },
    });
  });

  it('não envia uma chave inválida', async () => {
    const { user } = await open();

    await user.press(screen.getByRole('radio', { name: 'E-mail' }));
    await user.type(screen.getByLabelText('Chave'), 'nada');
    await user.press(save());

    expect(await screen.findByText('Chave Pix inválida para o tipo escolhido')).toBeOnTheScreen();
    expect(sent()).toEqual([]);
  });

  it('remove a chave', async () => {
    const { user } = await open();
    fakeApi.on('PATCH /users/me', ok(ana));

    await user.press(screen.getByRole('radio', { name: 'Sem chave' }));
    await user.press(save());

    await screen.findByText('Perfil salvo.');
    expect(sent()[0]!.body).toMatchObject({ pix: null });
  });

  it('mostra a recusa da API', async () => {
    const { user } = await open();
    fakeApi.on('PATCH /users/me', apiError(400, 'VALIDATION_ERROR', 'Dados inválidos'));

    await user.press(save());

    expect(await screen.findByRole('alert')).toHaveTextContent('Dados inválidos');
  });
});
