const pad = (n: number) => String(n).padStart(2, '0');

export const toDay = (d: Date = new Date()): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const fromDay = (s: string): Date => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
};

export const monthKey = (d: Date | string): string => {
  const date = typeof d === 'string' ? fromDay(d) : d;
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
};

export const currentMonth = (): string => monthKey(new Date());

export const addMonths = (key: string, delta: number): string => {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1, 12);
  return monthKey(d);
};

export const daysInMonth = (key: string): number => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m, 0).getDate();
};

export const monthLabel = (key: string, long = true): string => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, {
    month: long ? 'long' : 'short',
    year: 'numeric',
  });
};

export const monthShort = (key: string): string => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'short' });
};

export const dayLabel = (s: string): string => {
  const today = toDay();
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (s === today) return 'Today';
  if (s === toDay(y)) return 'Yesterday';
  return fromDay(s).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
};

export const shiftDay = (s: string, days: number): string => {
  const d = fromDay(s);
  d.setDate(d.getDate() + days);
  return toDay(d);
};

export const startOfWeek = (s: string): string => {
  const d = fromDay(s);
  const dow = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - dow);
  return toDay(d);
};

export const weekdayShort = (i: number): string => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i];

export const greeting = (): string => {
  const h = new Date().getHours();
  if (h < 5) return 'Still up';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};
