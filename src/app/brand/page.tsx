import { Kong, Wordmark, type Mood } from '../../components/kong.tsx';
import { Scene } from '../../components/pic.tsx';
import { asset, meta } from '../../lib/site.ts';
export const metadata = meta('The brand', 'The BURGER KONG! logo, colors, type and Kong himself, with files to download.', '/brand/');
const COLORS = [['King Black', '#171717', '#FFF2D9', 'The base. Everything starts here.'], ['Fire Red', '#E23B27', '#FFFFFF', 'Appetite and action.'], ['Golden Yellow', '#FFC629', '#171717', 'Cheese, the crown, the highlight.'], ['Warm Cream', '#FFF2D9', '#171717', 'Buns, text on black, paper.'], ['Clean White', '#FFFFFF', '#171717', 'Sparingly.'], ['Deep Charcoal', '#292929', '#FFF2D9', 'What sits on black.']] as const, MOODS: [Mood, string][] = [['grin', 'Grin. His default.'], ['wink', 'Wink. Something was added.'], ['hungry', 'Hungry. The cart is empty.'], ['sleep', 'Asleep. We’re closed.']];
export default function Page() {
  return (
    <>
      <section className="band on-black"><h1 className="roar h1">Wear the crown well</h1><p className="lede" style={{ marginTop: 22 }}>Kong is the O. He belongs in the middle of the name, and he’s happy to stand alone once people know him.</p></section>
      <section className="marks" aria-label="Logo on each color">{['black', 'yellow', 'red', 'cream'].map((c) => <div key={c} className={`on-${c}`}><Wordmark /><span className="row" style={{ marginTop: 28 }}><a className="link" href={asset(`/brand/wordmark-on-${c}.svg`)} download>Logo on {c}</a><a className="link" href={asset(`/brand/kong-on-${c}.svg`)} download>Kong on {c}</a></span></div>)}</section>
      <section className="band on-cream"><h2 className="roar h2" style={{ marginBottom: 40 }}>Four moods</h2><ul className="moods">{MOODS.map(([m, t]) => <li key={m}><Kong mood={m} />{t}</li>)}</ul></section>
      <section className="band on-black"><h2 className="roar h2" style={{ marginBottom: 36 }}>Narrow to talk, wide to roar</h2><p className="flex-demo" role="img" aria-label="Big burgers, set in four widths">{[62, 84, 104, 125].map((w) => <span key={w} aria-hidden="true" style={{ fontStretch: `${w}%` }}>Big burgers</span>)}</p><p style={{ marginTop: 24, maxWidth: '60ch' }}>One typeface, Archivo, used across its whole width. Headlines go wide and heavy. Everything else stays calm.</p></section>
      <ul className="swatches">{COLORS.map(([n, h, t, u]) => <li key={h} style={{ background: h, color: t }}><span style={{ fontSize: h === '#E23B27' ? '1.2rem' : undefined, fontWeight: 800 }}>{n}<br />{h}<br />{u}</span></li>)}</ul>
      <section className="band on-black"><h2 className="roar h2">On the table</h2><Scene className="fade-sides" name="packaging" widths={[800, 1400, 2000]} ratio={[2000, 1400]} alt="Packaging: a black paper bag with Kong’s face, a yellow burger box with the logo on each side, and a red cup patterned with small Kongs" /></section>
    </>
  );
}
