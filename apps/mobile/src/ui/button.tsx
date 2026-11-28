import type { ColorName } from '@racha/shared';
import type { LucideIcon } from 'lucide-react-native';
import {
  ActivityIndicator,
  Pressable,
  type StyleProp,
  StyleSheet,
  type ViewStyle,
} from 'react-native';
import { AppText } from './text';
import { radius, spacing, type Theme, TOUCH_TARGET, useTheme } from './theme';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'hero';

const looks = (theme: Theme): Record<Variant, { surface: ViewStyle; ink: ColorName }> => ({
  primary: { surface: { backgroundColor: theme.primary }, ink: 'onPrimary' },
  secondary: {
    surface: { backgroundColor: theme.surface, borderColor: theme.border, borderWidth: 1 },
    ink: 'text',
  },
  ghost: { surface: {}, ink: 'primary' },
  danger: { surface: { backgroundColor: theme.negativeSoft }, ink: 'negative' },
  /** Sobre o fundo colorido do cabeçalho. */
  hero: { surface: { backgroundColor: 'rgba(255,255,255,0.16)' }, ink: 'onHero' },
});

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: Variant;
  size?: 'md' | 'sm';
  icon?: LucideIcon;
  /** O que o leitor de tela fala, quando o título sozinho não basta. */
  label?: string;
  /** Mostra que está trabalhando e ignora novos toques. */
  busy?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon: Icon,
  label = title,
  busy,
  disabled,
  style,
}: ButtonProps) {
  const theme = useTheme();
  const { surface, ink } = looks(theme)[variant];
  const blocked = Boolean(busy || disabled);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: blocked, busy: Boolean(busy) }}
      disabled={blocked}
      onPress={onPress}
      // Botões pequenos continuam fáceis de acertar.
      hitSlop={size === 'sm' ? spacing.sm : 0}
      style={({ pressed }) => [
        styles.button,
        size === 'sm' && styles.small,
        surface,
        (pressed || blocked) && styles.faded,
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={theme[ink]} />
      ) : (
        <>
          {Icon && <Icon size={size === 'sm' ? 16 : 19} color={theme[ink]} />}
          <AppText color={ink} weight="semibold" style={size === 'sm' && styles.smallText}>
            {title}
          </AppText>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: TOUCH_TARGET,
    borderRadius: radius.full,
    paddingHorizontal: spacing.xl,
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  small: { minHeight: 36, paddingHorizontal: spacing.md },
  smallText: { fontSize: 14 },
  faded: { opacity: 0.6 },
});
