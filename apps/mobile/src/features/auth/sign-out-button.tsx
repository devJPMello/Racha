import { errorMessage } from '@racha/shared';
import { useState } from 'react';
import { Alert } from 'react-native';
import { session } from '../../lib/api/session';
import { Button } from '../../ui/button';

export function SignOutButton() {
  const [busy, setBusy] = useState(false);

  const signOut = async () => {
    setBusy(true);
    try {
      await session.signOut();
    } catch (error) {
      setBusy(false);
      Alert.alert('Não foi possível sair', errorMessage(error));
    }
  };

  return <Button title="Sair" variant="secondary" busy={busy} onPress={() => void signOut()} />;
}
