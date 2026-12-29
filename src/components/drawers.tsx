'use client';
import { useRouter } from 'next/navigation';
import { priceLine } from '../lib/pricing.ts';
import { useShop, type Line } from '../lib/shop.tsx';
import type { Quote } from '../lib/types.ts';
import { Builder, Stepper } from './builder.tsx';
import { AddButton } from './card.tsx';
import { Dialog } from './dialog.tsx';
import { Arrow, Close } from './icons.tsx';
import { Kong } from './kong.tsx';
import { Pic } from './pic.tsx';

export function Sums({ q, delivery }: { q: Quote; delivery?: boolean }) {
  const { m } = useShop(), t = q.totals;
  return (
    <dl className="sums num">
      <div><dt>Food</dt><dd>{m(t.subtotal)}</dd></div>
      {delivery && <div><dt>Delivery</dt><dd>{t.delivery ? m(t.delivery) : 'Free'}</dd></div>}
      {q.offer && <div><dt>{q.offer.name}{q.offer.code ? ` (${q.offer.code})` : ''}</dt><dd>−{m(t.discount)}</dd></div>}
      {t.taxRate > 0 && <div><dt>{t.taxIncluded ? `Includes ${t.taxName.toLowerCase()}` : t.taxName}</dt><dd>{m(t.tax)}</dd></div>}
      <div className="total"><dt>Total</dt><dd>{m(t.total)}</dd></div>
    </dl>
  );
}
function CartLine({ l }: { l: Line }) {
  const { shop, today, m, byId, change, remove, setSheet, setCart } = useShop(), p = byId(l.product), { line, problems } = priceLine(l, shop.menu, today);
  return (
    <li>
      <Pic photo={p?.photo ?? null} sizes="84px" alt="" />
      <div>
        <h3>{line.name}</h3>
        <p className="parts">{line.parts.map((x) => x.label).join(', ')}{l.note && <><br />“{l.note}”</>}</p>
        {problems.map((x) => <p key={x} className="err">{x}</p>)}
        <div className="foot"><Stepper value={l.qty} set={(qty) => change(l.key, { qty })} label={`How many ${line.name}`} /><strong className="num">{m(line.total)}</strong></div>
        <div className="row small">{p && (p.groups.length > 0 || p.slots.length > 0) && <button className="link" onClick={() => { setCart(false); setSheet({ product: p, line: l }); }}>Change</button>}<button className="link" onClick={() => remove(l.key)}>Remove<span className="vh"> {line.name}</span></button></div>
      </div>
    </li>
  );
}
export function Drawers() {
  const { lines, cartOpen, setCart, sheet, setSheet, price, said, shop, byId, ready, today } = useShop(), router = useRouter();
  const inCart = new Set(lines.map((l) => l.product)), pairs = [...new Set(lines.flatMap((l) => byId(l.product)?.pairs ?? []))].map(byId).filter((p) => p && !inCart.has(p.id) && p.status === 'available' && (!p.limitedUntil || p.limitedUntil >= today)).slice(0, 2);
  const go = (href: string) => { setCart(false); router.push(href); }, o = shop.settings.ordering;
  return (
    <>
      <Dialog open={cartOpen} onClose={() => setCart(false)} className="drawer" label="Your order">
        <header><h2>Your order</h2><button className="round quiet" onClick={() => setCart(false)} aria-label="Close your order"><Close /></button></header>
        <div className="body">
          {ready && !lines.length ? <div className="empty"><Kong mood="hungry" /><p className="lede">Nothing in here yet. Kong is worried about you.</p><button className="btn" onClick={() => go('/menu/')}>Find something big</button></div>
            : <ul className="lines">{lines.map((l) => <CartLine key={l.key} l={l} />)}</ul>}
          {pairs.length > 0 && <section style={{ marginTop: 18 }}><h3 className="legend" style={{ marginBottom: 10 }}>Goes well with it</h3><ul className="quick">{pairs.map((p) => p && <li key={p.id} style={{ background: 'var(--char)' }}><span style={{ flex: 1, fontWeight: 800 }}>{p.name}</span><AddButton product={p} /></li>)}</ul></section>}
        </div>
        {lines.length > 0 && <footer><Sums q={price} />{price.notes.map((n) => <p key={n} className="small">{n}</p>)}{!o.on && <p className="alert">{o.message || 'We aren’t taking online orders right now.'}</p>}<button className="btn red big wide" onClick={() => go('/checkout/')}>Go to checkout<Arrow /></button></footer>}
      </Dialog>
      <Dialog open={!!sheet} onClose={() => setSheet(null)} className="sheet" label={sheet ? sheet.product.name : 'Choose options'}>
        {sheet && <><header><h2>{sheet.product.name}</h2><button className="round quiet" onClick={() => setSheet(null)} aria-label="Close"><Close /></button></header><div className="body"><p className="dim" style={{ marginBottom: 20 }}>{sheet.product.description}</p><Builder key={sheet.line?.key ?? sheet.product.id} product={sheet.product} line={sheet.line} done={() => setSheet(null)} level={3} /></div></>}
      </Dialog>
      <div aria-live="polite" role="status">{said && !cartOpen && !sheet && <p className="toast"><Kong mood="wink" />{said}</p>}</div>
    </>
  );
}
