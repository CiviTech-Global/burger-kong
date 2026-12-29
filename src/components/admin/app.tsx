'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { can, isStaff, ROLE_NAME, type Permission } from '../../lib/options.ts';
import { useShop } from '../../lib/shop.tsx';
import type { Menu } from '../../lib/types.ts';
import { api } from '../../lib/api.ts';
import { Check } from '../icons.tsx';
import { Kong, Wordmark } from '../kong.tsx';
import { FiguresView } from './figures.tsx';
import { Customers, Promos, Reviews, Staff } from './manage.tsx';
import { MenuAdmin } from './menu.tsx';
import { Board, Orders } from './orders.tsx';
import { Head, useData } from './parts.tsx';
import { SettingsView, type SettingsData } from './settings.tsx';

const VIEWS: [string, string, Permission, () => React.ReactNode][] = [['', 'Kitchen', 'kitchen', () => <Board />], ['orders', 'Orders', 'orders', () => <Orders />], ['menu', 'Menu', 'stock', () => <MenuAdmin />], ['promotions', 'Promotions', 'promotions', () => <Promos />], ['reviews', 'Reviews', 'reviews', () => <Reviews />], ['customers', 'Customers', 'customers', () => <Customers />], ['figures', 'Figures', 'analytics', () => <FiguresView />], ['settings', 'Settings', 'settings', () => <SettingsView />], ['staff', 'Staff', 'staff', () => <Staff />], ['before-you-open', 'Before you open', 'settings', () => <Ready />]];
export function Admin() {
  const path = usePathname(), { me, setMe } = useShop(), view = path.split('/')[2] ?? '';
  useEffect(() => { if (me === null) location.replace('/account/'); }, [me]);
  if (!me) return <section className="on-black" style={{ minHeight: '100dvh' }} />;
  if (!isStaff(me.role)) return <section className="on-black band lost"><Kong mood="sleep" /><h1 className="roar h2">Staff only</h1><Link className="btn" href="/">Back to the site</Link></section>;
  const mine = VIEWS.filter(([, , p]) => can(me.role, p)), now = mine.find(([v]) => v === view);
  return (
    <div className="admin on-black">
      <div className="admin-bar"><Link href="/" className="logo" aria-label="BURGER KONG! See the site"><Wordmark /></Link><span className="grow small">{me.name}, {ROLE_NAME[me.role].toLowerCase()}</span><Link className="link small" href="/account/">Account</Link><button className="link small" onClick={async () => { await api('/auth/logout', 'POST').catch(() => {}); setMe(null); }}>Sign out</button></div>
      <nav className="tabs" aria-label="Administration">{mine.map(([v, n]) => <Link key={v} href={v ? `/admin/${v}/` : '/admin/'} aria-current={v === view ? 'page' : undefined}>{n}</Link>)}</nav>
      <div className="admin-main">{now ? now[3]() : <p className="lede">There’s nothing here for you. Choose something above.</p>}</div>
    </div>
  );
}
/** What still stands between this site and real customers. */
function Ready() {
  const { me } = useShop(), { data: s } = useData<SettingsData>('/admin/settings'), { data: menu } = useData<Menu>('/admin/menu'); if (!s || !menu) return <Head title="Before you open" />;
  const v = s.settings, samples = menu.products.filter((p) => p.sample && p.status !== 'hidden').length, list: [boolean, string, string, string][] = [
    [samples === 0, 'Approve the menu', samples ? `${samples} dishes are still samples. Check each name, recipe, allergen and price, then untick “Still a sample”, or hide it.` : 'Every dish has been approved.', 'menu'],
    [!!v.contact.street && !!v.contact.phone, 'Add your address and phone', 'Customers and search engines need both.', 'settings'],
    [v.hours.some((d) => d.length) && v.timeZone !== 'UTC', 'Set your opening hours and time zone', v.timeZone === 'UTC' ? 'The time zone is still UTC, so hours may be wrong where you are.' : 'Orders are only accepted for times when you’re open.', 'settings'],
    [!v.ordering.delivery || (s.zones.some((z) => z.active) && !s.zones.some((z) => /sample/i.test(z.name))), 'Draw your delivery areas', 'Replace the sample areas with your own postcodes and fees, or switch delivery off.', 'settings'],
    [s.cards || v.ordering.payOnHandover, 'Decide how people pay', s.cards ? 'Stripe is connected. Place one small real order and refund it before you open.' : 'Stripe isn’t connected, so people can only pay in person.', 'settings'],
    [s.emails, 'Connect email', s.emails ? 'Order emails and password resets are sent.' : 'Without it, customers get no order emails and can’t reset a password.', ''],
    [samples === 0 && v.tax.rate > 0, 'Check your tax', 'It is set to ' + v.tax.rate + ' percent, ' + (v.tax.included ? 'included in' : 'added to') + ' menu prices. Ask your accountant for the rate, and whether menu prices must include it.', 'settings'],
    [v.ordering.on, 'Take orders', v.ordering.on ? 'Ordering is on.' : 'Switch it on last.', 'settings'],
  ];
  return <><Head title="Before you open" /><ul className="todo">{list.map(([done, title, text, to]) => <li key={title}>{done ? <Check /> : <span className="dot" />}<span className="grow"><strong>{title}<span className="vh">{done ? ', done' : ', to do'}</span></strong><br /><span className="small">{text}</span></span>{to && !done && can(me?.role, 'settings') && <Link className="btn small" href={`/admin/${to}/`}>Open</Link>}</li>)}</ul><p className="small" style={{ marginTop: 20, maxWidth: '70ch' }}>The food photos are stand-ins too. Replace them with pictures of what you serve: open a dish under Menu and add a photo.</p></>;
}
