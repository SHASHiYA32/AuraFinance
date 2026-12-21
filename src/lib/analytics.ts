import { daysInMonth, fromDay, monthKey, toDay, shiftDay } from './dates';
import type { Budgets, Category, Tx } from '../store/types';

export const inMonth = (txs: Tx[], key: string) => txs.filter((t) => monthKey(t.date) === key);

export const totals = (txs: Tx[]) => {
  let income = 0;
  let expense = 0;
  for (const t of txs) {
    if (t.kind === 'income') income += t.amount;
    else expense += t.amount;
  }
  return { income, expense, net: income - expense };
};

export interface CatTotal {
  categoryId: string;
  total: number;
}

export const byCategory = (txs: Tx[], kind: 'expense' | 'income' = 'expense'): CatTotal[] => {
  const map = new Map<string, number>();
  for (const t of txs) if (t.kind === kind) map.set(t.categoryId, (map.get(t.categoryId) ?? 0) + t.amount);
  return [...map.entries()].map(([categoryId, total]) => ({ categoryId, total })).sort((a, b) => b.total - a.total);
};

export const byNature = (txs: Tx[], cats: Category[]) => {
  const res = { need: 0, want: 0, saving: 0 };
  const lookup = new Map(cats.map((c) => [c.id, c]));
  for (const t of txs) {
    if (t.kind !== 'expense') continue;
    const n = lookup.get(t.categoryId)?.nature ?? 'want';
    if (n === 'need') res.need += t.amount;
    else if (n === 'saving') res.saving += t.amount;
    else res.want += t.amount;
  }
  return res;
};

/** Daily expense totals for a calendar month (index 0 = day 1). */
export const dailyExpense = (txs: Tx[], key: string): number[] => {
  const arr = new Array(daysInMonth(key)).fill(0) as number[];
  for (const t of txs) {
    if (t.kind !== 'expense' || monthKey(t.date) !== key) continue;
    arr[Number(t.date.slice(8, 10)) - 1] += t.amount;
  }
  return arr;
};

export const cumulative = (daily: number[], upTo?: number): number[] => {
  const out: number[] = [];
  let run = 0;
  daily.forEach((v, i) => {
    if (upTo !== undefined && i >= upTo) return;
    run += v;
    out.push(run);
  });
  return out;
};

export const weekdaySpend = (txs: Tx[]): number[] => {
  const arr = new Array(7).fill(0) as number[];
  for (const t of txs) {
    if (t.kind !== 'expense') continue;
    arr[(fromDay(t.date).getDay() + 6) % 7] += t.amount;
  }
  return arr;
};

export const topMerchants = (txs: Tx[], limit = 5) => {
  const map = new Map<string, { total: number; count: number }>();
  for (const t of txs) {
    const name = t.merchant.trim();
    if (t.kind !== 'expense' || !name) continue;
    const key = name.toLowerCase();
    const cur = map.get(key) ?? { total: 0, count: 0 };
    map.set(key, { total: cur.total + t.amount, count: cur.count + 1 });
  }
  const display = new Map<string, string>();
  for (const t of txs) if (t.merchant.trim()) display.set(t.merchant.trim().toLowerCase(), t.merchant.trim());
  return [...map.entries()]
    .map(([k, v]) => ({ name: display.get(k) ?? k, ...v }))
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
};

export const monthLimit = (b: Budgets): number =>
  b.overall > 0 ? b.overall : Object.values(b.byCategory).reduce((a, c) => a + c, 0);

export interface BudgetPace {
  limit: number;
  spent: number;
  left: number;
  projected: number; // projected month-end spend at current pace
  safePerDay: number; // what can still be spent per remaining day
  dayOfMonth: number;
  daysLeft: number;
  isCurrent: boolean;
}

export const pace = (txs: Tx[], budgets: Budgets, key: string, now = new Date()): BudgetPace => {
  const monthTx = inMonth(txs, key);
  const { expense } = totals(monthTx);
  const limit = monthLimit(budgets);
  const total = daysInMonth(key);
  const isCurrent = key === monthKey(now);
  const isPast = key < monthKey(now);
  const day = isCurrent ? now.getDate() : isPast ? total : 0;
  const daysLeft = isCurrent ? total - day + 1 : 0;
  const projected = isCurrent && day > 0 ? Math.round((expense / day) * total) : expense;
  const left = limit - expense;
  const safePerDay = isCurrent && daysLeft > 0 ? Math.max(0, Math.round(left / daysLeft)) : 0;
  return { limit, spent: expense, left, projected, safePerDay, dayOfMonth: day, daysLeft, isCurrent };
};

export interface Insight {
  id: string;
  tone: 'good' | 'bad' | 'info';
  title: string;
  body: string;
}

/** Plain, rule-based insights. Deterministic and explainable: no guesses presented as facts. */
export const buildInsights = (
  txs: Tx[],
  cats: Category[],
  budgets: Budgets,
  key: string,
  prevKey: string,
  fmt: (minor: number) => string,
): Insight[] => {
  const out: Insight[] = [];
  const cur = inMonth(txs, key);
  const prev = inMonth(txs, prevKey);
  const lookup = new Map(cats.map((c) => [c.id, c]));
  const p = pace(txs, budgets, key);

  // Over-budget categories
  const spentBy = new Map(byCategory(cur).map((c) => [c.categoryId, c.total]));
  for (const [id, limit] of Object.entries(budgets.byCategory)) {
    const spent = spentBy.get(id) ?? 0;
    if (limit > 0 && spent > limit) {
      out.push({
        id: `over-${id}`,
        tone: 'bad',
        title: `${lookup.get(id)?.name ?? 'Category'} is over budget`,
        body: `${fmt(spent - limit)} above its ${fmt(limit)} limit.`,
      });
    }
  }

  if (p.limit > 0 && p.isCurrent && p.projected > p.limit) {
    out.push({
      id: 'projection',
      tone: 'bad',
      title: 'Heading over budget',
      body: `At this pace you will spend about ${fmt(p.projected)} against a ${fmt(p.limit)} budget.`,
    });
  } else if (p.limit > 0 && p.isCurrent && p.spent > 0) {
    out.push({
      id: 'projection',
      tone: 'good',
      title: 'On track',
      body: `Projected finish is ${fmt(p.projected)}, about ${fmt(p.limit - p.projected)} under budget.`,
    });
  }

  // Biggest rise vs last month
  const prevBy = new Map(byCategory(prev).map((c) => [c.categoryId, c.total]));
  let worst: { id: string; delta: number; pct: number } | null = null;
  spentBy.forEach((total, id) => {
    const before = prevBy.get(id) ?? 0;
    if (before > 0 && total > before * 1.25 && total - before > 0) {
      const delta = total - before;
      if (!worst || delta > worst.delta) worst = { id, delta, pct: (delta / before) * 100 };
    }
  });
  const w = worst as { id: string; delta: number; pct: number } | null;
  if (w) {
    out.push({
      id: `rise-${w.id}`,
      tone: 'info',
      title: `${lookup.get(w.id)?.name ?? 'Spending'} is up ${Math.round(w.pct)}%`,
      body: `${fmt(w.delta)} more than last month.`,
    });
  }

  // Discretionary share
  const nat = byNature(cur, cats);
  const spend = nat.need + nat.want + nat.saving;
  if (spend > 0 && nat.want / spend > 0.4) {
    out.push({
      id: 'wants',
      tone: 'info',
      title: 'Wants are above 40% of spending',
      body: `${fmt(nat.want)} went to non-essentials. Trimming this is the fastest way to save.`,
    });
  }
  return out.slice(0, 4);
};

export const lastNDays = (n: number, end = toDay()): string[] =>
  Array.from({ length: n }, (_, i) => shiftDay(end, -(n - 1 - i)));
