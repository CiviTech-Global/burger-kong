import Link from 'next/link';
import { Pic, Scene } from '../../components/pic.tsx';
import { Kong } from '../../components/kong.tsx';
import { getShop } from '../../lib/data.ts';
import { meta } from '../../lib/site.ts';
export const metadata = meta('The Kingdom', 'How a very hungry king ended up running a burger place.', '/story/');
export default async function Page() {
  const { menu } = await getShop(), by = (slug: string) => menu.products.find((p) => p.slug === slug && p.photo), smash = by('royal-smash') ?? menu.products.find((p) => p.kingdom === 'burgers' && p.photo), feast = by('family-feast');
  return (
    <>
      <section className="band on-yellow two"><div className="stack"><h1 className="roar h1">The king was hungry</h1><p className="lede">This is a story about a gorilla, a crown and a burger that wasn’t big enough.</p></div><Kong mood="hungry" label="Kong, looking hungry" /></section>
      <section className="band on-black over"><Scene name="grill" widths={[800, 1536]} ratio={[1536, 1024]} alt="" /><div className="stack" style={{ minHeight: '54vh', alignContent: 'center' }}><h2 className="roar h2">He sent the first one back</h2><p className="lede">“Bigger,” said Kong. So the patty got thicker and the cheese started to melt over the sides. The kitchen filled with smoke. Kong sat up.</p></div></section>
      <section className="band on-cream two"><div className="stack"><h2 className="roar h2">Two hands. No talking.</h2><p className="lede">The second one arrived stacked so high he had to put his crown down to eat it. That’s still the test. If you can hold it in one hand, it goes back.</p><Link className="btn black" href="/menu/burgers/">See the burgers</Link></div>{smash && <Pic photo={smash.photo} sizes="(min-width: 820px) 46vw, 92vw" />}</section>
      <section className="band on-red two">{feast && <Pic photo={feast.photo} sizes="(min-width: 820px) 46vw, 92vw" />}<div className="stack"><h2 className="roar h2">Then everyone else turned up</h2><p className="lede">One of them wanted pizza. One of them only eats chicken. A king looks after his troop, so the kingdom grew. Burgers still sit on the throne.</p><Link className="btn black" href="/menu/feasts/">Feed your troop</Link></div></section>
      <section className="band on-black two"><div className="stack"><h2 className="roar h2">Now it’s your turn</h2><p className="lede">You know the one. It’s late, you’ve thought about it twice already, and nothing small is going to fix it.</p><Link className="btn red big" href="/menu/burgers/">Order your burger</Link></div><Scene className="fade-sides" name="packaging" widths={[800, 1400, 2000]} ratio={[2000, 1400]} alt="A black BURGER KONG! paper bag, a yellow burger box and a red cup" /></section>
    </>
  );
}
