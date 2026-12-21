import 'react-native-url-polyfill/auto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { kvGet, kvRemove, kvSet } from './kv';

const URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const cloudConfigured = URL.startsWith('http') && KEY.length > 20;

/** Auth session is kept in the encrypted on-device store, never in plain AsyncStorage. */
const storage = {
  getItem: (k: string) => kvGet(`sb.${k}`),
  setItem: (k: string, v: string) => kvSet(`sb.${k}`, v),
  removeItem: (k: string) => kvRemove(`sb.${k}`),
};

export const supabase: SupabaseClient | null = cloudConfigured
  ? createClient(URL, KEY, { auth: { storage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } })
  : null;
