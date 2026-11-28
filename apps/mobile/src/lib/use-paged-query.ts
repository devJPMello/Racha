import type { Page } from '@racha/shared';
import { type QueryKey, useInfiniteQuery } from '@tanstack/react-query';
import { api } from './api/client';

/** Lista paginada por cursor: `items` acumula as páginas já carregadas. */
export function usePagedQuery<T>(queryKey: QueryKey, path: string) {
  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam, signal }) =>
      api<Page<T>>(path, { query: { cursor: pageParam }, signal }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });

  return {
    ...query,
    items: query.data?.pages.flatMap((page) => page.items),
    /** Para o fim da lista: busca a próxima página, se houver e se já não estiver buscando. */
    loadMore: () => {
      if (query.hasNextPage && !query.isFetching) void query.fetchNextPage();
    },
  };
}
