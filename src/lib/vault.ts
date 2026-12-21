import * as SecureStore from 'expo-secure-store';
import { File, Paths } from 'expo-file-system';
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';
import type { StateStorage } from 'zustand/middleware';

/**
 * Encrypted on-device vault.
 * - A random 256-bit AES key is generated once and kept in the OS keystore (Keychain / Keystore),
 *   readable only while the device is unlocked and never migrated to another device.
 * - All app data is sealed with AES-256-GCM (authenticated: tampering is detected) and written to the
 *   app's private document directory. No finance data is ever stored in plain text.
 */
const KEY_NAME = 'aura.vault.key.v1';
const SECURE_OPTS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

let keyPromise: Promise<AESEncryptionKey> | null = null;

async function getKey(): Promise<AESEncryptionKey> {
  if (!keyPromise) {
    keyPromise = (async () => {
      const stored = await SecureStore.getItemAsync(KEY_NAME, SECURE_OPTS);
      if (stored) return (await AESEncryptionKey.import(stored, 'base64')) as AESEncryptionKey;
      const fresh = (await AESEncryptionKey.generate(256)) as AESEncryptionKey;
      await SecureStore.setItemAsync(KEY_NAME, await fresh.encoded('base64'), SECURE_OPTS);
      return fresh;
    })().catch((e) => {
      keyPromise = null;
      throw e;
    });
  }
  return keyPromise;
}

export function utf8Encode(str: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
      const d = str.charCodeAt(i + 1);
      if (d >= 0xdc00 && d <= 0xdfff) {
        c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00);
        i++;
      }
    }
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return Uint8Array.from(out);
}

export function utf8Decode(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i++];
    let cp: number;
    if (b < 0x80) cp = b;
    else if (b < 0xe0) cp = ((b & 31) << 6) | (bytes[i++] & 63);
    else if (b < 0xf0) cp = ((b & 15) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63);
    else
      cp =
        ((b & 7) << 18) | ((bytes[i++] & 63) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63);
    if (cp > 0xffff) {
      cp -= 0x10000;
      s += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 1023));
    } else s += String.fromCharCode(cp);
  }
  return s;
}

const vaultFile = () => new File(Paths.document, 'aura.vault');
const tmpFile = () => new File(Paths.document, 'aura.vault.tmp');

export async function seal(plain: string): Promise<string> {
  const key = await getKey();
  const sealed = await aesEncryptAsync(utf8Encode(plain), key);
  return sealed.combined('base64');
}

export async function open(b64: string): Promise<string> {
  const key = await getKey();
  const sealed = AESSealedData.fromCombined(b64);
  const bytes = await aesDecryptAsync(sealed, key);
  return utf8Decode(bytes);
}

// Serialise writes so two quick state changes can never interleave on disk.
let chain: Promise<void> = Promise.resolve();

export const vaultStorage: StateStorage = {
  async getItem() {
    try {
      const f = vaultFile();
      if (!f.exists) return null;
      const raw = (await f.text()).trim();
      if (!raw) return null;
      return await open(raw);
    } catch {
      // Unreadable or tampered vault: fail closed and start empty rather than crash.
      return null;
    }
  },
  setItem(_name, value) {
    chain = chain
      .then(async () => {
        const sealed = await seal(value);
        const tmp = tmpFile();
        if (tmp.exists) tmp.delete();
        tmp.create();
        tmp.write(sealed);
        const dest = vaultFile();
        if (dest.exists) dest.delete();
        tmp.move(dest);
      })
      .catch(() => undefined);
    return chain;
  },
  async removeItem() {
    chain = chain
      .then(() => {
        const f = vaultFile();
        if (f.exists) f.delete();
      })
      .catch(() => undefined);
    return chain;
  },
};

/** Remove the vault file and rotate the encryption key. Used by "erase everything". */
export async function destroyVault(): Promise<void> {
  await vaultStorage.removeItem('aura');
  keyPromise = null;
  try {
    await SecureStore.deleteItemAsync(KEY_NAME, SECURE_OPTS);
  } catch {
    // key already gone
  }
}
