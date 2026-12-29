import type { Allergen, Diet, Kingdom, Mode, OrderStatus, PaymentMethod, PaymentStatus, ProductStatus, PromoKind, Role } from './options.ts';

/** All money is a whole number of the currency's smallest unit (cents). */
export type Cents = number;
/** cut: the dish has been cut out of its background, so it can stand on any color. */
export interface Photo { src: string; widths: number[]; width: number; height: number; alt: string; cut?: boolean }
export interface Category { id: string; slug: string; kingdom: Kingdom; name: string; blurb: string; position: number }
export interface Option { id: string; name: string; price: Cents; available: boolean; preset: boolean; allergens: Allergen[] }
/** A choice the customer makes. min 1 means it is required; max 1 means one answer only. */
export interface Group { id: string; name: string; hint: string; min: number; max: number; options: Option[] }
/** One place in a combo, filled by one of the listed products. */
export interface Slot { id: string; label: string; choices: { product: string; extra: Cents }[] }
export interface Fact { label: string; value: string }
export interface Nutrition { kcal: number; protein: number; carbs: number; fat: number; salt: number }
export interface Product {
  id: string; slug: string; name: string; tagline: string; description: string; category: string; kingdom: Kingdom; price: Cents;
  photo: Photo | null; ingredients: string[]; allergens: Allergen[]; diets: Diet[]; facts: Fact[];
  /** Only ever filled with figures the restaurant has verified. */
  nutrition: Nutrition | null;
  status: ProductStatus; bestseller: boolean; signature: boolean; limitedUntil: string | null;
  groups: string[]; slots: Slot[]; pairs: string[]; position: number;
  /** Not yet approved by the restaurant: a placeholder name, recipe or price. */
  sample: boolean;
}
export interface Menu { categories: Category[]; products: Product[]; groups: Group[] }

export interface Promo {
  id: string; name: string; blurb: string; code: string | null; kind: PromoKind; /** percent: 1-100. amount: cents. */ value: number;
  minimum: Cents; kingdoms: Kingdom[]; /** Combos are already discounted, so they are left out unless this is set. */ feasts: boolean;
  modes: Mode[]; days: number[]; startsAt: string | null; endsAt: string | null; maxUses: number | null; perCustomer: number | null; firstOrder: boolean; active: boolean; featured: boolean;
}
export type PublicPromo = Pick<Promo, 'id' | 'name' | 'blurb' | 'code' | 'kind' | 'value' | 'minimum' | 'kingdoms' | 'feasts' | 'modes' | 'days' | 'startsAt' | 'endsAt' | 'firstOrder' | 'featured'>;

export interface Zone { id: string; name: string; fee: Cents; minimum: Cents; freeOver: Cents | null; postcodes: string[]; minutes: number; active: boolean; position: number }
export interface Reward { id: string; name: string; points: number; amount: Cents }
export interface Span { open: string; close: string }
export interface Settings {
  currency: string; locale: string; timeZone: string;
  tax: { name: string; rate: number; included: boolean };
  contact: { phone: string; email: string; street: string; city: string; region: string; postcode: string; country: string; mapUrl: string };
  social: { instagram: string; tiktok: string; facebook: string; x: string; youtube: string };
  /** Seven lists, Sunday first. An empty list means closed. A close at or before the open runs past midnight. */
  hours: Span[][]; closures: string[];
  ordering: { on: boolean; message: string; pickup: boolean; delivery: boolean; payOnHandover: boolean; payOnline: boolean; prepMinutes: number; slotMinutes: number; perSlot: number; daysAhead: number };
  loyalty: { on: boolean; pointsPerUnit: number; rewards: Reward[]; birthdayPoints: number; referralPoints: number };
}
/** What any visitor may know. */
export interface Shop { menu: Menu; promos: PublicPromo[]; zones: Zone[]; settings: Settings; onlinePayment: boolean; emails: boolean }

export interface LineInput { product: string; options: string[]; slots: Record<string, string>; qty: number; note: string }
export interface PricedLine { product: string; name: string; qty: number; unit: Cents; total: Cents; parts: { label: string; price: Cents }[]; note: string }
export interface AppliedOffer { type: 'promo' | 'reward'; id: string; name: string; code: string | null; amount: Cents; points: number }
export interface Totals { subtotal: Cents; discount: Cents; delivery: Cents; tax: Cents; taxIncluded: boolean; taxName: string; taxRate: number; total: Cents }
export interface Quote { lines: PricedLine[]; offer: AppliedOffer | null; totals: Totals; /** Things to put right before ordering. */ problems: Problem[]; notes: string[]; earns: number }
export interface Problem { code: string; message: string; line?: number }

export interface Address { street: string; unit: string; city: string; postcode: string; instructions: string }
export interface SavedAddress extends Address { id: string; label: string; zone: string }
export interface OrderEvent { status: OrderStatus; at: string; note: string }
export interface OrderView {
  id: string; number: number; token: string; status: OrderStatus; mode: Mode; dueAt: string; asap: boolean; createdAt: string;
  name: string; lines: PricedLine[]; input: LineInput[]; offer: AppliedOffer | null; totals: Totals; currency: string; payment: PaymentMethod; paymentStatus: PaymentStatus;
  address: Address | null; zone: string | null; note: string; events: OrderEvent[]; reviewed: boolean; favorite: boolean; earned: number;
}
export interface StaffOrder extends OrderView { email: string; phone: string }
export interface Me { id: string; email: string; name: string; phone: string; birthday: string | null; role: Role; points: number; referral: string; news: boolean }
export interface Review { id: string; name: string; rating: number; body: string; createdAt: string }
