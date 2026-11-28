import { cx } from '../../lib/cx';

export interface ButtonStyle {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'hero';
  size?: 'md' | 'sm';
}

const VARIANTS = {
  primary: 'bg-primary text-on-primary shadow-sm hover:bg-primary-strong',
  secondary: 'border border-line bg-surface text-ink hover:bg-surface-muted',
  ghost: 'text-primary hover:bg-primary-soft hover:text-primary-strong',
  danger: 'text-negative hover:bg-negative-soft',
  /** Sobre o fundo colorido do cabeçalho. */
  hero: 'bg-white/15 text-on-hero hover:bg-white/25 focus-visible:outline-white',
} as const;

const SIZES = {
  md: 'min-h-11 px-5 text-[15px]',
  sm: 'min-h-9 px-3 text-sm',
} as const;

/** Também usado por links com aparência de botão. */
export function buttonClasses({ variant = 'primary', size = 'md' }: ButtonStyle = {}): string {
  return cx(
    'inline-flex cursor-pointer items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60',
    VARIANTS[variant],
    SIZES[size],
  );
}
