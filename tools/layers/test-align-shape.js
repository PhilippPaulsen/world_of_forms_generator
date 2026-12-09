/**
 * tools/layers/test-align-shape.js
 * Task 198 (Item 3, step 1): alignLayerToBaseShape() in core/forms.js - a layer of ANOTHER shape aligned to the base by size and offset
 * only (plan _Plaene/Item3-Plan.md 1.1 and 4.1). Real core in a vm context (tools/session/fixtures.js), no UI.
 *   (1) pins at f_B = 3, ordnung 2 / 2: the stored doubles of the four pairs, bit for bit
 *   (2) formulas for f_B = 1..9, every ordnung pair: the size is the ONE canonical expression (bit-equal), the offset the closed form (1e-9 px)
 *   (3) node coincidence in the real cells and on the base lattice (the whole plane): triangle / hexagon = all layer nodes on the base
 *       lattice exactly when the layer step is a whole multiple of the base step; triangle / square = exactly gcd + 1 nodes, all in the bottom row
 *   (4) idempotence: two calls bit-equal; after a size change (resizeBase, C10) the layer stays aligned (1e-9 px to a fresh alignment)
 *   (5) round trip: session snapshot -> JSON -> parse -> plan (no grid-mismatch) -> apply: size, offset and nodeCheck bit-equal
 *   (6) refusals: same shape, square <-> hexagon, alt net, non-square size, lage 2, out of range, invalid input
 *   (7) purity: no global and no argument is written
 *   (8) sabotage on copies of core/forms.js (coreOverrides): every sabotage turns at least one check red
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const F = require('../session/fixtures.js');
const S = require('../session/scenarios.js');
const { J } = F;

const SQ3 = Math.sqrt(3);
const CAP = { triangle: 'Triangle', square: 'Square', hex: 'Hex' };
const legacy = (s, n) => (s === 'hex' ? n : n + 1);
const spec = (s, n, lage) => ({ shape: s, ordnung: n, lage: lage || 1 });
const PAIRS = [['triangle', 'hex'], ['hex', 'triangle'], ['triangle', 'square'], ['square', 'triangle']];
const gcd = (a, b) => (b ? gcd(b, a % b) : a);

// the base lattice coordinates of p (whole plane): the distance of both coordinates to the nearest integers
function latticeDist(bs, base, n, p) {
    const bc = base.outerCorners; let o, u, v;
    if (bs === 'triangle') { o = bc[1]; u = { x: (bc[2].x - bc[1].x) / n, y: (bc[2].y - bc[1].y) / n }; v = { x: (bc[0].x - bc[1].x) / n, y: (bc[0].y - bc[1].y) / n }; }
    else if (bs === 'square') { o = bc[3]; u = { x: (bc[2].x - bc[3].x) / n, y: (bc[2].y - bc[3].y) / n }; v = { x: (bc[0].x - bc[3].x) / n, y: (bc[0].y - bc[3].y) / n }; }
    else { o = base.centroid; u = { x: (bc[2].x - o.x) / n, y: (bc[2].y - o.y) / n }; v = { x: (bc[1].x - o.x) / n, y: (bc[1].y - o.y) / n }; }
    const det = u.x * v.y - u.y * v.x, dx = p.x - o.x, dy = p.y - o.y;
    const a = (dx * v.y - dy * v.x) / det, b = (u.x * dy - u.y * dx) / det;
    return Math.max(Math.abs(a - Math.round(a)), Math.abs(b - Math.round(b)));
}
// the layer step is a whole multiple of the base step (triangle step = edge / n, hexagon step = side / n; the aligned hexagon side is a / 2 resp. the triangle edge 2 s)
function wholeLattice(bs, nb, nl) { return bs === 'triangle' ? nb % (2 * nl) === 0 : (2 * nb) % nl === 0; }

function suite(overridePath) {
    const results = [];
    const check = (name, ok, detail) => results.push({ name, ok: !!ok, detail: ok ? '' : detail || '' });
    const ctx = F.makeContext(overridePath ? { state: true, coreOverrides: { 'core/forms.js': overridePath } } : { state: true });
    const run = code => JSON.parse(J(ctx.run(code)));
    const baseOf = (bs, nb, fB) => run(`buildGrid(${J(spec(bs, nb))}, { sizeFactor: ${fB}, canvasW: 600, canvasH: 600 })`);
    const alignOf = (bs, nb, fB, base, ls, nl, extra) => run(`alignLayerToBaseShape(${J(Object.assign({ shape: bs, gridSpec: spec(bs, nb), shapeSizeFactor: fB, outerCorners: base.outerCorners, centroid: base.centroid, altNet: false, nonSquare: false }, extra || {}))}, ${J(ls)}, ${J(spec(ls, nl))}, { canvasW: 600, canvasH: 600 })`);
    const layerOf = (bs, fB, base, ls, nl, fL) => run(`layerGrid(${J(base.outerCorners)}, ${J(base.centroid)}, ${J(bs)}, ${fB}, ${fL}, ${legacy(ls, nl)}, ${J(ls)}, 600, 600)`);

    // (1) pins: f_B = 3, ordnung 2 / 2 (the values of the plan, computed from the real corners on 60e764bd)
    const PINS = {
        'triangle<-hex': { shapeSizeFactor: 3.464101615137755, offsetX: 0, offsetY: 57.7350269189626, rotation: 0, kind: 'grid' },
        'hex<-triangle': { shapeSizeFactor: 2.598076211353316, offsetX: 0, offsetY: -66.66666666666663, rotation: 0, kind: 'grid' },
        'triangle<-square': { shapeSizeFactor: 3, offsetX: 0, offsetY: -42.2649730810374, rotation: 0, kind: 'edge' },
        'square<-triangle': { shapeSizeFactor: 3, offsetX: 0, offsetY: 42.2649730810374, rotation: 0, kind: 'edge' },
    };
    for (const [bs, ls] of PAIRS) {
        const base = baseOf(bs, 2, 3), r = alignOf(bs, 2, 3, base, ls, 2), want = Object.assign({ achievable: true }, PINS[bs + '<-' + ls]);
        const keys = ['achievable', 'shapeSizeFactor', 'offsetX', 'offsetY', 'rotation', 'kind'];
        check(`(1) pin ${bs} <- ${ls}, f_B 3, ordnung 2/2: ${J(want)}`, keys.every(k => Object.is(r[k], want[k])) && Object.keys(r).length === keys.length, 'got ' + J(r));
    }

    // (2) formulas, f_B 1..9, ordnung base 1, 2, 3, 4, 6 and layer 1..4
    let sizeBad = [], offBad = [], worstOff = 0, kindBad = [];
    for (let fB = 1; fB <= 9; fB++) for (const [bs, ls] of PAIRS) for (const nb of [1, 2, 3, 4, 6]) for (const nl of [1, 2, 3, 4]) {
        const base = baseOf(bs, nb, fB), r = alignOf(bs, nb, fB, base, ls, nl);
        const canon = bs === 'triangle' && ls === 'hex' ? 2 * fB / Math.sqrt(3) : bs === 'hex' && ls === 'triangle' ? fB * Math.sqrt(3) / 2 : fB;
        if (!r.achievable || !Object.is(r.shapeSizeFactor, canon)) sizeBad.push([fB, bs, ls, nb, nl, r.shapeSizeFactor, canon]);
        const a = 600 / fB, h = SQ3 / 2 * a, hL = SQ3 / 2 * (600 / canon);
        const closed = bs === 'triangle' && ls === 'hex' ? h / 3 : bs === 'hex' && ls === 'triangle' ? -hL / 3 : bs === 'triangle' ? h / 3 - a / 2 : a / 2 - h / 3;
        const d = Math.max(Math.abs(r.offsetX), Math.abs(r.offsetY - closed));
        worstOff = Math.max(worstOff, d);
        if (!(d < 1e-9) || !Object.is(r.offsetX, 0)) offBad.push([fB, bs, ls, nb, nl, r.offsetX, r.offsetY, closed]);
        if (r.kind !== (ls === 'square' || bs === 'square' ? 'edge' : 'grid') || r.rotation !== 0) kindBad.push([fB, bs, ls]);
    }
    check('(2) the size is the canonical expression, bit for bit (2 * fB / Math.sqrt(3), fB * Math.sqrt(3) / 2, fB), 720 cases', sizeBad.length === 0, J(sizeBad.slice(0, 3)));
    check('(2) the offset is the closed form within 1e-9 px and offsetX is exactly 0 (worst ' + worstOff.toExponential(2) + ' px)', offBad.length === 0, J(offBad.slice(0, 3)));
    check('(2) kind grid for triangle / hexagon, edge with the square, rotation 0', kindBad.length === 0, J(kindBad.slice(0, 3)));

    // (3) node coincidence
    const cellPin = { 'triangle<-hex': { '2/1': 5, '4/2': 12, '6/3': 22, '3/3': 7, '1/1': 2 }, 'hex<-triangle': { '1/2': 5, '2/4': 12, '3/3': 7, '2/1': 2 }, 'triangle<-square': { '2/2': 3, '4/4': 5, '6/4': 3, '3/3': 4 }, 'square<-triangle': { '2/2': 3, '4/4': 5, '6/4': 3 } };
    let latBad = [], cellBad = [], edgeBad = [];
    for (let fB = 1; fB <= 9; fB++) for (const [bs, ls] of PAIRS) for (const nb of [1, 2, 3, 4, 6]) for (const nl of [1, 2, 3, 4]) {
        const base = baseOf(bs, nb, fB), r = alignOf(bs, nb, fB, base, ls, nl), L = layerOf(bs, fB, base, ls, nl, r.shapeSizeFactor);
        const pts = L.nodes.map(q => ({ x: q.x + r.offsetX, y: q.y + r.offsetY }));
        const onLat = pts.filter(p => latticeDist(bs, base, nb, p) < 1e-6);
        const keys = new Set(base.nodes.map(q => Math.round(q.x * 100) + ':' + Math.round(q.y * 100)));
        const inCell = pts.filter(p => keys.has(Math.round(p.x * 100) + ':' + Math.round(p.y * 100))).length;
        const pin = cellPin[bs + '<-' + ls][nb + '/' + nl];
        if (fB === 3 && pin !== undefined && inCell !== pin) cellBad.push([bs, ls, nb, nl, inCell, pin]);
        if (r.kind === 'grid') {
            if ((onLat.length === pts.length) !== wholeLattice(bs, nb, nl) || onLat.length < 2) latBad.push([fB, bs, ls, nb, nl, onLat.length, pts.length]);
        } else {
            const bottomY = bs === 'triangle' ? base.outerCorners[1].y : base.outerCorners[3].y;
            if (onLat.length !== gcd(nb, nl) + 1 || onLat.some(p => Math.abs(p.y - bottomY) > 1e-6)) edgeBad.push([fB, bs, ls, nb, nl, onLat.length]);
        }
    }
    check('(3) triangle / hexagon: every layer node on the base lattice exactly when the layer step is a whole multiple of the base step (360 cases)', latBad.length === 0, J(latBad.slice(0, 3)));
    check('(3) triangle / square: exactly gcd(ordnung) + 1 coinciding nodes, all in the bottom row, never a second row (360 cases)', edgeBad.length === 0, J(edgeBad.slice(0, 3)));
    check('(3) nodes shared in the cell at f_B 3 as in the plan (1.2): 5, 12, 22 for triangle <- hexagon 2/1, 4/2, 6/3 ...', cellBad.length === 0, J(cellBad));

    // (4) idempotence and the size change (C10)
    {
        let bad = [];
        for (const [bs, ls] of PAIRS) for (const fB of [1, 3, 8]) { const base = baseOf(bs, 2, fB); if (J(alignOf(bs, 2, fB, base, ls, 2)) !== J(alignOf(bs, 2, fB, base, ls, 2))) bad.push([bs, ls, fB]); }
        check('(4) two calls give bit-equal results (the layer\'s own values are not read)', bad.length === 0, J(bad));
        let worst = 0, bad2 = [];
        for (const [bs, ls] of PAIRS) for (const [o, n] of [[3, 4], [3, 2], [5, 9], [9, 1]]) {
            const w = S.world(bs, legacy(bs, 2), o, 'none');
            const r = JSON.parse(J(w.run(`alignLayerToBaseShape({ shape: currentShape, gridSpec: baseGridSpecNow(), shapeSizeFactor, outerCorners, centroid, altNet: !!altNetSeed, nonSquare: false }, ${J(ls)}, ${J(spec(ls, 2))}, { canvasW, canvasH })`)));
            S.addLayer(w, { shape: ls, order: legacy(ls, 2), size: r.shapeSizeFactor, offsetX: r.offsetX, offsetY: r.offsetY });
            w.run(`resizeBase(${n})`);
            const after = JSON.parse(J(w.run('additionalLayers[0]')));
            const fresh = JSON.parse(J(w.run(`alignLayerToBaseShape({ shape: currentShape, gridSpec: baseGridSpecNow(), shapeSizeFactor, outerCorners, centroid, altNet: false, nonSquare: false }, ${J(ls)}, ${J(spec(ls, 2))}, { canvasW, canvasH })`)));
            const fl = JSON.parse(J(w.run(`layerGrid(outerCorners, centroid, currentShape, shapeSizeFactor, ${fresh.shapeSizeFactor}, ${legacy(ls, 2)}, ${J(ls)}, canvasW, canvasH)`)));
            let d = Math.abs(after.shapeSizeFactor - fresh.shapeSizeFactor);
            after.nodes.forEach((q, i) => { d = Math.max(d, Math.abs(q.x + after.offsetX - fl.nodes[i].x - fresh.offsetX), Math.abs(q.y + after.offsetY - fl.nodes[i].y - fresh.offsetY)); });
            worst = Math.max(worst, d);
            if (!(d < 1e-9)) bad2.push([bs, ls, o, n, d]);
        }
        check('(4) after a size change (resizeBase, C10) the layer stays aligned: within 1e-9 px of a fresh alignment (worst ' + worst.toExponential(2) + ')', bad2.length === 0, J(bad2));
    }

    // (7) purity: neither the globals nor the arguments change
    {
        const w = S.world('triangle', 3, 3, 'none');
        const before = J(w.run('({ outerCorners, centroid, shapeSizeFactor, nodes, additionalLayers, gridSpec: baseGridSpecNow() })'));
        const argsOk = w.run(`(function () {
            const b = { shape: currentShape, gridSpec: baseGridSpecNow(), shapeSizeFactor, outerCorners: JSON.parse(JSON.stringify(outerCorners)), centroid: { x: centroid.x, y: centroid.y }, altNet: false, nonSquare: false };
            const s = { shape: 'hex', ordnung: 2, lage: 1 }, v = { canvasW, canvasH }, t = JSON.stringify([b, s, v]);
            alignLayerToBaseShape(b, 'hex', s, v); alignLayerToBaseShape(b, 'square', { shape: 'square', ordnung: 2, lage: 1 }, v);
            return JSON.stringify([b, s, v]) === t; })()`);
        check('(7) pure: the arguments and the globals (corners, centroid, size, nodes, layers, grid spec) are unchanged', argsOk === true && J(w.run('({ outerCorners, centroid, shapeSizeFactor, nodes, additionalLayers, gridSpec: baseGridSpecNow() })')) === before);
    }

    // (6) refusals
    {
        const tb = baseOf('triangle', 2, 3), sb = baseOf('square', 2, 3), hb = baseOf('hex', 2, 3);
        const why = (bs, nb, fB, base, ls, nl, extra) => alignOf(bs, nb, fB, base, ls, nl, extra).reason;
        const cases = [
            ['same shape (the same-shape align stays alignLayerToBase)', why('triangle', 2, 3, tb, 'triangle', 2), 'same-shape'],
            ['square <- hexagon', why('square', 2, 3, sb, 'hex', 2), 'square-hex'],
            ['hexagon <- square', why('hex', 2, 3, hb, 'square', 2), 'square-hex'],
            ['alt-net base', why('triangle', 2, 3, tb, 'hex', 2, { altNet: true }), 'alt-net'],
            ['non-square base size', why('triangle', 2, 3, tb, 'hex', 2, { nonSquare: true }), 'size'],
            ['base in lage 2', why('triangle', 2, 3, tb, 'hex', 2, { gridSpec: spec('triangle', 2, 2) }), 'lage'],
            ['f_L above 100 (f_B 90, triangle <- hexagon = 103.9)', why('triangle', 2, 90, baseOf('triangle', 2, 90), 'hex', 2), 'range'],
            ['unknown layer shape', why('triangle', 2, 3, tb, 'circle', 2), 'invalid'],
            ['no base', run(`alignLayerToBaseShape(null, 'hex', ${J(spec('hex', 2))}, { canvasW: 600, canvasH: 600 })`).reason, 'invalid'],
        ];
        cases.push(['layer in lage 2', run(`alignLayerToBaseShape(${J({ shape: 'triangle', gridSpec: spec('triangle', 2), shapeSizeFactor: 3, outerCorners: tb.outerCorners, centroid: tb.centroid })}, 'hex', ${J(spec('hex', 2, 2))}, { canvasW: 600, canvasH: 600 })`).reason, 'lage']);
        cases.push(['layer spec of another shape', run(`alignLayerToBaseShape(${J({ shape: 'triangle', gridSpec: spec('triangle', 2), shapeSizeFactor: 3, outerCorners: tb.outerCorners, centroid: tb.centroid })}, 'hex', ${J(spec('square', 2))}, { canvasW: 600, canvasH: 600 })`).reason, 'invalid']);
        const refused = cases.every(c => c[1] === c[2]);
        const sqHex = alignOf('square', 2, 3, sb, 'hex', 2), noValues = sqHex.achievable === false && Object.keys(sqHex).length === 2;
        check('(6) refusals with their reason: ' + cases.map(c => c[0]).join('; '), refused && noValues, J(cases.filter(c => c[1] !== c[2])));
    }

    // (5) round trip through the session (snapshot -> JSON -> parse -> plan -> apply), only on the working tree
    if (!overridePath) {
        const bad = [];
        for (const [bs, ls] of PAIRS) {
            const w = S.world(bs, legacy(bs, 2), 3, 'none');
            const r = JSON.parse(J(w.run(`alignLayerToBaseShape({ shape: currentShape, gridSpec: baseGridSpecNow(), shapeSizeFactor, outerCorners, centroid, altNet: !!altNetSeed, nonSquare: false }, ${J(ls)}, ${J(spec(ls, 2))}, { canvasW, canvasH })`)));
            S.addLayer(w, { shape: ls, order: legacy(ls, 2), size: r.shapeSizeFactor, offsetX: r.offsetX, offsetY: r.offsetY, connections: [[1, 2], [2, 3]] });
            const ui = S.uiOf(w, null, null), snap = S.snapOf(w, ui);
            const text = J(Object.assign({ savedAt: 1 }, snap));
            const parsed = w.sb.parseSession(text);
            if (!parsed.ok) { bad.push([bs, ls, 'parse', parsed.code]); continue; }
            const plan = w.sb.planSessionRestore(parsed.snapshot, { canvasW: 600, canvasH: 600 });
            if (!plan.ok) { bad.push([bs, ls, 'plan', plan.code, plan.detail]); continue; }
            const target = S.world(bs, legacy(bs, 1), 5, 'none');   // another state: the apply must bring it all back
            const ap = S.applyInto(target, Object.assign({ savedAt: 1 }, snap), S.fakeHooks(target, null, S.uiOf(target, null, null), { skipCheck: true }));
            if (!ap || ap.notReady || !ap.ok) { bad.push([bs, ls, 'apply', J(ap && (ap.notReady || ap.code))]); continue; }
            const L = JSON.parse(J(target.run('additionalLayers[0]')));
            const again = S.snapOf(target, S.uiOf(target, null, null));
            const sameVals = Object.is(L.shapeSizeFactor, r.shapeSizeFactor) && Object.is(L.offsetX, r.offsetX) && Object.is(L.offsetY, r.offsetY) && (L.rotation || 0) === 0;
            if (!sameVals || J(again.layers) !== J(snap.layers) || snap.layers[0].shapeSizeFactor !== r.shapeSizeFactor) bad.push([bs, ls, 'values', J(S.firstDiff(snap.layers, again.layers))]);
        }
        check('(5) round trip of an aligned layer (4 pairs, with lines): parse ok, plan ok (no grid-mismatch), size / offset bit-equal, layers[] of the snapshot byte-equal after apply (nodeCheck included)', bad.length === 0, J(bad));
    }
    return results;
}

// ---- the working tree --------------------------------------------------------------------------------------------------------------
const main = suite(null);
main.forEach(r => console.log((r.ok ? 'PASS  ' : 'FAIL  ') + r.name + (r.ok ? '' : '  -> ' + r.detail)));

// ---- (8) sabotage on copies of core/forms.js ---------------------------------------------------------------------------------------------
const FORMS = fs.readFileSync(path.join(F.ROOT, 'core', 'forms.js'), 'utf8');
const SABOTAGE = [
    ['offset 0.5 px off', 'offsetY: snap(P.y - Q.y)', 'offsetY: snap(P.y - Q.y + 0.5)', /^\((1|2|3|4|5)\)/],
    ['size rewritten as fB * (2 / Math.sqrt(3)) (other bits at f_B 3, 6, 9)', "if (base.shape === 'triangle' && layerShape === 'hex') fL = 2 * fB / Math.sqrt(3);", "if (base.shape === 'triangle' && layerShape === 'hex') fL = fB * (2 / Math.sqrt(3));", /^\((1|2)\)/],
    ['square <-> hexagon not refused', "if ((base.shape === 'square' && layerShape === 'hex') || (base.shape === 'hex' && layerShape === 'square')) return no('square-hex');", '', /^\(6\)/],
    ['hexagon side a instead of a / 2 (size halved)', "fL = 2 * fB / Math.sqrt(3);", 'fL = fB / Math.sqrt(3);', /^\((1|2|3)\)/],
];
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'align-shape-'));
let sabotageOk = true;
for (const [name, from, to, expect] of SABOTAGE) {
    if (FORMS.split(from).length !== 2) { console.log('FAIL  (8) sabotage "' + name + '": the line to change is not found exactly once'); sabotageOk = false; continue; }
    const p = path.join(dir, 'forms.js');
    fs.writeFileSync(p, FORMS.replace(from, to));
    let red;
    try { red = suite(p).filter(r => !r.ok).map(r => r.name); } catch (e) { red = ['(threw) ' + e.message]; }
    const caught = red.some(n => expect.test(n));
    console.log((caught ? 'PASS  ' : 'FAIL  ') + '(8) sabotage "' + name + '" turns ' + red.length + ' check(s) red: ' + red.map(n => n.slice(0, 4)).join(' '));
    if (!caught) sabotageOk = false;
}
fs.rmSync(dir, { recursive: true, force: true });
check8: {
    const unchanged = fs.readFileSync(path.join(F.ROOT, 'core', 'forms.js'), 'utf8') === FORMS;
    console.log((unchanged ? 'PASS  ' : 'FAIL  ') + '(8) the working tree is untouched by the sabotage runs');
    if (!unchanged) sabotageOk = false;
}
const passed = main.filter(r => r.ok).length + (sabotageOk ? 1 : 0), total = main.length + 1;
console.log(`${passed}/${total} checks passed`);
process.exit(passed === total ? 0 : 1);
