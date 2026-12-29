import type { Cents } from './types.ts';
const cache = new Map<string, Intl.NumberFormat>();
const fmt = (currency: string, locale: string) => { const k = `${currency}|${locale}`; let f = cache.get(k); if (!f) cache.set(k, (f = new Intl.NumberFormat(locale, { style: 'currency', currency }))); return f; };
/** How many smallest units make one: 100 for dollars, 1 for yen. */
export const units = (currency: string) => 10 ** (fmt(currency, 'en').resolvedOptions().maximumFractionDigits ?? 2);
export const money = (c: Cents, s: { currency: string; locale: string }) => fmt(s.currency, s.locale).format(c / units(s.currency));
