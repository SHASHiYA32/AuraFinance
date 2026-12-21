import * as Crypto from 'expo-crypto';
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';
import { utf8Decode, utf8Encode } from './vault';
import type { Snapshot } from '../store/data';

/**
 * End-to-end encryption for cloud backups.
 * The key is derived on the phone from the user's backup passphrase (salted, 10,000 SHA-256 rounds) and never leaves it.
 * The server stores only AES-256-GCM ciphertext, so even we cannot read a backup, and a lost passphrase cannot be recovered.
 */
const ROUNDS = 10_000;
const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

export const newSalt = () => toHex(Crypto.getRandomBytes(16));

export async function deriveBackupKey(passphrase: string, salt: string): Promise<string> {
  let h = `${salt}:${passphrase}`;
  for (let i = 0; i < ROUNDS; i++) h = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${h}:${salt}`);
  return h; // 64 hex chars = 256-bit key
}

export async function sealSnapshot(keyHex: string, snap: Snapshot): Promise<string> {
  const key = (await AESEncryptionKey.import(keyHex, 'hex')) as AESEncryptionKey;
  const sealed = await aesEncryptAsync(utf8Encode(JSON.stringify({ v: 1, snapshot: snap })), key);
  return sealed.combined('base64');
}

/** Returns null when the key is wrong or the data was tampered with (GCM authentication fails). */
export async function openSnapshot(keyHex: string, blob: string): Promise<Snapshot | null> {
  try {
    const key = (await AESEncryptionKey.import(keyHex, 'hex')) as AESEncryptionKey;
    const bytes = await aesDecryptAsync(AESSealedData.fromCombined(blob), key);
    const parsed = JSON.parse(utf8Decode(bytes)) as { v: number; snapshot: Snapshot };
    const s = parsed.snapshot;
    if (!s || !Array.isArray(s.transactions) || !Array.isArray(s.categories) || !Array.isArray(s.methods)) return null;
    return s;
  } catch {
    return null;
  }
}
