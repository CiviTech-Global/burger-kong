'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api } from './api.ts';
import { localParts } from './hours.ts';
import { money } from './money.ts';
import { firstSlots, MAX_LINES, MAX_QTY, presets, quote } from './pricing.ts';
import { LIVE } from './site.ts';
import type { LineInput, Me, Product, Quote, Shop } from './types.ts';

export interface Line extends LineInput { key: string }
interface Store {
  shop: Shop; m: (cents: number) => string; today: string; byId: (id: string) => Product | undefined;
  lines: Line[]; ready: boolean; count: number; price: Quote; add: (l: LineInput) => void; change: (key: string, l: Partial<LineInput>) => void; remove: (key: string) => void; clear: () => void; replace: (l: LineInput[]) => void;
  cartOpen: boolean; setCart: (open: boolean) => void; sheet: { product: Product; line?: Line } | null; setSheet: (s: { product: Product; line?: Line } | null) => void;
  me: Me | null | undefined; setMe: (m: Me | null) => void; say: (text: string) => void; said: string;
}
const Context = createContext<Store | null>(null);
export const useShop = () => useContext(Context)!;
const KEY = 'kong.cart.1';
const same = (a: LineInput, b: LineInput) => a.product === b.product && a.note === b.note && [...a.options].sort().join() === [...b.options].sort().join() && JSON.stringify(Object.entries(a.slots).sort()) === JSON.stringify(Object.entries(b.slots).sort());
const clean = (x: unknown): Line[] => (Array.isArray(x) ? x : []).filter((l) => l && typeof l.product === 'string' && Array.isArray(l.options) && l.slots && typeof l.slots === 'object' && Number.isInteger(l.qty) && l.qty > 0).slice(0, MAX_LINES).map((l) => ({ key: String(l.key ?? crypto.randomUUID()), product: l.product, options: l.options.map(String), slots: l.slots, qty: Math.min(MAX_QTY, l.qty), note: String(l.note ?? '').slice(0, 140) }));

export function ShopProvider({ shop, children }: { shop: Shop; children: ReactNode }) {
  const [lines, setLines] = useState<Line[]>([]), [ready, setReady] = useState(false), [cartOpen, setCart] = useState(false), [sheet, setSheet] = useState<Store['sheet']>(null), [me, setMe] = useState<Me | null | undefined>(undefined), [said, setSaid] = useState(''), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const load = useCallback(() => { try { setLines(clean(JSON.parse(localStorage.getItem(KEY) ?? '[]'))); } catch { setLines([]); } }, []);
  useEffect(() => { load(); setReady(true); const h = (e: StorageEvent) => { if (e.key === KEY) load(); }; addEventListener('storage', h); return () => removeEventListener('storage', h); }, [load]);
  useEffect(() => { if (ready) try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* private mode: the cart lasts as long as the page */ } }, [lines, ready]);
  useEffect(() => { if (LIVE) api<{ user: Me | null }>('/me').then((r) => setMe(r.user), () => setMe(null)); else setMe(null); }, []);
  const say = useCallback((text: string) => { clearTimeout(timer.current); setSaid(text); timer.current = setTimeout(() => setSaid(''), 3200); }, []);
  const byId = useCallback((id: string) => shop.menu.products.find((p) => p.id === id), [shop]);
  const now = new Date(), today = localParts(now, shop.settings.timeZone).date;
  const price = useMemo(() => quote({ lines, menu: shop.menu, settings: shop.settings, mode: 'pickup', zone: null, now: new Date(), automatic: shop.promos.filter((p) => !p.code), coded: null, reward: null, points: 0, signedIn: !!me }), [lines, shop, me]);
  const add = useCallback((l: LineInput) => { setLines((all) => { const i = all.findIndex((x) => same(x, l)); return i >= 0 ? all.map((x, n) => (n === i ? { ...x, qty: Math.min(MAX_QTY, x.qty + l.qty) } : x)) : [...all, { ...l, key: crypto.randomUUID() }].slice(0, MAX_LINES); }); say(`${byId(l.product)?.name ?? 'Item'} added`); }, [say, byId]);
  const value: Store = {
    shop, m: (c) => money(c, shop.settings), today, byId, lines, ready, count: lines.reduce((n, l) => n + l.qty, 0), price, add, change: (key, l) => setLines((all) => all.map((x) => (x.key === key ? { ...x, ...l } : x))), remove: (key) => setLines((all) => all.filter((x) => x.key !== key)), clear: () => setLines([]),
    replace: (l) => setLines(l.map((x) => ({ ...x, key: crypto.randomUUID() }))), cartOpen, setCart, sheet, setSheet, me, setMe, say, said,
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
/** The line a product starts as: every required choice already made. */
export const starter = (p: Product, shop: Shop, today: string): LineInput => ({ product: p.id, options: presets(p, shop.menu), slots: firstSlots(p, shop.menu, today), qty: 1, note: '' });
/** Whether there is anything to choose. If not, one tap adds it. */
export const plain = (p: Product) => !p.groups.length && p.slots.every((s) => s.choices.length === 1);
