// Task 328: builds a baseline-shaped file from the recordings (default-ordnung-aufnahme.cjs).
//   node default-ordnung-baut.cjs <netzart|grenz|farbe|phone> <advanced|simple> <recording dir> <tree: base|changed> <out.json> [phase] [note] [before]
'use strict';
const fs = require('fs'), path = require('path');
const [group, mode, dir, tree, out, phase = 'x', note = '', before = ''] = process.argv.slice(2);
const ROOT = path.join(__dirname, '..');
const REF = { netzart: 'baseline-netzart-14', grenz: 'baseline-netzart-14-grenz', farbe: 'baseline-farbe-327l', phone: 'baseline-phone-8' };
const ref = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/ui', REF[group] + (mode === 'simple' ? '-simple' : '') + '.json'), 'utf8'));
const rec = JSON.parse(fs.readFileSync(path.join(dir, tree + '-' + mode + '-' + (group === 'phone' ? 'phone' : 'desktop') + '.json'), 'utf8'));
const labels = Object.keys(ref.widths);
const widths = {};
for (const l of labels) {
  if (!(l in rec)) throw new Error('recording has no cell ' + l);
  widths[l] = group === 'farbe' ? { farbe: rec[l].farbe } : rec[l];
}
const o = { phase, commit: ref.commit, note, modes: ref.modes, widths };
if (before) o.before = before;
fs.writeFileSync(out, JSON.stringify(o));
console.log(out, labels.join(','), Math.round(fs.statSync(out).size / 1024) + ' KB');
