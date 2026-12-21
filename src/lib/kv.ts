import { Directory, File, Paths } from 'expo-file-system';
import { open, seal } from './vault';

/** Small encrypted key/value store (same AES key as the vault). Used for auth session and cloud state. */
const PREFIX = 'aura.kv.';
const file = (k: string) => new File(Paths.document, `${PREFIX}${k.replace(/[^a-zA-Z0-9._-]/g, '_')}`);

let chain: Promise<void> = Promise.resolve();

export async function kvGet(key: string): Promise<string | null> {
  try {
    const f = file(key);
    if (!f.exists) return null;
    const raw = (await f.text()).trim();
    return raw ? await open(raw) : null;
  } catch {
    return null;
  }
}

export function kvSet(key: string, value: string): Promise<void> {
  chain = chain
    .then(async () => {
      const sealed = await seal(value);
      const f = file(key);
      if (f.exists) f.delete();
      f.create();
      f.write(sealed);
    })
    .catch(() => undefined);
  return chain;
}

export function kvRemove(key: string): Promise<void> {
  chain = chain
    .then(() => {
      const f = file(key);
      if (f.exists) f.delete();
    })
    .catch(() => undefined);
  return chain;
}

export async function kvClearAll(): Promise<void> {
  await chain;
  try {
    for (const item of new Directory(Paths.document).list()) {
      if (item instanceof File && item.name.startsWith(PREFIX)) item.delete();
    }
  } catch {
    // best effort
  }
}
