import { QueryClient } from '@tanstack/react-query';
import { RequestError } from '../lib/api/errors';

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
