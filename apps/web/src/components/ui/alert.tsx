import { CircleAlert, CircleCheck, Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { errorMessage } from '../../lib/api/errors';
import { cx } from '../../lib/cx';
import { Button } from './button';

const TONES = {
  error: { classes: 'bg-negative-soft text-negative', icon: CircleAlert },
  info: { classes: 'bg-surface-muted text-ink', icon: Info },
  success: { classes: 'bg-primary-soft text-primary-strong', icon: CircleCheck },
} as const;

interface AlertProps {
  tone?: keyof typeof TONES;
  children: ReactNode;
}

export function Alert({ tone = 'error', children }: AlertProps) {
  const { classes, icon: Icon } = TONES[tone];

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cx('flex gap-3 rounded-xl p-3 text-sm font-medium', classes)}
    >
      <Icon size={20} className="shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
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
