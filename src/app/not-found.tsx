import Link from 'next/link';
import { Kong } from '../components/kong.tsx';
export const metadata = { title: 'Page not found', robots: { index: false } };
export default function NotFound() { return <section className="band on-yellow lost"><Kong mood="hungry" /><h1 className="roar h2">Someone ate this page</h1><p className="lede">It isn’t here any more. The burgers are.</p><Link className="btn black big" href="/menu/">See the menu</Link></section>; }
