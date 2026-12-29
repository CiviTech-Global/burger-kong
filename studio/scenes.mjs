// Finishes the full-width pictures and the share image.  node studio/scenes.mjs
import fs from 'node:fs'; import sharp from 'sharp';
fs.mkdirSync('public/media/scenes', { recursive: true });
const save = async (name, img, widths) => { for (const w of widths) await sharp(img).resize(w).webp({ quality: 80, effort: 5 }).toFile(`public/media/scenes/${name}-${w}.webp`); };
// Packaging: fade every edge into King Black so the picture has no frame.
{ const src = await sharp('studio/.cache/packaging.png').removeAlpha().toBuffer(), { width: w, height: h } = await sharp(src).metadata();
  const fade = Buffer.from(`<svg width="${w}" height="${h}"><defs><linearGradient id="x"><stop stop-color="#171717"/><stop offset=".1" stop-color="#171717" stop-opacity="0"/><stop offset=".88" stop-color="#171717" stop-opacity="0"/><stop offset="1" stop-color="#171717"/></linearGradient><linearGradient id="y" x2="0" y2="1"><stop stop-color="#171717"/><stop offset=".08" stop-color="#171717" stop-opacity="0"/><stop offset=".84" stop-color="#171717" stop-opacity="0"/><stop offset="1" stop-color="#171717"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#x)"/><rect width="100%" height="100%" fill="url(#y)"/></svg>`);
  await save('packaging', await sharp(await sharp(src).composite([{ input: Buffer.from(`<svg width="${w}" height="${h}"><rect width="100%" height="100%" fill="#0b0b0b"/></svg>`), blend: 'lighten' }]).toBuffer()).composite([{ input: fade }]).png().toBuffer(), [800, 1400, 2000]); }
// The grill and the neon sign: darker, warmer, closer to the palette.
await save('grill', await sharp('studio/.cache/raw/82862019dc.jpg').modulate({ brightness: .8, saturation: .9 }).tint('#ffd9b8').linear(1.15, -22).toBuffer(), [800, 1536]);
await save('neon', await sharp('studio/.cache/raw/12265a9562.jpg').linear(1.05, -4).toBuffer(), [800, 1536]);
// Share image
{ const W = 1200, H = 630, burger = await sharp('public/media/menu/the-king-1800.webp').resize(700).toBuffer(), mark = await sharp('public/brand/wordmark-on-black.svg', { density: 200 }).resize(500).toBuffer(), glow = Buffer.from(`<svg width="${W}" height="${H}"><defs><radialGradient id="g" cx=".72" cy=".55" r=".55"><stop stop-color="#E23B27" stop-opacity=".85"/><stop offset="1" stop-color="#171717" stop-opacity="0"/></radialGradient></defs><rect width="100%" height="100%" fill="#171717"/><rect width="100%" height="100%" fill="url(#g)"/></svg>`);
  await sharp(glow).composite([{ input: burger, left: 500, top: 8 }, { input: mark, left: 56, top: 228 }]).jpeg({ quality: 86 }).toFile('public/share.jpg'); }
