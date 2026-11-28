import { avatarColor, initials } from '@racha/shared';
import { cx } from '../../lib/cx';

const SIZES = {
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-16 text-xl',
} as const;

interface Person {
  id: string;
  name: string;
}

interface AvatarProps extends Person {
  size?: keyof typeof SIZES;
  className?: string;
}

/** Iniciais sobre a cor da pessoa. É só enfeite: o nome sempre aparece em texto ao lado. */
export function Avatar({ id, name, size = 'md', className }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white select-none',
        SIZES[size],
        className,
      )}
      style={{ backgroundColor: avatarColor(id) }}
    >
      {initials(name)}
    </span>
  );
}

/** Algumas pessoas sobrepostas e quantas sobraram. */
export function AvatarStack({ people, max = 5 }: { people: Person[]; max?: number }) {
  const rest = people.length - max;

  return (
    <span aria-hidden="true" className="flex items-center -space-x-1">
      {people.slice(0, max).map((person) => (
        <Avatar key={person.id} {...person} size="sm" className="ring-2 ring-white/80" />
      ))}
      {rest > 0 && (
        <span className="inline-flex size-8 items-center justify-center rounded-full bg-white text-xs font-bold text-hero-from ring-2 ring-white/70">
          +{rest}
        </span>
      )}
    </span>
  );
}
