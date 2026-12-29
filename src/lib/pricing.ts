// The only place prices are worked out. The browser uses it to show the cart; the server uses it to charge.
import type { Allergen, Kingdom, Mode } from './options.ts';
import type { AppliedOffer, Cents, LineInput, Menu, Option, PricedLine, Problem, Product, Promo, PublicPromo, Quote, Reward, Settings, Zone } from './types.ts';
import { units } from './money.ts';
import { localParts } from './hours.ts';

export const MAX_QTY = 20, MAX_LINES = 40;
type Offerable = PublicPromo & Partial<Pick<Promo, 'maxUses' | 'perCustomer' | 'active'>>;
export interface PriceInput {
  lines: LineInput[]; menu: Menu; settings: Settings; mode: Mode; zone: Zone | null; now: Date;
  /** Deals that apply by themselves, plus the one behind a typed code if it was found. */
  automatic: Offerable[]; coded: Offerable | null; reward: Reward | null; points: number; signedIn: boolean;
}

/** Works out one line, or says what is wrong with it. */
export function priceLine(l: LineInput, menu: Menu, today: string): { line: PricedLine; problems: string[]; kingdom: Kingdom | null } {
  const p = menu.products.find((x) => x.id === l.product), problems: string[] = [], parts: PricedLine['parts'] = [];
  const qty = Number.isInteger(l.qty) ? Math.min(MAX_QTY, Math.max(1, l.qty)) : 1;
  if (!p) return { line: { product: l.product, name: 'An item we no longer sell', qty, unit: 0, total: 0, parts, note: l.note }, problems: ['This item is no longer on the menu.'], kingdom: null };
  if (!sellable(p, today)) problems.push(`${p.name} is sold out right now.`);
  let unit = p.price;
  const chosen = new Set(l.options), known = new Set<string>();
  for (const gid of p.groups) {
    const g = menu.groups.find((x) => x.id === gid); if (!g) continue;
    const picked = g.options.filter((o) => chosen.has(o.id));
    for (const o of picked) { known.add(o.id); if (!o.available) problems.push(`${o.name} isn’t available right now.`); unit += o.price; parts.push({ label: o.name, price: o.price }); }
    if (picked.length < g.min) problems.push(`Choose ${g.name.toLowerCase()} for ${p.name}.`);
    if (picked.length > g.max) problems.push(`Choose at most ${g.max} for ${g.name.toLowerCase()}.`);
  }
  if (l.options.some((o) => !known.has(o))) problems.push(`An option for ${p.name} has changed. Please choose again.`);
  for (const s of p.slots) {
    const c = s.choices.find((x) => x.product === l.slots[s.id]), item = c && menu.products.find((x) => x.id === c.product);
    if (!c || !item) { problems.push(`Choose ${s.label.toLowerCase()} for ${p.name}.`); continue; }
    if (!sellable(item, today)) problems.push(`${item.name} is sold out right now.`);
    unit += c.extra; parts.push({ label: item.name, price: c.extra });
  }
  return { line: { product: p.id, name: p.name, qty, unit, total: unit * qty, parts, note: l.note }, problems, kingdom: p.kingdom };
}
export const sellable = (p: Product, today: string) => p.status === 'available' && (!p.limitedUntil || p.limitedUntil >= today);

/** Whether a deal is running at this moment. Limits on how often it is used need the database, so the server checks those. */
export function running(p: Offerable, now: Date, timeZone: string) {
  const t = now.getTime();
  return p.active !== false && (!p.startsAt || Date.parse(p.startsAt) <= t) && (!p.endsAt || Date.parse(p.endsAt) > t) && (!p.days.length || p.days.includes(localParts(now, timeZone).day));
}
function promoSaving(p: Offerable, lines: { total: Cents; kingdom: Kingdom | null }[], fee: Cents, mode: Mode): Cents {
  if (p.kind === 'free_delivery') return mode === 'delivery' ? fee : 0;
  const base = lines.reduce((n, l) => n + (l.kingdom && (l.kingdom === 'feasts' ? p.feasts : !p.kingdoms.length || p.kingdoms.includes(l.kingdom)) ? l.total : 0), 0);
  return p.kind === 'percent' ? Math.round((base * p.value) / 100) : Math.min(p.value, base);
}

/**
 * One offer per order, always. A typed code or a chosen reward is used unless a deal that applies by itself saves more,
 * in which case the bigger saving wins and no points are spent.
 */
export function quote(i: PriceInput): Quote {
  const { settings: s } = i, today = localParts(i.now, s.timeZone).date, problems: Problem[] = [], notes: string[] = [];
  const priced = i.lines.map((l) => priceLine(l, i.menu, today));
  priced.forEach((p, line) => p.problems.forEach((message) => problems.push({ code: 'item', message, line })));
  const lines = priced.map((p) => p.line), subtotal = lines.reduce((n, l) => n + l.total, 0), forPromo = priced.map((p) => ({ total: p.line.total, kingdom: p.kingdom }));
  if (!lines.length) problems.push({ code: 'empty', message: 'Your cart is empty.' });

  const z = i.mode === 'delivery' ? i.zone : null, fee = z ? (z.freeOver !== null && subtotal >= z.freeOver ? 0 : z.fee) : 0;
  if (z && subtotal < z.minimum) problems.push({ code: 'minimum', message: `Delivery to ${z.name} starts at ${fmt(z.minimum, s)}. Add ${fmt(z.minimum - subtotal, s)} more.` });

  const usable = (p: Offerable) => running(p, i.now, s.timeZone) && subtotal >= p.minimum && (!p.modes.length || p.modes.includes(i.mode));
  const asOffer = (p: Offerable): AppliedOffer => ({ type: 'promo', id: p.id, name: p.name, code: p.code, amount: promoSaving(p, forPromo, fee, i.mode), points: 0 });
  let offer: AppliedOffer | null = i.automatic.filter((p) => usable(p) && (!p.firstOrder || i.signedIn)).map(asOffer).filter((o) => o.amount > 0).sort((a, b) => b.amount - a.amount)[0] ?? null;
  let wanted: AppliedOffer | null = null;
  if (i.coded) {
    const p = i.coded;
    if (!running(p, i.now, s.timeZone)) problems.push({ code: 'promo', message: `${p.code} isn’t running right now.` });
    else if (subtotal < p.minimum) problems.push({ code: 'promo', message: `${p.code} needs an order of ${fmt(p.minimum, s)} or more.` });
    else if (p.modes.length && !p.modes.includes(i.mode)) problems.push({ code: 'promo', message: `${p.code} is for ${p.modes.join(' and ')} orders.` });
    else { wanted = asOffer(p); if (!wanted.amount) { problems.push({ code: 'promo', message: p.kind === 'free_delivery' ? `Delivery is already free, so ${p.code} has nothing to take off.` : `${p.code} doesn’t cover anything in your cart.` }); wanted = null; } }
  } else if (i.reward) {
    if (i.points < i.reward.points) problems.push({ code: 'reward', message: `You need ${i.reward.points} points for ${i.reward.name}.` });
    else wanted = { type: 'reward', id: i.reward.id, name: i.reward.name, code: null, amount: Math.min(i.reward.amount, subtotal), points: i.reward.points };
  }
  if (wanted) {
    if (offer && offer.id !== wanted.id && offer.amount > wanted.amount) notes.push(`${offer.name} saves you more, so we kept that. ${wanted.type === 'reward' ? 'Your points are untouched.' : 'Orders take one offer each.'}`);
    else offer = wanted;
  }

  const discount = offer?.amount ?? 0, due = subtotal + fee - discount, r = s.tax.rate / 100;
  const tax = s.tax.included ? Math.round(due - due / (1 + r)) : Math.round(due * r);
  const freeDelivery = offer?.type === 'promo' && [...i.automatic, i.coded].find((p) => p?.id === offer.id)?.kind === 'free_delivery';
  return {
    lines, offer, problems, notes, earns: s.loyalty.on ? pointsFor(subtotal - (freeDelivery ? 0 : discount), s) : 0,
    totals: { subtotal, discount, delivery: fee, tax, taxIncluded: s.tax.included, taxName: s.tax.name, taxRate: s.tax.rate, total: due + (s.tax.included ? 0 : tax) },
  };
}
const fmt = (c: Cents, s: Settings) => new Intl.NumberFormat(s.locale, { style: 'currency', currency: s.currency }).format(c / units(s.currency));
/** Points come from food actually paid for, never from delivery or tax. */
export const pointsFor = (food: Cents, s: Settings) => Math.max(0, Math.floor((food / units(s.currency)) * s.loyalty.pointsPerUnit));

/** The options a product starts with, so that required choices are never blank. */
export function presets(p: Product, menu: Menu): string[] {
  return p.groups.flatMap((id) => { const g = menu.groups.find((x) => x.id === id); if (!g) return []; const on = g.options.filter((o) => o.preset && o.available).slice(0, g.max); return (on.length >= g.min ? on : g.options.filter((o) => o.available).slice(0, g.min)).map((o) => o.id); });
}
export function firstSlots(p: Product, menu: Menu, today: string): Record<string, string> {
  return Object.fromEntries(p.slots.flatMap((s) => { const c = s.choices.find((x) => { const q = menu.products.find((y) => y.id === x.product); return q && sellable(q, today); }); return c ? [[s.id, c.product]] : []; }));
}
/** Every allergen in the item as it is currently built. */
export function allergensOf(l: Pick<LineInput, 'product' | 'options' | 'slots'>, menu: Menu): Allergen[] {
  const p = menu.products.find((x) => x.id === l.product); if (!p) return [];
  const all = new Set<Allergen>();
  const add = (x: Product, has: (o: Option) => boolean) => { x.allergens.forEach((a) => all.add(a)); for (const id of x.groups) for (const o of menu.groups.find((g) => g.id === id)?.options ?? []) if (has(o)) o.allergens.forEach((a) => all.add(a)); };
  add(p, (o) => l.options.includes(o.id));
  // A dish inside a combo comes the standard way, so its standard bun and extras count too.
  for (const id of Object.values(l.slots)) { const x = menu.products.find((y) => y.id === id); if (x) { const usual = presets(x, menu); add(x, (o) => o.preset || usual.includes(o.id)); } }
  return [...all];
}
/** Delivery areas can be limited to postcodes that start a certain way. */
export const inZone = (z: Zone, postcode: string) => { const n = (s: string) => s.replace(/[\s-]/g, '').toUpperCase(); return !z.postcodes.length || z.postcodes.some((p) => n(postcode).startsWith(n(p))); };
/** What the items in a combo would cost one by one, to show the saving honestly. */
export function apart(p: Product, slots: Record<string, string>, menu: Menu): Cents { return p.slots.reduce((n, s) => n + (menu.products.find((x) => x.id === slots[s.id])?.price ?? 0), 0); }
