import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../ui/button';
import { AppText } from '../../ui/text';
import { spacing } from '../../ui/theme';

/** Um endereço que não leva a lugar nenhum, como o de um link quebrado. */
export function NotFound() {
  const router = useRouter();
  return (
    <View style={styles.center}>
      <AppText accessibilityRole="alert">Página não encontrada.</AppText>
      <Button title="Ver meus grupos" onPress={() => router.replace('/')} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
});
