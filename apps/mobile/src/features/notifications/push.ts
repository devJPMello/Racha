import { NOTIFICATION_CHANNEL_ID, type RegisterDeviceInput } from '@racha/shared';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { api } from '../../lib/api/client';
import { easProjectId } from '../../lib/config';

export type PushStatus =
  | 'registered'
  /** A pessoa não permitiu. Só ela muda isso, nas configurações do aparelho. */
  | 'denied'
  /** Esta instalação não consegue receber: sem projeto da Expo ou sem Firebase, ou no Expo Go. */
  | 'unavailable';

// A pergunta é feita uma vez por abertura do app: o próprio diálogo do sistema tira o app de
// foco, e perguntar a cada volta viraria um ciclo.
let asked = false;

/** Usado entre testes. */
export const forgetPermissionRequest = () => {
  asked = false;
};

async function isAllowed(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted || asked || !current.canAskAgain) {
    return current.granted;
  }
  asked = true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/** O endereço deste aparelho no serviço de push, depois de ter a permissão. */
async function deviceToken(): Promise<{ token: string } | 'denied' | 'unavailable'> {
  if (Platform.OS === 'android') {
    // No Android 13+, o pedido de permissão só aparece depois de existir um canal.
    await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNEL_ID, {
      name: 'Atividade dos grupos',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  if (!(await isAllowed())) {
    return 'denied';
  }
  const projectId = easProjectId();
  if (!projectId) {
    return 'unavailable';
  }
  return { token: (await Notifications.getExpoPushTokenAsync({ projectId })).data };
}

/**
 * Pede a permissão e diz à API para onde enviar os avisos desta sessão. Lança se a API não puder
 * ser avisada, para tentar de novo depois.
 */
export async function registerForPush(): Promise<PushStatus> {
  let device: Awaited<ReturnType<typeof deviceToken>>;
  try {
    device = await deviceToken();
  } catch (error) {
    // Falta o Firebase, ou o ambiente não tem push (o Expo Go recusa até criar o canal).
    console.warn('Notificações indisponíveis nesta instalação:', error);
    return 'unavailable';
  }
  if (typeof device === 'string') {
    return device;
  }

  const body: RegisterDeviceInput = {
    token: device.token,
    platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
  };
  await api('/notifications/device', { method: 'PUT', body });
  return 'registered';
}
