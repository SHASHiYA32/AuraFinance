import { parseAmount } from './money';

/**
 * Card-safety layer. AuraFinance records the *payment* (amount, merchant, date) and never the card.
 * Anything that looks like a card number, CVV or masked PAN is stripped before it can reach storage.
 */
const CVV = /\b(?:cvv2?|cvc2?|cvn|cid|security\s*code)\b\s*[:=\-]?\s*\d{3,4}/gi;
const LONG_DIGITS = /(?:\d[ -]?){12,19}/g;
const MASKED = /(?:[xX*•#]{2,}[\s-]*){1,4}\d{2,6}/g;
const ENDING = /\b(?:ending|ends|last\s*4|a\/c|acct?|account|card)\s*(?:no\.?|number|in|with)?\s*[:#]?\s*\d{3,6}\b/gi;
const EXPIRY = /\b(?:exp(?:iry|ires)?|valid\s*(?:thru|till))\b\s*[:=\-]?\s*\d{1,2}\s*[/-]\s*\d{2,4}/gi;

export function containsCardData(text: string): boolean {
  return (
    new RegExp(CVV.source, 'i').test(text) ||
    new RegExp(LONG_DIGITS.source).test(text) ||
    new RegExp(MASKED.source).test(text) ||
    new RegExp(EXPIRY.source, 'i').test(text)
  );
}

export function scrubSensitive(text: string): string {
  return text
    .replace(CVV, '')
    .replace(EXPIRY, '')
    .replace(LONG_DIGITS, '')
    .replace(MASKED, '')
    .replace(ENDING, 'card')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Nicknames for payment methods may not contain digit runs that could be a card number. */
export function isSafeNickname(name: string): boolean {
  return !/\d{4,}/.test(name.replace(/[\s-]/g, '')) && name.trim().length > 0;
}

export interface ParsedPayment {
  amount: number | null; // minor units
  merchant: string | null;
  kind: 'expense' | 'income';
  hadCardData: boolean;
  cleaned: string;
}

const CUR = '(?:USD|EUR|GBP|LKR|INR|AUD|CAD|SGD|AED|Rs\\.?|\\$|€|£|₹)';

/** Pulls amount / merchant / direction out of a pasted bank or wallet notification. */
export function parseCardMessage(raw: string): ParsedPayment {
  const hadCardData = containsCardData(raw) || ENDING.test(raw);
  const text = scrubSensitive(raw);

  let amount: number | null = null;
  const a1 = text.match(new RegExp(`${CUR}\\s*([\\d,]+(?:\\.\\d{1,2})?)`, 'i'));
  const a2 = text.match(new RegExp(`([\\d,]+(?:\\.\\d{1,2})?)\\s*${CUR}\\b`, 'i'));
  const a3 = text.match(/\b(\d{1,3}(?:,\d{3})*\.\d{2})\b/);
  const hit = a1?.[1] ?? a2?.[1] ?? a3?.[1];
  if (hit) {
    const v = parseAmount(hit);
    if (v > 0) amount = v;
  }

  let merchant: string | null = null;
  const m =
    text.match(/\b(?:at|to|towards|merchant[:\s])\s+([A-Za-z0-9&'’.\- ]{2,40}?)(?=\s+(?:on|for|ref|avl|bal|via|using|with)\b|[.,;\n]|$)/i) ??
    text.match(/\bfrom\s+([A-Za-z0-9&'’.\- ]{2,40}?)(?=\s+(?:on|for|ref|avl|bal)\b|[.,;\n]|$)/i);
  if (m) merchant = m[1].trim().replace(/\s{2,}/g, ' ');

  const incoming = /\b(credited|received|deposit(?:ed)?|refund(?:ed)?|salary)\b/i.test(text);
  const outgoing = /\b(debited|purchase|spent|paid|payment|withdrawn|charged|pos)\b/i.test(text);
  const kind: 'expense' | 'income' = incoming && !outgoing ? 'income' : 'expense';

  return { amount, merchant, kind, hadCardData, cleaned: text };
}
