import { useRouter } from 'expo-router';
import { useEffect } from 'react';

// Fica só em memória: vale para a conta que a pessoa criar ou abrir agora.
let pending: string | null = null;

/** Guarda o convite de quem ainda vai entrar na conta. */
export function keepInvite(token: string): void {
  pending = token;
}

/** Usado entre testes. */
export const forgetInvite = () => {
  pending = null;
};

/** Depois de entrar, volta ao convite que a pessoa estava vendo. Não desenha nada. */
export function PendingInvite() {
  const router = useRouter();

  useEffect(() => {
    if (!pending) return;
    const token = pending;
    pending = null;
    router.dismissTo({ pathname: '/invite/[token]', params: { token } });
  }, [router]);

  return null;
}
