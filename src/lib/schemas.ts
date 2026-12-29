// What the server accepts. Forms rely on these messages, so they are written for people.
import { z } from 'zod';
import { ALLERGENS, DIETS, KINGDOMS, MODES, PAYMENTS, PRODUCT_STATUS, PROMO_KINDS, ROLES } from './options.ts';
import { MAX_LINES, MAX_QTY } from './pricing.ts';

const text = (max: number, need?: string) => { const s = z.string().trim().max(max, `Keep this under ${max} characters`); return need ? s.min(1, need) : s.default(''); };
const cents = z.number('Enter a price').int().min(0, 'Prices can’t be negative').max(10_000_000);
const ref = z.string().min(1).max(80);
const slug = z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lower-case letters, numbers and hyphens').max(80);
const day = z.iso.date('Choose a date');
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use a time such as 11:00');
export const email = z.string().trim().toLowerCase().pipe(z.email('Enter an email address such as name@example.com').max(200));
export const password = z.string().min(10, 'Use at least 10 characters').max(200);
const phone = z.string().trim().regex(/^[+()\d\s.-]{6,30}$/, 'Enter a phone number we can reach you on');

export const credentials = z.object({ email, password: z.string().min(1, 'Enter your password').max(200) });
export const registration = z.object({ name: text(80, 'Enter your name'), email, password, phone: phone.or(z.literal('')).default(''), referral: z.string().trim().toUpperCase().max(20).default(''), news: z.boolean().default(false) });
export const profile = z.object({ name: text(80, 'Enter your name'), phone: phone.or(z.literal('')), birthday: day.nullable(), news: z.boolean() });

export const line = z.object({ product: ref, options: z.array(ref).max(40).default([]), slots: z.record(ref, ref).default({}), qty: z.number().int().min(1, 'Choose at least one').max(MAX_QTY, `We can take up to ${MAX_QTY} of one item online`), note: text(140) });
const address = z.object({ street: text(120, 'Enter your street and number'), unit: text(60), city: text(80, 'Enter your town or city'), postcode: text(16), instructions: text(240) });
export const savedAddress = address.extend({ label: text(40, 'Name this address, such as Home'), zone: text(80) });
const basket = z.object({ lines: z.array(line).max(MAX_LINES, 'That is a very big order. Please call us instead.'), mode: z.enum(MODES), zone: ref.nullable().default(null), code: z.string().trim().toUpperCase().max(40).default(''), reward: ref.nullable().default(null) });
export const quoteInput = basket;
export const orderInput = basket.extend({
  requestKey: z.uuid(), name: text(80, 'Enter your name'), email, phone, address: address.nullable().default(null), at: z.iso.datetime().nullable().default(null), note: text(300), payment: z.enum(PAYMENTS), expected: cents,
}).superRefine((o, c) => { if (o.mode === 'delivery') { if (!o.zone) c.addIssue({ code: 'custom', path: ['zone'], message: 'Choose your delivery area' }); if (!o.address) c.addIssue({ code: 'custom', path: ['address.street'], message: 'Enter your address' }); } });
export type OrderInput = z.infer<typeof orderInput>;
export const reviewInput = z.object({ rating: z.number().int().min(1, 'Choose a rating').max(5), body: text(600, 'Write a few words'), name: text(60, 'Enter the name to show') });

// Administration
const optionIn = z.object({ id: ref, name: text(80, 'Name every option'), price: cents, available: z.boolean(), preset: z.boolean(), allergens: z.array(z.enum(ALLERGENS)) });
export const groupInput = z.object({ name: text(80, 'Enter a name'), hint: text(140), min: z.number().int().min(0).max(20), max: z.number().int().min(1).max(20), options: z.array(optionIn).min(1, 'Add at least one option').max(40), position: z.number().int().default(0) })
  .refine((g) => g.min <= g.max, { path: ['max'], message: 'The most must be at least the fewest' }).refine((g) => g.options.length >= g.min, { path: ['options'], message: 'There are fewer options than customers must choose' })
  .refine((g) => new Set(g.options.map((o) => o.id)).size === g.options.length, { path: ['options'], message: 'Two options share an ID' });
export const categoryInput = z.object({ slug, kingdom: z.enum(KINGDOMS), name: text(80, 'Enter a name'), blurb: text(240), position: z.number().int().default(0) });
export const productInput = z.object({
  slug, name: text(80, 'Enter a name'), tagline: text(120), description: text(1200), category: ref, price: cents, ingredients: z.array(text(80, 'Remove empty ingredients')).max(40), allergens: z.array(z.enum(ALLERGENS)), diets: z.array(z.enum(DIETS)),
  facts: z.array(z.object({ label: text(40, 'Name every detail'), value: text(120, 'Fill in every detail') })).max(12), nutrition: z.object({ kcal: z.number().min(0).max(20000), protein: z.number().min(0).max(1000), carbs: z.number().min(0).max(2000), fat: z.number().min(0).max(1000), salt: z.number().min(0).max(200) }).nullable(),
  status: z.enum(PRODUCT_STATUS), bestseller: z.boolean(), signature: z.boolean(), limitedUntil: day.nullable(), groups: z.array(ref).max(12), slots: z.array(z.object({ id: ref, label: text(60, 'Name every part of the combo'), choices: z.array(z.object({ product: ref, extra: cents })).min(1, 'Every part of a combo needs at least one choice').max(40) })).max(12),
  pairs: z.array(ref).max(6), position: z.number().int(), sample: z.boolean(), photoAlt: text(200),
});
export const promoInput = z.object({
  name: text(80, 'Enter a name'), blurb: text(200), code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,24}$/, 'Use 3 to 24 letters and numbers').nullable(), kind: z.enum(PROMO_KINDS), value: z.number().int().min(0).max(10_000_000), minimum: cents, kingdoms: z.array(z.enum(KINGDOMS)), feasts: z.boolean(), modes: z.array(z.enum(MODES)), days: z.array(z.number().int().min(0).max(6)),
  startsAt: z.iso.datetime().nullable(), endsAt: z.iso.datetime().nullable(), maxUses: z.number().int().min(1).nullable(), perCustomer: z.number().int().min(1).nullable(), firstOrder: z.boolean(), active: z.boolean(), featured: z.boolean(),
}).refine((p) => p.kind !== 'percent' || (p.value >= 1 && p.value <= 100), { path: ['value'], message: 'Use 1 to 100 percent' }).refine((p) => p.kind !== 'amount' || p.value > 0, { path: ['value'], message: 'Enter the amount to take off' }).refine((p) => !p.startsAt || !p.endsAt || p.startsAt < p.endsAt, { path: ['endsAt'], message: 'It must end after it starts' });
export const zoneInput = z.object({ name: text(80, 'Enter a name'), fee: cents, minimum: cents, freeOver: cents.nullable(), postcodes: z.array(text(16, 'Remove empty postcodes')).max(200), minutes: z.number().int().min(0).max(300), active: z.boolean(), position: z.number().int().default(0) });
export const staffInput = z.object({ name: text(80, 'Enter a name'), email, password, role: z.enum(ROLES).exclude(['customer']) });

const url = z.union([z.literal(''), z.url({ protocol: /^https$/, message: 'Use a full address that starts with https://' })]);
const zoneName = z.string().refine((s) => { try { new Intl.DateTimeFormat('en', { timeZone: s }); return true; } catch { return false; } }, 'Use a name such as Europe/Paris');
const currency = z.string().trim().toUpperCase().refine((s) => { try { new Intl.NumberFormat('en', { style: 'currency', currency: s }); return /^[A-Z]{3}$/.test(s); } catch { return false; } }, 'Use a three-letter code such as USD');
const locale = z.string().trim().refine((s) => { try { return Intl.getCanonicalLocales(s).length === 1; } catch { return false; } }, 'Use a code such as en-US');
export const settingsInput = z.object({
  currency, locale, timeZone: zoneName, tax: z.object({ name: text(30, 'Name the tax'), rate: z.number().min(0).max(50), included: z.boolean() }),
  contact: z.object({ phone: phone.or(z.literal('')), email: email.or(z.literal('')), street: text(120), city: text(80), region: text(80), postcode: text(16), country: text(80), mapUrl: url }),
  social: z.object({ instagram: url, tiktok: url, facebook: url, x: url, youtube: url }), hours: z.array(z.array(z.object({ open: time, close: time })).max(3)).length(7), closures: z.array(day).max(100),
  ordering: z.object({ on: z.boolean(), message: text(200), pickup: z.boolean(), delivery: z.boolean(), payOnHandover: z.boolean(), payOnline: z.boolean(), prepMinutes: z.number().int().min(0).max(240), slotMinutes: z.number().int().min(5).max(120), perSlot: z.number().int().min(1).max(500), daysAhead: z.number().int().min(0).max(14) }),
  loyalty: z.object({ on: z.boolean(), pointsPerUnit: z.number().min(0).max(1000), rewards: z.array(z.object({ id: ref, name: text(80, 'Name every reward'), points: z.number().int().min(1), amount: cents })).max(10), birthdayPoints: z.number().int().min(0).max(100000), referralPoints: z.number().int().min(0).max(100000) }),
});
