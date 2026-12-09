/**
 * tools/layers/test-align-same-ui.js
 * Task 206 (Angleichen P1 + P2, step 2 of 3): the button's same-shape way in sketch.js - rescaleActiveLayer(), alignAvailability(), alignDoneKey() - and
 * the four new dictionary keys (plan _Plaene/Angleichen-P1-P2-Plan.md 1, 2.2, 2.3, 4; option C). The sketch.js functions run in a real state world
 * (tools/session/scenarios.js), taken from the source text as they are.
 *   (1) the handler (and the lock refresh of the layer ordnung field): same shape -> alignLayerSameShape + rescaleActiveLayer, no question, message done.grid; alt net -> the old way with the question
 *       layer.align.confirm and no success message; another shape -> the message after alignMeshClass
 *   (2) the lines, the redo stack and the node ids stay; the grid is the fresh grid at the new size; free ends are scaled about the centroid;
 *       the offset is set (also 0), rotation 0; 100 / 100 on the lattices; triangle / square / hexagon, a 3 x 4 base included
 *   (3) face colours move with their faces (kept = total > 0, nothing lost)
 *   (4) session: snapshot -> JSON -> parse -> plan -> apply gives the size, the offset and the lines bit for bit
 *   (5) a base size change afterwards (resizeBase) keeps the layer aligned (1e-9 px to a fresh alignment), the lines stay
 *   (6) timeline: a playback layer's morph caches are cleared and the timeline frame is read afresh (applyTimelineFrame once)
 *   (7) availability: alt net and X != Y not locked; lage, range, Truchet locked with their keys; another shape's range mapped
 *   (8) the message key per class (equal, baseOnLayer, layerOnBase, partial, edge, same shape)
 *   (9) the dictionary: the four keys with the plan's DE / EN wording
 *  (10) sabotage on copies of the sketch.js functions: every sabotage turns a check of its part red
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const F = require('../session/fixtures.js');
const S = require('../session/scenarios.js');
const { J } = F;

const SKETCH = fs.readFileSync(path.join(F.ROOT, 'sketch.js'), 'utf8');
const topFn = (src, name) => { const m = new RegExp('^function ' + name + '\\(', 'm').exec(src); if (!m) return null; const end = src.indexOf('\n}\n', m.index); return end < 0 ? null : src.slice(m.index, end + 3); };
const NAMES = ['alignBaseNow', 'alignAvailability', 'alignDoneKey', 'rescaleActiveLayer'];
const KEYS_LINE = (/^const ALIGN_REASON_KEYS = [^\n]*$/m.exec(SKETCH) || [''])[0];
const legacy = (s, n) => (s === 'hex' ? n : n + 1);

const LAT = `
var __lat = function (shape, oc, n) { var st = function (p, q) { return { x: (q.x - p.x) / n, y: (q.y - p.y) / n }; };
    return { o: oc[0], u: st(oc[0], oc[1]), v: shape === 'square' ? st(oc[0], oc[3]) : st(oc[shape === 'hex' ? 1 : 0], oc[2]) }; };
var __off = function (L, p) { var det = L.u.x * L.v.y - L.u.y * L.v.x, dx = p.x - L.o.x, dy = p.y - L.o.y;
    var a = (dx * L.v.y - dy * L.v.x) / det, b = (L.u.x * dy - L.u.y * dx) / det; return Math.max(Math.abs(a - Math.round(a)), Math.abs(b - Math.round(b))); };
var __atf = 0; var applyTimelineFrame = function () { __atf++; };`;

function suite(fns) {
    const results = [];
    const check = (name, ok, detail) => results.push({ name, ok: !!ok, detail: ok ? '' : detail || '' });
    // a world with the base (shape, ordnung OB, size 3, optionally 3 x 4) and one layer of the same shape (ordnung OE, size 3, offset 20 / 10, rotation 30, lines, a free end)
    const world = (s, OB, OE, o) => {
        const w = S.world(s, legacy(s, OB), 3, 'none');
        if (o && o.xy) w.run('resizeBase(3, 4)');
        w.run(LAT + '\n' + NAMES.map(n => fns[n]).join('\n') + '\n' + KEYS_LINE.replace(/^const /, 'var '));
        S.addLayer(w, { shape: s, order: legacy(s, OE), size: 3, mode: 'none', offsetX: 20, offsetY: 10, rotation: 30, free: [123.25, 87.5] });
        // four lines from the layer's own nodes (any ordnung): its corners 0 - 1 - 2 as a closed triangle and corner 0 to the node of side 1 - 2 nearest its middle (two faces)
        w.run(`(function () { var L = additionalLayers[0], idAt = function (p) { var b = null, d = Infinity; L.nodes.forEach(function (n) { if (n.free) return; var e = Math.hypot(n.x - p.x, n.y - p.y); if (e < d) { d = e; b = n.id; } }); return b; };
            var a = idAt(L.outerCorners[0]), b = idAt(L.outerCorners[1]), c = idAt(L.outerCorners[2]);
            var mb = null, md = Infinity, mid = { x: (L.outerCorners[1].x + L.outerCorners[2].x) / 2, y: (L.outerCorners[1].y + L.outerCorners[2].y) / 2 };
            L.nodes.forEach(function (n) { if (n.free || n.id === b || n.id === c) return; var e = Math.hypot(n.x - mid.x, n.y - mid.y); if (e < md) { md = e; mb = n.id; } });
            var m = mb;
            L.connections = [[a, b], [b, c], [c, a], [a, m]]; L.redoStack = [[b, m]]; activeLayer = 0; })()`);
        return w;
    };
    const align = (w) => JSON.parse(J(w.run(`(function () {
        var L = additionalLayers[0], r = alignLayerSameShape(alignBaseNow(), layerGridSpecOf(L), { canvasW: canvasW, canvasH: canvasH });
        if (!r.achievable) return { r: r };
        var res = rescaleActiveLayer(r.shapeSizeFactor, { offsetX: r.offsetX, offsetY: r.offsetY, rotation: 0 });
        return { r: r, res: res };
    })()`)));

    // (1) the handler, as source text
    {
        const h0 = SKETCH.indexOf('alignBtn.mousePressed(() => {'), h = SKETCH.slice(h0, SKETCH.indexOf('// Roadmap 1.12 stage 1 pass 2: this layer\'s own order/size', h0));
        const same = h.slice(h.indexOf('if (layer.shape === currentShape) {'), h.indexOf('const result = alignLayerToBase('));
        const fallback = h.slice(h.indexOf('const result = alignLayerToBase('), h.indexOf('// Item 3 (task 199): another shape'));
        const other = h.slice(h.indexOf('// Item 3 (task 199): another shape'));
        check('(1) same shape: alignLayerSameShape(alignBaseNow(), ...), rescaleActiveLayer(size, { offset, rotation: 0 }), updateOffsetControls, syncAutoFillControls, message done.grid - no question, no updateActiveLayerGrid',
            /alignLayerSameShape\(alignBaseNow\(\), layerGridSpecOf\(layer\), \{ canvasW, canvasH \}\)/.test(same) && /rescaleActiveLayer\(s\.shapeSizeFactor, \{ offsetX: s\.offsetX, offsetY: s\.offsetY, rotation: 0 \}\)/.test(same)
            && /updateOffsetControls\(\);\s*syncAutoFillControls\(\);\s*say\('align', UI\.t\('layer\.align\.done\.grid'\), 'info'\);\s*redraw\(\);/.test(same) && !/timelineConfirm|updateActiveLayerGrid/.test(same.slice(0, same.indexOf("if (s.reason !== 'alt-net-fallback')"))));
        check('(1) only alt-net-fallback takes the old way (any other refusal: notAchievable); the old way asks layer.align.confirm when the layer has lines and shows no success message',
            /if \(s\.reason !== 'alt-net-fallback'\) \{ say\('align', UI\.t\('layer\.align\.notAchievable'\), 'warn'\); return; \}/.test(same)
            && /alignLayerToBase\(shapeSizeFactor, nodeCount, layer\.shapeSizeFactor, layer\.nodeCount, layer\.shape\)/.test(fallback) && /layer\.connections\.length > 0 && window\.timelineConfirm\) window\.timelineConfirm\(\{ title: UI\.t\('layer\.align'\), text: UI\.t\('layer\.align\.confirm'\)/.test(fallback)
            && /UI\.notifyClear\('align'\)/.test(fallback) && !/say\('align', UI\.t\('layer\.align\.done/.test(fallback));
        check('(1) another shape: the message after alignDoneKey(currentShape, base ordnung, layer shape, layer ordnung); the task-199 question stays',
            /say\('align', UI\.t\(alignDoneKey\(currentShape, baseGridSpecNow\(\)\.ordnung, layer\.shape, layerGridSpecOf\(layer\)\.ordnung\)\), 'info'\)/.test(other) && /text: UI\.t\('layer\.align\.confirm'\)/.test(other) && !/r\.kind === 'grid' \?/.test(other));
    }

    {
        const h0 = SKETCH.indexOf('layerNodeCountInput.input(() => {'), h = SKETCH.slice(h0, SKETCH.indexOf('\n        });', h0));
        check('(1) the layer ordnung field reads the button lock afresh after updateActiveLayerGrid (range depends on the layer ordnung)',
            /updateActiveLayerGrid\(\{ ordnung: v \}\);[\s\S]*if \(alignBtn && window\.UI\) \{ const why = alignAvailability\(additionalLayers\[activeLayer\]\); UI\.setDisabled\(alignBtn\.elt, why \? UI\.t\(why\) : null\); \}\s*redraw\(\);/.test(h));
    }

    // (2) lines, redo, ids, grid, free ends, offset, coincidence
    {
        const bad = [];
        const cases = [];
        for (const s of ['triangle', 'square', 'hex']) for (const [OB, OE] of [[2, 3], [3, 2], [2, 4], [3, 3]]) cases.push([s, OB, OE, false]);
        for (const s of ['triangle', 'square', 'hex']) cases.push([s, 2, 3, true]);
        for (const [s, OB, OE, xy] of cases) {
            const w = world(s, OB, OE, { xy });
            const before = JSON.parse(J(w.run('(function () { var L = additionalLayers[0]; return { conns: L.connections, redo: L.redoStack, ids: L.nodes.map(function (n) { return n.id; }), f: L.shapeSizeFactor, free: L.nodes.filter(function (n) { return n.free; }) }; })()')));
            const a = align(w);
            if (!a.r.achievable) { bad.push([s, OB, OE, xy, 'refused', a.r.reason]); continue; }
            const after = JSON.parse(J(w.run(`(function () { var L = additionalLayers[0];
                var g = layerGridForSpec(outerCorners, centroid, currentShape, shapeSizeFactor, L.shapeSizeFactor, layerGridSpecOf(L), L.shape, canvasW, canvasH);
                var sh = function (p) { return { x: p.x + L.offsetX, y: p.y + L.offsetY }; };
                var grid = L.nodes.filter(function (n) { return !n.free; });
                var LL = __lat(L.shape, L.outerCorners.map(sh), layerGridSpecOf(L).ordnung), LB = __lat(currentShape, outerCorners, baseGridSpecNow().ordnung);
                return { conns: L.connections, redo: L.redoStack, ids: L.nodes.map(function (n) { return n.id; }), f: L.shapeSizeFactor, off: [L.offsetX, L.offsetY, L.rotation],
                    gridSame: JSON.stringify(grid) === JSON.stringify(g.nodes) && JSON.stringify(L.outerCorners) === JSON.stringify(g.outerCorners), free: L.nodes.filter(function (n) { return n.free; }), c: centroid,
                    bOn: nodes.filter(function (p) { return !p.free && __off(LL, p) < 1e-6; }).length + '/' + nodes.filter(function (p) { return !p.free; }).length,
                    lOn: grid.filter(function (p) { return __off(LB, sh(p)) < 1e-6; }).length + '/' + grid.length, xy: [gridSizeX(), gridSizeY()] }; })()`)));
            const ratio = before.f / after.f, fr = before.free[0], fa = after.free[0];
            const freeOk = before.free.length === 1 && after.free.length === 1 && fa.id === fr.id && Object.is(fa.x, after.c.x + (fr.x - after.c.x) * ratio) && Object.is(fa.y, after.c.y + (fr.y - after.c.y) * ratio);
            const okFull = (x) => { const [p, q] = x.split('/'); return p === q; };
            if (J(before.conns) !== J(after.conns) || J(before.redo) !== J(after.redo) || J(before.ids) !== J(after.ids) || !after.gridSame || !freeOk
                || !Object.is(after.f, a.r.shapeSizeFactor) || !Object.is(after.off[0], a.r.offsetX) || !Object.is(after.off[1], a.r.offsetY) || after.off[2] !== 0
                || !okFull(after.bOn) || !okFull(after.lOn) || (xy && J(after.xy) !== '[3,4]')) bad.push([s, OB, OE, xy, J(after.off), after.bOn, after.lOn, after.gridSame, freeOk]);
        }
        check('(2) lines, redo, node ids kept; the grid is the fresh grid at the new size; the free end scaled about the centroid (bit for bit); offset set (0 too), rotation 0; 100 / 100 on the lattices ('
            + cases.length + ' cases: triangle / square / hexagon, ordnung 2/3, 3/2, 2/4, 3/3, a 3 x 4 base)', bad.length === 0, J(bad.slice(0, 3)));
        const w0 = world('triangle', 3, 3), a0 = align(w0);
        check('(2) the same ordnung: size = the base size, offset 0 / 0 (the old offset 20 / 10 and rotation 30 are replaced)', a0.r.shapeSizeFactor === 3 && J(w0.run('[additionalLayers[0].offsetX, additionalLayers[0].offsetY, additionalLayers[0].rotation]')) === '[0,0,0]');
    }

    // (3) face colours
    {
        const bad = [], seen = [];
        for (const s of ['triangle', 'square', 'hex']) for (const [OB, OE] of [[2, 3], [3, 2], [3, 3]]) {
            const w = world(s, OB, OE);
            const n0 = w.run(`(function () { var L = additionalLayers[0], snap = _sheetFaceSnapshot(L.connections, L.nodes, faceSheetOverrideOfLayer(L)); if (!snap) return 0;
                L.faceAssignments = new Map(); Array.from(snap.keys).forEach(function (k, i) { L.faceAssignments.set(k, { rule: 'manual', color: i % 2 ? '#c03030' : '#3060c0' }); }); return L.faceAssignments.size; })()`);
            const a = align(w);
            const after = JSON.parse(J(w.run(`(function () { var L = additionalLayers[0], snap = _sheetFaceSnapshot(L.connections, L.nodes, faceSheetOverrideOfLayer(L)), keys = snap ? Array.from(snap.keys) : [];
                if (!L.faceAssignments) return { size: -1 };
                return { size: L.faceAssignments.size, onFaces: Array.from(L.faceAssignments.keys()).every(function (k) { return keys.indexOf(k) >= 0; }) }; })()`)));
            seen.push(n0);
            if (!(n0 > 0) || !a.res || a.res.total !== n0 || a.res.kept !== n0 || a.res.lost !== 0 || after.size !== n0 || !after.onFaces) bad.push([s, OB, OE, n0, J(a.res), J(after)]);
        }
        check('(3) face colours move with their faces: kept = total (' + seen.join(', ') + ' faces), nothing lost, every new key names a face of the new picture (9 cases)', bad.length === 0, J(bad.slice(0, 3)));
    }

    // (4) session round trip (only the working tree: the apply path does not run the sketch functions)
    if (fns === ORIG) {
        const bad = [];
        for (const s of ['triangle', 'square', 'hex']) {
            const w = world(s, 2, 3);
            align(w);
            const L0 = JSON.parse(J(w.run('additionalLayers[0]')));
            const snap = S.snapOf(w, S.uiOf(w, null, null)), text = J(Object.assign({ savedAt: 1 }, snap));
            const parsed = w.sb.parseSession(text);
            if (!parsed.ok) { bad.push([s, 'parse', parsed.code]); continue; }
            const plan = w.sb.planSessionRestore(parsed.snapshot, { canvasW: 600, canvasH: 600 });
            if (!plan.ok) { bad.push([s, 'plan', plan.code]); continue; }
            const target = S.world(s, legacy(s, 1), 5, 'none');
            const ap = S.applyInto(target, Object.assign({ savedAt: 1 }, snap), S.fakeHooks(target, null, S.uiOf(target, null, null), { skipCheck: true }));
            if (!ap || ap.notReady || !ap.ok) { bad.push([s, 'apply', J(ap && (ap.notReady || ap.code))]); continue; }
            const L = JSON.parse(J(target.run('additionalLayers[0]')));
            if (!Object.is(L.shapeSizeFactor, L0.shapeSizeFactor) || !Object.is(L.offsetX, L0.offsetX) || !Object.is(L.offsetY, L0.offsetY) || J(L.connections) !== J(L0.connections)
                || J(S.snapOf(target, S.uiOf(target, null, null)).layers) !== J(snap.layers)) bad.push([s, 'values']);
        }
        check('(4) session: snapshot -> JSON -> parse -> plan -> apply: size, offset, lines bit for bit, layers[] of the snapshot byte-equal (3 shapes, ordnung 2 -> 3)', bad.length === 0, J(bad));
    }

    // (5) a base size change afterwards
    {
        let worst = 0; const bad = [];
        for (const s of ['triangle', 'square', 'hex']) for (const n of [4, 2, 9]) {
            const w = world(s, 2, 3);
            align(w);
            w.run(`resizeBase(${n})`);
            const res = JSON.parse(J(w.run(`(function () { var L = additionalLayers[0], r = alignLayerSameShape(alignBaseNow(), layerGridSpecOf(L), { canvasW: canvasW, canvasH: canvasH });
                var g = layerGridForSpec(outerCorners, centroid, currentShape, shapeSizeFactor, r.shapeSizeFactor, layerGridSpecOf(L), L.shape, canvasW, canvasH);
                var d = Math.abs(L.shapeSizeFactor - r.shapeSizeFactor); g.nodes.forEach(function (q, i) { d = Math.max(d, Math.abs(L.nodes[i].x + L.offsetX - q.x - r.offsetX), Math.abs(L.nodes[i].y + L.offsetY - q.y - r.offsetY)); });
                return { d: d, lines: L.connections.length }; })()`)));
            worst = Math.max(worst, res.d);
            if (!(res.d < 1e-9) || res.lines !== 4) bad.push([s, n, res.d, res.lines]);
        }
        check('(5) after a base size change (resizeBase 4, 2, 9) the layer stays aligned within 1e-9 px of a fresh alignment (worst ' + worst.toExponential(2) + '), its lines stay', bad.length === 0, J(bad));
    }

    // (6) timeline
    {
        const w = world('triangle', 2, 3);
        w.run('additionalLayers[0].isTimelinePlayback = true; additionalLayers[0]._morphNodes = [1]; additionalLayers[0]._morphConnections = [2]; __atf = 0;');
        align(w);
        const t = JSON.parse(J(w.run('[additionalLayers[0]._morphNodes, additionalLayers[0]._morphConnections, __atf]')));
        check('(6) timeline: the playback layer\'s morph caches are cleared and applyTimelineFrame() runs once (the keyframes resolve afresh): ' + J(t), J(t) === '[null,null,1]');
    }

    // (7) availability
    {
        const av = {};
        { const w = world('square', 2, 3); w.run('altNetSeed = { p: { x: 1, y: 2 }, q: { x: 3, y: 4 }, n: 4, side: 1 };'); av.altNet = w.run('alignAvailability(additionalLayers[0])'); }
        { const w = world('square', 2, 3, { xy: true }); av.xy = w.run('alignAvailability(additionalLayers[0])'); }
        { const w = world('triangle', 2, 3); w.run("projectLayerGridSpec(additionalLayers[0], { shape: 'triangle', ordnung: 3, lage: 2 })"); av.lage = w.run('alignAvailability(additionalLayers[0])'); }
        { const w = S.world('triangle', legacy('triangle', 1), 1, 'none'); w.run(LAT + '\n' + NAMES.map(n => fns[n]).join('\n') + '\n' + KEYS_LINE.replace(/^const /, 'var ')); S.addLayer(w, { shape: 'triangle', order: legacy('triangle', 6), size: 1 }); av.range = w.run('alignAvailability(additionalLayers[0])'); }
        { const w = world('triangle', 2, 3); w.run('additionalLayers[0].isTruchet = true;'); av.truchet = w.run('alignAvailability(additionalLayers[0])'); }
        { const w = world('triangle', 2, 2); av.ok = w.run('alignAvailability(additionalLayers[0])'); }
        { const w = S.world('triangle', legacy('triangle', 2), 90, 'none'); w.run(NAMES.map(n => fns[n]).join('\n') + '\n' + KEYS_LINE.replace(/^const /, 'var ')); S.addLayer(w, { shape: 'hex', order: 2, size: 3 }); av.otherRange = w.run('alignAvailability(additionalLayers[0])'); }
        const want = { altNet: null, xy: null, lage: 'layer.align.reason.lage', range: 'layer.align.reason.range', truchet: 'layer.align.reason.truchet', ok: null, otherRange: 'layer.align.reason.range' };
        check('(7) availability: alt net and 3 x 4 not locked, same shape lage 2 -> lage, triangle 1 -> 6 at size 1 -> range, Truchet -> truchet, another shape above 100 -> range: ' + J(av), J(av) === J(want), 'want ' + J(want));
    }

    // (8) the message key per class
    {
        const w = world('triangle', 2, 3);
        const got = JSON.parse(J(w.run(`[alignDoneKey('triangle', 2, 'hex', 1), alignDoneKey('triangle', 2, 'hex', 3), alignDoneKey('hex', 3, 'triangle', 2), alignDoneKey('triangle', 3, 'hex', 2), alignDoneKey('triangle', 2, 'square', 3), alignDoneKey('square', 2, 'triangle', 2), alignDoneKey('hex', 2, 'hex', 5)]`)));
        const want = ['layer.align.done.grid', 'layer.align.done.baseOnLayer', 'layer.align.done.layerOnBase', 'layer.align.done.partial', 'layer.align.done.edge', 'layer.align.done.edge', 'layer.align.done.grid'];
        check('(8) message per class: triangle O2 <- hexagon O1 grid, O2 <- O3 baseOnLayer, hexagon O3 <- triangle O2 layerOnBase, triangle O3 <- hexagon O2 partial, triangle <-> square edge, same shape grid', J(got) === J(want), J(got));
    }
    return results;
}

// ---- (9) the dictionary --------------------------------------------------------------------------------------------------------------
const dictResults = [];
{
    const sb = { window: {} }; vm.createContext(sb); vm.runInContext(fs.readFileSync(path.join(F.ROOT, 'ui-i18n.js'), 'utf8'), sb);
    const src = fs.readFileSync(path.join(F.ROOT, 'ui-i18n.js'), 'utf8');
    const want = {
        'layer.align.done.baseOnLayer': ['Ausgerichtet: Alle Knoten der Basis liegen auf der Ebene. Die Ebene ist feiner.', 'Aligned: every base node lies on the layer. The layer is finer.'],
        'layer.align.done.layerOnBase': ['Ausgerichtet: Alle Knoten der Ebene liegen auf der Basis. Die Ebene ist gröber.', 'Aligned: every layer node lies on the base. The layer is coarser.'],
        'layer.align.done.partial': ['Ausgerichtet: Nur ein Teil der Knoten fällt zusammen; die Maschenweiten passen nicht zueinander.', 'Aligned: only some nodes coincide; the mesh widths do not match.'],
        'layer.align.reason.range': ['Die Ebene bräuchte eine Größe außerhalb von 1 bis 100.', 'The layer would need a size outside 1 to 100.'],
    };
    const bad = Object.keys(want).filter(k => { const line = src.split('\n').find(l => l.indexOf("'" + k + "':") >= 0) || ''; return line.indexOf(J(want[k][0]).slice(1, -1).replace(/\\"/g, '"')) < 0 && line.indexOf(want[k][0]) < 0 || line.indexOf(want[k][1]) < 0; });
    dictResults.push({ name: '(9) ui-i18n.js: the four keys with the plan\'s DE / EN wording (baseOnLayer, layerOnBase, partial, reason.range)', ok: bad.length === 0, detail: J(bad) });
}

// ---- the working tree ----------------------------------------------------------------------------------------------------------------
const ORIG = {}; NAMES.forEach(n => { ORIG[n] = topFn(SKETCH, n); });
const missing = NAMES.filter(n => !ORIG[n]).concat(KEYS_LINE ? [] : ['ALIGN_REASON_KEYS']);
if (missing.length) { console.log('FAIL  the sketch.js functions are found: missing ' + missing.join(', ')); process.exit(1); }
const main = suite(ORIG).concat(dictResults);
main.forEach(r => console.log((r.ok ? 'PASS  ' : 'FAIL  ') + r.name + (r.ok ? '' : '  -> ' + r.detail)));

// ---- (10) sabotage on copies of the sketch.js functions ----------------------------------------------------------------------------------
const SABOTAGE = [
    ['free ends not scaled', 'rescaleActiveLayer', 'map(n => Object.assign({}, n, scale(n)))', 'map(n => Object.assign({}, n))', /^\(2\)/],
    ['colours not moved (the old keys kept)', 'rescaleActiveLayer', 'if (layer.faceAssignments !== undefined) layer.faceAssignments = k.store;', '', /^\(3\)/],
    ['the offset set after the new faces are read', 'rescaleActiveLayer', '    if (place) Object.assign(layer, place);\n', '', /^\((2|3)\)/],
    ['the lines cleared as updateActiveLayerGrid does', 'rescaleActiveLayer', 'layer.shapeSizeFactor = fNew;', 'layer.shapeSizeFactor = fNew; layer.connections = []; layer.redoStack = [];', /^\(2\)/],
    ['the alt net locked', 'alignAvailability', "if (r.achievable || r.reason === 'alt-net-fallback') return null;", 'if (r.achievable) return null;', /^\(7\)/],
    ['partial shown as the whole area', 'alignDoneKey', "partial: 'layer.align.done.partial'", "partial: 'layer.align.done.grid'", /^\(8\)/],
];
let sabotageOk = true;
for (const [name, fn, from, to, expect] of SABOTAGE) {
    if (ORIG[fn].split(from).length !== 2) { console.log('FAIL  (10) sabotage "' + name + '": the text to change is not found exactly once'); sabotageOk = false; continue; }
    const copy = Object.assign({}, ORIG, { [fn]: ORIG[fn].replace(from, to) });
    let red;
    try { red = suite(copy).filter(r => !r.ok).map(r => r.name); } catch (e) { red = ['(threw) ' + e.message]; }
    const caught = red.some(n => expect.test(n));
    console.log((caught ? 'PASS  ' : 'FAIL  ') + '(10) sabotage "' + name + '" turns ' + red.length + ' check(s) red: ' + red.map(n => n.slice(0, 4)).join(' '));
    if (!caught) sabotageOk = false;
}
const passed = main.filter(r => r.ok).length + (sabotageOk ? 1 : 0), total = main.length + 1;
console.log(`${passed}/${total} checks passed`);
process.exit(passed === total ? 0 : 1);
