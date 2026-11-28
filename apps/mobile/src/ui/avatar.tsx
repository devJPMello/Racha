import { avatarColor, initials } from '@racha/shared';
import { StyleSheet, View } from 'react-native';
import { AppText } from './text';
import { radius, useTheme } from './theme';

const SIZES = { sm: 32, md: 44, lg: 72 } as const;

interface Person {
  id: string;
  name: string;
}

interface AvatarProps extends Person {
  size?: keyof typeof SIZES;
  /** Quadrado arredondado, para grupos. */
  square?: boolean;
  ring?: string;
}

/** Iniciais sobre a cor da pessoa. É só enfeite: o nome sempre aparece em texto ao lado. */
export function Avatar({ id, name, size = 'md', square, ring }: AvatarProps) {
  const side = SIZES[size];

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.avatar,
        {
          width: side,
          height: side,
          backgroundColor: avatarColor(id),
          borderRadius: square ? radius.md : side / 2,
        },
        ring !== undefined && { borderWidth: 2, borderColor: ring },
      ]}
    >
      <AppText weight="bold" style={[styles.initials, { fontSize: side * 0.36 }]}>
        {initials(name)}
      </AppText>
    </View>
  );
}

/** Algumas pessoas sobrepostas e quantas sobraram. */
export function AvatarStack({ people, max = 5 }: { people: Person[]; max?: number }) {
  const theme = useTheme();
  const rest = people.length - max;

  return (
    <View style={styles.stack}>
      {people.slice(0, max).map((person, index) => (
        <View key={person.id} style={index > 0 && styles.overlap}>
          <Avatar {...person} size="sm" ring={theme.onHero} />
        </View>
      ))}
      {rest > 0 && (
        <AppText color="onHero" variant="label" style={styles.rest}>
          +{rest}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center' },
  initials: { color: '#ffffff' },
  stack: { flexDirection: 'row', alignItems: 'center' },
  overlap: { marginLeft: -6 },
  rest: { marginLeft: 6 },
});
