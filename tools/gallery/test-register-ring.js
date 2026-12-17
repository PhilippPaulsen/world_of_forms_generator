// Task 323a (Formorgel 0.1, data only): the ring of the register (gallery-register.js: regRingPlain, regRingListPlain, _regRingSteps, the ops `ring` / `ringList` of the worker), headless: the real core files,
// core/signature.js and the real gallery-register.js in ONE vm world. No DOM, nothing of this is visible yet.
//   node tools/gallery/test-register-ring.js
//  1. the classes of the neighbours = the classes of the picture of core/signature.js (sigElementarySegments, the text sigFingerprint hashes), all 36 nets up to order 6
//  2. the numbers of report 321: neighbours (median / maximum) of 4q1 32 / 33, 6*2 4467 / 4469, 3d1 7 / 7, 1d1 0, 2d1 2 / 2, 2q1 4 / 4; the classes of task 320 unchanged (the keys of all 36 361 entries byte for byte, the class numbers)
//  3. the choice: the 4 nearest lighter + the 4 nearest denser, the other side fills up, a small net shrinks the ring; "lighter" is empty at a register entry; the tie rule (register order of the orbit that changed)
//  4. the mark = the difference of the elementary sets; the name (the decomposed spelling, one place); a centre of 2 .. 6 orbits
//  5. ringList: pages without a gap and without a repeat, from the lightest to the densest; the main group only
//  6. the decomposition is lazy: not part of the build, not before the first page, in slices in the worker
//  7. openEnds and touchesEdge (the "Zusatz"): examples derived by hand, consistency (a node of the edge with a line that goes on in the next cell is not open), an independent brute force over all nets, the mirror and the rotation
//  8. sabotage: sabotaged copies of gallery-register.js, each must turn the named check red
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const { loadSignature, ROOT } = require('../signature/load.js');
let pass = 0, fail = 0, quiet = false;
process.on('uncaughtException', e => { console.log('FAIL the test run itself crashed: ' + (e && e.stack)); process.exit(1); });
const check = (n, ok, d) => { if (quiet) return; if (ok) pass++; else { fail++; console.log('FAIL', n, d === undefined ? '' : d); } };
const REG_SRC = fs.readFileSync(path.join(ROOT, 'gallery-register.js'), 'utf8');
const nm = g => g.ordnung + (g.shape === 'triangle' ? 'd' : g.shape === 'square' ? 'q' : '*') + g.lage;
const nets = [];
for (const shape of ['triangle', 'square', 'hex']) for (const lage of [1, 2]) for (let ordnung = 1; ordnung <= 6; ordnung++) nets.push({ shape, ordnung, lage });
const net = (shape, ordnung, lage) => ({ shape, ordnung, lage });
const T = () => Number(process.hrtime.bigint()) / 1e6;
const q50 = a => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor((s.length - 1) / 2)]; };
const mx = a => a.reduce((m, x) => Math.max(m, x), -Infinity);

function world(src) {
    const L = loadSignature();
    vm.runInContext(src === undefined ? REG_SRC : src, L.sb, { filename: 'gallery-register.js' });
    return L;
}
const W0 = world();
const g0 = n => W0.get(n);

// ---- the truth: the picture of a set of orbits = the union of the elementary segments of core/signature.js (the text sigFingerprint hashes) ------------------------------------------------------
const TRUTH = new Map();
function truthNet(w, grid) {
    const k = nm(grid);
    if (TRUTH.has(k)) return TRUTH.get(k);
    const main = w.get('regMainForms')(grid), fk = w.get('sigFormFromKeys'), seg = w.get('sigElementarySegments'), code = w.get('gridCodeFor')(grid) + 's';
    const segs = main.map(e => seg(fk(grid, [e.key])));
    const t = { main, segs, code, canon: set => { const u = new Set(); for (const i of set) for (const s of segs[i]) u.add(s); return 'S1|' + code + '|' + [...u].sort().join(';'); } };
    t.hash = set => crypto.createHash('sha1').update(t.canon(set)).digest('hex');
    TRUTH.set(k, t);
    return t;
}
const indexOf = (w, grid) => { const tb = w.get('getLineKeyTable')(grid), m = w.get('regMainForms')(grid); return { tb, ix: new Map(m.map((e, i) => [w.get('formatLineKey')(e.key), i])) }; };
const tokIdx = (w, grid, items) => { const { ix } = indexOf(w, grid); return items.map(t => ix.get(t)); };

// the candidates of a centre T (sorted indices), as the truth sees them: Map hash -> { n, dir } without the picture of the centre itself
function candidates(t, N, TT) {
    const own = t.hash(TT), by = new Map(), inT = new Set(TT);
    const add = (set, dir) => { const h = t.hash(set); if (h === own) return; const g = by.get(h); if (g) g.n++; else by.set(h, { n: 1, dir }); };
    for (let o = 0; o < N; o++) if (!inT.has(o)) add(TT.concat([o]), 1);
    if (TT.length > 1) for (const x of TT) add(TT.filter(y => y !== x), -1);
    return by;
}
// centres of a net: singles and patterns of 2, 3 and 6 orbits, deterministic
function centres(N) {
    const out = [], single = N <= 40 ? [...Array(N).keys()] : [0, N >> 2, N >> 1, N - 1];
    for (const i of single) out.push([i]);
    const multi = [[1, N - 1], [0, N >> 2, N - 2], [0, 1, 2, N >> 1, N - 3, N - 1], [N >> 3, N >> 1]];
    for (const m of multi) { const s = [...new Set(m)].filter(i => i >= 0 && i < N).sort((a, b) => a - b); if (s.length >= 2) out.push(s); }
    return out;
}

// ---- 1. the classes of the neighbours = the classes of the picture ----------------------------------------------------------------------------------------------------------------------------
console.log('== 1: the classes of the neighbours = the classes of sigFingerprint, 36 nets ==');
function sameClasses(w, list, bad) {
    for (const grid of list) {
        const t = truthNet(W0, grid), N = t.main.length, rd = w.get('regRingEnsure')(grid);
        if (rd.E.length !== N) { bad.push(nm(grid) + ' entries'); continue; }
        for (const TT of centres(N)) {
            const want = candidates(t, N, TT), nb = w.get('_regRingNeighbours')(rd, TT), got = new Map();
            let ok = nb.list.length === want.size;
            for (const h of nb.list) {
                const orbs = w.get('_regRingOrbits')(TT, h), hs = t.hash(orbs), g = want.get(hs);
                if (!g || got.has(hs) || g.n !== h.n || g.dir !== h.dir) { ok = false; break; }
                got.set(hs, 1);
            }
            if (!ok) { bad.push(nm(grid) + ' centre ' + TT.join('+')); break; }
        }
    }
}
{
    const t0 = T(), bad = [];
    sameClasses(W0, nets, bad);
    check('(1) the neighbours (merged by picture) of every centre sampled (singles, 2, 3 and 6 orbits) are the classes of the truth in all 36 nets: the same number, the same members, the same direction', bad.length === 0, bad.slice(0, 4).join(' | '));
    // the truth is the text of sigFingerprint itself: the canonical text of the real function, for the centre and the items of the ring
    let n = 0, badFp = 0;
    for (const grid of nets.filter(g => g.ordnung <= 4)) {
        const t = truthNet(W0, grid), N = t.main.length, fp = g0('sigFingerprint'), fk = g0('sigFormFromKeys');
        for (const TT of centres(N).slice(0, 4)) {
            const r = g0('regRingPlain')(grid, 'main', null, TT.map(i => ({ key: t.main[i].key })));
            for (const p of [r.centre].concat(r.ring)) {
                const ix = tokIdx(W0, grid, p.orbits), real = fp(fk(grid, ix.map(i => t.main[i].key))).canonical;
                n++;
                if (real !== t.canon(ix)) badFp++;
            }
        }
    }
    check('(1) the canonical text of the truth is the one of the real sigFingerprint for ' + n + ' patterns (centres and ring items, nets up to order 4)', badFp === 0 && n > 200, badFp + ' of ' + n);
    console.log('   ' + ((T() - t0) / 1000).toFixed(1) + ' s');
}
{   // a merged neighbour has ONE name whichever spelling made it: the decomposed spelling of every member is the same text
    const grid = net('square', 4, 1), t = truthNet(W0, grid), N = t.main.length, fk = g0('sigFormFromKeys'), dec = g0('sigDecomposedForm');
    let merged = 0, bad = 0;
    for (const i of [0, 7, 13, 21, 30, 42]) {
        const TT = [i], own = t.hash(TT), by = new Map();
        for (let o = 0; o < N; o++) if (o !== i) { const set = [i, o].sort((a, b) => a - b), h = t.hash(set); if (h === own) continue; if (!by.has(h)) by.set(h, []); by.get(h).push(set); }
        for (const sets of by.values()) if (sets.length > 1) {
            merged++;
            const names = new Set(sets.map(s => dec(fk(grid, s.map(j => t.main[j].key))).file));
            if (names.size !== 1) bad++;
        }
    }
    check('(1) the decomposed spelling is one text for every spelling of a picture (' + merged + ' merged neighbours of 6 centres in 4q1)', merged > 5 && bad === 0, merged + ' merged, ' + bad + ' bad');
}

// ---- 2. the numbers of report 321 and the classes of task 320 -----------------------------------------------------------------------------------------------------------------------------------
console.log('== 2: the numbers of 321, the classes of 320 ==');
{
    const med = (grid) => { const rd = g0('regRingEnsure')(grid), tot = []; for (let i = 0; i < rd.E.length; i++) tot.push(g0('_regRingNeighbours')(rd, [i]).list.length); return [q50(tot), mx(tot)]; };
    const t0 = T();
    for (const [grid, a, b] of [[net('square', 4, 1), 32, 33], [net('triangle', 3, 1), 7, 7], [net('triangle', 1, 1), 0, 0], [net('triangle', 2, 1), 2, 2], [net('square', 2, 1), 4, 4], [net('hex', 6, 2), 4467, 4469]]) {
        const [m, x] = med(grid);
        check('(2) ' + nm(grid) + ': the neighbours of the single entries, median / maximum = ' + a + ' / ' + b + ' (report 321)', m === a && x === b, m + ' / ' + x);
    }
    console.log('   ' + ((T() - t0) / 1000).toFixed(1) + ' s');
    const r = g0('regRingPlain')(net('hex', 6, 2), 'main', g0('regMainForms')(net('hex', 6, 2))[100].file);
    check('(2) the answer carries the same number as the count (total), and the sides add up to it', r.ok && r.total === r.lighter + r.denser && r.lighter === 0 && r.ring.length === 8);
    const none = g0('regRingPlain')(net('triangle', 1, 1), 'main', g0('regMainForms')(net('triangle', 1, 1))[0].file);
    check('(2) 1d1 has no neighbour: an empty ring, no list', none.ok && none.total === 0 && none.ring.length === 0 && none.pageCount === 1 && g0('regRingListPlain')(net('triangle', 1, 1), 'main', g0('regMainForms')(net('triangle', 1, 1))[0].file, null, 0).items.length === 0);
}
// the classes of 320: the keys byte for byte (the digest of file + key of all 36 361 entries, taken with the code of bf608b00) and the numbers of the plan
{
    const h = crypto.createHash('sha256');
    let n = 0;
    for (const grid of nets) {
        const res = g0('_regBuild')(grid), c = g0('_regDupCtx')(grid, g0('getLineKeyTable')(grid));
        for (const [list, rot] of [[res.main, false], [res.rot, true]]) for (const e of list) { h.update(e.file + ' ' + g0('_regDupKey')(c, e, rot) + '\n'); n++; }
    }
    check('(2) the keys of the classes of task 320 are unchanged: sha256 of all ' + n + ' keys = the one of bf608b00', n === 36361 && h.digest('hex') === '03b934f2d8c617028a78f90b361ec604122ba70c6d2cbff36e344d89100ee956');
    const cnt = { main: [0, 0, 0], rot: [0, 0, 0] };
    for (const grid of nets) {
        const d = g0('regDupEnsure')(grid);
        for (const gr of ['main', 'rot']) { const cls = new Set(d[gr].values()); cnt[gr][0] += cls.size; for (const c of cls) { cnt[gr][1] += c.n; cnt[gr][2] += c.n - 1; } }
    }
    check('(2) the classes of 320: 814 / 2659 / 1845 (main), 336 / 933 / 597 (rotation)', cnt.main.join('/') === '814/2659/1845' && cnt.rot.join('/') === '336/933/597', JSON.stringify(cnt));
    const d4 = g0('regDupEnsure')(net('square', 4, 1)), d6 = g0('regDupEnsure')(net('hex', 6, 2));
    check('(2) 4q1: 11 classes; 6*2: 177 and 60 classes', new Set(d4.main.values()).size === 11 && new Set(d6.main.values()).size === 177 && new Set(d6.rot.values()).size === 60);
}
{   // _regDupKey is the sorted join of the pieces (the helper pulled out of it)
    const grid = net('square', 5, 1), res = g0('_regBuild')(grid), c = g0('_regDupCtx')(grid, g0('getLineKeyTable')(grid));
    check('(2) _regDupKey = the sorted pieces of _regDupPieces, joined by +', res.main.every(e => g0('_regDupKey')(c, e, false) === [...g0('_regDupPieces')(c, e, false)].sort().join('+')));
}

// a centre of `size` orbits of the net with at least `lighter` lighter neighbours: found by a fixed walk through the sets (the same in every run)
function findCentre(w, grid, size, lighter, denser) {
    const N = w.get('regMainForms')(grid).length;
    let x = 12345;
    for (let tries = 0; tries < 4000; tries++) {
        const s = new Set();
        while (s.size < size) { x = (x * 1103515245 + 12345) % 2147483648; s.add(x % N); }
        const TT = [...s].sort((a, b) => a - b), rd = w.get('regRingEnsure')(grid), nb = w.get('_regRingNeighbours')(rd, TT), l = nb.list.filter(h => h.dir < 0).length, d = nb.list.length - l;
        if (l >= lighter && d >= (denser || 0)) return TT;
    }
    return null;
}

// ---- 3. the choice of the ring ------------------------------------------------------------------------------------------------------------------------------------------------------------------
console.log('== 3: the ring: 4 + 4, fill up, shrink, the tie rule ==');
const sel = (w, grid, idx) => idx.map(i => ({ key: w.get('regMainForms')(grid)[i].key }));
const regRank = (w, grid) => { const r = new Map(); let k = 0; for (const f of w.get('regFamilies')(grid)) for (const e of f.main) r.set(w.get('formatLineKey')(e.key), k++); return r; };
// the neighbours of a centre as the list gives them, with the register rank of the orbit that changed (from the families, not from the data of the ring)
function listAll(w, grid, TT) {
    const out = [];
    let p = 0, pages = 1;
    do { const r = w.get('regRingListPlain')(grid, 'main', null, sel(w, grid, TT), p); if (!r.ok) return null; pages = r.pageCount; for (const it of r.items) out.push(it); p++; } while (p < pages);
    return out;
}
const sideOf = (l, d, S) => [Math.min(l, S + Math.max(0, S - d)), Math.min(d, S + Math.max(0, S - l))];
function ringTruth(w, grid, TT) {   // the ring as the rules say it, from the whole list
    const all = listAll(w, grid, TT), rk = regRank(w, grid), t = truthNet(W0, grid), cv = w.get('regRingPlain')(grid, 'main', null, sel(w, grid, TT)).centre.value;
    const changed = it => { const a = new Set(it.orbits), b = new Set(TT.map(i => t.main[i] && w.get('formatLineKey')(t.main[i].key))); for (const x of a) if (!b.has(x)) return rk.get(x); for (const x of b) if (!a.has(x)) return rk.get(x); return -1; };
    const q = v => Math.round(v * 1e9);
    const L = all.filter(i => i.dir === 'lighter').sort((a, b) => q(b.value) - q(a.value) || changed(a) - changed(b)), D = all.filter(i => i.dir === 'denser').sort((a, b) => q(a.value) - q(b.value) || changed(a) - changed(b));
    const [nl, nd] = sideOf(L.length, D.length, 4);
    void cv;
    return { all, L, D, ring: L.slice(0, nl).concat(D.slice(0, nd)) };
}
{
    // small nets: every subset of the entries is a centre (the whole truth: sigFingerprint of the real forms), 2q1, 3d1, 2d1
    for (const grid of [net('square', 2, 1), net('triangle', 3, 1), net('triangle', 2, 1)]) {
        const t = truthNet(W0, grid), N = t.main.length;
        let bad = [], rings = 0, shrunk = 0, filled = 0;
        for (let m = 1; m < (1 << N); m++) {
            const TT = []; for (let i = 0; i < N; i++) if (m & (1 << i)) TT.push(i);
            const want = candidates(t, N, TT), r = g0('regRingPlain')(grid, 'main', null, sel(W0, grid, TT));
            const l = [...want.values()].filter(x => x.dir < 0).length, d = [...want.values()].filter(x => x.dir > 0).length, [nl, nd] = sideOf(l, d, 4);
            if (!r.ok || r.total !== want.size || r.lighter !== l || r.denser !== d) { bad.push('count ' + TT.join('+')); continue; }
            if (r.ring.length !== Math.min(8, want.size) || r.ring.filter(x => x.dir === 'lighter').length !== nl || r.ring.filter(x => x.dir === 'denser').length !== nd) { bad.push('ring ' + TT.join('+')); continue; }
            const own = new Set(), hs = new Set(r.ring.map(x => t.hash(tokIdx(W0, grid, x.orbits))));
            if (hs.size !== r.ring.length) bad.push('repeat ' + TT.join('+'));
            for (const h of hs) if (!want.has(h)) bad.push('stranger ' + TT.join('+'));
            if (r.ring.length < 8) shrunk++;
            if (nl > 4 || nd > 4) filled++;
            rings++; void own;
            if (TT.length === 1 && r.lighter !== 0) bad.push('lighter at an entry ' + TT[0]);
        }
        check('(3) ' + nm(grid) + ': all ' + ((1 << N) - 1) + ' subsets as centre: count, sides and size of the ring as the truth says (fill up: ' + filled + ', smaller than 8: ' + shrunk + ')', bad.length === 0 && rings === (1 << N) - 1, bad.slice(0, 4).join(' | '));
    }
}
{
    const grid = net('square', 4, 1), t = truthNet(W0, grid), N = t.main.length;
    // a single entry: nothing lighter, the ring is the 8 nearest denser
    let bad = [], ties = 0;
    for (const i of [0, 5, 13, 22, 31, 42, 48]) {
        const r = g0('regRingPlain')(grid, 'main', t.main[i].file), tr = ringTruth(W0, grid, [i]);
        if (r.lighter !== 0 || r.ring.length !== 8 || !r.ring.every(x => x.dir === 'denser')) bad.push('shape ' + i);
        if (r.ring.map(x => x.name).join() !== tr.ring.map(x => x.name).join()) bad.push('order ' + i);
        const q = v => Math.round(v * 1e9);
        for (let k = 1; k < r.ring.length; k++) if (q(r.ring[k].value) === q(r.ring[k - 1].value)) ties++;
    }
    check('(3) 4q1, entries: "lighter" is empty at a register entry, the ring is the 8 nearest denser, in the order of the truth (nearest first, a tie by the register order of the orbit that changed)', bad.length === 0, bad.join(' | '));
    check('(3) the tie rule is really used: neighbours with the same Messwert follow each other in the rings tested (' + ties + ' pairs)', ties >= 5, ties);
    // patterns: 2 orbits: both lighter fill up; 6 orbits: 4 + 4
    const C6 = findCentre(W0, grid, 6, 6, 4), C2 = findCentre(W0, grid, 2, 2, 4), C3 = findCentre(W0, grid, 3, 3, 4);
    check('(3) 4q1: centres of 2, 3 and 6 orbits whose removal changes the picture every time exist (found by a fixed walk)', !!(C6 && C2 && C3), [C6, C2, C3].join(' | '));
    for (const TT of [C2, C3, C6]) {
        const r = g0('regRingPlain')(grid, 'main', null, sel(W0, grid, TT)), tr = ringTruth(W0, grid, TT), [nl, nd] = sideOf(r.lighter, r.denser, 4);
        const okc = r.ok && r.ring.length === 8 && r.ring.filter(x => x.dir === 'lighter').length === nl && r.ring.filter(x => x.dir === 'denser').length === nd && r.ring.map(x => x.name).join() === tr.ring.map(x => x.name).join();
        check('(3) 4q1, a pattern of ' + TT.length + ' orbits: lighter ' + r.lighter + ', denser ' + r.denser + ' -> ' + nl + ' + ' + nd + ' in the ring, in the order of the truth', okc);
    }
    const six = g0('regRingPlain')(grid, 'main', null, sel(W0, grid, C6));
    check('(3) 4q1, six orbits: exactly 4 lighter and 4 denser (not 6 + 2), lighter first', six.lighter === 6 && six.ring.slice(0, 4).every(x => x.dir === 'lighter') && six.ring.slice(4).every(x => x.dir === 'denser') && six.ring.length === 8);
    const two = g0('regRingPlain')(grid, 'main', null, sel(W0, grid, C2));
    check('(3) 4q1, two orbits: 2 lighter fill up to 2 + 6', two.lighter === 2 && two.ring.filter(x => x.dir === 'lighter').length === 2 && two.ring.filter(x => x.dir === 'denser').length === 6);
    const merged = g0('regRingPlain')(grid, 'main', t.main[5].file).ring.filter(x => x.n > 1).length + g0('regRingPlain')(grid, 'main', t.main[13].file).ring.filter(x => x.n > 1).length;
    void merged; void N;
}
{   // ranks and the first spelling of a merged neighbour
    const grid = net('square', 4, 1), t = truthNet(W0, grid), rk = regRank(W0, grid);
    let found = 0, bad = 0;
    for (let i = 0; i < t.main.length; i++) {
        const tr = ringTruth(W0, grid, [i]), own = t.hash([i]);
        for (const it of tr.all) {
            if (it.n < 2) continue;
            found++;
            // the spellings of this picture: every orbit o with the same picture of [i, o]; the first in the register order is the one the neighbour names
            const hs = t.hash(tokIdx(W0, grid, it.orbits)), sp = [];
            for (let o = 0; o < t.main.length; o++) if (o !== i && t.hash([i, o].sort((a, b) => a - b)) === hs && hs !== own) sp.push(o);
            const first = sp.map(o => rk.get(W0.get('formatLineKey')(t.main[o].key))).sort((a, b) => a - b)[0], got = it.orbits.map(x => rk.get(x)).filter(r => r !== rk.get(W0.get('formatLineKey')(t.main[i].key)))[0];
            if (first !== got || sp.length !== it.n) bad++;
        }
        if (i > 20) break;
    }
    check('(3) a neighbour with several spellings names the first one in the register order, and says how many (' + found + ' merged neighbours)', found > 5 && bad === 0, bad);
}
{   // the rank of the register is the order of the families (z1, z2), then the table: the tie rule reads it, the data hold it
    const bad = [];
    for (const grid of [net('square', 4, 1), net('hex', 3, 2), net('triangle', 5, 1)]) {
        const rd = g0('regRingEnsure')(grid), rk = regRank(W0, grid), m = g0('regMainForms')(grid);
        m.forEach((e, i) => { if (rd.rank[i] !== rk.get(g0('formatLineKey')(e.key))) bad.push(nm(grid) + ' ' + i); });
    }
    check('(3) the rank of the data is the position in the families of the register', bad.length === 0, bad.slice(0, 3).join());
}

// ---- 4. the mark, the name, the pairs ---------------------------------------------------------------------------------------------------------------------------------------------------------
console.log('== 4: the mark, the name, the pairs ==');
function elemTokens(w, grid, orbitTokens) {   // the elementary orbits of a set of orbits, from the cut of core/signature.js (not from _regDupPieces)
    const fk = w.get('sigFormFromKeys'), tb = w.get('getLineKeyTable')(grid), keys = orbitTokens.map(t => tb.byToken.get(t).key), form = fk(grid, keys), out = new Set();
    for (const [u, v] of w.get('sigElementaryPairs')(form)) out.add(w.get('formatLineKey')(w.get('lineKeyForPair')(tb, u, v)));
    return out;
}
{
    let n = 0, bad = [];
    const cases = [[net('square', 4, 1), [[7], [20], [3, 40], [2, 9, 30]]], [net('hex', 3, 2), [[5], [11, 60], [3, 4, 5]]], [net('triangle', 5, 1), [[9], [4, 20, 33]]], [net('square', 2, 1), [[0, 3], [1, 2, 5]]]];
    for (const [grid, cs] of cases) {
        const tb = g0('getLineKeyTable')(grid), m = g0('regMainForms')(grid);
        for (const TT of cs) {
            if (TT.some(i => i >= m.length)) continue;
            const r = g0('regRingPlain')(grid, 'main', null, sel(W0, grid, TT)), cs0 = elemTokens(W0, grid, r.centre.orbits), items = r.ring.concat(listAll(W0, grid, TT).slice(0, 30));
            for (const it of items) {
                n++;
                const ns = elemTokens(W0, grid, it.orbits), add = it.dir === 'denser', diff = new Set([...(add ? ns : cs0)].filter(x => !(add ? cs0 : ns).has(x)));
                const mk = new Set(it.mark.tokens);
                if (it.mark.kind !== (add ? 'add' : 'remove') || mk.size !== diff.size || ![...diff].every(x => mk.has(x))) bad.push(nm(grid) + ' ' + TT.join('+') + ' ' + it.name + ' mark');
                if (it.mark.conns.length !== it.mark.tokens.length || !it.mark.conns.every((p, i) => g0('formatLineKey')(g0('lineKeyForPair')(tb, p[0], p[1])) === it.mark.tokens[i])) bad.push(nm(grid) + ' mark conns ' + it.name);
                if (add ? !(it.mark.tokens.length > 0) : !(it.mark.tokens.length > 0)) bad.push('empty mark');
                // the name: the decomposed spelling of the picture, the file: the spelling by the orbits of the neighbour
                const keys = it.orbits.map(t => tb.byToken.get(t).key), form = g0('sigFormFromKeys')(grid, keys), dec = g0('sigDecomposedForm')(form);
                if (it.name !== dec.file || it.file !== form.file) bad.push(nm(grid) + ' name ' + it.name + ' vs ' + dec.file);
                // the pairs to draw: one pair per orbit, each pair is a line of the orbit
                if (it.conns.length !== it.orbits.length || !it.conns.every((p, i) => g0('formatLineKey')(g0('lineKeyForPair')(tb, p[0], p[1])) === it.orbits[i])) bad.push('conns ' + it.name);
                if (!(it.value > 0) || !Number.isInteger(it.openEnds) || !Number.isInteger(it.touchesEdge)) bad.push('values ' + it.name);
                if ((it.dir === 'denser') !== (it.value > r.centre.value) || Math.abs(it.delta - (it.value - r.centre.value)) > 1e-12) bad.push('delta ' + it.name);
            }
            const cd = g0('sigDecomposedForm')(g0('sigFormFromKeys')(grid, r.centre.orbits.map(t => tb.byToken.get(t).key)));
            if (r.centre.name !== cd.file || r.centre.conns.length !== r.centre.orbits.length || !(r.centre.value > 0)) bad.push('centre ' + TT.join('+'));
        }
    }
    check('(4) mark = the difference of the elementary sets (E(N) \\ E(S) added, E(S) \\ E(N) taken away, from the cut of core/signature.js), the name = the decomposed spelling, the pairs are lines of the orbits, the Messwert and the direction agree: ' + n + ' neighbours', bad.length === 0 && n > 100, bad.slice(0, 4).join(' | '));
    const w = g0('regRingName')(net('square', 4, 1), [g0('getLineKeyTable')(net('square', 4, 1)).entries[3].key]);
    check('(4) regRingName is the one place of the working name: { file, display } of the form of the elementary keys', w && typeof w.file === 'string' && /^4q1_4s_/.test(w.file) && typeof w.display === 'string');
    check('(4) the name is NOT written anywhere else: the decomposed spelling is made only by regRingName in the code of the ring', (REG_SRC.match(/regRingName\(/g) || []).length === 2 && !/sigDecomposedForm\(/.test(REG_SRC));
}
{   // the Messwert: length of the lines / area of the cell, from the elementary orbits (a piece on the edge half); checked against the geometry of the table
    let bad = [];
    for (const grid of [net('square', 4, 1), net('hex', 3, 2), net('triangle', 4, 2), net('triangle', 6, 2)]) {
        const tb = g0('getLineKeyTable')(grid), P = tb._pts, sp = g0('mainGroupSpec')(grid.shape), a = g0('mainGroupApothem')(grid.shape, grid.ordnung), m0 = sp.alpha0 + sp.w, area = sp.K * a * a * Math.tan(Math.PI / sp.K);
        const onEdge = p => { for (let i = 0; i < sp.K; i++) if (Math.abs(p.x * Math.cos(m0 + 2 * Math.PI * i / sp.K) + p.y * Math.sin(m0 + 2 * Math.PI * i / sp.K) - a) < 1e-7) return 1 << i; return 0; };
        const onE = (p) => { let m = 0; for (let i = 0; i < sp.K; i++) if (Math.abs(p.x * Math.cos(m0 + 2 * Math.PI * i / sp.K) + p.y * Math.sin(m0 + 2 * Math.PI * i / sp.K) - a) < 1e-7) m |= 1 << i; return m; };
        void onEdge;
        const m = g0('regMainForms')(grid);
        for (const i of [0, Math.floor(m.length / 3), m.length - 1]) {
            const r = g0('regRingPlain')(grid, 'main', m[i].file), el = elemTokens(W0, grid, r.centre.orbits);
            let L = 0;
            for (const tk of el) for (const [x, y] of tb.byToken.get(tk).pairs) { const A = P.get(x), B = P.get(y); L += Math.hypot(A.x - B.x, A.y - B.y) * ((onE(A) & onE(B)) ? 0.5 : 1); }
            if (Math.abs(L / area - r.centre.value) > 1e-9) bad.push(nm(grid) + ' ' + i + ' ' + (L / area) + ' vs ' + r.centre.value);
        }
    }
    check('(4) the Messwert of a centre = the length of its elementary pieces (a piece on the edge of the cell half) / the area of the cell, recomputed from the table (4 nets, including 6d2 where the corners are no nodes)', bad.length === 0, bad.slice(0, 3).join(' | '));
}
{   // a centre of 2 .. 3 orbits as a file name (a form of the main group) = the same centre as the list of its orbits; the answers for a wrong centre
    const grid = net('square', 4, 1), m = g0('regMainForms')(grid), form = g0('sigFormFromKeys')(grid, [m[3].key, m[40].key, m[11].key]);
    const a = g0('regRingPlain')(grid, 'main', form.file), b = g0('regRingPlain')(grid, 'main', null, sel(W0, grid, [3, 40, 11]));
    check('(4) a centre given as the file name of a pattern of 3 orbits is the centre given as its 3 orbits', a.ok && JSON.stringify(a) === JSON.stringify(b) && a.centre.orbits.length === 3);
    const c = g0('regRingPlain')(grid, 'main', null, [m[3].file, g0('formatLineKey')(m[40].key), { token: g0('formatLineKey')(m[11].key) }]);
    check('(4) a centre may be named by files of single entries, tokens or { key } / { token }: the same centre', c.ok && JSON.stringify(c.centre) === JSON.stringify(a.centre));
    const bads = [g0('regRingPlain')(grid, 'main', 'nope'), g0('regRingPlain')(grid, 'main', null, ['zz']), g0('regRingPlain')(grid, 'main', null, []), g0('regRingPlain')(grid, 'main', '3d1_3s_32a'), g0('regRingPlain')(grid, 'main', 7), g0('regRingPlain')(grid, 'rotation', m[3].file)];
    check('(4) no centre / a wrong one / another net / a number: { ok: false }; the rotation group: { ok: false, reason: group }', bads.every(x => x.ok === false) && bads[5].reason === 'group' && g0('regRingListPlain')(grid, 'rotation', m[3].file, null, 0).reason === 'group' && bads[0].reason === 'sel');
    const ref = g0('regRingPlain')(grid, 'main', m[3].file);
    check('(4) the answer is plain data (it crosses the worker border) and a centre is in the net it was asked for', JSON.stringify(JSON.parse(JSON.stringify(ref))) === JSON.stringify(ref) && ref.key === 'square|4|1' && ref.group === 'main');
}

// ---- 5. the list --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
console.log('== 5: ringList ==');
{
    let n = 0;
    for (const [grid, TT] of [[net('square', 4, 1), [20]], [net('square', 4, 1), [3, 40, 11]], [net('hex', 3, 2), [7]], [net('triangle', 5, 1), [2, 6]], [net('square', 6, 1), [100]]]) {
        const all = [], r0 = g0('regRingListPlain')(grid, 'main', null, sel(W0, grid, TT), 0), s = g0('regRingPlain')(grid, 'main', null, sel(W0, grid, TT));
        const pages = [];
        for (let p = 0; p < r0.pageCount; p++) { const r = g0('regRingListPlain')(grid, 'main', null, sel(W0, grid, TT), p); pages.push(r); for (const it of r.items) all.push(it); }
        const names = all.map(x => x.name), sets = all.map(x => x.orbits.join('+'));
        const noGap = pages.every((r, i) => r.page === i && r.pageCount === r0.pageCount && r.total === s.total && r.items.length === (i < r0.pageCount - 1 ? r.pageSize : s.total - i * r.pageSize));
        const asc = all.every((x, i) => i === 0 || Math.round(x.value * 1e9) >= Math.round(all[i - 1].value * 1e9));
        const inList = s.ring.every(x => names.indexOf(x.name) >= 0);
        const t = truthNet(W0, grid), want = candidates(t, t.main.length, TT);
        n++;
        check('(5) ' + nm(grid) + ' centre ' + TT.join('+') + ': ' + r0.pageCount + ' page(s), ' + all.length + ' neighbours = ' + want.size + ' (the truth), no gap, no repeat, from the lightest to the densest, the ring is in the list',
            all.length === s.total && all.length === want.size && new Set(names).size === names.length && new Set(sets).size === sets.length && noGap && asc && inList && r0.pageSize === 24, pages.map(p => p.items.length).join());
    }
    const grid = net('square', 4, 1), last = g0('regRingListPlain')(grid, 'main', null, sel(W0, grid, [20]), 999), first = g0('regRingListPlain')(grid, 'main', null, sel(W0, grid, [20]), -5);
    check('(5) a page after the last is the last page, a page before the first the first (the page that was meant is given back as page)', last.page === last.pageCount - 1 && last.items.length > 0 && first.page === 0 && g0('regRingListPlain')(grid, 'main', null, sel(W0, grid, [20]), 1.9).page === 1);
    void n;
}

// ---- 6. lazy: not in the build, not before the first page, in slices in the worker --------------------------------------------------------------------------------------------------
console.log('== 6: lazy ==');
function stepsOf(w, grid) { const it = w.get('_regBuildSteps')(grid), seq = []; let r = it.next(); while (!r.done) { seq.push(r.value); r = it.next(); } return { seq, res: r.value }; }
function lazyOk(w) {
    const grid = net('hex', 5, 2);
    w.get('_regEvict')(w.get('_regGridKey')(grid));   // a cold net, whatever the world did before
    const s = stepsOf(w, grid), res = s.res;
    if (s.seq.includes('ring') || res.ring !== undefined) return false;
    const rs = w.get('_regBuild')(grid);
    w.get('regViewPage')({ spec: grid, group: 'main', size: 100, page: 0 });
    if (rs.ring !== undefined) return false;   // the first page did not ask for it
    w.get('regRingEnsure')(grid);
    return rs.ring !== undefined && rs.ring.E.length === rs.main.length;
}
check('(6) the build and the first page leave res.ring undefined; regRingEnsure makes it; _regBuildSteps has no step of the ring', lazyOk(W0));
{
    const body = REG_SRC.slice(REG_SRC.indexOf('function* _regBuildSteps'), REG_SRC.indexOf('// ---- task 320a'));
    check('(6) the text of _regBuildSteps does not mention the ring', !/ring|Ring/.test(body));
    const w = world(), grid = net('square', 4, 1);
    w.get('regRingEnsure')(grid); w.get('_regEvict')(w.get('_regGridKey')(grid));
    check('(6) the ring data leave with the net (they hang on the result of _regBuild only)', w.get('regCacheStats')().reg === 0);
}
function workerWorld(src) {
    const L = world(src), timers = [], out = [], scope = { postMessage: m => out.push(m), onmessage: null };
    L.sb.setTimeout = fn => { timers.push(fn); return timers.length; };
    L.sb.clearTimeout = () => {};
    L.get('regWorkerMain')(scope);
    let id = 0;
    const send = (op, args, chan) => { const m = { id: ++id, op, args, chan }; scope.onmessage({ data: m }); return m.id; };
    const step = () => { const f = timers.shift(); if (!f) return false; f(); return true; };
    const answered = i => out.some(m => m.id === i);
    const runUntil = (i, max) => { let n = 0; while (!answered(i) && n < (max || 4000) && step()) n++; return n; };
    return { L, send, step, answered, runUntil, out, timers };
}
const SQ = { shape: 'square', ordnung: 4, lage: 1 }, H7 = { shape: 'hex', ordnung: 7, lage: 2 };
const vreq = spec => [{ spec, group: 'main', size: 20, page: 0 }];
const keyOfSpec = (W, s) => W.L.get('_regGridKey')(W.L.get('regNetSpec')(s.shape, s.ordnung, s.lage));
{
    const W = workerWorld(), k7 = keyOfSpec(W, H7);
    const v1 = W.send('view', vreq(H7), 'view'), n1 = W.runUntil(v1), res = W.L.get('_REG_CACHE').get(k7);
    check('(6) worker: the first page of a cold net is answered by the build alone, the net carries NO ring data (' + n1 + ' pumps)', W.answered(v1) && res && res.ring === undefined);
    for (let i = 0; i < 200 && W.step(); i++);   // the idle time after the page: the classes may run, the ring must not
    check('(6) worker: in the idle time after the page nothing of the ring is made (only an asked ring makes it)', res.ring === undefined);
    const files = W.out.find(m => m.id === v1).result.families.flatMap(f => f.main).map(e => e.file);
    const r1 = W.send('ring', [H7, 'main', files[3], null], 'ring');
    W.step();
    check('(6) worker: a ring is not answered by one pump (the decomposition of 7*2 is a job in slices), the net has no ring data yet', !W.answered(r1) && res.ring === undefined);
    const v2 = W.send('view', vreq(SQ), 'view'); W.step();
    check('(6) worker: a view of ANOTHER net that comes while the job runs is answered at the next pump, the ring waits', W.answered(v2) && !W.answered(r1));
    const n2 = W.runUntil(r1), ans = W.out.find(m => m.id === r1);
    check('(6) worker: then the job goes on in slices (' + n2 + ' pumps) and answers the ring: the centre, up to 8 neighbours', ans && ans.error === null && ans.result && ans.result.ok && ans.result.ring.length === 8 && res.ring && n2 >= 3, JSON.stringify(ans).slice(0, 120));
    const sig = JSON.stringify(ans.result), r2 = W.send('ring', [H7, 'main', files[3], null], 'ring'); W.step();
    check('(6) worker: a second ring for the net is answered at once, with the same answer', W.answered(r2) && JSON.stringify(W.out.find(m => m.id === r2).result) === sig);
    const l1 = W.send('ringList', [H7, 'main', files[3], null, 2], 'ringList'); W.step();
    const lr = W.out.find(m => m.id === l1);
    check('(6) worker: ringList is an op too: page 2 of the list is answered at once', lr && lr.result && lr.result.ok && lr.result.page === 2 && lr.result.items.length === 24);
    check('(6) worker: the answer of the worker is the answer of the plain function (the same data)', sig === JSON.stringify(W.L.get('regRingPlain')(H7, 'main', files[3], null)));
}
{
    const W = workerWorld(), r = W.send('ring', [SQ, 'main', W.L.get('regMainForms')(SQ)[3].file, null], 'ring');   // a ring for a net that is not built: it builds the net first, then the job, then answers
    W.runUntil(r);
    check('(6) worker: a ring for a net that is not built yet builds it, makes the data and answers', W.answered(r) && W.out.find(m => m.id === r).error === null && W.out.find(m => m.id === r).result.ok);
    const old = workerWorld(), v1 = old.send('view', vreq(H7), 'view'); old.runUntil(v1);
    const o = old.send('ring', [H7, 'main', old.L.get('regMainForms')(H7)[2].file, null], 'ring'); old.step();
    const v2 = old.send('view', vreq(SQ), 'view'); old.runUntil(v2);
    const neu = old.send('ring', [SQ, 'main', old.L.get('regMainForms')(SQ)[5].file, null], 'ring'); old.runUntil(neu);
    for (let i = 0; i < 400 && old.step(); i++);
    check('(6) worker: a ring that is outdated (a newer one of the channel) is never answered; its job is dropped and leaves the net without ring data', old.answered(neu) && !old.answered(o) && old.L.get('_REG_CACHE').get(keyOfSpec(old, H7)).ring === undefined);
}

// ---- 7. openEnds and touchesEdge ----------------------------------------------------------------------------------------------------------------------------------------------------------
console.log('== 7: openEnds and touchesEdge ==');
const tokAt = (w, grid, p, q) => {   // the orbit of the piece between two points (by coordinates), as the index of the entry
    const tb = w.get('getLineKeyTable')(grid), P = tb._pts, find = c => { for (const [id, v] of P) if (Math.abs(v.x - c[0]) < 1e-6 && Math.abs(v.y - c[1]) < 1e-6) return id; return null; };
    const a = find(p), b = find(q);
    if (a === null || b === null) throw new Error('no node at ' + p + ' or ' + q);
    return tb.byToken.get(w.get('formatLineKey')(w.get('lineKeyForPair')(tb, a, b))).index;
};
const statsOf = (w, grid, idx) => { const rd = w.get('regRingEnsure')(grid), img = [...new Set(idx.flatMap(i => rd.E[i]))].sort((a, b) => a - b), fl = []; for (const id of img) for (const x of rd.pieces[id]) fl.push(x); return w.get('_regRingStats')(rd.g, fl); };
const HAND = [   // [what, net, pieces (pairs of points), openEnds, touchesEdge, the reason]
    ['4q1: the four spokes from the centre to the inner nodes (0,0)-(1,0): the four ends (+-1,0), (0,+-1) are open, nothing touches the edge', net('square', 4, 1), [[[0, 0], [1, 0]]], 4, 0],
    ['4q1: the diamond (1,0)-(0,1): every corner of it has two pieces, closed; it is inside, no contact with the edge', net('square', 4, 1), [[[1, 0], [0, 1]]], 0, 0],
    ['4q1: the corner pieces (-2,-2)-(-2,-1) and their images: the corner of the cell is a node of four cells with a piece each way (not open), the other ends (+-2,+-1), (+-1,+-2) are open, in classes of two (left = right, top = bottom): 4; eight pieces, all with an end on the edge', net('square', 4, 1), [[[-2, -2], [-2, -1]]], 4, 8],
    ['2q1: the spokes from the centre to the middle of the sides: the end on the edge (1,0) is the same place as (-1,0) of the next cell where the next spoke ends: two pieces meet there, closed; four pieces, each with an end on the edge', net('square', 2, 1), [[[0, 0], [1, 0]]], 0, 4],
    ['2q1: the edge of the mesh (-1,-1)-(0,-1) and its images: eight pieces lie ON the edge and count; every node has two pieces or (corner) four, closed', net('square', 2, 1), [[[-1, -1], [0, -1]]], 0, 8],
    ['2*1: the six spokes from the centre to the ring of nodes at distance 1: six open ends inside, no contact with the edge', net('hex', 2, 1), [[[0, 0], [1, 0]]], 6, 0],
    ['2d1: the inner triangle (the middles of the three sides): each middle is a node of two triangles, two pieces in each: four, closed; three pieces, all with an end on the edge', net('triangle', 2, 1), 'mid', 0, 3],
];
{
    for (const [what, grid, pcs, oe, te] of HAND) {
        let idx;
        if (pcs === 'mid') idx = innerTriangle(W0, grid);
        else idx = pcs.map(([p, q]) => tokAt(W0, grid, p, q));
        const s = statsOf(W0, grid, idx), r = g0('regRingPlain')(grid, 'main', null, idx.map(i => ({ token: g0('getLineKeyTable')(grid).entries[i].token })));
        check('(7) by hand: ' + what + ' -> openEnds ' + oe + ', touchesEdge ' + te, s.openEnds === oe && s.touchesEdge === te && r.centre.openEnds === oe && r.centre.touchesEdge === te, JSON.stringify(s) + ' / ' + r.centre.openEnds + ',' + r.centre.touchesEdge);
    }
}
function innerTriangle(w, grid) {   // 2d1: the nodes of the middles of the sides are the three nodes that are neither corners nor... the table has 4 orbits: the corner-middle pieces and the inner triangle; take the orbit whose pairs join two middles
    const tb = w.get('getLineKeyTable')(grid), P = tb._pts, R = Math.max(...[...P.values()].map(p => Math.hypot(p.x, p.y))), mid = id => Math.abs(Math.hypot(P.get(id).x, P.get(id).y) - R / 2) < 1e-6;
    const e = tb.entries.find(x => x.pairs.every(([a, b]) => mid(a) && mid(b)));
    return [e.index];
}
{   // consistency: a node of the edge whose line goes on in the next cell is not open, a node whose line stops is; the nodes of one class (twins) have one degree
    const grid = net('square', 4, 1), rd = g0('regRingEnsure')(grid), g = rd.g;
    const classes = g.classes.length, bnd = [...g.bnd].filter(Boolean).length;
    check('(7) 4q1: 16 nodes on the edge are 7 places of the periodic pattern: 3 pairs left = right, 3 pairs top = bottom, the 4 corners as one', bnd === 16 && classes === 7, bnd + ' nodes, ' + classes + ' classes');
    let bad = [], n = 0;
    for (const sh of nets.filter(x => x.ordnung <= 4)) {
        const r = g0('regRingEnsure')(sh), g2 = r.g;
        // every node of a class has the same degree in the periodic pattern: the copies of every twin give the same set of places
        const m = g0('regMainForms')(sh), P = g0('getLineKeyTable')(sh)._pts, ids = [...P.keys()];
        for (let i = 0; i < m.length; i += Math.max(1, Math.floor(m.length / 12))) {
            const adj = new Array(g2.N);
            for (const id of r.E[i]) { const f = r.pieces[id]; for (let k = 0; k < f.length; k += 2) { (adj[f[k]] || (adj[f[k]] = [])).push(f[k + 1]); (adj[f[k + 1]] || (adj[f[k + 1]] = [])).push(f[k]); } }
            const deg = new Map();
            for (let k = 0; k < g2.N; k++) if (g2.bnd[k]) {
                const cl = g2.cls[k], seen = new Set();
                // all copies of THIS node (not only of the representative of the class)
                const cp = [];
                for (let mi = 0; mi < g2.maps; mi++) for (let j = 0; j < g2.N; j++) if (g2.bnd[j] && g2.pid[mi * g2.N + j] === g2.pid[k]) cp.push([mi, j]);
                for (const [mi, j] of cp) if (adj[j]) for (const o of adj[j]) seen.add(g2.pid[mi * g2.N + o]);
                n++;
                if (deg.has(cl) && deg.get(cl) !== seen.size) bad.push(nm(sh) + ' entry ' + i + ' class ' + cl); else deg.set(cl, seen.size);
            }
        }
    }
    check('(7) every node of a class (the same place modulo the vectors of the tiling) has the same degree in the periodic pattern: ' + n + ' nodes of nets up to order 4', bad.length === 0 && n > 1000, bad.slice(0, 3).join());
}

// the independent brute force: the cells by reflection across the sides (not by the vectors of the tiling), the segments of the plane by place, the weight of a node 1 / (cells that are shifted copies of the cell and contain it)
function brute(w, grid, sets) {
    const tb = w.get('getLineKeyTable')(grid), P = tb._pts, sp = w.get('mainGroupSpec')(grid.shape), a = w.get('mainGroupApothem')(grid.shape, grid.ordnung), m0 = sp.alpha0 + sp.w, K = sp.K, R = a / Math.cos(Math.PI / K);
    const poly = []; for (let i = 0; i < K; i++) poly.push({ x: R * Math.cos(m0 + 2 * Math.PI * (i + 0.5) / K), y: R * Math.sin(m0 + 2 * Math.PI * (i + 0.5) / K) });
    const key = (x, y) => Math.round(x * 1e6) + ',' + Math.round(y * 1e6);
    const ap = (M, p) => ({ x: M[0] * p.x + M[1] * p.y + M[2], y: M[3] * p.x + M[4] * p.y + M[5] });
    const mul = (A, B) => [A[0] * B[0] + A[1] * B[3], A[0] * B[1] + A[1] * B[4], A[0] * B[2] + A[1] * B[5] + A[2], A[3] * B[0] + A[4] * B[3], A[3] * B[1] + A[4] * B[4], A[3] * B[2] + A[4] * B[5] + A[5]];
    const refl = (H, Kp) => { const dx = Kp.x - H.x, dy = Kp.y - H.y, l2 = dx * dx + dy * dy, c = (dx * dx - dy * dy) / l2, s = 2 * dx * dy / l2; return [c, s, H.x - c * H.x - s * H.y, s, -c, H.y - s * H.x + c * H.y]; };
    const cen = M => { let x = 0, y = 0; for (const h of poly) { const q = ap(M, h); x += q.x / K; y += q.y / K; } return { x, y }; };
    const I = [1, 0, 0, 0, 1, 0], c0 = cen(I), cells = new Map([[key(c0.x, c0.y), I]]);
    let front = [I];
    for (let d = 0; d < 3; d++) { const nf = []; for (const M of front) for (let i = 0; i < K; i++) { const H = ap(M, poly[i]), Kp = ap(M, poly[(i + 1) % K]), N = mul(refl(H, Kp), M), c = cen(N), k = key(c.x, c.y); if (!cells.has(k)) { cells.set(k, N); nf.push(N); } } front = nf; }
    const polyKey = M => poly.map(h => { const q = ap(M, h); return key(q.x, q.y); }).sort().join('|');
    const shifted = M => { const c = cen(M), s = { x: c.x - c0.x, y: c.y - c0.y }; return polyKey(M) === poly.map(h => key(h.x + s.x, h.y + s.y)).sort().join('|'); };
    const tcells = [...cells.values()].filter(shifted);
    const inside = (M, p) => { const V = poly.map(h => ap(M, h)); let pos = 0, neg = 0; for (let i = 0; i < V.length; i++) { const H = V[i], Kp = V[(i + 1) % V.length], cr = ((Kp.x - H.x) * (p.y - H.y) - (Kp.y - H.y) * (p.x - H.x)) / Math.hypot(Kp.x - H.x, Kp.y - H.y); if (cr < -1e-7) neg++; if (cr > 1e-7) pos++; } return !(pos && neg); };
    const onB = p => { for (let i = 0; i < K; i++) if (Math.abs(p.x * Math.cos(m0 + 2 * Math.PI * i / K) + p.y * Math.sin(m0 + 2 * Math.PI * i / K) - a) < 1e-7) return true; return false; };
    const cut = (x, y) => { const A = P.get(x), B = P.get(y), dx = B.x - A.x, dy = B.y - A.y, l2 = dx * dx + dy * dy, len = Math.sqrt(l2), mid = []; for (const [id, p] of P) { const t = ((p.x - A.x) * dx + (p.y - A.y) * dy) / l2; if (t <= 1e-9 || t >= 1 - 1e-9) continue; if (Math.abs((p.x - A.x) * dy - (p.y - A.y) * dx) / len < 1e-6) mid.push({ t, id }); } mid.sort((u, v) => u.t - v.t); const ch = [x].concat(mid.map(z => z.id), [y]), o = []; for (let i = 0; i + 1 < ch.length; i++) o.push([ch[i], ch[i + 1]]); return o; };
    return sets.map(set => {
        const pairs = [], seenP = new Set();
        for (const e of set) for (const pr of tb.entries[e].pairs) for (const q of cut(pr[0], pr[1])) { const k = Math.min(q[0], q[1]) + ',' + Math.max(q[0], q[1]); if (!seenP.has(k)) { seenP.add(k); pairs.push(q); } }
        const segs = new Set(), deg = new Map();
        for (const M of cells.values()) for (const [x, y] of pairs) { const A = ap(M, P.get(x)), B = ap(M, P.get(y)), ka = key(A.x, A.y), kb = key(B.x, B.y), sk = ka < kb ? ka + '>' + kb : kb + '>' + ka; if (segs.has(sk)) continue; segs.add(sk); (deg.get(ka) || deg.set(ka, new Set()).get(ka)).add(kb); (deg.get(kb) || deg.set(kb, new Set()).get(kb)).add(ka); }
        let wt = 0, touch = 0;
        for (const p of P.values()) { const d = deg.get(key(p.x, p.y)); if (d && d.size === 1) wt += 1 / tcells.filter(M => inside(M, p)).length; }
        for (const [x, y] of pairs) if (onB(P.get(x)) || onB(P.get(y))) touch++;
        return { openEnds: Math.round(wt * 1e6) / 1e6, touchesEdge: touch };
    });
}
{
    const t0 = T();
    let n = 0, bad = [], hist = {};
    for (const grid of nets.filter(g => g.ordnung <= 5 || (g.ordnung === 6 && g.lage === 2 && g.shape === 'triangle'))) {
        const rd = g0('regRingEnsure')(grid), N = rd.E.length, sets = [];
        const step = Math.max(1, Math.floor(N / 14));
        for (let i = 0; i < N; i += step) sets.push([i]);
        for (const m of centres(N).filter(c => c.length > 1)) sets.push(m);
        const bf = brute(W0, grid, sets);
        sets.forEach((s, k) => { const st = statsOf(W0, grid, s); n++; hist[st.openEnds] = (hist[st.openEnds] || 0) + 1; if (st.openEnds !== bf[k].openEnds || st.touchesEdge !== bf[k].touchesEdge) bad.push(nm(grid) + ' ' + s.join('+') + ' ' + JSON.stringify(st) + ' vs ' + JSON.stringify(bf[k])); });
    }
    check('(7) openEnds and touchesEdge = the independent brute force (cells by reflection, places of the plane, weights) for ' + n + ' patterns in the nets up to order 5 and 6d2', bad.length === 0 && n > 400, bad.slice(0, 3).join(' | '));
    check('(7) the sample has closed and open patterns (' + Object.keys(hist).sort((a, b) => a - b).join(',') + ' open ends seen)', hist[0] > 20 && Object.keys(hist).length > 4);
    console.log('   ' + ((T() - t0) / 1000).toFixed(1) + ' s');
}
{   // mirror and rotation: every element of the main group maps the pieces of a pattern onto the pieces of the same pattern (a pattern of whole orbits), and the values do not change
    let bad = [], n = 0;
    for (const grid of [net('square', 4, 1), net('hex', 3, 2), net('triangle', 4, 1), net('square', 3, 2), net('triangle', 3, 2)]) {
        const rd = g0('regRingEnsure')(grid), tb = g0('getLineKeyTable')(grid), P = tb._pts, ids = [...P.keys()], els = g0('mainGroupElements')(grid.shape), at = new Map(ids.map((id, k) => [Math.round(P.get(id).x * 1e6) + ',' + Math.round(P.get(id).y * 1e6), k]));
        const perms = els.map(el => ids.map(id => { const [x, y] = el.f(P.get(id).x, P.get(id).y), k = at.get(Math.round(x * 1e6) + ',' + Math.round(y * 1e6)); return k === undefined ? -1 : k; }));
        for (const set of [[0], [3, 7], [Math.floor(rd.E.length / 2)], [1, rd.E.length - 1]]) {
            const img = [...new Set(set.flatMap(i => rd.E[i]))].sort((a, b) => a - b), fl = []; for (const id of img) for (const x of rd.pieces[id]) fl.push(x);
            const base = g0('_regRingStats')(rd.g, fl), set0 = new Set(); for (let k = 0; k < fl.length; k += 2) set0.add(Math.min(fl[k], fl[k + 1]) + ',' + Math.max(fl[k], fl[k + 1]));
            perms.forEach((pm, j) => {
                const t = fl.map(x => pm[x]);
                n++;
                if (t.some(x => x < 0)) { bad.push(nm(grid) + ' element ' + j + ' leaves the nodes'); return; }
                const s1 = new Set(); for (let k = 0; k < t.length; k += 2) s1.add(Math.min(t[k], t[k + 1]) + ',' + Math.max(t[k], t[k + 1]));
                const st = g0('_regRingStats')(rd.g, t);
                if (s1.size !== set0.size || ![...s1].every(x => set0.has(x))) bad.push(nm(grid) + ' ' + set.join('+') + ' element ' + j + ' is not a symmetry of the pattern');
                if (st.openEnds !== base.openEnds || st.touchesEdge !== base.touchesEdge) bad.push(nm(grid) + ' ' + set.join('+') + ' element ' + j + ' changes the values');
            });
        }
    }
    check('(7) mirror and rotation: all 2K elements of the main group map a pattern onto itself and leave openEnds and touchesEdge unchanged (' + n + ' images in 5 nets)', bad.length === 0 && n > 100, bad.slice(0, 3).join(' | '));
}
{   // the cell: every node inside, the nodes of the edge counted, the corners of a position 2 that are no nodes (6d2) and the area
    let bad = [];
    for (const grid of nets) {
        const rd = g0('regRingEnsure')(grid), tb = g0('getLineKeyTable')(grid), sp = g0('mainGroupSpec')(grid.shape), a = g0('mainGroupApothem')(grid.shape, grid.ordnung), m0 = sp.alpha0 + sp.w;
        let nb = 0, out = 0;
        for (const p of tb._pts.values()) { let on = false; for (let i = 0; i < sp.K; i++) { const d = p.x * Math.cos(m0 + 2 * Math.PI * i / sp.K) + p.y * Math.sin(m0 + 2 * Math.PI * i / sp.K) - a; if (d > 1e-7) out++; if (Math.abs(d) < 1e-7) on = true; } if (on) nb++; }
        if (out || nb !== [...rd.g.bnd].filter(Boolean).length || !(rd.g.area > 0) || rd.g.classes.length === 0) bad.push(nm(grid) + ' out ' + out + ' bnd ' + nb);
    }
    check('(7) the cell of all 36 nets: no node outside the cell, the nodes of the edge are those of the data, the area is positive', bad.length === 0, bad.slice(0, 3).join());
}

// ---- 8. sabotage ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
console.log('== 8: sabotage ==');
const mutate = (from, to) => { if (REG_SRC.split(from).length !== 2) throw new Error('sabotage anchor missing or not unique: ' + from); return REG_SRC.replace(from, () => to); };
// the quick checks the sabotages aim at (each returns true when the data are right)
const QUICK = {
    lazy: w => lazyOk(w),
    lazyWorker: w => { const W = workerWorld(w === null ? undefined : w); const v = W.send('view', vreq(SQ), 'view'); W.runUntil(v); return W.L.get('_REG_CACHE').get(keyOfSpec(W, SQ)).ring === undefined; },
    sides: w => { const grid = net('square', 4, 1), r = w.get('regRingPlain')(grid, 'main', null, sel(w, grid, findCentre(W0, grid, 6, 6, 4))); return r.ring.length === 8 && r.ring.filter(x => x.dir === 'lighter').length === 4 && r.ring.filter(x => x.dir === 'denser').length === 4; },
    fill: w => { const grid = net('square', 4, 1), C2 = findCentre(W0, grid, 2, 2, 4), r = w.get('regRingPlain')(grid, 'main', null, sel(w, grid, C2)), one = w.get('regRingPlain')(grid, 'main', w.get('regMainForms')(grid)[9].file); return r.ring.filter(x => x.dir === 'lighter').length === 2 && r.ring.filter(x => x.dir === 'denser').length === 6 && one.ring.length === 8 && one.ring.every(x => x.dir === 'denser'); },
    mark: w => { const grid = net('square', 4, 1), r = w.get('regRingPlain')(grid, 'main', null, sel(w, grid, [3, 40])), c0 = elemTokens(W0, grid, r.centre.orbits); return r.ring.every(it => { const ns = elemTokens(W0, grid, it.orbits), add = it.dir === 'denser', diff = new Set([...(add ? ns : c0)].filter(x => !(add ? c0 : ns).has(x))); return it.mark.kind === (add ? 'add' : 'remove') && it.mark.tokens.length === diff.size && it.mark.tokens.every(x => diff.has(x)); }); },
    tie: w => { const grid = net('square', 4, 1), t = truthNet(W0, grid); for (const i of [5, 13, 22, 42]) { const r = w.get('regRingPlain')(grid, 'main', t.main[i].file), tr = ringTruth(w, grid, [i]); if (r.ring.map(x => x.name).join() !== tr.ring.map(x => x.name).join()) return false; } return true; },
    merge: w => { const grid = net('square', 4, 1), t = truthNet(W0, grid), r = w.get('regRingPlain')(grid, 'main', t.main[13].file); return r.total === candidates(t, t.main.length, [13]).size; },
    rep: w => { const grid = net('square', 4, 1), t = truthNet(W0, grid), rk = regRank(W0, grid); for (const i of [5, 13, 22]) { const l = listAll(w, grid, [i]); for (const it of l) { if (it.n < 2) continue; const hs = t.hash(tokIdx(W0, grid, it.orbits)), sp = []; for (let o = 0; o < t.main.length; o++) if (o !== i && t.hash([i, o].sort((a, b) => a - b)) === hs) sp.push(rk.get(W0.get('formatLineKey')(t.main[o].key))); const got = it.orbits.map(x => rk.get(x)).filter(r => r !== rk.get(W0.get('formatLineKey')(t.main[i].key)))[0]; if (Math.min(...sp) !== got) return false; } } return true; },
    page: w => { const grid = net('square', 4, 1), TT = [20], a = w.get('regRingListPlain')(grid, 'main', null, sel(w, grid, TT), 0), all = []; for (let p = 0; p < a.pageCount; p++) for (const it of w.get('regRingListPlain')(grid, 'main', null, sel(w, grid, TT), p).items) all.push(it.name); return a.pageCount >= 2 && all.length === a.total && new Set(all).size === all.length; },
    classes: w => { let n = 0; const h = crypto.createHash('sha256'); for (const grid of nets) { const res = w.get('_regBuild')(grid), c = w.get('_regDupCtx')(grid, w.get('getLineKeyTable')(grid)); for (const [list, rot] of [[res.main, false], [res.rot, true]]) for (const e of list) { h.update(e.file + ' ' + w.get('_regDupKey')(c, e, rot) + '\n'); n++; } } return h.digest('hex') === '03b934f2d8c617028a78f90b361ec604122ba70c6d2cbff36e344d89100ee956'; },
    classNumbers: w => { const c = [0, 0, 0]; for (const grid of nets.filter(g => g.ordnung <= 4)) { const d = w.get('regDupEnsure')(grid), cls = new Set(d.main.values()); c[0] += cls.size; for (const k of cls) { c[1] += k.n; c[2] += k.n - 1; } } const ref = [0, 0, 0]; for (const grid of nets.filter(g => g.ordnung <= 4)) { const d = g0('regDupEnsure')(grid), cls = new Set(d.main.values()); ref[0] += cls.size; for (const k of cls) { ref[1] += k.n; ref[2] += k.n - 1; } } return c.join() === ref.join(); },
    twins: w => { const grid = net('square', 2, 1), rd = w.get('regRingEnsure')(grid), idx = tokAt(w, grid, [0, 0], [1, 0]), img = rd.E[idx], fl = []; for (const id of img) for (const x of rd.pieces[id]) fl.push(x); return w.get('_regRingStats')(rd.g, fl).openEnds === 0; },
    edgePieces: w => { const grid = net('square', 2, 1), rd = w.get('regRingEnsure')(grid), idx = tokAt(w, grid, [-1, -1], [0, -1]), fl = []; for (const id of rd.E[idx]) for (const x of rd.pieces[id]) fl.push(x); return w.get('_regRingStats')(rd.g, fl).touchesEdge === 8; },
    half: w => { const grid = net('square', 2, 1), r = w.get('regRingPlain')(grid, 'main', null, [{ token: w.get('getLineKeyTable')(grid).entries[tokAt(w, grid, [-1, -1], [0, -1])].token }]); return Math.abs(r.centre.value - 8 * 0.5 / 4) < 1e-12; },
    shrink: w => { const grid = net('triangle', 2, 1), r = w.get('regRingPlain')(grid, 'main', w.get('regMainForms')(grid)[0].file); return r.ring.length === r.total && r.total === 2; },
};
const SAB = [
    ['the decomposition runs in the build of the first page', mutate("    return { main, rot, families, dup: null };", "    const ring = yield* (function* () { return _regRingSteps(grid, table, { main, families }).next().value; })();\n    const out = { main, rot, families, dup: null }; { const it = _regRingSteps(grid, table, out); let r = it.next(); while (!r.done) r = it.next(); out.ring = r.value; }\n    return out;"), 'lazy'],
    ['the ring job runs in the idle time after every page (without a ring asked for)', mutate("            queue.shift();\n            if (m.op === 'dup' &&", "            if (m.op === 'view') { const sp = specOf(m), g = regNetSpec(sp.shape, sp.ordnung, sp.lage); _REG_CACHE.get(k).ring = regRingEnsure(g); }\n            queue.shift();\n            if (m.op === 'dup' &&"), 'lazyWorker'],
    ['the ring takes 8 lighter instead of 4 + 4', mutate("return { takeL: Math.min(L.length, S + Math.max(0, S - D.length)), takeD: Math.min(D.length, S + Math.max(0, S - L.length)) };", "return { takeL: Math.min(L.length, 2 * S), takeD: Math.min(D.length, 2 * S - Math.min(L.length, 2 * S)) };"), 'sides'],
    ['the other side does not fill up (4 + 4 at most)', mutate("return { takeL: Math.min(L.length, S + Math.max(0, S - D.length)), takeD: Math.min(D.length, S + Math.max(0, S - L.length)) };", "return { takeL: Math.min(L.length, S), takeD: Math.min(D.length, S) };"), 'fill'],
    ['the mark is swapped (what was added shown as taken away)', mutate("o.mark = { kind: h.dir > 0 ? 'add' : 'remove'", "o.mark = { kind: h.dir > 0 ? 'remove' : 'add'"), 'mark'],
    ['the mark shows the whole picture, not the difference', mutate("tokens: h.diff.map(id => table.entries[id].token), conns: h.diff.map(id => pairForLineKey(table, table.entries[id].key))", "tokens: h.image.map(id => table.entries[id].token), conns: h.image.map(id => pairForLineKey(table, table.entries[id].key))"), 'mark'],
    ['the tie rule is removed (a tie is left to the order the Map gives, here reversed)', mutate(" || rd.rank[a.rep] - rd.rank[b.rep]);   // REG_RING_TIE", ");   // REG_RING_TIE").replace("const out = [...by.values()];", "const out = [...by.values()].reverse();"), 'tie'],
    ['the tie rule runs the other way (the last orbit in the register first)', mutate(" || rd.rank[a.rep] - rd.rank[b.rep]);   // REG_RING_TIE", " || rd.rank[b.rep] - rd.rank[a.rep]);   // REG_RING_TIE"), 'tie'],
    ['the merged neighbour names the last spelling, not the first', mutate("if (rank[o] < rank[h.rep]) h.rep = o;   // REG_RING_REP", "if (rank[o] > rank[h.rep]) h.rep = o;   // REG_RING_REP"), 'rep'],
    ['the spellings of a picture are not merged (every orbit is a neighbour)', mutate("put('+' + D.join(','), 1, D, o);   // REG_RING_MERGE", "put('+' + o + ':' + D.join(','), 1, D, o);   // REG_RING_MERGE"), 'merge'],
    ['the classes of task 320 changed (a piece dropped from the key)', mutate("function _regDupKey(c, e, rotation) { return [..._regDupPieces(c, e, rotation)].sort().join('+'); }", "function _regDupKey(c, e, rotation) { return [..._regDupPieces(c, e, rotation)].sort().slice(0, -1).join('+'); }"), 'classes'],
    ['the classes of task 320 changed (the hand left out of the pieces)', mutate("toks.add(t + '|' + h);", "toks.add(t + '|' + (rotation ? 0 : h));"), 'classes'],
    ['ringList skips a page', mutate("all.slice(p * REG_RING_PAGE, (p + 1) * REG_RING_PAGE)", "all.slice((p >= 1 ? p + 1 : p) * REG_RING_PAGE, (p >= 1 ? p + 2 : p + 1) * REG_RING_PAGE)"), 'page'],
    ['ringList repeats a neighbour at the end of a page', mutate("all.slice(p * REG_RING_PAGE, (p + 1) * REG_RING_PAGE)", "all.slice(p * REG_RING_PAGE, (p + 1) * REG_RING_PAGE + 1)"), 'page'],
    ['the next cell is not equated (only the cell itself is read at the edge)', mutate("for (const [mi, k] of cl.copies) { const a = adj[k];", "for (const [mi, k] of cl.copies.slice(0, 1)) { const a = adj[k];"), 'twins'],
    ['the pieces on the edge are not counted (touchesEdge)', mutate("if (g.bnd[a] || g.bnd[b]) touch++;   // REG_RING_TOUCH", "if ((g.bnd[a] || g.bnd[b]) && !(g.mask[a] & g.mask[b])) touch++;   // REG_RING_TOUCH"), 'edgePieces'],
    ['a piece on the edge counts whole in the Messwert (not half)', mutate("* ((g.mask[ka] & g.mask[kb]) ? 0.5 : 1);   // REG_RING_HALF", "* 1;   // REG_RING_HALF"), 'half'],
];
for (const [name, src, kind] of SAB) {
    quiet = true;
    let red = false, why = '';
    try {
        const w = world(src);
        if (kind === 'lazyWorker') red = !QUICK.lazyWorker(src);
        else if (kind === 'classNumbers') red = !QUICK.classNumbers(w);
        else red = !QUICK[kind](w);
        why = 'the check "' + kind + '" is still green';
    } catch (e) { red = true; why = 'threw ' + String(e && e.message).slice(0, 80); }
    quiet = false;
    check('(8) sabotage "' + name + '" turns the ' + kind + ' check red', red, why);
}
{   // the checks themselves are green on the real code (else the sabotages prove nothing)
    quiet = true;
    const g = Object.keys(QUICK).filter(k => k !== 'classNumbers').map(k => [k, k === 'lazyWorker' ? QUICK.lazyWorker(undefined) : QUICK[k](W0)]);
    quiet = false;
    check('(8) the quick checks the sabotages aim at are green on the real code: ' + g.map(x => x[0] + '=' + x[1]).join(' '), g.every(x => x[1]) && QUICK.classNumbers(W0));
}

console.log(`\n${pass}/${pass + fail} checks passed`);
if (fail) { console.log('FAIL'); process.exit(1); }
console.log('PASS');
