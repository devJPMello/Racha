import { CHART_SERIES, formatCents } from '@racha/shared';
import { StyleSheet, View } from 'react-native';
import { Card } from '../../ui/card';
import { AppText } from '../../ui/text';
import { radius, spacing, useTheme } from '../../ui/theme';

export interface Row {
  key: string;
  label: string;
  /** Um valor por série, na ordem da legenda. */
  values: number[];
}

interface BarChartProps {
  title: string;
  /** Nomes das séries, quando há mais de uma. */
  series?: [string, string];
  rows: Row[];
}

/**
 * Barras horizontais na mesma escala. Cada barra leva o valor escrito ao lado, então o gráfico se
 * lê sem depender da cor nem de um eixo.
 */
export function BarChart({ title, series, rows }: BarChartProps) {
  const theme = useTheme();
  const colors = CHART_SERIES[theme.scheme];
  const largest = Math.max(1, ...rows.flatMap((row) => row.values));

  return (
    <Card style={styles.card}>
      <AppText variant="heading">{title}</AppText>
      {series && (
        <View style={styles.legend}>
          {series.map((name, index) => (
            <View key={name} style={styles.legendItem}>
              <View style={[styles.swatch, { backgroundColor: colors[index] }]} />
              <AppText variant="caption">{name}</AppText>
            </View>
          ))}
        </View>
      )}
      {rows.map((row) => (
        <View
          key={row.key}
          accessible
          accessibilityLabel={`${row.label}: ${row.values
            .map((value, index) => `${series ? `${series[index]} ` : ''}${formatCents(value)}`)
            .join(', ')}`}
          style={styles.row}
        >
          <AppText variant="label">{row.label}</AppText>
          {row.values.map((value, index) => (
            <View key={index} style={styles.line}>
              <View style={styles.track}>
                <View
                  style={[
                    styles.bar,
                    { width: `${(value / largest) * 100}%`, backgroundColor: colors[index] },
                  ]}
                />
              </View>
              <AppText variant="caption" style={styles.value}>
                {formatCents(value)}
              </AppText>
            </View>
          ))}
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  legend: { flexDirection: 'row', gap: spacing.lg },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  row: { gap: 3 },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  track: { flex: 1, height: 12 },
  bar: {
    height: '100%',
    minWidth: 3,
    borderTopRightRadius: radius.sm / 2,
    borderBottomRightRadius: radius.sm / 2,
  },
  value: { width: 92, textAlign: 'right' },
});
