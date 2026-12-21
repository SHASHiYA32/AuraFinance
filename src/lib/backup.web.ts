import * as Crypto from 'expo-crypto';
import { utf8Decode, utf8Encode } from './vault';
import type { Snapshot } from '../store/data';

/** Same scheme and byte layout as the app (so a backup made on one opens on the other), using WebCrypto. */
const ROUNDS = 10_000;
const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const fromHex = (h: string) => Uint8Array.from(h.match(/.{2}/g) ?? [], (x) => parseInt(x, 16));
const toB64 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export const newSalt = () => toHex(crypto.getRandomValues(new Uint8Array(16)));

export async function deriveBackupKey(passphrase: string, salt: string): Promise<string> {
  let h = `${salt}:${passphrase}`;
  for (let i = 0; i < ROUNDS; i++) h = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${h}:${salt}`);
  return h;
}

const importKey = (hex: string) => crypto.subtle.importKey('raw', fromHex(hex) as BufferSource, 'AES-GCM', false, ['encrypt', 'decrypt']);

export async function sealSnapshot(keyHex: string, snap: Snapshot): Promise<string> {
  const key = await importKey(keyHex);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, utf8Encode(JSON.stringify({ v: 1, snapshot: snap })) as BufferSource));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv);
  out.set(ct, 12);
  return toB64(out);
}

export async function openSnapshot(keyHex: string, blob: string): Promise<Snapshot | null> {
  try {
    const key = await importKey(keyHex);
    const all = fromB64(blob);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, key, all.slice(12));
    const s = (JSON.parse(utf8Decode(new Uint8Array(pt))) as { snapshot: Snapshot }).snapshot;
    if (!s || !Array.isArray(s.transactions) || !Array.isArray(s.categories) || !Array.isArray(s.methods)) return null;
    return s;
  } catch {
    return null;
  }
}
