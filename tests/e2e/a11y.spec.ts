import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { app, expect, hold, home, test } from './base';

const scan = async (page: Page) => { const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze(); expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(' | ')} (${v.help})`)).toEqual([]); };
test.use({ contextOptions: { reducedMotion: 'reduce' } });
test('home page', async ({ page }) => { await home(page); for (const id of ['proof', 'how', 'who', 'why', 'result', 'limits']) { await page.locator('#' + id).scrollIntoViewIfNeeded(); await page.waitForTimeout(250); } await page.waitForTimeout(700); await scan(page); });
test('home page, alarm card', async ({ page }) => { await home(page); await hold(page).focus(); await page.keyboard.down('Space'); await expect(page.getByRole('heading', { name: 'Undertow caught it.' })).toBeVisible({ timeout: 40_000 }); await page.waitForTimeout(800); await scan(page); });
test.describe('with animation on, as most visitors have it', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });
  test('text still waiting to light up can already be read', async ({ page }) => { await home(page); await page.waitForTimeout(1500); await scan(page); });
  test('nothing jumps while the page loads', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'only Chrome reports this'); await page.addInitScript(() => { (window as any).jump = 0; new PerformanceObserver((l) => { for (const e of l.getEntries() as any[]) if (!e.hadRecentInput) (window as any).jump += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
    for (const path of ['/', '/app/']) { await page.goto(path); await page.waitForTimeout(4000); expect(await page.evaluate(() => (window as any).jump), path).toBeLessThan(0.05); }
  });
});
for (const tab of ['try', 'event', 'video']) test(`app, ${tab} tab`, async ({ page }) => { await app(page, '#' + tab); await page.waitForTimeout(1500); await scan(page); });
test('app, first-visit tips', async ({ page }) => { await page.goto('/app/'); await expect(page.getByRole('dialog')).toBeVisible(); await page.waitForTimeout(600); await scan(page); });
test('Tab reaches the main controls, in order, with a visible outline', async ({ page, isMobile, browserName }) => {
  test.skip(isMobile || browserName === 'webkit', 'phones have no Tab key, and Safari skips links by default'); await home(page); await page.waitForTimeout(500); const names: string[] = [];
  for (let i = 0; i < 9; i++) { await page.keyboard.press('Tab'); const f = await page.evaluate(() => { const e = document.activeElement as HTMLElement, s = getComputedStyle(e); return { name: e.innerText?.trim().split('\n')[0], ring: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2 }; }); expect(f.ring, `${f.name} shows focus`).toBe(true); names.push(f.name); }
  expect(names.slice(0, 8)).toEqual(['Undertow', 'Real footage', 'How it works', 'Who it’s for', 'Setup', 'Limits', 'Open the app', 'Hold to let people in']);
});
