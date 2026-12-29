import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Kingdom, Tabs } from '../../../components/menu.tsx';
import { getShop } from '../../../lib/data.ts';
import { FLAG } from '../../../lib/look.ts';
import { KINGDOM_INFO, KINGDOMS, type Kingdom as K } from '../../../lib/options.ts';
import { meta } from '../../../lib/site.ts';
type Props = { params: Promise<{ kingdom: string }> };
const read = async ({ params }: Props) => { const k = (await params).kingdom as K; return KINGDOMS.includes(k) ? k : notFound(); };
export async function generateMetadata(p: Props): Promise<Metadata> { const k = await read(p); return meta(KINGDOM_INFO[k].title, KINGDOM_INFO[k].line, `/menu/${k}/`); }
export default async function Page(p: Props) {
  const k = await read(p), { menu } = await getShop(), list = menu.products.filter((x) => x.kingdom === k); if (!list.length) notFound();
  return <><Tabs now={k} /><section className={`${FLAG[k]} wrap`} style={{ paddingTop: 'clamp(40px, 6vw, 88px)' }}><h1 className="roar h1">{KINGDOM_INFO[k].title}</h1><p className="lede" style={{ marginTop: 18 }}>{KINGDOM_INFO[k].line}</p></section><Kingdom kingdom={k} products={list} title={false} /></>;
}
