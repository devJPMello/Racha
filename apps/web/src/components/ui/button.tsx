import type { ComponentProps } from 'react';
import { cx } from '../../lib/cx';
import { buttonClasses, type ButtonStyle } from './button-classes';
import { Spinner } from './spinner';

interface ButtonProps extends ComponentProps<'button'>, ButtonStyle {
  /** Mostra um indicador e impede um segundo clique. */
  loading?: boolean;
}

export function Button({
  variant,
  size,
  loading = false,
  disabled,
  className,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(buttonClasses({ variant, size }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <Spinner decorative />}
      {children}
    </button>
  );
}
