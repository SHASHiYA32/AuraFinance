import * as SecureStore from 'expo-secure-store';

/** Small secrets in the OS keystore (native). The web version lives in secret.web.ts. */
const OPTS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export const secretGet = (name: string): Promise<string | null> => SecureStore.getItemAsync(name, OPTS);
export const secretSet = (name: string, value: string): Promise<void> => SecureStore.setItemAsync(name, value, OPTS);
export const secretDelete = (name: string): Promise<void> => SecureStore.deleteItemAsync(name, OPTS);
