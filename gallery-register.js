/**
 * gallery-register.js - Task 303 (P1b): the DATA part of the register view of the gallery. No DOM, no p5, no state: only reads of the public signature core
 * (core/signature.js: sigFormFromKeys, sigFormFromRotationLines, sigMirrorForm, sigParseFile) and of getLineKeyTable (core/orbits.js).
 * Loaded by gallery.html since task 304 (plan: Berichte-Truchet/301-pfad-a-plan.md, sections 2, 3, 5); the view part is at the end of this file. Plain top-level functions like gallery-render.js; the globals of
 * core/ are read when a function runs, so the load order is: core files, core/signature.js, this file.
 *
 *   regMainForms(grid)      main-group forms, one entry per line key
 *   regRotationForms(grid)  forms of the pure rotation: h = 0 for an achiral key, +1 and -1 for a chiral one
 *   regFamilies(grid)       families ordered by (z1, z2); each { z1, z2, main, drehlinge (h >= 0), spiegelinge (h < 0) }
 *   regGate(text)           the gate of ui-open-file.js (formGate): file head + studio limit, WITHOUT parsing
 *   regParse(text)          regGate, then sigParseFile; a text over the limit never reaches the parser
 *   regRingPlain / regRingListPlain   task 323a: the ring of the Formorgel (neighbours of a pattern, main group), the ops `ring` / `ringList` of the worker; data only, lazy (res.ring)
 *
 * An entry: { file, display, key, h, family: { z1, z2 }, achiral, partner, length }
 *   partner  the file name of the mirror image (itself for an achiral or a main form)
 *   length   'short' | 'medium' | 'long': the thirds of the line length / circumradius of the mesh, per net (task 313a, _regThirds; was fixed thresholds 0.5 / 1.0)
 * Drehling = h +1 (and the achiral h 0), Spiegeling = h -1 (decided in task 303).
 */
'use strict';

const REG_FORM_HEAD = /^([1-9]\d{0,2})([dqs])([12])_([346])([sr])_/;   // = FORM_HEAD of ui-open-file.js:239
const REG_SHAPE_OF = { d: 'triangle', q: 'square', s: 'hex' };
const REG_LEN_CLASSES = ['short', 'medium', 'long'];   // task 313a: thirds per net (see _regThirds), no fixed thresholds any more
const _REG_CACHE = new Map();   // per grid: { main, rot, families }

function regGate(text) {
    if (typeof text !== 'string' || typeof validateGridSpec !== 'function') return false;
    const m = REG_FORM_HEAD.exec(text);
    if (!m) return false;
    try { return validateGridSpec({ shape: REG_SHAPE_OF[m[2]], ordnung: +m[1], lage: +m[3] }, { enforceMax: true }).ok === true; } catch (e) { return false; }
}
function regParse(text) {
    if (!regGate(text)) return { ok: false, reason: 'gate' };   // REG_GATE
    return sigParseFile(text);
}

function _regGridKey(g) { return g.shape + '|' + g.ordnung + '|' + g.lage; }
// Task 313a: the three length groups of ONE net are thirds of its main forms. The lengths are rounded to 1e-9 and sorted; equal lengths form a block and a block
// is never split. The block sits at the middle of its ranks, m = (first + last + 1) / 2 (0-based ranks), and goes to group min(2, floor(3 m / n)).
// A single length (n = 1, or all equal) is 'medium'. Deterministic: no tie-break by order, the result depends on the values only.
function _regThirds(vals) {
    const n = vals.length, key = vals.map(v => Math.round(v * 1e9)), order = key.map((k, i) => i).sort((a, b) => key[a] - key[b] || a - b), out = new Array(n);
    for (let i = 0; i < n;) {
        let j = i;
        while (j + 1 < n && key[order[j + 1]] === key[order[i]]) j++;
        const cls = REG_LEN_CLASSES[Math.min(2, Math.floor(3 * ((i + j + 1) / 2) / n))];   // REG_THIRDS
        for (let k = i; k <= j; k++) out[order[k]] = cls;
        i = j + 1;
    }
    return out;
}

// token -> length class (thirds of this net) of every key of the table. Reads table._pts (a Map id -> {x, y}): an underscore field, so its form is checked here and by the test.
function _regLengths(table) {
    const pts = table._pts;   // REG_PTS
    if (!(pts instanceof Map) || pts.size === 0) throw new Error('register: getLineKeyTable()._pts is missing or no longer a non-empty Map (the lengths depend on it)');
    let sx = 0, sy = 0;
    for (const p of pts.values()) {
        if (!p || typeof p.x !== 'number' || typeof p.y !== 'number') throw new Error('register: getLineKeyTable()._pts holds a point without numeric x / y');
        sx += p.x; sy += p.y;
    }
    const cx = sx / pts.size, cy = sy / pts.size;
    let R = 0;
    for (const p of pts.values()) R = Math.max(R, Math.hypot(p.x - cx, p.y - cy));
    const out = new Map(), vals = [];
    for (const e of table.entries) {
        const [a, b] = e.pairs[0], A = pts.get(a), B = pts.get(b);
        if (!A || !B) throw new Error('register: a pair of the table points to a node missing in _pts');
        vals.push(Math.hypot(A.x - B.x, A.y - B.y) / R);
    }
    const cls = _regThirds(vals);
    table.entries.forEach((e, i) => out.set(e.token, cls[i]));
    return out;
}

// Task 319d: the build of one net in steps (a generator), so the worker can give the browser back between them; _regBuild runs it to the end at once.
// The two monolithic steps are core calls (getLineKeyTable and, inside the first sigFormFromRotationLines, the rotation table of core/signature.js): they cannot be split without core/.
const REG_BUILD_CHUNK = 50;   // table entries per step
function* _regBuildSteps(grid) {
    const table = getLineKeyTable(grid);
    yield 'table';
    const lens = _regLengths(table), main = [], rot = [];
    let n = 0;
    for (const e of table.entries) {
        const length = lens.get(e.token), family = { z1: e.key.z1, z2: e.key.z2 }, achiral = !!e.spiegelgleich;
        const mf = sigFormFromKeys(grid, [e.key]);
        if (!mf) throw new Error('register: no main form for ' + e.token);
        main.push({ file: mf.file, display: mf.display, key: Object.assign({}, e.key), h: 0, family, achiral, partner: mf.file, length });
        for (const h of (achiral ? [0] : [1, -1])) {
            const rf = sigFormFromRotationLines(grid, [{ key: e.key, h }]);
            if (!rf) throw new Error('register: no rotation form for ' + e.token + ' h=' + h);
            const mirror = sigMirrorForm(rf);
            rot.push({ file: rf.file, display: rf.display, key: Object.assign({}, e.key), h: h, family, achiral, partner: mirror ? mirror.file : null, length });   // REG_H
        }
        if (++n % REG_BUILD_CHUNK === 0) yield 'forms';
    }
    const fams = new Map(), regFamKeep = () => true;   // REG_FAM_KEEP
    const fam = (z1, z2) => { const k = z1 + ',' + z2; if (!fams.has(k)) fams.set(k, { z1, z2, main: [], drehlinge: [], spiegelinge: [] }); return fams.get(k); };
    for (const m of main) fam(m.family.z1, m.family.z2).main.push(m);
    for (const r of rot) fam(r.family.z1, r.family.z2)[r.h >= 0 ? 'drehlinge' : 'spiegelinge'].push(r);
    const families = [...fams.values()].sort((a, b) => a.z1 - b.z1 || a.z2 - b.z2).filter(regFamKeep);
    return { main, rot, families, dup: null };   // REG_DUP_DEFERRED (task 320b): the classes are NOT a step of the build: the first page is drawn without them, they follow (regDupEnsure, or the idle job of the worker)
}

// ---- task 320a: the classes of the same picture in one net (P6b). Data only: nothing in the view reads them yet (320b, 320c), the page DTO carries them as `dup`.
// Two entries of the SAME net and group are one class when their lines draw the same picture (the same elementary segments, core/signature.js sigFingerprint). sigFingerprint cuts the whole orbit
// at every node (9*2: 19 s in Node), so the key here cuts only ONE pair of the entry (the representative) and names the orbits of its pieces; the picture of an orbit is the union of the pictures
// of the orbits of its pieces, so this gives the same classes (tools/gallery/test-register-dup.js compares all 36 nets up to order 6 with sigFingerprint; tools/dev/measure-dubletten-320-fast.js 7..12).
// A class lists its members in the order of the register (families by z1, z2; in the rotation group Drehlinge, then Spiegelinge); classes never mix the main and the rotation group.
const REG_DUP_ANCHOR = 'shortest';   // the rule that names the anchor of a class: a placeholder, decided by the owner later; it lives only in regDupAnchor
const REG_DUP_CHUNK = 400;           // entries per step of the class step (the worker gives the browser back between them)
// the anchor of a class: members in the order of the register, lenOf(e) the length of the line. 'shortest' = the one shortest line (unique in every class up to order 6, measured), the first on a tie
function regDupAnchor(members, lenOf) {
    if (REG_DUP_ANCHOR !== 'shortest') throw new Error('register: unknown anchor rule ' + REG_DUP_ANCHOR);
    let best = members[0], bl = lenOf(best);
    for (const m of members) { const l = lenOf(m); if (l < bl - 1e-9) { best = m; bl = l; } }   // REG_DUP_SHORTEST
    return best;
}
// the pieces of the segment a-b: the ids of the nodes strictly between its ends, in order. = _sigBetween of core/signature.js (the same tolerances 1e-9 along, 1e-6 across), on ids
function _regDupBetween(nodes, P, a, b) {
    const A = P.get(a), B = P.get(b), dx = B.x - A.x, dy = B.y - A.y, l2 = dx * dx + dy * dy, len = Math.sqrt(l2), out = [];
    for (const [id, p] of nodes) {
        const t = ((p.x - A.x) * dx + (p.y - A.y) * dy) / l2;
        if (t <= 1e-9 || t >= 1 - 1e-9) continue;
        if (Math.abs((p.x - A.x) * dy - (p.y - A.y) * dx) / len < 1e-6) out.push({ t, id });
    }
    return out.sort((u, v) => u.t - v.t).map(x => x.id);
}
// the underscore fields of the table the key reads: _pts (Map id -> {x, y}, as _regLengths) and _zahl (Map id -> number, for the handedness). A change of the core shows here and in the test.
function _regDupCtx(grid, table) {
    const P = table._pts, Z = table._zahl;   // REG_PTS
    if (!(P instanceof Map) || P.size === 0) throw new Error('register: getLineKeyTable()._pts is missing or no longer a non-empty Map (the classes depend on it)');
    if (!(Z instanceof Map) || Z.size === 0) throw new Error('register: getLineKeyTable()._zahl is missing or no longer a non-empty Map (the classes depend on the handedness)');   // REG_ZAHL
    return { shape: grid.shape, table, P, Z, nodes: [...P.entries()] };
}
// the pieces of an entry: the set of the elementary orbits (token + hand, as 'token|h') of the pieces of its representative pair (task 323a: pulled out of _regDupKey, which makes the classes of it unchanged;
// the ring (_regRingSteps) reads the same decomposition)
function _regDupPieces(c, e, rotation) {
    const tok = formatLineKey(e.key), te = c.table.byToken.get(tok);
    let pr;
    if (!rotation || e.h === 0) pr = te.pairs[0];
    else pr = te.pairs.find(p => rotationHandedness(c.shape, c.P.get(p[0]), c.P.get(p[1]), c.Z.get(p[0]), c.Z.get(p[1])) === e.h);   // REG_DUP_HAND_PAIR: the representative of the right hand
    if (!pr) throw new Error('register: no pair of the hand ' + e.h + ' for ' + tok);
    const chain = [pr[0]].concat(_regDupBetween(c.nodes, c.P, pr[0], pr[1]), [pr[1]]), toks = new Set();   // REG_DUP_CUT
    for (let i = 0; i + 1 < chain.length; i++) {
        const u = chain[i], v = chain[i + 1], t = formatLineKey(lineKeyForPair(c.table, u, v));
        let h = 0;
        if (rotation && !c.table.byToken.get(t).spiegelgleich) h = rotationHandedness(c.shape, c.P.get(u), c.P.get(v), c.Z.get(u), c.Z.get(v));   // REG_DUP_HAND
        toks.add(t + '|' + h);
    }
    return toks;
}
// the key of an entry: the sorted set of the orbits (token + hand) of the pieces of its representative pair
function _regDupKey(c, e, rotation) { return [..._regDupPieces(c, e, rotation)].sort().join('+'); }
function _regDupLen(c, e) { const [a, b] = c.table.byToken.get(formatLineKey(e.key)).pairs[0], A = c.P.get(a), B = c.P.get(b); return Math.hypot(A.x - B.x, A.y - B.y); }
// the classes of one list of entries in register order -> Map file -> class { n, anchor (file), members (entries, register order) } for the entries of a class of two or more; the same object for all its members
function* _regDupClasses(c, list, rotation) {
    const by = new Map();
    let n = 0;
    for (const e of list) {
        const k = _regDupKey(c, e, rotation);
        const a = by.get(k);
        if (a) a.push(e); else by.set(k, [e]);
        if (++n % REG_DUP_CHUNK === 0) yield 'dup';
    }
    const out = new Map(), len = new Map(), lenOf = e => { let l = len.get(e.file); if (l === undefined) { l = _regDupLen(c, e); len.set(e.file, l); } return l; };
    for (const ms of by.values()) {
        if (ms.length < 2) continue;
        const cls = { n: ms.length, anchor: regDupAnchor(ms, lenOf).file, members: ms };
        for (const m of ms) out.set(m.file, cls);
    }
    return out;
}
function* _regDupSteps(grid, table, families) {
    const c = _regDupCtx(grid, table), main = [], rot = [];
    for (const f of families) { for (const e of f.main) main.push(e); }
    for (const f of families) { for (const e of f.drehlinge) rot.push(e); }
    for (const f of families) { for (const e of f.spiegelinge) rot.push(e); }
    const m = yield* _regDupClasses(c, main, false), r = yield* _regDupClasses(c, rot, true);
    return { main: m, rot: r };
}
// the class of an entry of the group as the page carries it: { n, anchor, others (file names, the register order, without the entry itself) }, or undefined
function _regDupOf(res, e, rotation) {
    if (!res.dup) return undefined;   // task 320b: the classes of the net are not there yet (the page asks for them afterwards: regDupPlain)
    const cls = (rotation ? res.dup.rot : res.dup.main).get(e.file);
    return cls ? { n: cls.n, anchor: cls.anchor, others: cls.members.filter(m => m.file !== e.file).map(m => m.file) } : undefined;
}
// task 320b: the classes of a net, to the end at once (the synchronous way: the tests, the answer without a worker). The worker does the same in slices while nothing else waits (regWorkerMain).
function regDupEnsure(grid) {
    const res = _regBuild(grid);
    if (res.dup) return res.dup;
    const it = _regDupSteps(grid, getLineKeyTable(grid), res.families);
    let r = it.next();
    while (!r.done) r = it.next();
    res.dup = r.value;
    return res.dup;
}
// the classes of the asked files as plain data: { key, group, map: { file: { n, anchor, others, othersDisplay, all, allDisplay } } } (display names in the order of the files; all = the whole class in register order)
function regDupPlain(spec, group, files) {
    const g = regNetSpec(spec.shape, spec.ordnung, spec.lage), dup = regDupEnsure(g), rot = group === 'rotation', cm = rot ? dup.rot : dup.main, map = {};
    _regCacheTouch(_regGridKey(g));
    for (const f of (Array.isArray(files) ? files : [])) {
        const c = typeof f === 'string' ? cm.get(f) : null;
        if (!c) continue;
        const others = c.members.filter(m => m.file !== f);
        map[f] = { n: c.n, anchor: c.anchor, others: others.map(m => m.file), othersDisplay: others.map(m => m.display), all: c.members.map(m => m.file), allDisplay: c.members.map(m => m.display) };
    }
    return { key: _regGridKey(g), group: rot ? 'rotation' : 'main', map: map };
}
function _regBuildStore(ck, res) { _REG_CACHE.set(ck, res); _regCacheTouch(ck); return res; }
function _regBuild(grid) {
    const ck = _regGridKey(grid);
    if (_REG_CACHE.has(ck)) { _regCacheTouch(ck); return _REG_CACHE.get(ck); }
    const it = _regBuildSteps(grid);
    let r = it.next();
    while (!r.done) r = it.next();
    return _regBuildStore(ck, r.value);
}

// ---- task 319d: the bounded cache. At most REG_CACHE_NETS nets (most recently used); the net in use always stays. Measured in the worker (Chrome, CDP heap after GC):
// the four largest nets together (9*2, 8*2, 12*1, 11*1) about 92 MB, 9*2 alone about 45 MB, so a limit by count is enough (Berichte-Truchet/319d-ordnung-12.md).
// Evicting a net also drops its entries from the caches of the core that grow per net (core/orbits.js _LK_CACHE, _GN_CACHE; core/signature.js _SIG_ROT): only through these
// existing global Maps, core/ itself is not changed. Their key is "shape|ordnung|lage" as _regGridKey (the register never uses the legacy c = 1 marker); the test pins names and keys.
const REG_CACHE_NETS = 4;
const _regLru = [];                 // net keys, the most recent last
function _regCoreCaches() {   // REG_CORE_CACHES
    const out = {};
    if (typeof _LK_CACHE !== 'undefined' && _LK_CACHE instanceof Map) out.lk = _LK_CACHE;
    if (typeof _GN_CACHE !== 'undefined' && _GN_CACHE instanceof Map) out.gn = _GN_CACHE;
    if (typeof _SIG_ROT !== 'undefined' && _SIG_ROT instanceof Map) out.sigRot = _SIG_ROT;
    return out;
}
function _regNetForms(k) { const r = _REG_CACHE.get(k); return r ? r.main.length : 0; }
function _regEvict(k) {
    const i = _regLru.indexOf(k);
    if (i >= 0) _regLru.splice(i, 1);
    _REG_CACHE.delete(k);
    if (typeof _REG_NETS !== 'undefined') _REG_NETS.delete(k);
    const core = _regCoreCaches();
    for (const n in core) core[n].delete(k);   // REG_EVICT_CORE
}
function _regCacheTouch(k) {
    const i = _regLru.indexOf(k);
    if (i >= 0) _regLru.splice(i, 1);
    _regLru.push(k);
    while (_regLru.length > REG_CACHE_NETS) _regEvict(_regLru[0]);   // REG_EVICT
}
// the nets the caches hold now (the test: never more than the limit, in the register and in the core)
function regCacheStats() {
    const core = _regCoreCaches(), size = n => core[n] ? core[n].size : -1;
    return { lru: _regLru.slice(), reg: _REG_CACHE.size, nets: typeof _REG_NETS !== 'undefined' ? _REG_NETS.size : 0, lk: size('lk'), gn: size('gn'), sigRot: size('sigRot'), forms: _regLru.reduce((n, x) => n + _regNetForms(x), 0) };
}

function regMainForms(grid) { return _regBuild(grid).main; }
function regRotationForms(grid) { return _regBuild(grid).rot; }
function regFamilies(grid) { return _regBuild(grid).families; }

// ---- task 323a: the ring of the Formorgel, DATA only (main group only). A centre is a set of register orbits (one entry, or a pattern of several); a step adds ONE whole orbit or takes ONE away, neighbours with the
// same picture are one neighbour. The picture of an orbit is the union of its elementary orbits (the pieces between two nodes, _regDupPieces), so everything is sets of elementary orbits:
//   picture(S) = E(S) = the union of E(o), o in S;  the line that changed = E(N) \ E(S) (an orbit added) or E(S) \ E(N) (taken away)
//   Messwert (a) = the length of the lines / the area of the cell, from the elementary orbits only (no core/faces.js, no core/color.js); a piece on the edge of the cell counts half (it belongs to two cells)
//   direction: an orbit added makes it denser, one taken away makes it lighter; the ring shows the REG_RING_SIDE nearest of each side (the other side fills up where one has fewer), the list behind it all of them
//   tie in the Messwert: the register order of the orbit that changed (the merged neighbour: the first of the spellings)
//   openEnds / touchesEdge: two more values of every pattern (centre and neighbours), see _regRingStats
// The elementary decomposition of the whole net is lazy (res.ring): never part of the build of the first page, the worker does it in slices when the first ring is asked for (ringWork of regWorkerMain).
const REG_RING_SIDE = 4;      // the ring: this many nearer-in-Messwert neighbours of each side (8 in all)
const REG_RING_PAGE = 24;     // neighbours of one page of the list
const REG_RING_CHUNK = 400;   // entries per step of the decomposition (the worker gives the browser back between them)
const REG_RING_TOL = 1e-7;    // a node is on the edge of the cell when it is nearer than this to an edge line (the cell: _regRingCell)
// the ONE place of the working name of a picture (a neighbour with several spellings, and the centre): the decomposed spelling, the same for every spelling of the picture (core/signature.js sigDecomposedForm).
// The later decision on the name changes this line only. keys = the keys of the elementary orbits. -> { file, display } | null
function regRingName(grid, keys) {
    const f = sigFormFromKeys(grid, keys);
    return f ? { file: f.file, display: f.display } : null;
}
// the cell of the net: the regular triangle / square / hexagon of the main group whose sides are at the apothem of the net (core/symmetry.js mainGroupSpec, mainGroupApothem), in the coordinates of the table (_pts).
// Not the hull of the nodes: in a position 2 the corners of the cell need not be nodes (triangle 6 position 2). -> { poly: corners counter-clockwise, normals: the unit normals of the sides, apothem, area }
function _regRingCell(shape, ordnung) {
    const sp = mainGroupSpec(shape), a = mainGroupApothem(shape, ordnung), m0 = sp.alpha0 + sp.w, K = sp.K, poly = [], normals = [], R = a / Math.cos(Math.PI / K);
    for (let i = 0; i < K; i++) {
        normals.push({ x: Math.cos(m0 + 2 * Math.PI * i / K), y: Math.sin(m0 + 2 * Math.PI * i / K) });
        poly.push({ x: R * Math.cos(m0 + 2 * Math.PI * (i + 0.5) / K), y: R * Math.sin(m0 + 2 * Math.PI * (i + 0.5) / K) });
    }
    return { poly, normals, apothem: a, area: K * a * a * Math.tan(Math.PI / K) };
}
function _regRingPos(x, y) { return Math.round(x * 1e6) + ',' + Math.round(y * 1e6); }
// the geometry of the cell: its edge, the vectors of the tiling and the copies of the cell around it. The vectors are those of regTileLayout (= tileSquare / tileHex / tileTriangle of core/tiling.js) read from the
// corners of the cell: a square and a hexagon are shifted by v1 and v2, the triangle pattern is a rhombus (the cell and its point reflection on the next edge) shifted by v1 and v2.
// -> { N, bnd (Uint8Array: node on the edge), mask (edges a node is on), edges, area, classes: [{ node, copies: [[map, node]] }], pid (Int32Array, map * N + node: the id of the place of a node in a copy), pcls }
function _regRingGeometry(c, ids, grid) {
    const N = ids.length, P = ids.map(id => c.P.get(id)), cell = _regRingCell(grid.shape, grid.ordnung), hull = cell.poly, nh = hull.length, area = cell.area;
    const mask = new Uint8Array(N), bnd = new Uint8Array(N);
    for (let k = 0; k < N; k++) for (let i = 0; i < nh; i++) {
        if (Math.abs(P[k].x * cell.normals[i].x + P[k].y * cell.normals[i].y - cell.apothem) < REG_RING_TOL) { mask[k] |= 1 << i; bnd[k] = 1; }   // REG_RING_EDGE
    }
    let cx = 0, cy = 0, R = 0;
    for (const h of hull) { cx += h.x / nh; cy += h.y / nh; }
    for (const h of hull) R = Math.max(R, Math.hypot(h.x - cx, h.y - cy));
    const d = (a, b) => ({ x: hull[b].x - hull[a].x, y: hull[b].y - hull[a].y });
    let v1, v2, units = [{ dx: 0, dy: 0, flip: false }];
    if (nh === 4) { v1 = d(0, 1); v2 = d(0, 3); }
    else if (nh === 6) { v1 = d(0, 2); v2 = d(0, 4); }
    else { v1 = d(1, 2); v2 = d(0, 2); units.push({ dx: (2 / 3) * v2.x - (1 / 3) * v1.x, dy: (2 / 3) * v2.y - (1 / 3) * v1.y, flip: true }); }
    const det = v1.x * v2.y - v1.y * v2.x;
    // the copies of the cell that touch it: the cell itself first (map 0), the others whose centre is at most two circumradii away
    const maps = [{ x: cx, y: cy, flip: false }];
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const u of units) {
        if (i === 0 && j === 0 && !u.flip) continue;
        const x = cx + i * v1.x + j * v2.x + u.dx, y = cy + i * v1.y + j * v2.y + u.dy;
        if (Math.hypot(x - cx, y - cy) <= 2 * R + 1e-6) maps.push({ x, y, flip: u.flip });
    }
    const pidOf = new Map(), pid = new Int32Array(maps.length * N);
    maps.forEach((m, mi) => { for (let k = 0; k < N; k++) {
        const px = m.flip ? m.x - (P[k].x - cx) : m.x + (P[k].x - cx), py = m.flip ? m.y - (P[k].y - cy) : m.y + (P[k].y - cy), key = _regRingPos(px, py);
        let q = pidOf.get(key);
        if (q === undefined) { q = pidOf.size; pidOf.set(key, q); }
        pid[mi * N + k] = q;
    } });
    // the nodes of the edge, in classes (the same place modulo the vectors of the tiling), and where each class is found in the copies
    const at = new Map();   // place -> [[map, node]]
    for (let mi = 0; mi < maps.length; mi++) for (let k = 0; k < N; k++) if (bnd[k]) { const q = pid[mi * N + k]; if (!at.has(q)) at.set(q, []); at.get(q).push([mi, k]); }
    const by = new Map(), classes = [], cls = new Int32Array(N).fill(-1);
    for (let k = 0; k < N; k++) if (bnd[k]) {
        let s = ((P[k].x - cx) * v2.y - (P[k].y - cy) * v2.x) / det, t = (v1.x * (P[k].y - cy) - v1.y * (P[k].x - cx)) / det;
        s = Math.round((s - Math.floor(s + 1e-6)) * 1e6); t = Math.round((t - Math.floor(t + 1e-6)) * 1e6);
        const key = s + ',' + t;
        if (!by.has(key)) { by.set(key, classes.length); classes.push({ node: k, copies: at.get(pid[k]) }); }
        cls[k] = by.get(key);
    }
    return { N, bnd, mask, edges: nh, area, classes, cls, pid, maps: maps.length };
}
// the values of a pattern from its pieces (pairs of node indices, flat [a0, b0, a1, b1 ...]; the pieces of whole orbits):
//   touchesEdge  the pieces that touch the edge of the cell with an end or lie on it (a piece cannot cross it: the cell is convex)
//   openEnds     the nodes of the PERIODIC pattern where exactly one piece ends: a node inside the cell counts when one piece of the cell ends there; a node on the edge is the same place as its partners in the copies of the
//                cell around it and counts when exactly one distinct piece ends at that place in all of them (a line that goes on in the next cell is not open); nodes of one class (the same place modulo the vectors of the
//                tiling) count once. 0 = closed. Counted per cell (the triangle: per triangle).
function _regRingStats(g, pieces) {
    const N = g.N, adj = new Array(N);
    let touch = 0;
    for (let i = 0; i < pieces.length; i += 2) {
        const a = pieces[i], b = pieces[i + 1];
        (adj[a] || (adj[a] = [])).push(b); (adj[b] || (adj[b] = [])).push(a);
        if (g.bnd[a] || g.bnd[b]) touch++;   // REG_RING_TOUCH
    }
    let open = 0;
    for (let k = 0; k < N; k++) if (!g.bnd[k] && adj[k] && adj[k].length === 1) open++;
    for (const cl of g.classes) {
        const seen = new Set();
        for (const [mi, k] of cl.copies) { const a = adj[k]; if (a) for (const o of a) seen.add(g.pid[mi * N + o]); }   // REG_RING_COPIES: the pieces of the copies at this place, each place of the other end once
        if (seen.size === 1) open++;
    }
    return { openEnds: open, touchesEdge: touch };
}
// the ring data of a net: the elementary orbits of every entry of the main group, their length, their pieces. Steps (a generator): the worker runs them in slices, regRingEnsure at once.
function* _regRingSteps(grid, table, res) {
    const c = _regDupCtx(grid, table), ids = [...c.P.keys()], idx = new Map(ids.map((id, k) => [id, k]));
    const g = _regRingGeometry(c, ids, grid);
    yield 'ring';
    const main = res.main, E = new Array(main.length), seen = new Set();
    for (let i = 0; i < main.length; i++) {
        const t = main[i];
        if (c.table.byToken.get(formatLineKey(t.key)).index !== i) throw new Error('register: the entries of the main group are no longer in the order of the table');   // REG_RING_ORDER
        const out = [];
        for (const k of _regDupPieces(c, t, false)) { const e = c.table.byToken.get(k.slice(0, -2)).index; out.push(e); seen.add(e); }   // main group: 'token|0'
        E[i] = out.sort((a, b) => a - b);
        if ((i + 1) % REG_RING_CHUNK === 0) yield 'ring';
    }
    const len = new Float64Array(table.entries.length), pieces = new Array(table.entries.length);
    let n = 0;
    for (const e of seen) {
        const flat = [];
        let L = 0;
        for (const [a, b] of table.entries[e].pairs) {
            const A = c.P.get(a), B = c.P.get(b), ka = idx.get(a), kb = idx.get(b);
            L += Math.hypot(A.x - B.x, A.y - B.y) * ((g.mask[ka] & g.mask[kb]) ? 0.5 : 1);   // REG_RING_HALF: a piece on the edge belongs to two cells
            flat.push(ka, kb);
        }
        len[e] = L / g.area; pieces[e] = flat;
        if (++n % REG_RING_CHUNK === 0) yield 'ring';
    }
    const rank = new Int32Array(main.length), at = new Map(main.map((t, i) => [t, i]));
    let r = 0;
    for (const f of res.families) for (const t of f.main) rank[at.get(t)] = r++;   // the register order
    const fileIdx = new Map(main.map((t, i) => [t.file, i]));
    return { g, E, len, pieces, rank, fileIdx, elem: seen.size };
}
// the ring data of a net at once (the synchronous way: the tests, the answer without a worker)
function regRingEnsure(grid) {
    const res = _regBuild(grid);
    if (res.ring) return res.ring;
    const it = _regRingSteps(grid, getLineKeyTable(grid), res);
    let r = it.next();
    while (!r.done) r = it.next();
    res.ring = r.value;
    return res.ring;
}
function _regRingUnion(lists) {
    const s = new Set();
    for (const l of lists) for (const x of l) s.add(x);
    return [...s].sort((a, b) => a - b);
}
function _regRingValue(rd, ids) { let s = 0; for (const id of ids) s += rd.len[id]; return s; }   // in ascending order of the ids: equal pictures give the same number
// the centre as the indices of its orbits (sorted, no repeats) from `sel` (items: a token, the file of a single entry, { key } | { token } | { file }) or, without a sel, from `file` (an entry or a form of the main group
// of this net); null when it is no pattern of the net
function _regRingSel(grid, table, rd, file, sel) {
    const out = new Set();
    const one = it => {
        let tok = null;
        if (typeof it === 'string') { if (table.byToken.has(it)) tok = it; else if (rd.fileIdx.has(it)) return rd.fileIdx.get(it); }
        else if (it && typeof it === 'object') {
            if (typeof it.token === 'string') tok = it.token;
            else if (typeof it.file === 'string' && rd.fileIdx.has(it.file)) return rd.fileIdx.get(it.file);
            else if (it.key) { try { tok = formatLineKey(it.key); } catch (e) { return -1; } }
        }
        const e = tok ? table.byToken.get(tok) : null;
        return e ? e.index : -1;
    };
    if (Array.isArray(sel) && sel.length) { for (const it of sel) { const i = one(it); if (i < 0) return null; out.add(i); } }
    else if (typeof file === 'string') {
        if (rd.fileIdx.has(file)) out.add(rd.fileIdx.get(file));
        else {
            if (!regGate(file)) return null;
            const r = sigParseFile(file);
            if (!(r && r.ok && r.form.kind === 'main' && _regGridKey(r.form.grid) === _regGridKey(grid))) return null;
            for (const l of r.form.lines) { const e = table.byToken.get(l.token); if (!e) return null; out.add(e.index); }
        }
    } else return null;
    return out.size ? [...out].sort((a, b) => a - b) : null;
}
// the neighbours of a centre: [{ dir (-1 lighter, +1 denser), image (sorted elementary orbits), diff (the elementary orbits that changed), rep (the orbit that changed: the first of the spellings in the register order), n (spellings), value }]
function _regRingNeighbours(rd, T) {
    const E = rd.E, rank = rd.rank, inT = new Set(T), IS = _regRingUnion(T.map(t => E[t])), setIS = new Set(IS), by = new Map();
    const put = (key, dir, diff, o) => {
        let h = by.get(key);
        if (!h) { h = { dir, diff, rep: o, n: 0 }; by.set(key, h); }
        h.n++;
        if (rank[o] < rank[h.rep]) h.rep = o;   // REG_RING_REP: the first spelling in the register order
        return h;
    };
    for (let o = 0; o < E.length; o++) {
        if (inT.has(o)) continue;
        let D = null;
        for (const x of E[o]) if (!setIS.has(x)) (D || (D = [])).push(x);
        if (D) put('+' + D.join(','), 1, D, o);   // REG_RING_MERGE: the same new pieces = the same picture, one neighbour
    }
    if (T.length > 1) for (const t of T) {
        const img = _regRingUnion(T.filter(x => x !== t).map(x => E[x]));
        if (img.length === IS.length) continue;   // the same picture without this orbit
        const keep = new Set(img), R = IS.filter(x => !keep.has(x));
        put('-' + R.join(','), -1, R, t).image = img;
    }
    const out = [...by.values()];
    for (const h of out) { if (!h.image) h.image = _regRingUnion([IS, h.diff]); h.value = _regRingValue(rd, h.image); }
    return { IS, value: _regRingValue(rd, IS), list: out };
}
function _regRingOrbits(T, h) { return h.dir > 0 ? T.concat([h.rep]).sort((a, b) => a - b) : T.filter(x => x !== h.rep); }
function _regRingFlat(rd, ids) { const f = []; for (const id of ids) for (const x of rd.pieces[id]) f.push(x); return f; }
// one pattern as plain data: name (the decomposed spelling), file (its orbits as a form), the orbits, the value, openEnds, touchesEdge, the pairs to draw
function _regRingPattern(grid, table, rd, orbits, image) {
    const keys = image.map(id => table.entries[id].key), nm = regRingName(grid, keys), f = sigFormFromKeys(grid, orbits.map(i => table.entries[i].key)), st = _regRingStats(rd.g, _regRingFlat(rd, image));
    return {
        name: nm ? nm.file : null, nameDisplay: nm ? nm.display : null, file: f ? f.file : null, display: f ? f.display : null,
        orbits: orbits.map(i => table.entries[i].token), sel: orbits.map(i => ({ key: Object.assign({}, table.entries[i].key), h: 0 })),
        elem: image.length, value: _regRingValue(rd, image), openEnds: st.openEnds, touchesEdge: st.touchesEdge,
        conns: orbits.map(i => pairForLineKey(table, table.entries[i].key)),
    };
}
function _regRingItem(grid, table, rd, T, h, centre) {
    const o = _regRingPattern(grid, table, rd, _regRingOrbits(T, h), h.image);
    o.dir = h.dir > 0 ? 'denser' : 'lighter'; o.delta = o.value - centre.value; o.n = h.n;
    o.mark = { kind: h.dir > 0 ? 'add' : 'remove', tokens: h.diff.map(id => table.entries[id].token), conns: h.diff.map(id => pairForLineKey(table, table.entries[id].key)) };
    return o;
}
// the order of the closeness: the nearest in the Messwert first, a tie by the register order of the orbit that changed (rank = rd.rank)
const _regRingQ = v => Math.round(v * 1e9);
function _regRingSide(rd, list, dir) {
    return list.filter(h => h.dir === dir).sort((a, b) => dir * (_regRingQ(a.value) - _regRingQ(b.value)) || rd.rank[a.rep] - rd.rank[b.rep]);   // REG_RING_TIE
}
function _regRingBegin(spec, group, file, sel) {
    if (group !== 'main') return { ok: false, reason: 'group' };   // the main group only (323a)
    const grid = regNetSpec(spec.shape, spec.ordnung, spec.lage), table = getLineKeyTable(grid), rd = regRingEnsure(grid);
    _regCacheTouch(_regGridKey(grid));
    const T = _regRingSel(grid, table, rd, file, sel);
    if (!T) return { ok: false, reason: 'sel' };
    const nb = _regRingNeighbours(rd, T), centre = _regRingPattern(grid, table, rd, T, nb.IS);
    return { ok: true, grid, table, rd, T, nb, centre };
}
// task 323b: the values of all pictures of the net, sorted (one per picture: the entries with the same elementary orbits are one), made once per net (rd.vals) -> the position of a centre among them
function _regRingVals(rd) {
    if (rd.vals) return rd.vals;
    const seen = new Map();
    for (let i = 0; i < rd.E.length; i++) { const k = rd.E[i].join(','); if (!seen.has(k)) seen.set(k, _regRingQ(_regRingValue(rd, rd.E[i]))); }
    const all = [...seen.values()].sort((a, b) => a - b);
    let levels = 0;
    for (let i = 0; i < all.length; i++) if (i === 0 || all[i] !== all[i - 1]) levels++;
    rd.vals = { all, levels };
    return rd.vals;
}
function _regRingLow(a, x) { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < x) lo = m + 1; else hi = m; } return lo; }   // the first index with a[i] >= x
function _regRingPlace(rd, value) {   // { pictures, below (pictures with a smaller value), equal (the same value), levels (distinct values), min, max (as numbers, 1e-9 steps) }
    const v = _regRingVals(rd), c = _regRingQ(value), lo = _regRingLow(v.all, c), hi = _regRingLow(v.all, c + 1);
    return { pictures: v.all.length, below: lo, equal: hi - lo, levels: v.levels, min: v.all.length ? v.all[0] / 1e9 : 0, max: v.all.length ? v.all[v.all.length - 1] / 1e9 : 0 };
}
// the ring of a centre: the centre, up to 2 * REG_RING_SIDE neighbours (the nearest lighter and the nearest denser, the other side fills up, a small net gives fewer), the number of all neighbours.
// task 323b: pos = the place of the centre among all pictures of the net (the strip of the Formorgel)
function _regRingTake(L, D) {
    const S = REG_RING_SIDE;
    return { takeL: Math.min(L.length, S + Math.max(0, S - D.length)), takeD: Math.min(D.length, S + Math.max(0, S - L.length)) };   // REG_RING_SIDES
}
function regRingPlain(spec, group, file, sel) {
    const b = _regRingBegin(spec, group, file, sel);
    if (!b.ok) return b;
    const L = _regRingSide(b.rd, b.nb.list, -1), D = _regRingSide(b.rd, b.nb.list, 1), { takeL, takeD } = _regRingTake(L, D);
    const ring = L.slice(0, takeL).concat(D.slice(0, takeD)).map(h => _regRingItem(b.grid, b.table, b.rd, b.T, h, b.centre));
    ring.forEach((o, i) => { o.rank = o.dir === 'lighter' ? i + 1 : i - takeL + 1; });
    return { ok: true, key: _regGridKey(b.grid), group: 'main', centre: b.centre, ring, total: b.nb.list.length, lighter: L.length, denser: D.length, pageSize: REG_RING_PAGE, pageCount: Math.max(1, Math.ceil(b.nb.list.length / REG_RING_PAGE)), pos: _regRingPlace(b.rd, b.centre.value) };
}
// one page of the list of ALL neighbours: from the lightest to the densest Messwert, a tie by the register order of the orbit that changed. Every neighbour is on exactly one page.
// task 323b: with side = 'lighter' | 'denser' the list of that side only, the nearest first (the order of the ring), WITHOUT the neighbours the ring shows (the "Further lighter / denser" of the Formorgel)
function regRingListPlain(spec, group, file, sel, page, side, opts) {
    if (opts && opts.mode === 'add') return _regOrganPage(spec, group, file, sel, page, opts);   // task 323c
    const b = _regRingBegin(spec, group, file, sel);
    if (!b.ok) return b;
    let all;
    if (side === 'lighter' || side === 'denser') {
        const L = _regRingSide(b.rd, b.nb.list, -1), D = _regRingSide(b.rd, b.nb.list, 1), { takeL, takeD } = _regRingTake(L, D);
        all = side === 'lighter' ? L.slice(takeL) : D.slice(takeD);
    } else all = b.nb.list.slice().sort((x, y) => _regRingQ(x.value) - _regRingQ(y.value) || b.rd.rank[x.rep] - b.rd.rank[y.rep]);
    const count = Math.max(1, Math.ceil(all.length / REG_RING_PAGE)), p = Math.min(Math.max(0, page | 0), count - 1);
    const items = all.slice(p * REG_RING_PAGE, (p + 1) * REG_RING_PAGE).map(h => _regRingItem(b.grid, b.table, b.rd, b.T, h, b.centre));
    const out = { ok: true, key: _regGridKey(b.grid), group: 'main', page: p, pageCount: count, pageSize: REG_RING_PAGE, total: all.length, items };
    if (side === 'lighter' || side === 'denser') out.side = side;
    return out;
}


// ---- task 323c: the Form organ as a tool to combine. The candidates of a centre = its "add" neighbours (one whole register orbit more, the same picture = one candidate), filtered by the criteria and in an
// internal order, page by page: ringList with opts { mode: 'add', filter: { closed, edge, centreDense, centreOpen } }. Without opts nothing changes (323a / 323b).
//   closed       openEnds of the RESULT (centre + the orbit) = 0
//   edge         the ADDED line (the elementary orbits of the result that the centre does not have) has a piece that touches the edge of the cell or lies on it
//   centreDense  qMid of the result > REG_ORGAN_DENSE;   centreOpen  qMid < REG_ORGAN_OPEN (the two exclude each other: both = no candidate)
//   qMid = (length inside the inner cell, half as large and similar to the cell, / all length) / (1/4). Per elementary orbit once (rd.qm), a pattern sums them up. A line exactly on the border of the inner cell
//   counts half (the mean of a slightly smaller and a slightly larger inner cell), a piece on the edge of the cell counts half in the total (REG_RING_HALF); an overlap counts once (elementary orbits are sets).
//   internal order (never shown): closed first, then the added line touches the edge, then the Messwert ascending, a tie by the register order of the orbit that was added (REG_ORGAN_ORDER)
const REG_ORGAN_PAGE = 48;     // candidates of one page
const REG_ORGAN_DENSE = 1.2, REG_ORGAN_OPEN = 0.5;   // the thresholds of qMid (report 324, section 5)
const REG_ORGAN_INNER = 0.5, REG_ORGAN_EPS = 1e-7;
function _regOrganClip(A, B, poly) {   // the length of the segment AB inside a convex polygon (counter-clockwise), Cyrus-Beck
    let t0 = 0, t1 = 1; const dx = B.x - A.x, dy = B.y - A.y;
    for (let i = 0; i < poly.length; i++) {
        const P0 = poly[i], P1 = poly[(i + 1) % poly.length], nx = -(P1.y - P0.y), ny = P1.x - P0.x;
        const num = nx * (A.x - P0.x) + ny * (A.y - P0.y), den = nx * dx + ny * dy;
        if (Math.abs(den) < 1e-15) { if (num < 0) return 0; continue; }
        const t = -num / den; if (den > 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
        if (t0 > t1) return 0;
    }
    return (t1 - t0) * Math.hypot(dx, dy);
}
// rd.qm = { inner, tot } per elementary orbit (Float64Array, by the index of the table): made once per net, when the first candidate list is asked for (never part of the build or of the decomposition)
function _regOrganInner(grid, table, rd) {
    if (rd.qm) return rd.qm;
    const P = table._pts, ids = [...P.keys()], cell = _regRingCell(grid.shape, grid.ordnung), n = table.entries.length, inner = new Float64Array(n), tot = new Float64Array(n);
    let cx = 0, cy = 0;
    for (const c of cell.poly) { cx += c.x / cell.poly.length; cy += c.y / cell.poly.length; }
    const scaled = f => cell.poly.map(c => ({ x: cx + (c.x - cx) * f, y: cy + (c.y - cy) * f })), lo = scaled(REG_ORGAN_INNER - REG_ORGAN_EPS), hi = scaled(REG_ORGAN_INNER + REG_ORGAN_EPS);
    for (let e = 0; e < n; e++) {
        const pr = rd.pieces[e];
        if (!pr) continue;
        for (let i = 0; i < pr.length; i += 2) {
            const A = P.get(ids[pr[i]]), B = P.get(ids[pr[i + 1]]);
            inner[e] += (_regOrganClip(A, B, lo) + _regOrganClip(A, B, hi)) / 2;
            tot[e] += Math.hypot(A.x - B.x, A.y - B.y) * ((rd.g.mask[pr[i]] & rd.g.mask[pr[i + 1]]) ? 0.5 : 1);
        }
    }
    rd.qm = { inner, tot };
    return rd.qm;
}
function _regOrganQ(qm, image) { let a = 0, b = 0; for (const e of image) { a += qm.inner[e]; b += qm.tot[e]; } return b > 1e-12 ? (a / b) / 0.25 : 0; }
function _regOrganTouch(rd, ids) { for (const id of ids) { const pr = rd.pieces[id]; for (let i = 0; i < pr.length; i++) if (rd.g.bnd[pr[i]]) return true; } return false; }
// the sorted list of ALL candidates of a centre (one entry per picture), made once per centre: { key, T, centre, list: [{ h, closed, edge, q, v, r }] }
function _regOrganMemo(grid, table, rd, T) {
    const key = T.join(',');
    if (rd.addMemo && rd.addMemo.key === key) return rd.addMemo;
    const nb = _regRingNeighbours(rd, T), qm = _regOrganInner(grid, table, rd), list = [];
    for (const h of nb.list) {
        if (h.dir < 0) continue;
        const st = _regRingStats(rd.g, _regRingFlat(rd, h.image));
        list.push({ h, closed: st.openEnds === 0, edge: _regOrganTouch(rd, h.diff), q: _regOrganQ(qm, h.image), v: _regRingQ(h.value), r: rd.rank[h.rep] });
    }
    list.sort((a, b) => (b.closed - a.closed) || (b.edge - a.edge) || (a.v - b.v) || (a.r - b.r));   // REG_ORGAN_ORDER
    rd.addMemo = { key, T, centre: _regRingPattern(grid, table, rd, T, nb.IS), list, filtered: null };
    return rd.addMemo;
}
function _regOrganFilter(list, f) {
    if (!f || !(f.closed || f.edge || f.centreDense || f.centreOpen)) return list;
    return list.filter(x => (!f.closed || x.closed) && (!f.edge || x.edge) && (!f.centreDense || x.q > REG_ORGAN_DENSE) && (!f.centreOpen || x.q < REG_ORGAN_OPEN));
}

// ---- task 323d: criteria about the ADDED line (round 2). A candidate is one A = the elementary orbits it brings; the added line is one SPELLING of it (a register orbit that is not a building block and brings exactly A).
//   family    a spelling has the same family (z1 AND z2, whole numbers of the line table) as a building block
//   node      a spelling shares at least one node number (z1 or z2) with a building block
//   parallel  a spelling has a line (a pair of its table entry, whole, not cut) that runs parallel and NOT collinear to a line of a building block, the length ratio 1:2 or 2:3 (either way; 1:1 does not count)
//   turn      the swing of a spelling is the swing of the building blocks (the majority of those that swing; an equal number or none that swing: either way, as long as it swings). The swing of an entry is the SIGN of the cross product
//             (the end nearer the centre x the other end) of its lines in the wedge (the half-sector +1 of mainGroupSectorType: rotations join them, so one sign); no line there, mixed signs, equal distances or a line through the centre: 0 (does not swing)
//             The main group holds every picture with its mirror image, so 'all lines swing the same way' is never true: the wedge is what one sees as ONE swing (report 323d, 1.4)
// A criterion holds when ONE spelling holds it; with several line criteria on, the SAME spelling must hold all of them. That spelling is the added orbit of the tile (name, add, studio link).
// All data is lazy: rd.lk (per table entry, once per net) and memo.sp (the spellings of a centre) are made only when a line criterion is on. The order of the list and the memo key do not change.
const REG_ORGAN_LINE_KEYS = ['family', 'node', 'parallel', 'turn'];
const REG_ORGAN_RATIOS = [4, 2.25];   // the ratios of the squared lengths: 1:2 and 2:3 (a ratio of 1 is left out)
const REG_ORGAN_CLUSTER = 1e-7;       // directions (rad) and offsets closer than this are the same class (the lattice has none closer than 1e-3; measured: 1e-6 and 1e-9 give the same classes)
const REG_ORGAN_FAM = 65536;   // z1 * REG_ORGAN_FAM + z2: node numbers are whole numbers far below this
function _regOrganLK(table, rd) {
    if (rd.lk) return rd.lk;
    const n = table.entries.length, z1 = new Int32Array(n), z2 = new Int32Array(n);
    for (let e = 0; e < n; e++) { z1[e] = table.entries[e].key.z1; z2[e] = table.entries[e].key.z2; }
    rd.lk = { z1, z2 };
    return rd.lk;
}
// rd.lkp (lazy, on the first parallel criterion): per table entry the classes of the directions and of the offsets of its lines (the same line = the same pair of classes), and the squared length
function _regOrganPar(table, rd) {
    if (rd.lkp) return rd.lkp;
    const P = table._pts, n = table.entries.length, rawA = new Array(n), rawO = new Array(n), len2 = new Float64Array(n), ka = new Map(), ko = new Map();
    for (let e = 0; e < n; e++) {
        const prs = table.entries[e].pairs, fa = new Float64Array(prs.length), fo = new Float64Array(prs.length);
        for (let i = 0; i < prs.length; i++) {
            const A = P.get(prs[i][0]), B = P.get(prs[i][1]);
            let ang = Math.atan2(B.y - A.y, B.x - A.x);
            if (ang < 0) ang += Math.PI;
            if (ang > Math.PI - 1e-9) ang -= Math.PI;   // one direction (mod pi), the range (-1e-9, pi - 1e-9): a direction of 0 and of pi - 1e-12 are one class
            fa[i] = ang; fo[i] = -Math.sin(ang) * A.x + Math.cos(ang) * A.y;
            ka.set(Math.round(ang * 1e9), 1); ko.set(Math.round(fo[i] * 1e9), 1);
            if (i === 0) len2[e] = (A.x - B.x) ** 2 + (A.y - B.y) ** 2;   // all lines of an orbit are equally long (isometries)
        }
        rawA[e] = fa; rawO[e] = fo;
    }
    const cluster = m => { const keys = [...m.keys()].sort((a, b) => a - b), id = new Map(); let c = -1, prev = -Infinity; for (const k of keys) { if (k - prev > REG_ORGAN_CLUSTER * 1e9) c++; id.set(k, c); prev = k; } return id; };
    const ca = cluster(ka), co = cluster(ko), dirs = new Array(n);
    for (let e = 0; e < n; e++) {
        const seen = new Set(), out = [];
        for (let i = 0; i < rawA[e].length; i++) { const d = ca.get(Math.round(rawA[e][i] * 1e9)), o = co.get(Math.round(rawO[e][i] * 1e9)), k = d * 1048576 + o; if (!seen.has(k)) { seen.add(k); out.push(d, o); } }
        dirs[e] = Int32Array.from(out);
    }
    rd.lkp = { dirs, len2 };
    return rd.lkp;
}
// rd.lkt (lazy, on the first turn criterion): per table entry the swing in the wedge, -1 / 0 / +1
function _regOrganTurn(table, rd) {
    if (rd.lkt) return rd.lkt;
    const P = table._pts, shape = table.grid.shape, n = table.entries.length, wedge = new Int8Array(n);
    for (let e = 0; e < n; e++) {
        let seen = 0, w = 0;   // seen: bit 1 = a plus, 2 = a minus, 4 = a zero
        for (const [a, b] of table.entries[e].pairs) {
            const A = P.get(a), B = P.get(b);
            if (mainGroupSectorType(shape, (A.x + B.x) / 2, (A.y + B.y) / 2) !== 1) continue;
            const ra = Math.hypot(A.x, A.y), rb = Math.hypot(B.x, B.y);
            let s = 0;
            if (Math.abs(ra - rb) > 1e-9) { const I = ra < rb ? A : B, O = ra < rb ? B : A, c = I.x * O.y - I.y * O.x; s = Math.abs(c) < 1e-9 ? 0 : (c > 0 ? 1 : -1); }
            seen |= s > 0 ? 1 : s < 0 ? 2 : 4;
        }
        wedge[e] = seen === 1 ? 1 : seen === 2 ? -1 : 0;
    }
    rd.lkt = wedge;
    return wedge;
}
const _regOrganRatio = (a, b) => { const r = a > b ? a / b : b / a; return REG_ORGAN_RATIOS.some(q => Math.abs(r - q) < q * 1e-9); };
const _regOrganDk = h => h.dk || (h.dk = h.diff.map(x => x + ',').join(''));
// memo.sp: the key of A -> the spellings (register orbits, in the register order)
function _regOrganSpell(rd, memo) {
    if (memo.sp) return memo.sp;
    const E = rd.E, inT = new Set(memo.T), IS = new Set(_regRingUnion(memo.T.map(t => E[t]))), by = new Map();
    for (let o = 0; o < E.length; o++) {
        if (inT.has(o)) continue;
        let k = '';
        for (const x of E[o]) if (!IS.has(x)) k += x + ',';
        if (!k) continue;
        const l = by.get(k);
        if (l) l.push(o); else by.set(k, [o]);
    }
    for (const l of by.values()) if (l.length > 1) l.sort((a, b) => rd.rank[a] - rd.rank[b]);
    memo.sp = by;
    return by;
}
// the tests of the pressed line criteria: functions of a spelling (a register orbit)
function _regOrganLineTests(table, rd, T, on) {
    const lk = _regOrganLK(table, rd), tests = [];
    if (on.includes('family')) { const fam = new Set(T.map(t => lk.z1[t] * REG_ORGAN_FAM + lk.z2[t])); tests.push(o => fam.has(lk.z1[o] * REG_ORGAN_FAM + lk.z2[o])); }
    if (on.includes('node')) { const num = new Set(); for (const t of T) { num.add(lk.z1[t]); num.add(lk.z2[t]); } tests.push(o => num.has(lk.z1[o]) || num.has(lk.z2[o])); }
    if (on.includes('parallel')) {
        const pr = _regOrganPar(table, rd), idx = new Map();   // the lines of the building blocks by direction class: [squared length, offset class, ...]
        for (const t of T) { const L = pr.dirs[t]; for (let i = 0; i < L.length; i += 2) { let a = idx.get(L[i]); if (!a) idx.set(L[i], a = []); a.push(pr.len2[t], L[i + 1]); } }
        tests.push(o => { const L = pr.dirs[o]; for (let i = 0; i < L.length; i += 2) { const a = idx.get(L[i]); if (a) for (let j = 0; j < a.length; j += 2) if (a[j + 1] !== L[i + 1] && _regOrganRatio(pr.len2[o], a[j])) return true; } return false; });
    }
    if (on.includes('turn')) {
        const wedge = _regOrganTurn(table, rd);
        let p = 0, q = 0;
        for (const t of T) { if (wedge[t] > 0) p++; else if (wedge[t] < 0) q++; }
        const tau = Math.sign(p - q);   // the majority of the blocks that swing; 0 = none or an equal number: either way
        tests.push(tau ? o => wedge[o] === tau : o => wedge[o] !== 0);
    }
    return tests;
}
// -> { list, pick }: pick[i] = the spelling that holds every pressed line criterion for list[i] (null without a line criterion: the tile keeps the first spelling in the register order)
function _regOrganLineFilter(table, rd, memo, list, f) {
    const on = REG_ORGAN_LINE_KEYS.filter(k => f && f[k]);
    if (!on.length) return { list, pick: null };
    const tests = _regOrganLineTests(table, rd, memo.T, on), sp = _regOrganSpell(rd, memo), out = [], pick = [];
    for (const x of list) {
        const S = sp.get(_regOrganDk(x.h)) || [x.h.rep];
        let hit = -1;
        for (const o of S) { let ok = true; for (const t of tests) if (!t(o)) { ok = false; break; } if (ok) { hit = o; break; } }
        if (hit >= 0) { out.push(x); pick.push(hit); }
    }
    return { list: out, pick };
}
function _regOrganPage(spec, group, file, sel, page, opts) {
    if (group !== 'main') return { ok: false, reason: 'group' };
    const grid = regNetSpec(spec.shape, spec.ordnung, spec.lage), table = getLineKeyTable(grid), rd = regRingEnsure(grid);
    _regCacheTouch(_regGridKey(grid));
    const T = _regRingSel(grid, table, rd, file, sel);
    if (!T) return { ok: false, reason: 'sel' };
    const memo = _regOrganMemo(grid, table, rd, T), f = opts && opts.filter || null, fk = f ? [!!f.closed, !!f.edge, !!f.centreDense, !!f.centreOpen].concat(REG_ORGAN_LINE_KEYS.map(k => !!f[k])).join() : '';
    if (!memo.filtered || memo.filtered.key !== fk) memo.filtered = Object.assign({ key: fk }, _regOrganLineFilter(table, rd, memo, _regOrganFilter(memo.list, f), f));
    const all = memo.filtered.list, pick = memo.filtered.pick, count = Math.max(1, Math.ceil(all.length / REG_ORGAN_PAGE)), p = Math.min(Math.max(0, page | 0), count - 1);
    const items = all.slice(p * REG_ORGAN_PAGE, (p + 1) * REG_ORGAN_PAGE).map((x, j) => {
        const sp = pick ? pick[p * REG_ORGAN_PAGE + j] : -1, h = sp >= 0 && sp !== x.h.rep ? Object.assign({}, x.h, { rep: sp }) : x.h;   // the tile is the spelling that holds the criteria
        const o = _regRingItem(grid, table, rd, T, h, memo.centre); o.add = table.entries[h.rep].token; o.qMid = x.q; return o;   // add = the orbit that comes in (the name of the candidate)
    });
    return { ok: true, key: _regGridKey(grid), group: 'main', mode: 'add', page: p, pageCount: count, pageSize: REG_ORGAN_PAGE, total: all.length, totalAll: memo.list.length, items, centre: memo.centre };
}

// =====================================================================================================================================================================
// View (task 304, P6a part 1): the register view of gallery.html. Everything above this line is the data part (task 303) and stays as it is.
// DOM + the render shim of gallery-render.js (centroid, nodes, symmetryMode, svgPathCollector ... are the shim's globals) + core/tiling.js drawShapeCell.
// Names: the net code is core/orbits.js gridCodeFor ("4q1"); the shape words are the studio's (ui-i18n.js shape.*, en); "order" / "position" are the terms of core/glossary.js.
// No data-i18n on this page (tools/ui/test-i18n.js): English only.
// =====================================================================================================================================================================

const REG_SHAPES = [['triangle', 'Triangle'], ['square', 'Square'], ['hex', 'Hexagon']];   // the order of the studio's shape buttons
const REG_ORDERS = [1, 2, 3, 4, 5, 6];   // the 36 nets of regNetSpecs (the fixed set of the tests); since task 319d the register shows every order up to gridMaxOrdnung (12 / 12 / 12, position 2: 12 / 12 / 9)
const REG_LAGEN = [1, 2];
const REG_TILE_SIZE_FACTOR = 1.3;     // = CATALOG_SHAPE_SIZE_FACTOR of gallery-render.js: the same mesh size as the catalog thumbnails
const REG_TILE_CANVAS = 300;          // = CATALOG_CANVAS_SIZE
const REG_ROT_MODE = 'rotation6';     // what the studio's pasteForm uses for a pure rotation form (every shape)
const REG_PAGE_DESKTOP = 48, REG_PAGE_TABLET = 36, REG_PAGE_PHONE = 24;   // whole families per page, at most this many tiles (a family has at most 24)
const REG_LENGTHS = ['short', 'medium', 'long'];
// task 313a: the tile size (small / medium / large). The page length is columns x rows of the device: the rows stay as they were (desktop 7, tablet 9, phone 12), the columns follow the size
// (gallery.html: minimum widths 104 / 144 / 176 px; phone 3 / 2 / 1 columns). 'm' is the page size of every task before 313a.
const REG_SIZES = ['s', 'm', 'l'];
const REG_SIZE_WORDS = { s: 'Small', m: 'Medium', l: 'Large' };
const REG_PAGE_BY_SIZE = { desktop: { s: 63, m: REG_PAGE_DESKTOP, l: 35 }, tablet: { s: 48, m: REG_PAGE_TABLET, l: 27 }, phone: { s: 36, m: REG_PAGE_PHONE, l: 12 } };
const REG_SIZE_KEY = 'wof-register-size', REG_SIZE_RAW_MAX = 64;   // localStorage: { v: 1, size: 's' | 'm' | 'l' } and nothing else; a longer text is not parsed

const regState = { shape: 'square', order: 4, lage: 1, group: 'main', mirrorEqual: false, onePerPicture: false, oneDirection: false, lengths: [], page: 0, mesh: false, size: 'm' };   // task 320c: onePerPicture / oneDirection are filters like mirrorEqual: off at the start, never stored (no key, not in the session or export)   // start net 4q1; the mesh edge is OFF at the start (it is drawn only while on)
const _REG_NETS = new Map();          // net key -> { spec, grid (buildGrid result), table }
let _regTileSeq = 0;                  // unique ids of the <symbol>s of one page
// task 319g: the family mark stands above the first tile in a narrow track of its own (subgrid) or, without subgrid, as a chip in the tile; the CSS follows the class reg-nosub of the list only (tests force it)
let _regNoSub = !(typeof CSS === 'object' && CSS && typeof CSS.supports === 'function' && CSS.supports('grid-template-rows', 'subgrid'));
let _regAnchor = null;                // { z1, z2 } of the first family of the shown page (kept when the page size changes)

function regNetSpec(shape, order, lage) { return { shape: shape, ordnung: order, lage: lage === 2 ? 2 : 1 }; }
function regShapeWord(shape) { for (const s of REG_SHAPES) if (s[0] === shape) return s[1]; return shape; }
function regNetLabel(spec) { return regShapeWord(spec.shape) + ' · order ' + spec.ordnung + ' · position ' + spec.lage; }
function regNetCode(spec) { return gridCodeFor(spec); }
function regNetSpecs() {   // the 36 nets: shape x order 1..6 x position 1/2
    const out = [];
    for (const s of REG_SHAPES) for (const o of REG_ORDERS) for (const l of REG_LAGEN) out.push(regNetSpec(s[0], o, l));
    return out;
}
function regPageSizeForWidth(w, size) {
    const t = REG_PAGE_BY_SIZE[w >= 1024 ? 'desktop' : w >= 768 ? 'tablet' : 'phone'], z = REG_SIZES.indexOf(size) >= 0 ? size : regState.size;
    return t[REG_SIZES.indexOf(z) >= 0 ? z : 'm'];
}
function regPageSize() { return regPageSizeForWidth(typeof window !== 'undefined' && typeof window.innerWidth === 'number' ? window.innerWidth : 1280); }

function _regNet(spec) {   // built once per net, on demand: the nodes of the tiles only (task 319d: no line-key table here, the tiles carry their pairs)
    const k = _regGridKey(spec);
    if (!_REG_NETS.has(k)) {
        const v = validateGridSpec(spec, { enforceMax: true });
        if (!v.ok) throw new Error('register: ' + v.error);
        _REG_NETS.set(k, { spec: spec, grid: buildGrid(spec, { sizeFactor: REG_TILE_SIZE_FACTOR, canvasW: REG_TILE_CANVAS, canvasH: REG_TILE_CANVAS }) });
    }
    const net = _REG_NETS.get(k);
    _regCacheTouch(k);
    return net;
}

// ---- tile geometry: the centres of the copies of the mesh (the vectors of tileSquare / tileHex / tileTriangle of core/tiling.js, read from buildGrid().outerCorners) ----------
// -> { cells: [{ x, y, flip }] (flip = turned by 180 degrees, triangle only), mesh: path data of the mesh outlines, box: [x, y, w, h] }
function regTileLayout(shape, grid) {
    const c = grid.centroid, oc = grid.outerCorners, cells = [];
    const add = (x, y, flip) => cells.push({ x: x, y: y, flip: !!flip });
    if (shape === 'square') {            // 3 x 3; v1 = c1 - c0, v2 = c3 - c0 (tileSquare)
        const v1 = { x: oc[1].x - oc[0].x, y: oc[1].y - oc[0].y }, v2 = { x: oc[3].x - oc[0].x, y: oc[3].y - oc[0].y };
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) add(c.x + i * v1.x + j * v2.x, c.y + i * v1.y + j * v2.y, false);
    } else if (shape === 'hex') {        // the middle hexagon and the ring of 6; v1 = c2 - c0, v2 = c4 - c0 (tileHex)
        const v1 = { x: oc[2].x - oc[0].x, y: oc[2].y - oc[0].y }, v2 = { x: oc[4].x - oc[0].x, y: oc[4].y - oc[0].y };
        add(c.x, c.y, false);
        for (const u of [[1, 0], [-1, 0], [0, 1], [0, -1], [-1, 1], [1, -1]]) add(c.x + u[0] * v1.x + u[1] * v2.x, c.y + u[0] * v1.y + u[1] * v2.y, false);
    } else {                             // rhombi in rows of 3, 2, 3 = 8 up + 8 down triangles; v1 = C - B, v2 = C - A, the down triangle at (2/3)v2 - (1/3)v1 (tileTriangle)
        const A = oc[0], B = oc[1], C = oc[2], v1 = { x: C.x - B.x, y: C.y - B.y }, v2 = { x: C.x - A.x, y: C.y - A.y };
        const dx = (2 / 3) * v2.x - (1 / 3) * v1.x, dy = (2 / 3) * v2.y - (1 / 3) * v1.y;
        // rows of 3, 2, 3 rhombi (task 305): a row step is half a base length to the right in x, so a row of n places starts at (3 - n) / 2 - j / 2 base lengths: whole lattice places, all row centres equal (mirror symmetric)
        const rowLen = [3, 2, 3];
        for (let j = 0; j <= 2; j++) for (let i = 0; i < rowLen[j]; i++) {
            const ii = i + Math.round((3 - rowLen[j]) / 2 - j / 2), ux = c.x + ii * v1.x + j * v2.x, uy = c.y + ii * v1.y + j * v2.y;
            add(ux, uy, false);
            add(ux + dx, uy + dy, true);
        }
    }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, mesh = '';
    for (const cell of cells) {
        mesh += 'M';
        oc.forEach((p, n) => {
            const px = cell.flip ? cell.x - (p.x - c.x) : cell.x + (p.x - c.x), py = cell.flip ? cell.y - (p.y - c.y) : cell.y + (p.y - c.y);
            x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py);
            mesh += (n ? ' L' : '') + _regNum(px) + ' ' + _regNum(py);
        });
        mesh += ' Z ';
    }
    const pad = 0.015 * Math.max(x1 - x0, y1 - y0);
    return { cells: cells, mesh: mesh.trim(), box: [x0 - pad, y0 - pad, (x1 - x0) + 2 * pad, (y1 - y0) + 2 * pad] };
}

function _regNum(v) { const r = Math.round(v * 100) / 100; return String(Object.is(r, -0) ? 0 : r); }
function _regRound(d) { return String(d).replace(/-?\d+\.\d+/g, m => _regNum(+m)); }

// the connections (node id pairs) of an entry: a main form = the representative pair of its line key; a rotation form = the pairs of sigParseFile (they carry the hand)
function _regConns(spec, entry, rotation) {
    if (!rotation && !entry.multi) return [pairForLineKey(getLineKeyTable(spec), entry.key)];
    const r = sigParseFile(entry.file);
    if (!r.ok || !Array.isArray(r.connections) || r.connections.length === 0) throw new Error('register: no pairs for ' + entry.file);
    return r.connections;
}
// task 319d: an entry of a page (regViewPage) or the bar (regSelPlain) carries its pairs (conns), computed where the tables are (the worker); without them they are computed here
function _regConnections(net, entry, rotation) {
    if (Array.isArray(entry.conns) && entry.conns.length) return entry.conns;
    return _regConns(net.spec, entry, rotation);
}

// One tile as an SVG string: ONE mesh as a <symbol> (drawShapeCell, collected as path data), then <use> per copy (9 / 18 / 7). Lines only, no fill.
function regTileSVG(net, entry, rotation, mesh, idPrefix) {
    if (mesh === undefined) mesh = regState.mesh;
    const spec = net.spec, g = net.grid, mode = rotation ? REG_ROT_MODE : CATALOG_MODE;
    centroid = g.centroid; outerCorners = g.outerCorners; currentShape = spec.shape; nodes = g.nodes; symmetryMode = mode;
    width = REG_TILE_CANVAS; height = REG_TILE_CANVAS; additionalLayers = [];
    const conns = _regConnections(net, entry, rotation);
    let d = '';
    svgPathCollector = [];
    try { drawShapeCell(conns, g.centroid, false, g.nodes, 0, undefined, spec.shape, mode); d = svgPathCollector.map(_regRound).join(' '); } finally { svgPathCollector = null; }
    const lay = net.layout || (net.layout = regTileLayout(spec.shape, g)), id = (idPrefix || 'rm') + (++_regTileSeq), c = g.centroid;
    let uses = '';
    for (const cell of lay.cells) {
        const tf = cell.flip ? 'translate(' + _regNum(cell.x) + ' ' + _regNum(cell.y) + ') rotate(180) translate(' + _regNum(-c.x) + ' ' + _regNum(-c.y) + ')' : 'translate(' + _regNum(cell.x - c.x) + ' ' + _regNum(cell.y - c.y) + ')';
        uses += '<use href="#' + id + '" transform="' + tf + '"/>';
    }
    return '<svg class="reg-tile-svg" xmlns="http://www.w3.org/2000/svg" viewBox="' + lay.box.map(_regNum).join(' ') + '" aria-hidden="true" focusable="false">' +
        (mesh ? '<path class="reg-mesh" d="' + lay.mesh + '" fill="none" stroke="#d4d4d4" stroke-width="1" vector-effect="non-scaling-stroke"/>' : '') +
        '<symbol id="' + id + '" overflow="visible"><path d="' + d + '" fill="none" stroke="#000" stroke-width="1.5" stroke-linecap="round" vector-effect="non-scaling-stroke"/></symbol>' + uses + '</svg>';
}

// ---- the list: families, filters, pages (pure, no DOM) ------------------------------------------------------------------------------------------------------------
function regFamilyLabel(f) { return 'Family ' + lkFamilyName(f.z1, f.z2); }
// task 320c: state.hides (optional, made by regViewPage) is the predicate of the two filters that need the classes of the same picture or the hand: true = the entry is not shown
function regKeepEntry(e, state) { return !(state.hides && state.hides(e)) && (!state.mirrorEqual || e.achiral) && (state.lengths.length === 0 || state.lengths.indexOf(e.length) >= 0); }
// "One per picture": only the anchor of a class stays (the other spellings of a picture are hidden); "One direction": in the rotation forms only the rotation form stays, its mirror form (h < 0) is hidden.
// The mirror class of an anchor has the mirror image of the anchor as its anchor (320a pins it), so a pair falls away together. Needs the classes of the net (res.dup): without them "One per picture" does nothing (returns null).
function _regHides(res, st) {
    const rot = st.group === 'rotation', cm = res.dup ? (rot ? res.dup.rot : res.dup.main) : null;
    const one = !!(st.onePerPicture && cm), dir = !!(st.oneDirection && rot);   // REG_DIR_ROT: "One direction" is for the rotation forms only
    if (!one && !dir) return null;
    return e => { if (one) { const c = cm.get(e.file); if (c && c.anchor !== e.file) return true; } return dir && e.h < 0; };   // REG_ONE_ANCHOR / REG_DIR_MIRROR
}
// -> [{ z1, z2, main: [..] } | { z1, z2, dreh: [..], spiegel: [..] }] in the order of regFamilies, families without a hit left out
function regViewFamilies(spec, state) {
    const out = [];
    for (const f of regFamilies(spec)) {
        if (state.group === 'main') { const main = f.main.filter(e => regKeepEntry(e, state)); if (main.length) out.push({ z1: f.z1, z2: f.z2, main: main }); }
        else { const dreh = f.drehlinge.filter(e => regKeepEntry(e, state)), spiegel = f.spiegelinge.filter(e => regKeepEntry(e, state)); if (dreh.length || spiegel.length) out.push({ z1: f.z1, z2: f.z2, dreh: dreh, spiegel: spiegel }); }
    }
    return out;
}
function regFamilySize(f) { return f.main ? f.main.length : f.dreh.length + f.spiegel.length; }
function regCountForms(fams) { return fams.reduce((n, f) => n + regFamilySize(f), 0); }
// whole families per page, never more than `size` tiles (a family larger than `size` stands alone)
function regPaginate(fams, size) {
    const pages = [];
    let cur = [], n = 0;
    for (const f of fams) {
        const s = regFamilySize(f);
        if (cur.length && n + s > size) { pages.push(cur); cur = []; n = 0; }
        cur.push(f); n += s;
    }
    if (cur.length) pages.push(cur);
    return pages;
}

// ---- task 319d: what the view asks for, as plain data (the same functions answer in the worker and, without it, here) -----------------------------------------------
// regViewPage(req) -> one page: { key, spec, group, total, pageCount, page, anchor, reset, families: [{ z1, z2, main | dreh + spiegel: [entry + conns] }] }
//   req = { spec, group, mirrorEqual, lengths, size (tiles per page), page, anchor, focus (file names of a found form: the filters that hide one are reset, the page of the first) }
function _regHas(fams, f) { return fams.some(x => (x.main || x.dreh.concat(x.spiegel)).some(e => e.file === f)); }
function _regEntryDto(spec, e, rotation) {
    const d = { file: e.file, display: e.display, key: Object.assign({}, e.key), h: e.h, achiral: e.achiral, length: e.length, conns: _regConns(spec, e, rotation) };
    const dup = _regDupOf(_regBuild(spec), e, rotation);   // task 320a: only for the member of a class of the same picture, and only when the classes of the net are ready (task 320b)
    if (dup) d.dup = dup;
    return d;
}
function regViewPage(req) {
    const spec = regNetSpec(req.spec.shape, req.spec.ordnung, req.spec.lage);
    const st = { group: req.group === 'rotation' ? 'rotation' : 'main', mirrorEqual: !!req.mirrorEqual, onePerPicture: !!req.onePerPicture, oneDirection: !!req.oneDirection, lengths: Array.isArray(req.lengths) ? req.lengths.slice() : [] };
    const res = _regBuild(spec), focus = Array.isArray(req.focus) && req.focus.length ? req.focus : null;
    st.hides = _regHides(res, st);
    const onePerApplied = !!(st.onePerPicture && res.dup);   // task 320c: false = asked for, but the classes of the net are not there yet (the page asks for them and draws again)
    let reset = false;
    if (focus && !focus.every(f => _regHas(regViewFamilies(spec, st), f))) { st.mirrorEqual = false; st.onePerPicture = false; st.oneDirection = false; st.hides = null; st.lengths = []; reset = true; }   // REG_FOCUS_RESET
    const fams = regViewFamilies(spec, st), pages = regPaginate(fams, req.size);
    let page = Math.max(0, req.page | 0);
    if (focus) page = Math.max(0, pages.findIndex(p => _regHas(p, focus[0])));
    else if (req.anchor) {
        const same = f => f.z1 === req.anchor.z1 && f.z2 === req.anchor.z2;
        let ix = pages.findIndex(p => p.some(same));
        if (ix < 0) {   // task 320c: the family of the page is gone (a filter hid all its tiles): the first family after it that is still there
            const order = regFamilies(spec), at = order.findIndex(same);
            if (at >= 0) { const later = new Set(order.slice(at).map(f => f.z1 + ',' + f.z2)); ix = pages.findIndex(p => p.some(f => later.has(f.z1 + ',' + f.z2))); if (ix < 0) ix = pages.length - 1; }
        }
        if (ix >= 0) page = ix;
    }
    page = Math.min(page, Math.max(0, pages.length - 1));
    // the message "Found … (same picture as …)": the form that was looked for is a spelling that is not the anchor of its class, and "One per picture" was asked for
    let same = null;
    if (focus && req.onePerPicture && res.dup) { const c = (st.group === 'rotation' ? res.dup.rot : res.dup.main).get(focus[0]); if (c && c.anchor !== focus[0]) { const a = c.members.find(m => m.file === c.anchor); same = a ? a.display : null; } }
    const cur = pages[page] || [], rotation = st.group === 'rotation', dto = e => _regEntryDto(spec, e, rotation);
    return {
        key: _regGridKey(spec), spec: spec, group: st.group, total: regCountForms(fams), pageCount: pages.length, page: page, reset: reset, dupReady: !!res.dup, onePerApplied: onePerApplied, sameAs: same,
        anchor: cur.length ? { z1: cur[0].z1, z2: cur[0].z2 } : null,
        families: cur.map(f => f.main ? { z1: f.z1, z2: f.z2, main: f.main.map(dto) } : { z1: f.z1, z2: f.z2, dreh: f.dreh.map(dto), spiegel: f.spiegel.map(dto) }),
    };
}
// a form as plain data (it crosses the worker border): what the view reads of it
function _regFormDto(form) {
    if (!form) return null;
    const g = form.grid;
    return { file: form.file, display: form.display, kind: form.kind, grid: { shape: g.shape, ordnung: g.ordnung, lage: g.lage }, lines: form.lines.map(l => ({ key: Object.assign({}, l.key), h: l.h })), tokens: Array.isArray(form.tokens) ? form.tokens.slice() : form.tokens };
}
// regFindForm as plain data: { ok: false, msg } | { ok: true, form, alt, files (the single-orbit file names, regOrbitFiles) }
function regFindPlain(raw) {
    const r = regFindForm(raw);
    if (!r || !r.ok) return { ok: false, msg: r ? r.msg : REG_MSG.notForm };
    return { ok: true, form: _regFormDto(r.form), alt: _regFormDto(r.alt), files: regOrbitFiles(r.form) };
}
// the form of a selection [{ key, h }] in a net and group (the name only from the public functions, and it must read back to itself), with the pairs of its tile; null when none
function regSelPlain(spec, group, sel) {
    if (!spec || !Array.isArray(sel) || !sel.length) return null;
    const g = regNetSpec(spec.shape, spec.ordnung, spec.lage);
    _regCacheTouch(_regGridKey(g));
    const form = group === 'rotation' ? sigFormFromRotationLines(g, sel.map(o => ({ key: o.key, h: o.h }))) : sigFormFromKeys(g, sel.map(o => o.key));
    if (!form) return null;
    const back = sigParseFile(form.file);
    if (!(back.ok && back.form.file === form.file)) return null;
    const out = _regFormDto(form);
    out.conns = back.connections;
    return out;
}

// ---- the DOM ------------------------------------------------------------------------------------------------------------------------------------------------------
function _regEl(id) { return document.getElementById(id); }
// task 311: the ONE live region of the register (#reg-live, visually hidden). Count and page, messages and the bar all speak through it;
// the visible texts (reg-msg, reg-count, reg-page-info) are not live. Cleared first, the text set in the next tick, so the same text is read again.
let _regLiveSeq = 0;
function regAnnounce(text) {
    const el = _regEl('reg-live');
    if (!el) return;
    const n = ++_regLiveSeq;
    el.textContent = '';
    const put = () => { if (n === _regLiveSeq) el.textContent = text || ''; };
    if (typeof setTimeout === 'function') setTimeout(put, 0); else put();
}
let _regAnnTimer = null;
const REG_ANN_REST_MS = 250;
// task 319c: a held page chevron steps many times; the count is spoken ONCE, after the last step (250 ms of rest). A click, a typed number, a filter: at once (regAnnounceCount).
let _regHolding = 0, _regAnnPending = false;   // a chevron is pressed: nothing is spoken until it is released
function regAnnounceCountLater() {
    if (_regAnnTimer !== null) clearTimeout(_regAnnTimer);
    _regAnnTimer = setTimeout(() => { _regAnnTimer = null; if (_regHolding > 0) { _regAnnPending = true; return; } regAnnounceCount(); }, REG_ANN_REST_MS);
}
function _regHoldEnd() { if (_regHolding > 0) _regHolding--; if (_regHolding === 0 && _regAnnPending) { _regAnnPending = false; regAnnounceCountLater(); } }
// task 319f: a page change brings the start of the tile list back under the fixed block. Done where the count is spoken: after the release of a held chevron / 250 ms of rest, once the page is drawn.
let _regScrollOnCount = false;
function _regScrollToList() {
    const list = _regEl('reg-list');
    if (!list || typeof list.getBoundingClientRect !== 'function' || typeof list.scrollIntoView !== 'function') return;
    const st = document.documentElement && document.documentElement.style, topH = st && typeof st.getPropertyValue === 'function' ? parseFloat(st.getPropertyValue('--reg-top-h')) || 0 : 0;
    const r = list.getBoundingClientRect();
    if (r && r.top < topH + 8 - 0.5) list.scrollIntoView({ block: 'start' });   // only when the list start is above the fixed block (scroll-margin-top keeps the first tile free)
}
let _regAnnOnDraw = false, _regAnnSkip = false, _regRendering = false;   // task 319d: the count is spoken when the page that was asked for is drawn (with the worker that is later than the click)
function regAnnounceCount() {   // after a filter click or a page change only (not at the start, not after a search)
    if (_regAnnTimer !== null) { clearTimeout(_regAnnTimer); _regAnnTimer = null; }
    _regAnnPending = false;
    if (_regAnnSkip) { _regAnnSkip = false; return; }
    if (_regViewWaiting !== null) { _regAnnOnDraw = true; return; }
    _regAnnOnDraw = false;
    const v = _regShown;
    if (!v) return;
    if (_regScrollOnCount) { _regScrollOnCount = false; _regScrollToList(); }
    regAnnounce(v.total + (v.total === 1 ? ' form' : ' forms') + ', page ' + (v.pageCount ? v.page + 1 : 0) + ' of ' + v.pageCount);
}
function _regPressed(btn, on) {   // aria-pressed, and the class .active of the studio's .icon-btn (task 319c: the filter toggles are filled when pressed, as the studio's toggles)
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (btn.classList && typeof btn.classList === 'object' && typeof btn.classList.contains === 'function' && btn.classList.contains('icon-btn')) btn.classList.toggle('active', !!on);
}

function _regButton(text, attrs) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'reg-btn'; b.textContent = text;
    for (const k in attrs) b.setAttribute(k, attrs[k]);
    return b;
}

// ---- task 319b: the net choice in the studio's form row (shape buttons, order stepper, symmetry pair) and the search icon -------------------------------------------
// Built from UI_ICONS (ui-icons.js) with the classes of style.css: .shape-icon-btn.icon-btn (+ .active, .lage-2), .stepper, .nav-cluster. State stays in regState; every control calls regSetState.
function regMaxOrder(shape, lage) {   // the limit of the order stepper: the studio's ceiling (core/forms.js gridMaxOrdnung: 12 / 12 / 12, position 2 of the hexagon: 9); task 319d: no cap of its own
    const core = typeof gridMaxOrdnung === 'function' ? gridMaxOrdnung(shape, lage === 2 ? 2 : 1) : 1;
    return Math.max(1, core || 1);
}
const REG_ORDER_MIN_MSG = 'The smallest order is 1.';
function _regIcon(name) { return typeof UI_ICONS === 'object' && UI_ICONS && UI_ICONS[name] ? UI_ICONS[name] : ''; }
function _regName(el, text) { el.setAttribute('title', text); el.setAttribute('aria-label', text); }
function _regNavButton(cls, icon, name) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = cls; b.innerHTML = _regIcon(icon); _regName(b, name);
    return b;
}
// a message that is shown as a notice and, from there, read out by #reg-live (see _regWatchNotices); without ui.js it is announced directly.
// task 319f: NO key by default (the 319b default 'reg-note' showed a second note of the same kind never again and updated a showing one in place, which adds no node: that note was silent).
function _regNotify(text, opts) {
    if (typeof UI === 'object' && UI && typeof UI.notify === 'function' && _regEl('ui-notices')) UI.notify(text, opts || {});
    else regAnnounce(text);
}
// ONE live region (task 311): the notices of ui.js (stepper limits, the rotation note) have no aria-live of their own; each new notice is spoken through #reg-live.
function _regWatchNotices() {
    const host = _regEl('ui-notices');
    if (!host || typeof MutationObserver !== 'function') return;
    new MutationObserver(list => { for (const r of list) for (const n of r.addedNodes || []) { const t = n && n.textContent; if (t) regAnnounce(String(t).trim()); } }).observe(host, { childList: true });
}
let _regNavRefs = null;   // { shapes: { shape: button }, input, api (UI.stepper), rot, mir }
// task 319d: the order stepper shows every step at once; the net is built after the release of a held chevron, or after 250 ms of rest (keys, the step of a chevron by keyboard);
// a typed number (a real change event) and a single click build at once, and once.
let _regOrderHold = 0, _regOrderWanted = null, _regOrderTimer = null;
function _regOrderCommit() {
    if (_regOrderTimer !== null) { clearTimeout(_regOrderTimer); _regOrderTimer = null; }
    const v = _regOrderWanted;
    _regOrderWanted = null;
    if (v !== null && v !== regState.order) regSetState('order', v);
}
function _regOrderWant(v, stepped) {
    _regOrderWanted = v;
    if (_regOrderTimer !== null) { clearTimeout(_regOrderTimer); _regOrderTimer = null; }
    if (!stepped) { _regOrderCommit(); return; }
    if (_regOrderHold > 0) return;   // REG_ORDER_HOLD: built at the release
    _regOrderTimer = setTimeout(_regOrderCommit, REG_ANN_REST_MS);
}
function _regOrderRelease() { if (_regOrderHold > 0) _regOrderHold--; if (_regOrderHold === 0 && _regOrderWanted !== null) _regOrderCommit(); }
function regShapeClick(shape) {
    if (regState.shape !== shape) { regSetState('shape', shape); return; }
    const to = regState.lage === 2 ? 1 : 2;   // the second click on the active shape: position 1 <-> 2, as in the studio (sketch.js toggleBaseLage)
    if (to === 2 && regState.order > regMaxOrder(shape, 2)) { _regNotify('Position 2 of the ' + regShapeWord(shape).toLowerCase() + ' goes up to order ' + regMaxOrder(shape, 2) + '.'); return; }
    regSetState('lage', to);
}
function _regBuildNav() {
    const shapesHost = _regEl('reg-row-shape'), stepHost = _regEl('reg-order-stepper'), symHost = _regEl('reg-row-group');
    const go = _regEl('reg-search-go'); if (go) go.innerHTML = _regIcon('search');
    if (!shapesHost || !stepHost || !symHost) return;
    const refs = _regNavRefs = { shapes: {}, input: null, api: null, rot: null, mir: null };
    for (const s of REG_SHAPES) {
        const b = _regNavButton('shape-icon-btn icon-btn', s[0] === 'hex' ? 'hex' : s[0], s[1]);
        b.setAttribute('data-key', 'shape'); b.setAttribute('data-val', s[0]); b.setAttribute('data-shape', s[0]); b.setAttribute('aria-pressed', 'false');
        b.addEventListener('click', () => regShapeClick(s[0]));
        shapesHost.appendChild(b); refs.shapes[s[0]] = b;
    }
    // the order stepper: the structure of #nav-node-stepper (icon, number field, two chevrons); UI.stepper (ui.js) drives it when the page has it
    const ico = document.createElement('span'); ico.className = 'reg-ico-wrap'; ico.innerHTML = _regIcon('order'); stepHost.appendChild(ico);
    const input = document.createElement('input');
    input.type = 'number'; input.id = 'reg-order-input'; input.setAttribute('id', 'reg-order-input'); input.setAttribute('min', '1'); input.setAttribute('max', String(regMaxOrder(regState.shape, regState.lage))); input.setAttribute('inputmode', 'none');
    input.value = String(regState.order); _regName(input, 'Order'); input.removeAttribute && input.removeAttribute('title');
    stepHost.appendChild(input); refs.input = input;
    const chev = document.createElement('div'); chev.className = 'stepper-chevrons';
    const up = _regNavButton('stepper-btn', 'chevronUp', 'Order higher'), down = _regNavButton('stepper-btn', 'chevronDown', 'Order lower');
    up.setAttribute('data-dir', '1'); down.setAttribute('data-dir', '-1');
    chev.appendChild(up); chev.appendChild(down); stepHost.appendChild(chev);
    for (const b of [up, down]) {   // task 319d: a pressed chevron (before UI.stepper's own listener, so the step of the press is already "held") builds nothing until it is released
        let down1 = false;
        b.addEventListener('pointerdown', () => { if (!down1) { down1 = true; _regOrderHold++; } });
        for (const t of ['pointerup', 'pointercancel', 'pointerleave', 'blur', 'contextmenu']) b.addEventListener(t, () => { if (down1) { down1 = false; _regOrderRelease(); } });
    }
    input.addEventListener('change', ev => {
        const v = parseInt(input.value, 10), max = regMaxOrder(regState.shape, regState.lage);
        if (isNaN(v) || v < 1 || v > max) { input.value = String(_regOrderWanted !== null ? _regOrderWanted : regState.order); return; }
        _regOrderWant(v, !!ev && ev.isTrusted === false);
    });
    if (typeof UI === 'object' && UI && typeof UI.stepper === 'function') {
        refs.api = UI.stepper(stepHost, {
            input: input,
            compute: dir => { const cur = parseInt(input.value, 10) || 1, max = regMaxOrder(regState.shape, regState.lage), to = cur + dir; return to < 1 ? { to: null, reason: REG_ORDER_MIN_MSG } : to > max ? { to: null, reason: 'The largest order here is ' + max + '.' } : { to: to }; },
            range: () => { const max = regMaxOrder(regState.shape, regState.lage); return { min: 1, max: max, minMsg: REG_ORDER_MIN_MSG, maxMsg: 'The largest order here is ' + max + '.' }; },
        });
    }
    // the symmetry pair: rotation is always on (every form of the register has it); the mirror button switches between the main group (rotation + mirror) and the rotation forms
    const rot = _regNavButton('icon-btn sym-toggle active', 'symRotation', 'Rotation'), mir = _regNavButton('icon-btn sym-toggle active', 'symMirror', 'Mirror');
    rot.id = 'btn-sym-rotation'; mir.id = 'btn-sym-mirror'; rot.setAttribute('id', 'btn-sym-rotation'); mir.setAttribute('id', 'btn-sym-mirror');
    rot.setAttribute('aria-pressed', 'true'); mir.setAttribute('aria-pressed', 'true');
    rot.addEventListener('click', () => _regNotify('Rotation is always on in the register.'));
    mir.addEventListener('click', () => regSetState('group', regState.group === 'main' ? 'rotation' : 'main'));
    symHost.appendChild(rot); symHost.appendChild(mir); refs.rot = rot; refs.mir = mir;
    _regWatchNotices();
}
function _regSyncNav() {
    const r = _regNavRefs; if (!r) return;
    const maxLage2 = typeof maxOrdnungFor === 'function' ? maxOrdnungFor : null;
    for (const s of REG_SHAPES) {
        const b = r.shapes[s[0]], on = regState.shape === s[0];
        b.className = 'shape-icon-btn icon-btn' + (on ? ' active' : '') + (on && regState.lage === 2 ? ' lage-2' : '');
        _regPressed(b, on);
        let text = s[1];
        if (on) {
            if (regState.lage === 2) text += ', position 2. Click again: position 1';
            else { text += ', position 1'; if (!maxLage2 || regState.order <= maxLage2(s[0], 2)) text += '. Click again: position 2'; }
        }
        _regName(b, text);
    }
    const max = regMaxOrder(regState.shape, regState.lage);
    if (r.input) { r.input.setAttribute('max', String(max)); if (_regOrderWanted === null && String(r.input.value) !== String(regState.order)) r.input.value = String(regState.order); }
    if (r.api) r.api.refresh();
    _regPressed(r.rot, true);
    const main = regState.group === 'main';
    r.mir.className = 'icon-btn sym-toggle' + (main ? ' active' : ''); _regPressed(r.mir, main);
}

// task 319c: the filters in the studio's look. Mirror-equal and mesh edge are .icon-btn toggles (aria-pressed), the three lengths are three toggles (several at once, none = all),
// the tile size is a .stepper with a display (S / M / L, a spinbutton like the net art stepper of the studio) driven by UI.stepper. The state stays in regState.
const REG_SIZE_SHORT = { s: 'S', m: 'M', l: 'L' };
let _regSizeRefs = null;   // { display, input, api }
function _regToggle(id, icon, name, fn) {
    const b = _regEl(id); if (!b) return null;
    b.innerHTML = _regIcon(icon); _regName(b, name); b.addEventListener('click', fn);
    return b;
}
// task 320c: "One per picture" and "One direction". A toggle that cannot act now is aria-disabled with its reason (UI.setDisabled: title, a tap says it) and a click does nothing; it keeps its pressed state.
const REG_ONE_NAME = 'One per picture', REG_DIR_NAME = 'One direction';
const REG_ONE_WAIT = 'Comparing the pictures of this net …', REG_ONE_OFF = 'The pictures of this net are not compared here.', REG_DIR_MAIN = 'Only in rotational forms.';
function _regFilterToggle(id, icon, name, fn) {
    const b = _regEl(id); if (!b) return null;
    b.innerHTML = _regIcon(icon); _regName(b, name);
    if (typeof UI === 'object' && UI && typeof UI.guard === 'function') UI.guard(b, fn);
    else b.addEventListener('click', () => { if (b.getAttribute('aria-disabled') !== 'true') fn(); });
    return b;
}
function _regBuildControls() {
    _regToggle('reg-mirror-toggle', 'mirrorEqual', 'Mirror-equal forms only', () => regSetState('mirrorEqual', !regState.mirrorEqual));
    _regFilterToggle('reg-one-toggle', 'onePerPicture', REG_ONE_NAME, () => regSetState('onePerPicture', !regState.onePerPicture));   // task 320c
    _regFilterToggle('reg-dir-toggle', 'symMirror', REG_DIR_NAME, () => regSetState('oneDirection', !regState.oneDirection));
    _regToggle('reg-mesh-toggle', 'mesh', 'Mesh edge', () => regSetState('mesh', !regState.mesh));
    const lenHost = _regEl('reg-row-length');
    if (lenHost) for (const l of REG_LENGTHS) {
        const b = _regNavButton('icon-btn', 'length' + (REG_LENGTHS.indexOf(l) + 1), l.charAt(0).toUpperCase() + l.slice(1));
        b.setAttribute('data-length', l); b.setAttribute('aria-pressed', 'false');
        b.addEventListener('click', () => regToggleLength(l));
        lenHost.appendChild(b);
    }
    const host = _regEl('reg-size-stepper');
    if (host) {
        const ico = document.createElement('span'); ico.className = 'reg-ico-wrap'; ico.innerHTML = _regIcon('size'); host.appendChild(ico);
        const display = document.createElement('span');
        display.className = 'stepper-display'; display.id = 'reg-size-value'; display.setAttribute('role', 'spinbutton'); display.setAttribute('tabindex', '0');
        display.setAttribute('aria-label', 'Tile size'); display.setAttribute('aria-valuemin', '0'); display.setAttribute('aria-valuemax', String(REG_SIZES.length - 1));
        host.appendChild(display);
        const input = document.createElement('input');   // the state carrier of UI.stepper: the index of the size, never shown
        input.type = 'range'; input.id = 'reg-size-input'; input.setAttribute('min', '0'); input.setAttribute('max', String(REG_SIZES.length - 1)); input.setAttribute('step', '1');
        input.setAttribute('tabindex', '-1'); input.setAttribute('aria-hidden', 'true'); input.hidden = true; input.value = String(Math.max(0, REG_SIZES.indexOf(regState.size)));
        host.appendChild(input);
        const chev = document.createElement('div'); chev.className = 'stepper-chevrons';
        const up = _regNavButton('stepper-btn', 'chevronUp', 'Larger tiles'), down = _regNavButton('stepper-btn', 'chevronDown', 'Smaller tiles');
        up.setAttribute('data-dir', '1'); down.setAttribute('data-dir', '-1'); chev.appendChild(up); chev.appendChild(down); host.appendChild(chev);
        const refs = _regSizeRefs = { display: display, input: input, api: null };
        input.addEventListener('change', () => { const z = REG_SIZES[parseInt(input.value, 10)]; if (z && z !== regState.size) regSetState('size', z); });
        if (typeof UI === 'object' && UI && typeof UI.stepper === 'function') {
            refs.api = UI.stepper(host, {
                input: input, noTyping: true, keyEl: display,
                compute: dir => { const i = REG_SIZES.indexOf(regState.size), to = i + dir; return to < 0 ? { to: null, reason: 'The smallest tile size.' } : to >= REG_SIZES.length ? { to: null, reason: 'The largest tile size.' } : { to: to }; },
            });
        }
    }
}
function _regSyncSize() {
    const r = _regSizeRefs; if (!r) return;
    const i = Math.max(0, REG_SIZES.indexOf(regState.size));
    r.display.textContent = REG_SIZE_SHORT[REG_SIZES[i]];
    r.display.setAttribute('aria-valuenow', String(i)); r.display.setAttribute('aria-valuetext', REG_SIZE_WORDS[REG_SIZES[i]]);
    if (String(r.input.value) !== String(i)) r.input.value = String(i);
    if (r.api) r.api.refresh();
}
function regToggleLength(l) {
    const i = regState.lengths.indexOf(l);
    if (i >= 0) regState.lengths.splice(i, 1); else regState.lengths.push(l);
    regState.page = 0; _regAnchor = null;
    regRender(); regAnnounceCount();
}

// task 313a: the tile size. Read: a text over 64 characters is not parsed; anything but exactly { v: 1, size: 's' | 'm' | 'l' } gives 'm'.
function regSizeLoad() {
    try {
        const raw = localStorage.getItem(REG_SIZE_KEY);
        if (typeof raw !== 'string' || raw.length > REG_SIZE_RAW_MAX) return 'm';   // REG_SIZE_RAW
        const o = JSON.parse(raw);
        if (o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).sort().join() === 'size,v' && o.v === 1 && REG_SIZES.indexOf(o.size) >= 0) return o.size;
    } catch (e) { /* no storage or damaged: medium */ }
    return 'm';
}
function regSizeSave(size) { try { localStorage.setItem(REG_SIZE_KEY, JSON.stringify({ v: 1, size: size })); } catch (e) { /* memory only */ } }

function regSetState(key, val) {
    if (key === 'size') { if (REG_SIZES.indexOf(val) < 0) val = 'm'; regSizeSave(val); }   // the page keeps its family (_regAnchor), only the page length changes
    if (key === 'shape' || key === 'order' || key === 'lage' || key === 'group' || key === 'mirrorEqual' || key === 'onePerPicture' || key === 'oneDirection') { regState.page = 0; _regAnchor = null; }
    if (key === 'order') val = +val;
    if (key === 'lage') val = +val === 2 ? 2 : 1;
    regState[key] = val;
    if (key === 'shape' || key === 'lage') {   // the order stays inside the ceiling of the new net (position 2 of the hexagon: 9); said through the notices (#reg-live), no new live region
        const max = regMaxOrder(regState.shape, regState.lage);
        if (regState.order > max) { regState.order = max; _regOrderWanted = null; _regNotify('Order ' + max + ': the largest for the ' + regShapeWord(regState.shape).toLowerCase() + ' in position ' + regState.lage + '.'); }
    }
    regRender(); regAnnounceCount();
}
function regSetNet(shape, order, lage) { regState.shape = shape; regState.order = order; regState.lage = lage === 2 ? 2 : 1; regState.page = 0; _regAnchor = null; regRender(); regAnnounceCount(); }
// task 315: the page field. Enter or leaving the field jumps; a number is rounded DOWN and held to 1..N; empty or not a number goes back to the current page.
// Nothing happens (no render, no announcement) when the page does not change, so Enter followed by the change event speaks once.
function regCommitPage(raw, later) {   // later: the step of a chevron (held or clicked): the page changes at once, the announcement waits for 250 ms of rest
    const n = _regPageCount;   // task 319d: the pages of the page that is shown (regViewPage)
    const t = String(raw === undefined || raw === null ? '' : raw).trim(), v = t === '' ? NaN : Math.floor(Number(t));
    const target = Number.isFinite(v) && n > 0 ? Math.min(n, Math.max(1, v)) - 1 : regState.page;
    if (target === regState.page) { for (const id of ['reg-page-input']) { const e = _regEl(id); if (e) e.value = String(n ? regState.page + 1 : 0); } return; }
    regState.page = target; _regAnchor = null; _regScrollOnCount = true; regRender();
    if (later) regAnnounceCountLater(); else regAnnounceCount();
}
function regGoPage(delta) { regState.page = Math.max(0, regState.page + delta); _regAnchor = null; _regScrollOnCount = true; regRender(); regAnnounceCount(); }

// task 319c: the page stepper (top and bottom): the .stepper of the studio with a number field of four digits, "of N" as text and two chevrons (up = next page, down = previous, as the arrows of the
// studio's steppers). UI.stepper drives the chevrons and the hold; without ui.js (the test DOM) a click goes one page. The field commits itself (regCommitPage), the stepper only writes into it.
let _regPageCount = 1;
const _regPagers = [];   // { up, down, input, api }
function _regBuildPager() {
    for (const sfx of ['']) {   // task 319f: one page stepper (the lower one is gone: the upper one stays in view)
        const root = _regEl('reg-pager' + sfx), up = _regEl('reg-next' + sfx), down = _regEl('reg-prev' + sfx), input = _regEl('reg-page-input' + sfx);
        if (!root || !up || !down || !input) continue;
        up.innerHTML = _regIcon('chevronUp'); down.innerHTML = _regIcon('chevronDown');
        for (const b of [up, down]) {   // a pressed chevron (a hold) keeps the count unspoken until it is released; every way UI.stepper ends a hold ends this one
            let down1 = false;
            b.addEventListener('pointerdown', () => { if (!down1) { down1 = true; _regHolding++; } });
            for (const t of ['pointerup', 'pointercancel', 'pointerleave', 'blur', 'contextmenu']) b.addEventListener(t, () => { if (down1) { down1 = false; _regHoldEnd(); } });
        }
        const p = { up: up, down: down, input: input, api: null };
        input.addEventListener('change', ev => regCommitPage(input.value, !!ev && ev.isTrusted === false));
        input.addEventListener('keydown', ev => { if (ev.key === 'Enter') { if (typeof ev.preventDefault === 'function') ev.preventDefault(); regCommitPage(input.value, false); } });
        if (typeof UI === 'object' && UI && typeof UI.stepper === 'function') {
            p.api = UI.stepper(root, { input: input, noTyping: true, compute: dir => {
                const to = regState.page + 1 + dir;
                return to < 1 ? { to: null, reason: 'This is the first page.' } : to > _regPageCount ? { to: null, reason: 'This is the last page.' } : { to: to };
            } });
        } else {
            for (const b of [up, down]) b.addEventListener('click', () => { if (b.getAttribute('aria-disabled') !== 'true') regGoPage(parseInt(b.getAttribute('data-dir'), 10)); });
        }
        _regPagers.push(p);
    }
}
// aria-disabled with the reason (UI.setDisabled: the title shows it, a tap says it); without ui.js only the attribute
function _regBlock(el, reason) {
    if (typeof UI === 'object' && UI && typeof UI.setDisabled === 'function') UI.setDisabled(el, reason, 'stepper');
    else if (reason) el.setAttribute('aria-disabled', 'true'); else el.removeAttribute('aria-disabled');
}
function _regSyncPager(n) {
    _regPageCount = n;
    for (const p of _regPagers) {
        p.input.value = String(n ? regState.page + 1 : 0); p.input.setAttribute('max', String(Math.max(1, n)));
        p.input.setAttribute('aria-label', 'Page ' + (n ? regState.page + 1 : 0) + ' of ' + n);   // task 319f: the name of the field says the whole position, the visible suffix is only "/N"
        p.input.readOnly = n <= 1; if (n <= 1) p.input.setAttribute('aria-disabled', 'true'); else p.input.removeAttribute('aria-disabled');
        _regBlock(p.down, regState.page <= 0 ? 'This is the first page.' : null); _regBlock(p.up, regState.page >= n - 1 ? 'This is the last page.' : null);
        if (p.api) p.api.refresh();
    }
}

function _regSyncControls() {
    _regSyncNav();
    _regSyncSize();
    for (const b of (_regEl('reg-row-length') ? _regEl('reg-row-length').querySelectorAll('button[data-length]') : [])) _regPressed(b, regState.lengths.indexOf(b.getAttribute('data-length')) >= 0);
    const mesh = _regEl('reg-mesh-toggle'), mirror = _regEl('reg-mirror-toggle');
    if (mesh) _regPressed(mesh, regState.mesh);
    if (mirror) _regPressed(mirror, regState.mirrorEqual);
    _regSyncDupToggles();
}
// task 320c: the state of the two filters of the same picture. "One per picture" waits for the classes of the shown net (_regDupState: 'ready' | 'pending' | 'off'), "One direction" is for the rotation forms
let _regDupState = 'pending';
function _regSyncDupToggles() {
    const one = _regEl('reg-one-toggle'), dir = _regEl('reg-dir-toggle');
    if (one) { _regPressed(one, regState.onePerPicture); _regBlock(one, _regDupState === 'ready' ? null : _regDupState === 'off' ? REG_ONE_OFF : REG_ONE_WAIT); }
    if (dir) { _regPressed(dir, regState.oneDirection); _regBlock(dir, regState.group === 'rotation' ? null : REG_DIR_MAIN); }
}

function _regTileButton(net, entry, rotation) {
    const b = document.createElement('button');
    const mirror = !!rotation && entry.h < 0;   // task 319g: the mirror form of a rotation form (h < 0)
    b.type = 'button'; b.className = 'reg-tile' + (mirror ? ' reg-tile-mirror' : '');
    b.setAttribute('aria-label', mirror ? entry.display + ', mirror form' : entry.display);
    b.setAttribute('data-file', entry.file);
    b.setAttribute('aria-pressed', 'false');
    b.innerHTML = regTileSVG(net, entry, rotation) + (mirror ? '<span class="reg-mirror" aria-hidden="true">' + _regIcon('symMirror') + '</span>' : '') + '<span class="reg-name">' + entry.display + '</span>';
    b.addEventListener('click', () => regSelToggle(entry.file));
    return b;
}
// task 319g: a tile stands in a cell (.reg-cell); the first tile of a family carries the family mark ("75.54 (4)", visible only, aria-hidden: the group has the name) in the same cell, above the tile
// (subgrid: its own narrow track) or as a chip in the tile (class reg-nosub, no subgrid). A mirror form carries the mirror icon and the word "mirror form" in its name.
function _regCell(net, entry, rotation, mark) {
    const cell = document.createElement('div');
    cell.className = 'reg-cell';
    if (mark) { const m = document.createElement('span'); m.className = 'reg-mark'; m.setAttribute('aria-hidden', 'true'); m.textContent = mark; cell.appendChild(m); }
    cell.appendChild(_regTileButton(net, entry, rotation));
    return cell;
}
// the order of a rotation family: every mirror form right behind its rotation form, a mirror form without its rotation form (a filter, a page edge) at the end. The pair is the one of
// _regBuildSteps: the same orbit key, h = +1 and h = -1 (entry.partner is not carried by the page of the worker)
function _regRotationOrder(f) {
    const kk = e => JSON.stringify(e.key), mirror = new Map(f.spiegel.map(e => [kk(e), e])), out = [], placed = new Set();
    for (const d of f.dreh) { out.push(d); const m = d.h > 0 ? mirror.get(kk(d)) : null; if (m && !placed.has(m.file)) { placed.add(m.file); out.push(m); } }
    for (const m of f.spiegel) if (!placed.has(m.file)) out.push(m);
    return out;
}

// ---- task 319d: the backend. The view asks for plain data (regViewPage, regFindPlain, regSelPlain); a web worker (gallery-register-worker.js, the same functions) answers, so no
// net is built on the main thread. Without a worker (file://, an old browser, a worker that failed at load or later) the same functions answer here at once, but only for
// nets up to order REG_SYNC_MAX as before task 319d: a larger net is never built here (a notice, the register stays on the net it shows).
// Every request carries a number; per channel (view, find, sel) only the newest answer is used, so an old result never shows.
const REG_SYNC_MAX = 6;
let _regSyncMax = REG_SYNC_MAX;           // the limit of the local answers (a test may lift it to check the view of a large net in the test DOM)
const REG_LOADING_MS = 100;               // a page that takes longer shows "Loading …" (once, through the notices and #reg-live)
const REG_WORKER_SLICE_MS = 12;           // the worker gives the browser back after this much work
const REG_MSG_WORKER = 'Large nets need a browser with web workers.';
const _REG_OPS = { view: regViewPage, find: regFindPlain, sel: regSelPlain, stats: regCacheStats, dup: regDupPlain, ring: regRingPlain, ringList: regRingListPlain };
const _regBk = { mode: 'local', worker: null, seq: 0, wait: new Map(), latest: {} };
function _regOrderOfText(raw) {   // the order of a net a search text would build (heads that pass the gate only, no parser), 0 when none: a text over the core limit is refused as before ("Order too large")
    const t = regNormalizeInput(raw);
    if (t === null) return 0;
    let n = 0;
    for (const c of (regDisplayToFiles(t) || [t])) { const m = REG_FORM_HEAD.exec(c); if (m && regGate(c)) n = Math.max(n, +m[1]); }
    return n;
}
function _regOrderOfCall(op, args) {
    if (op === 'view') return args[0].spec.ordnung;
    if (op === 'sel' || op === 'dup' || op === 'ring' || op === 'ringList') return args[0] ? args[0].ordnung : 0;
    if (op === 'find') return _regOrderOfText(args[0]);
    return 0;
}
function _regLocal(id, op, args, chan, cb) {
    if (_regOrderOfCall(op, args) > _regSyncMax) { cb({ tooBig: true }); return; }   // REG_SYNC_GUARD: never built on the main thread
    let res = null;
    try { res = _REG_OPS[op].apply(null, args); } catch (e) { res = null; }
    if (chan && id !== _regBk.latest[chan]) return;
    cb(res);
}
function _regCall(op, args, chan, cb) {
    const id = ++_regBk.seq;
    if (chan) _regBk.latest[chan] = id;
    if (_regBk.mode === 'worker') {
        for (const [k, p] of _regBk.wait) if (chan && p.chan === chan) _regBk.wait.delete(k);   // an older wish of the same channel is dropped
        _regBk.wait.set(id, { op: op, args: args, chan: chan, cb: cb });
        try { _regBk.worker.postMessage({ id: id, op: op, args: args, chan: chan }); } catch (e) { _regWorkerDown(); }
        return id;
    }
    _regLocal(id, op, args, chan, cb);
    return id;
}
function _regOnReply(ev) {
    const d = ev && ev.data ? ev.data : {};
    if (d.ready) { _regBk.ready = true; return; }
    const p = _regBk.wait.get(d.id);
    if (!p) return;   // dropped: a newer wish of the same channel
    _regBk.wait.delete(d.id);
    if (p.chan && d.id !== _regBk.latest[p.chan]) return;   // REG_STALE
    p.cb(d.error ? null : d.result);
}
function _regWorkerDown() {
    if (_regBk.mode !== 'worker') return;
    try { _regBk.worker.terminate(); } catch (e) { /* gone */ }
    _regBk.mode = 'local'; _regBk.worker = null; _regBk.down = true;
    const pend = [..._regBk.wait];
    _regBk.wait.clear();
    for (const [id, p] of pend) _regLocal(id, p.op, p.args, p.chan, p.cb);   // the waiting wishes are answered here (or refused when large)
}
function _regWorkerUrl() {
    if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return null;
    const el = document.querySelector('script[data-worker]'), u = el && typeof el.getAttribute === 'function' ? el.getAttribute('data-worker') : null;
    return typeof u === 'string' && /^gallery[^/]*\.js(\?v=[0-9a-z]+)?$/.test(u) ? u : null;
}
function _regStartWorker() {
    const url = _regWorkerUrl();
    if (!url || typeof Worker !== 'function') return;
    try {
        const w = new Worker(url);
        w.onmessage = _regOnReply;
        w.onerror = ev => { if (ev && typeof ev.preventDefault === 'function') ev.preventDefault(); _regWorkerDown(); };
        w.onmessageerror = () => _regWorkerDown();
        _regBk.worker = w; _regBk.mode = 'worker';
    } catch (e) { _regBk.mode = 'local'; }
}
// the worker side: called by gallery-register-worker.js after it loaded the core and this file. One queue; a view of a net that is not built yet builds it in steps
// (_regBuildSteps, REG_WORKER_SLICE_MS each); a newer wish of the same channel drops the older one, and a build nobody waits for any more is dropped with its core tables.
function regWorkerMain(scope) {
    const queue = [], latest = {}, dupWait = [], ringWait = [];   // dupWait: the asked-for classes of a built net whose job is not done (task 320b); ringWait: the same for the ring data (task 323a)
    let build = null, dupJob = null, ringJob = null, timer = null;
    const live = m => !m.chan || m.id >= (latest[m.chan] || 0);
    const specOf = m => m.op === 'view' ? m.args[0].spec : (m.op === 'dup' || m.op === 'ring' || m.op === 'ringList' ? m.args[0] : null);
    const keyOf = m => { const sp = specOf(m); return sp ? _regGridKey(regNetSpec(sp.shape, sp.ordnung, sp.lage)) : null; };
    const answer = m => { let result = null, error = null; try { result = _REG_OPS[m.op].apply(null, m.args); } catch (e) { error = String(e && e.message || e); } scope.postMessage({ id: m.id, result: result, error: error }); };
    const later = () => { if (timer === null) timer = setTimeout(pump, 0); };
    // task 320b: the classes run ONLY while the queue is empty, in the same slices; a new wish of the page waits at most one slice. true = nothing left to do, false = a slice is spent (pump goes on later)
    function dupWork(t0) {
        for (;;) {
            for (let i = dupWait.length - 1; i >= 0; i--) if (!live(dupWait[i])) dupWait.splice(i, 1);   // REG_DUP_ABANDON: nobody waits any more
            if (!dupWait.length) { dupJob = null; return true; }
            const m = dupWait[dupWait.length - 1], k = keyOf(m), res = _REG_CACHE.get(k);
            if (!res) { dupWait.splice(dupWait.indexOf(m), 1); dupJob = null; queue.unshift(m); return false; }   // the net fell out of the cache: build it again first
            if (!res.dup) {
                if (!dupJob || dupJob.key !== k) { const sp = specOf(m), g = regNetSpec(sp.shape, sp.ordnung, sp.lage); dupJob = { key: k, it: _regDupSteps(g, getLineKeyTable(g), res.families) }; }
                let r;
                try { do { r = dupJob.it.next(); } while (!r.done && Date.now() - t0 < REG_WORKER_SLICE_MS); }
                catch (e) { dupJob = null; dupWait.splice(0).forEach(w => scope.postMessage({ id: w.id, result: null, error: String(e && e.message || e) })); return true; }
                if (!r.done) return false;
                res.dup = r.value; dupJob = null;
            }
            for (let i = dupWait.length - 1; i >= 0; i--) if (keyOf(dupWait[i]) === k) { const w = dupWait.splice(i, 1)[0]; answer(w); }
            if (Date.now() - t0 >= REG_WORKER_SLICE_MS) return false;
        }
    }
    // task 323a: the elementary decomposition of a net for the ring (res.ring) runs ONLY after the first ring was asked for, and only while the queue is empty, in the same slices. Never part of the build of the first page.
    function ringWork(t0) {
        for (;;) {
            for (let i = ringWait.length - 1; i >= 0; i--) if (!live(ringWait[i])) ringWait.splice(i, 1);   // REG_RING_ABANDON: nobody waits any more
            if (!ringWait.length) { ringJob = null; return true; }
            const m = ringWait[ringWait.length - 1], k = keyOf(m), res = _REG_CACHE.get(k);
            if (!res) { ringWait.splice(ringWait.indexOf(m), 1); ringJob = null; queue.unshift(m); return false; }   // the net fell out of the cache: build it again first
            if (!res.ring) {
                if (!ringJob || ringJob.key !== k) { const sp = specOf(m), g = regNetSpec(sp.shape, sp.ordnung, sp.lage); ringJob = { key: k, it: _regRingSteps(g, getLineKeyTable(g), res) }; }
                let r;
                try { do { r = ringJob.it.next(); } while (!r.done && Date.now() - t0 < REG_WORKER_SLICE_MS); }
                catch (e) { ringJob = null; ringWait.splice(0).forEach(w => scope.postMessage({ id: w.id, result: null, error: String(e && e.message || e) })); return true; }
                if (!r.done) return false;
                res.ring = r.value; ringJob = null;
            }
            for (let i = ringWait.length - 1; i >= 0; i--) if (keyOf(ringWait[i]) === k) { const w = ringWait.splice(i, 1)[0]; answer(w); }
            if (Date.now() - t0 >= REG_WORKER_SLICE_MS) return false;
        }
    }
    function pump() {
        timer = null;
        const t0 = Date.now();
        for (;;) {
            for (let i = queue.length - 1; i >= 0; i--) if (!live(queue[i])) queue.splice(i, 1);   // REG_WORKER_STALE
            if (!queue.length) {
                if (build && _regLru.indexOf(build.key) < 0) _regEvict(build.key);
                build = null;
                if (!(ringWork(t0) && dupWork(t0))) later();
                return;
            }
            const m = queue[0], k = keyOf(m);
            if (k && !_REG_CACHE.has(k)) {
                if (!build || build.key !== k) {
                    if (build && _regLru.indexOf(build.key) < 0) _regEvict(build.key);   // REG_ABANDON: the started build is not wanted any more
                    const sp = specOf(m);
                    build = { key: k, it: _regBuildSteps(regNetSpec(sp.shape, sp.ordnung, sp.lage)) };
                }
                let r;
                try { do { r = build.it.next(); } while (!r.done && Date.now() - t0 < REG_WORKER_SLICE_MS); }
                catch (e) { build = null; queue.shift(); scope.postMessage({ id: m.id, result: null, error: String(e && e.message || e) }); continue; }
                if (!r.done) { later(); return; }
                _regBuildStore(k, r.value); build = null;
            }
            queue.shift();
            if (m.op === 'dup' && !_REG_CACHE.get(k).dup) { if (m.chan) for (let i = dupWait.length - 1; i >= 0; i--) if (dupWait[i].chan === m.chan) dupWait.splice(i, 1); dupWait.push(m); }   // not done: wait for the job
            else if ((m.op === 'ring' || m.op === 'ringList') && !_REG_CACHE.get(k).ring) ringWait.push(m);   // task 323a: the decomposition is not done: wait for the job (it runs when the queue is empty)
            else answer(m);
            if (Date.now() - t0 >= REG_WORKER_SLICE_MS) { later(); return; }
        }
    }
    scope.onmessage = ev => {
        const m = ev && ev.data ? ev.data : null;
        if (!m || typeof m.op !== 'string' || !Object.prototype.hasOwnProperty.call(_REG_OPS, m.op)) return;
        if (m.chan) latest[m.chan] = Math.max(latest[m.chan] || 0, m.id);
        queue.push(m); later();
    };
    scope.postMessage({ ready: true });
}

// ---- the page on the screen --------------------------------------------------------------------------------------------------------------------------------------
let _regShown = null;          // the page drawn last (regViewPage result)
let _regViewWaiting = null;    // the number of the page asked for and not drawn yet
let _regLoadTimer = null, _regLoadShown = false;
const _regPageEntries = new Map();   // file -> entry of the drawn page (key and h for a selection, without the parser)
function _regBusy(on) {
    const list = _regEl('reg-list');
    if (list) list.setAttribute('aria-busy', on ? 'true' : 'false');
    if (on) {
        if (_regLoadTimer === null && !_regLoadShown && typeof setTimeout === 'function') _regLoadTimer = setTimeout(() => { _regLoadTimer = null; if (_regViewWaiting !== null) { _regLoadShown = true; _regNotify('Loading …', { sticky: true, key: 'reg-loading' }); } }, REG_LOADING_MS);
        return;
    }
    if (_regLoadTimer !== null) { clearTimeout(_regLoadTimer); _regLoadTimer = null; }
    if (_regLoadShown) { _regLoadShown = false; if (typeof UI === 'object' && UI && typeof UI.notifyClear === 'function') UI.notifyClear('reg-loading'); }
}
// opts: { focus: [file names] (a found form), after(view) }
let _regFound = null;   // task 320c: the form of the last search / link { file, note(view) } while the page still shows it; the draw that comes late (the classes arrived) keeps it in sight and in the filters' reach
function regRender(opts) {
    const list = _regEl('reg-list');
    if (!list) return;
    opts = opts || {};
    if (!opts.focus && !opts.late) _regFound = null;   // every other wish (a filter, a page, a net) lets go of the found form
    const spec = regNetSpec(regState.shape, regState.order, regState.lage), t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    const req = { spec: spec, group: regState.group, mirrorEqual: regState.mirrorEqual, onePerPicture: regState.onePerPicture, oneDirection: regState.oneDirection, lengths: regState.lengths.slice(), size: regPageSize(), page: regState.page, anchor: _regAnchor, focus: opts.focus || null };
    const id = _regBk.seq + 1;   // = the number _regCall gives this wish
    _regViewWaiting = id; _regAnnSkip = false;
    _regRendering = true;
    try { _regCall('view', [req], 'view', v => _regDraw(v, id, opts, t0)); } finally { _regRendering = false; }
    if (_regViewWaiting === id) _regBusy(true);   // with the worker: not drawn yet
}
function _regDraw(v, id, opts, t0) {
    if (_regBk.latest.view !== id) return;
    _regViewWaiting = null;
    if (!v || v.tooBig) {   // no page: the register stays on the net it shows (a large net without a worker, or an error)
        if (_regShown) { const sp = _regShown.spec; regState.shape = sp.shape; regState.order = sp.ordnung; regState.lage = sp.lage; regState.group = _regShown.group; regState.page = _regShown.page; _regAnchor = _regShown.anchor; }
        _regOrderWanted = null;
        _regSyncControls();
        _regBusy(false);
        _regAnnOnDraw = false;
        if (v && v.tooBig) _regNotify(REG_MSG_WORKER);
        if (_regRendering) _regAnnSkip = true;   // answered at once (no worker): the count that regSetState says next is not said (the net did not change)
        if (opts.fail) opts.fail(v);
        return;
    }
    const list = _regEl('reg-list');
    if (!list) return;
    const spec = v.spec, focusFile = _regFocusedTileFile();
    if (v.reset) { regState.mirrorEqual = false; regState.onePerPicture = false; regState.oneDirection = false; regState.lengths = []; }
    regState.page = v.page; _regAnchor = v.anchor;
    if (_regSelNet !== regSelNetKey()) { _regSel = []; _regSelNet = regSelNetKey(); }   // a selection belongs to ONE view (net and group)
    const net = _regNet(spec);
    list.textContent = '';
    _regTileSeq = 0;
    _regPageEntries.clear();
    const rotation = v.group === 'rotation';
    for (const f of v.families) {
        for (const e of (f.main || f.dreh.concat(f.spiegel))) _regPageEntries.set(e.file, e);
        const n = regFamilySize(f), name = lkFamilyName(f.z1, f.z2);
        const sec = document.createElement('div');   // task 319g: a group without a box of its own (display: contents), its tiles run on in the one grid of the list
        sec.className = 'reg-family';
        sec.setAttribute('role', 'group'); sec.setAttribute('aria-label', regFamilyLabel(f) + ', ' + n + (n === 1 ? ' form' : ' forms'));   // the name carries the visible mark (label in name)
        const mark = name + ' (' + n + ')', es = rotation ? _regRotationOrder(f) : f.main;
        es.forEach((e, i) => sec.appendChild(_regCell(net, e, rotation, i === 0 ? mark : '')));
        list.appendChild(sec);
    }
    list.className = 'reg-list' + (_regNoSub ? ' reg-nosub' : '');
    _regShown = v;
    const host = _regEl('register-view');
    if (host) host.setAttribute('data-size', regState.size);
    const netGroup = _regEl('reg-ctl-net');   // task 319f: the line "Hexagon · order 9 · …" is gone; the net is the name of the net group and its title (data-net: the code, for the tests)
    if (netGroup) { const nm = 'Net: ' + regShapeWord(spec.shape) + ', order ' + spec.ordnung + ', position ' + spec.lage; netGroup.setAttribute('aria-label', nm); netGroup.setAttribute('title', nm); netGroup.setAttribute('data-net', regNetCode(spec)); }
    const count = _regEl('reg-count');
    if (count) count.textContent = v.total + (v.total === 1 ? ' form' : ' forms');
    // task 315 / 319c / 319f: the page number is a field in a stepper (one, in the fixed control row), "/N" stays plain text; a single page (or none) makes the field read-only (aria-disabled), the chevrons are blocked with a reason
    { const e = _regEl('reg-page-info'); if (e) e.textContent = '/' + v.pageCount; }   // task 319f: "/N" (no word), the field is named "Page x of N" (_regSyncPager)
    _regSyncPager(v.pageCount);
    _regSyncControls();
    regSelRefresh(false);
    if (focusFile) { const t = _regTileOf(focusFile); if (t && typeof t.focus === 'function') t.focus(); }
    _regBusy(false);
    if (opts.after) opts.after(v);
    if (_regAnnOnDraw) regAnnounceCount();
    regState.lastMs = (typeof performance !== 'undefined' ? performance.now() : 0) - t0;
    _regDupStart(v, list);
}

// ---- task 320b: the mark of the same picture ("≡ n") on the tile and the line "Same picture in this net" in the bar ----------------------------------------------------
// The classes are NOT part of the first page: the page is drawn without them (data-dup="pending") and asks for them afterwards (op dup, channel dup). They arrive as plain data { file: { n, anchor, others, ... } }
// and are put on the page by _regDupApply: a span.reg-dup behind the button in the cell (over the tile, never in the flow: no box moves) and the longer name of the button. Nothing is announced when they arrive.
let _regDupMap = new Map();    // file -> class of the drawn page and of the bar (n, anchor, others; othersDisplay / all / allDisplay when they came from regDupPlain)
function _regDupStart(v, list) {
    _regDupMap = new Map();
    _regDupState = v.dupReady ? 'ready' : 'pending'; _regSyncDupToggles();
    if (v.dupReady) {   // the classes of the net were ready before the page: they are in the entries, no second way
        const m = {};
        for (const [f, e] of _regPageEntries) if (e.dup) m[f] = e.dup;
        _regDupApply(v, { key: v.key, group: v.group, map: m });
        return;
    }
    list.setAttribute('data-dup', 'pending');
    const files = [..._regPageEntries.keys()];
    const ask = () => { if (_regShown !== v) return; _regCall('dup', [v.spec, v.group, files], 'dup', m => { if (!m || m.tooBig) { list.setAttribute('data-dup', 'off'); if (_regShown === v) { _regDupState = 'off'; _regSyncDupToggles(); } return; } _regDupApply(v, m); }); };
    if (_regBk.mode !== 'worker' && typeof setTimeout === 'function') setTimeout(ask, 0); else ask();   // without a worker the answer is computed here: after the page has been drawn
}
function _regDupName(label, c, file) {
    const k = c.n - 1;
    return label + ', same picture as ' + k + ' other ' + (k === 1 ? 'spelling' : 'spellings') + ' in this net' + (c.anchor === file ? ', shown first' : '');
}
function _regDupApply(v, m) {
    if (_regShown !== v || !m || m.key !== v.key || m.group !== v.group) return;   // REG_DUP_STALE: the answer belongs to another page (another net, group or page): no marks of the old net
    const list = _regEl('reg-list');
    if (!list) return;
    for (const cell of list.querySelectorAll('div.reg-cell')) {
        const b = cell.querySelector('button.reg-tile'), f = b ? b.getAttribute('data-file') : null, c = f ? m.map[f] : null;
        if (!c || cell.querySelector('span.reg-dup')) continue;
        const sp = document.createElement('span');
        sp.className = 'reg-dup'; sp.setAttribute('aria-hidden', 'true'); sp.textContent = '\u2261 ' + c.n;
        cell.appendChild(sp);   // the last child: the button keeps its place and its innerHTML
        b.setAttribute('aria-label', _regDupName(b.getAttribute('aria-label'), c, f));
    }
    for (const f of Object.keys(m.map)) _regDupMap.set(f, m.map[f]);
    list.setAttribute('data-dup', 'ready');
    _regDupState = 'ready'; _regSyncDupToggles();
    const bar = list.querySelector('div.reg-bar');
    if (bar && _regSel.length === 1) _regBarDupFill(bar, _regSel[0].file);
    if (regState.onePerPicture && !v.onePerApplied) {   // task 320c: "One per picture" was on before the classes came: ONE new page of the same place (the page and its family stay, a found tile stays in sight), the count is said
        const fd = _regFound;
        regRender({ late: true, focus: fd ? [fd.file] : null, after: fd ? v2 => { _regMarkHit(fd.file); if (fd.note) fd.note(v2); } : null });
        regAnnounceCount();
    }
}
// the line of the bar: always there (a fixed height), empty and hidden unless exactly one orbit is selected and its tile has a class. The class comes from the page's map, or (a selection over pages) from op dup
function _regBarDupFill(bar, file) {
    const row = bar.querySelector('div.reg-bar-dup'), listEl = row ? row.querySelector('div.reg-bar-dup-list') : null;
    if (!row || !listEl || row.getAttribute('data-file') === file && row.getAttribute('data-state') === 'full') return;
    const c = _regDupMap.get(file);
    if (!c || !c.allDisplay) {
        if (_regSel.length !== 1 || _regSel[0].file !== file) return;
        const l = _regEl('reg-list'), onPage = _regPageEntries.has(file), state = l ? l.getAttribute('data-dup') : null;
        if (onPage && state === 'pending') return;            // the page's answer is on its way and fills the line
        if (onPage && state === 'ready' && !c) return;        // the page knows all its tiles: this one has no class
        _regBarDupAsk(bar, file);
        return;
    }
    listEl.textContent = '';
    c.all.forEach((f, i) => {
        const short = c.allDisplay[i].replace(/^\S+\s+/, '');
        if (f === file) { const s = document.createElement('span'); s.className = 'reg-bar-dup-cur'; s.setAttribute('aria-current', 'true'); s.textContent = short; listEl.appendChild(s); return; }
        const b = _regButton(short, {});
        b.classList.add('reg-bar-dup-btn');
        b.setAttribute('aria-label', 'Open ' + c.allDisplay[i] + (f === c.anchor ? ', shown first' : ''));
        b.addEventListener('click', () => regSearch(f));   // the file name, not the display name (a display name can be in both groups)
        listEl.appendChild(b);
    });
    row.setAttribute('data-file', file); row.setAttribute('data-state', 'full'); row.removeAttribute('aria-hidden');
}
function _regBarDupAsk(bar, file) {
    const spec = regNetSpec(regState.shape, regState.order, regState.lage), shown = _regShown;
    _regCall('dup', [spec, regState.group, [file]], 'dupbar', m => {
        if (!m || m.tooBig || _regShown !== shown || _regSel.length !== 1 || _regSel[0].file !== file) return;
        const c = m.map[file], l = _regEl('reg-list'), b = l && l.querySelector ? l.querySelector('div.reg-bar') : null;
        if (!c || !b) return;
        _regDupMap.set(file, c);
        _regBarDupFill(b, file);
    });
}

// ---- Operation (task 305): find a form, recently viewed, open by hash ------------------------------------------------------------------------------------------
// Every text from outside passes regGate BEFORE regParse (sigParseFile) and never reaches the parser otherwise (REG_GATE).
const REG_INPUT_MAX = 512;                                // = the limit of pasteFormCandidate in ui-open-file.js
const REG_TOKEN_MAX = 16;                                 // the longest token of any listed form has 7 characters (checked by the test)
const REG_RAW_MAX = 16384;                                // a stored text over 16 KB is not parsed at all
const REG_RECENT_KEY = 'wof-register-recent', REG_RECENT_MAX = 12;   // localStorage: { v: 1, forms: [file names, newest first] }
const REG_MSG = { notForm: 'Not a form name', tooLarge: 'Order too large', noSuch: 'No such form in this net', check: 'Check value does not match', twice: 'Orbit listed twice' };
const REG_DISPLAY = /^([1-9]\d{0,2})(q|d|\*)([12])\/([346])\*\s+(\S.*)$/;   // 4q2/4* 52a+66d, hexagon 4*1/6* 32a
let _regRecent = [];                                      // file names, newest first
const _regRecentDisplay = new Map();                      // file -> display form (for the buttons)
let _regAltFile = null;                                   // the rotation reading of an ambiguous display form

// the text of a search / a hash / a file name -> the text to look up, or null (empty, over the limit)
function regNormalizeInput(raw) {
    if (typeof raw !== 'string') return null;
    let t = raw.trim();
    if (t.length === 0 || t.length > REG_INPUT_MAX) return null;
    if (!/\s/.test(t)) t = t.replace(/^.*[\\/]/, '');     // a path in front of a file name (a display form has a space and keeps its slash)
    t = /\.session\.json$/i.test(t) ? t.replace(/\.session\.json$/i, '') : t.replace(/\.(png|svg|json)$/i, '');
    return t.length ? t : null;
}
// a display form (4q2/4* 52a+66d) -> the two file names it can mean [main, rotation]; null when the text is no display form. Text only: no parser is called.
function regDisplayToFiles(text) {
    const m = REG_DISPLAY.exec(text);
    if (!m) return null;
    const toks = m[5].split(/\s*\+\s*/), head = m[1] + (m[2] === '*' ? 's' : m[2]) + m[3] + '_' + m[4];
    const rot = toks.map(t => t.replace(/[A-N]/g, '').replace(/_/g, 'u'));
    return [head + 's_' + catalogSegmentV2(toks), head + 'r_' + catalogSegmentV2(rot)];
}
// one file name -> { ok, form } | { ok: false, msg }; the gate first
function regLookup(text) {
    const hm = typeof text === 'string' ? REG_FORM_HEAD.exec(text) : null;
    if (!regGate(text)) return { ok: false, msg: hm ? REG_MSG.tooLarge : REG_MSG.notForm };   // REG_ORDER: the limit of the core (gridMaxOrdnung / LAGE2_MAX), before the parser
    if (text.split('_').some(t => t.length > REG_TOKEN_MAX)) return { ok: false, msg: REG_MSG.notForm };   // a run of characters is no token
    if (hm) _regCacheTouch(hm[2] === 'd' ? 'triangle|' + (+hm[1]) + '|' + hm[3] : hm[2] === 'q' ? 'square|' + (+hm[1]) + '|' + hm[3] : 'hex|' + (+hm[1]) + '|' + hm[3]);   // the parser builds the tables of this net: it counts in the cache
    const r = regParse(text);
    if (r.ok) {
        const seen = new Set();
        for (const l of r.form.lines) {   // REG_TWICE: the same orbit twice (same key and h), also written in two ways
            const k = l.key.z1 + '|' + l.key.z2 + '|' + l.key.buchstabe + '|' + (l.key.gegen ? 1 : 0) + '|' + l.h;
            if (seen.has(k)) return { ok: false, msg: REG_MSG.twice };
            seen.add(k);
        }
        return { ok: true, form: r.form };
    }
    const why = String(r.reason || '');
    return { ok: false, msg: /^check value/.test(why) ? REG_MSG.check : /^(characters|head|not a string)/.test(why) ? REG_MSG.notForm : REG_MSG.noSuch };
}
// raw text -> { ok, form, alt } | { ok: false, msg }. alt = the rotation form when a display form reads as both (the main form wins)
function regFindForm(raw) {
    const text = regNormalizeInput(raw);
    if (text === null) return { ok: false, msg: REG_MSG.notForm };
    const cands = regDisplayToFiles(text) || [text];
    const found = [];
    let failure = null;
    for (const c of cands) { const r = regLookup(c); if (r.ok) found.push(r.form); else if (!failure) failure = r; }
    if (!found.length) return failure;
    return { ok: true, form: found[0], alt: found.length > 1 ? found[1] : null };
}
// the single-orbit file names of a form, in the order of its lines
function regOrbitFiles(form) {
    const out = [];
    for (const l of form.lines) {
        const one = form.kind === 'rotation' ? sigFormFromRotationLines(form.grid, [{ key: l.key, h: l.h }]) : sigFormFromKeys(form.grid, [l.key]);
        if (one) out.push(one.file);
    }
    return out;
}

// task 319f: the messages of the SEARCH (found, not a form, order too large, the other reading) are a floating field under the search field (#reg-search-msg), with the action button inside.
// It stays until the next search, the next input, Escape or its close button (no timer). Said once through #reg-live. A short confirmation without an action goes through regConfirm (a notice).
function regMsgClear() {
    const box = _regEl('reg-search-msg'), m = _regEl('reg-msg'), a = _regEl('reg-msg-action'), inp = _regEl('reg-search-input');
    if (box) { box.hidden = true; box.classList.remove('is-error'); }
    if (m) m.textContent = '';
    if (a) { a.hidden = true; a.textContent = ''; }
    _regAltFile = null;
    if (inp) { inp.setAttribute('aria-describedby', 'reg-search-hint'); inp.removeAttribute('aria-invalid'); }
}
function regSetMessage(text, action, isError) {
    regMsgClear();
    if (!text) return;
    const box = _regEl('reg-search-msg'), m = _regEl('reg-msg'), a = _regEl('reg-msg-action'), inp = _regEl('reg-search-input');
    if (m) m.textContent = text;
    if (box) { box.hidden = false; box.classList.toggle('is-error', !!isError); }
    if (a && action) { a.textContent = action.label; a.hidden = false; _regAltFile = action.file; }
    if (inp) { inp.setAttribute('aria-describedby', 'reg-search-hint reg-msg'); if (isError) inp.setAttribute('aria-invalid', 'true'); }
    regAnnounce(text);
}
// a short confirmation without an action (Recently viewed cleared, Copied …): a notice (UI.notify, the studio's pattern); #reg-live says it once through the observer (_regWatchNotices)
function regConfirm(text, kind) { _regNotify(text, kind ? { kind: kind } : {}); }

// show a form: net, group, page, the tile highlighted and focused (the filters that would hide it are reset: regViewPage). form and files: plain data (regFindPlain)
function regOpenForm(form, files, onDrawn) {
    const g = form.grid;
    regState.shape = g.shape; regState.order = g.ordnung; regState.lage = g.lage; regState.group = form.kind === 'rotation' ? 'rotation' : 'main';
    regState.page = 0; _regAnchor = null; _regOrderWanted = null;
    _regSel = []; _regSelNet = regSelNetKey();
    const fill = files.length >= 2 && files.length <= REG_SEL_MAX;   // a form of 2..4 orbits fills the Combine selection
    if (fill) _regSel = form.lines.map((l, i) => ({ file: files[i], key: l.key, h: l.h }));
    _regFound = { file: files[0], note: onDrawn || null };
    regRender({ focus: files, after: v => { regHighlight(files[0]); if (onDrawn) onDrawn(v); } });
    return { orbits: files.length, over: files.length > REG_SEL_MAX };
}
function _regMarkHit(file) {   // the hit mark without the focus (a draw that comes late must not take the focus from where the user is)
    const list = _regEl('reg-list'), tile = list ? [...list.querySelectorAll('button.reg-tile')].find(b => b.getAttribute('data-file') === file) : null;
    if (tile) { for (const b of list.querySelectorAll('.reg-hit')) b.classList.remove('reg-hit'); tile.classList.add('reg-hit'); }
}
function regHighlight(file) {
    const list = _regEl('reg-list');
    if (!list) return null;
    for (const b of list.querySelectorAll('.reg-hit')) b.classList.remove('reg-hit');
    const tile = [...list.querySelectorAll('button.reg-tile')].find(b => b.getAttribute('data-file') === file);
    if (tile) { tile.classList.add('reg-hit'); if (typeof tile.focus === 'function') tile.focus(); }
    return tile || null;
}

// the one entry of the search, a recently-viewed button and the hash
// task 319d: the full check runs where the tables are (the worker); the answer comes as plain data. Returns the result when it is answered at once (without a worker), else null.
function regSearch(raw, alt) {
    let out = null;
    regMsgClear();   // task 319f: the message of the last search goes with the next one
    _regCall('find', [raw], 'find', r => {
        out = r;
        if (!r) { regSetMessage(REG_MSG.notForm, null, true); return; }
        if (r.tooBig) { _regNotify(REG_MSG_WORKER); return; }
        if (!r.ok) { regSetMessage(r.msg, null, true); return; }
        // task 320c: "Found … (same picture as …)" when "One per picture" hid the spelling that was looked for (the filter went off, the spelling is shown, not its anchor). The view says it when it is drawn:
        // before the message exists (no worker) it is kept, after it (worker, or the draw that comes late) the message is set again.
        let base = null, act = null, lastText = null, pend = null;
        const put = name => { if (base === null) { pend = name; return; } if (lastText !== null && _regEl('reg-msg') && _regEl('reg-msg').textContent !== lastText) return; const t = base + (name ? ' (same picture as ' + name + ')' : ''); if (t === lastText) return; lastText = t; regSetMessage(t, act); };
        const o = regOpenForm(r.form, r.files, v => put(v && v.sameAs ? v.sameAs : null));
        base = 'Found ' + r.form.display + (o.over ? '. This form has ' + o.orbits + ' orbits; Combine builds up to ' + REG_SEL_MAX : '');
        act = !alt && r.alt ? { label: 'Show as rotation form', file: r.alt.file } : null;
        put(pend);
        regRecentAdd(r.form.file, r.form.display);
    });
    return out;
}
function regOpenHash() {
    if (typeof location === 'undefined') return;
    let h = String(location.hash || '').replace(/^#/, '');
    if (!h) return;
    try { h = decodeURIComponent(h); } catch (e) { regSetMessage(REG_MSG.notForm, null, true); return; }
    const input = _regEl('reg-search-input');
    if (input) input.value = h;
    regSearch(h);
}

// ---- recently viewed: at most 12 file names of forms that passed the gate, localStorage in try/catch, memory only without storage ------------------------------
function regRecentLoad() {
    const out = [];
    try {
        const raw = localStorage.getItem(REG_RECENT_KEY);
        if (typeof raw !== 'string' || raw.length > REG_RAW_MAX) return out;   // REG_RAW: not parsed
        const o = JSON.parse(raw);
        if (o && o.v === 1 && Array.isArray(o.forms)) for (const f of o.forms) {
            if (typeof f !== 'string' || f.length > REG_INPUT_MAX || out.length >= REG_RECENT_MAX || out.indexOf(f) >= 0) continue;   // REG_LEN
            if (regRecentGate(f)) out.push(f);   // task 319d: the gate only (cheap); the full check runs when the entry is chosen (regSearch). The display form is not known yet: the list shows the file name
        }
    } catch (e) { /* no storage or damaged: start empty */ }
    for (const k of [..._regRecentDisplay.keys()]) if (out.indexOf(k) < 0) _regRecentDisplay.delete(k);
    return out;
}
function regRecentSave() { try { localStorage.setItem(REG_RECENT_KEY, JSON.stringify({ v: 1, forms: _regRecent })); } catch (e) { /* memory only */ } }
// task 319d: what a stored or added name must pass without the parser: the head and the limit of the core (regGate), no token longer than REG_TOKEN_MAX, a file name of its own (no display form)
function regRecentGate(f) { return typeof f === 'string' && f.length <= REG_INPUT_MAX && regGate(f) && !f.split('_').some(t => t.length > REG_TOKEN_MAX); }   // REG_RECENT_GATE
function regRecentAdd(file, display) {   // the callers hand in a form that has passed the full check
    if (!regRecentGate(file)) return;
    _regRecentDisplay.set(file, display);
    _regRecent = [file].concat(_regRecent.filter(f => f !== file)).slice(0, REG_RECENT_MAX);
    for (const k of [..._regRecentDisplay.keys()]) if (_regRecent.indexOf(k) < 0) _regRecentDisplay.delete(k);   // REG_DISPLAY_TRIM
    regRecentSave(); regRecentRender();
}
function regRecentClear() { _regRecent = []; try { localStorage.removeItem(REG_RECENT_KEY); } catch (e) { /* memory only */ } regRecentRender(); regConfirm('Recently viewed cleared'); }
// task 319c: recently viewed as the suggestions of the search field: an editable combobox (role=combobox on the input, role=listbox / option below). The list opens while the field has focus
// and is empty; Escape closes only the list (never clears the field or the selection); Down opens it again; the last option "Clear list" runs regRecentClear and leaves the focus in the field.
let _regSuggestActive = -1;
function _regSuggestList() { return _regEl('reg-suggest'); }
function _regSuggestOptions() { const l = _regSuggestList(); return l ? [...l.querySelectorAll('[role="option"]')] : []; }
function regSuggestIsOpen() { const l = _regSuggestList(); return !!l && !l.hidden; }
function regSuggestClose() {
    const l = _regSuggestList(), inp = _regEl('reg-search-input');
    _regSuggestActive = -1;
    if (l) { l.hidden = true; for (const o of _regSuggestOptions()) { o.classList.remove('is-active'); o.setAttribute('aria-selected', 'false'); } }
    if (inp) { inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); }
}
function regSuggestOpen() {
    const l = _regSuggestList(), inp = _regEl('reg-search-input');
    if (!l || !inp || !_regRecent.length || inp.value !== '') return;
    l.hidden = false; inp.setAttribute('aria-expanded', 'true');
}
function _regSuggestSet(i) {
    const opts = _regSuggestOptions(), inp = _regEl('reg-search-input');
    _regSuggestActive = i;
    opts.forEach((o, k) => { o.classList.toggle('is-active', k === i); o.setAttribute('aria-selected', k === i ? 'true' : 'false'); });
    if (inp) { if (opts[i]) inp.setAttribute('aria-activedescendant', opts[i].id); else inp.removeAttribute('aria-activedescendant'); }
    if (opts[i] && typeof opts[i].scrollIntoView === 'function') opts[i].scrollIntoView({ block: 'nearest' });
}
function regSuggestChoose(opt) {
    if (!opt) return;
    if (opt.getAttribute('data-clear') !== null) { regRecentClear(); return; }
    const f = opt.getAttribute('data-recent'), inp = _regEl('reg-search-input');
    regSuggestClose();
    if (inp) inp.value = f;
    regSearch(f);
}
function _regSuggestKey(e) {
    const opts = _regSuggestOptions(), open = regSuggestIsOpen(), inp = _regEl('reg-search-input');
    const stop = () => { if (typeof e.preventDefault === 'function') e.preventDefault(); };
    if (e.key === 'Escape') {
        if (open) { stop(); if (typeof e.stopPropagation === 'function') e.stopPropagation(); regSuggestClose(); return; }
        const box = _regEl('reg-search-msg');
        if (box && !box.hidden) { stop(); if (typeof e.stopPropagation === 'function') e.stopPropagation(); regMsgClear(); }   // task 319f: Escape closes the message field; the focus stays in the search field
        return;
    }
    if (e.key === 'ArrowDown') {
        if (!open) { if (inp && inp.value === '' && _regRecent.length) { stop(); regSuggestOpen(); } return; }
        stop(); _regSuggestSet((_regSuggestActive + 1) % opts.length); return;
    }
    if (e.key === 'ArrowUp' && open) { stop(); _regSuggestSet(_regSuggestActive <= 0 ? opts.length - 1 : _regSuggestActive - 1); return; }
    if (e.key === 'Enter' && open && _regSuggestActive >= 0) { stop(); regSuggestChoose(opts[_regSuggestActive]); }
}
function _regBuildSuggest() {
    const inp = _regEl('reg-search-input'), l = _regSuggestList();
    if (!inp || !l) return;
    inp.setAttribute('role', 'combobox'); inp.setAttribute('aria-haspopup', 'listbox'); inp.setAttribute('aria-controls', 'reg-suggest'); inp.setAttribute('aria-expanded', 'false'); inp.setAttribute('aria-autocomplete', 'none');
    inp.addEventListener('focus', regSuggestOpen);
    inp.addEventListener('blur', regSuggestClose);
    inp.addEventListener('input', () => { regMsgClear(); if (inp.value === '') regSuggestOpen(); else regSuggestClose(); });   // task 319f: typing ends the message of the last search
    inp.addEventListener('keydown', _regSuggestKey);
}
function regRecentRender() {
    const list = _regSuggestList();
    if (!list) return;
    list.textContent = '';
    _regRecent.forEach((f, i) => {
        const o = document.createElement('li');
        o.id = 'reg-suggest-' + i; o.setAttribute('role', 'option'); o.setAttribute('aria-selected', 'false'); o.setAttribute('data-recent', f); o.textContent = _regRecentDisplay.get(f) || f;
        list.appendChild(o);
    });
    if (_regRecent.length) {
        const c = document.createElement('li');
        c.id = 'reg-suggest-clear'; c.setAttribute('role', 'option'); c.setAttribute('aria-selected', 'false'); c.setAttribute('data-clear', '1'); c.textContent = 'Clear list';
        list.appendChild(c);
    }
    for (const o of _regSuggestOptions()) {   // a press must not take the focus from the field (the list would close before the click)
        o.addEventListener('pointerdown', ev => { if (typeof ev.preventDefault === 'function') ev.preventDefault(); });
        o.addEventListener('mousedown', ev => { if (typeof ev.preventDefault === 'function') ev.preventDefault(); });
        o.addEventListener('click', () => regSuggestChoose(o));
    }
    _regSuggestActive = -1;
    if (!_regRecent.length) regSuggestClose();
}

// ---- selection, the bar under the row of the tile, the actions (task 305) ---------------------------------------------------------------------------------------------
const REG_SEL_MAX = 4;   // orbits in one selection (Combine: up to 4)
let _regSel = [];        // [{ file (one orbit), key, h }] of one view
let _regSelNet = null;
let _regLastTile = null; // the file of the tile last operated, for the focus after Esc

function regSelNetKey() { return regState.shape + '|' + regState.order + '|' + regState.lage + '|' + regState.group; }
function _regTileOf(file) { const list = _regEl('reg-list'); return list ? [...list.querySelectorAll('button.reg-tile')].find(b => b.getAttribute('data-file') === file) || null : null; }
function _regFocusedTileFile() {
    const a = typeof document !== 'undefined' ? document.activeElement : null;
    return a && typeof a.getAttribute === 'function' && a.getAttribute('data-file') && (!a.classList || a.classList.contains('reg-tile')) ? a.getAttribute('data-file') : null;
}
function regSelToggle(file) {
    _regLastTile = file;
    const wasEmpty = !_regSel.length;
    const i = _regSel.findIndex(o => o.file === file);
    if (i >= 0) _regSel.splice(i, 1);
    else {
        const e = _regPageEntries.get(file);   // task 319d: key and h of the drawn entry (the worker parsed it), not the parser here
        if (!e) return;
        if (_regSel.length >= REG_SEL_MAX) { regBarNote('At most ' + REG_SEL_MAX + ' orbits'); return; }   // task 315: in the bar, not in the message line above the list
        _regSel.push({ file: file, key: Object.assign({}, e.key), h: e.h });
    }
    const opening = wasEmpty && _regSel.length;
    regSelRefresh(true, f => { if (opening) regAnnounce('Selected ' + f.display + ' · Open in Studio, Copy name, Copy link'); });   // task 311: the bar opens (once, not at close, not at a rename)
}
function regSelClear(refocus) {
    _regSel = [];
    regSelRefresh(false);
    if (refocus && _regLastTile) { const t = _regTileOf(_regLastTile); if (t && typeof t.focus === 'function') t.focus(); }
}

function _regCopyField(text) {   // last resort: the name in a read-only field, selected
    const list = _regEl('reg-list'), f = list ? list.querySelector('input.reg-bar-copy') : null;
    if (!f) return;
    f.hidden = false; f.value = text;
    if (typeof f.focus === 'function') f.focus();
    if (typeof f.select === 'function') f.select();
}
async function regCopy(text, what) {
    try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') { await navigator.clipboard.writeText(text); regConfirm('Copied ' + what); return true; }
    } catch (e) { /* denied: the fallback */ }
    try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta);
        if (typeof ta.select === 'function') ta.select();
        const ok = typeof document.execCommand === 'function' && document.execCommand('copy') === true;
        if (typeof ta.remove === 'function') ta.remove();
        if (ok) { regConfirm('Copied ' + what); return true; }
    } catch (e) { /* no copy at all */ }
    _regCopyField(text);
    regConfirm('Copy failed. The ' + what + ' is selected: press Ctrl/Cmd+C', 'error');
    return false;
}
// The link of the Studio for a form: the v2 link of the catalog for a main-group form; ?form=<file name> for a rotation form (task 306; the studio reads it through the gate of ui-open-file.js)
function regStudioHref(form) {
    if (!form) return null;
    if (form.kind === 'rotation') return 'index.html?form=' + encodeURIComponent(form.file);
    return catalogLinkV2({ grid: form.grid, lines: form.tokens });
}
function regShareLink(form) {
    const base = typeof location !== 'undefined' ? String(location.href || '').replace(/#.*$/, '') : 'gallery.html';
    return base + '#' + form.file;
}

// task 315: a text line in the selection bar (visible where the click was), announced once through #reg-live. It lives in the bar element: every rebuild of the bar
// (select, deselect, page or filter change, close) removes it. regSetMessage is NOT used, so the message line above stays as it was and nothing is announced twice.
function regBarNote(text) {
    const list = _regEl('reg-list'), bar = list && list.querySelector ? list.querySelector('div.reg-bar') : null, note = bar && bar.querySelector ? bar.querySelector('p.reg-bar-note') : null;
    if (!note) { regConfirm(text); return; }
    note.textContent = text; note.removeAttribute('aria-hidden');
    if (typeof note.scrollIntoView === 'function') note.scrollIntoView({ block: 'nearest' });   // the bar can lie above or below the tile that was clicked: scroll only if the note is out of view
    regAnnounce(text);
}
function _regBarButton(text, fn) { const b = _regButton(text, {}); b.addEventListener('click', fn); return b; }
function regBuildBar(form) {
    const bar = document.createElement('div');
    bar.id = 'reg-bar'; bar.className = 'reg-bar';
    bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Selected form');
    const g = form.grid, net = _regNet(regNetSpec(g.shape, g.ordnung, g.lage));
    const fig = document.createElement('div');
    fig.className = 'reg-bar-tile';
    fig.innerHTML = regTileSVG(net, { file: form.file, key: form.lines[0].key, multi: true, conns: form.conns }, form.kind === 'rotation', undefined, 'rb');
    const info = document.createElement('div');
    info.className = 'reg-bar-info';
    const disp = document.createElement('div'); disp.className = 'reg-bar-display'; disp.textContent = form.display;
    const file = document.createElement('code'); file.className = 'reg-bar-file'; file.textContent = form.file;
    const cnt = document.createElement('div'); cnt.className = 'reg-bar-count'; cnt.textContent = form.lines.length + (form.lines.length === 1 ? ' orbit' : ' orbits');
    info.appendChild(disp); info.appendChild(file); info.appendChild(cnt);
    const acts = document.createElement('div');
    acts.className = 'reg-bar-actions';
    const href = regStudioHref(form);
    const a = document.createElement('a');
    a.className = 'reg-btn reg-link'; a.setAttribute('href', href); a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); a.textContent = 'Open in Studio';   // task 315: a new tab; a real link clicked by the user, so no popup blocker
    a.addEventListener('click', () => regRecentAdd(form.file, form.display));
    acts.appendChild(a);
    acts.appendChild(_regBarButton('Copy name', () => { regRecentAdd(form.file, form.display); regCopy(form.file, 'name'); }));
    acts.appendChild(_regBarButton('Copy link', () => { regRecentAdd(form.file, form.display); regCopy(regShareLink(form), 'link'); }));
    if (typeof organOpen === 'function') {   // task 323b: Play opens the Form organ (main forms only; in the rotation forms the button stays, locked, with its reason)
        const play = document.createElement('button');
        play.type = 'button'; play.className = 'reg-btn reg-play'; play.id = 'reg-play'; play.innerHTML = _regIcon('play') + ' Play';
        if (form.kind === 'rotation') { play.setAttribute('aria-disabled', 'true'); play.classList.add('reg-disabled'); play.addEventListener('click', () => regBarNote('Only in main forms.')); }
        else play.addEventListener('click', () => organOpen({ sel: _regSel.map(o => ({ key: o.key, h: o.h })), returnFile: _regLastTile }));
        acts.appendChild(play);
    }
    acts.appendChild(_regBarButton('Close', () => regSelClear(true)));
    const dup = document.createElement('div'); dup.className = 'reg-bar-dup'; dup.setAttribute('role', 'group'); dup.setAttribute('aria-labelledby', 'reg-bar-dup-label'); dup.setAttribute('aria-hidden', 'true');   // task 320b: always there (a fixed place), empty and hidden without a class
    const dl = document.createElement('span'); dl.id = 'reg-bar-dup-label'; dl.className = 'reg-bar-dup-label'; dl.textContent = 'Same picture in this net:';
    const dlist = document.createElement('div'); dlist.className = 'reg-bar-dup-list';
    dup.appendChild(dl); dup.appendChild(dlist);
    const note = document.createElement('p'); note.className = 'reg-bar-note'; note.setAttribute('aria-hidden', 'true');   // task 319g: always there (a fixed place, no jumping height); aria-hidden until it has a text (said through #reg-live)
    bar.appendChild(fig); bar.appendChild(info); bar.appendChild(acts); bar.appendChild(dup); bar.appendChild(note);
    const cf = document.createElement('input'); cf.id = 'reg-bar-copy'; cf.className = 'reg-input reg-bar-copy'; cf.setAttribute('readonly', ''); cf.setAttribute('aria-label', 'Name to copy'); cf.hidden = true;
    bar.appendChild(cf);
    return bar;
}
// task 319g: the bar stands in the DOM right behind the cell of the last selected tile (Tab goes from the tile to the bar); in the grid it fills a whole row (grid-column: 1 / -1) and, with
// grid-auto-flow: dense, the rest of the row of that tile fills up above it. The tile that was operated stays where it is: the scroll position is corrected by the shift of that tile (_regKeepTile)
function _regPlaceBar(bar) {
    const list = _regEl('reg-list');
    let tile = null;   // the last selected tile that is on this page (a selection can reach over pages)
    for (let i = _regSel.length - 1; i >= 0 && !tile; i--) tile = _regTileOf(_regSel[i].file);
    const cell = tile && tile.parentNode;
    if (!cell || !cell.parentNode) { list.insertBefore(bar, list.firstChild || null); return; }
    cell.parentNode.insertBefore(bar, cell.nextSibling || null);
}
// the tile the page keeps still: the one last operated (or the last selected one)
function _regAnchorTile() {
    const t = _regLastTile ? _regTileOf(_regLastTile) : null;
    if (t) return t;
    for (let i = _regSel.length - 1; i >= 0; i--) { const x = _regTileOf(_regSel[i].file); if (x) return x; }
    return null;
}
// runs fn (which removes / inserts the bar) and corrects the scroll position by the shift of the anchor tile: only the DIFFERENCE is corrected, so a browser that anchors by itself (overflow-anchor is
// off on the list, but a browser may anchor anyway) leaves nothing to do, and the correction is made once, never back and forth
function _regKeepTile(fn) {
    const t = _regAnchorTile(), top = x => x.getBoundingClientRect().top;
    const y0 = t && typeof t.getBoundingClientRect === 'function' ? top(t) : null;
    fn();
    if (y0 === null) return;
    const d = top(t) - y0;
    if (Math.abs(d) >= 0.5 && typeof window !== 'undefined' && typeof window.scrollTo === 'function') window.scrollTo(window.scrollX || 0, window.scrollY + d);   // scrollTo, not scrollBy: ui-layers.js is the one script with scrollBy (test-timeline-strip)
}
// task 319d: the form of the selection comes from regSelPlain (the worker, or here without it); after(form) runs when the bar stands
function regSelRefresh(opened, after) {
    const list = _regEl('reg-list');
    if (!list) return;
    const dropBar = () => { const old = list.querySelector('div.reg-bar'); if (old && typeof old.remove === 'function') old.remove(); };
    const sel = new Set(_regSel.map(o => o.file));
    for (const b of list.querySelectorAll('button.reg-tile')) _regPressed(b, sel.has(b.getAttribute('data-file')));
    if (!_regSel.length) { _regKeepTile(dropBar); _regCall('sel', [null, null, []], 'sel', () => {}); return; }   // an empty selection outdates a pending bar
    // task 319g: the old bar stays until the new one is there (one change of the page, not two); the tile last operated keeps its place
    const spec = regNetSpec(regState.shape, regState.order, regState.lage), n = _regSel.length;
    _regCall('sel', [spec, regState.group, _regSel.map(o => ({ key: o.key, h: o.h }))], 'sel', form => {
        const l = _regEl('reg-list');
        if (!l) return;
        if (!form || form.tooBig) { _regKeepTile(dropBar); if (_regSel.length) regConfirm('Could not build a name', 'warn'); return; }
        const bar = regBuildBar(form);
        _regKeepTile(() => { dropBar(); _regPlaceBar(bar); });
        if (typeof organWarm === 'function' && regState.group === 'main') organWarm(spec, _regSel.map(o => ({ key: o.key, h: o.h })));   // task 323b: the decomposition for the ring starts now (the worker, queue empty only)
        if (_regSel.length === 1) _regBarDupFill(bar, _regSel[0].file);   // task 320b: after the bar stands (the height is fixed: no shift)
        if (typeof bar.scrollIntoView === 'function') bar.scrollIntoView({ block: 'nearest' });   // only when the bar is not completely in view (the last row of a page): scroll-margin keeps it clear of the fixed block
        if (opened && n === 1) regRecentAdd(form.file, form.display);
        if (after) after(form);
    });
}

function _regOnKey(e) {
    if (e.key === 'Escape' && _regSel.length) { if (typeof e.preventDefault === 'function') e.preventDefault(); regSelClear(true); }
}

// task 319f: the height of what stays fixed on top (the header and the control row; on the phone the header and the page bar) goes to --reg-top-h: scroll-padding-top / scroll-margin-top (gallery.html) keep a focused tile and the start of the list free of it
function _regSyncTopHeight() {
    const top = _regEl('reg-top'), hd = top && top.querySelector ? top.querySelector('.app-header') : null, pb = _regEl('reg-pagebar');
    if (!top || !hd || !pb || typeof top.getBoundingClientRect !== 'function') return;
    const phone = typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 767px)').matches;
    const h = phone ? hd.getBoundingClientRect().height + pb.getBoundingClientRect().height : top.getBoundingClientRect().height;
    document.documentElement.style.setProperty('--reg-top-h', h + 'px');
}
function _regWatchTopHeight() {
    if (typeof document === 'undefined' || !document.documentElement || !document.documentElement.style || typeof document.documentElement.style.setProperty !== 'function') return;
    _regSyncTopHeight();
    if (typeof ResizeObserver === 'function') { const ro = new ResizeObserver(_regSyncTopHeight); for (const id of ['reg-top', 'reg-pagebar']) { const e = _regEl(id); if (e) ro.observe(e); } }
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('resize', _regSyncTopHeight);
}

function initRegister() {
    if (!_regEl('register-view')) return;
    _regBuildNav();
    _regBuildControls();
    _regBuildPager();
    _regBuildSuggest();
    regState.size = regSizeLoad();   // before the first render
    _regSyncSize();
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        for (const q of ['(min-width: 1024px)', '(min-width: 768px)']) { const m = window.matchMedia(q); if (m && m.addEventListener) m.addEventListener('change', () => regRender()); }
    }
    _regStartWorker();   // task 319d: before the first page (the start net goes through the worker too)
    regRender();   // the start net only (4q1 is not the default of regState: see the start values above), never all 36
    const lst = _regEl('reg-list');
    if (lst) lst.addEventListener('keydown', _regOnKey);
    const sf = _regEl('reg-search');
    if (sf) sf.addEventListener('submit', ev => { ev.preventDefault(); const inp = _regEl('reg-search-input'); regSearch(inp ? inp.value : ''); });
    const box = _regEl('reg-search-msg'), cls = _regEl('reg-msg-close');
    if (cls) { cls.innerHTML = _regIcon('close'); cls.addEventListener('click', () => { regMsgClear(); const i2 = _regEl('reg-search-input'); if (i2 && typeof i2.focus === 'function') i2.focus(); }); }
    if (box) box.addEventListener('keydown', ev => { if (ev.key === 'Escape') { if (typeof ev.preventDefault === 'function') ev.preventDefault(); regMsgClear(); const i2 = _regEl('reg-search-input'); if (i2 && typeof i2.focus === 'function') i2.focus(); } });
    _regWatchTopHeight();
    const act = _regEl('reg-msg-action');
    if (act) act.addEventListener('click', () => { if (_regAltFile) regSearch(_regAltFile, true); });   // the rotation reading of the display form: found as itself, no second action
    _regRecent = regRecentLoad(); regRecentRender();
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('hashchange', () => { regOpenHash(); });
    regOpenHash();
}
