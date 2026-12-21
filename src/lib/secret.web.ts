import { open, seal } from './vault';

/** Web: no OS keystore exists, so small secrets are sealed with the vault's non-extractable key. */
const k = (n: string) => `aura.secret.${n}`;

export async function secretGet(name: string): Promise<string | null> {
  const raw = localStorage.getItem(k(name));
  if (!raw) return null;
  try {
    return await open(raw);
  } catch {
    return null;
  }
}
export async function secretSet(name: string, value: string): Promise<void> {
  localStorage.setItem(k(name), await seal(value));
}
export async function secretDelete(name: string): Promise<void> {
  localStorage.removeItem(k(name));
}
