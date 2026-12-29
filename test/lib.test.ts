import { describe, expect, it } from 'vitest';
import { MENU, PRODUCTS, PROMOS, ZONES } from '../src/content/sample.ts';
import { addDays, hoursList, localParts, openNow, timeSlots, toInstant } from '../src/lib/hours.ts';
import { units } from '../src/lib/money.ts';
import { nextStatus } from '../src/lib/options.ts';
import { allergensOf, firstSlots, inZone, presets, quote, type PriceInput } from '../src/lib/pricing.ts';
import { DEFAULT_SETTINGS, SAMPLE_SETTINGS } from '../src/lib/settings.ts';
import type { LineInput, Promo } from '../src/lib/types.ts';
import { productInput, settingsInput } from '../src/lib/schemas.ts';

const king: LineInput = { product: 'the-king', options: ['single', 'brioche'], slots: {}, qty: 1, note: '' }, combo: LineInput = { product: 'king-combo', options: [], slots: { burger: 'the-king', side: 'fries', drink: 'iced-tea' }, qty: 1, note: '' };
const plain = { ...SAMPLE_SETTINGS, tax: { name: 'Tax', rate: 0, included: true } }, wednesday = new Date('2027-01-06T15:00:00Z');
const price = (over: Partial<PriceInput>) => quote({ lines: [king], menu: MENU, settings: plain, mode: 'pickup', zone: null, now: wednesday, automatic: [], coded: null, reward: null, points: 0, signedIn: true, ...over });
const promo = (o: Partial<Promo>): Promo => ({ ...PROMOS[0]!, id: 'p', code: null, kind: 'percent', value: 10, minimum: 0, firstOrder: false, ...o });

describe('prices', () => {
  it('adds options and multiplies by quantity', () => { const q = price({ lines: [{ ...king, options: ['double', 'brioche', 'cheddar', 'bacon'], qty: 2 }] }); expect(q.totals.total).toBe((1290 + 350 + 120 + 220) * 2); expect(q.problems).toEqual([]); });
  it('refuses a missing required choice, too many answers and unknown options', () => {
    expect(price({ lines: [{ ...king, options: ['brioche'] }] }).problems[0]!.message).toContain('patties'); expect(price({ lines: [{ ...king, options: ['single', 'double', 'brioche'] }] }).problems[0]!.message).toContain('at most 1'); expect(price({ lines: [{ ...king, options: ['single', 'brioche', 'gold-leaf'] }] }).problems[0]!.message).toContain('changed');
  });
  it('charges extra for upgrades inside a combo, and needs every part', () => { expect(price({ lines: [combo] }).totals.total).toBe(1590); expect(price({ lines: [{ ...combo, slots: { ...combo.slots, burger: 'firestorm' } }] }).totals.total).toBe(1690); expect(price({ lines: [{ ...combo, slots: { burger: 'the-king' } }] }).problems).toHaveLength(2); });
  it('works tax out on top, or from inside the price', () => {
    const out = price({ settings: { ...plain, tax: { name: 'T', rate: 8, included: false } } }).totals; expect([out.tax, out.total]).toEqual([103, 1393]); const inn = price({ settings: { ...plain, tax: { name: 'T', rate: 20, included: true } } }).totals; expect([inn.tax, inn.total]).toEqual([215, 1290]);
  });
  it('knows currencies without cents', () => { expect(units('JPY')).toBe(1); expect(units('USD')).toBe(100); });
  it('charges delivery, drops it over the threshold and enforces the minimum', () => {
    const zone = ZONES[0]!; expect(price({ mode: 'delivery', zone }).totals.total).toBe(1290 + 299); expect(price({ mode: 'delivery', zone, lines: [{ ...king, qty: 4 }] }).totals.delivery).toBe(0); expect(price({ mode: 'delivery', zone: ZONES[1]! }).problems[0]!.code).toBe('minimum');
  });
});
describe('offers', () => {
  it('never uses more than one, and keeps the bigger saving', () => { const q = price({ automatic: [promo({ id: 'a', value: 20 }), promo({ id: 'b', value: 10 })], coded: promo({ id: 'c', code: 'TEN', value: 10 }) }); expect(q.totals.discount).toBe(258); expect(q.offer!.id).toBe('a'); expect(q.notes).toHaveLength(1); });
  it('lets a better code replace the automatic deal', () => expect(price({ automatic: [promo({ id: 'a', value: 5 })], coded: promo({ id: 'c', code: 'TEN', value: 10 }) }).offer!.code).toBe('TEN'));
  it('leaves combos out unless told otherwise', () => { expect(price({ lines: [combo, king], coded: promo({ code: 'X' }) }).totals.discount).toBe(129); expect(price({ lines: [combo], coded: promo({ code: 'X' }) }).problems[0]!.code).toBe('promo'); expect(price({ lines: [combo], coded: promo({ code: 'X', feasts: true }) }).totals.discount).toBe(159); });
  it('can’t take off more than the food costs', () => expect(price({ coded: promo({ code: 'BIG', kind: 'amount', value: 99999 }) }).totals.total).toBe(0));
  it('respects days, dates, minimum and mode', () => {
    expect(price({ automatic: [promo({ days: [2] })] }).totals.discount).toBe(0); expect(price({ automatic: [promo({ days: [3] })] }).totals.discount).toBe(129); expect(price({ coded: promo({ code: 'X', endsAt: '2027-01-01T00:00:00Z' }) }).problems[0]!.message).toContain('isn’t running');
    expect(price({ coded: promo({ code: 'X', minimum: 5000 }) }).problems[0]!.message).toContain('$50.00'); expect(price({ coded: promo({ code: 'X', modes: ['delivery'] }) }).problems[0]!.message).toContain('delivery');
  });
  it('spends points only when the reward is used', () => {
    const reward = plain.loyalty.rewards[0]!; expect(price({ reward, points: 499 }).problems[0]!.code).toBe('reward'); expect(price({ reward, points: 500 }).offer).toMatchObject({ type: 'reward', amount: 500, points: 500 }); const q = price({ reward, points: 500, automatic: [promo({ value: 50 })] }); expect(q.offer!.points).toBe(0); expect(q.notes[0]).toContain('untouched');
  });
  it('earns points on food paid for, not on delivery', () => { expect(price({ mode: 'delivery', zone: ZONES[0]! }).earns).toBe(129); const free = promo({ code: 'F', kind: 'free_delivery', value: 0 }); const q = price({ mode: 'delivery', zone: ZONES[0]!, coded: free }); expect([q.totals.discount, q.earns]).toEqual([299, 129]); });
});
describe('hours', () => {
  const s = { ...SAMPLE_SETTINGS, timeZone: 'America/New_York' };
  it('reads the wall clock, across clock changes', () => { expect(toInstant('2027-03-14', '11:00', 'America/New_York').toISOString()).toBe('2027-03-14T15:00:00.000Z'); expect(toInstant('2027-01-06', '11:00', 'America/New_York').toISOString()).toBe('2027-01-06T16:00:00.000Z'); expect(localParts(new Date('2027-01-06T03:00:00Z'), 'America/New_York')).toMatchObject({ date: '2027-01-05', day: 2 }); });
  it('stays open past midnight on Friday', () => { expect(openNow(toInstant('2027-01-09', '00:30', s.timeZone), s)).toBeTruthy(); expect(openNow(toInstant('2027-01-08', '00:30', s.timeZone), s)).toBeNull(); });
  it('closes on holidays', () => expect(openNow(toInstant('2027-01-06', '12:00', s.timeZone), { ...s, closures: ['2027-01-06'] })).toBeNull());
  it('offers no time sooner than the kitchen can manage, and marks full ones', () => {
    const now = toInstant('2027-01-06', '12:05', s.timeZone), t = timeSlots(now, 25, s); expect(t.asap).toBe(toInstant('2027-01-06', '12:30', s.timeZone).toISOString()); expect(t.days[0]!.slots[0]!.at).toBe(toInstant('2027-01-06', '12:30', s.timeZone).toISOString()); expect(t.days.map((d) => d.date)).toEqual(['2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09']); expect(timeSlots(now, 25, s, () => 8)).toEqual({ asap: null, days: [] });
  });
  it('offers tomorrow after closing, and never "now"', () => { const t = timeSlots(toInstant('2027-01-06', '22:50', s.timeZone), 25, s); expect(t.asap).toBeNull(); expect(t.days[0]!.date).toBe('2027-01-07'); expect(t.days[0]!.slots[0]!.at).toBe(toInstant('2027-01-07', '11:30', s.timeZone).toISOString()); });
  it('joins equal days', () => { expect(hoursList(s)).toEqual([{ days: 'Monday to Thursday', hours: '11:00 to 23:00', indexes: [1, 2, 3, 4] }, { days: 'Friday to Saturday', hours: '11:00 to 01:00', indexes: [5, 6] }, { days: 'Sunday', hours: '11:00 to 23:00', indexes: [0] }]); expect(addDays('2027-02-28', 1)).toBe('2027-03-01'); });
});
describe('the sample menu', () => {
  it('is complete, valid and marked as a sample', () => {
    const ids = new Set(PRODUCTS.map((p) => p.id)), groups = new Set(MENU.groups.map((g) => g.id)); expect(ids.size).toBe(PRODUCTS.length);
    for (const { photo, id: _, kingdom: _k, ...p } of PRODUCTS) { expect(p.sample).toBe(true); expect(productInput.safeParse({ ...p, photoAlt: photo?.alt ?? '' }).error).toBeUndefined(); for (const g of p.groups) expect(groups).toContain(g); for (const x of [...p.pairs, ...p.slots.flatMap((s) => s.choices.map((c) => c.product))]) expect(ids).toContain(x); }
  });
  it('starts every item in a state that can be ordered', () => { for (const p of PRODUCTS) expect(price({ lines: [{ product: p.id, options: presets(p, MENU), slots: firstSlots(p, MENU, '2027-01-06'), qty: 1, note: '' }] }).problems, p.name).toEqual([]); });
  it('never charges more for a combo than for its parts, whatever is chosen', () => { for (const p of PRODUCTS.filter((x) => x.slots.length)) { const saving = p.slots.reduce((n, s) => n + Math.min(...s.choices.map((c) => PRODUCTS.find((x) => x.id === c.product)!.price - c.extra)), 0) - p.price; expect(saving, p.name).toBeGreaterThan(0); } });
  it('counts allergens from options and combo parts', () => { expect(allergensOf({ ...king, options: ['single', 'lettuce'] }, MENU)).not.toContain('gluten'); expect(allergensOf(king, MENU)).toContain('gluten'); expect(allergensOf({ ...combo, slots: { ...combo.slots, burger: 'garden-king' } }, MENU)).toContain('soy'); });
});
it('settings start closed and valid', () => { expect(settingsInput.safeParse(DEFAULT_SETTINGS).error).toBeUndefined(); expect(settingsInput.safeParse(SAMPLE_SETTINGS).error).toBeUndefined(); expect(DEFAULT_SETTINGS.ordering.on).toBe(false); });
it('matches postcodes loosely', () => { const z = { ...ZONES[0]!, postcodes: ['SW1', '902'] }; expect(inZone(z, 'sw1a 1aa')).toBe(true); expect(inZone(z, '90210')).toBe(true); expect(inZone(z, 'E1 6AN')).toBe(false); });
it('moves orders one step at a time', () => { expect(nextStatus('ready', 'pickup')).toBe('completed'); expect(nextStatus('ready', 'delivery')).toBe('on_the_way'); expect(nextStatus('completed', 'pickup')).toBeNull(); });

describe('allergens', () => {
  it('counts the bun a burger comes in when it is part of a combo', () => { const a = allergensOf(combo, MENU); for (const x of allergensOf({ product: 'the-king', options: presets(PRODUCTS.find((p) => p.id === 'the-king')!, MENU), slots: {} }, MENU)) expect(a).toContain(x); expect(a).toContain('gluten'); });
  it('lists gluten for every sample dish that names a bun, crumb, breading or batter', () => { for (const p of PRODUCTS) if (/bun|brioche|crumb|bread|batter/i.test(p.ingredients.join(' '))) expect(allergensOf({ product: p.id, options: presets(p, MENU), slots: {} }, MENU), p.id).toContain('gluten'); });
  it('lists sesame for every sample dish that names it', () => { for (const p of PRODUCTS) if (/sesame/i.test(p.ingredients.join(' '))) expect(allergensOf({ product: p.id, options: presets(p, MENU), slots: {} }, MENU), p.id).toContain('sesame'); });
});
