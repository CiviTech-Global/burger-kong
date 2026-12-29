'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api.ts';
import { showDay } from '../lib/hours.ts';
import { isStaff, OPEN_STATUSES, ROLE_NAME, STATUS_NAME } from '../lib/options.ts';
import { useShop } from '../lib/shop.tsx';
import type { Me, OrderView, SavedAddress } from '../lib/types.ts';
import { Alert, Field, useSave } from './form.tsx';
import { Star } from './icons.tsx';
import { Kong } from './kong.tsx';

const query = () => new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
export function Account() {
  const { me } = useShop(), [reset, setReset] = useState<string | null>(null);
  useEffect(() => setReset(query().get('reset')), []);
  if (reset) return <Shell title="New password"><Reset token={reset} done={() => { history.replaceState(null, '', location.pathname); setReset(null); }} /></Shell>;
  if (me === undefined) return <section className="band on-black" style={{ minHeight: '70vh' }} />;
  return me ? <Home me={me} /> : <SignIn />;
}
const Shell = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="band on-black two top-align" style={{ minHeight: '74vh' }}><div className="stack"><h1 className="roar h1">{title}</h1><Kong className="track-kong" /></div><div>{children}</div></section>;
const useRefresh = () => { const { setMe } = useShop(); return useCallback(async () => { const r = await api<{ user: Me | null }>('/me'); setMe(r.user); return r.user; }, [setMe]); };

function Reset({ token, done }: { token: string; done: () => void }) {
  const [password, setPassword] = useState(''), { busy, error, fields, run } = useSave(), refresh = useRefresh();
  return <form className="panel" noValidate onSubmit={async (e) => { e.preventDefault(); if (await run(() => api('/auth/reset', 'POST', { token, password }))) { await refresh(); done(); } }}><Field name="password" label="Choose a new password" type="password" value={password} set={setPassword} error={fields.password} hint="At least 10 characters." autoComplete="new-password" /><Alert>{!fields.password && error}</Alert><button className="btn" disabled={busy}>Save and sign in</button></form>;
}
function SignIn() {
  const router = useRouter(), { shop } = useShop(), l = shop.settings.loyalty, [view, setView] = useState<'in' | 'up' | 'forgot'>('in'), [f, setF] = useState({ email: '', password: '', name: '', phone: '', referral: '', news: false }), [sent, setSent] = useState(false), { busy, error, fields, run, setError, setFields } = useSave(), refresh = useRefresh();
  useEffect(() => { const code = query().get('friend'); if (code) { setView('up'); setF((x) => ({ ...x, referral: code.toUpperCase().slice(0, 20) })); } }, []);
  const go = (v: typeof view) => { setView(v); setError(''); setFields({}); setSent(false); }, put = (k: 'email' | 'password' | 'name' | 'phone' | 'referral') => (v: string) => setF({ ...f, [k]: v });
  const submit = async () => {
    if (view === 'forgot') { if (await run(() => api('/auth/forgot', 'POST', { email: f.email }))) setSent(true); return; }
    if (!(await run(() => (view === 'in' ? api('/auth/login', 'POST', { email: f.email, password: f.password }) : api('/auth/register', 'POST', f))))) return;
    const u = await refresh(), next = query().get('next'); if (next === 'checkout') router.push('/checkout/'); else if (isStaff(u?.role)) router.push('/admin/');
  };
  return (
    <Shell title={view === 'up' ? 'Join the troop' : view === 'in' ? 'Welcome back' : 'It happens'}>
      <form className="panel" noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        {view === 'up' && l.on && <p>Earn points on food, keep your favorite orders and check out faster.</p>}
        {view === 'up' && <Field name="name" label="Name" value={f.name} set={put('name')} error={fields.name} autoComplete="name" />}
        <Field name="email" label="Email" type="email" value={f.email} set={put('email')} error={fields.email} autoComplete="email" />
        {view !== 'forgot' && <Field name="password" label="Password" type="password" value={f.password} set={put('password')} error={fields.password} hint={view === 'up' ? 'At least 10 characters.' : undefined} autoComplete={view === 'in' ? 'current-password' : 'new-password'} />}
        {view === 'up' && <><Field name="phone" label="Phone (optional)" type="tel" value={f.phone} set={put('phone')} error={fields.phone} autoComplete="tel" />{l.on && l.referralPoints > 0 && <Field name="referral" label="Friend’s code (optional)" value={f.referral} set={put('referral')} error={fields.referral} />}<label className="check"><input type="checkbox" checked={f.news} onChange={(e) => setF({ ...f, news: e.target.checked })} />Email me about new burgers and offers</label></>}
        <Alert>{!Object.keys(fields).length && error}</Alert>{sent && <Alert kind="good">If there’s an account for that email, a link is on its way. It works for an hour.</Alert>}
        <button className="btn red" disabled={busy}>{view === 'in' ? 'Sign in' : view === 'up' ? 'Create account' : 'Send the link'}</button>
        <div className="row">{view !== 'in' && <button type="button" className="link" onClick={() => go('in')}>Sign in</button>}{view !== 'up' && <button type="button" className="link" onClick={() => go('up')}>Create an account</button>}{view === 'in' && shop.emails && <button type="button" className="link" onClick={() => go('forgot')}>Forgot your password?</button>}</div>
      </form>
    </Shell>
  );
}
type View = 'orders' | 'points' | 'addresses' | 'details';
function Home({ me }: { me: Me }) {
  const { shop } = useShop(), refresh = useRefresh(), [view, setView] = useState<View>('orders'), l = shop.settings.loyalty, tabs: [View, string][] = [['orders', 'Orders'], ...(l.on ? ([['points', 'Points']] as [View, string][]) : []), ['addresses', 'Addresses'], ['details', 'Your details']];
  useEffect(() => { void refresh().catch(() => {}); }, [refresh]);
  return (
    <>
      <section className="on-yellow wrap" style={{ paddingBlock: 'clamp(36px, 5vw, 72px)' }}><div className="top" style={{ margin: 0 }}><h1 className="roar h1">Hey, {me.name.split(' ')[0]}</h1><div className="row">{l.on && <p className="lede num">{me.points} points</p>}{isStaff(me.role) && <Link className="btn black" href="/admin/">{ROLE_NAME[me.role]} tools</Link>}<button className="btn line" onClick={async () => { await api('/auth/logout', 'POST').catch(() => {}); await refresh(); }}>Sign out</button></div></div></section>
      <div className="tabs" role="tablist" aria-label="Your account">{tabs.map(([v, n]) => <button key={v} role="tab" id={`tab-${v}`} aria-controls="account-panel" aria-selected={view === v} onClick={() => setView(v)}>{n}</button>)}</div>
      <section className="band on-black" id="account-panel" role="tabpanel" aria-labelledby={`tab-${view}`} style={{ paddingTop: 40, minHeight: '50vh' }}>{view === 'orders' ? <Orders /> : view === 'points' ? <Points me={me} /> : view === 'addresses' ? <Addresses /> : <Details me={me} />}</section>
    </>
  );
}
function Orders() {
  const { shop, m, replace, setCart } = useShop(), [list, setList] = useState<OrderView[] | null>(null), { error, run } = useSave();
  useEffect(() => { void run(() => api<OrderView[]>('/me/orders')).then((r) => r && setList(r)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!list) return <Alert>{error}</Alert>;
  if (!list.length) return <div className="empty"><Kong mood="hungry" /><p className="lede">No orders yet. That can be fixed.</p><Link className="btn" href="/menu/burgers/">Order your burger</Link></div>;
  const star = async (o: OrderView) => { if (await run(() => api(`/me/orders/${o.id}/favorite`, 'PUT', { on: !o.favorite }))) setList(list.map((x) => (x.id === o.id ? { ...x, favorite: !x.favorite } : x))); };
  const open = (o: OrderView) => OPEN_STATUSES.includes(o.status), sorted = [...list].sort((a, b) => Number(open(b)) - Number(open(a)) || Number(b.favorite) - Number(a.favorite) || b.createdAt.localeCompare(a.createdAt));
  return <><Alert>{error}</Alert><ul className="account-grid">{sorted.map((o) => <li key={o.id} className="panel"><div className="row" style={{ justifyContent: 'space-between' }}><h2>{showDay(o.createdAt, shop.settings)}</h2><button className="round quiet" style={{ color: 'var(--yellow)' }} aria-pressed={o.favorite} aria-label={`Favorite order ${o.number}`} onClick={() => star(o)}><Star on={o.favorite} /></button></div><p>{o.lines.map((x) => `${x.qty} × ${x.name}`).join(', ')}</p><p className="num"><strong>{m(o.totals.total)}</strong>, {STATUS_NAME[o.status].toLowerCase()}</p><div className="row" style={{ marginTop: 'auto' }}><button className="btn small" onClick={() => { replace(o.input); setCart(true); }}>Order again</button><Link className="link" href={`/order/${o.token}/`}>{open(o) ? 'Track it' : 'See details'}</Link></div></li>)}</ul></>;
}
function Points({ me }: { me: Me }) {
  const { shop, say } = useShop(), l = shop.settings.loyalty, [list, setList] = useState<{ id: string; amount: number; label: string; at: string }[]>([]), next = [...l.rewards].sort((a, b) => a.points - b.points).find((r) => r.points > me.points);
  useEffect(() => { api<typeof list>('/me/points').then(setList, () => {}); }, []);
  const link = `${typeof location === 'undefined' ? '' : location.origin}/account/?friend=${me.referral}`;
  return (
    <div className="two top-align">
      <div className="stack wide"><p className="roar points num" style={{ color: 'var(--yellow)' }}>{me.points}</p><p className="lede">{next ? `${next.points - me.points} more for ${next.name}.` : 'You can use any reward at checkout.'}</p><table className="table num"><caption className="vh">Rewards</caption><tbody>{l.rewards.map((r) => <tr key={r.id}><th scope="row">{r.name}</th><td>{r.points} points</td><td>{me.points >= r.points ? 'Ready to use' : ''}</td></tr>)}</tbody></table>
        {l.referralPoints > 0 && <div className="panel"><h2>Bring a friend</h2><p>You both get {l.referralPoints} points after their first order. Your code is <strong>{me.referral}</strong>.</p><button className="btn small" style={{ justifySelf: 'start' }} onClick={() => navigator.clipboard?.writeText(link).then(() => say('Link copied'), () => {})}>Copy your link</button></div>}
        {l.birthdayPoints > 0 && !me.birthday && <p>Add your birthday under “Your details” and we’ll add {l.birthdayPoints} points each year.</p>}</div>
      <div><h2 className="h3" style={{ fontWeight: 900 }}>History</h2>{list.length ? <table className="table num"><tbody>{list.map((p) => <tr key={p.id}><th scope="row">{p.label}<div className="small dim">{showDay(p.at, shop.settings)}</div></th><td>{p.amount > 0 ? `+${p.amount}` : `−${-p.amount}`}</td></tr>)}</tbody></table> : <p style={{ marginTop: 14 }}>Points appear here once an order is completed.</p>}</div>
    </div>
  );
}
const EMPTY = { label: '', street: '', unit: '', city: '', postcode: '', instructions: '', zone: '' };
function Addresses() {
  const { shop } = useShop(), [list, setList] = useState<SavedAddress[]>([]), [f, setF] = useState<typeof EMPTY & { id?: string }>(EMPTY), { busy, error, fields, run } = useSave();
  useEffect(() => { api<SavedAddress[]>('/me/addresses').then(setList, () => {}); }, []);
  const put = (k: keyof typeof EMPTY) => (v: string) => setF({ ...f, [k]: v });
  const save = async () => { const { id, ...b } = f, r = await run(() => api<SavedAddress[]>(`/me/addresses${id ? `/${id}` : ''}`, id ? 'PUT' : 'POST', b)); if (r) { setList(r); setF(EMPTY); } };
  return (
    <div className="two top-align">
      <ul className="stack wide">{!list.length && <li><p className="lede">Save an address and checkout fills itself in.</p></li>}{list.map((a) => <li key={a.id} className="panel"><h2>{a.label}</h2><p>{[a.street, a.unit, a.postcode, a.city].filter(Boolean).join(', ')}</p><div className="row"><button className="link" onClick={() => setF({ ...EMPTY, ...a })}>Change</button><button className="link" onClick={async () => { const r = await run(() => api<SavedAddress[]>(`/me/addresses/${a.id}`, 'DELETE')); if (r) { setList(r); if (f.id === a.id) setF(EMPTY); } }}>Remove<span className="vh"> {a.label}</span></button></div></li>)}</ul>
      <form className="panel" noValidate onSubmit={(e) => { e.preventDefault(); void save(); }}><h2>{f.id ? 'Change address' : 'Add an address'}</h2><Field name="label" label="Name it" placeholder="Home" value={f.label} set={put('label')} error={fields.label} /><Field name="street" label="Street and number" value={f.street} set={put('street')} error={fields.street} autoComplete="address-line1" /><Field name="unit" label="Flat, floor or unit (optional)" value={f.unit} set={put('unit')} /><Field name="city" label="Town or city" value={f.city} set={put('city')} error={fields.city} autoComplete="address-level2" /><Field name="postcode" label="Postcode" value={f.postcode} set={put('postcode')} error={fields.postcode} autoComplete="postal-code" />{shop.zones.length > 0 && <div className="field"><label htmlFor="az">Delivery area</label><select id="az" className="input" value={f.zone} onChange={(e) => put('zone')(e.target.value)}><option value="">Not sure</option>{shop.zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}</select></div>}<Field name="instructions" label="How do we find you? (optional)" value={f.instructions} set={put('instructions')} /><Alert>{!Object.keys(fields).length && error}</Alert><div className="row"><button className="btn" disabled={busy}>Save address</button>{f.id && <button type="button" className="link" onClick={() => setF(EMPTY)}>Cancel</button>}</div></form>
    </div>
  );
}
function Details({ me }: { me: Me }) {
  const { setMe, say } = useShop(), refresh = useRefresh(), [f, setF] = useState({ name: me.name, phone: me.phone, birthday: me.birthday ?? '', news: me.news }), [pw, setPw] = useState({ current: '', next: '' }), [bye, setBye] = useState<string | null>(null), a = useSave(), b = useSave(), c = useSave();
  return (
    <div className="account-grid">
      <form className="panel" noValidate onSubmit={async (e) => { e.preventDefault(); const r = await a.run(() => api<{ user: Me }>('/me', 'PATCH', { ...f, birthday: f.birthday || null })); if (r) { setMe(r.user); say('Saved'); } }}><h2>You</h2><p>{me.email}</p><Field name="name" label="Name" value={f.name} set={(name) => setF({ ...f, name })} error={a.fields.name} autoComplete="name" /><Field name="phone" label="Phone" type="tel" value={f.phone} set={(phone) => setF({ ...f, phone })} error={a.fields.phone} autoComplete="tel" /><Field name="birthday" label="Birthday (optional)" type="date" value={f.birthday} set={(birthday) => setF({ ...f, birthday })} disabled={!!me.birthday} hint={me.birthday ? undefined : 'You can set this once.'} error={a.fields.birthday} /><label className="check"><input type="checkbox" checked={f.news} onChange={(e) => setF({ ...f, news: e.target.checked })} />Email me about new burgers and offers</label><Alert>{!Object.keys(a.fields).length && a.error}</Alert><button className="btn" disabled={a.busy}>Save</button></form>
      <form className="panel" noValidate onSubmit={async (e) => { e.preventDefault(); if (await b.run(() => api('/me/password', 'POST', pw))) { setPw({ current: '', next: '' }); say('Password changed'); } }}><h2>Password</h2><Field name="current" label="Current password" type="password" value={pw.current} set={(current) => setPw({ ...pw, current })} error={b.fields.current} autoComplete="current-password" /><Field name="next" label="New password" type="password" value={pw.next} set={(next) => setPw({ ...pw, next })} error={b.fields.next} hint="At least 10 characters. This signs you out everywhere else." autoComplete="new-password" /><Alert>{!Object.keys(b.fields).length && b.error}</Alert><button className="btn" disabled={b.busy}>Change password</button></form>
      {!isStaff(me.role) && <form className="panel" noValidate onSubmit={async (e) => { e.preventDefault(); if (bye === null) { setBye(''); return; } if (await c.run(() => api('/me/delete', 'POST', { password: bye }))) await refresh(); }}><h2>Delete your account</h2><p>This removes your points, addresses and details. It can’t be undone.</p>{bye !== null && <Field name="bye" label="Your password, to be sure" type="password" value={bye} set={setBye} error={c.fields.password} autoComplete="current-password" />}<Alert>{!Object.keys(c.fields).length && c.error}</Alert><div className="row"><button className={bye === null ? 'btn line' : 'btn red'} disabled={c.busy}>{bye === null ? 'Delete my account' : 'Delete it for good'}</button>{bye !== null && <button type="button" className="link" onClick={() => setBye(null)}>Keep it</button>}</div></form>}
    </div>
  );
}
