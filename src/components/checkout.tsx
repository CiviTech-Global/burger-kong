'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiFailure } from '../lib/api.ts';
import { showDay, showTime, timeSlots } from '../lib/hours.ts';
import type { Mode, PaymentMethod } from '../lib/options.ts';
import { quote as local } from '../lib/pricing.ts';
import { useShop } from '../lib/shop.tsx';
import { LIVE } from '../lib/site.ts';
import type { Quote, SavedAddress } from '../lib/types.ts';
import { Sums } from './drawers.tsx';
import { Alert, Field, useSave } from './form.tsx';
import { Kong } from './kong.tsx';

type Priced = Quote & { times: ReturnType<typeof timeSlots>; lead: number };
const BLANK = { street: '', unit: '', city: '', postcode: '', instructions: '' };
export const PAYING = 'kong.paying';
export function Checkout() {
  const { shop, lines, ready, m, me, clear, setCart } = useShop(), { settings: s, zones } = shop, o = s.ordering, router = useRouter(), key = useRef('');
  const modes = (['pickup', 'delivery'] as Mode[]).filter((x) => o[x] && (x === 'pickup' || zones.length > 0)), pays = (['online', 'handover'] as PaymentMethod[]).filter((x) => (x === 'online' ? shop.onlinePayment : o.payOnHandover));
  const [mode, setMode] = useState<Mode>(modes[0] ?? 'pickup'), [zone, setZone] = useState<string | null>(zones.length === 1 ? zones[0]!.id : null), [typed, setTyped] = useState(''), [code, setCode] = useState(''), [reward, setReward] = useState<string | null>(null), [at, setAt] = useState<string | null>(null), [pay, setPay] = useState<PaymentMethod>(pays[0] ?? 'handover');
  const [who, setWho] = useState({ name: '', email: '', phone: '' }), [address, setAddress] = useState(BLANK), [saved, setSaved] = useState<SavedAddress[]>([]), [note, setNote] = useState(''), [q, setQ] = useState<Priced | null>(null), [failed, setFailed] = useState(''), [round, setRound] = useState(0), { busy, error, fields, run, setError, setFields } = useSave();
  useEffect(() => { if (!me) return; setWho((w) => ({ name: w.name || me.name, email: w.email || me.email, phone: w.phone || me.phone })); api<SavedAddress[]>('/me/addresses').then(setSaved, () => {}); }, [me]);
  const basket = useMemo(() => ({ lines: lines.map(({ key: _, ...l }) => l), mode, zone: mode === 'delivery' ? zone : null, code, reward }), [lines, mode, zone, code, reward]);
  useEffect(() => {
    if (!ready || !basket.lines.length) return;
    let live = true; const now = new Date();
    if (!LIVE) { const z = zones.find((x) => x.id === basket.zone) ?? null, lead = o.prepMinutes + (z?.minutes ?? 0), coded = shop.promos.find((p) => p.code && p.code === code) ?? null, r = local({ lines: basket.lines, menu: shop.menu, settings: s, mode, zone: z, now, automatic: shop.promos.filter((p) => !p.code), coded, reward: null, points: 0, signedIn: false }); if (code && !coded) r.problems.push({ code: 'promo', message: `We don’t know the code ${code}.` }); setQ({ ...r, times: timeSlots(now, lead, s), lead }); return; }
    const t = setTimeout(() => api<Priced>('/quote', 'POST', basket).then((r) => { if (live) { setQ(r); setFailed(''); } }, (e: ApiFailure) => live && setFailed(e.message)), 200);
    return () => { live = false; clearTimeout(t); };
  }, [basket, ready, round, code, mode, o.prepMinutes, s, shop, zones]);
  // A chosen time can fill up or pass while someone is typing.
  const open = q?.times.days.flatMap((d) => d.slots).filter((x) => !x.full) ?? [], time = at && open.some((x) => x.at === at) ? at : q?.times.asap ? null : (open[0]?.at ?? null), closed = q && !q.times.asap && !open.length;
  const promoProblem = q?.problems.find((p) => p.code === 'promo' || p.code === 'reward'), others = q?.problems.filter((p) => p !== promoProblem) ?? [], z = zones.find((x) => x.id === zone);
  if (!ready) return <section className="band on-black" style={{ minHeight: '70vh' }} />;
  if (!lines.length) return <section className="band on-black lost"><Kong mood="hungry" /><h1 className="roar h2">Nothing to check out</h1><p className="lede">Your order is empty.</p><Link className="btn" href="/menu/">See the menu</Link></section>;
  const place = async () => {
    if (!q || !LIVE) return;
    key.current ||= crypto.randomUUID();
    const r = await run(async () => {
      try { return await api<{ token: string; payUrl: string | null }>('/orders', 'POST', { ...basket, requestKey: key.current, ...who, address: mode === 'delivery' ? address : null, at: time, note, payment: pay, expected: q.totals.total }); }
      catch (e) { if (e instanceof ApiFailure && e.status >= 400 && e.status < 500) { key.current = ''; setRound((n) => n + 1); } else if (e instanceof ApiFailure && e.code === 'payment_down') key.current = ''; throw e; }   // after a lost connection the same key is sent again, so one order can't become two
    });
    if (!r) return;
    if (r.payUrl) { try { sessionStorage.setItem(PAYING, r.token); } catch { /* the cart just stays full */ } location.assign(r.payUrl); } else { clear(); router.push(`/order/${r.token}/`); }
  };
  const put = (k: keyof typeof BLANK) => (v: string) => setAddress({ ...address, [k]: v });
  return (
    <section className="band on-black" style={{ paddingTop: 'clamp(36px, 5vw, 72px)' }}>
      <h1 className="roar h2" style={{ marginBottom: 36 }}>Nearly yours</h1>
      <form className="checkout" noValidate onSubmit={(e) => { e.preventDefault(); void place(); }}>
        <div>
          {!o.on && <Alert kind="">{o.message || 'We aren’t taking online orders right now. You can still see what it would cost.'}</Alert>}
          <div className="part-box"><h2>How would you like it?</h2>
            <div className="seg" role="radiogroup" aria-label="Pickup or delivery">{modes.map((x) => <label key={x} className="opt"><input type="radio" name="mode" checked={mode === x} onChange={() => { setMode(x); setAt(null); }} /><span>{x === 'pickup' ? 'Pickup' : 'Delivery'}</span></label>)}</div>
            {mode === 'delivery' && <>
              <fieldset className="pick"><legend><b>Your area</b></legend><div className="opts">{zones.map((x) => <label key={x.id} className="opt"><input type="radio" name="zone" checked={zone === x.id} onChange={() => { setZone(x.id); setFields({}); }} /><span>{x.name}</span><span className="num">{x.fee ? m(x.fee) : 'Free'}</span></label>)}</div>{fields.zone && <p className="err">{fields.zone}</p>}{z && <p className="small dim">{[z.minimum > 0 && `Orders from ${m(z.minimum)}.`, z.freeOver && `Free over ${m(z.freeOver)}.`, z.postcodes.length > 0 && `Postcodes starting ${z.postcodes.join(', ')}.`].filter(Boolean).join(' ')}</p>}</fieldset>
              {saved.length > 0 && <div className="row">{saved.map((a) => <button key={a.id} type="button" className="btn line small" onClick={() => { setAddress({ street: a.street, unit: a.unit, city: a.city, postcode: a.postcode, instructions: a.instructions }); if (zones.some((x) => x.id === a.zone)) setZone(a.zone); }}>Use {a.label}</button>)}</div>}
              <div className="grid2"><Field name="street" label="Street and number" value={address.street} set={put('street')} error={fields['address.street']} autoComplete="address-line1" /><Field name="unit" label="Flat, floor or unit (optional)" value={address.unit} set={put('unit')} autoComplete="address-line2" /><Field name="city" label="Town or city" value={address.city} set={put('city')} error={fields['address.city']} autoComplete="address-level2" /><Field name="postcode" label="Postcode" value={address.postcode} set={put('postcode')} error={fields['address.postcode']} autoComplete="postal-code" /></div>
              <Field name="instructions" label="How do we find you? (optional)" value={address.instructions} set={put('instructions')} placeholder="Blue door, bell doesn’t work" maxLength={240} />
            </>}
          </div>
          <div className="part-box"><h2>When?</h2>
            {closed ? <Alert>There are no free times in the next {o.daysAhead + 1} days. Please try again later.</Alert> : <div className="field"><label htmlFor="when">{mode === 'pickup' ? 'Pickup time' : 'Delivery time'}</label><select id="when" className="input" value={time ?? ''} onChange={(e) => setAt(e.target.value || null)}>{q?.times.asap && <option value="">As soon as possible, about {showTime(q.times.asap, s)}</option>}{q?.times.days.map((d) => <optgroup key={d.date} label={showDay(d.slots[0]!.at, s)}>{d.slots.map((x) => <option key={x.at} value={x.at} disabled={x.full}>{showDay(x.at, s).split(',')[0]}, {showTime(x.at, s)}{x.full ? ' (full)' : ''}</option>)}</optgroup>)}</select>{fields.at && <p className="err">{fields.at}</p>}</div>}
          </div>
          <div className="part-box"><h2>Who’s it for?</h2>
            {LIVE && me === null && <p>Have an account? <Link className="link" href="/account/?next=checkout">Sign in</Link> to earn points. You don’t need one to order.</p>}
            <div className="grid2"><Field name="name" label="Name" value={who.name} set={(name) => setWho({ ...who, name })} error={fields.name} autoComplete="name" /><Field name="phone" label="Phone" type="tel" value={who.phone} set={(phone) => setWho({ ...who, phone })} error={fields.phone} autoComplete="tel" hint="Only if we need to ask about this order." /></div>
            <Field name="email" label="Email" type="email" value={who.email} set={(email) => setWho({ ...who, email })} error={fields.email} autoComplete="email" hint={shop.emails ? 'We’ll send your order there.' : undefined} />
            <Field name="note" label="Anything else for the kitchen? (optional)" value={note} set={setNote} area maxLength={300} />
          </div>
          <div className="part-box"><h2>How will you pay?</h2>
            {pays.length || !LIVE ? <div className="seg" role="radiogroup" aria-label="Payment">{(LIVE ? pays : (['handover'] as PaymentMethod[])).map((x) => <label key={x} className="opt"><input type="radio" name="pay" checked={pay === x} onChange={() => setPay(x)} /><span>{x === 'online' ? 'Card, now' : mode === 'pickup' ? 'When you pick up' : 'When it arrives'}</span></label>)}</div> : <Alert>There’s no way to pay online or in person right now.</Alert>}
            {pay === 'online' && pays.includes('online') && <p className="small dim">You’ll pay on Stripe’s secure page. We never see your card number.</p>}
          </div>
        </div>
        <aside className="side" aria-label="Your order">
          <div className="row" style={{ justifyContent: 'space-between' }}><h2 className="h3" style={{ fontWeight: 900 }}>Your order</h2><button type="button" className="link" onClick={() => setCart(true)}>Edit</button></div>
          <ul className="plain-lines">{(q?.lines ?? []).map((l, i) => <li key={i}><span><strong>{l.qty} × {l.name}</strong><small>{l.parts.map((p) => p.label).join(', ')}</small></span><span className="num">{m(l.total)}</span></li>)}</ul>
          <div className="field"><label htmlFor="code">Promo code</label><div className="row" style={{ flexWrap: 'nowrap' }}><input id="code" className="input" value={typed} onChange={(e) => setTyped(e.target.value.toUpperCase())} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setCode(typed.trim()); setReward(null); } }} autoComplete="off" /><button type="button" className="btn small" style={{ minHeight: 52 }} onClick={() => { if (code) { setCode(''); setTyped(''); } else { setCode(typed.trim()); setReward(null); } }}>{code ? 'Remove' : 'Apply'}</button></div></div>
          {me && s.loyalty.on && s.loyalty.rewards.length > 0 && <fieldset className="pick"><legend><b>Use points</b><span className="num">You have {me.points}</span></legend><div className="opts"><label className="opt" style={{ background: 'var(--black)' }}><input type="radio" name="reward" checked={!reward} onChange={() => setReward(null)} /><span>Save them</span></label>{s.loyalty.rewards.map((r) => <label key={r.id} className="opt" style={reward === r.id ? undefined : { background: 'var(--black)' }}><input type="radio" name="reward" checked={reward === r.id} disabled={me.points < r.points} onChange={() => { setReward(r.id); setCode(''); setTyped(''); }} /><span>{r.name}</span><span className="num">{r.points}</span></label>)}</div></fieldset>}
          <div role="status">{promoProblem && <p className="err">{promoProblem.message}</p>}{q?.notes.map((n) => <p key={n} className="small">{n}</p>)}</div>
          {q && <Sums q={q} delivery={mode === 'delivery'} />}
          {q && q.earns > 0 && LIVE && <p className="small">{me ? `You’ll earn ${q.earns} points.` : `Worth ${q.earns} points with an account.`}</p>}
          <Alert>{Object.keys(fields).length ? 'Check the details marked in red.' : error || failed || others[0]?.message}</Alert>
          {LIVE ? <button className="btn red big wide" disabled={busy || !q || !o.on || !pays.length || !!q.problems.length || !!closed || (mode === 'delivery' && !zone)} onClick={() => setError('')}>{busy ? 'Sending' : q ? `${pay === 'online' ? 'Pay' : 'Place order'}, ${m(q.totals.total)}` : 'Working it out'}</button> : <Alert kind="">This is a preview of the site, so orders can’t be placed here and nothing you type is sent anywhere.</Alert>}
          {mode === 'delivery' && !zone && LIVE && <p className="small">Choose your delivery area first.</p>}
        </aside>
      </form>
    </section>
  );
}
