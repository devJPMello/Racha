import type { ColorName } from '@racha/shared';
import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';
import { radius, spacing, useTheme } from './theme';

interface IconButtonProps {
  icon: LucideIcon;
  /** Obrigatório: um ícone sozinho não diz nada ao leitor de tela. */
  label: string;
  onPress: () => void;
  color?: ColorName;
}

export function IconButton({ icon: Icon, label, onPress, color = 'primary' }: IconButtonProps) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={spacing.sm}
      style={({ pressed }) => [styles.button, pressed && { backgroundColor: theme.surfaceMuted }]}
    >
      <Icon size={22} color={theme[color]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
