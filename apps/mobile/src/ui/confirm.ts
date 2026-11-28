import { errorMessage } from '@racha/shared';
import { Alert } from 'react-native';

interface Confirmation {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => Promise<unknown>;
}

/** Pergunta antes de apagar ou remover, com o diálogo do sistema, e mostra a recusa se houver. */
export function confirmAction({ title, message, confirmLabel, onConfirm }: Confirmation): void {
  Alert.alert(title, message, [
    { text: 'Cancelar', style: 'cancel' },
    {
      text: confirmLabel,
      style: 'destructive',
      onPress: () => {
        onConfirm().catch((error: unknown) =>
          Alert.alert('Não foi possível concluir', errorMessage(error)),
        );
      },
    },
  ]);
}
