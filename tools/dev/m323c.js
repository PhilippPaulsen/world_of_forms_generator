// Auftrag 323c (Plan, nichts gebaut): Kandidaten der Formorgel als Kombinier-Werkzeug.
//   node m323c.js WORKTREE NET [--centres N] [--walk K]
// Liest die echten Dateien des Worktrees (core/, gallery-register.js) in einer vm, ändert nichts.
// Je Mitte: alle "add"-Nachbarn (_regRingNeighbours, dir +1 = ein ganzer Register-Orbit dazu, gleiche Bilder zusammengefasst),
// je Kandidat das Ergebnis S ∪ T: openEnds, touchesEdge (_regRingStats), qMid (neu: Länge in der halb so großen Zelle / Gesamtlänge / 0,25).
// qMid zweimal: (h) Randstücke halb wie der Messwert von 323a, (v) voll wie 324. Unabhängige Gegenrechnung (u): Clip der ganzen Linien des Orbits wie 324.
'use strict';
const path = require('path'), vm = require('vm'), fs = require('fs');
const WT = process.argv[2], NET = process.argv[3];
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? +process.argv[i + 1] : d; };
const NC = arg('--centres', 0), WALK = arg('--walk', 0);
const { loadSignature } = require(path.join(WT, 'tools/signature/load.js'));
const { sb, get } = loadSignature();
vm.runInContext(fs.readFileSync(path.join(WT, 'gallery-register.js'), 'utf8'), sb, { filename: 'gallery-register.js' });
const m = /^(\d+)([dq*])([12])$/.exec(NET);
const grid = get('regNetSpec')({ d: 'triangle', q: 'square', '*': 'hex' }[m[2]], +m[1], +m[3]);
const T = () => Number(process.hrtime.bigint()) / 1e6;
let t0 = T();
const rd = get('regRingEnsure')(grid);
const tEnsure = T() - t0;
const table = get('getLineKeyTable')(grid), P = table._pts, ids = [...P.keys()];
const cell = get('_regRingCell')(grid.shape, grid.ordnung);
const N = rd.E.length;

function clipLen(A, B, poly) {   // Cyrus-Beck, konvexes Polygon gegen den Uhrzeigersinn (wie 324)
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
let cx = 0, cy = 0; for (const c of cell.poly) { cx += c.x / cell.poly.length; cy += c.y / cell.poly.length; }
const scaled = f => cell.poly.map(c => ({ x: cx + (c.x - cx) * f, y: cy + (c.y - cy) * f }));
const halfIn = scaled(0.5 - 1e-7), halfOut = scaled(0.5 + 1e-7);
// a line exactly on the edge of the inner cell counts half (like REG_RING_HALF): the mean of a slightly smaller and a slightly larger inner cell
const half = null; const clipHalf = (A, B) => (clipLen(A, B, halfIn) + clipLen(A, B, halfOut)) / 2;
// je Elementarorbit: innere Länge, Länge halb/voll (roh)
t0 = T();
const E2 = table.entries.length, inner = new Float64Array(E2), totH = new Float64Array(E2), totV = new Float64Array(E2);
for (let e = 0; e < E2; e++) {
    if (!rd.pieces[e]) continue;
    const pr = rd.pieces[e];
    for (let i = 0; i < pr.length; i += 2) {
        const A = P.get(ids[pr[i]]), B = P.get(ids[pr[i + 1]]), L = Math.hypot(A.x - B.x, A.y - B.y);
        const edge = (rd.g.mask[pr[i]] & rd.g.mask[pr[i + 1]]) !== 0;
        inner[e] += clipHalf(A, B); totV[e] += L; totH[e] += edge ? L / 2 : L;
    }
}
const tElem = T() - t0;
const qOf = (img, tot) => { let a = 0, b = 0; for (const e of img) { a += inner[e]; b += tot[e]; } return b > 1e-12 ? (a / b) / 0.25 : 0; };
// unabhängig (u): ganze Linien der Orbits (alle Paare des Tabelleneintrags), wie 324 radial(); nur Einzelformen
// independent: the full lines of the orbit (all pairs of the table entry), cut at every node lying on them (brute force over all nodes, not _regDupPieces), overlaps once
const nodesAll = [...P.values()];
const qIndep = i => {
    const te = table.entries[table.byToken.get(get('formatLineKey')(rd_main[i].key)).index], seg = new Map();
    for (const [x, y] of te.pairs) {
        const A = P.get(x), B = P.get(y), dx = B.x - A.x, dy = B.y - A.y, L2 = dx * dx + dy * dy;
        const on = nodesAll.map(p => ({ p, t: ((p.x - A.x) * dx + (p.y - A.y) * dy) / L2 })).filter(o => o.t > -1e-9 && o.t < 1 + 1e-9 && Math.abs((o.p.x - A.x) * dy - (o.p.y - A.y) * dx) / Math.sqrt(L2) < 1e-7).sort((a, b) => a.t - b.t);
        for (let k = 0; k + 1 < on.length; k++) { const a = on[k].p, b = on[k + 1].p, ka = Math.round(a.x * 1e6) + ',' + Math.round(a.y * 1e6), kb = Math.round(b.x * 1e6) + ',' + Math.round(b.y * 1e6); seg.set(ka < kb ? ka + '|' + kb : kb + '|' + ka, [a, b]); }
    }
    let a = 0, b = 0; for (const [A, B] of seg.values()) { a += clipHalf(A, B); b += Math.hypot(A.x - B.x, A.y - B.y); } return (a / b) / 0.25;
};
const rd_main = get('_regBuild')(grid).main;

const flat = img => { const f = []; for (const id of img) for (const x of rd.pieces[id]) f.push(x); return f; };
const stats = img => get('_regRingStats')(rd.g, flat(img));
const nbOf = Tset => get('_regRingNeighbours')(rd, Tset);

// Einzelformen: qMid h/v/u und Abweichung (u gegen v), Klassenwechsel an 1,2
let dev = 0, flip = 0, dense = { h: 0, v: 0 }, single = 0;
for (let i = 0; i < N; i++) {
    const img = rd.E[i], qh = qOf(img, totH), qv = qOf(img, totV), qu = qIndep(i);
    if (Math.abs(qu-qv)>dev && process.env.DBG) console.error(rd_main[i].file, qu, qv, img.length); dev = Math.max(dev, Math.abs(qu - qv)); single++;
    if ((qh > 1.2) !== (qv > 1.2)) flip++;
    if (qh > 1.2) dense.h++; if (qv > 1.2) dense.v++;
}

// Mitten: Einzel-Einträge (alle oder NC gleichmäßig) und Wanderungen (K Orbits, je Schritt der erste Kandidat der internen Reihenfolge)
const pick = NC ? [...Array(NC).keys()].map(k => Math.floor(k * N / NC)) : [...Array(N).keys()];
const rows = []; let quietRows = false;
function measure(Tset, label) {
    let t1 = T();
    const nb = nbOf(Tset), add = nb.list.filter(h => h.dir > 0);
    const tNb = T() - t1;
    t1 = T();
    let c = { all: add.length, closed: 0, edge: 0, dense: 0, ce: 0, cd: 0, ed: 0, ced: 0 };
    const vals = [];
    for (const h of add) {
        const st = stats(h.image), q = qOf(h.image, totH), C = st.openEnds === 0, Ed = st.touchesEdge >= 1, D = q > 1.2;
        if (C) c.closed++; if (Ed) c.edge++; if (D) c.dense++; if (C && Ed) c.ce++; if (C && D) c.cd++; if (Ed && D) c.ed++; if (C && Ed && D) c.ced++;
        vals.push({ C, Ed, v: h.value, r: rd.rank[h.rep], h });
    }
    const tStats = T() - t1;
    // interne Reihenfolge (Vorschlag): schlüssig zuerst, dann Rand, dann Messwert aufsteigend, dann Register-Rang des Orbits
    t1 = T();
    vals.sort((a, b) => (b.C - a.C) || (b.Ed - a.Ed) || (Math.round(a.v * 1e9) - Math.round(b.v * 1e9)) || (a.r - b.r));
    const tSort = T() - t1;
    // Gleichstände nach den drei ersten Schlüsseln (ohne Rang)
    let ties = 0; for (let i = 1; i < vals.length; i++) if (vals[i].C === vals[i - 1].C && vals[i].Ed === vals[i - 1].Ed && Math.round(vals[i].v * 1e9) === Math.round(vals[i - 1].v * 1e9)) ties++;
    if (!quietRows) rows.push({ label, k: Tset.length, c, ties, ms: { nb: +tNb.toFixed(2), stats: +tStats.toFixed(2), sort: +tSort.toFixed(2) } });
    return vals;
}
for (const i of pick) measure([i], 'e' + i);
if (WALK) for (const i of pick.slice(0, Math.min(pick.length, NC || 12))) {
    // the walk: the first candidate of the internal order is added each step (the centre of a single entry is measured above already)
    quietRows = true; let v = measure([i], ''); quietRows = false; let S = [i];
    for (let k = 2; k <= WALK && v.length; k++) { S = S.concat([v[0].h.rep]).sort((a, b) => a - b); v = measure(S, 'w' + i + '/' + S.length); }
}
const q = (a) => { const s = a.slice().sort((x, y) => x - y); return { min: s[0], med: s[Math.floor((s.length - 1) / 2)], max: s[s.length - 1] }; };
const by = k => rows.filter(r => r.k === k);
const sum = {};
for (const k of [...new Set(rows.map(r => r.k))].sort((a, b) => a - b)) {
    const R = by(k);
    sum['k' + k] = { centres: R.length, all: q(R.map(r => r.c.all)), closed: q(R.map(r => r.c.closed)), edge: q(R.map(r => r.c.edge)), dense: q(R.map(r => r.c.dense)), closedEdge: q(R.map(r => r.c.ce)), closedDense: q(R.map(r => r.c.cd)), edgeDense: q(R.map(r => r.c.ed)), all3: q(R.map(r => r.c.ced)),
        emptyClosed: R.filter(r => !r.c.closed).length, emptyAll3: R.filter(r => !r.c.ced).length, ties: q(R.map(r => r.ties)),
        msNb: q(R.map(r => r.ms.nb)), msStats: q(R.map(r => r.ms.stats)), msSort: q(R.map(r => r.ms.sort)) };
}
console.log(JSON.stringify({ net: NET, entries: N, elem: rd.elem, ensureMs: +tEnsure.toFixed(0), elemQMidMs: +tElem.toFixed(1), usPerElem: +(1000 * tElem / rd.elem).toFixed(1),
    qMid: { singles: single, maxDevIndep: +dev.toExponential(2), flipHalfVsFull: flip, denseHalf: dense.h, denseFull: dense.v }, sum }, null, 1));
