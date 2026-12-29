import { createReadStream } from 'node:fs';
import { mkdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import sharp from 'sharp';
import type { Photo } from '../lib/types.ts';
import { ApiError, fail } from './http.ts';

export const MAX_UPLOAD = 25 * 1024 * 1024;
const WIDTHS = [480, 960, 1600];
/** Re-encodes a photo at every width the site uses. Decoding it proves it is one, and drops location and other metadata. */
export async function storePhoto(dir: string, bytes: Buffer, alt: string): Promise<Photo> {
  const id = crypto.randomUUID();
  await mkdir(dir, { recursive: true });
  try {
    const base = await sharp(bytes, { limitInputPixels: 100_000_000, failOn: 'error' }).rotate().toBuffer({ resolveWithObject: true });
    if (base.info.width < 480) fail(422, 'too_small', 'Use a photo at least 480 pixels wide.');
    const widths = WIDTHS.filter((w) => w <= base.info.width);
    for (const w of widths) await sharp(base.data).resize(w).webp({ quality: 82 }).toFile(join(/* turbopackIgnore: true */ dir, `${id}-${w}.webp`));
    return { src: `/api/media/${id}`, widths, width: base.info.width, height: base.info.height, alt };
  } catch (e) { await removePhoto(dir, `/api/media/${id}`); if (e instanceof ApiError) throw e; fail(422, 'bad_picture', 'That file couldn’t be read as a photo. Use JPEG, PNG, WebP or AVIF.'); }
}
export async function removePhoto(dir: string, src: string | undefined) {
  const id = src?.match(/^\/api\/media\/([0-9a-f-]{36})$/)?.[1];
  if (id) await Promise.all(WIDTHS.map((w) => rm(join(/* turbopackIgnore: true */ dir, `${id}-${w}.webp`), { force: true })));      // built-in photos are never deleted
}
export async function servePhoto(dir: string, name: string) {
  const path = /^[0-9a-f-]{36}-\d{3,4}\.webp$/.test(name) ? join(/* turbopackIgnore: true */ dir, name) : null, info = path ? await stat(/* turbopackIgnore: true */ path).catch(() => null) : null;
  if (!path || !info) fail(404, 'not_found', 'Not found.');
  return new Response(Readable.toWeb(createReadStream(/* turbopackIgnore: true */ path)) as ReadableStream, { headers: { 'Content-Type': 'image/webp', 'Content-Length': String(info.size), 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } });
}
