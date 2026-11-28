import { type NotificationData, notificationDataSchema } from '@racha/shared';
import { useQueryClient } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { queryKeys } from '../../lib/query-keys';
import { usePushRegistration } from './use-push-registration';

// Com o app aberto, o aviso aparece do mesmo jeito, sem som.
Notifications.setNotificationHandler({
  handleNotification: () =>
    Promise.resolve({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
});

function destination(data: NotificationData): Href {
  return data.type === 'EXPENSE_CREATED'
    ? {
        pathname: '/groups/[groupId]/expenses/[expenseId]',
        params: { groupId: data.groupId, expenseId: data.expenseId },
      }
    : { pathname: '/groups/[groupId]', params: { groupId: data.groupId } };
}

/** O sistema pode trocar o token do aparelho a qualquer momento. */
function onTokenRotation(listener: () => void) {
  try {
    return Notifications.addPushTokenListener(listener);
  } catch {
    // No Expo Go do Android não há push, e até a inscrição lança.
    return undefined;
  }
}

/** Liga as notificações ao app enquanto há alguém dentro. Não desenha nada. */
export function NotificationBridge() {
  const router = useRouter();
  const queryClient = useQueryClient();
  usePushRegistration();

  useEffect(() => {
    // O que chegou muda o que está na tela.
    const received = Notifications.addNotificationReceivedListener(() => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.groups });
    });
    const rotated = onTokenRotation(() => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.pushRegistration });
    });
    return () => {
      received.remove();
      rotated?.remove();
    };
  }, [queryClient]);

  // Vale também para o toque que abriu o app, antes de a sessão ser recuperada.
  const response = Notifications.useLastNotificationResponse();

  useEffect(() => {
    if (response?.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    // Cada toque leva à tela uma vez só.
    Notifications.clearLastNotificationResponse();

    const data = notificationDataSchema.safeParse(response.notification.request.content.data);
    if (data.success) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.groups });
      router.push(destination(data.data));
    }
  }, [response, router, queryClient]);

  return null;
}

/** Quem entrar depois não deve ver, nem abrir, os avisos de quem saiu. */
export function discardNotifications(): void {
  Notifications.clearLastNotificationResponse();
  void Notifications.dismissAllNotificationsAsync();
}
