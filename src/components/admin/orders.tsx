'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiFailure } from '../../lib/api.ts';
import { showDay, showTime } from '../../lib/hours.ts';
import { can, isFinal, nextStatus, ORDER_STATUS, STATUS_NAME, type OrderStatus } from '../../lib/options.ts';
import { useShop } from '../../lib/shop.tsx';
import type { StaffOrder } from '../../lib/types.ts';
import { Sums } from '../drawers.tsx';
import { Alert } from '../form.tsx';
import { Kong } from '../kong.tsx';
import { Head, Sheet, Sure, useData } from './parts.tsx';

const NEXT: Partial<Record<OrderStatus, string>> = { accepted: 'Accept', preparing: 'Start cooking', ready: 'Ready', on_the_way: 'Sent out', completed: 'Handed over' };
function chime() { try { const a = new AudioContext(); [660, 880].forEach((f, i) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.25, a.currentTime + i * .18); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + i * .18 + .5); o.connect(g).connect(a.destination); o.start(a.currentTime + i * .18); o.stop(a.currentTime + i * .18 + .5); }); } catch { /* no sound on this device */ } }

/** What the kitchen looks at all day: big, live, one button per order. */
export function Board() {
  const { shop, me } = useShop(), s = shop.settings, [list, setList] = useState<StaffOrder[] | null>(null), [error, setError] = useState(''), [sound, setSound] = useState(false), [now, setNow] = useState(() => Date.now()), [open, setOpen] = useState<StaffOrder | null>(null), seen = useRef<Set<string> | null>(null), loud = useRef(false);
  useEffect(() => { loud.current = sound; }, [sound]);
  const load = useCallback(() => api<StaffOrder[]>('/admin/orders').then((r) => { if (seen.current && loud.current && r.some((o) => o.status === 'new' && !seen.current!.has(o.id))) chime(); seen.current = new Set(r.map((o) => o.id)); setList(r); setError(''); setNow(Date.now()); }, (e: ApiFailure) => setError(`Not up to date: ${e.message}`)), []);
  useEffect(() => { void load(); const t = setInterval(load, 8000); return () => clearInterval(t); }, [load]);
  const move = async (o: StaffOrder, to: OrderStatus) => { try { const r = await api<StaffOrder>(`/admin/orders/${o.id}/status`, 'POST', { to }); setList((l) => l && (isFinal(r.status) ? l.filter((x) => x.id !== r.id) : l.map((x) => (x.id === r.id ? r : x)))); } catch (e) { setError((e as Error).message); void load(); } };
  const cols: [string, OrderStatus[]][] = [['New', ['new']], ['Accepted', ['accepted']], ['On the grill', ['preparing']], ['Ready', ['ready', 'on_the_way']]];
  return (
    <>
      <Head title="Kitchen"><button className={`btn small ${sound ? '' : 'line'}`} aria-pressed={sound} onClick={() => { setSound(!sound); if (!sound) chime(); }}>{sound ? 'Sound on' : 'Sound off'}</button></Head>
      <Alert>{error}</Alert>
      {list && !list.length ? <div className="empty"><Kong mood="sleep" /><p className="lede">No open orders. New ones appear here by themselves.</p></div> : <div className="board">{cols.map(([title, st]) => { const mine = (list ?? []).filter((o) => st.includes(o.status)); return (
        <section key={title} aria-label={title}><h2>{title}<span className="num">{mine.length}</span></h2><ul>{mine.map((o) => { const left = Math.round((Date.parse(o.dueAt) - now) / 60_000), to = nextStatus(o.status, o.mode), late = left < 0 && o.status !== 'ready', far = left > 180; return (
          <li key={o.id} className={`job ${o.status === 'new' ? 'fresh' : ''}`}>
            <div className="row" style={{ justifyContent: 'space-between' }}><button className="job-no num" onClick={() => setOpen(o)} aria-label={`Order ${o.number}, details`}>{o.number}</button><span className={`tag ${late ? 'red' : 'quiet'}`}>{late ? `${-left} min late` : far ? `${showDay(o.dueAt, s).split(',')[0]} ${showTime(o.dueAt, s)}` : `${showTime(o.dueAt, s)}, ${left} min`}</span></div>
            <p className="small"><strong>{o.mode === 'pickup' ? 'Pickup' : o.status === 'on_the_way' ? 'On its way' : 'Delivery'}</strong> for {o.name}</p>
            <ul className="job-lines">{o.lines.map((l, i) => <li key={i}><strong>{l.qty} × {l.name}</strong>{l.parts.length > 0 && <div>{l.parts.map((p) => p.label).join(', ')}</div>}{l.note && <mark>{l.note}</mark>}</li>)}</ul>
            {o.note && <mark>{o.note}</mark>}
            {to && (!['on_the_way', 'completed'].includes(to) || can(me?.role, 'orders')) && <button className="btn wide" onClick={() => move(o, to)}>{NEXT[to]}</button>}
          </li>); })}</ul></section>); })}</div>}
      {open && <Details order={open} close={() => setOpen(null)} changed={() => { setOpen(null); void load(); }} />}
    </>
  );
}
function Details({ order: o, close, changed }: { order: StaffOrder; close: () => void; changed: () => void }) {
  const { shop, me, m } = useShop(), s = shop.settings, desk = can(me?.role, 'orders'), [note, setNote] = useState(''), [error, setError] = useState(''), to = nextStatus(o.status, o.mode);
  const go = async (x: OrderStatus) => { try { await api(`/admin/orders/${o.id}/status`, 'POST', { to: x, note }); changed(); } catch (e) { setError((e as Error).message); } };
  return (
    <Sheet title={`Order ${o.number}`} close={close}>
      <div className="stack wide">
        <p><strong>{STATUS_NAME[o.status]}</strong>. {o.mode === 'pickup' ? 'Pickup' : 'Delivery'} {showDay(o.dueAt, s)}, {showTime(o.dueAt, s)}. {o.payment === 'online' ? 'Card' : 'Pays in person'}, {o.paymentStatus}.</p>
        {desk && <p>{o.name}<br /><a href={`tel:${o.phone}`}>{o.phone}</a><br /><a href={`mailto:${o.email}`}>{o.email}</a>{o.address && <><br />{[o.address.street, o.address.unit, o.address.postcode, o.address.city].filter(Boolean).join(', ')}{o.zone && ` (${o.zone})`}{o.address.instructions && <><br />{o.address.instructions}</>}</>}</p>}
        <ul className="plain-lines">{o.lines.map((l, i) => <li key={i}><span><strong>{l.qty} × {l.name}</strong><small>{[...l.parts.map((p) => p.label), l.note].filter(Boolean).join(', ')}</small></span><span className="num">{m(l.total)}</span></li>)}</ul>{o.note && <mark>{o.note}</mark>}
        <Sums q={{ lines: o.lines, offer: o.offer, totals: o.totals, problems: [], notes: [], earns: 0 }} delivery={o.mode === 'delivery'} />
        <ol className="small">{o.events.map((e, i) => <li key={i}>{showTime(e.at, s)} {STATUS_NAME[e.status]}{e.note && `: ${e.note}`}</li>)}</ol>
        <Alert>{error}</Alert>
        {desk && !isFinal(o.status) && <><div className="field"><label htmlFor="why">Reason, if you cancel (the customer sees this)</label><input id="why" className="input" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} /></div><div className="row">{to && <button className="btn" onClick={() => go(to)}>{NEXT[to]}</button>}<Sure ask={o.paymentStatus === 'paid' && o.payment === 'online' ? 'Cancel and refund' : 'Yes, cancel it'} run={() => go('cancelled')}>Cancel order</Sure></div></>}
      </div>
    </Sheet>
  );
}
export function Orders() {
  const { shop, m } = useShop(), s = shop.settings, [f, setF] = useState({ q: '', status: '', date: '' }), [q, setQ] = useState(f), [open, setOpen] = useState<StaffOrder | null>(null);
  useEffect(() => { const t = setTimeout(() => setQ(f), 300); return () => clearTimeout(t); }, [f]);
  const { data, error, load } = useData<StaffOrder[]>(`/admin/orders?${new URLSearchParams(Object.entries(q).filter(([, v]) => v))}`);
  return (
    <>
      <Head title="Orders"><input className="input" style={{ width: 230 }} type="search" placeholder="Number, name, phone" aria-label="Find an order" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} /><select className="input" style={{ width: 'auto' }} aria-label="Status" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="">{f.q || f.date ? 'Any status' : 'Open orders'}</option>{ORDER_STATUS.map((x) => <option key={x} value={x}>{STATUS_NAME[x]}</option>)}</select><input className="input" style={{ width: 'auto' }} type="date" aria-label="Day" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Head>
      <Alert>{error}</Alert>
      <div className="scroll"><table className="table num"><thead><tr><th>Order</th><th>For</th><th>Due</th><th>Status</th><th>Paid</th><th>Total</th></tr></thead><tbody>{data?.map((o) => <tr key={o.id}><td><button className="link" onClick={() => setOpen(o)}>{o.number}</button></td><td>{o.name}<div className="small dim">{o.mode === 'pickup' ? 'Pickup' : 'Delivery'}</div></td><td>{showDay(o.dueAt, s).split(',')[0]} {showTime(o.dueAt, s)}</td><td>{STATUS_NAME[o.status]}</td><td>{o.paymentStatus}</td><td>{m(o.totals.total)}</td></tr>)}</tbody></table></div>
      {data && !data.length && <p className="lede" style={{ marginTop: 20 }}>No orders match.</p>}
      {open && <Details order={open} close={() => setOpen(null)} changed={() => { setOpen(null); void load(); }} />}
    </>
  );
}
