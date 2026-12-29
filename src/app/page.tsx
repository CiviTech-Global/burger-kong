import Link from 'next/link';
import { AddButton, Card } from '../components/card.tsx';
import { ComboBuilder } from '../components/home.tsx';
import { Arrow, Star } from '../components/icons.tsx';
import { Tickets } from '../components/offers.tsx';
import { Crown, Pic, Scene } from '../components/pic.tsx';
import { OpenStatus } from '../components/status.tsx';
import { getReviews, getShop } from '../lib/data.ts';
import { hoursList } from '../lib/hours.ts';
import { hrefOf } from '../lib/look.ts';
import { money } from '../lib/money.ts';
import { NAME, SITE } from '../lib/site.ts';
import type { Kingdom } from '../lib/options.ts';

export default async function Home() {
  const [shop, reviews] = await Promise.all([getShop(), getReviews()]), { menu, settings: s, promos, zones } = shop, on = menu.products.filter((p) => p.status !== 'hidden'), burgers = on.filter((p) => p.kingdom === 'burgers');
  const hero = burgers.find((p) => p.slug === 'the-king' && p.photo) ?? burgers.find((p) => p.signature && p.photo) ?? burgers.find((p) => p.photo), best = burgers.filter((p) => p.bestseller).slice(0, 4), smash = burgers.find((p) => p.category === 'smash' && p.photo), feast = on.filter((p) => p.kingdom === 'feasts' && p.photo).at(-1);
  const combo = on.find((p) => p.kingdom === 'feasts' && p.slots.length === 3 && p.bestseller) ?? on.find((p) => p.slots.length === 3), more = on.filter((p) => ['sides', 'drinks', 'desserts'].includes(p.kingdom) && p.bestseller), top = (k: Kingdom) => on.filter((p) => p.kingdom === k).slice(0, 3);
  const c = s.contact, hours = hoursList(s).filter(() => s.hours.some((d) => d.length));
  // Only what the restaurant has filled in goes to search engines.
  const data = { '@context': 'https://schema.org', '@type': 'Restaurant', name: NAME, url: `${SITE}/`, image: `${SITE}/share.jpg`, servesCuisine: ['Burgers', 'Pizza', 'Fried chicken'], hasMenu: `${SITE}/menu/`, ...(c.phone && { telephone: c.phone }), ...(c.street && { address: { '@type': 'PostalAddress', streetAddress: c.street, addressLocality: c.city, addressRegion: c.region, postalCode: c.postcode, addressCountry: c.country } }), ...(c.street && hours.length && { openingHoursSpecification: s.hours.flatMap((d, i) => d.map((h) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][i], opens: h.open, closes: h.close }))) }) };
  const half = (k: Kingdom, cls: string, title: string, line: string) => { const list = top(k); return list.length > 0 && <section className={`half ${cls}`}><h2 className="roar">{title}</h2><p className="lede">{line}</p><Pic photo={list[0]!.photo} sizes="(min-width: 760px) 46vw, 92vw" /><ul className="quick">{list.map((p) => <li key={p.id}><Link href={hrefOf(p)}>{p.name}</Link><span className="num">{money(p.price, s)}</span><AddButton product={p} /></li>)}</ul><Link className="link" href={`/menu/${k}/`}>All {k}<Arrow /></Link></section>; };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />
      <section className="hero on-black">
        <div>
          <h1><span className="talk quiet-line">Not just a burger.</span><span className="roar loud-line">It’s a<br />king-sized<br />craving.</span></h1>
          <div className="do"><Link className="btn red big" href="/menu/burgers/">Order your burger</Link><span><Link className="link" href="/menu/">Explore the menu</Link><Link className="link" href="/story/">Discover the Kingdom</Link></span></div>
          <OpenStatus className="hero-status" />
        </div>
        {hero && <div className="stage"><Pic photo={hero.photo} sizes="(min-width: 900px) 60vw, 118vw" eager /><Crown /></div>}
      </section>

      {best.length > 0 && <section className="band on-yellow best"><div className="top"><h2 className="roar h2">Start with these</h2><Link className="link" href="/menu/burgers/">All {burgers.length} burgers<Arrow /></Link></div><div className="rail">{best.map((p) => <Card key={p.id} product={p} sizes="(min-width: 1200px) 24vw, 300px" />)}</div></section>}

      <section className="trio" aria-label="Three ways to be hungry">
        {hero && <Link href="/menu/burgers/" className="on-red"><div><h2 className="roar">The King’s Burger</h2><p>Thick patties, glazed onions, two hands minimum.</p></div><Pic photo={hero.photo} sizes="(min-width: 900px) 40vw, 92vw" alt="" /><span className="link">Meet the signatures<Arrow /></span></Link>}
        {smash && <Link href={hrefOf(smash)} className="on-cream"><div><h2 className="roar">Kong Smash</h2><p>Pressed thin on hot steel until the edges go crisp.</p></div><Pic photo={smash.photo} sizes="(min-width: 900px) 40vw, 92vw" alt="" /><span className="link">Get it smashed<Arrow /></span></Link>}
        {feast && <Link href="/menu/feasts/" className="on-char"><div><h2 className="roar">The Kong Feast</h2><p>Burgers, pizza, chicken and fries for the whole troop.</p></div><Pic photo={feast.photo} sizes="(min-width: 900px) 40vw, 92vw" alt="" /><span className="link">Feed everyone<Arrow /></span></Link>}
      </section>

      {promos.length > 0 && <section className="band on-black"><div className="top"><h2 className="roar h2">Good timing</h2><p className="lede">One offer per order. We always use the one that saves you most.</p></div><Tickets promos={promos.slice(0, 3)} settings={s} /></section>}

      <div className="halves">{half('pizza', 'on-red', 'Someone wants pizza', 'There is always one. We’ve got them covered.')}{half('chicken', 'on-cream', 'Loud chicken', 'Double-dredged and fried to order. Listen to it.')}</div>

      {combo && <section className="band on-yellow"><div className="top"><h2 className="roar h2">Build your combo</h2><p className="lede">Any burger, a side and a drink, for less than buying them apart.</p></div><ComboBuilder product={combo} /></section>}

      {more.length > 0 && <section className="band on-black"><div className="top"><h2 className="roar h2">Don’t forget the fries</h2><Link className="link" href="/menu/#sides">Sides, drinks and desserts<Arrow /></Link></div><div className="rail">{more.map((p) => <Card key={p.id} product={p} sizes="(min-width: 900px) 30vw, 300px" />)}</div></section>}

      {reviews.length > 0 && <section className="band on-cream"><h2 className="roar h2" style={{ marginBottom: 40 }}>What people say</h2><div className="quotes">{reviews.slice(0, 3).map((r) => <figure key={r.id}><div className="stars" role="img" aria-label={`${r.rating} out of 5`}>{[1, 2, 3, 4, 5].map((i) => <Star key={i} on={i <= r.rating} />)}</div><blockquote>{r.body}</blockquote><figcaption><strong>{r.name}</strong>, verified order</figcaption></figure>)}</div></section>}

      <section className="band on-black two"><Scene className="fade-sides" name="packaging" widths={[800, 1400, 2000]} ratio={[2000, 1400]} alt="A black BURGER KONG! paper bag with Kong’s face, a yellow burger box and a red cup" /><div className="stack"><h2 className="roar h2">He was a very hungry king</h2><p className="lede">Kong could have had anything. He asked for a burger, and then he asked for a bigger one. We’ve cooked that way ever since.</p><Link className="btn" href="/story/">Discover the Kingdom</Link></div></section>

      <section className="band on-cream two top-align">
        <div className="stack"><h2 className="roar h2">Come hungry</h2><OpenStatus /><p className="lede">{[s.ordering.pickup && `Pickup takes about ${s.ordering.prepMinutes} minutes.`, s.ordering.delivery && zones.length > 0 && `Delivery starts at ${money(Math.min(...zones.map((z) => z.fee)), s)}.`].filter(Boolean).join(' ')}</p><Link className="btn black" href="/visit/">Hours and delivery areas</Link></div>
        {hours.length > 0 ? <div className="scroll"><table className="table"><caption className="vh">Opening hours</caption><tbody>{hours.map((h) => <tr key={h.days}><th scope="row">{h.days}</th><td className="num">{h.hours}</td></tr>)}</tbody></table>{menu.products.some((p) => p.sample) && <p className="small dim" style={{ marginTop: 14 }}>Sample hours, until the restaurant confirms its own.</p>}</div> : <p className="lede">Opening hours will be announced here.</p>}
      </section>
    </>
  );
}
