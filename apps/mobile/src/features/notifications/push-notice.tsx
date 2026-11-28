import { Linking } from 'react-native';
import { Button } from '../../ui/button';
import { Card } from '../../ui/card';
import { AppText } from '../../ui/text';
import { usePushRegistration } from './use-push-registration';

/** Explica por que os avisos não vão chegar, quando for o caso. */
export function PushNotice() {
  const { data: status } = usePushRegistration();

  if (status === 'denied') {
    return (
      <Card>
        <AppText variant="heading">Notificações desligadas</AppText>
        <AppText variant="caption">
          Ative nas configurações para saber quando alguém lançar uma despesa.
        </AppText>
        <Button
          title="Abrir configurações"
          variant="secondary"
          onPress={() => void Linking.openSettings()}
        />
      </Card>
    );
  }
  return status === 'unavailable' ? (
    <AppText variant="caption">Esta instalação do app não recebe notificações.</AppText>
  ) : null;
}
