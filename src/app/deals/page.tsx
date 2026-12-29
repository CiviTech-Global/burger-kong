import { Card } from '../../components/card.tsx';
import { Kong } from '../../components/kong.tsx';
import { Tickets } from '../../components/offers.tsx';
import { getShop } from '../../lib/data.ts';
import { meta } from '../../lib/site.ts';
export const metadata = meta('Deals', 'Current offers and combos at BURGER KONG!, with every condition stated up front.', '/deals/');
export default async function Page() {
  const { promos, settings: s, menu } = await getShop(), limited = menu.products.filter((p) => p.limitedUntil), combos = menu.products.filter((p) => p.kingdom === 'feasts'), { loyalty: l } = s;
  return (
    <>
      <section className="band on-black"><div className="top"><h1 className="roar h1">Deals</h1><p className="lede">One offer per order. If a deal beats your code or reward, we use the deal.</p></div>{promos.length ? <Tickets promos={promos} settings={s} level={2} /> : <div className="empty"><Kong mood="sleep" /><p className="lede">No offers right now. Combos are always cheaper than buying the parts.</p></div>}</section>
      {limited.length > 0 && <section className="band on-red"><h2 className="roar h2" style={{ marginBottom: 40 }}>Not for long</h2><div className="cards">{limited.map((p) => <Card key={p.id} product={p} />)}</div></section>}
      {combos.length > 0 && <section className="band on-yellow"><div className="top"><h2 className="roar h2">Cheaper together</h2></div><div className="cards">{combos.map((p) => <Card key={p.id} product={p} />)}</div></section>}
      {l.on && <section className="band on-cream two"><div className="stack"><h2 className="roar h2">Kong points</h2><p className="lede">Create an account and earn {l.pointsPerUnit} points for every {new Intl.NumberFormat(s.locale, { style: 'currency', currency: s.currency, maximumFractionDigits: 0 }).format(1)} of food.{l.birthdayPoints > 0 && ` There are ${l.birthdayPoints} more in your birthday month.`}{l.referralPoints > 0 && ` Bring a friend and you both get ${l.referralPoints} after their first order.`}</p></div><div className="scroll"><table className="table num"><caption className="vh">Rewards</caption><tbody>{l.rewards.map((r) => <tr key={r.id}><th scope="row">{r.name}</th><td>{r.points} points</td></tr>)}</tbody></table></div></section>}
    </>
  );
}
