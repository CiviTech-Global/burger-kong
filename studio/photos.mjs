// Turns the source photographs into the menu's cutouts: outline, matching grade, contact shadow, every size the site needs.
// Sources and licences: src/content/credits.json. Put the originals in studio/.cache/raw, then:
//   npm i --no-save @techstark/opencv-js && node studio/photos.mjs [names]
import fs from 'node:fs';
import sharp from 'sharp';
import cvm from '@techstark/opencv-js';
const cv = cvm instanceof Promise ? await cvm : cvm.Mat ? cvm : await new Promise((r) => { cvm.onRuntimeInitialized = () => r(cvm); });
const RAW = process.env.RAW ?? 'studio/.cache/raw', CUT = 'studio/.cache/cut', OUT = 'public/media/menu';
for (const d of [CUT, OUT]) fs.mkdirSync(d, { recursive: true });

// e: ellipse [cx, cy, rx, ry] around the dish, in fractions of the photo, refined by GrabCut. in: how much of it is certainly food.
// key: keep only warm, saturated food inside e. path: an exact outline on a grid of the given size, for glass and round plates; or lines and their thickness.
// at: 'table' stands on its base, 'above' is seen from overhead. light/sat even out the different cameras.
const SHOTS = {
  'the-king': { src: '9506b12271', e: [.505, .51, .42, .47], in: .62, light: 1.05, sat: 1.12, big: true },
  'big-crown': { src: '6066b122df', e: [.52, .53, .42, .44], in: .6, light: 1.02, sat: 1.12 },
  'golden-crunch': { src: '426b1226d4', e: [.5, .49, .47, .45], in: .6, light: 1.05, sat: 1.12 },
  firestorm: { src: '8216b122db', e: [.495, .51, .46, .46], in: .6, light: 1.02, sat: 1.1 },
  'royal-smash': { src: 'double', path: [480, 360, 'M128 132Q124 72 190 43Q260 22 330 42Q410 70 430 130Q438 160 424 188L427 225L430 250Q424 288 380 306Q310 322 240 316Q172 310 152 284L142 266L127 240L120 216L132 205L112 180L114 152L130 165L138 158Z'], light: 1, sat: 1.05 },
  'night-shift': { src: '31865c7d75', e: [.34, .53, .27, .36], in: .6, light: 1, sat: .86 },
  'garden-king': { src: '471695d0a6', e: [.295, .695, .24, .19], in: .6, light: .98, sat: .96 },
  'pink-kong': { src: 'pickled', path: [480, 360, 'M142 150L142 120Q165 62 240 49Q320 54 345 118L342 132L333 137L334 150L342 160L344 190L331 208L355 222L350 236L346 267Q240 276 141 267L139 240L158 222L160 205L154 185L158 160L162 148Z'], light: 1.02, sat: 1 },
  'the-original': { src: 'dark', e: [.29, .57, .245, .42], in: .62, light: 1.45, sat: 1.35 },
  pepperoni: { src: '8366ab8b8a', at: 'above', e: [.505, .505, .425, .425], in: .93, light: 1, sat: 1.18 },
  'four-cheese-forest': { src: '5946a25d9d', at: 'above', path: [480, 360, 'M25 186A149 154 0 1 1 323 186A149 154 0 1 1 25 186Z'], light: .98, sat: 1.08 },
  margherita: { src: '70869c7538', at: 'above', e: [.525, .585, .46, .355], in: .92, light: 1.05, sat: 1.08 },
  'garden-party': { src: '84769c4b06', at: 'above', e: [.505, .53, .38, .405], in: .9, light: 1, sat: .94 },
  'bbq-chicken-pizza': { src: '542696f2b5', at: 'above', e: [.55, .49, .4, .43], in: .85, light: 1.08, sat: 1.05 },
  wings: { src: '8096973294', at: 'above', e: [.49, .56, .5, .34], in: .62, light: 1.08, sat: 1.12 },
  bites: { src: '1396aace92', at: 'above', path: [480, 460, 'M19 235A221 200 0 1 1 461 235A221 200 0 1 1 19 235Z'], light: 1.02, sat: 1.12 },
  tenders: { src: 'tenders', at: 'above', key: true, e: [.5, .47, .52, .47], light: 1.04, sat: 1.02 },
  fries: { src: '2336985ee3', at: 'above', key: true, e: [.57, .37, .43, .34], light: 1.06, sat: 1.12 },
  'loaded-fries': { src: '776a682406', at: 'above', path: [480, 442, 'M88 14L380 14Q440 16 452 72L468 330Q470 405 400 420L180 428Q100 424 76 372L3 373L1 340L52 318L50 212L40 196L52 180Q50 100 62 50Q70 20 88 14Z'], light: 1, sat: 1.06 },
  'mozzarella-sticks': { src: 'mozz', at: 'above', path: [480, 360, 'M190 90L296 93', 37, 'M214 132L342 134', 36, 'M238 170L352 174', 47, 'M236 208L374 267', 42, 'M136 146L136 247', 45, 'M181 134L186 218', 44], light: 1.02, sat: 1.05 },
  'iced-tea': { src: '10368db8b7', path: [480, 640, 'M150 238C152 170 368 170 371 240Q371 256 364 274L305 474C298 512 222 514 212 480L156 270Q150 254 150 238ZM6 81L92 91Q142 94 160 112Q180 138 214 204L196 212Q168 146 148 118Q138 106 90 105L6 95Z'], light: 1, sat: 1.12 },
  'black-cherry': { src: '2166a230f0', path: [426, 640, 'M95 174C95 156 330 150 331 170L303 588C300 616 136 616 132 588Z'], light: 1.05, sat: 1.15 },
  'caramel-shake': { src: '512632c56b', path: [480, 320, 'M279 66Q276 48 292 46Q306 36 322 42Q352 48 368 66L373 72L370 124Q368 180 346 238L343 258L348 276Q325 284 302 276L306 258L302 238Q280 170 279 122L276 116Q276 90 279 66Z'], light: 1.02, sat: 1.1 },
  'berry-shake': { src: '23569c7e55', path: [480, 640, 'M182 280L176 78L188 76L203 262Q214 244 240 238Q255 226 280 232Q298 246 297 278L300 310Q308 320 307 340L305 495Q300 517 245 517Q185 517 180 495L178 465Q140 462 134 430Q130 385 142 352Q155 338 178 336L180 312ZM176 353Q155 352 150 375Q144 420 152 440Q160 452 177 452Z'], light: 1.06, sat: 1.2 },
  'chocolate-shake': { src: '8646b05cff', path: [480, 640, 'M127 172C127 162 140 157 162 156L135 16L160 12L186 154C260 150 384 154 384 172C386 230 370 290 362 320C362 420 325 500 292 590L296 640L200 640L206 590C175 500 148 420 146 320C135 290 124 230 127 172Z'], light: .98, sat: 1.12 },
  sundae: { src: '3676aaa3bf', path: [480, 640, 'M30 245L55 240Q80 225 110 235Q115 215 140 200Q150 160 160 110Q185 80 205 72Q225 62 238 78Q265 90 285 120Q315 130 320 165Q335 200 330 225Q380 215 428 235Q430 250 395 268Q370 290 355 330Q330 400 265 450Q262 480 265 500Q275 530 330 560Q360 590 350 610Q330 638 235 638Q130 638 118 610Q115 580 170 555Q205 535 208 500Q212 475 205 452Q150 400 130 340Q110 290 75 278Q35 265 30 245Z'], light: 1, sat: 1.05 },
};
// Combos are built from the same cutouts: [dish, width, x, y of its base], in fractions of the frame, back to front.
const SETS = {
  'king-combo': [['fries', .42, .74, .8], ['black-cherry', .25, .2, .9], ['the-king', .62, .5, .97]],
  'smash-combo': [['fries', .4, .24, .78], ['iced-tea', .34, .8, .92], ['royal-smash', .58, .48, .97]],
  'double-trouble': [['golden-crunch', .52, .71, .84], ['the-king', .58, .33, .97]],
  'chicken-feast': [['tenders', .56, .7, .7], ['bites', .5, .27, .74], ['wings', .5, .55, .99]],
  'pizza-party': [['pepperoni', .6, .68, .74], ['garden-party', .62, .34, .99]],
  'family-feast': [['pepperoni', .5, .72, .6], ['loaded-fries', .36, .16, .6], ['tenders', .38, .47, .55], ['big-crown', .34, .8, .97], ['golden-crunch', .34, .21, .97], ['the-king', .42, .5, .995]],
};
const S = 760;
async function outline(n) {
  const j = SHOTS[n], file = `${RAW}/${j.src}.jpg`, rgb = await sharp(file).rotate().removeAlpha().toBuffer(), { width: W, height: H } = await sharp(rgb).metadata();
  let up;
  if (j.path) { const [vw, vh, d, ...rest] = j.path, lines = rest.length ? [d, ...rest].flatMap((v, i, a) => (i % 2 ? [] : [`<path d="${v}" stroke="#fff" stroke-width="${a[i + 1]}" stroke-linecap="round"/>`])).join('') : `<path d="${d}" fill="#fff" fill-rule="evenodd"/>`; up = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${vw} ${vh}" preserveAspectRatio="none"><rect width="100%" height="100%"/>${lines}</svg>`)).blur(1.2).extractChannel(0).raw().toBuffer(); }
  else {
    const k = S / Math.max(W, H), w = Math.round(W * k), h = Math.round(H * k), small = await sharp(rgb).resize(w, h, { fit: 'fill' }).raw().toBuffer(), img = cv.matFromArray(h, w, cv.CV_8UC3, small), mask = new cv.Mat(h, w, cv.CV_8UC1, new cv.Scalar(cv.GC_BGD));
    const [cx, cy, rx, ry] = j.e, c = new cv.Point(Math.round(cx * w), Math.round(cy * h)), el = (f, v) => cv.ellipse(mask, c, new cv.Size(Math.round(rx * w * f), Math.round(ry * h * f)), 0, 0, 360, new cv.Scalar(v), -1);
    el(1.06, cv.GC_PR_BGD); el(.94, cv.GC_PR_FGD);
    if (j.key) for (let i = 0; i < w * h; i++) { const r = small[i * 3], g = small[i * 3 + 1], b = small[i * 3 + 2], mx = Math.max(r, g, b), sat = mx ? (mx - Math.min(r, g, b)) / mx : 0, x = (i % w) / w, y = Math.floor(i / w) / h, inside = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1; mask.data[i] = !inside || sat < .3 || r < g || g < b ? cv.GC_BGD : sat > .52 && mx > 90 ? cv.GC_FGD : cv.GC_PR_FGD; }
    else el(j.in, cv.GC_FGD);
    const a = new cv.Mat(), b = new cv.Mat(); cv.grabCut(img, mask, new cv.Rect(), a, b, j.key ? 2 : 7, cv.GC_INIT_WITH_MASK);
    const out = new cv.Mat(h, w, cv.CV_8UC1); for (let i = 0; i < w * h; i++) out.data[i] = mask.data[i] & 1 ? 255 : 0;
    const K = (n) => cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(n, n)); cv.morphologyEx(out, out, cv.MORPH_OPEN, K(5)); cv.morphologyEx(out, out, cv.MORPH_CLOSE, K(9));
    const cs = new cv.MatVector(); cv.findContours(out, cs, new cv.Mat(), cv.RETR_EXTERNAL, cv.CHAIN_APPROX_NONE);
    const areas = Array.from({ length: cs.size() }, (_, i) => cv.contourArea(cs.get(i))), most = Math.max(...areas), f = cv.Mat.zeros(h, w, cv.CV_8UC1);
    areas.forEach((v, i) => { if (j.key ? v > most * .02 : v === most) cv.drawContours(f, cs, i, new cv.Scalar(255), -1); });
    if (j.key) for (let i = 0; i < w * h; i++) if (!out.data[i]) f.data[i] = 0;
    cv.erode(f, f, K(3));
    up = await sharp(Buffer.from(f.data), { raw: { width: w, height: h, channels: 1 } }).resize(W, H, { fit: 'fill', kernel: 'cubic' }).blur(1 + 1.1 / k).linear(3.2, -255 * 1.25).toColourspace('b-w').raw().toBuffer();
  }
  // Grade: same white, a little more contrast, light falling off toward the base as it would under one key light.
  const graded = await sharp(rgb).modulate({ brightness: j.light, saturation: j.sat }).linear([1.09, 1.07, 1.03], [-10, -11, -9]).toBuffer(), cut = await sharp(graded).joinChannel(up, { raw: { width: W, height: H, channels: 1 } }).png().toBuffer(), t = await sharp(cut).trim({ threshold: 8 }).toBuffer({ resolveWithObject: true });
  const shade = Buffer.from(`<svg width="${t.info.width}" height="${t.info.height}"><defs><linearGradient id="g" x2="0" y2="1"><stop offset=".55" stop-opacity="0"/><stop offset="1" stop-opacity="${j.at === 'above' ? .16 : .42}"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`);
  await sharp(t.data).composite([{ input: shade, blend: 'atop' }]).png({ compressionLevel: 3 }).toFile(`${CUT}/${n}.png`);
}
/** One dish placed in a frame, with its shadow. x is the middle; y is where it stands. */
async function place(n, width, x, y, W, H) {
  const above = SHOTS[n].at === 'above', img = await sharp(`${CUT}/${n}.png`).resize({ width: Math.round(width * W), height: Math.round(H * .93), fit: 'inside' }).toBuffer({ resolveWithObject: true }), { width: w, height: h } = img.info, left = Math.round(x * W - w / 2), top = Math.round(y * H - h), layers = [];
  if (above) { const a = await sharp(img.data).extractChannel(3).linear(.62).toBuffer(), pad = 60, sh = await sharp({ create: { width: w, height: h, channels: 3, background: '#000' } }).joinChannel(a).extend({ top: pad, bottom: pad, left: pad, right: pad, background: '#0000' }).png().toBuffer(); layers.push({ input: await sharp(sh).blur(W / 70).toBuffer(), left: left - pad, top: top - pad + Math.round(H * .022) }); }
  else layers.push({ input: Buffer.from(`<svg width="${W}" height="${H}"><defs><filter id="a" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="${W / 46}"/></filter><filter id="b" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="${W / 160}"/></filter></defs><ellipse cx="${x * W}" cy="${y * H - h * .025}" rx="${w * .5}" ry="${h * .05}" opacity=".7" filter="url(#a)"/><ellipse cx="${x * W}" cy="${y * H - h * .02}" rx="${w * .36}" ry="${h * .024}" opacity=".85" filter="url(#b)"/></svg>`), left: 0, top: 0 });
  layers.push({ input: img.data, left, top }); return layers;
}
async function frame(layers, W, H) {
  // Layers may hang over the edge, so compose on a larger sheet and cut the frame out of it.
  const P = 200, big = await sharp({ create: { width: W + 2 * P, height: H + 2 * P, channels: 4, background: '#0000' } }).composite(layers.map((l) => ({ ...l, left: l.left + P, top: l.top + P }))).png().toBuffer();
  return sharp(big).extract({ left: P, top: P, width: W, height: H }).png().toBuffer();
}
async function save(n, png, widths) { for (const w of widths) await sharp(png).resize(w).webp({ quality: 80, alphaQuality: 88, effort: 5 }).toFile(`${OUT}/${n}-${w}.webp`); }
const only = process.argv.slice(2), want = (n) => !only.length || only.includes(n);
for (const n of Object.keys(SHOTS)) if (want(n)) {
  await outline(n);
  const j = SHOTS[n], W = j.big ? 1800 : 1200, H = W * .875, m = await sharp(`${CUT}/${n}.png`).metadata(), tall = m.height > m.width * 1.15;
  await save(n, await frame(await place(n, tall ? .7 : .9, .5, j.at === 'above' ? Math.min(.965, .5 + (m.height / m.width) * .9 / .875 / 2) : .955, W, H), W, H), j.big ? [480, 960, 1800] : [480, 960]);
}
for (const [n, set] of Object.entries(SETS)) if (want(n)) { const W = 1200, H = 1050, layers = []; for (const [d, w, x, y] of set) layers.push(...await place(d, w, x, y, W, H)); await save(n, await frame(layers, W, H), [480, 960]); }
console.log('ready', only.join(' ') || 'all'); process.exit(0);
