import { MenuBrowser } from '../../components/menu.tsx';
import { meta } from '../../lib/site.ts';
export const metadata = meta('Menu', 'Burgers first, then pizza, fried chicken, sides, shakes and feasts. Make any of them your own.', '/menu/');
export default function Page() { return <MenuBrowser />; }
