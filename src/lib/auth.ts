import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';

const PIN_KEY = 'aura.pin.v1';
const TRY_KEY = 'aura.tries.v1';
const OPTS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};
const ROUNDS = 2500;
const FREE_TRIES = 5;

interface PinRecord {
  salt: string;
  hash: string;
  rounds: number;
}
interface TryRecord {
  count: number;
  until: number;
}

const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

async function derive(pin: string, salt: string, rounds: number): Promise<string> {
  let h = `${salt}:${pin}`;
  for (let i = 0; i < rounds; i++) {
    h = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${h}:${salt}`);
  }
  return h;
}

const safeEqual = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

export async function hasPin(): Promise<boolean> {
  try {
    return !!(await SecureStore.getItemAsync(PIN_KEY, OPTS));
  } catch {
    return false;
  }
}

export async function setPin(pin: string): Promise<void> {
  const salt = toHex(Crypto.getRandomBytes(16));
  const hash = await derive(pin, salt, ROUNDS);
  const rec: PinRecord = { salt, hash, rounds: ROUNDS };
  await SecureStore.setItemAsync(PIN_KEY, JSON.stringify(rec), OPTS);
  await SecureStore.deleteItemAsync(TRY_KEY, OPTS).catch(() => undefined);
}

async function readTries(): Promise<TryRecord> {
  try {
    const raw = await SecureStore.getItemAsync(TRY_KEY, OPTS);
    return raw ? (JSON.parse(raw) as TryRecord) : { count: 0, until: 0 };
  } catch {
    return { count: 0, until: 0 };
  }
}

export async function lockoutRemainingMs(): Promise<number> {
  const t = await readTries();
  return Math.max(0, t.until - Date.now());
}

export type PinResult =
  | { ok: true }
  | { ok: false; lockedMs: number; triesLeft: number };

export async function verifyPin(pin: string): Promise<PinResult> {
  const tries = await readTries();
  const wait = tries.until - Date.now();
  if (wait > 0) return { ok: false, lockedMs: wait, triesLeft: 0 };

  const raw = await SecureStore.getItemAsync(PIN_KEY, OPTS);
  if (!raw) return { ok: false, lockedMs: 0, triesLeft: FREE_TRIES };
  const rec = JSON.parse(raw) as PinRecord;
  const hash = await derive(pin, rec.salt, rec.rounds);
  if (safeEqual(hash, rec.hash)) {
    await SecureStore.deleteItemAsync(TRY_KEY, OPTS).catch(() => undefined);
    return { ok: true };
  }
  const count = tries.count + 1;
  let until = 0;
  if (count >= FREE_TRIES) {
    const delay = Math.min(15 * 60_000, 30_000 * 2 ** (count - FREE_TRIES));
    until = Date.now() + delay;
  }
  await SecureStore.setItemAsync(TRY_KEY, JSON.stringify({ count, until } satisfies TryRecord), OPTS);
  return { ok: false, lockedMs: Math.max(0, until - Date.now()), triesLeft: Math.max(0, FREE_TRIES - count) };
}

export async function clearAuth(): Promise<void> {
  await SecureStore.deleteItemAsync(PIN_KEY, OPTS).catch(() => undefined);
  await SecureStore.deleteItemAsync(TRY_KEY, OPTS).catch(() => undefined);
}

export async function biometricAvailable(): Promise<boolean> {
  try {
    const [hw, enrolled] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
    ]);
    return hw && enrolled;
  } catch {
    return false;
  }
}

export async function biometricUnlock(reason = 'Unlock AuraFinance'): Promise<boolean> {
  try {
    const res = await LocalAuthentication.authenticateAsync({
      promptMessage: reason,
      cancelLabel: 'Use PIN',
      disableDeviceFallback: true,
    });
    return res.success;
  } catch {
    return false;
  }
}
