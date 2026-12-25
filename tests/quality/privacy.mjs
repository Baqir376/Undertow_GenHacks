// Security and privacy check on the built site: nothing private inside, nothing sent elsewhere, nothing huge.
// Run after a build: node tests/quality/privacy.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';

const files = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(d, e.name)) : join(d, e.name)));
const SKIP = /[\\/](node_modules|\.next|out|reports|\.git)[\\/]|package-lock\.json$/, text = ['.html', '.js', '.mjs', '.css', '.json', '.txt', '.ts', '.tsx', '.md', '.yml', '.mts'];
const site = files('out'), source = files('.').filter((f) => !SKIP.test('/' + f));
const RULES = [
  ['an email address', /[a-z0-9._%+-]+@(gmail|outlook|hotmail|yahoo|icloud|proton)\.[a-z]+/i],
  ['a path on someone’s computer', /[A-Z]:\\{1,2}Users\\{1,2}|\/(c\/)?Users\/[a-z]+\/|\/home\/[a-z]+\//],
  ['a secret key', /(sk-[a-zA-Z0-9]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY)/],
];
let bad = 0; const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; };
for (const [what, re] of RULES) { const hits = [...new Set([...site, ...source])].filter((f) => text.includes(extname(f)) && !f.endsWith('privacy.mjs') && re.test(readFileSync(f, 'utf8'))); check(!hits.length, `no file contains ${what}${hits.length ? ': ' + hits.map((f) => relative('.', f)).join(', ') : ''}`); }
const app = readFileSync('components/app/Yours.tsx', 'utf8') + readFileSync('lib/video.ts', 'utf8');
check(!/XMLHttpRequest|sendBeacon|WebSocket|FormData|method:\s*['"]POST/.test(app), 'the video checker has no code that could upload a file');
check(!site.some((f) => /\.map$/.test(f)), 'no source maps are published');
const html = site.filter((f) => f.endsWith('.html')).map((f) => readFileSync(f, 'utf8')).join('');
check(![...html.matchAll(/<(?:script|link|img|iframe)[^>]+(?:src|href)="(https?:\/\/[^"]+)"/g)].length, 'the pages load nothing from other websites');
const mb = site.reduce((a, f) => a + statSync(f).size, 0) / 1e6; check(mb < 40, `the whole site is ${mb.toFixed(1)} MB (limit 40)`);
process.exit(bad ? 1 : 0);
