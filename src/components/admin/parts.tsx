'use client';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { api, ApiFailure } from '../../lib/api.ts';
import { units } from '../../lib/money.ts';
import { useShop } from '../../lib/shop.tsx';
import { Dialog } from '../dialog.tsx';
import { Field } from '../form.tsx';
import { Close, Plus, Trash } from '../icons.tsx';

export function useData<T>(path: string) {
  const [data, setData] = useState<T | null>(null), [error, setError] = useState('');
  const load = useCallback(() => api<T>(path).then((d) => { setData(d); setError(''); return d; }, (e: ApiFailure) => { setError(e.message); return null; }), [path]);
  useEffect(() => { void load(); }, [load]);
  return { data, error, load, setData };
}
/** Asks once more before doing something that can't be taken back. */
export function Sure({ children, ask, run, className = 'btn line small' }: { children: ReactNode; ask: string; run: () => void; className?: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => { if (!on) return; const t = setTimeout(() => setOn(false), 5000); return () => clearTimeout(t); }, [on]);
  return <button type="button" className={on ? 'btn red small' : className} onClick={() => { if (on) { setOn(false); run(); } else setOn(true); }}>{on ? ask : children}</button>;
}
/** Typed in dollars, kept in cents. */
export function Price({ label, name, value, set, error, hint }: { label: string; name: string; value: number; set: (cents: number) => void; error?: string; hint?: string }) {
  const { shop } = useShop(), u = units(shop.settings.currency), show = (c: number) => (c / u).toFixed(u === 1 ? 0 : 2), [text, setText] = useState(() => show(value));
  return <Field label={`${label} (${shop.settings.currency})`} name={name} inputMode="decimal" value={text} set={(v) => { setText(v); const n = Number(v.replace(',', '.')); set(v.trim() && Number.isFinite(n) ? Math.round(n * u) : NaN); }} onBlur={() => { if (Number.isFinite(value)) setText(show(value)); }} error={error} hint={hint} />;
}
export const Num = ({ label, name, value, set, error, hint }: { label: string; name: string; value: number | null; set: (n: number | null) => void; error?: string; hint?: string }) => <Field label={label} name={name} type="number" value={value === null || Number.isNaN(value) ? '' : String(value)} set={(v) => set(v === '' ? null : Number(v))} error={error} hint={hint} />;
export const Pick = <T extends string>({ label, name, value, set, options, error }: { label: string; name: string; value: T; set: (v: T) => void; options: readonly (readonly [T, string])[]; error?: string }) => <div className={`field ${error ? 'bad' : ''}`}><label htmlFor={`s-${name}`}>{label}</label><select id={`s-${name}`} className="input" value={value} onChange={(e) => set(e.target.value as T)}>{options.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>{error && <span className="err">{error}</span>}</div>;
export const Tick = ({ children, on, set, disabled }: { children: ReactNode; on: boolean; set: (on: boolean) => void; disabled?: boolean }) => <label className="check"><input type="checkbox" checked={on} disabled={disabled} onChange={(e) => set(e.target.checked)} /><span>{children}</span></label>;
export function Chips<T extends string | number>({ label, all, value, set }: { label: string; all: readonly (readonly [T, string])[]; value: T[]; set: (v: T[]) => void }) {
  return <fieldset className="pick"><legend><b>{label}</b></legend><div className="chips">{all.map(([v, n]) => <label key={v} className="opt"><input type="checkbox" checked={value.includes(v)} onChange={(e) => set(e.target.checked ? [...value, v] : value.filter((x) => x !== v))} /><span>{n}</span></label>)}</div></fieldset>;
}
export function Rows<T>({ label, list, set, blank, row, add }: { label: string; list: T[]; set: (l: T[]) => void; blank: () => T; row: (x: T, put: (p: Partial<T>) => void, i: number) => ReactNode; add: string }) {
  const [keys, setKeys] = useState(() => list.map(() => crypto.randomUUID()));
  return <fieldset className="pick"><legend><b>{label}</b></legend>{list.map((x, i) => <div key={keys[i] ?? i} className="line-row">{row(x, (p) => set(list.map((y, n) => (n === i ? { ...y, ...p } : y))), i)}<button type="button" className="round quiet" aria-label={`Remove ${label.toLowerCase()} ${i + 1}`} onClick={() => { set(list.filter((_, n) => n !== i)); setKeys(keys.filter((_, n) => n !== i)); }}><Trash /></button></div>)}<button type="button" className="btn line small" style={{ justifySelf: 'start' }} onClick={() => { set([...list, blank()]); setKeys([...keys, crypto.randomUUID()]); }}><Plus />{add}</button></fieldset>;
}
export function Sheet({ title, close, children }: { title: string; close: () => void; children: ReactNode }) { return <Dialog open onClose={close} className="sheet wide-sheet" label={title}><header><h2>{title}</h2><button className="round quiet" onClick={close} aria-label="Close"><Close /></button></header><div className="body" style={{ paddingBottom: 24 }}>{children}</div></Dialog>; }
export const Head = ({ title, children }: { title: string; children?: ReactNode }) => <div className="top admin-top"><h1 className="roar h3">{title}</h1><div className="row">{children}</div></div>;
/** Errors that belong to a field are shown there; the rest are listed once. */
export const rest = (error: string, fields: Record<string, string>, shown: string[]) => { const others = Object.entries(fields).filter(([k]) => !shown.includes(k)); return others.length ? others.map(([, v]) => v).join('. ') : Object.keys(fields).length ? '' : error; };
export const slugify = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
