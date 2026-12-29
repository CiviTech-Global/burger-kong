'use client';
import Link from 'next/link';
import { useDeferredValue, useEffect, useState, type CSSProperties } from 'react';
import { FLAG, hrefOf } from '../lib/look.ts';
import { ALLERGENS, KINGDOM_INFO, KINGDOMS, type Allergen, type Diet, type Kingdom } from '../lib/options.ts';
import { allergensOf } from '../lib/pricing.ts';
import { starter, useShop } from '../lib/shop.tsx';
import type { Product } from '../lib/types.ts';
import { Card } from './card.tsx';
import { Search } from './icons.tsx';
import { Kong } from './kong.tsx';

export function Tabs({ now }: { now?: Kingdom }) {
  const { shop } = useShop(), has = new Set(shop.menu.products.map((p) => p.kingdom)), [seen, setSeen] = useState<string>();
  useEffect(() => {
    if (now) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setSeen(e.target.id)), { rootMargin: '-30% 0px -65%' });
    document.querySelectorAll('section[data-kingdom]').forEach((s) => io.observe(s)); return () => io.disconnect();
  }, [now]);
  return <nav className="tabs" aria-label="Kingdoms">{now && <Link href="/menu/">Everything</Link>}{KINGDOMS.filter((k) => has.has(k)).map((k) => (now ? <Link key={k} href={`/menu/${k}/`} aria-current={k === now ? 'page' : undefined}>{KINGDOM_INFO[k].name}</Link> : <a key={k} href={`#${k}`} aria-current={seen === k ? 'true' : undefined}>{KINGDOM_INFO[k].name}</a>))}</nav>;
}
/** One kingdom's dishes, split by category when there is more than one. */
export function Kingdom({ kingdom: k, products, title = true }: { kingdom: Kingdom; products: Product[]; title?: boolean }) {
  const { shop, m } = useShop(), combo = shop.menu.products.find((p) => p.kingdom === 'feasts' && p.slots.length === 3 && p.bestseller), cats = shop.menu.categories.filter((c) => c.kingdom === k && products.some((p) => p.category === c.id)), minor = ['sides', 'drinks', 'desserts'].includes(k), split = k === 'burgers' || k === 'feasts';
  return (
    <section id={k} data-kingdom className={`band ${FLAG[k]}`} aria-labelledby={title ? `${k}-title` : undefined} aria-label={title ? undefined : KINGDOM_INFO[k].name}>
      {title && <div className="top" style={{ marginBottom: 0 }}><h2 id={`${k}-title`} className="roar h1">{KINGDOM_INFO[k].title}</h2><p className="lede">{KINGDOM_INFO[k].line}</p></div>}
      {split ? <div className="cats-box"><div className="cats">{cats.map((c) => { const mine = products.filter((p) => p.category === c.id); return <div key={c.id} className="cat" style={{ '--n': mine.length } as CSSProperties}><h3>{c.name}</h3>{c.blurb && <p>{c.blurb}</p>}<div className="cards">{mine.map((p) => <Card key={p.id} product={p} level={4} />)}</div></div>; })}{combo && k === 'burgers' && products.length > 4 && <div className="nudge"><Kong mood="wink" /><div className="stack"><h3 className="roar h3">Make it a combo</h3><p className="lede">{combo.tagline} {m(combo.price)}.</p><Link className="btn black" href={hrefOf(combo)}>Build a {combo.name}</Link></div></div>}</div></div> : <div className={`cards ${minor ? 'minor' : ''}`} style={{ marginTop: 44 }}>{products.map((p) => <Card key={p.id} product={p} />)}</div>}
    </section>
  );
}
export function MenuBrowser() {
  const { shop, today } = useShop(), [q, setQ] = useState(''), [diet, setDiet] = useState<Diet | ''>(''), [without, setWithout] = useState<Allergen | ''>(''), find = useDeferredValue(q).trim().toLowerCase();
  const all = shop.menu.products.filter((p) => p.status !== 'hidden'), list = all.filter((p) => (!find || find.split(/\s+/).every((w) => `${p.name} ${p.tagline} ${p.description} ${p.ingredients.join(' ')} ${shop.menu.categories.find((c) => c.id === p.category)?.name}`.toLowerCase().includes(w))) && (!diet || p.diets.includes(diet) || (diet === 'vegetarian' && p.diets.includes('vegan'))) && (!without || !allergensOf(starter(p, shop, today), shop.menu).includes(without)));
  const used = ALLERGENS.filter((a) => all.some((p) => allergensOf(starter(p, shop, today), shop.menu).includes(a))), narrowed = !!(find || diet || without), sample = all.some((p) => p.sample);
  return (
    <>
      <section className="on-black wrap menu-head">
        <h1 className="roar h2">What are you craving?</h1>
        <div className="find" role="search">
          <div className="search"><Search /><input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Bacon, spicy, pizza" aria-label="Search the menu" /></div>
          <select className="input" style={{ width: 'auto' }} aria-label="Show only" value={diet} onChange={(e) => setDiet(e.target.value as Diet | '')}><option value="">Everything</option><option value="vegetarian">Vegetarian</option><option value="vegan">Vegan</option><option value="spicy">Spicy</option></select>
          {used.length > 0 && <select className="input" style={{ width: 'auto' }} aria-label="Leave out an allergen" value={without} onChange={(e) => setWithout(e.target.value as Allergen | '')}><option value="">Any allergens</option>{used.map((a) => <option key={a} value={a}>No {a}</option>)}</select>}
          <p role="status" className="small">{narrowed ? `${list.length} ${list.length === 1 ? 'dish' : 'dishes'}` : ''}</p>
        </div>
        {without && <p className="alert" style={{ marginTop: 16, maxWidth: 720 }}>{sample ? 'These allergens are samples. Don’t rely on them for an allergy.' : 'This goes by each dish as it normally comes. Extras can change it, and everything is made in one kitchen, so traces are possible.'}</p>}
      </section>
      <Tabs />
      {list.length ? KINGDOMS.map((k) => { const ps = list.filter((p) => p.kingdom === k); return ps.length > 0 && <Kingdom key={k} kingdom={k} products={ps} />; }) : <section className="band on-black empty"><Kong mood="hungry" /><p className="lede">Nothing matches that. Kong is taking it personally.</p><button className="btn" onClick={() => { setQ(''); setDiet(''); setWithout(''); }}>Show everything</button></section>}
    </>
  );
}
