'use client';
import { useState } from 'react';
import { apart, priceLine, sellable } from '../lib/pricing.ts';
import { starter, useShop } from '../lib/shop.tsx';
import type { Product } from '../lib/types.ts';
import { Arrow, Check, Plus } from './icons.tsx';
import { Pic } from './pic.tsx';

export function CopyCode({ code }: { code: string }) {
  const [done, setDone] = useState(false);
  return <><code>{code}</code><button className="btn black small" onClick={() => navigator.clipboard?.writeText(code).then(() => { setDone(true); setTimeout(() => setDone(false), 2000); }, () => {})} aria-label={`Copy code ${code}`}>{done ? <><Check />Copied</> : 'Copy code'}</button></>;
}
/** The combo everyone can put together without leaving the homepage. */
export function ComboBuilder({ product: p }: { product: Product }) {
  const { shop, today, byId, m, add, setCart } = useShop(), [slots, setSlots] = useState(() => starter(p, shop, today).slots), l = { product: p.id, options: [], slots, qty: 1, note: '' }, { line, problems } = priceLine(l, shop.menu, today), saving = apart(p, slots, shop.menu) - line.unit;
  return (
    <>
      <div className="combo">{p.slots.map((s) => {
        const can = s.choices.filter((c) => { const q = byId(c.product); return q && sellable(q, today); }), i = Math.max(0, can.findIndex((c) => c.product === slots[s.id])), now = byId(can[i]?.product ?? ''), turn = (d: number) => setSlots({ ...slots, [s.id]: can[(i + d + can.length) % can.length]!.product });
        return <div key={s.id} className="part" role="group" aria-label={s.label}><Pic photo={now?.photo ?? null} sizes="(min-width: 760px) 30vw, 40vw" alt="" /><div className="swap"><button className="round" onClick={() => turn(-1)} aria-label={`Previous ${s.label.toLowerCase()}`}><Arrow style={{ rotate: '180deg' }} /></button><strong aria-live="polite">{now?.name}</strong><button className="round" onClick={() => turn(1)} aria-label={`Next ${s.label.toLowerCase()}`}><Arrow /></button></div></div>;
      })}</div>
      <div className="combo-sum"><p className="num"><span className="roar h2">{m(line.unit)}</span>{saving > 0 && <> <span className="was">{m(line.unit + saving)}</span> <strong>You keep {m(saving)}.</strong></>}</p><button className="btn black big" disabled={problems.length > 0} onClick={() => { add(l); setCart(true); }}><Plus />Add this combo</button></div>
    </>
  );
}
