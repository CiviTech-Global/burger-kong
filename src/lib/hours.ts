import type { Settings, Span } from './types.ts';

const formats = new Map<string, Intl.DateTimeFormat>();
const inZone = (timeZone: string) => { let f = formats.get(timeZone); if (!f) formats.set(timeZone, (f = new Intl.DateTimeFormat('en-CA', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }))); return f; };
/** The date, weekday (0 is Sunday) and time that a clock on the restaurant's wall shows. */
export function localParts(at: Date, timeZone: string) {
  const p = Object.fromEntries(inZone(timeZone).formatToParts(at).map((x) => [x.type, x.value])) as Record<string, string>, date = `${p.year}-${p.month}-${p.day}`;
  return { date, day: new Date(`${date}T00:00:00Z`).getUTCDay(), time: `${p.hour}:${p.minute}`, second: p.second! };
}
/** The moment a wall clock in the zone shows this date and time. Runs twice so it lands right around clock changes. */
export function toInstant(date: string, time: string, timeZone: string): Date {
  const want = Date.parse(`${date}T${time}:00Z`); let guess = want;
  for (let i = 0; i < 2; i++) { const l = localParts(new Date(guess), timeZone); guess += want - Date.parse(`${l.date}T${l.time}:${l.second}Z`); }
  return new Date(guess);
}
export const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

type Hours = Pick<Settings, 'hours' | 'closures' | 'timeZone'>;
export function spansOn(date: string, s: Hours): { from: Date; to: Date }[] {
  if (s.closures.includes(date)) return [];
  return (s.hours[new Date(`${date}T00:00:00Z`).getUTCDay()] ?? []).map((h: Span) => ({ from: toInstant(date, h.open, s.timeZone), to: toInstant(h.close <= h.open ? addDays(date, 1) : date, h.close, s.timeZone) }));
}
/** Yesterday counts too, because a Friday can run past midnight. */
export function openNow(now: Date, s: Hours) { const d = localParts(now, s.timeZone).date; return [addDays(d, -1), d].flatMap((x) => spansOn(x, s)).find((x) => x.from <= now && now < x.to) ?? null; }
export function nextOpening(now: Date, s: Hours) { const d = localParts(now, s.timeZone).date; for (let i = 0; i < 15; i++) for (const x of spansOn(addDays(d, i), s)) if (x.from > now) return x.from; return null; }

export interface TimeSlot { at: string; full: boolean }
/**
 * Times a customer can ask for. Food needs `lead` minutes, so the first is never sooner than that after now or after opening.
 * `taken` says how many orders are already due in the slot that starts then.
 */
export function timeSlots(now: Date, lead: number, s: Settings, taken: (at: string) => number = () => 0): { asap: string | null; days: { date: string; slots: TimeSlot[] }[] } {
  const step = s.ordering.slotMinutes * 60_000, today = localParts(now, s.timeZone).date, soonest = now.getTime() + lead * 60_000, open = openNow(now, s);
  const days: { date: string; slots: TimeSlot[] }[] = [];
  const add = (from: Date, to: Date) => {
    for (let t = Math.ceil(Math.max(from.getTime() + lead * 60_000, soonest) / step) * step; t <= to.getTime(); t += step) {
      const at = new Date(t).toISOString(), { date } = localParts(new Date(t), s.timeZone); let d = days.find((x) => x.date === date);
      if (!d) days.push((d = { date, slots: [] }));
      if (!d.slots.some((x) => x.at === at)) d.slots.push({ at, full: taken(at) >= s.ordering.perSlot });
    }
  };
  for (let i = -1; i <= s.ordering.daysAhead; i++) for (const x of spansOn(addDays(today, i), s)) add(x.from, x.to);
  const first = Math.floor(soonest / step) * step, asap = open && soonest <= open.to.getTime() && taken(new Date(first).toISOString()) < s.ordering.perSlot ? new Date(soonest).toISOString() : null;
  return { asap, days: days.filter((d) => d.slots.some((x) => !x.full)).sort((a, b) => a.date.localeCompare(b.date)) };
}
/** The start of the slot a moment falls in, used to count how busy it is. */
export const slotOf = (at: Date, s: Settings) => { const step = s.ordering.slotMinutes * 60_000; return new Date(Math.floor(at.getTime() / step) * step).toISOString(); };

const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const dayName = (d: number) => WEEK[d]!;
/** Opening hours with equal neighbouring days joined, Monday first: "Monday to Thursday, 11:00 to 23:00". */
export function hoursList(s: Hours): { days: string; hours: string; indexes: number[] }[] {
  const out: { days: string; hours: string; indexes: number[] }[] = [];
  for (const d of [1, 2, 3, 4, 5, 6, 0]) {
    const hours = (s.hours[d] ?? []).map((h) => `${h.open} to ${h.close}`).join(', ') || 'Closed', last = out.at(-1);
    if (last?.hours === hours) { last.indexes.push(d); last.days = `${dayName(last.indexes[0]!)} to ${dayName(d)}`; } else out.push({ days: dayName(d), hours, indexes: [d] });
  }
  return out;
}
export const showTime = (at: string | Date, s: { locale: string; timeZone: string }) => new Intl.DateTimeFormat(s.locale, { timeZone: s.timeZone, hour: 'numeric', minute: '2-digit' }).format(new Date(at));
export const showDay = (at: string | Date, s: { locale: string; timeZone: string }) => new Intl.DateTimeFormat(s.locale, { timeZone: s.timeZone, weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(at));
