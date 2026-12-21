/** Web PIN lock. Same rules as the app: salted slow hash, escalating lockout. No biometrics in the browser build. */
const PIN_KEY = 'aura.pin.v1';
const TRY_KEY = 'aura.tries.v1';
const ITER = 210_000;
const FREE_TRIES = 5;

interface PinRecord { salt: string; hash: string; iter: number }
interface TryRecord { count: number; until: number }

const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

async function derive(pin: string, salt: string, iter: number): Promise<string> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: iter }, base, 256);
  return toHex(new Uint8Array(bits));
}
const safeEqual = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};
const read = <T,>(k: string): T | null => {
  try {
    const r = localStorage.getItem(k);
    return r ? (JSON.parse(r) as T) : null;
  } catch {
    return null;
  }
};

export async function hasPin(): Promise<boolean> {
  return !!read<PinRecord>(PIN_KEY);
}
export async function setPin(pin: string): Promise<void> {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  const rec: PinRecord = { salt, hash: await derive(pin, salt, ITER), iter: ITER };
  localStorage.setItem(PIN_KEY, JSON.stringify(rec));
  localStorage.removeItem(TRY_KEY);
}
export async function lockoutRemainingMs(): Promise<number> {
  const t = read<TryRecord>(TRY_KEY);
  return Math.max(0, (t?.until ?? 0) - Date.now());
}

export type PinResult = { ok: true } | { ok: false; lockedMs: number; triesLeft: number };

export async function verifyPin(pin: string): Promise<PinResult> {
  const tries = read<TryRecord>(TRY_KEY) ?? { count: 0, until: 0 };
  const wait = tries.until - Date.now();
  if (wait > 0) return { ok: false, lockedMs: wait, triesLeft: 0 };
  const rec = read<PinRecord>(PIN_KEY);
  if (!rec) return { ok: false, lockedMs: 0, triesLeft: FREE_TRIES };
  if (safeEqual(await derive(pin, rec.salt, rec.iter), rec.hash)) {
    localStorage.removeItem(TRY_KEY);
    return { ok: true };
  }
  const count = tries.count + 1;
  let until = 0;
  if (count >= FREE_TRIES) until = Date.now() + Math.min(15 * 60_000, 30_000 * 2 ** (count - FREE_TRIES));
  localStorage.setItem(TRY_KEY, JSON.stringify({ count, until }));
  return { ok: false, lockedMs: Math.max(0, until - Date.now()), triesLeft: Math.max(0, FREE_TRIES - count) };
}
export async function clearAuth(): Promise<void> {
  localStorage.removeItem(PIN_KEY);
  localStorage.removeItem(TRY_KEY);
}
export async function biometricAvailable(): Promise<boolean> {
  return false;
}
export async function biometricUnlock(): Promise<boolean> {
  return false;
}
