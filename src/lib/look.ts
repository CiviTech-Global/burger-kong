import type { Kingdom } from './options.ts';
import type { PublicPromo, Product, Settings } from './types.ts';
import { dayName } from './hours.ts';
import { KINGDOM_INFO } from './options.ts';
import { money } from './money.ts';
/** Each kingdom's flag: the color its band, its page and its dishes stand on. */
export const FLAG: Record<Kingdom, string> = { burgers: 'on-yellow', pizza: 'on-red', chicken: 'on-cream', sides: 'on-black', drinks: 'on-char', desserts: 'on-cream', feasts: 'on-red' };
export const hrefOf = (p: Pick<Product, 'kingdom' | 'slug'>) => `/menu/${p.kingdom}/${p.slug}/`;
/** What a promotion gives, in as few characters as possible. */
export const dealOf = (p: PublicPromo, s: Settings) => (p.kind === 'percent' ? `${p.value}% off` : p.kind === 'amount' ? `${money(p.value, s).replace(/[.,]00$/, '')} off` : 'Free delivery');
/** The conditions, stated before anyone gets to the checkout. */
export function termsOf(p: PublicPromo, s: Settings): string[] {
  const list = new Intl.ListFormat('en'), out: string[] = [];
  if (p.days.length) out.push(`${list.format([...p.days].sort().map((d) => `${dayName(d)}s`))} only`);
  if (p.endsAt) out.push(`Until ${new Intl.DateTimeFormat(s.locale, { timeZone: s.timeZone, month: 'long', day: 'numeric' }).format(new Date(p.endsAt))}`);
  if (p.minimum) out.push(`Orders of ${money(p.minimum, s)} or more`);
  if (p.modes.length === 1) out.push(`${p.modes[0] === 'pickup' ? 'Pickup' : 'Delivery'} only`);
  if (p.firstOrder) out.push('First order only');
  if (p.kingdoms.length) out.push(`On ${list.format(p.kingdoms.map((k) => KINGDOM_INFO[k].name.toLowerCase()))}`);
  if (!p.feasts && p.kind !== 'free_delivery') out.push('Not on combos and feasts');
  return out;
}
