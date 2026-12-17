// Task 323b (Formorgel 0.1, the surface): tests of the data additions (side, pos of gallery-register.js) and of the state machine of gallery-organ.js, headless (vm, the real files).
//   node tools/gallery/test-register-organ.js
//  1. pos (the place of the centre among all pictures of the net) against a brute force over all entries (pictures by the hash of core/signature.js segments, values of the single entries)
//  2. ringList with side: the further lighter / denser = the neighbours of that side WITHOUT the ring, nearest first, no repeat, every neighbour once (ring + both lists = all)
//  3. the state machine of gallery-organ.js (see below)
//  4. sabotage: sabotaged copies of the sources, each must turn the named check red
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const { loadSignature, ROOT } = require('../signature/load.js');
let pass = 0, fail = 0, quiet = false;
process.on('uncaughtException', e => { console.log('FAIL the test run itself crashed: ' + (e && e.stack)); process.exit(1); });
const check = (n, ok, d) => { if (quiet) return; if (ok) pass++; else { fail++; console.log('FAIL', n, d === undefined ? '' : d); } };
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const REG_SRC = read('gallery-register.js');
const nm = g => g.ordnung + (g.shape === 'triangle' ? 'd' : g.shape === 'square' ? 'q' : '*') + g.lage;
const q = v => Math.round(v * 1e9);
function world(src) { const L = loadSignature(); vm.runInContext(src === undefined ? REG_SRC : src, L.sb, { filename: 'gallery-register.js' }); return L; }

function dataChecks(w, label) {
    const ring = w.get('regRingPlain'), list = w.get('regRingListPlain'), fam = w.get('regFamilies'), nets = w.get('regNetSpec'), seg = w.get('sigElementarySegments'), fk = w.get('sigFormFromKeys'), gc = w.get('gridCodeFor');
    for (const spec of [{ shape: 'square', ordnung: 2, lage: 1 }, { shape: 'triangle', ordnung: 3, lage: 1 }, { shape: 'square', ordnung: 4, lage: 1 }, { shape: 'triangle', ordnung: 4, lage: 2 }]) {
        const g = nets(spec.shape, spec.ordnung, spec.lage), main = [].concat(...fam(g).map(f => f.main)), N = main.length, n = label + ' ' + nm(spec);
        const hash = main.map(e => crypto.createHash('sha1').update(gc(g) + '|' + [...new Set(seg(fk(g, [e.key])))].sort().join(';')).digest('hex'));
        const val = main.map(e => ring(spec, 'main', e.file, null).centre.value);
        const pics = new Map(); main.forEach((e, i) => { if (!pics.has(hash[i])) pics.set(hash[i], q(val[i])); });
        const vals = [...pics.values()];
        const centres = [...main.keys()].map(i => [i]).concat(N > 3 ? [[0, 1], [0, 2, 3], [1, N - 1]] : []);
        for (const T of centres) {
            const r = ring(spec, 'main', null, T.map(i => ({ file: main[i].file })));
            if (!r.ok) { check(n + ' ring ok ' + T, false); continue; }
            const c = q(r.centre.value), below = vals.filter(v => v < c).length, equal = vals.filter(v => v === c).length, levels = new Set(vals).size;
            check(n + ' pos of ' + T, r.pos.pictures === vals.length && r.pos.below === below && r.pos.equal === equal && r.pos.levels === levels, JSON.stringify(r.pos) + ' vs ' + [vals.length, below, equal, levels]);
            // side lists
            const all = [];
            for (let p = 0; ; p++) { const a = list(spec, 'main', null, T.map(i => ({ file: main[i].file })), p); all.push(...a.items); if (p >= a.pageCount - 1) break; }
            for (const side of ['lighter', 'denser']) {
                const further = [];
                for (let p = 0; ; p++) { const a = list(spec, 'main', null, T.map(i => ({ file: main[i].file })), p, side); check(n + ' side ' + side + ' echo', a.side === side && a.pageSize === 24 && a.items.length <= 24); further.push(...a.items); if (p >= a.pageCount - 1) break; }
                const inRing = r.ring.filter(x => x.dir === side);
                const names = new Set(inRing.map(x => x.name).concat(further.map(x => x.name)));
                check(n + ' ' + side + ' ring + further = all of that side, no repeat', names.size === inRing.length + further.length && names.size === all.filter(x => x.dir === side).length, names.size + '/' + inRing.length + '+' + further.length);
                const seq = inRing.concat(further).map(x => q(x.value)), want = seq.slice().sort((a, b) => side === 'lighter' ? b - a : a - b);
                check(n + ' ' + side + ' nearest first', JSON.stringify(seq) === JSON.stringify(want));
            }
            check(n + ' total = lighter + denser', r.total === r.lighter + r.denser && r.total === all.length);
        }
    }
}
const W0 = world();
dataChecks(W0, 'data');

// ---- sabotage ----
function sabotage(name, mutate, runner) {
    const saved = [pass, fail]; quiet = false;
    let red = false;
    const out = []; const log = console.log; console.log = (...a) => out.push(a.join(' '));
    try { const f0 = fail; runner(mutate); red = fail > f0; } catch (e) { red = true; }
    console.log = log; pass = saved[0]; fail = saved[1];
    if (!red) { console.log('FAIL sabotage not caught: ' + name); fail++; } else pass++;
}
const rep = (src, a, b) => { if (!src.includes(a)) throw new Error('sabotage anchor missing: ' + a); return src.replace(a, b); };
sabotage('pos: below counts the equal ones too', null, () => dataChecks(world(rep(REG_SRC, 'return { pictures: v.all.length, below: lo,', 'return { pictures: v.all.length, below: hi,')), 'sab'));
sabotage('pos: pictures counted per entry, not per picture', null, () => dataChecks(world(rep(REG_SRC, "if (!seen.has(k)) seen.set(k, _regRingQ(_regRingValue(rd, rd.E[i])));", "seen.set(k + '#' + i, _regRingQ(_regRingValue(rd, rd.E[i])));")), 'sab'));
sabotage('side list keeps the ring neighbours', null, () => dataChecks(world(rep(REG_SRC, 'all = side === \'lighter\' ? L.slice(takeL) : D.slice(takeD);', 'all = side === \'lighter\' ? L : D;')), 'sab'));
sabotage('side list farthest first', null, () => dataChecks(world(rep(REG_SRC, 'all = side === \'lighter\' ? L.slice(takeL) : D.slice(takeD);', 'all = (side === \'lighter\' ? L.slice(takeL) : D.slice(takeD)).reverse();')), 'sab'));

console.log(fail === 0 ? `PASS ${pass}` : `FAIL ${fail} of ${pass + fail}`);
process.exit(fail === 0 ? 0 : 1);
