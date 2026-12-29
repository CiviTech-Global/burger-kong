import type { Settings } from './types.ts';
const open = [{ open: '11:00', close: '23:00' }];
/** A new site starts closed, and says nothing about the business that nobody has told it. */
export const DEFAULT_SETTINGS: Settings = {
  currency: 'USD', locale: 'en-US', timeZone: 'UTC', tax: { name: 'Tax', rate: 0, included: true },
  contact: { phone: '', email: '', street: '', city: '', region: '', postcode: '', country: '', mapUrl: '' }, social: { instagram: '', tiktok: '', facebook: '', x: '', youtube: '' },
  hours: [[], [], [], [], [], [], []], closures: [],
  ordering: { on: false, message: '', pickup: true, delivery: false, payOnHandover: true, payOnline: false, prepMinutes: 25, slotMinutes: 15, perSlot: 8, daysAhead: 2 },
  loyalty: { on: false, pointsPerUnit: 10, rewards: [], birthdayPoints: 0, referralPoints: 0 },
};
/** Used with the sample menu, so every feature can be tried. */
export const SAMPLE_SETTINGS: Settings = {
  ...DEFAULT_SETTINGS, tax: { name: 'Sales tax', rate: 8, included: false }, hours: [open, open, open, open, open, [{ open: '11:00', close: '01:00' }], [{ open: '11:00', close: '01:00' }]],
  ordering: { ...DEFAULT_SETTINGS.ordering, on: true, delivery: true, payOnline: true },
  loyalty: { on: true, pointsPerUnit: 10, rewards: [{ id: 'reward-5', name: '$5 off', points: 500, amount: 500 }, { id: 'reward-12', name: '$12 off', points: 1000, amount: 1200 }], birthdayPoints: 200, referralPoints: 150 },
};
export function withDefaults(v: Partial<Settings> | undefined): Settings {
  const d = DEFAULT_SETTINGS, s = v ?? {};
  return { ...d, ...s, tax: { ...d.tax, ...s.tax }, contact: { ...d.contact, ...s.contact }, social: { ...d.social, ...s.social }, ordering: { ...d.ordering, ...s.ordering }, loyalty: { ...d.loyalty, ...s.loyalty } };
}
