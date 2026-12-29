import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Drawers } from '../components/drawers.tsx';
import { Footer } from '../components/footer.tsx';
import { Header } from '../components/header.tsx';
import { ShopFront } from '../components/outside.tsx';
import { getShop } from '../lib/data.ts';
import { ShopProvider } from '../lib/shop.tsx';
import { asset, LIVE, meta, NAME, SITE } from '../lib/site.ts';
import { archivo } from './fonts.ts';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(SITE), ...meta(`${NAME} Big burgers. Bigger cravings.`, 'Big, stacked, properly messy burgers. Order for pickup or delivery, build your own, or feed the whole troop.', '/'),
  title: { default: `${NAME} Big burgers. Bigger cravings.`, template: `%s | ${NAME}` }, applicationName: NAME, icons: { icon: asset('/icon.svg'), apple: asset('/apple-icon.png') },
  // The copy without a server carries a sample menu, so search engines are asked to leave it alone.
  ...(LIVE ? {} : { robots: { index: false, follow: true } }),
};
export const viewport: Viewport = { themeColor: '#171717', width: 'device-width', initialScale: 1 };
export default async function Layout({ children }: { children: ReactNode }) {
  const shop = await getShop(), sample = shop.menu.products.some((p) => p.sample);
  return (
    <html lang="en" className={archivo.variable} data-scroll-behavior="smooth">
      <body>
        <a className="skip" href="#main">Skip to the page</a>
        <ShopProvider shop={shop}>
          <ShopFront>{(!LIVE || sample) && <p className="notice">{LIVE ? 'Sample menu. Names, recipes and prices are placeholders until the restaurant approves them.' : 'Preview. Browse and build an order; it can’t be placed here. The menu and prices are samples.'}</p>}
          <Header /></ShopFront>
          <main id="main" tabIndex={-1} style={{ outline: 'none' }}>{children}</main>
          <ShopFront><Footer settings={shop.settings} /></ShopFront>
          <Drawers />
        </ShopProvider>
      </body>
    </html>
  );
}
