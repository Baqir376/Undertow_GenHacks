import { test as base, expect, type Page } from '@playwright/test';

/** Every test also fails if the page logs an error, throws, or asks for a file that isn't there. */
export const test = base.extend<{ quiet: string[]; allow: (r: RegExp) => void }>({
  quiet: [async ({ page }, use, info) => {
    const bad: string[] = []; (page as any).allowed = [/WebGL|GPU stall|GL Driver/i];
    const add = (t: string) => { if (!(page as any).allowed.some((r: RegExp) => r.test(t))) bad.push(t); };
    page.on('console', (m) => { if (m.type() === 'error') add(`${m.text()} ${m.location().url}`); }); page.on('pageerror', (e) => add(e.stack ?? String(e))); page.on('response', (r) => { if (r.status() >= 400) add(`${r.status()} ${r.url()}`); });
    await use(bad); if (info.status === 'passed') expect(bad, 'errors in the browser').toEqual([]);
  }, { auto: true }],
  allow: async ({ page }, use) => { await use((r) => { (page as any).allowed.push(r); }); },
});
export { expect };
/** GitHub's computers draw the 3D without a graphics card, so everything takes longer there. The checks are the same. */
export const PATIENCE = process.env.CI ? 3 : 1;

export const hold = (page: Page) => page.locator('#hold');
/** Opens the home page and waits for the opening to finish. */
export async function home(page: Page, hash = '') { await page.goto('/' + hash); await expect(page.getByRole('banner')).toBeInViewport({ timeout: 25_000 }); if (!hash) await expect(hold(page)).toBeInViewport({ ratio: 1 }); }
/** Opens the app without the first-visit tips. */
export async function app(page: Page, hash = '') { await page.addInitScript(() => localStorage.setItem('undertow-tips-seen', '1')); await page.goto('/app/' + hash); }
export const answer = (page: Page) => page.locator('[role=tabpanel]:not([hidden]) p[role=status]');
export const noSideScroll = async (page: Page) => { const w = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, screen: document.documentElement.clientWidth, view: innerWidth })); expect(w.page).toBeLessThanOrEqual(w.screen); expect(w.view - w.screen).toBeLessThan(20); };
/** Really decodes a frame: Playwright's WebKit on Windows claims it can play MP4, then fails. */
export const playsMp4 = (page: Page) => page.evaluate(async () => { const v = document.createElement('video'); v.muted = true; v.src = URL.createObjectURL(await (await fetch('/data/sample-calm.mp4')).blob()); return new Promise<boolean>((ok) => { v.onloadeddata = () => ok(true); v.onerror = () => ok(false); setTimeout(() => ok(false), 8000); }); });
