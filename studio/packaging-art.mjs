// Print artwork for the packaging render: flat images that studio/packaging.py wraps around the models.
import fs from 'node:fs'; import sharp from 'sharp';
fs.mkdirSync('studio/.cache/art', { recursive: true });
const svg = (n) => fs.readFileSync(`public/brand/${n}.svg`, 'utf8').replace('<svg ', '<svg preserveAspectRatio="xMidYMid meet" ');
const put = (n, x, y, w, h, turn = "") => `<g ${turn}>${svg(n).replace("<svg ", `<svg x="${x}" y="${y}" width="${w}" height="${h}" `)}</g>`;
const make = (name, w, h, body) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`)).png().toFile(`studio/.cache/art/${name}.png`);
const tile = (n, w, h, cw, ch, s) => { let o = ''; for (let r = -1; r * ch < h; r++) for (let c = -1; c * cw < w; c++) o += put(n, c * cw + (r % 2 ? cw / 2 : 0), r * ch, s, s); return o; };
await Promise.all([
  make('bag-front', 1200, 1700, `<rect width="1200" height="1700" fill="#171717"/>${put('kong-on-black', 150, 420, 900, 900)}${put('wordmark-on-black', 300, 1390, 600, 205)}`),
  make('bag-side', 700, 1700, `<rect width="700" height="1700" fill="#E23B27"/>${put('wordmark-on-red', -390, 600, 1480, 505, 'transform="rotate(-90 350 850)"')}`),
  make('box-top', 1200, 1200, `<rect width="1200" height="1200" fill="#FFC629"/>${put('kong-on-yellow', 250, 250, 700, 700)}`),
  make('box-side', 1400, 420, `<rect width="1400" height="420" fill="#FFC629"/>${put('wordmark-on-yellow', 330, 70, 740, 280)}`),
  make('box-base', 1400, 420, `<rect width="1400" height="420" fill="#171717"/>`),
  make('cup', 2400, 1200, `<rect width="2400" height="1200" fill="#E23B27"/>${tile('kong-on-red', 2400, 1200, 400, 330, 230)}`),
]);
