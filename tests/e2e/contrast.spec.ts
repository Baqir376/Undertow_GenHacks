// Text sits on moving satin, which automatic checkers can't judge. This hides the words, looks at the real pixels
// behind each one, and checks the worst of them against WCAG AA: 4.5 to 1, or 3 to 1 for large text.
import type { Page } from '@playwright/test';
import { PATIENCE, app, expect, home, test } from './base';

async function measure(page: Page) {
  const words = await page.evaluate(() => { const out: any[] = []; for (const e of document.querySelectorAll<HTMLElement>('h1,h2,h3,p,a,button,label,li,legend,span,output')) {
    const letters = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent!.trim()); if (!letters.length) continue; const s = getComputedStyle(e), r = e.getBoundingClientRect(); if (e.closest('[aria-hidden=true],[hidden],[inert],.vh') || r.width < 8 || r.height < 8 || r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth || !e.checkVisibility({ opacityProperty: true })) continue;
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (top && !e.contains(top) && !top.contains(e)) continue; const rects = letters.flatMap((n) => { const g = document.createRange(); g.selectNodeContents(n); return [...g.getClientRects()]; }), px = parseFloat(s.fontSize);
    for (const q of rects.filter((q) => q.width > 12 && q.height > 8 && q.top >= 0 && q.bottom <= innerHeight).slice(0, 4)) out.push({ text: e.innerText.trim().slice(0, 40), color: s.color, need: px >= 24 || (px >= 18.6 && +s.fontWeight >= 700) ? 3 : 4.5, x: q.left, y: q.top, w: q.width, h: q.height }); } return out; });
  await page.addStyleTag({ content: '*:not(#z){color:transparent!important;-webkit-text-fill-color:transparent!important}' }); const png = (await page.screenshot()).toString('base64');
  return page.evaluate(async ([png, words]) => {
    const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob()), c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(im, 0, 0); const k = im.width / innerWidth, L = (r: number, a: number, b: number) => { const f = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(a) + 0.0722 * f(b); };
    return (words as any[]).map((w) => { const col = (w.color.match(/[\d.]+/g) ?? []).map(Number), t = L(col[0], col[1], col[2]), d = g.getImageData(w.x * k, w.y * k, Math.max(1, w.w * k), Math.max(1, w.h * k)).data, all: number[] = []; for (let i = 0; i < d.length; i += 28) { const b = L(d[i], d[i + 1], d[i + 2]); all.push((Math.max(t, b) + 0.05) / (Math.min(t, b) + 0.05)); } all.sort((a, b) => a - b); return { ...w, got: all[Math.floor(all.length * 0.03)] }; }).filter((w) => w.got < w.need).map((w) => `"${w.text}" is ${w.got.toFixed(1)} to 1, needs ${w.need}`);
  }, [png, words] as const);
}
test.describe.configure({ timeout: 90_000 * PATIENCE });
for (const id of ['', 'proof', 'how', 'who', 'why', 'result', 'limits', 'end']) test(`home ${id || 'first screen'}: every word is readable on the satin`, async ({ page }) => {
  await home(page); if (id) await page.evaluate((id) => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, document.getElementById(id)!.getBoundingClientRect().top + scrollY - (id === 'end' ? 0 : 60)); }, id); await page.waitForTimeout(3500); expect(await measure(page)).toEqual([]);
});
for (const tab of ['try', 'event', 'video']) test(`app ${tab}: every word is readable`, async ({ page }) => { await app(page, '#' + tab); await page.waitForTimeout(tab === 'event' ? 15_000 : 6000); expect(await measure(page)).toEqual([]); });
