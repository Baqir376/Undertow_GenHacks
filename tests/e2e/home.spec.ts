import { app, answer, expect, hold, home, noSideScroll, playsMp4, test } from './base';

const alarm = 'Undertow caught it.';
test('a visitor can hold the button, set off the alarm and reach the app', async ({ page }) => {
  await home(page); const b = (await hold(page).boundingBox())!; await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down();
  await expect(page.getByText('people per m²', { exact: true })).toBeVisible(); await expect(hold(page)).toContainText('Keep holding'); await expect(page.getByText(/they push each other/)).toBeVisible({ timeout: 25_000 });
  await expect(page.getByRole('heading', { name: alarm })).toBeVisible({ timeout: 30_000 }); await page.mouse.up();
  await page.getByRole('link', { name: 'Test the real alarm' }).click(); await expect(page).toHaveURL(/\/app\/$/); await expect(page.getByRole('tab', { name: /Try/ })).toHaveAttribute('aria-selected', 'true');
});
test('letting go lets people out again', async ({ page }) => {
  await home(page); const b = (await hold(page).boundingBox())!; await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(1500); await page.mouse.up();
  await expect(hold(page)).toContainText('Hold again'); await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 30_000 });
});
test('the whole game works from the keyboard', async ({ page }) => {
  await home(page); await hold(page).focus(); await page.keyboard.down('Space'); await expect(page.getByRole('heading', { name: alarm })).toBeFocused({ timeout: 40_000 }); await page.keyboard.up('Space');
  await page.getByRole('button', { name: 'Let them out' }).press('Enter'); await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); await expect(hold(page)).toBeInViewport({ ratio: 1 });
});
test('scrolling alone fills the plaza and sets off the alarm, and scrolling back empties it', async ({ page }) => {
  await home(page); const go = (f: number) => page.evaluate(async (v) => { const from = scrollY, to = v * innerHeight; for (let i = 1; i <= 20; i++) { scrollTo({ top: from + ((to - from) * i) / 20, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 30)); } }, f);
  await go(0.5); await expect(page.getByText(/worry about|they sway/)).toBeVisible(); await go(1.1); await expect(page.getByRole('heading', { name: alarm })).toBeVisible({ timeout: 15_000 }); await go(0); await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 15_000 });
});
test('the side line draws itself and names each section', async ({ page, isMobile }) => {
  await home(page); const line = page.locator('[data-line]'), drawn = () => line.locator('clipPath rect').evaluate((r) => parseFloat(getComputedStyle(r).height)); await expect(line).toHaveCSS('opacity', '0');
  await page.evaluate(() => document.getElementById('how')!.scrollIntoView({ behavior: 'instant' })); await expect(line).toHaveCSS('opacity', '1'); if (!isMobile) { await line.getByRole('link', { includeHidden: true }).nth(2).hover(); await expect(line.getByText('How it works')).toHaveCSS('opacity', '1'); } await page.waitForTimeout(900); const a = await drawn(); await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' })); await page.waitForTimeout(1200); const b = await drawn(); expect(a).toBeGreaterThan(40); expect(b).toBeGreaterThan(a * 1.8);
});
test('holding squeezes more letters into the word, and letting go sends them home', async ({ page }) => {
  await home(page); const n = () => page.locator('#play .squeeze span').count(); await expect.poll(n).toBe(5); await hold(page).focus(); await page.keyboard.down('Space'); await expect.poll(n, { timeout: 40_000 }).toBe(14); await expect(page.getByRole('heading', { name: alarm })).toBeVisible({ timeout: 20_000 }); await page.keyboard.up('Space'); await page.getByRole('button', { name: 'Let them out' }).click(); await expect.poll(n, { timeout: 20_000 }).toBe(5);
});
test('a letter opens under the pointer and squeezes its neighbours', async ({ page, isMobile }) => {
  test.skip(isMobile, 'no pointer to hover with'); await home(page); await page.waitForTimeout(1500); const wide = (i: number) => page.locator('#play .squeeze span').nth(i).evaluate((e) => +/wdth["'] ([\d.]+)/.exec((e as HTMLElement).style.fontVariationSettings)![1]); await hold(page).focus(); await page.keyboard.down('Space'); await page.waitForTimeout(3000); await page.keyboard.up('Space');
  const word = (await page.locator('#play .squeeze').boundingBox())!; await page.mouse.move(word.x + 40, word.y + word.height / 2, { steps: 4 }); await page.waitForTimeout(700); expect(await wide(0)).toBeGreaterThan((await wide(4)) + 15);
});
test('nothing is wider than the screen, from top to bottom', async ({ page }) => {
  await home(page); await noSideScroll(page); for (const id of ['proof', 'how', 'who', 'why', 'result', 'limits']) { await page.locator('#' + id).scrollIntoViewIfNeeded(); await page.waitForTimeout(150); await noSideScroll(page); }
});
test('every menu item leads to a section that exists', async ({ page, isMobile }) => {
  await home(page); const links = page.getByRole('navigation', { name: 'Sections' }).locator('a'); if (isMobile) return expect(page.getByRole('navigation', { name: 'Sections' })).toBeHidden();
  for (let i = 0; i < (await links.count()); i++) { const h = (await links.nth(i).getAttribute('href'))!; await links.nth(i).click(); await expect(page.locator(h)).toBeInViewport({ timeout: 8000 }); }
});
test('the real footage is measured in the browser', async ({ page }) => {
  await page.goto('/app/'); test.skip(!(await playsMp4(page)), 'this test browser can’t play MP4');
  await home(page, '#proof'); await expect(page.locator('#proof').getByRole('status')).toHaveText(/drifting (left|right)|turning around/, { timeout: 45_000 }); await page.getByRole('button', { name: 'Show the whole picture' }).click(); await expect(page.getByRole('button', { name: 'Back to the lens' })).toBeVisible();
});
test('the footage still loads when a busy browser reports "not yet" and "now" together', async ({ page }) => {
  await page.addInitScript(() => { const Real = IntersectionObserver; (window as any).IntersectionObserver = class extends Real { constructor(cb: IntersectionObserverCallback, o?: IntersectionObserverInit) { super((es, me) => cb([...es.map((e) => ({ target: e.target, isIntersecting: false, intersectionRatio: 0, time: e.time }) as IntersectionObserverEntry), ...es], me), o); } }; });
  const asked = page.waitForRequest(/crowd\.mp4/, { timeout: 20_000 }); await home(page, '#proof'); await asked;
});
test('the buttons on the alarm card can be reached on a short phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 }); await home(page); await hold(page).focus(); await page.keyboard.down('Space'); const out = page.getByRole('button', { name: 'Let them out' }); await expect(out).toBeVisible({ timeout: 40_000 }); await page.keyboard.up('Space'); await page.waitForTimeout(1200);
  const b = (await out.boundingBox())!, w = (await page.locator('#play .squeeze').boundingBox())!; expect(b.y + b.height).toBeLessThan(w.y); await out.click({ timeout: 5000 });
});
test('the result counts up to 23 minutes and opens the festival', async ({ page }) => {
  await home(page); await page.locator('#result').scrollIntoViewIfNeeded(); await expect(page.locator('#result').getByText('23', { exact: true })).toBeVisible({ timeout: 15_000 }); await page.getByRole('link', { name: 'Replay the festival' }).click(); await expect(page.getByRole('tab', { name: /event/i })).toHaveAttribute('aria-selected', 'true');
});
test('credits link to the paper, the data and the licence', async ({ page }) => { await home(page); for (const u of ['nature.com/articles/s41586-024-08514-6', 'zenodo.org/records/14050598', 'creativecommons.org/licenses/by/4.0']) await expect(page.locator(`footer a[href*="${u}"]`)).toHaveCount(1); });

test.describe('when things are missing', () => {
  test('without 3D graphics the game still works', async ({ page }) => {
    await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, k: string, ...a: any[]) { return k.includes('webgl') ? null : (g as any).call(this, k, ...a); } as any; });
    await home(page); await hold(page).focus(); await page.keyboard.down('Space'); await expect(page.getByRole('heading', { name: alarm })).toBeVisible({ timeout: 40_000 }); await app(page); await expect(page.getByRole('img', { name: /exactly as the alarm sees it/ })).toBeVisible(); await expect(answer(page)).toHaveText('Alarm', { timeout: 45_000 });
  });
  test('if the footage can’t load, the page says so', async ({ page, allow }) => { allow(/Failed to load|ERR_FAILED|crowd\.mp4|access control|NetworkError|Cross-Origin/i); await page.route('**/crowd.mp4', (r) => r.abort()); await home(page, '#proof'); await expect(page.getByText(/clip did not load/)).toBeVisible(); });
  test('an unknown address gives a not-found answer', async ({ request }) => { expect((await request.get('/nope.html')).status()).toBe(404); });
});
test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('shows everything at once and still reaches the alarm', async ({ page }) => { await page.goto('/'); await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 4000 }); await expect(hold(page)).toBeInViewport({ ratio: 1 }); await hold(page).focus(); await page.keyboard.down('Space'); await expect(page.getByRole('heading', { name: alarm })).toBeVisible({ timeout: 40_000 }); });
});
