import { create } from 'zustand';
import { hasPin } from '../lib/auth';

export type AuthStatus = 'loading' | 'setup' | 'locked' | 'unlocked';

interface AuthState {
  status: AuthStatus;
  backgroundedAt: number | null;
  suppressUntil: number;
  suppressLock: (ms?: number) => void;
  init: () => Promise<void>;
  unlock: () => void;
  lock: () => void;
  finishSetup: () => void;
  reset: () => void;
  markBackground: (t: number | null) => void;
}

export const useAuth = create<AuthState>((set) => ({
  status: 'loading',
  backgroundedAt: null,
  suppressUntil: 0,
  suppressLock: (ms = 90_000) => set({ suppressUntil: Date.now() + ms }),
  init: async () => set({ status: (await hasPin()) ? 'locked' : 'setup' }),
  unlock: () => set({ status: 'unlocked', backgroundedAt: null }),
  lock: () => set((s) => (s.status === 'unlocked' ? { status: 'locked' } : s)),
  finishSetup: () => set({ status: 'unlocked' }),
  reset: () => set({ status: 'setup', backgroundedAt: null }),
  markBackground: (t) => set({ backgroundedAt: t }),
}));
