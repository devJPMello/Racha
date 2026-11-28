import Constants from 'expo-constants';
import { Platform } from 'react-native';

/** No emulador Android, `10.0.2.2` é o computador que o está rodando. */
const LOCAL_API = Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000';

function resolveApiUrl(): string {
  // O Expo substitui a expressão pelo valor no momento de empacotar.
  const configured = process.env.EXPO_PUBLIC_API_URL;
  if (!configured && !__DEV__) {
    throw new Error('Defina EXPO_PUBLIC_API_URL para gerar uma versão de distribuição.');
  }
  return (configured || LOCAL_API).replace(/\/+$/, '');
}

export const API_URL = resolveApiUrl();

/** Projeto da Expo que envia as notificações, criado com `eas init`. */
export function easProjectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return Constants.easConfig?.projectId ?? extra?.eas?.projectId;
}
