import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import { networkError } from '@racha/shared';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useSession } from '../features/auth/use-session';
import { PendingInvite } from '../features/members/pending-invite';
import { NotificationBridge } from '../features/notifications/notification-bridge';
import { session } from '../lib/api/session';
import { createQueryClient, refetchOnForeground } from '../lib/query-client';
import { LoadError, Loading } from '../ui/feedback';
import { useScreenOptions } from '../ui/navigation';

function Navigator() {
  const options = useScreenOptions();
  const { status } = useSession();

  if (status === 'loading') return <Loading />;
  if (status === 'offline') {
    return <LoadError error={networkError()} onRetry={() => void session.restore()} />;
  }

  const signedIn = status === 'authenticated';

  return (
    <>
      <Stack screenOptions={options}>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="index" options={{ title: 'Grupos', headerShown: false }} />
          <Stack.Screen name="profile" options={{ title: 'Meu perfil' }} />
          <Stack.Screen name="new-group" options={{ title: 'Novo grupo' }} />
          <Stack.Screen name="join" options={{ title: 'Entrar com convite' }} />
          <Stack.Screen name="groups/[groupId]/(tabs)" options={{ title: 'Grupo' }} />
          <Stack.Screen name="groups/[groupId]/edit" options={{ title: 'Editar grupo' }} />
          <Stack.Screen name="groups/[groupId]/new-expense" options={{ title: 'Nova despesa' }} />
          <Stack.Screen
            name="groups/[groupId]/expenses/[expenseId]"
            options={{ title: 'Despesa' }}
          />
          <Stack.Screen name="groups/[groupId]/pay" options={{ title: 'Quitar' }} />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" options={{ headerShown: false }} />
          <Stack.Screen name="sign-up" options={{ headerShown: false }} />
        </Stack.Protected>
        {/* Visto com ou sem login. Por último, para nunca ser a tela inicial. */}
        <Stack.Screen name="invite/[token]" options={{ title: 'Convite' }} />
      </Stack>
      {signedIn && (
        <>
          <NotificationBridge />
          <PendingInvite />
        </>
      )}
    </>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(createQueryClient);
  const [fontsReady, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  useEffect(() => refetchOnForeground(), []);

  // Sem a fonte o app ainda funciona, com a do sistema.
  if (!fontsReady && !fontError) return <Loading />;

  return (
    <QueryClientProvider client={queryClient}>
      <Navigator />
      <StatusBar style="auto" />
    </QueryClientProvider>
  );
}
