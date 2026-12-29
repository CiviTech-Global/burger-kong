'use client';
import { useEffect, useState } from 'react';
import { localParts, nextOpening, openNow, showDay, showTime } from '../lib/hours.ts';
import { useShop } from '../lib/shop.tsx';
/** Worked out in the browser, so a page made earlier never shows an old answer. */
export function OpenStatus({ className = '' }: { className?: string }) {
  const { settings: s } = useShop().shop, [text, setText] = useState<{ open: boolean; text: string } | null>(null);
  useEffect(() => {
    const look = () => {
      const now = new Date(), o = openNow(now, s), next = o ? null : nextOpening(now, s), sameDay = next && localParts(next, s.timeZone).date === localParts(now, s.timeZone).date;
      setText(o ? { open: true, text: `Open until ${showTime(o.to, s)}${s.ordering.on && s.ordering.pickup ? `. Pickup in ${s.ordering.prepMinutes} min` : ''}` } : { open: false, text: next ? `Closed. Back ${sameDay ? 'today' : showDay(next, s).split(',')[0]} at ${showTime(next, s)}` : 'Opening hours coming soon' });
    };
    look(); const t = setInterval(look, 60_000); return () => clearInterval(t);
  }, [s]);
  return <p className={`status ${text && !text.open ? 'shut' : ''} ${className}`}>{text?.text ?? ' '}</p>;
}
