import { Pressable, Text } from 'react-native';

/** O dia que o seletor simulado devolve ao ser tocado. */
export const PICKED_DATE = '2026-01-10';

interface Props {
  onValueChange: (event: unknown, date: Date) => void;
}

/** Faz o papel do seletor de data do sistema, que é um componente nativo. */
export default function FakeDatePicker({ onValueChange }: Props) {
  return (
    <Pressable accessibilityRole="button" onPress={() => onValueChange({}, new Date(2026, 0, 10))}>
      <Text>Escolher 10 de janeiro</Text>
    </Pressable>
  );
}
