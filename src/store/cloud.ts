import { AppState } from 'react-native';
import { secretDelete, secretGet, secretSet } from '../lib/secret';
import { create } from 'zustand';
import { cloudConfigured, supabase } from '../lib/supabase';
import { kvClearAll, kvGet, kvSet } from '../lib/kv';
import { deriveBackupKey, newSalt, openSnapshot, sealSnapshot } from '../lib/backup';
import { applySnapshot, getSnapshot } from './data';
import { useAuth } from './auth';
import type { Billing } from '../lib/plans';

const KEY_NAME = 'aura.backup.key.v1';
const CACHE = 'cloud.v1';

interface Cached {
  proUntil: string | null;
  lastBackupAt: number | null;
  autoBackup: boolean;
  salt: string | null;
}

export interface SubInfo {
  status: string;
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: string | null;
  interval: 'month' | 'year' | null;
  amount: number | null;
  currency: string;
  card: { brand: string; last4: string } | null;
}
export interface InvoiceInfo {
  id: string;
  date: string;
  amount: number;
  currency: string;
  status: string | null;
}
export type CheckoutSession = { clientSecret: string; publishableKey: string; sessionId: string };

export interface CloudUser {
  id: string;
  email: string;
}

interface CloudState {
  ready: boolean;
  configured: boolean;
  user: CloudUser | null;
  isPro: boolean;
  proUntil: string | null;
  hasKey: boolean;
  salt: string | null;
  remoteUpdatedAt: string | null; // null = no backup in the cloud
  lastBackupAt: number | null;
  autoBackup: boolean;
  busy: null | 'auth' | 'refresh' | 'backup' | 'restore' | 'checkout' | 'sub';
  sub: SubInfo | null;
  invoices: InvoiceInfo[];
  subLoaded: boolean;
  dbError: string | null;

  init: () => Promise<void>;
  refresh: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string) => Promise<{ error: string | null; needsConfirm: boolean }>;
  signOut: () => Promise<void>;
  setupBackup: (passphrase: string) => Promise<string | null>;
  backupNow: () => Promise<string | null>;
  restore: (passphrase: string) => Promise<string | null>;
  deleteBackup: () => Promise<string | null>;
  deleteAccount: () => Promise<string | null>;
  setAutoBackup: (v: boolean) => void;
  queueBackup: () => void;
  createCheckout: (plan: Billing) => Promise<{ error: string } | CheckoutSession>;
  confirmCheckout: (sessionId: string) => Promise<string | null>;
  loadSub: () => Promise<void>;
  restorePurchase: () => Promise<string | null>;
  subAction: (action: 'cancel' | 'resume' | 'change', plan?: Billing) => Promise<string | null>;
  resetLocal: () => Promise<void>;
}

const proActive = (until: string | null) => !!until && new Date(until).getTime() > Date.now();

const friendly = (e: unknown, fallback = 'Something went wrong. Please try again.') => {
  const m = String((e as { message?: string })?.message ?? e ?? '');
  if (/invalid login/i.test(m)) return 'Incorrect email or password.';
  if (/already registered|already been registered/i.test(m)) return 'An account with this email already exists. Try signing in.';
  if (/password.*(at least|short)/i.test(m)) return 'Choose a longer password (8+ characters).';
  if (/email.*(invalid|valid)/i.test(m)) return 'Enter a valid email address.';
  if (/not confirmed/i.test(m)) return 'Confirm your email first. Check your inbox.';
  if (/network|fetch|failed to/i.test(m)) return 'No connection. Check your internet and try again.';
  if (/row-level security|violates/i.test(m)) return 'Cloud backup needs an active Pro plan.';
  return m && m.length < 140 ? m : fallback;
};

/** Calls an edge function and returns the server's real error message (supabase-js hides it behind a generic one). */
export async function callFn<T>(name: string, body: Record<string, unknown>): Promise<{ data: T | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Cloud is not set up.' };
  try {
    const { data, error } = await supabase.functions.invoke(name, { body });
    if (error) {
      let detail = '';
      const res = (error as { context?: Response }).context;
      if (res && typeof res.status === 'number') {
        if (res.status === 404) detail = `Billing is not deployed yet (${name} function not found).`;
        else {
          try {
            detail = String(((await res.json()) as { error?: string }).error ?? '');
          } catch {
            detail = '';
          }
        }
      }
      return { data: null, error: detail || friendly(error, 'Billing is not available right now.') };
    }
    if (data && typeof data === 'object' && 'error' in data && (data as { error?: string }).error) return { data: null, error: String((data as { error: string }).error) };
    return { data: data as T, error: null };
  } catch (e) {
    return { data: null, error: friendly(e) };
  }
}

let timer: ReturnType<typeof setTimeout> | null = null;
let lastRefresh = 0;

export const useCloud = create<CloudState>((set, get) => {
  const persist = () => {
    const s = get();
    const c: Cached = { proUntil: s.proUntil, lastBackupAt: s.lastBackupAt, autoBackup: s.autoBackup, salt: s.salt };
    void kvSet(CACHE, JSON.stringify(c));
  };

  const push = async (keyHex: string, salt: string): Promise<string | null> => {
    const user = get().user;
    if (!supabase || !user) return 'Sign in first.';
    const blob = await sealSnapshot(keyHex, getSnapshot());
    const now = new Date().toISOString();
    const { error } = await supabase.from('vaults').upsert({ user_id: user.id, blob, salt, schema_version: 1, updated_at: now, last_active_at: now }, { onConflict: 'user_id' });
    if (error) return friendly(error);
    set({ remoteUpdatedAt: now, lastBackupAt: Date.now(), salt });
    persist();
    return null;
  };

  return {
    ready: false,
    configured: cloudConfigured,
    user: null,
    isPro: false,
    proUntil: null,
    hasKey: false,
    salt: null,
    remoteUpdatedAt: null,
    lastBackupAt: null,
    autoBackup: true,
    busy: null,
    sub: null,
    invoices: [],
    subLoaded: false,
    dbError: null,

    init: async () => {
      if (get().ready) return;
      try {
        const raw = await kvGet(CACHE);
        const c = raw ? (JSON.parse(raw) as Cached) : null;
        const key = await secretGet(KEY_NAME).catch(() => null);
        set({ proUntil: c?.proUntil ?? null, isPro: proActive(c?.proUntil ?? null), lastBackupAt: c?.lastBackupAt ?? null, autoBackup: c?.autoBackup ?? true, salt: c?.salt ?? null, hasKey: !!key });
        const sb = supabase;
        if (sb) {
          const { data } = await sb.auth.getSession();
          const u = data.session?.user;
          set({ user: u ? { id: u.id, email: u.email ?? '' } : null });
          sb.auth.onAuthStateChange((_e, session) => {
            const nu = session?.user;
            set({ user: nu ? { id: nu.id, email: nu.email ?? '' } : null });
          });
          AppState.addEventListener('change', (s) => {
            if (s === 'active') {
              void sb.auth.startAutoRefresh();
              if (Date.now() - lastRefresh > 60_000) void get().refresh();
            } else void sb.auth.stopAutoRefresh();
          });
          void sb.auth.startAutoRefresh();
        }
      } finally {
        set({ ready: true });
      }
      if (get().user) void get().refresh();
    },

    /** Pulls Pro status and backup info, and tells the server this account is active (resets the 2-month clock). */
    refresh: async () => {
      const user = get().user;
      if (!supabase || !user) return;
      lastRefresh = Date.now();
      set({ busy: get().busy ?? 'refresh' });
      try {
        const [ent, vault] = await Promise.all([
          supabase.from('entitlements').select('plan, pro_until').maybeSingle(),
          supabase.from('vaults').select('updated_at, salt').maybeSingle(),
        ]);
        const dbProblem = (e: { code?: string; message?: string } | null) =>
          e && (e.code === '42P01' || e.code === 'PGRST205' || /does not exist|schema cache/i.test(e.message ?? ''))
            ? 'The cloud database is not set up yet. Run supabase/schema.sql in the Supabase SQL Editor.'
            : e
              ? `Cloud database error: ${e.message ?? 'unknown'}`
              : null;
        set({ dbError: dbProblem(ent.error) ?? dbProblem(vault.error) });
        if (!ent.error) {
          const until = ent.data?.plan === 'pro' ? (ent.data.pro_until as string | null) : null;
          set({ proUntil: until, isPro: proActive(until) });
        }
        if (!vault.error) set({ remoteUpdatedAt: (vault.data?.updated_at as string | undefined) ?? null, salt: (vault.data?.salt as string | undefined) ?? get().salt });
        void supabase.rpc('touch_activity');
        persist();
      } catch {
        // offline: keep cached state
      } finally {
        set({ busy: get().busy === 'refresh' ? null : get().busy });
      }
    },

    signIn: async (email, password) => {
      if (!supabase) return 'Cloud is not set up in this build.';
      set({ busy: 'auth' });
      try {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) return friendly(error);
        const { data } = await supabase.auth.getUser();
        set({ user: data.user ? { id: data.user.id, email: data.user.email ?? '' } : null });
        set({ busy: null });
        await get().refresh();
        return null;
      } catch (e) {
        return friendly(e);
      } finally {
        set({ busy: null });
      }
    },

    signUp: async (email, password) => {
      if (!supabase) return { error: 'Cloud is not set up in this build.', needsConfirm: false };
      set({ busy: 'auth' });
      try {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
        if (error) return { error: friendly(error), needsConfirm: false };
        if (!data.session) return { error: null, needsConfirm: true };
        set({ user: data.user ? { id: data.user.id, email: data.user.email ?? '' } : null, busy: null });
        await get().refresh();
        return { error: null, needsConfirm: false };
      } catch (e) {
        return { error: friendly(e), needsConfirm: false };
      } finally {
        set({ busy: null });
      }
    },

    signOut: async () => {
      try {
        await supabase?.auth.signOut({ scope: 'local' });
      } catch {
        // ignore
      }
      await secretDelete(KEY_NAME).catch(() => undefined);
      set({ user: null, isPro: false, proUntil: null, hasKey: false, remoteUpdatedAt: null, salt: null, lastBackupAt: null, sub: null, invoices: [], subLoaded: false, dbError: null });
      persist();
    },

    setupBackup: async (passphrase) => {
      if (!get().isPro) return 'Cloud backup needs an active Pro plan.';
      set({ busy: 'backup' });
      try {
        const salt = newSalt();
        const keyHex = await deriveBackupKey(passphrase, salt);
        const err = await push(keyHex, salt);
        if (err) return err;
        await secretSet(KEY_NAME, keyHex);
        set({ hasKey: true });
        return null;
      } catch (e) {
        return friendly(e);
      } finally {
        set({ busy: null });
      }
    },

    backupNow: async () => {
      const { salt, isPro } = get();
      if (!isPro) return 'Cloud backup needs an active Pro plan.';
      set({ busy: 'backup' });
      try {
        const keyHex = await secretGet(KEY_NAME);
        if (!keyHex || !salt) return 'Set up your backup passphrase first.';
        return await push(keyHex, salt);
      } catch (e) {
        return friendly(e);
      } finally {
        set({ busy: null });
      }
    },

    restore: async (passphrase) => {
      if (!supabase || !get().user) return 'Sign in first.';
      set({ busy: 'restore' });
      try {
        const { data, error } = await supabase.from('vaults').select('blob, salt, updated_at').maybeSingle();
        if (error) return friendly(error);
        if (!data) return 'No cloud backup was found for this account.';
        const keyHex = await deriveBackupKey(passphrase, data.salt as string);
        const snap = await openSnapshot(keyHex, data.blob as string);
        if (!snap) return 'Wrong passphrase, or the backup is damaged.';
        applySnapshot(snap);
        await secretSet(KEY_NAME, keyHex);
        set({ hasKey: true, salt: data.salt as string, remoteUpdatedAt: data.updated_at as string, lastBackupAt: new Date(data.updated_at as string).getTime() });
        persist();
        return null;
      } catch (e) {
        return friendly(e);
      } finally {
        set({ busy: null });
      }
    },

    deleteBackup: async () => {
      const user = get().user;
      if (!supabase || !user) return 'Sign in first.';
      const { error } = await supabase.from('vaults').delete().eq('user_id', user.id);
      if (error) return friendly(error);
      await secretDelete(KEY_NAME).catch(() => undefined);
      set({ hasKey: false, remoteUpdatedAt: null, lastBackupAt: null, salt: null });
      persist();
      return null;
    },

    deleteAccount: async () => {
      if (!supabase) return 'Cloud is not set up in this build.';
      const { error } = await supabase.rpc('delete_my_account');
      if (error) return friendly(error);
      await get().signOut();
      return null;
    },

    setAutoBackup: (v) => {
      set({ autoBackup: v });
      persist();
    },

    /** Debounced automatic backup after local changes (Pro + passphrase set + auto-backup on). */
    queueBackup: () => {
      const s = get();
      if (!s.user || !s.isPro || !s.hasKey || !s.autoBackup) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        if (get().busy === 'backup') return;
        void get().backupNow();
      }, 8000);
    },

    createCheckout: async (plan) => {
      if (!supabase || !get().user) return { error: 'Sign in to upgrade.' };
      set({ busy: 'checkout' });
      try {
        const { data, error } = await callFn<CheckoutSession>('create-checkout', { plan });
        if (error || !data?.clientSecret) return { error: error ?? 'Checkout is not available right now.' };
        return data;
      } finally {
        set({ busy: null });
      }
    },

    // Called when the in-app payment form reports success. Confirms with the server so Pro unlocks right away.
    confirmCheckout: async (sessionId) => {
      set({ busy: 'refresh' });
      try {
        let last: string | null = 'Payment received, but your plan could not be confirmed yet.';
        for (let i = 0; i < 3; i++) {
          const { error } = await callFn('manage-subscription', { action: 'sync', sessionId });
          if (!error) {
            last = null;
            break;
          }
          last = error;
          if (/not set up|schema/i.test(error)) break; // retrying will not help
          await new Promise((r) => setTimeout(r, 1500));
        }
        lastRefresh = 0;
        await get().refresh();
        if (last == null && !get().isPro) last = 'Payment received, but Pro did not unlock. Tap "Restore my purchase" on the Pricing screen.';
        await get().loadSub();
        return last;
      } finally {
        set({ busy: null });
      }
    },

    loadSub: async () => {
      if (!supabase || !get().user) return set({ sub: null, invoices: [], subLoaded: true });
      const { data } = await callFn<{ subscription: SubInfo | null; invoices: InvoiceInfo[] }>('manage-subscription', { action: 'status' });
      if (data) set({ sub: data.subscription, invoices: data.invoices ?? [], subLoaded: true });
      else set({ subLoaded: true });
    },

    restorePurchase: async () => {
      set({ busy: 'refresh' });
      try {
        const { error } = await callFn('manage-subscription', { action: 'restore' });
        if (error) return error;
        lastRefresh = 0;
        await get().refresh();
        await get().loadSub();
        return get().isPro ? null : 'Found your payment but Pro did not unlock. Check the database setup.';
      } finally {
        set({ busy: null });
      }
    },

    subAction: async (action, plan) => {
      set({ busy: 'sub' });
      try {
        const { error } = await callFn('manage-subscription', { action, plan });
        if (error) return error;
        lastRefresh = 0;
        await get().refresh();
        await get().loadSub();
        return null;
      } finally {
        set({ busy: null });
      }
    },

    resetLocal: async () => {
      await get().signOut();
      await kvClearAll();
      set({ autoBackup: true });
    },
  };
});
