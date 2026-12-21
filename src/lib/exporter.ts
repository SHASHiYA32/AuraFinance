import { toCsv } from './csv';
import { toMajor } from './money';
import { monthLabel, toDay } from './dates';
import { byCategory, byNature, inMonth, topMerchants, totals } from './analytics';
import { shareCsvFile, type ShareResult } from './shareFile';
import type { Budgets, Category, PayMethod, Tx } from '../store/types';

export type { ShareResult };

const amt = (minor: number) => toMajor(minor).toFixed(2);

export function transactionRows(txs: Tx[], cats: Category[], methods: PayMethod[]): (string | number)[][] {
  const cn = (id: string) => cats.find((x) => x.id === id)?.name ?? 'Other';
  const mn = (id: string) => methods.find((x) => x.id === id)?.name ?? 'Cash';
  return [
    ['Date', 'Type', 'Amount', 'Category', 'Payment method', 'Merchant', 'Note'],
    ...txs
      .slice()
      .sort((a, b) => (a.date < b.date ? -1 : 1))
      .map((t) => [t.date, t.kind === 'income' ? 'Income' : 'Expense', amt(t.amount), cn(t.categoryId), mn(t.methodId), t.merchant, t.note]),
  ];
}

/** One-month report: summary, categories, needs/wants/savings, top merchants, then every transaction. */
export function monthReportRows(all: Tx[], cats: Category[], methods: PayMethod[], budgets: Budgets, month: string): (string | number)[][] {
  const cur = inMonth(all, month);
  const t = totals(cur);
  const nature = byNature(cur, cats);
  const rows: (string | number)[][] = [
    ['AuraFinance report', monthLabel(month)],
    [],
    ['Summary', 'Amount'],
    ['Income', amt(t.income)],
    ['Spent', amt(t.expense)],
    ['Net', amt(t.net)],
    ['Savings rate %', t.income > 0 ? Math.round(((t.income - t.expense) / t.income) * 100) : ''],
    [],
    ['Category', 'Spent', 'Share %', 'Budget', 'Over / under'],
    ...byCategory(cur).map((x) => {
      const lim = budgets.byCategory[x.categoryId] ?? 0;
      return [cats.find((c) => c.id === x.categoryId)?.name ?? 'Other', amt(x.total), t.expense > 0 ? Math.round((x.total / t.expense) * 100) : 0, lim > 0 ? amt(lim) : '', lim > 0 ? amt(lim - x.total) : ''];
    }),
    [],
    ['Type of spending', 'Spent'],
    ['Needs', amt(nature.need)],
    ['Wants', amt(nature.want)],
    ['Savings', amt(nature.saving)],
    [],
    ['Top merchants', 'Spent', 'Payments'],
    ...topMerchants(cur, 10).map((m) => [m.name, amt(m.total), m.count]),
    [],
    ['Transactions'],
    ...transactionRows(cur, cats, methods),
  ];
  return rows;
}

export const shareCsv = (name: string, rows: (string | number)[][]): Promise<ShareResult> => shareCsvFile(`${name}-${toDay()}.csv`, toCsv(rows));
