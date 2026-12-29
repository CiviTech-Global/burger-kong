import Link from 'next/link';
import { Scene } from '../../components/pic.tsx';
import { OpenStatus } from '../../components/status.tsx';
import { getShop } from '../../lib/data.ts';
import { addDays, hoursList, localParts, showDay, toInstant } from '../../lib/hours.ts';
import { money } from '../../lib/money.ts';
import { meta } from '../../lib/site.ts';
export const metadata = meta('Hours and delivery', 'When BURGER KONG! is open, how long pickup takes and where we deliver.', '/visit/');
export default async function Page() {
  const { settings: s, zones, menu } = await getShop(), c = s.contact, hours = s.hours.some((d) => d.length) ? hoursList(s) : [], sample = menu.products.some((p) => p.sample), o = s.ordering, today = localParts(new Date(), s.timeZone).date, closed = s.closures.filter((d) => d >= today && d <= addDays(today, 60)).sort(), place = [c.street, [c.postcode, c.city].filter(Boolean).join(' '), c.region, c.country].filter(Boolean);
  return (
    <>
      <section className="band on-black over"><Scene name="neon" widths={[800, 1536]} ratio={[1536, 1024]} alt="" /><div className="stack" style={{ minHeight: '44vh', alignContent: 'center' }}><h1 className="roar h1">Come and get it</h1><OpenStatus /></div></section>
      <section className="band on-cream two top-align">
        <div className="stack wide"><h2 className="roar h2">Open</h2>{hours.length ? <div className="scroll"><table className="table num"><caption className="vh">Opening hours</caption><tbody>{hours.map((h) => <tr key={h.days}><th scope="row">{h.days}</th><td>{h.hours}</td></tr>)}</tbody></table></div> : <p className="lede">Opening hours will be announced here.</p>}{closed.length > 0 && <p><strong>Closed on:</strong> {new Intl.ListFormat('en').format(closed.map((d) => showDay(toInstant(d, '12:00', s.timeZone), s)))}</p>}{sample && <p className="small">Sample hours, until the restaurant confirms its own.</p>}</div>
        <div className="stack wide"><h2 className="roar h2">Find us</h2>{place.length > 0 || c.phone || c.email ? <address style={{ fontStyle: 'normal', fontWeight: 650, fontSize: '1.15rem' }}>{place.map((l) => <div key={l}>{l}</div>)}{c.phone && <div><a className="link" href={`tel:${c.phone.replace(/[^+\d]/g, '')}`}>{c.phone}</a></div>}{c.email && <div><a className="link" href={`mailto:${c.email}`}>{c.email}</a></div>}{c.mapUrl && <a className="btn black" href={c.mapUrl} rel="noopener">Open the map</a>}</address> : <p className="lede">Our address and phone number will be published here once they’re confirmed.</p>}</div>
      </section>
      <section className="band on-yellow two top-align">
        {o.pickup && <div className="stack"><h2 className="roar h2">Pickup</h2><p className="lede">Order here, choose a time and give us your order number at the counter. Most orders take about {o.prepMinutes} minutes.</p><Link className="btn black" href="/menu/">Start an order</Link></div>}
        {zones.length > 0 && <div className="stack wide"><h2 className="roar h2">Delivery</h2><div className="scroll"><table className="table num"><thead><tr><th>Area</th><th>Fee</th><th>From</th><th>Free over</th></tr></thead><tbody>{zones.map((z) => <tr key={z.id}><th scope="row">{z.name}{z.postcodes.length > 0 && <div className="small">{z.postcodes.join(', ')}</div>}</th><td>{z.fee ? money(z.fee, s) : 'Free'}</td><td>{z.minimum ? money(z.minimum, s) : 'Any order'}</td><td>{z.freeOver ? money(z.freeOver, s) : 'No'}</td></tr>)}</tbody></table></div></div>}
      </section>
    </>
  );
}
