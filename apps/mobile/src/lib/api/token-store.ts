import * as SecureStore from 'expo-secure-store';

/** Onde o refresh token fica guardado entre uma abertura do app e outra. */
export interface TokenStore {
  read(): Promise<string | null>;
  write(token: string): Promise<void>;
  clear(): Promise<void>;
}

const KEY = 'racha.refresh-token';

// No iOS, o item não é copiado para o backup nem para outro aparelho.
const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

/** Cofre do sistema: Keystore no Android, Keychain no iOS. */
export const secureTokenStore: TokenStore = {
  async read() {
    try {
      return await SecureStore.getItemAsync(KEY, OPTIONS);
    } catch {
      // Um item que não pode mais ser decifrado vale o mesmo que nenhum: a pessoa entra de novo.
      return null;
    }
  },
  write: (token) => SecureStore.setItemAsync(KEY, token, OPTIONS),
  clear: () => SecureStore.deleteItemAsync(KEY, OPTIONS),
};
