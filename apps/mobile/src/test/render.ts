import { userEvent } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

/** Sobe o app com as rotas de verdade, a partir de um endereço. */
export async function renderApp(initialUrl = '/') {
  const rendered = await renderRouter('src/app', { initialUrl });
  return { ...rendered, user: userEvent.setup() };
}
