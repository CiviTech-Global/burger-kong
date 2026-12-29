import { asset } from '../lib/site.ts';
import type { Photo } from '../lib/types.ts';
import { Kong } from './kong.tsx';
/** A dish. With no photo yet, Kong stands in for it. */
export function Pic({ photo, sizes, eager, className = '', alt }: { photo: Photo | null; sizes: string; eager?: boolean; className?: string; alt?: string }) {
  if (!photo) return <Kong mood="wink" className={className} />;
  const src = (w: number) => `${asset(photo.src)}-${w}.webp`;
  return <img className={`${photo.cut ? '' : 'plain '}${className}`} src={src(photo.widths[Math.min(1, photo.widths.length - 1)]!)} srcSet={photo.widths.map((w) => `${src(w)} ${w}w`).join(', ')} sizes={sizes} width={photo.width} height={photo.height} alt={alt ?? photo.alt} loading={eager ? 'eager' : 'lazy'} decoding={eager ? 'sync' : 'async'} fetchPriority={eager ? 'high' : undefined} />;
}
export const Crown = () => <svg className="crown" viewBox="42 -2 116 66" aria-hidden="true"><path d="M55 57L47 17C46 12 51 10 54 13L75 31L96 4C98 1 102 1 104 4L125 31L146 13C149 10 154 12 153 17L145 57C118 48 82 48 55 57Z" fill="var(--crown)" /><path d="M69 42c4-6 8-3 6 3c-3 4-8 3-6-3ZM97 38c1-7 6-7 7 0c-1 5-6 5-7 0ZM131 42c-4-6-8-3-6 3c3 4 8 3 6-3Z" fill="var(--ink)" /></svg>;
/** A full-width picture from public/media/scenes. */
export const Scene = ({ name, widths, alt, ratio, className = '' }: { name: string; widths: number[]; alt: string; ratio: [number, number]; className?: string }) => <img className={className} src={asset(`/media/scenes/${name}-${widths.at(-1)}.webp`)} srcSet={widths.map((w) => `${asset(`/media/scenes/${name}-${w}.webp`)} ${w}w`).join(', ')} sizes="100vw" width={ratio[0]} height={ratio[1]} alt={alt} loading="lazy" decoding="async" />;
