'use client';
import Link from 'next/link';
import { hrefOf } from '../lib/look.ts';
import { sellable } from '../lib/pricing.ts';
import { plain, starter, useShop } from '../lib/shop.tsx';
import type { Product } from '../lib/types.ts';
import { Plus } from './icons.tsx';
import { Pic } from './pic.tsx';

/** One tap adds a dish with nothing to choose; anything else opens its choices. */
export function AddButton({ product: p }: { product: Product }) {
  const { add, setSheet, shop, today } = useShop(), ok = sellable(p, today);
  return ok ? <button className="round" onClick={() => (plain(p) ? add(starter(p, shop, today)) : setSheet({ product: p }))} aria-label={plain(p) ? `Add ${p.name}` : `Choose options for ${p.name}`}><Plus /></button> : null;
}
export function Card({ product: p, sizes = '(min-width: 1200px) 340px, (min-width: 700px) 45vw, 92vw', level = 3, eager }: { product: Product; sizes?: string; level?: 3 | 4; eager?: boolean }) {
  const { m, today } = useShop(), ok = sellable(p, today), H = level === 3 ? 'h3' : 'h4';
  return (
    <article className={`card rise ${ok ? '' : 'out'}`}>
      <div className={`pic ${p.photo && !p.photo.cut ? 'plain' : ''}`}><Pic photo={p.photo} sizes={sizes} alt="" eager={eager} /></div>
      <H className="h-card"><Link href={hrefOf(p)}>{p.name}</Link></H>
      <p>{p.tagline}</p>
      <div className="foot"><span className="price num">{m(p.price)}</span><span className="tags">{!ok && <span className="tag quiet">Sold out</span>}{p.limitedUntil && ok && <span className="tag red">Limited</span>}{p.diets.filter((d) => d !== 'vegetarian' || !p.diets.includes('vegan')).map((d) => <span key={d} className="tag quiet">{d[0]!.toUpperCase() + d.slice(1)}</span>)}</span><AddButton product={p} /></div>
    </article>
  );
}
