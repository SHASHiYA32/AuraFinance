import { create } from 'zustand';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { callFn, useCloud, type CheckoutSession } from './cloud';

export interface SplitRoom {
  id: string;
  code: string;
  host_id: string;
  title: string;
  currency: string;
  total_minor: number;
  status: 'open' | 'closed';
  created_at: string;
  expires_at: string;
}
export interface SplitMember {
  room_id: string;
  user_id: string;
  display_name: string;
  own_minor: number | null;
  share_minor: number;
  paid: boolean;
  paid_at: string | null;
}

/** The text inside the QR code. Scanning it with the app (or the phone camera) opens the join screen. */
export const joinLink = (code: string) => `aurafinance://split?code=${code}`;
export const codeFromScan = (raw: string): string | null => {
  const m = raw.match(/code=([A-Za-z0-9]{6})/) ?? raw.trim().match(/^([A-Za-z0-9]{6})$/);
  return m ? m[1].toUpperCase() : null;
};

const clean = (e: unknown): string => {
  const m = String((e as { message?: string })?.message ?? e ?? '');
  if (/does not exist|schema cache|42P01|PGRST20[25]/i.test(m)) return 'Split bill is not set up on the server yet. Run supabase/split.sql in the Supabase SQL Editor.';
  if (/permission denied/i.test(m)) return 'Split bill needs database permissions. Run supabase/split.sql again.';
  if (/network|fetch|failed to/i.test(m)) return 'No connection. Check your internet and try again.';
  return m.length < 160 ? m : 'Something went wrong. Please try again.';
};

interface SplitState {
  room: SplitRoom | null;
  members: SplitMember[];
  mine: SplitRoom[];
  loading: boolean;
  payoutsReady: boolean | null; // host only; null = unknown
  busy: null | 'pay' | 'payout' | 'save';

  loadMine: () => Promise<string | null>;
  open: (id: string) => Promise<string | null>;
  close: () => void;
  create: (title: string, currency: string, totalMinor: number, name: string) => Promise<{ id?: string; error?: string }>;
  join: (code: string, name: string) => Promise<{ id?: string; error?: string }>;
  setMyAmount: (own: number | null) => Promise<string | null>;
  updateBill: (title: string, totalMinor: number) => Promise<string | null>;
  closeRoom: () => Promise<string | null>;
  leave: () => Promise<string | null>;
  checkPayouts: () => Promise<void>;
  startPayoutSetup: (country: string) => Promise<{ url?: string; error?: string }>;
  payCheckout: () => Promise<{ error: string } | CheckoutSession>;
  confirmPayment: (sessionId: string) => Promise<string | null>;
}

let channel: RealtimeChannel | null = null;
let poll: ReturnType<typeof setInterval> | null = null;

export const useSplit = create<SplitState>((set, get) => {
  const fetchRoom = async (id: string) => {
    if (!supabase) return 'Cloud is not set up in this build.';
    const [r, m] = await Promise.all([
      supabase.from('split_rooms').select('*').eq('id', id).maybeSingle(),
      supabase.from('split_members').select('*').eq('room_id', id).order('joined_at'),
    ]);
    if (r.error || m.error) return clean(r.error ?? m.error);
    if (!r.data) return 'This room was not found, or you are not in it.';
    set({ room: r.data as SplitRoom, members: (m.data ?? []) as SplitMember[] });
    return null;
  };

  const rpc = async (fn: string, args: Record<string, unknown>): Promise<{ data: unknown; error: string | null }> => {
    if (!supabase) return { data: null, error: 'Cloud is not set up in this build.' };
    const { data, error } = await supabase.rpc(fn, args);
    return { data, error: error ? clean(error) : null };
  };

  const refetch = async () => {
    const id = get().room?.id;
    if (id) await fetchRoom(id);
  };

  return {
    room: null,
    members: [],
    mine: [],
    loading: false,
    payoutsReady: null,
    busy: null,

    loadMine: async () => {
      if (!supabase) return null;
      const { data, error } = await supabase.from('split_rooms').select('*').order('created_at', { ascending: false }).limit(15);
      if (error) return clean(error);
      set({ mine: (data ?? []) as SplitRoom[] });
      return null;
    },

    open: async (id) => {
      get().close();
      set({ loading: true, room: null, members: [], payoutsReady: null });
      const err = await fetchRoom(id);
      set({ loading: false });
      if (err || !supabase) return err;
      // Live: any join, amount change or payment pushes a refresh to everyone in the room.
      channel = supabase
        .channel(`split:${id}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'split_members', filter: `room_id=eq.${id}` }, () => void refetch())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'split_rooms', filter: `id=eq.${id}` }, () => void refetch())
        .subscribe();
      poll = setInterval(() => void refetch(), 12_000); // safety net if realtime drops
      return null;
    },

    close: () => {
      if (channel && supabase) void supabase.removeChannel(channel);
      channel = null;
      if (poll) clearInterval(poll);
      poll = null;
    },

    create: async (title, currency, totalMinor, name) => {
      const { data, error } = await rpc('create_split_room', { p_title: title, p_currency: currency, p_total_minor: totalMinor, p_name: name });
      return error ? { error } : { id: data as string };
    },

    join: async (code, name) => {
      const { data, error } = await rpc('join_split_room', { p_code: code, p_name: name });
      return error ? { error } : { id: data as string };
    },

    setMyAmount: async (own) => {
      const id = get().room?.id;
      if (!id) return 'No room.';
      const { error } = await rpc('set_split_amount', { p_room: id, p_own_minor: own });
      await refetch();
      return error;
    },

    updateBill: async (title, totalMinor) => {
      const id = get().room?.id;
      if (!id) return 'No room.';
      const { error } = await rpc('update_split_room', { p_room: id, p_title: title, p_total_minor: totalMinor });
      await refetch();
      return error;
    },

    closeRoom: async () => {
      const id = get().room?.id;
      if (!id) return 'No room.';
      const { error } = await rpc('close_split_room', { p_room: id });
      await refetch();
      return error;
    },

    leave: async () => {
      const id = get().room?.id;
      if (!id) return 'No room.';
      const { error } = await rpc('leave_split_room', { p_room: id });
      return error;
    },

    checkPayouts: async () => {
      const { data } = await callFn<{ ready: boolean }>('split-connect', { action: 'status' });
      set({ payoutsReady: data ? !!data.ready : null });
    },

    startPayoutSetup: async (country) => {
      set({ busy: 'payout' });
      try {
        const { data, error } = await callFn<{ url: string }>('split-connect', { action: 'onboard', country });
        return error || !data?.url ? { error: error ?? 'Could not start payout setup.' } : { url: data.url };
      } finally {
        set({ busy: null });
      }
    },

    payCheckout: async () => {
      const id = get().room?.id;
      if (!id) return { error: 'No room.' };
      set({ busy: 'pay' });
      try {
        const { data, error } = await callFn<CheckoutSession>('split-pay', { action: 'checkout', roomId: id });
        return error || !data?.clientSecret ? { error: error ?? 'Payment is not available right now.' } : data;
      } finally {
        set({ busy: null });
      }
    },

    confirmPayment: async (sessionId) => {
      set({ busy: 'pay' });
      try {
        let last: string | null = 'Payment received, but it could not be confirmed yet. It will update shortly.';
        for (let i = 0; i < 3; i++) {
          const { error } = await callFn('split-pay', { action: 'confirm', sessionId });
          if (!error) {
            last = null;
            break;
          }
          last = error;
          await new Promise((r) => setTimeout(r, 1500));
        }
        await refetch();
        return last;
      } finally {
        set({ busy: null });
      }
    },
  };
});

export const useMe = () => useCloud((s) => s.user);
