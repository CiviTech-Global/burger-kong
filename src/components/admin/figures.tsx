'use client';
import { useState } from 'react';
import { useShop } from '../../lib/shop.tsx';
import { Alert } from '../form.tsx';
import { Head, useData } from './parts.tsx';
interface Figures { days: { date: string; sales: number; orders: number }[]; hours: number[]; items: { name: string; qty: number; sales: number }[]; sales: number; orders: number; average: number; cancelled: number; delivery: number; discounts: number; customers: number }
/** One series, one color. Point at a bar, or tab to it, to read its value. */
function Bars({ title, list, ends }: { title: string; list: { key: string; value: number; say: string }[]; ends: string[] }) {
  const [on, setOn] = useState<number | null>(null), top = Math.max(1, ...list.map((x) => x.value)), best = list.reduce((b, x, i) => (x.value > list[b]!.value ? i : b), 0), now = on ?? best;
  return <section className="chart"><h2>{title}</h2><p className="readout num" role="status">{list[best]!.value ? `${on === null ? 'Highest: ' : ''}${list[now]!.say}` : 'Nothing yet'}</p><div className="bars" onMouseLeave={() => setOn(null)}>{list.map((x, i) => <button key={x.key} type="button" aria-label={x.say} onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)}><i style={{ height: `${(x.value / top) * 100}%` }} /></button>)}</div><div className="axis num">{ends.map((e) => <span key={e}>{e}</span>)}</div></section>;
}
export function FiguresView() {
  const { shop, m } = useShop(), s = shop.settings, [days, setDays] = useState(30), { data: d, error } = useData<Figures>(`/admin/analytics?days=${days}`), day = (x: string) => new Intl.DateTimeFormat(s.locale, { timeZone: 'UTC', month: 'short', day: 'numeric' }).format(new Date(`${x}T00:00:00Z`));
  return (
    <><Head title="Figures"><select className="input" style={{ width: 'auto' }} aria-label="Period" value={days} onChange={(e) => setDays(Number(e.target.value))}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select></Head><Alert>{error}</Alert>
      {d && <><dl className="tiles num">{([['Sales', m(d.sales)], ['Orders', d.orders], ['Average order', m(d.average)], ['Customers', d.customers], ['Delivered', d.orders ? `${Math.round((d.delivery / d.orders) * 100)}%` : '0%'], ['Offers gave away', m(d.discounts)], ['Cancelled', d.cancelled]] as const).map(([n, v]) => <div key={n}><dt>{n}</dt><dd>{v}</dd></div>)}</dl>
        <Bars title={`Sales per day, ${s.currency}`} list={d.days.map((x) => ({ key: x.date, value: x.sales, say: `${day(x.date)}: ${m(x.sales)} from ${x.orders} ${x.orders === 1 ? 'order' : 'orders'}` }))} ends={[day(d.days[0]!.date), day(d.days.at(-1)!.date)]} />
        <Bars title="Orders by hour of the day" list={d.hours.map((v, h) => ({ key: String(h), value: v, say: `${String(h).padStart(2, '0')}:00 to ${String((h + 1) % 24).padStart(2, '0')}:00: ${v} ${v === 1 ? 'order' : 'orders'}` }))} ends={['00:00', '12:00', '24:00']} />
        <section className="chart"><h2>Most ordered</h2>{d.items.length ? <ul className="hbars num">{d.items.map((x) => <li key={x.name}><span>{x.name}</span><i style={{ width: `${(x.qty / d.items[0]!.qty) * 100}%` }} /><span>{x.qty}, {m(x.sales)}</span></li>)}</ul> : <p>Nothing yet.</p>}</section>
        <details><summary className="link" style={{ cursor: 'pointer' }}>Every day as a table</summary><div className="scroll"><table className="table num"><thead><tr><th>Day</th><th>Orders</th><th>Sales</th></tr></thead><tbody>{d.days.map((x) => <tr key={x.date}><td>{day(x.date)}</td><td>{x.orders}</td><td>{m(x.sales)}</td></tr>)}</tbody></table></div></details><p className="small dim">Cancelled orders are left out of every figure except “Cancelled”. Sales include tax and delivery.</p></>}</>
  );
}
