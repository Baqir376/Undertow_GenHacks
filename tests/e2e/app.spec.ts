import type { Locator } from '@playwright/test';
import { PATIENCE, answer, app, expect, noSideScroll, playsMp4, test } from './base';

/** Cards arrive on a spring: wait until this one is as wide as its layout says. */
const settled = (l: Locator) => expect.poll(() => l.evaluate((e: HTMLElement) => Math.abs(e.getBoundingClientRect().width - e.offsetWidth) < 1), { timeout: 15_000 }).toBe(true);
const slow = { timeout: 90_000 * PATIENCE };
test.describe.configure({ timeout: 100_000 * PATIENCE });
for (const [crowd, verdict] of [['Packed tight', 'Alarm'], ['Room to move', 'Calm'], ['Jumping fans', 'Calm'], ['Shaky camera', 'Can’t judge']])
  test(`"${crowd}" ends in "${verdict}" and isn’t fooled`, async ({ page }) => { await app(page); await page.getByRole('button', { name: crowd }).click(); await expect(answer(page)).toHaveText('Listening'); await expect(answer(page)).toHaveText(verdict, slow); await expect(page.locator('#score')).toContainText('You fooled it 0 of 1 time', slow); });

test('first visit shows three tips, once', async ({ page }) => {
  await page.goto('/app/'); const tip = page.getByRole('dialog'); await expect(tip).toContainText('1. Pick a crowd'); await tip.getByText('Next').click(); await expect(page.getByRole('dialog', { name: /2\./ })).toBeVisible(); await page.getByRole('dialog', { name: /2\./ }).getByText('Next').click(); await page.getByRole('dialog', { name: /3\./ }).getByText('Got it').click(); await expect(tip).toHaveCount(0);
  await page.reload(); await page.waitForTimeout(1500); await expect(tip).toHaveCount(0); await page.getByRole('button', { name: 'Show me how' }).click(); await expect(tip).toContainText('1. Pick a crowd');
});
test('moving the slider starts a new listen', async ({ page }) => { await app(page); const s = page.getByRole('slider', { name: /People per m²/ }); await s.focus(); await page.keyboard.press('Home'); await expect(s).toHaveValue('1'); await expect(answer(page)).toHaveText('Listening'); await expect(answer(page)).toHaveText('Calm', slow); });
test('every other way to fool it can be chosen', async ({ page }) => { await app(page); for (const m of ['Jumping to music', 'Swaying to a song', 'Walking through', 'Camera wobbling', 'Just standing', 'Real speed', '10× faster']) { await page.getByText(m, { exact: true }).click(); await expect(page.getByRole('radio', { name: m })).toBeChecked(); } });
test('on a slow connection, a choice made before the page is ready still counts', async ({ page }) => {
  await page.route('**/*.js', async (r) => { await new Promise((k) => setTimeout(k, 2500)); await r.continue().catch(() => {}); }); await page.addInitScript(() => localStorage.setItem('undertow-tips-seen', '1')); await page.goto('/app/', { waitUntil: 'commit' });
  const ready = () => page.evaluate(() => Object.keys(document.querySelector('input[name=mode]')!).some((k) => k.startsWith('__react'))), pick = page.getByRole('radio', { name: 'Jumping to music' });
  await page.getByText('Jumping to music', { exact: true }).click(); expect(await ready()).toBe(false); await expect.poll(ready, { timeout: 30_000 }).toBe(true); await page.waitForTimeout(500); await expect(pick).toBeChecked();
});
test('the camera view can be swapped in', async ({ page }) => { await app(page); const cam = page.getByRole('button', { name: 'What the camera sees' }); test.skip(!(await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))), 'no 3D here, so the camera view is the only one'); await cam.click(); await expect(cam).toHaveAttribute('aria-pressed', 'true'); await expect(page.getByRole('img', { name: /exactly as the alarm sees it/ })).toBeVisible(); });
test('the crowd keeps a usable speed on a big screen', async ({ page, isMobile, browserName }) => { // regression: it once fell to 4 frames a second and could not recover
  test.skip(isMobile || browserName !== 'chromium' || !!process.env.CI, 'measures the graphics card, which only this browser uses and GitHub’s computers don’t have'); await page.setViewportSize({ width: 1920, height: 1080 }); await app(page); await page.waitForTimeout(4000);
  const fps = await page.evaluate(() => new Promise<number>((ok) => { let c = 0; const t0 = performance.now(), f = (t: number) => { c++; t - t0 > 3000 ? ok((c / (t - t0)) * 1000) : requestAnimationFrame(f); }; requestAnimationFrame(f); })); expect(fps).toBeGreaterThan(12);
});
test('the landscape can be dragged through time', async ({ page, isMobile }) => {
  await app(page, '#event'); await expect(page.getByText(/first lasting alarm/)).toBeVisible(); const s = page.getByRole('slider', { name: 'Festival timeline' }), land = page.locator('#panel-event canvas').first(); test.skip(!(await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))), 'no 3D here'); await page.getByRole('button', { name: 'Pause' }).click(); await land.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForTimeout(800); const b = (await land.boundingBox())!, v = async () => +(await s.getAttribute('aria-valuenow'))!;
  await page.mouse.click(b.x + b.width * (isMobile ? 0.4 : 0.3), b.y + b.height * (isMobile ? 0.75 : 0.6)); const early = await v(); await page.mouse.click(b.x + b.width * (isMobile ? 0.6 : 0.7), b.y + b.height * (isMobile ? 0.42 : 0.5)); expect(await v()).toBeGreaterThan(early + 40);
});
test('the landscape fills its card, even though it loads while the card is turning in', async ({ page }) => {
  await app(page, '#event'); const s = page.getByRole('slider', { name: 'Festival timeline' }), land = page.locator('#panel-event canvas').first(); test.skip(!(await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))), 'no 3D here'); await settled(s);
  await expect.poll(() => land.evaluate((e: HTMLElement) => e.offsetWidth - (e.closest('.relative.h-full')!.parentElement as HTMLElement).offsetWidth)).toBe(0);
});
test('tabs work by click, arrow key and link', async ({ page }) => {
  await app(page); await page.getByRole('tab').nth(1).click(); await expect(page).toHaveURL(/#event$/); await page.keyboard.press('ArrowRight'); await expect(page).toHaveURL(/#video$/); await expect(page.getByRole('tab').nth(2)).toBeFocused(); await page.keyboard.press('ArrowRight'); await expect(page.getByRole('tab').nth(0)).toHaveAttribute('aria-selected', 'true');
  await page.goto('/app/#video'); await expect(page.getByText('Drop a crowd video here')).toBeVisible();
});
test('nothing is wider than the screen on any tab', async ({ page }) => { await app(page); for (let i = 0; i < 3; i++) { await page.getByRole('tab').nth(i).click(); await page.waitForTimeout(400); await noSideScroll(page); } });
test('works in a private window that blocks storage', async ({ page }) => { await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } })); await page.goto('/app/'); await expect(page.getByRole('dialog')).toBeVisible(); await page.getByText('Skip').click(); await expect(page.getByRole('dialog')).toHaveCount(0); });

test.describe('real event', () => {
  test('plays the festival and finds the first alarm', async ({ page }) => { await app(page, '#event'); await expect(page.getByText(/first lasting alarm comes 23:\d\d before.*0 of 108/)).toBeVisible(); await page.getByRole('button', { name: 'First alarm' }).click(); await expect(answer(page)).toHaveText('Alarm'); await page.getByRole('slider', { name: 'Festival timeline' }).press('Home'); await expect(answer(page)).toHaveText('Calm'); });
  test('dragging the timeline moves the clock', async ({ page }) => { await app(page, '#event'); await expect(page.getByText(/first lasting alarm/)).toBeVisible(); const s = page.getByRole('slider', { name: 'Festival timeline' }); await settled(s); const b = (await s.boundingBox())!; await s.click({ position: { x: b.width - 3, y: 80 } }); await expect(s).toHaveAttribute('aria-valuenow', (await s.getAttribute('aria-valuemax'))!); });
  test('if the data can’t load, it says so', async ({ page, allow }) => { allow(/Failed to load|ERR_FAILED|festival2023|access control|NetworkError|Cross-Origin/i); await page.route('**/festival2023.json', (r) => r.abort()); await app(page, '#event'); await expect(page.getByText(/data didn’t load/)).toBeVisible(); });
});

test.describe('your video', () => {
  test.beforeEach(async ({ page }) => { await app(page, '#video'); test.skip(!(await playsMp4(page)), 'this test browser can’t play MP4'); });
  for (const [k, verdict] of [['Packed', 'Alarm'], ['Calm', 'Calm']]) test(`the ${k.toLowerCase()} sample ends in "${verdict}"`, async ({ page }) => { test.setTimeout(150_000 * PATIENCE); await page.getByRole('button', { name: k, exact: true }).click(); await expect(page.locator('#result')).toHaveAttribute('data-busy', 'true'); await expect(page.locator('#result')).toHaveAttribute('data-busy', 'false', { timeout: 140_000 }); await expect(answer(page)).toHaveText(verdict); });
  test('a ten-second clip is turned away with the reason', async ({ page }) => { await page.locator('#file').setInputFiles('public/data/crowd.mp4'); await expect(page.getByText(/This clip is 10 seconds long/)).toBeVisible(); });
  test('a check can be stopped', async ({ page }) => { await page.getByRole('button', { name: 'Packed', exact: true }).click(); await page.getByRole('button', { name: 'Stop' }).click(); await expect(answer(page)).toHaveText('Stopped', { timeout: 15_000 }); });
});
test('a file that isn’t a video is turned away with the reason', async ({ page, allow }) => { allow(/blob:|media/i); await app(page, '#video'); await page.locator('#file').setInputFiles({ name: 'notes.mp4', mimeType: 'video/mp4', buffer: Buffer.from('not a video') }); await expect(page.getByText(/can’t play that file/)).toBeVisible(); });
test('a chosen video never leaves the computer', async ({ page }) => { await app(page, '#video'); const sent: string[] = []; page.on('request', (r) => { if (r.method() !== 'GET' || !/^(blob:|data:|http:\/\/localhost)/.test(r.url())) sent.push(`${r.method()} ${r.url()}`); }); await page.locator('#file').setInputFiles('public/data/crowd.mp4'); await page.waitForTimeout(2500); expect(sent).toEqual([]); });
