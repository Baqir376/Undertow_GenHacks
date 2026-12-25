// Compares pages with saved pictures. The pictures were made on one computer, so this suite runs only there.
import { app, expect, home, test } from './base';

test.skip(!!process.env.CI, 'fonts and graphics differ on other computers');
test.use({ contextOptions: { reducedMotion: 'reduce' } });
const near = { maxDiffPixelRatio: 0.02, animations: 'disabled' } as const;
for (const id of ['who', 'limits', 'result']) test(`section ${id}`, async ({ page }) => { await home(page); const s = page.locator('#' + id); await s.scrollIntoViewIfNeeded(); await page.waitForTimeout(2500); await expect(s).toHaveScreenshot(`${id}.png`, { ...near, mask: [page.getByRole('banner')] }); });
for (const tab of ['event', 'video']) test(`app ${tab}`, async ({ page }) => { await app(page, '#' + tab); await page.waitForTimeout(1500); await expect(page).toHaveScreenshot(`app-${tab}.png`, near); });
