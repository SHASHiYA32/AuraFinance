export const CURRENCIES = [
  { code: 'USD', label: 'US Dollar', symbol: '$' },
  { code: 'EUR', label: 'Euro', symbol: '€' },
  { code: 'GBP', label: 'British Pound', symbol: '£' },
  { code: 'LKR', label: 'Sri Lankan Rupee', symbol: 'Rs' },
  { code: 'INR', label: 'Indian Rupee', symbol: '₹' },
  { code: 'AUD', label: 'Australian Dollar', symbol: 'A$' },
  { code: 'CAD', label: 'Canadian Dollar', symbol: 'C$' },
  { code: 'SGD', label: 'Singapore Dollar', symbol: 'S$' },
  { code: 'AED', label: 'UAE Dirham', symbol: 'AED' },
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number]['code'];

const symbolOf = (code: string) => CURRENCIES.find((c) => c.code === code)?.symbol ?? code;

/** Amounts are stored as integer minor units (cents). */
export const toMinor = (major: number): number => Math.round(major * 100);
export const toMajor = (minor: number): number => minor / 100;

export const parseAmount = (input: string): number => {
  const cleaned = input.replace(/[^0-9.,]/g, '');
  if (!cleaned) return 0;
  // Treat the last separator as the decimal mark when followed by 1-2 digits.
  const m = cleaned.match(/^(.*?)[.,](\d{1,2})$/);
  const normalized = m ? `${m[1].replace(/[.,]/g, '')}.${m[2]}` : cleaned.replace(/[.,]/g, '');
  const n = Number(normalized);
  return Number.isFinite(n) ? toMinor(n) : 0;
};

export interface FmtOptions {
  currency: string;
  compact?: boolean;
  sign?: boolean;
  hide?: boolean;
  noDecimals?: boolean;
}

export const formatMoney = (minor: number, o: FmtOptions): string => {
  if (o.hide) return '••••';
  const major = Math.abs(minor) / 100;
  const sym = symbolOf(o.currency);
  let body: string;
  if (o.compact && major >= 10000) {
    const units = [
      { v: 1e9, s: 'B' },
      { v: 1e6, s: 'M' },
      { v: 1e3, s: 'K' },
    ];
    const u = units.find((x) => major >= x.v)!;
    body = `${(major / u.v).toFixed(major / u.v >= 100 ? 0 : 1).replace(/\.0$/, '')}${u.s}`;
  } else {
    body = major.toLocaleString(undefined, {
      minimumFractionDigits: o.noDecimals ? 0 : 2,
      maximumFractionDigits: o.noDecimals ? 0 : 2,
    });
  }
  const spacer = sym.length > 1 ? ' ' : '';
  const sgn = minor < 0 ? '−' : o.sign && minor > 0 ? '+' : '';
  return `${sgn}${sym}${spacer}${body}`;
};

export const pct = (part: number, whole: number): number => (whole <= 0 ? 0 : (part / whole) * 100);
