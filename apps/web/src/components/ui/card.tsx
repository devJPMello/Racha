import type { ComponentProps, ReactNode } from 'react';
import { cx } from '../../lib/cx';
import { Button } from './button';

export const cardClasses =
  'rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900';

export function Card({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cx(cardClasses, 'p-4', className)} {...props} />;
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-600 dark:border-slate-700 dark:text-slate-400">
      {children}
    </p>
  );
}

interface LoadMoreProps {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => Promise<unknown>;
}

export function LoadMore({ hasNextPage, isFetchingNextPage, fetchNextPage }: LoadMoreProps) {
  if (!hasNextPage) return null;
  return (
    <div className="flex justify-center">
      <Button variant="secondary" loading={isFetchingNextPage} onClick={() => void fetchNextPage()}>
        Carregar mais
      </Button>
    </div>
  );
}
