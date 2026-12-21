import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { vaultStorage, destroyVault } from '../lib/vault';
import { uid } from '../lib/id';
import { addMonths, currentMonth, daysInMonth, monthKey, toDay } from '../lib/dates';
import type {
  Budgets,
  Category,
  ClosedMonth,
  PayMethod,
  Profile,
  Recurring,
  Settings,
  Tx,
} from './types';

const cat = (
  id: string,
  name: string,
  kind: Category['kind'],
  nature: Category['nature'],
  icon: Category['icon'],
  colorIndex: number,
): Category => ({ id, name, kind, nature, icon, colorIndex });

export const DEFAULT_CATEGORIES: Category[] = [
  cat('housing', 'Housing', 'expense', 'need', 'home', 0),
  cat('groceries', 'Groceries', 'expense', 'need', 'shopping-cart', 6),
  cat('transport', 'Transport', 'expense', 'need', 'navigation', 1),
  cat('utilities', 'Utilities', 'expense', 'need', 'zap', 4),
  cat('health', 'Health', 'expense', 'need', 'heart', 5),
  cat('education', 'Education', 'expense', 'need', 'book', 3),
  cat('dining', 'Dining out', 'expense', 'want', 'coffee', 7),
  cat('shopping', 'Shopping', 'expense', 'want', 'shopping-bag', 2),
  cat('fun', 'Entertainment', 'expense', 'want', 'film', 3),
  cat('subs', 'Subscriptions', 'expense', 'want', 'repeat', 1),
  cat('travel', 'Travel', 'expense', 'want', 'map', 4),
  cat('gifts', 'Gifts', 'expense', 'want', 'gift', 5),
  cat('saving', 'Savings', 'expense', 'saving', 'trending-up', 0),
  cat('other', 'Other', 'expense', 'want', 'more-horizontal', 6),
  cat('salary', 'Salary', 'income', 'income', 'briefcase', 0),
  cat('freelance', 'Freelance', 'income', 'income', 'edit-3', 1),
  cat('invest', 'Investments', 'income', 'income', 'trending-up', 4),
  cat('gift-in', 'Gifts received', 'income', 'income', 'gift', 5),
  cat('other-in', 'Other income', 'income', 'income', 'plus-circle', 6),
];

export const DEFAULT_METHODS: PayMethod[] = [
  { id: 'cash', name: 'Cash', icon: 'dollar-sign' },
  { id: 'debit', name: 'Debit card', icon: 'credit-card' },
  { id: 'credit', name: 'Credit card', icon: 'credit-card' },
  { id: 'bank', name: 'Bank transfer', icon: 'repeat' },
  { id: 'wallet', name: 'Mobile wallet', icon: 'smartphone' },
];

const initial = () => ({
  profile: { name: '', email: '', createdAt: Date.now() } as Profile,
  settings: {
    theme: 'system',
    currency: 'USD',
    biometric: false,
    autoLockSec: 30,
    hideBalances: false,
    budgetAlerts: true,
    dailyReminder: false,
  } as Settings,
  categories: DEFAULT_CATEGORIES,
  methods: DEFAULT_METHODS,
  transactions: [] as Tx[],
  recurring: [] as Recurring[],
  budgets: { overall: 0, byCategory: {} } as Budgets,
  closedMonths: {} as Record<string, ClosedMonth>,
});

type Data = ReturnType<typeof initial>;

interface Actions {
  addTx: (t: Omit<Tx, 'id' | 'createdAt'>) => string;
  addManyTx: (t: Omit<Tx, 'id' | 'createdAt'>[]) => void;
  updateTx: (id: string, patch: Partial<Omit<Tx, 'id'>>) => void;
  deleteTx: (id: string) => void;
  setOverallBudget: (minor: number) => void;
  setCategoryBudget: (categoryId: string, minor: number) => void;
  upsertCategory: (c: Omit<Category, 'id'> & { id?: string }) => void;
  deleteCategory: (id: string) => void;
  upsertMethod: (m: Omit<PayMethod, 'id'> & { id?: string }) => void;
  deleteMethod: (id: string) => void;
  addRecurring: (r: Omit<Recurring, 'id' | 'lastRun'>) => void;
  deleteRecurring: (id: string) => void;
  runMaintenance: () => number;
  updateProfile: (p: Partial<Profile>) => void;
  updateSettings: (s: Partial<Settings>) => void;
  eraseTransactions: () => void;
  resetBudgets: () => void;
  eraseAll: () => Promise<void>;
}

export type DataStore = Data & Actions;

export type Snapshot = Pick<Data, 'profile' | 'settings' | 'categories' | 'methods' | 'transactions' | 'recurring' | 'budgets' | 'closedMonths'>;

export const getSnapshot = (): Snapshot => {
  const s = useData.getState();
  return {
    profile: s.profile,
    settings: s.settings,
    categories: s.categories,
    methods: s.methods,
    transactions: s.transactions,
    recurring: s.recurring,
    budgets: s.budgets,
    closedMonths: s.closedMonths,
  };
};

/** Replaces local data with a restored snapshot. Device-specific lock settings are kept as they are. */
export const applySnapshot = (snap: Snapshot): void => {
  const cur = useData.getState().settings;
  useData.setState({
    ...snap,
    settings: { ...cur, ...snap.settings, biometric: cur.biometric, autoLockSec: cur.autoLockSec },
    closedMonths: snap.closedMonths ?? {},
    recurring: snap.recurring ?? [],
    budgets: snap.budgets ?? { overall: 0, byCategory: {} },
  });
};

export const useData = create<DataStore>()(
  persist(
    (set, get) => ({
      ...initial(),

      addTx: (t) => {
        const id = uid();
        set((s) => ({ transactions: [{ ...t, id, createdAt: Date.now() }, ...s.transactions] }));
        return id;
      },
      addManyTx: (list) =>
        set((s) => ({
          transactions: [
            ...list.map((t) => ({ ...t, id: uid(), createdAt: Date.now() })),
            ...s.transactions,
          ],
        })),
      updateTx: (id, patch) =>
        set((s) => ({ transactions: s.transactions.map((t) => (t.id === id ? { ...t, ...patch } : t)) })),
      deleteTx: (id) => set((s) => ({ transactions: s.transactions.filter((t) => t.id !== id) })),

      setOverallBudget: (minor) => set((s) => ({ budgets: { ...s.budgets, overall: Math.max(0, minor) } })),
      setCategoryBudget: (categoryId, minor) =>
        set((s) => {
          const byCategory = { ...s.budgets.byCategory };
          if (minor > 0) byCategory[categoryId] = minor;
          else delete byCategory[categoryId];
          return { budgets: { ...s.budgets, byCategory } };
        }),

      upsertCategory: (c) =>
        set((s) => {
          if (c.id && s.categories.some((x) => x.id === c.id)) {
            return { categories: s.categories.map((x) => (x.id === c.id ? ({ ...x, ...c } as Category) : x)) };
          }
          return { categories: [...s.categories, { ...c, id: uid() } as Category] };
        }),
      deleteCategory: (id) =>
        set((s) => {
          const target = s.categories.find((c) => c.id === id);
          if (!target) return s;
          const fallback = target.kind === 'income' ? 'other-in' : 'other';
          const byCategory = { ...s.budgets.byCategory };
          delete byCategory[id];
          return {
            categories: s.categories.filter((c) => c.id !== id),
            transactions: s.transactions.map((t) => (t.categoryId === id ? { ...t, categoryId: fallback } : t)),
            recurring: s.recurring.map((r) => (r.categoryId === id ? { ...r, categoryId: fallback } : r)),
            budgets: { ...s.budgets, byCategory },
          };
        }),

      upsertMethod: (m) =>
        set((s) => {
          if (m.id && s.methods.some((x) => x.id === m.id)) {
            return { methods: s.methods.map((x) => (x.id === m.id ? ({ ...x, ...m } as PayMethod) : x)) };
          }
          return { methods: [...s.methods, { ...m, id: uid() } as PayMethod] };
        }),
      deleteMethod: (id) =>
        set((s) => ({
          methods: s.methods.filter((m) => m.id !== id),
          transactions: s.transactions.map((t) => (t.methodId === id ? { ...t, methodId: 'cash' } : t)),
          recurring: s.recurring.map((r) => (r.methodId === id ? { ...r, methodId: 'cash' } : r)),
        })),

      addRecurring: (r) =>
        set((s) => ({ recurring: [...s.recurring, { ...r, id: uid(), lastRun: null }] })),
      deleteRecurring: (id) => set((s) => ({ recurring: s.recurring.filter((r) => r.id !== id) })),

      /**
       * Runs on unlock: materialises due recurring entries and freezes finished months
       * so "saved / over budget" history stays correct even if limits change later.
       * Returns the number of transactions created.
       */
      runMaintenance: () => {
        const s = get();
        const nowMonth = currentMonth();
        const today = toDay();
        const created: Tx[] = [];
        const recurring = s.recurring.map((r) => {
          let last = r.lastRun;
          let m = last ? addMonths(last, 1) : r.startMonth;
          let guard = 0;
          while (m <= nowMonth && guard++ < 36) {
            const day = Math.min(r.dayOfMonth, daysInMonth(m));
            const date = `${m}-${String(day).padStart(2, '0')}`;
            if (date <= today) {
              created.push({
                id: uid(),
                kind: r.kind,
                amount: r.amount,
                categoryId: r.categoryId,
                methodId: r.methodId,
                date,
                merchant: r.merchant,
                note: r.note,
                source: 'recurring',
                createdAt: Date.now(),
              });
              last = m;
              m = addMonths(m, 1);
            } else break;
          }
          return last === r.lastRun ? r : { ...r, lastRun: last };
        });

        const all = created.length ? [...created, ...s.transactions] : s.transactions;
        const closed = { ...s.closedMonths };
        let closedChanged = false;
        const months = new Set(all.map((t) => monthKey(t.date)));
        const limit =
          s.budgets.overall > 0
            ? s.budgets.overall
            : Object.values(s.budgets.byCategory).reduce((a, b) => a + b, 0);
        months.forEach((m) => {
          if (m < nowMonth && !closed[m]) {
            let spent = 0;
            let income = 0;
            for (const t of all) {
              if (monthKey(t.date) !== m) continue;
              if (t.kind === 'expense') spent += t.amount;
              else income += t.amount;
            }
            closed[m] = { limit, spent, income };
            closedChanged = true;
          }
        });

        if (created.length || closedChanged || recurring.some((r, i) => r !== s.recurring[i])) {
          set({
            transactions: all,
            recurring,
            closedMonths: closedChanged ? closed : s.closedMonths,
          });
        }
        return created.length;
      },

      updateProfile: (p) => set((s) => ({ profile: { ...s.profile, ...p } })),
      updateSettings: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),

      eraseTransactions: () => set({ transactions: [], closedMonths: {} }),
      resetBudgets: () => set({ budgets: { overall: 0, byCategory: {} }, closedMonths: {} }),
      eraseAll: async () => {
        await destroyVault();
        set({ ...initial() });
      },
    }),
    {
      name: 'aura',
      version: 1,
      storage: createJSONStorage(() => vaultStorage),
      partialize: (s) => ({
        profile: s.profile,
        settings: s.settings,
        categories: s.categories,
        methods: s.methods,
        transactions: s.transactions,
        recurring: s.recurring,
        budgets: s.budgets,
        closedMonths: s.closedMonths,
      }),
    },
  ),
);

export const useHydrated = (): boolean => {
  const [h, setH] = useState(useData.persist.hasHydrated());
  useEffect(() => {
    const off = useData.persist.onFinishHydration(() => setH(true));
    setH(useData.persist.hasHydrated());
    return off;
  }, []);
  return h;
};
