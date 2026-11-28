import { useSyncExternalStore } from 'react';
import { SignOutButton } from '../features/auth/sign-out-button';
import { session } from '../lib/api/session';
import { FormScreen } from '../ui/screen';
import { AppText } from '../ui/text';

export default function HomeScreen() {
  const state = useSyncExternalStore(session.subscribe, session.getState);

  return (
    <FormScreen>
      {state.status === 'authenticated' && (
        <AppText variant="heading">Olá, {state.user.name}</AppText>
      )}
      <SignOutButton />
    </FormScreen>
  );
}
