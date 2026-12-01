/**
 * tools/measure/mp187-layout-diff.js - task 187 c): the layout differences between two STANDS that are not measurement noise.
 * Input: merged baseline files (tools/ui/merge-baseline.js shape) - several runs per stand:  --a runA1.json runA2.json ... --b runB1.json runB2.json ...
 * A key = width / tab / state / selector (rect, or scalar, or dom_present). Per stand the runs must AGREE on a key (else the key is noise: the stand disagrees with itself
 * in this environment, e.g. the width of a number input that depends on the web font being loaded); a difference is reported when both stands are stable on the key and
 * the stable values differ. Prints the stable differences grouped by (width/tab/state), and the noise keys (with the count) separately.
 *   node tools/measure/mp187-layout-diff.js --a a1.json a2.json --b b1.json b2.json [--list]
 */
'use strict';
const fs = require('fs');
const args = process.argv.slice(2), A = [], B = []; let cur = null, list = false;
for (const x of args) { if (x === '--a') cur = A; else if (x === '--b') cur = B; else if (x === '--list') list = true; else cur.push(JSON.parse(fs.readFileSync(x, 'utf8'))); }
function flat(f) {
    const m = new Map(); const put = (k, v) => m.set(k, JSON.stringify(v));
    for (const w of Object.keys(f.widths)) for (const tab of Object.keys(f.widths[w])) {
        const cell = f.widths[w][tab], states = cell.states || cell;
        for (const st of Object.keys(states)) { const s = states[st]; if (!s || typeof s !== 'object') continue; for (const sel of Object.keys(s)) put(w + ' | ' + tab + ' | ' + st + ' | ' + sel, s[sel]); }
        if (cell.env) put(w + ' | ' + tab + ' | env', cell.env);
    }
    return m;
}
const stable = runs => { const maps = runs.map(flat), out = new Map(), noise = new Set(); const keys = new Set(); maps.forEach(m => m.forEach((v, k) => keys.add(k)));
    for (const k of keys) { const vs = maps.map(m => m.has(k) ? m.get(k) : '<absent>'); if (vs.every(v => v === vs[0])) out.set(k, vs[0]); else noise.add(k); } return { out, noise }; };
const sa = stable(A), sb = stable(B), diffs = [], skipped = new Set([...sa.noise, ...sb.noise]);
new Set([...sa.out.keys(), ...sb.out.keys()]).forEach(k => { if (!sa.out.has(k) || !sb.out.has(k)) return; if (sa.out.get(k) !== sb.out.get(k)) diffs.push([k, sa.out.get(k), sb.out.get(k)]); });
const grp = {}; diffs.forEach(([k]) => { const g = k.split(' | ').slice(0, 3).join(' | '); grp[g] = (grp[g] || 0) + 1; });
console.log('runs A: ' + A.length + ', runs B: ' + B.length + '; keys stable in both: ' + [...sa.out.keys()].filter(k => sb.out.has(k)).length + '; noise keys (a stand disagrees with itself): ' + skipped.size);
console.log('STABLE DIFFERENCES: ' + diffs.length); Object.entries(grp).forEach(([g, n]) => console.log('  ' + n + '  ' + g));
if (list) diffs.forEach(([k, a, b]) => console.log(k + '   ' + a + ' -> ' + b));
const ng = {}; skipped.forEach(k => { const g = k.split(' | ').slice(0, 2).join(' | '); ng[g] = (ng[g] || 0) + 1; }); console.log('NOISE per cell: ' + JSON.stringify(ng));
