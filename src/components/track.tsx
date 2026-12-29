'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiFailure } from '../lib/api.ts';
import { showDay, showTime } from '../lib/hours.ts';
import { isFinal, STATUS_NAME, type OrderStatus } from '../lib/options.ts';
import { useShop } from '../lib/shop.tsx';
import type { OrderView } from '../lib/types.ts';
import { PAYING } from './checkout.tsx';
import { Sums } from './drawers.tsx';
import { Alert, Field, useSave } from './form.tsx';
import { Star } from './icons.tsx';
import { Kong, type Mood } from './kong.tsx';

const SAY: Record<OrderStatus, [string, Mood]> = { awaiting_payment: ['Waiting for your payment', 'hungry'], new: ['We have your order', 'grin'], accepted: ['The kitchen said yes', 'grin'], preparing: ['It’s on the grill', 'hungry'], ready: ['It’s ready', 'wink'], on_the_way: ['It’s on its way', 'wink'], completed: ['Enjoy every bite', 'grin'], cancelled: ['This order was cancelled', 'sleep'] };
export function Track({ token }: { token: string }) {
  const { shop, clear, replace, setCart } = useShop(), s = shop.settings, [o, setO] = useState<OrderView | null>(null), [gone, setGone] = useState(''), { busy, error, run } = useSave();
  const load = useCallback(() => api<OrderView>(`/orders/${token}`).then((r) => { setO(r); setGone(''); try { if (sessionStorage.getItem(PAYING) === token && r.paymentStatus === 'paid') { sessionStorage.removeItem(PAYING); clear(); } } catch { /* storage is off */ } }, (e: ApiFailure) => { if (e.status === 404) setGone(e.message); }), [token]); // eslint-disable-line react-hooks/exhaustive-deps
  const done = o && isFinal(o.status);
  useEffect(() => { void load(); if (done) return; const t = setInterval(() => { if (!document.hidden) void load(); }, 12_000), h = () => { if (!document.hidden) void load(); }; document.addEventListener('visibilitychange', h); return () => { clearInterval(t); document.removeEventListener('visibilitychange', h); }; }, [load, done]);
  if (gone) return <section className="band on-black lost"><Kong mood="sleep" /><h1 className="roar h2">We can’t find that order</h1><p className="lede">Check the link in your email, or contact us.</p><Link className="btn" href="/menu/">See the menu</Link></section>;
  if (!o) return <section className="band on-black" style={{ minHeight: '70vh' }}><p role="status" className="lede">Finding your order</p></section>;
  const [title, mood] = SAY[o.status], path: OrderStatus[] = ['new', 'accepted', 'preparing', 'ready', ...(o.mode === 'delivery' ? (['on_the_way'] as const) : []), 'completed'], now = path.indexOf(o.status), when = `${showDay(o.dueAt, s)}, ${showTime(o.dueAt, s)}`;
  const cancel = async () => { const r = await run(() => api<OrderView>(`/orders/${token}/cancel`, 'POST')); if (r) setO(r); else void load(); };
  return (
    <>
      <section className="band on-yellow two" style={{ paddingBlock: 'clamp(36px, 5vw, 72px)' }}><div className="stack" role="status"><p className="lede">Order <strong className="num">{o.number}</strong> for {o.name}</p><h1 className="roar h1">{title}</h1>{!done && <p className="lede">{o.status === 'awaiting_payment' ? 'As soon as Stripe confirms it, this page updates and the kitchen gets your order. If you closed the payment page, cancel here and try again.' : `${o.mode === 'pickup' ? 'Pick up' : 'Arrives'} ${o.asap ? 'around ' : ''}${when}`}</p>}</div><Kong mood={mood} className="track-kong" /></section>
      <section className="band on-black two top-align">
        <div className="stack wide">
          {now >= 0 && <ol className="track">{path.map((st, i) => { const e = o.events.find((x) => x.status === st); return <li key={st} className={`${i <= now ? 'done' : ''} ${i === now ? 'here' : ''}`} aria-current={i === now ? 'step' : undefined}><span>{STATUS_NAME[st]}</span>{e && <time className="num small" dateTime={e.at}>{showTime(e.at, s)}</time>}</li>; })}</ol>}
          {o.status === 'cancelled' && <Alert kind="">{o.events.findLast((e) => e.status === 'cancelled')?.note || 'Nothing will be made.'}{o.paymentStatus === 'refunded' && ' Your card has been refunded. Banks can take a few days to show it.'}</Alert>}
          <Alert>{error}</Alert>
          <div className="row">
            {['awaiting_payment', 'new'].includes(o.status) && <button className="btn line" disabled={busy} onClick={cancel}>Cancel this order</button>}
            {done && <button className="btn" onClick={() => { replace(o.input); setCart(true); }}>Order it again</button>}
          </div>
          {o.status === 'completed' && (o.reviewed ? <Alert kind="good">Thanks for the review. We read it before it goes up.</Alert> : <ReviewForm token={token} name={o.name.split(' ')[0]!} done={() => setO({ ...o, reviewed: true })} />)}
        </div>
        <div className="stack wide"><h2 className="h3" style={{ fontWeight: 900 }}>What you ordered</h2><ul className="plain-lines">{o.lines.map((l, i) => <li key={i}><span><strong>{l.qty} × {l.name}</strong><small>{[...l.parts.map((p) => p.label), l.note && `“${l.note}”`].filter(Boolean).join(', ')}</small></span><span className="num"><Money c={l.total} /></span></li>)}</ul>
          <Sums q={{ lines: o.lines, offer: o.offer, totals: o.totals, problems: [], notes: [], earns: 0 }} delivery={o.mode === 'delivery'} />
          <p>{o.paymentStatus === 'paid' ? 'Paid.' : o.paymentStatus === 'refunded' ? 'Refunded.' : o.payment === 'online' ? 'Not paid yet.' : o.mode === 'pickup' ? 'Pay when you pick up.' : 'Pay when it arrives.'}{o.address && ` Delivery to ${[o.address.street, o.address.unit, o.address.city].filter(Boolean).join(', ')}.`}{o.earned > 0 && o.status !== 'cancelled' && ` ${o.status === 'completed' ? 'You earned' : 'You’ll earn'} ${o.earned} points.`}</p>
          <p className="small dim">Keep this page’s link private. Anyone who has it can see this order.</p></div>
      </section>
    </>
  );
}
const Money = ({ c }: { c: number }) => <>{useShop().m(c)}</>;
function ReviewForm({ token, name: first, done }: { token: string; name: string; done: () => void }) {
  const [rating, setRating] = useState(0), [body, setBody] = useState(''), [name, setName] = useState(first), { busy, error, fields, run } = useSave();
  return (
    <form className="stack wide" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api(`/orders/${token}/review`, 'POST', { rating, body, name }))) done(); }}>
      <h2 className="h3" style={{ fontWeight: 900 }}>How was it?</h2>
      <fieldset><legend className="vh">Rating</legend><div className="rate">{[5, 4, 3, 2, 1].map((n) => [<input key={`i${n}`} type="radio" name="rating" id={`r${n}`} checked={rating === n} onChange={() => setRating(n)} />, <label key={`l${n}`} htmlFor={`r${n}`}><Star /><span className="vh">{n} out of 5</span></label>])}</div>{fields.rating && <p className="err">{fields.rating}</p>}</fieldset>
      <Field name="review" label="A few words" value={body} set={setBody} error={fields.body} area maxLength={600} /><Field name="reviewer" label="Name to show" value={name} set={setName} error={fields.name} /><Alert>{!Object.keys(fields).length && error}</Alert><button className="btn" disabled={busy || !rating}>Send review</button>
    </form>
  );
}
