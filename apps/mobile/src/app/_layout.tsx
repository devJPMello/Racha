import { networkError } from '@racha/shared';
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useSession } from '../features/auth/use-session';
import { NotificationBridge } from '../features/notifications/notification-bridge';
import { session } from '../lib/api/session';
import { createQueryClient, refetchOnForeground } from '../lib/query-client';
import { LoadError, Loading } from '../ui/feedback';
import { useTheme } from '../ui/theme';

function Navigator() {
  const theme = useTheme();
  const { status } = useSession();

  if (status === 'loading') return <Loading />;
  if (status === 'offline') {
    return <LoadError error={networkError()} onRetry={() => void session.restore()} />;
  }

  const signedIn = status === 'authenticated';

  return (
    <>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.surface },
          headerTintColor: theme.text,
          headerTitleStyle: { color: theme.text },
          contentStyle: { backgroundColor: theme.background },
        }}
      >
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="index" options={{ title: 'Grupos' }} />
          <Stack.Screen name="groups/[groupId]/index" options={{ title: 'Grupo' }} />
          <Stack.Screen name="groups/[groupId]/new-expense" options={{ title: 'Nova despesa' }} />
          <Stack.Screen
            name="groups/[groupId]/expenses/[expenseId]"
            options={{ title: 'Despesa' }}
          />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        </Stack.Protected>
      </Stack>
      {signedIn && <NotificationBridge />}
    </>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(createQueryClient);
  useEffect(() => refetchOnForeground(), []);

  return (
    <QueryClientProvider client={queryClient}>
      <Navigator />
      <StatusBar style="auto" />
    </QueryClientProvider>
  );
}
