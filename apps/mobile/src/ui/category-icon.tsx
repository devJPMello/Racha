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
} from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { radius, useTheme } from './theme';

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

/** Ícone da categoria sobre a cor dela. Decorativo: o nome vem em texto. */
export function CategoryIcon({
  category,
  size = 46,
}: {
  category: ExpenseCategory;
  size?: number;
}) {
  const { scheme } = useTheme();
  const Icon = ICONS[CATEGORY_ICONS[category]];
  const { ink, background } = CATEGORY_TINTS[category][scheme];

  return (
    <View
      style={[styles.box, { width: size, height: size, backgroundColor: background }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Icon size={size * 0.48} color={ink} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});
