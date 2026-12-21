import type { Category } from '../store/types';

const RULES: { id: string; words: RegExp }[] = [
  { id: 'subs', words: /netflix|spotify|youtube|apple\.com|icloud|prime|disney|hulu|adobe|subscription|dropbox|chatgpt|openai/i },
  { id: 'transport', words: /uber|lyft|pickme|grab|taxi|fuel|petrol|shell|gas\b|parking|metro|bus|train|toll|airline|airways/i },
  { id: 'groceries', words: /supermarket|grocer|keells|cargills|arpico|walmart|tesco|aldi|costco|carrefour|market|mart\b|fresh/i },
  { id: 'dining', words: /restaurant|cafe|coffee|starbucks|kfc|mcdonald|burger|pizza|domino|diner|bakery|bar\b|grill|food|eats|delivery/i },
  { id: 'utilities', words: /electric|water board|utility|internet|broadband|mobile|dialog|mobitel|airtel|vodafone|telecom|wifi/i },
  { id: 'health', words: /pharmacy|hospital|clinic|doctor|dental|health|medic|drug/i },
  { id: 'shopping', words: /amazon|ebay|mall|store|fashion|clothing|zara|h&m|shop|boutique|aliexpress/i },
  { id: 'fun', words: /cinema|movie|theatre|concert|ticket|game|steam|playstation|xbox/i },
  { id: 'travel', words: /hotel|booking|airbnb|resort|flight|expedia|agoda|hostel/i },
  { id: 'education', words: /school|university|course|udemy|coursera|tuition|book/i },
  { id: 'housing', words: /rent|landlord|mortgage|property/i },
];

/** Cheap keyword guess for the category; always overridable by the user. */
export function guessCategory(merchant: string, cats: Category[]): string | null {
  for (const r of RULES) {
    if (r.words.test(merchant) && cats.some((c) => c.id === r.id)) return r.id;
  }
  return null;
}
