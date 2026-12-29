import Link from 'next/link';
import { KINGDOM_INFO, KINGDOMS } from '../lib/options.ts';
import { LIVE } from '../lib/site.ts';
import type { Settings } from '../lib/types.ts';
import { Wordmark } from './kong.tsx';
const SOCIAL = { instagram: 'Instagram', tiktok: 'TikTok', facebook: 'Facebook', x: 'X', youtube: 'YouTube' } as const;
export function Footer({ settings: s }: { settings: Settings }) {
  const social = Object.entries(SOCIAL).filter(([k]) => s.social[k as keyof typeof SOCIAL]);
  return (
    <footer className="on-black band foot-band">
      <p className="roar shout">Rule the craving.</p>
      <div className="foot-cols">
        <div className="stack"><div style={{ width: 190 }}><Wordmark /></div><p className="dim">Big burgers. Bigger cravings.</p></div>
        <nav aria-label="Menu"><h2>Eat</h2><ul>{KINGDOMS.map((k) => <li key={k}><Link href={`/menu/${k}/`}>{KINGDOM_INFO[k].name}</Link></li>)}</ul></nav>
        <nav aria-label="About"><h2>Kingdom</h2><ul><li><Link href="/story/">Our story</Link></li><li><Link href="/deals/">Deals</Link></li><li><Link href="/visit/">Hours and delivery</Link></li><li><Link href="/brand/">The brand</Link></li>{LIVE && <li><Link href="/account/">Your account</Link></li>}</ul></nav>
        <nav aria-label="Details"><h2>Details</h2><ul><li><Link href="/legal/#allergens">Allergens</Link></li><li><Link href="/legal/#privacy">Privacy</Link></li><li><Link href="/legal/#photos">Photo credits</Link></li>{s.contact.phone && <li><a href={`tel:${s.contact.phone.replace(/[^+\d]/g, '')}`}>{s.contact.phone}</a></li>}{s.contact.email && <li><a href={`mailto:${s.contact.email}`}>{s.contact.email}</a></li>}{social.map(([k, n]) => <li key={k}><a href={s.social[k as keyof typeof SOCIAL]} rel="noopener">{n}</a></li>)}</ul></nav>
      </div>
      <div className="fine"><span>© {new Date().getFullYear()} BURGER KONG!</span></div>
    </footer>
  );
}
