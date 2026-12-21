import type { StateStorage } from 'zustand/middleware';

/**
 * Web vault. Browsers have no Keychain/Keystore, so:
 * - a random AES-256-GCM key is created with extractable:false (the raw key can never be read by JavaScript,
 *   not even by this app) and kept in IndexedDB;
 * - all data is sealed with that key before it touches localStorage.
 * This protects stored data from being read out of the browser's files or a copied storage dump.
 * It does not protect against someone who can open this unlocked app on this device; the PIN lock covers that.
 */
const DB = 'aura-keys';
const STORE = 'keys';
const KEY_ID = 'vault.v1';
const DATA_KEY = 'aura.vault';

export const utf8Encode = (s: string): Uint8Array => new TextEncoder().encode(s);
export const utf8Decode = (b: Uint8Array): string => new TextDecoder().decode(b);

const toB64 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
const idbGet = async (k: string): Promise<CryptoKey | undefined> => {
  const db = await idb();
  return new Promise((res, rej) => {
    const q = db.transaction(STORE).objectStore(STORE).get(k);
    q.onsuccess = () => res(q.result as CryptoKey | undefined);
    q.onerror = () => rej(q.error);
  });
};
const idbPut = async (k: string, v: CryptoKey) => {
  const db = await idb();
  return new Promise<void>((res, rej) => {
    const t = db.transaction(STORE, 'readwrite');
    t.objectStore(STORE).put(v, k);
    t.oncomplete = () => res();
    t.onerror = () => rej(t.error);
  });
};
const idbDel = async (k: string) => {
  const db = await idb();
  return new Promise<void>((res) => {
    const t = db.transaction(STORE, 'readwrite');
    t.objectStore(STORE).delete(k);
    t.oncomplete = () => res();
    t.onerror = () => res();
  });
};

let keyPromise: Promise<CryptoKey> | null = null;
function getKey(): Promise<CryptoKey> {
  if (!keyPromise) {
    keyPromise = (async () => {
      const have = await idbGet(KEY_ID);
      if (have) return have;
      const fresh = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      await idbPut(KEY_ID, fresh);
      try {
        await navigator.storage?.persist?.(); // ask the browser not to evict our data
      } catch {
        // best effort
      }
      return fresh;
    })().catch((e) => {
      keyPromise = null;
      throw e;
    });
  }
  return keyPromise;
}

// Same layout as the native build: base64( iv(12) | ciphertext | tag(16) ).
export async function seal(plain: string): Promise<string> {
  const key = await getKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, utf8Encode(plain) as BufferSource));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv);
  out.set(ct, 12);
  return toB64(out);
}

export async function open(b64: string): Promise<string> {
  const key = await getKey();
  const all = fromB64(b64);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, key, all.slice(12));
  return utf8Decode(new Uint8Array(pt));
}

let chain: Promise<void> = Promise.resolve();

export const vaultStorage: StateStorage = {
  async getItem() {
    try {
      const raw = localStorage.getItem(DATA_KEY);
      return raw ? await open(raw) : null;
    } catch {
      return null; // unreadable or tampered: fail closed
    }
  },
  setItem(_name, value) {
    chain = chain.then(async () => localStorage.setItem(DATA_KEY, await seal(value))).catch(() => undefined);
    return chain;
  },
  removeItem() {
    chain = chain.then(() => localStorage.removeItem(DATA_KEY)).catch(() => undefined);
    return chain;
  },
};

export async function destroyVault(): Promise<void> {
  await vaultStorage.removeItem('aura');
  keyPromise = null;
  await idbDel(KEY_ID);
}
