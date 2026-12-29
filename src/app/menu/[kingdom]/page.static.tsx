import { KINGDOMS } from '../../../lib/options.ts';
export { default, generateMetadata } from './view.tsx';
export const generateStaticParams = () => KINGDOMS.map((kingdom) => ({ kingdom }));
