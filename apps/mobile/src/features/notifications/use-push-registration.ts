import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '../../lib/query-keys';
import { registerForPush } from './push';

/**
 * Registra o aparelho depois de entrar. Enquanto não der certo, tenta de novo quando o app volta
 * ao primeiro plano, o que cobre quem acabou de permitir nas configurações.
 */
export const usePushRegistration = () =>
  useQuery({
    queryKey: queryKeys.pushRegistration,
    queryFn: registerForPush,
    staleTime: (query) => (query.state.data === 'registered' ? Infinity : 0),
    // Quem só quer mostrar o resultado não dispara outra tentativa ao aparecer na tela.
    refetchOnMount: false,
    retryOnMount: false,
  });
