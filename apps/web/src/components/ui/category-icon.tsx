import { CATEGORY_ICONS, CATEGORY_TINTS, type ExpenseCategory } from '@racha/shared';
import {
  BedDouble,
  Car,
  HeartPulse,
  House,
  Lightbulb,
  type LucideIcon,
  PartyPopper,
  Receipt,
  ShoppingBag,
  ShoppingBasket,
  Utensils,
} from 'lucide-react';
import { cx } from '../../lib/cx';

const ICONS: Record<(typeof CATEGORY_ICONS)[ExpenseCategory], LucideIcon> = {
  Utensils,
  ShoppingBasket,
  House,
  Lightbulb,
  Car,
  BedDouble,
  PartyPopper,
  HeartPulse,
  ShoppingBag,
  Receipt,
};

const SIZES = {
  sm: { box: 'size-9 rounded-xl', icon: 18 },
  md: { box: 'size-12 rounded-2xl', icon: 22 },
} as const;

/** Ícone da categoria sobre a cor dela. Decorativo: o nome vem em texto. */
export function CategoryIcon({
  category,
  size = 'md',
  className,
}: {
  category: ExpenseCategory;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const Icon = ICONS[CATEGORY_ICONS[category]];
  const { light, dark } = CATEGORY_TINTS[category];

  return (
    <span
      aria-hidden="true"
      className={cx('inline-flex shrink-0 items-center justify-center', SIZES[size].box, className)}
      style={{
        color: `light-dark(${light.ink}, ${dark.ink})`,
        backgroundColor: `light-dark(${light.background}, ${dark.background})`,
      }}
    >
      <Icon size={SIZES[size].icon} />
    </span>
  );
}
