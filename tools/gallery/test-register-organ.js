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
const ORGAN_SRC = read('gallery-organ.js');
function loadOrgan(src) { const m = { exports: {} }; new Function('module', 'require', src)(m, require); return m.exports; }

// the state machine against the real data: a walk through a net, the way the surface does it (st = the answer of regRingPlain)
function stateChecks(w, O, label) {
    const ring = w.get('regRingPlain'), fam = w.get('regFamilies'), nets = w.get('regNetSpec');
    const apply = (st, spec, sel, pre) => {
        const r = ring(spec, 'main', null, sel);
        if (pre) O.organRemember(st, pre);
        O.organRemember(st, r.centre);
        Object.assign(st, { centre: r.centre, ring: r.ring, total: r.total, lighter: r.lighter, denser: r.denser, pos: r.pos, status: 'ready', further: { lighter: null, denser: null } });
        return r;
    };
    // empty and small data
    let st = O.organState();
    check(label + ' empty: no neighbour while loading, nothing to roll', O.organNeighbour(st, 1) === null && O.organDice(st) === null && O.organPool(st).length === 0);
    // history
    st = O.organState();
    for (let i = 0; i < 35; i++) O.organRemember(st, { name: 'p' + i, orbits: ['t' + i], value: i });
    check(label + ' history: 30 at most, the newest first', st.history.length === 30 && st.history[0].name === 'p34' && st.history[29].name === 'p5', st.history.length + ' ' + st.history[0].name);
    O.organRemember(st, { name: 'p20', orbits: ['t20'], value: 20 });
    check(label + ' history: a revisit moves to the top, no repeat', st.history.length === 30 && st.history[0].name === 'p20' && st.history.filter(x => x.name === 'p20').length === 1);
    check(label + ' history: a pattern without a name is told by its orbits', (() => { const h = O.organState(); O.organRemember(h, { orbits: ['a', 'b'] }); O.organRemember(h, { orbits: ['a', 'b'] }); return h.history.length === 1 && h.history[0].key === 'a+b'; })());
    // a walk in 4q1 and 3d1
    for (const [spec, nmx] of [[{ shape: 'square', ordnung: 4, lage: 1 }, '4q1'], [{ shape: 'triangle', ordnung: 3, lage: 1 }, '3d1'], [{ shape: 'square', ordnung: 2, lage: 1 }, '2q1']]) {
        const g = nets(spec.shape, spec.ordnung, spec.lage), main = [].concat(...fam(g).map(f => f.main));
        st = O.organState(); st.spec = spec;
        apply(st, spec, [{ file: main[0].file }]);
        check(label + ' ' + nmx + ': at a register entry ← is blocked (lighter = 0) with the text', st.lighter === 0 && O.organNeighbour(st, -1).blocked === 'Already the lightest form in this net.');
        let steps = 0, last = st.centre.value, up = true;
        for (; steps < 500; steps++) {
            const r = O.organNeighbour(st, 1);
            if (r.blocked) break;
            if (!(r.item.dir === 'denser' && r.item.rank === 1 && r.item.value >= last - 1e-12)) up = false;
            last = r.item.value; apply(st, spec, r.item.sel, r.item);
        }
        check(label + ' ' + nmx + ': → walks denser (value never falls) to the end of the net, where it is blocked with "densest"', up && st.denser === 0 && O.organNeighbour(st, 1).blocked === 'Already the densest form in this net.' && steps > 0 && steps < 500, nmx + ' steps ' + steps);
        // and back: ← leads lighter again
        const r = O.organNeighbour(st, -1);
        check(label + ' ' + nmx + ': at the densest end ← gives a lighter neighbour', !!r && !!r.item && r.item.dir === 'lighter' && r.item.value <= st.centre.value + 1e-12);
        check(label + ' ' + nmx + ': the history holds the walk, once each, the newest first', st.history[0].key === O.organKey(st.centre) && new Set(st.history.map(x => x.key)).size === st.history.length && st.history.length === Math.min(30, st.history.length));
        // dice
        const pool = O.organPool(st), ck = O.organKey(st.centre), ringKeys = new Set(st.ring.map(O.organKey));
        check(label + ' ' + nmx + ': the dice pool = the ring without the centre, no repeat, never the centre', pool.length > 0 && pool.every(x => ringKeys.has(O.organKey(x)) && O.organKey(x) !== ck) && new Set(pool.map(O.organKey)).size === pool.length);
        const seen = new Set();
        for (let i = 0; i < 200; i++) { const d = O.organDice(st, Math.random); seen.add(O.organKey(d)); if (O.organKey(d) === ck || !ringKeys.has(O.organKey(d))) { seen.add('BAD'); break; } }
        check(label + ' ' + nmx + ': 200 throws stay in the ring and never hit the centre', !seen.has('BAD'));
        check(label + ' ' + nmx + ': a fixed random number gives the first and the last of the pool', O.organDice(st, () => 0) === pool[0] && O.organDice(st, () => 0.999999) === pool[pool.length - 1]);
        st.further.lighter = [{ name: 'far-l', orbits: ['x'], value: 0 }]; st.further.denser = [{ name: 'far-d', orbits: ['y'], value: 9 }, { name: st.centre.name, orbits: ['z'] }];
        const p2 = O.organPool(st).map(x => x.name);
        check(label + ' ' + nmx + ': the loaded lists join the pool (not the centre again)', p2.includes('far-l') && p2.includes('far-d') && p2.filter(n => n === st.centre.name).length === 0);
        // slots
        const sl = O.organSlots(st.ring);
        check(label + ' ' + nmx + ': slots: the lighter ones left, the denser ones right, the ring order kept', sl.left.every(x => x.dir === 'lighter') && sl.right.every(x => x.dir === 'denser') && sl.left.length + sl.right.length === st.ring.length);
    }
    // the position text and the strip
    check(label + ' span: a span where pictures share the value, one rank where not, "denser than all", "lighter than all"',
        O.organSpan({ pictures: 34, below: 8, equal: 4 }) === '9–12 of 34' && O.organSpan({ pictures: 34, below: 4, equal: 1 }) === '5 of 34' && O.organSpan({ pictures: 34, below: 34, equal: 0 }) === 'denser than all 34'
        && O.organSpan({ pictures: 34, below: 0, equal: 0 }) === 'lighter than all 34' && O.organSpan({ pictures: 34, below: 7, equal: 0 }) === 'denser than 7 of 34' && O.organSpan(null) === '');
    check(label + ' text: "· lighter ← → denser" behind the span, not for a net of one picture', O.organPosText({ pictures: 34, below: 8, equal: 4 }) === '9–12 of 34 · lighter ← → denser' && O.organPosText({ pictures: 1, below: 0, equal: 1 }) === '1 of 1');
    {
        const spec = { shape: 'square', ordnung: 4, lage: 1 }, g = nets('square', 4, 1), main = [].concat(...fam(g).map(f => f.main));
        for (const T of [[0], [5], [main.length - 1], [0, 3]]) {
            const r = ring(spec, 'main', null, T.map(i => ({ file: main[i].file }))), m = O.organStrip(r.centre, r.ring, r.pos);
            const ok = m && m.dot >= 0 && m.dot <= 1 && m.ticks.every(t => t.x >= 0 && t.x <= 1) && m.ticks.reduce((a, t) => a + t.n, 0) === r.ring.length && m.ticks.length === new Set(r.ring.map(x => x.dir + Math.round(x.value * 1e9))).size;
            check(label + ' strip of ' + T + ': the dot and every tick on the axis, one tick per (side, value), all ' + r.ring.length + ' neighbours counted', ok, JSON.stringify(m && m.ticks.length));
            const lo = O.organSpan(r.pos); check(label + ' span of ' + T + ' reads the data', /^(\d+(–\d+)? of \d+|denser than (all )?\d+( of \d+)?|lighter than all \d+)$/.test(lo), lo);
        }
        check(label + ' strip: nothing for a net of one picture or all the same', O.organStrip({ value: 1 }, [{ dir: 'denser', value: 2 }], { pictures: 1, min: 1, max: 2 }) === null && O.organStrip({ value: 1 }, [], { pictures: 5, min: 1, max: 1 }) === null && O.organStrip(null, [], null) === null);
    }
    // an empty pool: a net of one picture
    st = O.organState(); st.status = 'ready'; st.centre = { name: 'only', orbits: ['a'] }; st.ring = []; st.lighter = 0; st.denser = 0;
    check(label + ' a net with one picture: both ways blocked, the dice has nothing', O.organNeighbour(st, -1).blocked === 'Already the lightest form in this net.' && O.organNeighbour(st, 1).blocked === 'Already the densest form in this net.' && O.organDice(st) === null);
    // value text
    check(label + ' value text: a point, two decimals (three below 0.1)', O.organValueText(0.8199) === '0.82' && O.organValueText(1) === '1.00' && O.organValueText(0.074) === '0.074' && O.organValueText(NaN) === '');
}
const W0 = world();
dataChecks(W0, 'data');
const O0 = loadOrgan(ORGAN_SRC);
stateChecks(W0, O0, 'state');

// ---- sabotage ----
const sabO = (name, a, b) => sabotage(name, null, () => stateChecks(W0, loadOrgan(rep(ORGAN_SRC, a, b)), 'sab'));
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

sabO('history of 31', 'slice(0, ORGAN_HISTORY_MAX)', 'slice(0, ORGAN_HISTORY_MAX + 1)');
sabO('history repeats a revisit', 'st.history.filter(x => x.key !== k)', 'st.history');
sabO('the dice may hit the centre', "const out = [], seen = new Set([organKey(st.centre)]);", "const out = [], seen = new Set();");
sabO('the dice picks from the whole list ignoring the loaded lists (pool without ring)', "[].concat(st.ring || [], st.further.lighter || [], st.further.denser || [])", "[].concat(st.further.lighter || [], st.further.denser || [])");
sabO('left is not blocked at the lightest', "dir < 0 ? st.lighter === 0 : st.denser === 0", "dir < 0 ? false : st.denser === 0");
sabO('right is not blocked at the densest', "dir < 0 ? st.lighter === 0 : st.denser === 0", "dir < 0 ? st.lighter === 0 : false");
sabO('→ takes the farthest instead of the nearest', "x.dir === side && x.rank === 1", "x.dir === side && x.rank === (side === 'denser' ? st.ring.filter(y => y.dir === side).length : 1)");
sabO('the span starts at the count below, not one more', "const lo = pos.below + 1,", "const lo = pos.below,");
sabO('the span has no "denser than all"', "return 'denser than all ' + n;", "return 'denser than ' + n + ' of ' + n;");
sabO('the ticks of both sides are merged', "const k = x.dir + Math.round(x.value * 1e9);", "const k = x.dir + Math.round(x.value);");
sabO('the strip of one picture is drawn', "if (!centre || !pos || !(pos.pictures > 1)) return null;", "if (!centre || !pos) return null;");
sabO('the value with a comma', "(v < 0.1 ? v.toFixed(3) : v.toFixed(2))", "(v < 0.1 ? v.toFixed(3) : v.toFixed(2)).replace('.', ',')");
sabO('the lighter ones on the right', "(x.dir === 'lighter' ? left : right)", "(x.dir === 'denser' ? left : right)");
console.log(fail === 0 ? `PASS ${pass}` : `FAIL ${fail} of ${pass + fail}`);
process.exit(fail === 0 ? 0 : 1);
