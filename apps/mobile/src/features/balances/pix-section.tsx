import {
  type Group,
  PIX_KEY_LABELS,
  type PixCharge,
  RequestError,
  type Transfer,
} from '@racha/shared';
import { Info } from 'lucide-react-native';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { useDebouncedValue } from '../../lib/use-debounced-value';
import { Button } from '../../ui/button';
import { Card } from '../../ui/card';
import { CopyButton } from '../../ui/copy-button';
import { Notice } from '../../ui/feedback';
import { AppText } from '../../ui/text';
import { radius, spacing, useTheme } from '../../ui/theme';
import { usePixCharge } from './api';

interface PixSectionProps {
  group: Group;
  transfer: Transfer;
  /** `null` enquanto o valor digitado não for válido. */
  amountCents: number | null;
}

function Charge({ charge }: { charge: PixCharge }) {
  const theme = useTheme();
  const { payload, receiver } = charge;

  return (
    <Card style={styles.charge}>
      {/* Fundo branco também no tema escuro: leitores de QR esperam alto contraste. */}
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`QR Code Pix para ${receiver.name}`}
        style={styles.code}
      >
        <QRCode value={payload} size={200} />
      </View>
      <AppText weight="bold" style={styles.centered}>
        {receiver.name}
      </AppText>
      <AppText variant="caption" style={styles.centered}>
        {PIX_KEY_LABELS[receiver.pixKeyType]}: {receiver.pixKey}
      </AppText>
      <AppText
        variant="caption"
        selectable
        accessibilityLabel="Pix copia e cola"
        numberOfLines={3}
        style={[styles.payload, { backgroundColor: theme.surfaceMuted }]}
      >
        {payload}
      </AppText>
      <CopyButton text={payload} title="Copiar código Pix" variant="primary" />
      <AppText variant="caption" style={styles.centered}>
        Pague pelo app do seu banco e confira o nome antes de confirmar. O Racha não recebe aviso do
        banco: depois do pagamento, registre abaixo.
      </AppText>
    </Card>
  );
}

/** QR Code e copia e cola de uma transferência. O app só gera o código. */
export function PixSection({ group, transfer, amountCents }: PixSectionProps) {
  const theme = useTheme();
  const receiver = group.members.find((member) => member.id === transfer.toMemberId);
  const hasKey = receiver?.hasPixKey ?? false;
  const settledAmount = useDebouncedValue(amountCents);
  // Enquanto a pessoa digita, o código na tela ainda é do valor anterior: melhor escondê-lo.
  const typing = settledAmount !== amountCents;
  const charge = usePixCharge(
    group.id,
    {
      fromMemberId: transfer.fromMemberId,
      toMemberId: transfer.toMemberId,
      amountCents: settledAmount ?? 0,
    },
    hasKey && settledAmount !== null,
  );

  if (!hasKey) {
    return (
      <Card style={styles.missing}>
        <Info size={20} color={theme.primary} />
        <AppText variant="caption" style={styles.fill}>
          {receiver?.id === group.myMemberId
            ? 'Cadastre sua chave Pix no perfil para receber por QR Code. '
            : `${receiver?.name} não cadastrou uma chave Pix. `}
          Você ainda pode registrar o pagamento.
        </AppText>
      </Card>
    );
  }

  if (amountCents === null) return null;
  if (typing || charge.isPending) {
    return <ActivityIndicator color={theme.primary} accessibilityLabel="Carregando" />;
  }
  if (charge.isError) {
    const refused = charge.error instanceof RequestError && charge.error.status === 422;
    return (
      <>
        <Notice message={charge.error.message} />
        {!refused && (
          <Button
            title="Tentar de novo"
            variant="secondary"
            onPress={() => void charge.refetch()}
          />
        )}
      </>
    );
  }
  return <Charge charge={charge.data} />;
}

const styles = StyleSheet.create({
  charge: { alignItems: 'stretch', gap: spacing.sm },
  code: {
    alignSelf: 'center',
    backgroundColor: '#ffffff',
    padding: spacing.md,
    borderRadius: radius.md,
  },
  centered: { textAlign: 'center' },
  payload: { borderRadius: radius.sm, padding: spacing.sm },
  missing: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  fill: { flex: 1 },
});
