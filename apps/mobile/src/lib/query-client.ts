import { RequestError } from '@racha/shared';
import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState } from 'react-native';

const MAX_RETRIES = 2;

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 10_000,
        // Repetir não adianta quando o pedido é que está errado (4xx).
        retry: (failures, error) =>
          failures < MAX_RETRIES &&
          !(error instanceof RequestError && error.status >= 400 && error.status < 500),
      },
    },
  });
}

/** Voltar para o app atualiza o que está na tela, como focar a janela faz no navegador. */
export function refetchOnForeground(): () => void {
  const subscription = AppState.addEventListener('change', (status) => {
    focusManager.setFocused(status === 'active');
  });
  return () => subscription.remove();
}
