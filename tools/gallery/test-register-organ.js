// Task 323b / 323c / 323d (Form organ; 323d: the criteria Same family, Shares a node, Parallel, Same turn on the added line): tests of the data (pos, side lists of 323b, which stay in gallery-register.js; the candidate list `ringList` with opts { mode: 'add', filter } of 323c) and of the state machine of gallery-organ.js, headless (vm, the real files).
//   node tools/gallery/test-register-organ.js
//  1. pos / side lists (323b): against a brute force over all entries
//  2. candidates (323c): the pictures 'centre + one orbit' (truth: core/signature.js), pages, the filters (closed, edge of the ADDED line, qMid dense / open against an independent calculation), the internal order, no repeat
//  3. the state machine of gallery-organ.js: criteria toggles, Remove (the last stays), cursor, dice, history, no store, no Messwert in the surface code; the studio link of the centre (1 .. 500 orbits) through the transport parser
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
function world(src) { const L = loadSignature(); L.sb.URLSearchParams = URLSearchParams; vm.runInContext(src === undefined ? REG_SRC : src, L.sb, { filename: 'gallery-register.js' }); return L; }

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

// ---- 323c: the candidates ------------------------------------------------------------------------------------------------------------------------------------------------
// the truth, independent of _regDupPieces / _regRingStats / the memo: the picture of an orbit = its full lines cut at EVERY node that lies on them (brute force), as a set of segments; qMid and the edge from those
const TR = new Map();
function truthNet(w, grid) {
    const k = nm(grid);
    if (TR.has(k)) return TR.get(k);
    const table = w.get('getLineKeyTable')(grid), P = table._pts, nodes = [...P.values()], cellF = w.get('_regRingCell')(grid.shape, grid.ordnung), fam = w.get('regFamilies')(grid), fmt = w.get('formatLineKey');
    const main = [].concat(...fam.map(f => f.main)), rank = new Map(main.map((e, i) => [fmt(e.key), i]));
    let cx = 0, cy = 0; for (const c of cellF.poly) { cx += c.x / cellF.poly.length; cy += c.y / cellF.poly.length; }
    const scaled = f => cellF.poly.map(c => ({ x: cx + (c.x - cx) * f, y: cy + (c.y - cy) * f })), lo = scaled(0.5 - 1e-7), hi = scaled(0.5 + 1e-7);
    const key = p => Math.round(p.x * 1e6) + ',' + Math.round(p.y * 1e6);
    const clip = (A, B, poly) => { let t0 = 0, t1 = 1; const dx = B.x - A.x, dy = B.y - A.y; for (let i = 0; i < poly.length; i++) { const P0 = poly[i], P1 = poly[(i + 1) % poly.length], nx = -(P1.y - P0.y), ny = P1.x - P0.x, num = nx * (A.x - P0.x) + ny * (A.y - P0.y), den = nx * dx + ny * dy; if (Math.abs(den) < 1e-15) { if (num < 0) return 0; continue; } const t = -num / den; if (den > 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t); if (t0 > t1) return 0; } return (t1 - t0) * Math.hypot(dx, dy); };
    const edges = p => { let m = 0; cellF.normals.forEach((n, i) => { if (Math.abs(p.x * n.x + p.y * n.y - cellF.apothem) < 1e-6) m |= 1 << i; }); return m; };
    const segsOf = new Map();
    const t = {
        table, rank, main,
        segs(i) {
            if (segsOf.has(i)) return segsOf.get(i);
            const te = table.entries[i], out = new Map();
            for (const [x, y] of te.pairs) {
                const A = P.get(x), B = P.get(y), dx = B.x - A.x, dy = B.y - A.y, L2 = dx * dx + dy * dy;
                const on = nodes.map(p => ({ p, t: ((p.x - A.x) * dx + (p.y - A.y) * dy) / L2 })).filter(o => o.t > -1e-9 && o.t < 1 + 1e-9 && Math.abs((o.p.x - A.x) * dy - (o.p.y - A.y) * dx) / Math.sqrt(L2) < 1e-7).sort((a, b) => a.t - b.t);
                for (let q = 0; q + 1 < on.length; q++) { const a = on[q].p, b = on[q + 1].p, ka = key(a), kb = key(b); out.set(ka < kb ? ka + '|' + kb : kb + '|' + ka, [a, b]); }
            }
            segsOf.set(i, out);
            return out;
        },
        union(ids) { const u = new Map(); for (const i of ids) for (const [k, v] of t.segs(i)) u.set(k, v); return u; },
        q(u) { let a = 0, b = 0; for (const [A, B] of u.values()) { a += (clip(A, B, lo) + clip(A, B, hi)) / 2; b += Math.hypot(A.x - B.x, A.y - B.y) * ((edges(A) & edges(B)) ? 0.5 : 1); } return b > 1e-12 ? (a / b) / 0.25 : 0; },
        touches(u, base) { for (const [k, [A, B]] of u) if (!base.has(k) && (edges(A) || edges(B))) return true; return false; },
    };
    TR.set(k, t);
    return t;
}
const LFILTERS = [{ turn: true }, { closed: true, turn: true }, { family: true, turn: true }, { turn: true, parallel: true }, { parallel: true }, { closed: true, parallel: true }, { family: true, parallel: true }, { node: true, parallel: true }, { edge: true, parallel: true, node: true }, { family: true }, { node: true }, { family: true, node: true }, { closed: true, family: true }, { edge: true, node: true }, { closed: true, edge: true, family: true, node: true }, { centreDense: true, node: true }, { centreOpen: true, family: true }];
const FILTERS = [{}, { closed: true }, { edge: true }, { centreDense: true }, { centreOpen: true }, { closed: true, edge: true }, { closed: true, centreDense: true }, { edge: true, centreOpen: true }, { closed: true, edge: true, centreDense: true }, { centreDense: true, centreOpen: true }];
function addChecks(w, label) {
    const list = w.get('regRingListPlain'), nets = w.get('regNetSpec'), fk = w.get('sigFormFromKeys'), seg = w.get('sigElementarySegments'), gc = w.get('gridCodeFor');
    const allPages = (spec, sel, filter) => { const out = []; let first = null; for (let p = 0; ; p++) { const a = list(spec, 'main', null, sel, p, null, { mode: 'add', filter }); if (!first) first = a; if (!a.ok) return { a }; out.push(...a.items); if (p >= a.pageCount - 1) break; } return { first, items: out }; };
    for (const spec of [{ shape: 'square', ordnung: 2, lage: 1 }, { shape: 'triangle', ordnung: 3, lage: 1 }, { shape: 'square', ordnung: 4, lage: 1 }, { shape: 'triangle', ordnung: 3, lage: 2 }]) {
        const g = nets(spec.shape, spec.ordnung, spec.lage), t = truthNet(w, g), N = t.main.length, n = label + ' ' + nm(spec), tok = i => w.get('formatLineKey')(t.main[i].key);
        const picHash = ids => crypto.createHash('sha1').update(gc(g) + '|' + [...new Set([...ids].flatMap(i => seg(fk(g, [t.main[i].key]))))].sort().join(';')).digest('hex');
        const centres = [...Array(N).keys()].map(i => [i]).concat(N > 4 ? [[0, 1], [0, 2, 3], [1, N - 1], [0, 1, 2, 3, 4].slice(0, Math.min(5, N))] : []);
        for (const T of centres) {
            const sel = T.map(i => tok(i)), nn = n + ' ' + sel.join('+');
            const base = allPages(spec, sel, null);
            if (!base.items) { check(nn + ' candidates ok', false, JSON.stringify(base.a)); continue; }
            const items = base.items, own = picHash(T), set = new Set(T);
            // truth: the pictures "centre + one orbit" other than the picture of the centre
            const want = new Map();
            const groups = new Map();   // 323d: the picture -> its spellings (the orbits that bring exactly this picture)
            for (let o = 0; o < N; o++) if (!set.has(o)) { const h = picHash(T.concat([o])); if (h !== own && !want.has(h)) want.set(h, T.concat([o])); if (h !== own) { if (!groups.has(h)) groups.set(h, []); groups.get(h).push(o); } }
            const got = new Map(items.map(x => [picHash(x.orbits.map(tk => t.main.findIndex(e => tok(e && t.main.indexOf(e)) === tk))), x]));
            check(nn + ' count = pictures centre + one orbit', items.length === want.size && base.first.totalAll === want.size && base.first.total === want.size, items.length + ' vs ' + want.size);
            check(nn + ' every picture once, none the picture of the centre', got.size === items.length && !got.has(own) && [...want.keys()].every(h => got.has(h)));
            check(nn + ' each candidate keeps the orbits of the centre and adds one (add = that orbit)', items.every(x => x.orbits.length === T.length + 1 && sel.every(s => x.orbits.includes(s)) && x.orbits.includes(x.add) && !sel.includes(x.add)));
            // pages: no gap, no repeat, 48 at most, the centre comes with it
            check(nn + ' pages: 48 at most, pageCount, centre named', base.first.pageSize === 48 && base.first.pageCount === Math.max(1, Math.ceil(want.size / 48)) && base.first.centre && base.first.centre.orbits.length === T.length && base.first.centre.conns.length === T.length);
            // values against the independent calculation
            const cu = t.union(T), cb = x => x.orbits.map(tk => t.main.findIndex((e, i) => tok(i) === tk));
            let qok = true, eok = true, qd = 0;
            for (const x of items) { const ids = cb(x), u = t.union(ids), q = t.q(u); qd = Math.max(qd, Math.abs(q - x.qMid)); if (Math.abs(q - x.qMid) > 1e-9) qok = false; if (t.touches(u, cu) !== (x.mark.conns.length >= 0 && x._edge === true) && false) eok = false; }
            check(nn + ' qMid = the independent calculation (lines cut at every node, overlap once, a line on the inner border half, a piece on the edge half)', qok, qd);
            // the order: closed first, the added line touches the edge, the value ascending, the register order of the orbit that was added
            const key = x => { const ids = cb(x), u = t.union(ids); return [x.openEnds === 0 ? 0 : 1, t.touches(u, cu) ? 0 : 1, Math.round(x.value * 1e9), t.rank.get(x.add)]; };
            let ordered = true; for (let i = 1; i < items.length; i++) { const a = key(items[i - 1]), b = key(items[i]); for (let k = 0; k < 4; k++) { if (a[k] < b[k]) break; if (a[k] > b[k]) { ordered = false; break; } } }
            check(nn + ' internal order: closed, edge of the added line, value ascending, register order', ordered);
            // the filters: AND, against the truth
            if (N <= 60 || T.length === 1) for (const f of FILTERS) {
                const r = allPages(spec, sel, f);
                const keep = items.filter(x => { const u = t.union(cb(x)), q = t.q(u); return (!f.closed || x.openEnds === 0) && (!f.edge || t.touches(u, cu)) && (!f.centreDense || q > 1.2) && (!f.centreOpen || q < 0.5); });
                const same = r.items && r.items.length === keep.length && r.items.every((x, i) => x.add === keep[i].add && x.name === keep[i].name);
                check(nn + ' filter ' + JSON.stringify(f) + ' = AND of the criteria, the order kept', same, r.items ? r.items.length + ' vs ' + keep.length : JSON.stringify(r.a));
                if (r.first) check(nn + ' filter ' + JSON.stringify(f) + ' totals', r.first.total === keep.length && r.first.totalAll === items.length);
            }
            // 323d: the criteria about the added line, against an independent calculation (the spellings of a picture from the picture hash, the numbers from the tokens)
            if (N <= 60 || T.length === 1) {
                const P = t.table._pts, prsC = new Map(), prsOf = i => { if (!prsC.has(i)) prsC.set(i, t.table.byToken.get(tok(i)).pairs.map(([a, b]) => [P.get(a), P.get(b)])); return prsC.get(i); };
                // parallel, independent: the cross product of the directions, the distance of the lines, the ratio of the lengths (squared 4 or 9/4, either way; 1:1 and collinear do not count)
                const parOf = (o, bs) => { for (const [a, b] of prsOf(o)) for (const bt of bs) for (const [c, d] of prsOf(bt)) { const v = [b.x - a.x, b.y - a.y], u = [d.x - c.x, d.y - c.y], l1 = Math.hypot(v[0], v[1]), l2 = Math.hypot(u[0], u[1]); if (Math.abs(v[0] * u[1] - v[1] * u[0]) > 1e-9 * l1 * l2) continue; if (Math.abs((a.x - c.x) * u[1] - (a.y - c.y) * u[0]) / l2 < 1e-7) continue; const r = Math.pow(Math.max(l1, l2) / Math.min(l1, l2), 2); if (Math.abs(r - 4) < 1e-7 || Math.abs(r - 2.25) < 1e-7) return true; } return false; };
                // the swing, independent: the half-sector +1 from mainGroupSpec (alpha0, w), the sign of the cross product of the two ends ordered by their distance from the centre
                const MS = w.get('mainGroupSpec')(spec.shape), wedgeC = new Map(), wedgeOf = i => { if (wedgeC.has(i)) return wedgeC.get(i); let plus = false, minus = false, zero = false;
                    for (const [a, b] of prsOf(i)) { const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; if (Math.hypot(mx, my) < 1e-9) continue; const u = (((Math.atan2(my, mx) - MS.alpha0) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) % (2 * MS.w); if (!(u > 1e-9 && u < MS.w - 1e-9)) continue;
                        const [n1, n2] = Math.hypot(a.x, a.y) <= Math.hypot(b.x, b.y) ? [a, b] : [b, a], cr = n1.x * n2.y - n1.y * n2.x; if (Math.abs(Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y)) < 1e-9 || Math.abs(cr) < 1e-9) zero = true; else if (cr > 0) plus = true; else minus = true; }
                    const r = plus && !minus && !zero ? 1 : minus && !plus && !zero ? -1 : 0; wedgeC.set(i, r); return r; };
                const nPlus = T.filter(i => wedgeOf(i) > 0).length, nMinus = T.filter(i => wedgeOf(i) < 0).length, tau = Math.sign(nPlus - nMinus);
                const zOf = i => { const k = w.get('parseLineKey')(tok(i)); return [k.z1, k.z2]; }, famT = new Set(T.map(i => zOf(i).join())), numT = new Set(T.flatMap(zOf));
                for (const f of LFILTERS) {
                    const r = allPages(spec, sel, f), keep = [];
                    for (const x of items) {
                        const ids = cb(x), u = t.union(ids), q = t.q(u);
                        if (!((!f.closed || x.openEnds === 0) && (!f.edge || t.touches(u, cu)) && (!f.centreDense || q > 1.2) && (!f.centreOpen || q < 0.5))) continue;
                        const S = groups.get(picHash(ids)).slice().sort((a, b) => t.rank.get(tok(a)) - t.rank.get(tok(b)));
                        const hit = S.find(o => (!f.family || famT.has(zOf(o).join())) && (!f.node || zOf(o).some(v => numT.has(v))) && (!f.parallel || parOf(o, T)) && (!f.turn || (tau ? wedgeOf(o) === tau : wedgeOf(o) !== 0)));
                        if (hit !== undefined) keep.push({ x, add: tok(hit), anyLine: f.family || f.node || f.parallel || f.turn });
                    }
                    const same = r.items && r.items.length === keep.length && r.items.every((y, i) => y.name === keep[i].x.name && y.value === keep[i].x.value && (keep[i].anyLine ? y.add === keep[i].add : y.add === keep[i].x.add) && [...sel, y.add].every(tk => y.orbits.includes(tk)) && y.orbits.length === sel.length + 1);
                    check(nn + ' line filter ' + JSON.stringify(f) + ' = the criteria on the added line (one spelling holds them all), the tile is that spelling, the order kept', same, r.items ? r.items.length + ' vs ' + keep.length : JSON.stringify(r.a));
                    if (r.first) check(nn + ' line filter ' + JSON.stringify(f) + ' totals', r.first.total === keep.length && r.first.totalAll === items.length);
                }
                const fam = allPages(spec, sel, { family: true }), node = allPages(spec, sel, { node: true });
                check(nn + ' Same family is a part of Shares a node', fam.items && node.items && fam.items.every(y => node.items.some(z => z.name === y.name)));
            }
        }
    }
    // a net with more than one page of candidates: 4d2 (94 entries): the pages join without a gap or a repeat
    { const spec = { shape: 'triangle', ordnung: 4, lage: 2 }, g = nets(spec.shape, spec.ordnung, spec.lage), t = truthNet(w, g), sel = [w.get('formatLineKey')(t.main[0].key)];
      const r = allPages(spec, sel, null), p0 = list(spec, 'main', null, sel, 0, null, { mode: 'add' }), names = r.items ? r.items.map(x => x.name) : [];
      check(label + ' 4d2: ' + (r.first && r.first.total) + ' candidates on ' + (r.first && r.first.pageCount) + ' pages, 48 on the first, every one once', r.first && r.first.pageCount >= 2 && p0.items.length === 48 && names.length === r.first.total && new Set(names).size === names.length, r.first && r.first.total); }
    // without opts nothing changed: the old call still answers (side lists / pages of 323a)
    const old = list({ shape: 'square', ordnung: 4, lage: 1 }, 'main', null, [{ file: truthNet(w, nets('square', 4, 1)).main[0].file }], 0);
    check(label + ' without opts: the old list (all neighbours, 24 a page)', old.ok && old.pageSize === 24 && !old.mode);
    // 323d: hand-pinned parallels in 4q1 (report 323d, pins323d.js): 21a + 32a is 1:2, 22k + 52d is 2:3, 21a + 41a is collinear (41a lies on 21a: not parallel)
    { const g = nets('square', 4, 1), spec = { shape: 'square', ordnung: 4, lage: 1 };
      const has = (centre, cand, f) => { const base = allPages(spec, [centre], null).items.find(x => x.add === cand), r = allPages(spec, [centre], f); return { base: !!base, shown: !!base && r.items.some(x => x.name === base.name) }; };
      const a = has('21a', '32a', { parallel: true }), b = has('22k', '52d', { parallel: true }), c = has('21a', '41a', { parallel: true });
      check(label + ' parallel pins: 21a + 32a (1:2) and 22k + 52d (2:3) are parallel', a.base && a.shown && b.base && b.shown, JSON.stringify([a, b]));
      check(label + ' parallel pin: 21a + 41a is collinear, not parallel', c.base && !c.shown, JSON.stringify(c));
      check(label + ' parallel is a part of the list of Same line criteria: a parallel candidate is never a block', allPages(spec, ['21a'], { parallel: true }).items.every(x => x.orbits.includes('21a') && x.orbits.length === 2)); }
    // 323d: hand-pinned swings in 4q1: 32a swings one way (the wedge), 52a the same way, 42d the other; 21a does not swing (a line through the centre?), then any swing counts
    { const g = nets('square', 4, 1), spec = { shape: 'square', ordnung: 4, lage: 1 };
      const has = (centre, cand, f) => { const base = allPages(spec, [centre], null).items.find(x => x.add === cand), r = allPages(spec, [centre], f); return { base: !!base, shown: !!base && r.items.some(x => x.name === base.name) }; };
      const a = has('32a', '52a', { turn: true }), b = has('32a', '42d', { turn: true }), c = has('21a', '42d', { turn: true }), d = has('21a', '52a', { turn: true });
      { const sel = ['42d', '53g', '54a'], r = allPages(spec, sel, { turn: true }), minus = '32a,52a,53g,54a,54d,62a,62g,63d,64a,65a,65d'.split(','), plus = '42d,43a,53a,54g'.split(',');
        check(label + ' turn pin: a mixed centre 42d (+) 53g (-) 54a (-): the majority decides (only the swing -: ' + (r.items && r.items.length) + ')', r.items && r.items.length > 0 && r.items.every(x => minus.includes(x.add)) && !r.items.some(x => plus.includes(x.add)), r.items && r.items.map(x => x.add).join()); }
      check(label + ' turn pins: 32a + 52a swing the same way', a.base && a.shown, JSON.stringify(a));
      check(label + ' turn pins: 32a + 42d swing the other way (not shown); 21a does not swing, so 42d and 52a both count', b.base && !b.shown && c.base && c.shown && d.base && d.shown, JSON.stringify([b, c, d])); }
    // 323d: lazy (rd.lk and the spellings only with a line criterion) and the remembered list (a change of a switch replaces only the filtered list)
    { const g = nets('square', 4, 1), rd = w.get('regRingEnsure')(g), spec = { shape: 'square', ordnung: 4, lage: 1 }, sel = [{ file: truthNet(w, g).main[3].file }];
      rd.lk = undefined; rd.addMemo = null;
      list(spec, 'main', null, sel, 0, null, { mode: 'add', filter: { closed: true, centreDense: true } });
      check(label + ' lazy: no line criterion, no rd.lk and no spellings', rd.lk === undefined && rd.addMemo && rd.addMemo.sp === undefined);
      const a = list(spec, 'main', null, sel, 0, null, { mode: 'add', filter: { family: true } }), memo = rd.addMemo, listRef = memo.list;
      check(label + ' lazy: the first line criterion makes rd.lk and the spellings', !!rd.lk && !!memo.sp);
      const b = list(spec, 'main', null, sel, 0, null, { mode: 'add', filter: {} }), c = list(spec, 'main', null, sel, 0, null, { mode: 'add', filter: { family: true } });
      check(label + ' remembered list: a change of a switch keeps the sorted list and replaces the filtered one (the key has the line switches)', rd.addMemo === memo && memo.list === listRef && b.total === b.totalAll && JSON.stringify(c.items.map(x => x.add)) === JSON.stringify(a.items.map(x => x.add)) && a.total <= a.totalAll && list(spec, 'main', null, sel, 0, null, { mode: 'add', filter: { node: true } }).total !== undefined);
      const nf = list(spec, 'main', null, sel, 0, null, { mode: 'add' });
      check(label + ' no criteria: the list of 323c (no filter object, every candidate, the first spelling)', nf.total === nf.totalAll && nf.items.every((x, i) => x.add === b.items[i].add)); }
    check(label + ' rotation group: no candidates', list({ shape: 'square', ordnung: 4, lage: 1 }, 'rotation', null, null, 0, null, { mode: 'add' }).ok === false);
}

// ---- 323c: the state machine --------------------------------------------------------------------------------------------------------------------------------------
function stateChecks(w, O, label, src) {
    // criteria
    let f = O.organFilter();
    check(label + ' criteria: none chosen = not filtered', !O.organFilterOn(f) && Object.values(f).every(v => v === false));
    f = O.organToggle(f, 'closed'); f = O.organToggle(f, 'edge');
    check(label + ' criteria: several at once (AND), toggled off again', f.closed && f.edge && !O.organToggle(f, 'edge').edge && O.organFilterOn(f));
    f = O.organToggle(f, 'centreDense');
    check(label + ' criteria: Centre dense released by Centre open and back', f.centreDense && !f.centreOpen && (g => g.centreOpen && !g.centreDense)(O.organToggle(f, 'centreOpen')) && (g => g.centreDense && !g.centreOpen)(O.organToggle(O.organToggle(f, 'centreOpen'), 'centreDense')));
    check(label + ' criteria: in order, two groups (result | added line), with their tooltips', O.ORGAN_CRITS.map(c => c.id).join() === 'closed,centreDense,centreOpen,edge,family,node,parallel,turn' && O.ORGAN_CRITS.map(c => c.group).join() === 'result,result,result,line,line,line,line,line' && O.ORGAN_CRITS.map(c => c.name).join('|') === 'Closed: no loose ends|Centre dense: lines gather towards the centre|Centre open: the centre stays empty|Touches edge: the added line reaches the cell edge|Same family: the added line joins the same node numbers as a chosen orbit|Shares a node: the added line shares a node number with a chosen orbit|Parallel: the added line runs beside a chosen line, half or two thirds as long|Same turn: the added line swings the same way as the chosen lines');
    check(label + ' criteria: the new switches are in the filter, off, and several at once (AND)', ['family', 'node', 'parallel', 'turn'].every(k => O.organFilter()[k] === false) && (g => g.family && g.node && g.closed)(O.organToggle(O.organToggle(O.organToggle(O.organFilter(), 'family'), 'node'), 'closed')) && O.organFilterOn(O.organToggle(O.organFilter(), 'node')) && !O.organFilterOn(O.organToggle(O.organToggle(O.organFilter(), 'node'), 'node')));
    // Remove: the last one stays
    check(label + ' remove: the last orbit stays, the text', O.organRemoveCheck(['a'], 'a').blocked === 'The last orbit stays.' && O.ORGAN_MSG.lastStays === 'The last orbit stays.');
    const r = O.organRemoveCheck(['a', 'b', 'c'], 'b');
    check(label + ' remove: the others in the same order, the place of the one that left', JSON.stringify(r.orbits) === '["a","c"]' && r.index === 1 && O.organRemoveCheck(['a', 'b'], 'z').orbits === undefined);
    check(label + ' blocks: one per orbit with its own pair', JSON.stringify(O.organBlocks({ orbits: ['a', 'b'], conns: [[1, 2], [3, 4]] })) === '[{"token":"a","conns":[[1,2]]},{"token":"b","conns":[[3,4]]}]' && O.organBlocks(null).length === 0);
    // cursor
    let st = O.organState(); st.items = [{}, {}, {}];
    check(label + ' cursor: starts on the first, stops at both ends (no wrap)', O.organCursor(st, 1) === 0 && (st.cursor = 0, O.organCursor(st, -1) === 0) && (st.cursor = 1, O.organCursor(st, 1) === 2) && (st.cursor = 2, O.organCursor(st, 1) === 2) && O.organCursor(O.organState(), 1) === -1);
    // paging
    st = O.organState(); st.status = 'ready'; st.pageCount = 30; st.pagesLoaded = 3;
    check(label + ' paging: more up to 10 pages, then the hint', O.organNeedsMore(st) && !O.organNarrow(st) && (st.pagesLoaded = 10, !O.organNeedsMore(st) && O.organNarrow(st)) && (st.pageCount = 10, !O.organNarrow(st)) && O.ORGAN_PAGES_MAX === 10 && O.ORGAN_MSG.narrow === 'Narrow with the criteria.');
    // dice
    st = O.organState(); st.items = [{ add: 'x' }, { add: 'y' }]; st.history = [{ key: 'h', orbits: ['h'] }];
    check(label + ' dice: only the loaded candidates, nothing when there are none', O.organDice(st, () => 0.99).add === 'y' && O.organDice(st, () => 0).add === 'x' && O.organDice(O.organState()) === null && O.organPool(st).length === 2);
    check(label + ' texts: Added / Removed, "No form matches."', O.organAddText({ add: '55g' }) === 'Added 55g' && O.organRemoveText('42d', false) === 'Removed 42d' && O.organRemoveText('42d', true) === 'Removed 42d. The picture stays the same.' && O.ORGAN_MSG.noMatch === 'No form matches.');
    // history
    st = O.organState();
    for (let i = 0; i < 35; i++) O.organRemember(st, { name: 'p' + i, orbits: ['t' + i] });
    check(label + ' history: 30 at most, the newest first', st.history.length === 30 && st.history[0].name === 'p34' && st.history[29].name === 'p5');
    O.organRemember(st, { name: 'p20', orbits: ['t20'] });
    check(label + ' history: a revisit moves to the top, no repeat', st.history.length === 30 && st.history[0].name === 'p20' && st.history.filter(x => x.name === 'p20').length === 1);
    O.organRemember(st, { orbits: [] });
    check(label + ' history: nothing without orbits; a pattern without a name is told by its orbits', st.history[0].name === 'p20' && (() => { const h = O.organState(); O.organRemember(h, { orbits: ['a', 'b'] }); O.organRemember(h, { orbits: ['a', 'b'] }); return h.history.length === 1 && O.organKey({ orbits: ['a', 'b'] }) === 'a+b'; })());
    // the source: nothing stored, no Messwert, no density words
    const bare = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    check(label + ' the surface stores nothing (no localStorage, sessionStorage, indexedDB, cookie)', !/localStorage|sessionStorage|indexedDB|document\.cookie/.test(bare));
    check(label + ' the surface shows no Messwert, no rank, no density word (no toFixed, value, lighter, denser, line length, area)', !/toFixed|organValueText|\.value\b|'[^']*\b(lighter|denser|line length|area)\b/i.test(bare));
    check(label + ' Open in Studio uses the link of the bar (regStudioHref of the centre) and the limit of the transport', /regStudioHref\(\{ kind: 'main', grid: st\.spec, tokens: st\.centre\.orbits \}\)/.test(bare) && /TRANSPORT_V2_MAX_LINES/.test(bare));
}
function studioChecks(w, label) {
    const href = w.get('regStudioHref'), parse = w.get('parseTransportV2'), nets = w.get('regNetSpec');
    for (const [spec, count] of [[{ shape: 'square', ordnung: 4, lage: 1 }, 1], [{ shape: 'square', ordnung: 4, lage: 1 }, 5], [{ shape: 'square', ordnung: 4, lage: 1 }, 40], [{ shape: 'hex', ordnung: 6, lage: 2 }, 500], [{ shape: 'hex', ordnung: 6, lage: 2 }, 501]]) {
        const g = nets(spec.shape, spec.ordnung, spec.lage), toks = truthNet(w, g).main.slice(0, count).map(e => w.get('formatLineKey')(e.key));
        const link = href({ kind: 'main', grid: g, tokens: toks }), q = new URLSearchParams(link.slice(link.indexOf('?')));
        const r = parse({ shape: q.get('shape'), ordnung: +q.get('ordnung'), lage: +q.get('lage'), group: q.get('group'), lines: q.get('lines').split(',') });
        const want = count <= 500;
        check(label + ' studio link of ' + count + ' orbits in ' + nm(spec) + (want ? ': the same orbits' : ': refused (the organ blocks it)'), r.ok === want && (!want || (r.pattern.tokens.length === count && [...r.pattern.tokens].sort().join() === [...toks].sort().join())), r.detail);
    }
}
const W0 = world();
dataChecks(W0, 'data');
addChecks(W0, 'add');
const O0 = loadOrgan(ORGAN_SRC);
stateChecks(W0, O0, 'state', ORGAN_SRC);
studioChecks(W0, 'studio');

// ---- sabotage ----
function sabotage(name, runner) {
    const saved = [pass, fail]; quiet = false;
    let red = false;
    const out = []; const log = console.log; console.log = (...a) => out.push(a.join(' '));
    try { const f0 = fail; runner(); red = fail > f0; } catch (e) { red = true; }
    console.log = log; pass = saved[0]; fail = saved[1];
    if (!red) { console.log('FAIL sabotage not caught: ' + name); fail++; } else pass++;
}
const rep = (src, a, b) => { if (!src.includes(a)) throw new Error('sabotage anchor missing: ' + a); return src.replace(a, b); };
const sabO = (name, a, b) => sabotage(name, () => stateChecks(W0, loadOrgan(rep(ORGAN_SRC, a, b)), 'sab', rep(ORGAN_SRC, a, b)));
const sabA = (name, a, b) => sabotage(name, () => addChecks(world(rep(REG_SRC, a, b)), 'sab'));
sabotage('pos: below counts the equal ones too', () => dataChecks(world(rep(REG_SRC, 'return { pictures: v.all.length, below: lo,', 'return { pictures: v.all.length, below: hi,')), 'sab'));
sabotage('side list keeps the ring neighbours', () => dataChecks(world(rep(REG_SRC, 'all = side === \'lighter\' ? L.slice(takeL) : D.slice(takeD);', 'all = side === \'lighter\' ? L : D;')), 'sab'));
sabA('filters combine as OR, not AND', 'return list.filter(x => (!f.closed || x.closed) && (!f.edge || x.edge) && (!f.centreDense || x.q > REG_ORGAN_DENSE) && (!f.centreOpen || x.q < REG_ORGAN_OPEN));', 'return list.filter(x => (f.closed && x.closed) || (f.edge && x.edge) || (f.centreDense && x.q > REG_ORGAN_DENSE) || (f.centreOpen && x.q < REG_ORGAN_OPEN));');
sabA('Closed ignored (every candidate closed)', 'closed: st.openEnds === 0,', 'closed: true,');
sabA('Touches edge looks at the whole result, not the added line', '_regOrganTouch(rd, h.diff)', '_regOrganTouch(rd, h.image)');
sabA('qMid: a piece on the edge of the cell counts whole', "* ((rd.g.mask[pr[i]] & rd.g.mask[pr[i + 1]]) ? 0.5 : 1);\n        }\n    }\n    rd.qm", "* 1;\n        }\n    }\n    rd.qm");
sabA('qMid: a line on the border of the inner cell counts whole', '(_regOrganClip(A, B, lo) + _regOrganClip(A, B, hi)) / 2', '_regOrganClip(A, B, hi)');
sabA('Centre dense threshold 1.0', 'x.q > REG_ORGAN_DENSE', 'x.q > 1.0');
sabA('the order: the edge before closed', '(b.closed - a.closed) || (b.edge - a.edge)', '(b.edge - a.edge) || (b.closed - a.closed)');
sabA('the order: the value descending', '(a.v - b.v) || (a.r - b.r)', '(b.v - a.v) || (a.r - b.r)');
sabA('the order: a tie reversed', '(a.v - b.v) || (a.r - b.r)', '(a.v - b.v) || (b.r - a.r)');
sabA('the lighter neighbours leak into the candidates', 'if (h.dir < 0) continue;\n        const st =', 'const st =');
sabA('a page drops its last candidate', '.slice(p * REG_ORGAN_PAGE, (p + 1) * REG_ORGAN_PAGE).map(x =>', '.slice(p * REG_ORGAN_PAGE, (p + 1) * REG_ORGAN_PAGE - 1).map(x =>');
sabotage('the studio link loses an orbit', () => studioChecks(world(rep(REG_SRC, 'return catalogLinkV2({ grid: form.grid, lines: form.tokens });', 'return catalogLinkV2({ grid: form.grid, lines: form.tokens.slice(0, 4) });')), 'sab'));
sabA('Same family over one number only', 'tests.push(o => fam.has(lk.z1[o] * REG_ORGAN_FAM + lk.z2[o]));', 'tests.push(o => T.some(t => lk.z1[t] === lk.z1[o]));');
sabA('Same family by the text of the token (12.3 = 1|23)', 'fam.has(lk.z1[o] * REG_ORGAN_FAM + lk.z2[o])', "fam.has(lk.z1[o] * 10 + lk.z2[o])");
sabA('Shares a node through both numbers instead of at least one', 'num.has(lk.z1[o]) || num.has(lk.z2[o])', 'num.has(lk.z1[o]) && num.has(lk.z2[o])');
sabA('the tile keeps the first spelling instead of the one that holds the criteria', 'h = sp >= 0 && sp !== x.h.rep ? Object.assign({}, x.h, { rep: sp }) : x.h;', 'h = x.h;');
sabA('every line criterion picks its own spelling', 'for (const o of S) { let ok = true; for (const t of tests) if (!t(o)) { ok = false; break; } if (ok) { hit = o; break; } }', 'if (tests.every(t => S.some(o => t(o)))) hit = S[0];');
sabA('the key of the remembered list lacks the line switches', '.concat(REG_ORGAN_LINE_KEYS.map(k => !!f[k]))', '.concat([])');
sabA('the line data is made eagerly (not lazy)', 'const memo = _regOrganMemo(grid, table, rd, T), f = opts', 'const memo = (_regOrganLK(table, rd), _regOrganMemo(grid, table, rd, T)), f = opts');
sabO('Same family does not combine with the others (a click releases them)', "if (g[id] && id === 'centreDense') g.centreOpen = false;", "if (g[id] && id === 'family') g.closed = false;");
sabA('Parallel counts collinear lines too', 'if (a) for (let j = 0; j < a.length; j += 2) if (a[j + 1] !== L[i + 1] && _regOrganRatio', 'if (a) for (let j = 0; j < a.length; j += 2) if (_regOrganRatio');
sabA('Parallel counts 1:1', 'const REG_ORGAN_RATIOS = [4, 2.25];', 'const REG_ORGAN_RATIOS = [4, 2.25, 1];');
sabA('Parallel forgets 2:3', 'const REG_ORGAN_RATIOS = [4, 2.25];', 'const REG_ORGAN_RATIOS = [4];');
sabA('Parallel takes the ratio one way only', 'const r = a > b ? a / b : b / a; return REG_ORGAN_RATIOS', 'const r = a / b; return REG_ORGAN_RATIOS');
sabA('Same turn from the hand h of the name, not the cross product', 'c = I.x * O.y - I.y * O.x; s = Math.abs(c) < 1e-9 ? 0 : (c > 0 ? 1 : -1); }', 'c = I.x * O.y - I.y * O.x; s = rotationHandedness(shape, A, B, table._zahl.get(a), table._zahl.get(b)); }');
sabA('Same turn over all lines, not the wedge (every orbit is mixed)', 'if (mainGroupSectorType(shape, (A.x + B.x) / 2, (A.y + B.y) / 2) !== 1) continue;', '');
sabA('Same turn: a centre that does not swing (or an equal number) shows nothing', 'tests.push(tau ? o => wedge[o] === tau : o => wedge[o] !== 0);', 'tests.push(o => tau !== 0 && wedge[o] === tau);');
sabA('Same turn: the opposite swing', 'tests.push(tau ? o => wedge[o] === tau : o => wedge[o] !== 0);', 'tests.push(tau ? o => wedge[o] === -tau : o => wedge[o] !== 0);');
sabA('Same turn: the first block decides, not the majority', 'const tau = Math.sign(p - q);', 'const tau = p ? 1 : q ? -1 : 0;');
sabO('the last orbit can be removed', 'orbits.length <= 1', 'orbits.length < 1');
sabO('history of 31', 'slice(0, ORGAN_HISTORY_MAX)', 'slice(0, ORGAN_HISTORY_MAX + 1)');
sabO('history repeats a revisit', 'st.history.filter(x => x.key !== k)', 'st.history');
sabO('the cursor wraps', 'Math.min(n - 1, Math.max(0, st.cursor + dir))', '(st.cursor + dir + n) % n');
sabO('the dice may pick from the history', 'function organPool(st) { return st.items || []; }', 'function organPool(st) { return [].concat(st.items || [], st.history || []); }');
sabO('Centre dense does not release Centre open', "if (g[id] && id === 'centreDense') g.centreOpen = false;", '');
sabO('no limit of pages', 'st.pagesLoaded < ORGAN_PAGES_MAX; }\nfunction organNarrow', 'true; }\nfunction organNarrow');
sabO('the filter is stored', 'function organFilter() {', "function organFilter() { localStorage.setItem('x', '1');");
sabO('a Messwert is shown', "n.textContent = st.centre.display || '';", "n.textContent = (st.centre.display || '') + ' ' + st.centre.value.toFixed(2);");
sabO('the Studio link of the centre is dropped', "regStudioHref({ kind: 'main', grid: st.spec, tokens: st.centre.orbits })", "regStudioHref({ kind: 'main', grid: st.spec, tokens: st.centre.orbits.slice(0, 4) })");
console.log(fail === 0 ? `PASS ${pass}` : `FAIL ${fail} of ${pass + fail}`);
process.exit(fail === 0 ? 0 : 1);
