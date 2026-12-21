/** Pro pricing shown in the app. The real charge comes from your Stripe prices; keep these in sync. */
export const PRICES = { monthly: 3.99, yearly: 29.99 } as const;
export type Billing = keyof typeof PRICES;

export const RETENTION_MONTHS = 2;
export const yearlySavingPct = Math.round((1 - PRICES.yearly / (PRICES.monthly * 12)) * 100);

export const FREE_FEATURES = [
  'Unlimited income and expense tracking',
  'Budgets, charts and monthly reports',
  'Card-safe tracking, no card details stored',
  'Encrypted on-device storage and PIN lock',
  'CSV import',
];

export const PRO_FEATURES = [
  'Encrypted cloud backup',
  'Restore everything after reinstalling or changing phones',
  'Report and CSV export',
  'Cloud data kept while you stay subscribed',
];
