import { test as base } from '@playwright/test';
export { expect } from '@playwright/test';
/** Each test is its own visitor (the request limits count by address), and any page error fails it. */
export const test = base.extend<{ quiet: void }>({
  extraHTTPHeaders: async ({}, give) => give({ 'X-Forwarded-For': `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 250) + 1).join('.')}` }),
  quiet: [async ({ page }, give) => { const bad: string[] = []; page.on('pageerror', (e) => bad.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/status of (4\d\d)/.test(m.text())) bad.push(m.text()); }); await give(); if (bad.length) throw new Error(`The page reported errors:\n${bad.join('\n')}`); }, { auto: true }],
});
export const OWNER = { email: 'owner@example.com', password: 'test only password' };
export const KEY = 'kong.cart.1', CART = JSON.stringify([{ product: 'the-king', options: ['double', 'brioche', 'bacon'], slots: {}, qty: 2, note: 'No pickles' }, { product: 'king-combo', options: [], slots: { burger: 'royal-smash', side: 'fries', drink: 'iced-tea' }, qty: 1, note: '' }]);
/** Orders through the site's own API, for tests that start after the checkout. */
export async function placeOrder(page: import('@playwright/test').Page, name: string) {
  const b = { lines: [{ product: 'the-king', options: ['single', 'brioche'], slots: {}, qty: 1, note: '' }], mode: 'pickup', zone: null, code: '', reward: null }, q = await (await page.request.post('/api/quote', { data: b })).json(), at = q.times.asap ? null : q.times.days[0].slots.find((s: { full: boolean }) => !s.full).at;
  const r = await page.request.post('/api/orders', { data: { ...b, requestKey: crypto.randomUUID(), name, email: `${crypto.randomUUID()}@example.com`, phone: '+1 555 010 0000', address: null, at, note: '', payment: 'handover', expected: q.totals.total } }); if (r.status() !== 201) throw new Error(await r.text()); return (await r.json()) as { token: string; number: number };
}
