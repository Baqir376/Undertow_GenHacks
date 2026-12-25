// Runs the same alarm rule over the real 2023 festival measurements.
// Run: node tests/science/festival.mjs
import { readFileSync } from 'node:fs';
import { assess } from '../../lib/engine/detector.js';

const d = JSON.parse(readFileSync(new URL('../../public/data/festival2023.json', import.meta.url)));
const r = d.t.map((t, i) => ({ t, density: d.density[i], ...assess(d.w, d.log10P[i].map((x) => 10 ** x)) }));
for (let i = 0; i < r.length; i += 15) {
  const s = r.slice(i, i + 15), n = (l) => s.filter((x) => x.level === l).length;
  const m = (k) => (s.reduce((a, x) => a + x[k], 0) / s.length).toFixed(2);
  console.log(`${(s[0].t / 60).toFixed(1).padStart(6)} min  density ${m('density')}  ratio ${m('ratio').padStart(6)}  hump ${m('hump')}  calm ${n('calm')} rising ${n('rising')} alarm ${n('alarm')}`);
}
const sustained = (lv, need = 6) => r.find((_, i) => i + need <= r.length && r.slice(i, i + need).every((x) => lv.includes(x.level)));
const a = sustained(['alarm']), b = sustained(['alarm', 'rising']);
console.log('first sustained rising:', b && `${(b.t / 60).toFixed(1)} min, density ${b.density}`);
console.log('first sustained alarm: ', a && `${(a.t / 60).toFixed(1)} min, density ${a.density}`);
const loose = r.filter((x) => x.density < 3.5);
const falseAlarms = loose.filter((x) => x.level === 'alarm').length;
console.log(`alarms below 3.5 per m2: ${falseAlarms}/${loose.length}`);
process.exit(falseAlarms || !a ? 1 : 0);
