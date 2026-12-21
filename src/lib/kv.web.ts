import { open, seal } from './vault';

const PREFIX = 'aura.kv.';
let chain: Promise<void> = Promise.resolve();

export async function kvGet(key: string): Promise<string | null> {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? await open(raw) : null;
  } catch {
    return null;
  }
}
export function kvSet(key: string, value: string): Promise<void> {
  chain = chain.then(async () => localStorage.setItem(PREFIX + key, await seal(value))).catch(() => undefined);
  return chain;
}
export function kvRemove(key: string): Promise<void> {
  chain = chain.then(() => localStorage.removeItem(PREFIX + key)).catch(() => undefined);
  return chain;
}
export async function kvClearAll(): Promise<void> {
  await chain;
  Object.keys(localStorage)
    .filter((k) => k.startsWith(PREFIX))
    .forEach((k) => localStorage.removeItem(k));
}
