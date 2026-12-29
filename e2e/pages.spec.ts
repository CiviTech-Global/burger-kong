import { expect, test } from './helpers';
test('the static copy works from its folder', async ({ page }) => {
  const missing: string[] = []; page.on('response', (r) => { if (r.status() >= 400) missing.push(r.url()); }); page.on('request', (r) => { if (!/^(blob|data):/.test(r.url()) && !new URL(r.url()).pathname.startsWith('/burger-kong/')) missing.push(`outside: ${r.url()}`); });
  await page.goto('./'); await page.getByRole('link', { name: 'Explore the menu' }).click(); await expect(page.locator('.card').first()).toBeVisible(); await page.getByRole('link', { name: 'Firestorm', exact: true }).click(); await expect(page.getByRole('heading', { level: 1 })).toHaveText('Firestorm'); await page.reload(); await expect(page.getByRole('heading', { level: 1 })).toHaveText('Firestorm');
  for (const p of ['menu/pizza/', 'menu/feasts/family-feast/', 'deals/', 'story/', 'visit/', 'legal/', 'brand/']) { await page.goto(p); await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); await page.waitForLoadState('networkidle'); } expect(missing).toEqual([]);
});
test('an order can be priced but never pretended', async ({ page }) => {
  await page.goto('menu/burgers/the-king/'); await page.getByRole('button', { name: /Add to order/ }).click(); await page.getByRole('button', { name: 'Go to checkout' }).click(); await expect(page.getByText('orders can’t be placed here')).toBeVisible(); await expect(page.locator('.sums .total')).toContainText('$'); await expect(page.getByRole('button', { name: /^(Place order|Pay)/ })).toHaveCount(0);
});
test('it asks not to be listed, and has its own missing page', async ({ page }) => { await page.goto('./'); await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/); await expect(page.locator('.notice')).toContainText('Preview'); expect((await page.goto('nowhere/'))!.status()).toBe(404); await expect(page.getByText('Someone ate this page')).toBeVisible(); });
