import { useCallback, useSyncExternalStore } from 'react';

const supported = () => typeof window.matchMedia === 'function';

/** Se a janela atende à consulta CSS, acompanhando mudanças de tamanho. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (notify: () => void) => {
      if (!supported()) return () => {};
      const media = window.matchMedia(query);
      media.addEventListener('change', notify);
      return () => media.removeEventListener('change', notify);
    },
    [query],
  );

  return useSyncExternalStore(subscribe, () => supported() && window.matchMedia(query).matches);
}

/**
 * Se há espaço para a barra lateral (o `lg` do Tailwind). A navegação muda de lugar conforme a
 * largura; escolher em código, e não só em CSS, deixa um único menu na página.
 */
export const useHasSidebar = () => useMediaQuery('(min-width: 64rem)');
