import { CATEGORY_LABELS, type ExpenseCategory, expenseCategorySchema } from '@racha/shared';
import { Pressable, StyleSheet, View } from 'react-native';
import { CategoryIcon } from '../../ui/category-icon';
import { AppText } from '../../ui/text';
import { radius, spacing, useTheme } from '../../ui/theme';

interface CategoryPickerProps {
  value: ExpenseCategory;
  onChange: (category: ExpenseCategory) => void;
  disabled?: boolean;
}

export function CategoryPicker({ value, onChange, disabled }: CategoryPickerProps) {
  const theme = useTheme();

  return (
    <View style={styles.group}>
      <AppText variant="label">Categoria</AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel="Categoria" style={styles.grid}>
        {expenseCategorySchema.options.map((category) => {
          const checked = category === value;
          return (
            <Pressable
              key={category}
              accessibilityRole="radio"
              accessibilityLabel={CATEGORY_LABELS[category]}
              accessibilityState={{ checked, disabled }}
              disabled={disabled}
              onPress={() => onChange(category)}
              style={[
                styles.item,
                {
                  borderColor: checked ? theme.primary : theme.border,
                  backgroundColor: checked ? theme.primarySoft : theme.surface,
                },
              ]}
            >
              <CategoryIcon category={category} size={36} />
              <AppText
                variant="caption"
                weight="semibold"
                color={checked ? 'primaryStrong' : 'muted'}
                numberOfLines={2}
                style={styles.name}
              >
                {CATEGORY_LABELS[category]}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.sm,
  },
  item: {
    width: '31.5%',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  name: { textAlign: 'center', fontSize: 12 },
});
