import { dealOf, termsOf } from '../lib/look.ts';
import type { PublicPromo, Settings } from '../lib/types.ts';
import { CopyCode } from './home.tsx';
export const Tickets = ({ promos, settings, level = 3 }: { promos: PublicPromo[]; settings: Settings; level?: 2 | 3 }) => { const H = level === 2 ? 'h2' : 'h3'; return <div className="tickets">{promos.map((p) => <article key={p.id} className="ticket"><div><H>{p.name}</H><p className="roar deal">{dealOf(p, settings)}</p><p>{p.blurb}</p><ul>{termsOf(p, settings).map((t) => <li key={t}>{t}</li>)}</ul></div><div className="stub">{p.code ? <CopyCode code={p.code} /> : <strong>No code needed. It comes off by itself.</strong>}</div></article>)}</div>; };
