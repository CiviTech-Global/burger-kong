'use client';
import { useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { ApiFailure } from '../lib/api.ts';
/** Runs a save, and keeps the server's messages next to the fields they belong to. */
export function useSave() {
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [fields, setFields] = useState<Record<string, string>>({});
  const run = async <T,>(work: () => Promise<T>): Promise<T | undefined> => {
    setBusy(true); setError(''); setFields({});
    try { return await work(); } catch (e) { const f = e instanceof ApiFailure ? e : new ApiFailure(0, 'unknown', 'Something went wrong. Please try again.'); setError(f.message); setFields(f.fields); requestAnimationFrame(() => document.querySelector<HTMLElement>('.field.bad .input, .alert.bad')?.focus()); return undefined; } finally { setBusy(false); }
  };
  return { busy, error, fields, run, setError, setFields };
}
type F = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & { label: ReactNode; value: string; set: (v: string) => void; error?: string; hint?: ReactNode; area?: boolean };
export function Field({ label, value, set, error, hint, area, ...rest }: F) {
  const id = `f-${rest.name}`, describe = [hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(' ') || undefined, common = { id, className: 'input', value, 'aria-invalid': !!error || undefined, 'aria-describedby': describe };
  return <div className={`field ${error ? 'bad' : ''}`}><label htmlFor={id}>{label}</label>{area ? <textarea {...common} name={rest.name} maxLength={rest.maxLength} placeholder={rest.placeholder} onChange={(e) => set(e.target.value)} /> : <input {...rest} {...common} onChange={(e) => set(e.target.value)} />}{hint && <small id={`${id}-hint`}>{hint}</small>}{error && <span className="err" id={`${id}-err`}>{error}</span>}</div>;
}
export const Alert = ({ children, kind = 'bad' }: { children: ReactNode; kind?: 'bad' | 'good' | '' }) => (children ? <div className={`alert ${kind}`} role={kind === 'bad' ? 'alert' : 'status'} tabIndex={-1}>{children}</div> : null);
