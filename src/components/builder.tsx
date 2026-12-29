'use client';
import { useState } from 'react';
import { allergensOf, apart, MAX_QTY, priceLine, sellable } from '../lib/pricing.ts';
import { starter, useShop, type Line } from '../lib/shop.tsx';
import type { Group, LineInput, Product } from '../lib/types.ts';
import { Minus, Plus } from './icons.tsx';
import { Pic } from './pic.tsx';

export function Stepper({ value, set, label, min = 1 }: { value: number; set: (n: number) => void; label: string; min?: number }) {
  return <div className="step" role="group" aria-label={label}><button type="button" onClick={() => set(value - 1)} disabled={value <= min} aria-label="One fewer"><Minus /></button><output className="num" aria-live="polite">{value}</output><button type="button" onClick={() => set(value + 1)} disabled={value >= MAX_QTY} aria-label="One more"><Plus /></button></div>;
}
const extra = (n: number, m: (c: number) => string) => (n > 0 ? `+${m(n)}` : '');

/** Every choice for one dish, with a price that follows. The server works the price out again when the order is placed. */
export function Builder({ product: p, line, done, level = 2 }: { product: Product; line?: Line; done?: () => void; level?: 2 | 3 }) {
  const { shop, m, today, add, change, byId, setCart, say } = useShop(), [l, setL] = useState<LineInput>(() => line ?? starter(p, shop, today)), H = level === 2 ? 'h2' : 'h3';
  const { line: priced, problems } = priceLine(l, shop.menu, today), allergens = allergensOf(l, shop.menu), gone = !sellable(p, today), saving = p.slots.length ? apart(p, l.slots, shop.menu) - priced.unit : 0;
  const pick = (g: Group, id: string | null, on = true) => setL((x) => { const rest = x.options.filter((o) => (g.max === 1 ? !g.options.some((y) => y.id === o) : o !== id)); return { ...x, options: id && on ? [...rest, id] : rest }; });
  const save = () => { if (line) { change(line.key, { options: l.options, slots: l.slots, qty: l.qty, note: l.note }); say('Changed'); } else add(l); done?.(); if (!line && !done) setCart(true); };
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!problems.length) save(); }}>
      {p.slots.map((s) => (
        <fieldset key={s.id} className="pick"><legend><b>{s.label}</b></legend><div className="opts">{s.choices.map((c) => { const q = byId(c.product); return q && <label key={c.product} className="opt pictured"><input type="radio" name={`slot-${s.id}`} checked={l.slots[s.id] === c.product} disabled={!sellable(q, today)} onChange={() => setL({ ...l, slots: { ...l.slots, [s.id]: c.product } })} /><Pic photo={q.photo} sizes="66px" alt="" /><span>{q.name}</span><span className="num">{extra(c.extra, m)}</span></label>; })}</div></fieldset>
      ))}
      {p.groups.map((id) => {
        const g = shop.menu.groups.find((x) => x.id === id); if (!g) return null;
        const chosen = g.options.filter((o) => l.options.includes(o.id)).length, single = g.max === 1;
        return (
          <fieldset key={id} className="pick"><legend><b>{g.name}</b><span>{g.hint || (g.min ? 'Required' : '')}</span></legend>
            <div className="opts">
              {single && g.min === 0 && <label className="opt"><input type="radio" name={id} checked={!chosen} onChange={() => pick(g, null)} /><span>No thanks</span></label>}
              {g.options.map((o) => { const on = l.options.includes(o.id); return <label key={o.id} className="opt"><input type={single ? 'radio' : 'checkbox'} name={id} checked={on} disabled={!o.available || (!single && !on && chosen >= g.max)} onChange={(e) => pick(g, o.id, e.target.checked)} /><span>{o.name}</span><span className="num">{o.available ? extra(o.price, m) : 'Sold out'}</span></label>; })}
            </div>
          </fieldset>
        );
      })}
      <label className="field" style={{ marginTop: 26 }}><span>Anything we should know?</span><input className="input" value={l.note} maxLength={140} placeholder="No pickles, cut in half" onChange={(e) => setL({ ...l, note: e.target.value })} /></label>
      <H className="vh">Contains</H>
      <p style={{ marginTop: 20 }} className="small"><strong>{allergens.length ? `Contains ${new Intl.ListFormat('en').format(allergens)}.` : 'No listed allergens.'}</strong> {p.sample ? 'Sample information. Don’t rely on it for an allergy.' : 'Everything is made in one kitchen, so traces are possible.'}</p>
      {saving > 0 && <p style={{ marginTop: 8 }}><strong>{m(saving)} less than buying it apart.</strong></p>}
      <div className="addbar"><Stepper value={l.qty} set={(qty) => setL({ ...l, qty })} label="How many" /><button className="btn red big" disabled={gone || problems.length > 0}><span>{gone ? 'Sold out' : problems.length ? problems[0] : line ? 'Save changes' : 'Add to order'}</span>{!gone && !problems.length && <span className="num">{m(priced.total)}</span>}</button></div>
    </form>
  );
}
