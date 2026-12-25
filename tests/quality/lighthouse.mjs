// Google's Lighthouse on both pages. Run after a build: node tests/quality/lighthouse.mjs
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import lighthouse, { desktopConfig } from 'lighthouse';

const PORT = 4310, LIMITS = { performance: 0.6, accessibility: 1, 'best-practices': 0.95, seo: 0.9 };
const server = spawn(process.execPath, ['tools/serve.mjs', PORT]), browser = await chromium.launch({ args: ['--remote-debugging-port=9310', '--ignore-gpu-blocklist', '--enable-gpu'] });
let bad = 0; mkdirSync('reports/lighthouse', { recursive: true });
try {
  for (const [name, path] of [['home', '/'], ['app', '/app/']]) {
    const r = await lighthouse(`http://localhost:${PORT}${path}`, { port: 9310, output: 'html', onlyCategories: Object.keys(LIMITS), logLevel: 'error' }, desktopConfig);
    writeFileSync(`reports/lighthouse/${name}.html`, r.report);
    for (const x of Object.values(r.lhr.audits)) if (x.errorMessage) console.log('       could not measure', x.id + ':', x.errorMessage.slice(0, 160));
    for (const [k, min] of Object.entries(LIMITS)) { const c = r.lhr.categories[k], ok = c.score >= min; bad += !ok; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(5)} ${k.padEnd(15)} ${Math.round(c.score * 100)} (needs ${min * 100})`); for (const a of c.auditRefs) { const x = r.lhr.audits[a.id]; if (a.weight && x.score !== null && x.score < 0.9) console.log(`       ${x.title} ${x.displayValue ?? ''}`); } }
  }
} finally { await browser.close(); server.kill(); }
process.exit(bad ? 1 : 0);
