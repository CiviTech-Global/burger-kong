import { getShop } from '../../../../lib/data.ts';
export { default, generateMetadata } from './view.tsx';
export const generateStaticParams = async () => (await getShop()).menu.products.map((p) => ({ kingdom: p.kingdom, slug: p.slug }));
