import credits from '../../content/credits.json';
import { Tabs } from '../../components/legal-tabs.tsx';
import { getShop } from '../../lib/data.ts';
import { allergensOf, presets } from '../../lib/pricing.ts';
import { meta } from '../../lib/site.ts';
export const metadata = meta('Allergens, privacy and credits', 'Allergens for every dish, what we do with your details, and who took the photos.', '/legal/');
export default async function Page() {
  const { menu, settings: s } = await getShop(), food = menu.products.filter((p) => !p.slots.length), sample = menu.products.some((p) => p.sample), ask = s.contact.email || s.contact.phone;
  return (
    <>
      <section className="on-black wrap menu-head"><h1 className="roar h2">The small print, full size</h1></section><Tabs />
      <section id="allergens" className="band on-cream"><h2 className="roar h2" style={{ marginBottom: 24 }}>Allergens</h2>
        <p className={sample ? 'alert bad' : 'lede'} style={{ maxWidth: 760 }}>{sample ? 'These are sample entries for a sample menu. They have not been checked by a kitchen. Don’t use them to decide what is safe to eat.' : 'Everything is made in one kitchen, so we can’t promise any dish is free of traces. Tell us about a serious allergy before you order.'}</p>
        <div className="scroll" style={{ marginTop: 28 }}><table className="table"><thead><tr><th>Dish</th><th>Contains, as it normally comes</th></tr></thead><tbody>{food.map((p) => <tr key={p.id}><th scope="row">{p.name}</th><td>{new Intl.ListFormat('en').format(allergensOf({ product: p.id, options: presets(p, menu), slots: {} }, menu)) || 'None of the listed allergens'}</td></tr>)}</tbody></table></div>
        <p style={{ marginTop: 20 }}>Extras can add to this. Each dish’s page updates its list as you choose.</p>
      </section>
      <section id="privacy" className="band on-black"><div className="prose"><h2 className="roar h2" style={{ margin: 0 }}>Privacy</h2>
        <p style={{ marginTop: 24 }}>This describes what the website does. The restaurant still needs to add its legal name, and any rules that apply where it trades, before opening for orders.</p>
        <h3>What we keep</h3><ul><li>To make an order: your name, email, phone, what you ordered and, for delivery, your address.</li><li>If you create an account: the same, plus your points, saved addresses and, if you tell us, your birthday.</li><li>Card details never reach us. Card payments happen on Stripe’s own page, and we’re told only whether they worked.</li></ul>
        <h3>Who sees it</h3><p>Staff at the order desk see your contact details. The kitchen sees only the order. We don’t sell anything to anyone, and there are no advertising or tracking scripts on this site.</p>
        <h3>On your device</h3><p>Your cart is saved in your browser until you order or empty it. Signing in sets one cookie, which is needed to keep you signed in.</p>
        <h3>Leaving</h3><p>You can delete your account from your account page. Past orders stay for the accounts, with your name, contact details and address removed.{ask ? ` For anything else, contact ${ask}.` : ''}</p></div></section>
      <section id="photos" className="band on-cream"><h2 className="roar h2" style={{ marginBottom: 24 }}>Photo credits</h2><p className="lede">The food photos are free-to-use pictures standing in for the restaurant’s own. They show the style of a dish, not the dish you’ll be served.</p>
        <div className="scroll" style={{ marginTop: 28 }}><table className="table small"><thead><tr><th>Used for</th><th>Photo</th><th>Licence</th><th>Changes</th></tr></thead><tbody>{credits.map((c) => <tr key={c.used}><th scope="row">{menu.products.find((p) => p.photo?.src.endsWith(`/${c.used}`))?.name ?? c.used}</th><td><a href={c.link} rel="noopener">{c.credit}</a></td><td>{c.licence === 'CC0' ? 'CC0' : <a href="https://creativecommons.org/licenses/by/3.0/" rel="noopener">{c.licence}</a>}</td><td>{c.changes}</td></tr>)}</tbody></table></div>
        <p style={{ marginTop: 20 }}>Kong, the logo and the packaging were drawn for BURGER KONG! The typeface is Archivo, under the SIL Open Font License.</p></section>
    </>
  );
}
