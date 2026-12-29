'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { can, isStaff } from '../lib/options.ts';
import { useShop } from '../lib/shop.tsx';
import { LIVE } from '../lib/site.ts';
import { Dialog } from './dialog.tsx';
import { Bag, Burger, Close, Person } from './icons.tsx';
import { Kong, Wordmark } from './kong.tsx';

const LINKS = [['/menu/', 'Menu'], ['/deals/', 'Deals'], ['/story/', 'The Kingdom'], ['/visit/', 'Visit']] as const;
export function Header() {
  const path = usePathname(), { count, setCart, me, ready } = useShop(), [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const here = (h: string) => (path.startsWith(h) ? ('page' as const) : undefined), desk = isStaff(me?.role) ? '/admin/' : null;
  return (
    <header className="head">
      <Link href="/" className="logo" aria-label="BURGER KONG! Home"><Wordmark /></Link>
      <nav aria-label="Main">{LINKS.map(([h, n]) => <Link key={h} href={h} aria-current={here(h)}>{n}</Link>)}</nav>
      <div className="tools">
        {LIVE && desk && <Link className="link account small" href={desk}>{can(me?.role, 'orders') ? 'Administration' : 'Kitchen'}</Link>}
        {LIVE && <Link className="round quiet account" href="/account/" aria-label={me ? 'Your account' : 'Sign in'}><Person /></Link>}
        <button className="bag" onClick={() => setCart(true)} aria-label={`Your order, ${count} ${count === 1 ? 'item' : 'items'}`}><Bag />Order{ready && count > 0 && <b className="num">{count}</b>}</button>
        <button className="round quiet open-nav" onClick={() => setOpen(true)} aria-label="Open menu"><Burger /></button>
      </div>
      <Dialog open={open} onClose={() => setOpen(false)} className="nav-sheet on-yellow" label="Site menu">
        <div className="bar"><span className="logo" style={{ width: 112 }}><Wordmark /></span><button className="round quiet" onClick={() => setOpen(false)} aria-label="Close menu"><Close /></button></div>
        <nav aria-label="Phone">{LINKS.map(([h, n]) => <Link key={h} className="roar" href={h} onClick={() => setOpen(false)} aria-current={here(h)}>{n}</Link>)}{LIVE && <Link className="roar" href="/account/" onClick={() => setOpen(false)}>{me ? 'Account' : 'Sign in'}</Link>}{LIVE && desk && <Link className="roar" href={desk} onClick={() => setOpen(false)}>Admin</Link>}</nav>
        <Kong mood="wink" />
      </Dialog>
    </header>
  );
}
