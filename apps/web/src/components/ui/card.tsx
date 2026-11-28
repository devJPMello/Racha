import type { LucideIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { cx } from '../../lib/cx';
import { Button } from './button';

export const cardClasses = 'rounded-2xl border border-line bg-surface shadow-card';

/** Cartão que leva a algum lugar. */
export const linkCardClasses = cx(
  cardClasses,
  'transition hover:-translate-y-0.5 hover:border-primary',
);

export function Card({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cx(cardClasses, 'p-4', className)} {...props} />;
}

export function EmptyState({ icon: Icon, children }: { icon?: LucideIcon; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line px-6 py-10 text-center text-muted">
      {Icon && (
        <span className="inline-flex size-14 items-center justify-center rounded-full bg-primary-soft text-primary-strong">
          <Icon size={26} aria-hidden />
        </span>
      )}
      <p className="max-w-xs">{children}</p>
    </div>
  );
}

export function SectionTitle({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2 id={id} className="text-lg font-bold">
      {children}
    </h2>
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
