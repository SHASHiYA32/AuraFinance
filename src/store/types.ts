import type { Feather } from '@expo/vector-icons';

export type IconName = keyof typeof Feather.glyphMap;
export type Kind = 'expense' | 'income';
export type Nature = 'need' | 'want' | 'saving' | 'income';
export type ThemePref = 'system' | 'light' | 'dark';
export type TxSource = 'manual' | 'message' | 'csv' | 'recurring';

export interface Category {
  id: string;
  name: string;
  kind: Kind;
  nature: Nature;
  icon: IconName;
  colorIndex: number;
}

export interface PayMethod {
  id: string;
  name: string; // nickname only, never digits
  icon: IconName;
}

export interface Tx {
  id: string;
  kind: Kind;
  amount: number; // minor units, always positive
  categoryId: string;
  methodId: string;
  date: string; // YYYY-MM-DD
  merchant: string;
  note: string;
  source: TxSource;
  createdAt: number;
}

export interface Recurring {
  id: string;
  kind: Kind;
  amount: number;
  categoryId: string;
  methodId: string;
  merchant: string;
  note: string;
  dayOfMonth: number;
  startMonth: string; // YYYY-MM
  lastRun: string | null; // YYYY-MM
}

export interface Budgets {
  overall: number; // minor units, 0 = not set
  byCategory: Record<string, number>;
}

export interface ClosedMonth {
  limit: number;
  spent: number;
  income: number;
}

export interface Profile {
  name: string;
  email: string;
  createdAt: number;
}

export interface Settings {
  theme: ThemePref;
  currency: string;
  biometric: boolean;
  autoLockSec: number; // 0 = immediately
  hideBalances: boolean;
  budgetAlerts: boolean;
  dailyReminder: boolean;
}
