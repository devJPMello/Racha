import { avatarColor, initials } from '@racha/shared';
import { cx } from '../../lib/cx';

/** O quadrado com as iniciais que identifica um grupo. Enfeite: o nome vem escrito ao lado. */
export function GroupBadge({
  id,
  name,
  size = 'md',
}: {
  id: string;
  name: string;
  size?: 'md' | 'sm';
}) {
  return (
    <span
      aria-hidden
      className={cx(
        'inline-flex shrink-0 items-center justify-center font-bold text-white',
        size === 'md' ? 'size-12 rounded-2xl text-lg' : 'size-8 rounded-xl text-xs',
      )}
      style={{ backgroundColor: avatarColor(id) }}
    >
      {initials(name)}
    </span>
  );
}
