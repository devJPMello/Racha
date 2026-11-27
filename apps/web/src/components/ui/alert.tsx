import type { ReactNode } from 'react';
import { errorMessage } from '../../lib/api/errors';
import { cx } from '../../lib/cx';
import { Button } from './button';

const TONES = {
  error:
    'border-red-300 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-200',
  info: 'border-slate-300 bg-slate-100 dark:border-slate-700 dark:bg-slate-900',
  success:
    'border-brand-300 bg-brand-50 text-brand-950 dark:border-brand-800 dark:bg-brand-950 dark:text-brand-100',
} as const;

interface AlertProps {
  tone?: keyof typeof TONES;
  children: ReactNode;
}

export function Alert({ tone = 'error', children }: AlertProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cx('rounded-lg border p-3 text-sm', TONES[tone])}
    >
      {children}
    </div>
  );
}

/** Falha ao carregar uma tela ou seção, com opção de tentar de novo. */
export function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <Alert>
      <p>{errorMessage(error)}</p>
      <Button variant="secondary" size="sm" className="mt-2" onClick={onRetry}>
        Tentar de novo
      </Button>
    </Alert>
  );
}
