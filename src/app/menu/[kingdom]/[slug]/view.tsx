import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Builder } from '../../../../components/builder.tsx';
import { Card } from '../../../../components/card.tsx';
import { Arrow } from '../../../../components/icons.tsx';
import { Pic } from '../../../../components/pic.tsx';
import { getShop } from '../../../../lib/data.ts';
import { FLAG, hrefOf } from '../../../../lib/look.ts';
import { units } from '../../../../lib/money.ts';
import { KINGDOM_INFO } from '../../../../lib/options.ts';
import { meta, SITE } from '../../../../lib/site.ts';
type Props = { params: Promise<{ kingdom: string; slug: string }> };
const read = async ({ params }: Props) => { const { kingdom, slug } = await params, shop = await getShop(), p = shop.menu.products.find((x) => x.slug === slug && x.kingdom === kingdom); return p ? { p, shop } : notFound(); };
export async function generateMetadata(x: Props): Promise<Metadata> { const { p } = await read(x); return meta(p.name, `${p.tagline} ${p.description}`.slice(0, 200), hrefOf(p), p.photo ? `${p.photo.src}-960.webp` : undefined); }
export default async function Page(x: Props) {
  const { p, shop } = await read(x), s = shop.settings, pairs = p.pairs.map((id) => shop.menu.products.find((q) => q.id === id)).filter((q) => !!q), n = p.nutrition, img = p.photo && `${p.photo.src}-960.webp`;
  const data = { '@context': 'https://schema.org', '@type': 'MenuItem', name: p.name, description: p.description, url: `${SITE}${hrefOf(p)}`, ...(img && { image: `${SITE}${img}` }), offers: { '@type': 'Offer', price: (p.price / units(s.currency)).toFixed(2), priceCurrency: s.currency, availability: `https://schema.org/${p.status === 'available' ? 'InStock' : 'OutOfStock'}` }, ...(n && { nutrition: { '@type': 'NutritionInformation', calories: `${n.kcal} kcal`, proteinContent: `${n.protein} g`, carbohydrateContent: `${n.carbs} g`, fatContent: `${n.fat} g` } }) };
  return (
    <>
      {!p.sample && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />}
      <article className="dish on-black">
        <div className={`stage ${FLAG[p.kingdom] === 'on-black' ? 'on-char' : FLAG[p.kingdom]}`}><Link className="link" href={`/menu/${p.kingdom}/`} style={{ justifySelf: 'start' }}><Arrow style={{ rotate: '180deg' }} />{KINGDOM_INFO[p.kingdom].name}</Link><Pic photo={p.photo} sizes="(min-width: 900px) 52vw, 92vw" eager /></div>
        <div className="make">
          <h1 className="roar">{p.name}</h1>
          <p className="lede">{p.tagline}</p><p style={{ margin: '12px 0 20px', maxWidth: '58ch' }}>{p.description}</p>
          {p.facts.length > 0 && <dl className="facts" style={{ marginBottom: 32 }}>{p.facts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl>}
          <Builder product={p} />
          {p.ingredients.length > 0 && <section style={{ marginTop: 40 }}><h2 className="h3">What’s in it</h2><p style={{ marginTop: 10 }}>{p.ingredients.join(', ')}.</p></section>}
          {n && <section style={{ marginTop: 32 }}><h2 className="h3">Nutrition</h2><div className="scroll"><table className="table num"><tbody>{([['Energy', `${n.kcal} kcal`], ['Protein', `${n.protein} g`], ['Carbohydrate', `${n.carbs} g`], ['Fat', `${n.fat} g`], ['Salt', `${n.salt} g`]] as const).map(([a, b]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td></tr>)}</tbody></table></div><p className="small dim">As it normally comes, without extras.</p></section>}
        </div>
      </article>
      {pairs.length > 0 && <section className="band on-char"><h2 className="roar h2" style={{ marginBottom: 36 }}>Goes well with</h2><div className="cards">{pairs.map((q) => <Card key={q.id} product={q} />)}</div></section>}
    </>
  );
}
