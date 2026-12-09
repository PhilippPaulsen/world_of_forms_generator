/**
 * tools/layers/test-align-same.js
 * Task 205 (Angleichen P2, step 1 of 3, option C): alignLayerSameShape() and alignMeshClass() in core/forms.js - a layer of the SAME shape aligned
 * to the base with its ordnung kept (plan _Plaene/Angleichen-P1-P2-Plan.md 2.1 and 4). Real core in a vm context (tools/session/fixtures.js), no UI.
 *   (1) the size is the ONE expression fB * OB / OE, bit for bit, three shapes, f_B 1..9, ordnung 1..12; OB = OE gives f_B itself
 *   (2) coincidence on the whole plane: every base node on the layer lattice AND every layer node (with the offset) on the base lattice, every
 *       achievable case; the same for a base of size 3 x 4 (X != Y is computed, not refused), triangle / square / hexagon, several ordnung pairs
 *   (3) the offset: zero exactly when OB = OE mod 3 (triangle), mod 2 (square), always for the hexagon; shorter than one mesh; rotation 0, kind grid
 *   (4) refusals: range (< 1, > 100), lage (base or layer), invalid; the alternative net gives 'alt-net-fallback' and no values
 *   (5) alignMeshClass: the counts of the analysis (triangle <- hexagon 6 / 44 / 8 / 86, hexagon <- triangle mirrored), and each class against the
 *       real lattices of alignLayerToBaseShape (baseOnLayer = every base node on the layer lattice, layerOnBase = the other way round)
 *   (6) purity: no global and no argument is written (the alt-net call included)
 *   (7) sabotage on copies of core/forms.js (coreOverrides): every sabotage turns at least one check of its part red
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const F = require('../session/fixtures.js');
const S = require('../session/scenarios.js');
const { J } = F;

const SHAPES = ['triangle', 'square', 'hex'];
const legacy = (s, n) => (s === 'hex' ? n : n + 1);
const spec = (s, n, lage) => ({ shape: s, ordnung: n, lage: lage || 1 });

// runs inside the vm: the lattice of a cell (origin and two step vectors from its corners), and the coincidence of two node sets on the whole plane
const VM_HELPERS = `
var __lat = function (shape, oc, n) {
    var st = function (p, q) { return { x: (q.x - p.x) / n, y: (q.y - p.y) / n }; };
    return { o: oc[0], u: st(oc[0], oc[1]), v: shape === 'square' ? st(oc[0], oc[3]) : st(oc[shape === 'hex' ? 1 : 0], oc[2]) };
};
var __off = function (L, p) {
    var det = L.u.x * L.v.y - L.u.y * L.v.x, dx = p.x - L.o.x, dy = p.y - L.o.y;
    var a = (dx * L.v.y - dy * L.v.x) / det, b = (L.u.x * dy - L.u.y * dx) / det;
    return Math.max(Math.abs(a - Math.round(a)), Math.abs(b - Math.round(b)));
};
var __cover = function (shape, base, OB, OE, r) {
    var lay = layerGrid(base.outerCorners, base.centroid, shape, base.f, r.shapeSizeFactor, toLegacy({ shape: shape, ordnung: OE, lage: 1 }), shape, base.W, base.H);
    var sh = function (p) { return { x: p.x + r.offsetX, y: p.y + r.offsetY }; };
    var LL = __lat(shape, lay.outerCorners.map(sh), OE), LB = __lat(shape, base.outerCorners, OB);
    var bOn = base.nodes.filter(function (p) { return __off(LL, p) < 1e-6; }).length, lOn = lay.nodes.filter(function (p) { return __off(LB, sh(p)) < 1e-6; }).length;
    return [bOn, base.nodes.length, lOn, lay.nodes.length];
};`;

function suite(overridePath) {
    const results = [];
    const check = (name, ok, detail) => results.push({ name, ok: !!ok, detail: ok ? '' : detail || '' });
    const ctx = F.makeContext(overridePath ? { state: true, coreOverrides: { 'core/forms.js': overridePath } } : { state: true });
    ctx.run(VM_HELPERS);
    const run = code => JSON.parse(J(ctx.run(code)));
    // one vm call per shape and size: every ordnung pair, the base built once per ordnung
    const sweep = (shape, fB, body) => run(`(function () {
        var out = [];
        for (var OB = 1; OB <= 12; OB++) {
            var g = buildGrid({ shape: ${J(shape)}, ordnung: OB, lage: 1 }, { sizeFactor: ${fB}, canvasW: 600, canvasH: 600 });
            var base = { shape: ${J(shape)}, gridSpec: { shape: ${J(shape)}, ordnung: OB, lage: 1 }, shapeSizeFactor: ${fB}, outerCorners: g.outerCorners, centroid: g.centroid, altNet: false,
                f: ${fB}, W: 600, H: 600, nodes: g.nodes };
            for (var OE = 1; OE <= 12; OE++) {
                var r = alignLayerSameShape(base, { shape: ${J(shape)}, ordnung: OE, lage: 1 }, { canvasW: 600, canvasH: 600 });
                ${body}
            }
        }
        return out;
    })()`);

    // (1) the size, bit for bit
    {
        let bad = [], same = [], n = 0;
        for (const s of SHAPES) for (let fB = 1; fB <= 9; fB++) {
            const rows = sweep(s, fB, 'out.push([OB, OE, r.achievable, r.shapeSizeFactor, r.reason]);');
            for (const [OB, OE, ok, f, why] of rows) {
                const want = fB * OB / OE, inRange = want >= 1 && want <= 100;
                n++;
                if (inRange ? !(ok && Object.is(f, want)) : !(ok === false && why === 'range')) bad.push([s, fB, OB, OE, f, want, why]);
                if (OB === OE && !Object.is(f, fB)) same.push([s, fB, OB]);
            }
        }
        check('(1) the size is fB * OB / OE bit for bit, out of [1, 100] refused with range (' + n + ' cases: 3 shapes x f_B 1..9 x ordnung 1..12 x 1..12)', bad.length === 0, J(bad.slice(0, 3)));
        check('(1) OB = OE gives f_B itself, bit for bit', same.length === 0, J(same.slice(0, 3)));
    }

    // (2) coincidence on the whole plane, every achievable case
    {
        let bad = [], n = 0;
        for (const s of SHAPES) for (let fB = 1; fB <= 9; fB++) {
            const rows = sweep(s, fB, 'if (r.achievable) out.push([OB, OE].concat(__cover(' + J(s) + ', base, OB, OE, r)));');
            for (const [OB, OE, bOn, bN, lOn, lN] of rows) { n++; if (bOn !== bN || lOn !== lN) bad.push([s, fB, OB, OE, bOn + '/' + bN, lOn + '/' + lN]); }
        }
        check('(2) every base node on the layer lattice and every layer node on the base lattice: 100 / 100 in ' + n + ' achievable cases', n > 3000 && bad.length === 0, J(bad.slice(0, 3)));
        // a base of size 3 x 4 (resizeBase in the real state), several ordnung pairs
        let bad2 = [], n2 = 0;
        for (const s of SHAPES) for (const [OB, OE] of [[2, 3], [3, 2], [2, 4], [1, 3], [4, 6], [5, 2]]) {
            // a fresh state context that loads the SAME forms.js as this suite (a sabotage copy included), not S.world (always the working tree)
            const w = S.reset(F.makeContext(overridePath ? { state: true, export: true, coreOverrides: { 'core/forms.js': overridePath } } : { state: true, export: true }), s, legacy(s, OB), 3, 'none');
            w.run('resizeBase(3, 4)');
            w.run(VM_HELPERS);
            const res = JSON.parse(J(w.run(`(function () {
                var base = { shape: currentShape, gridSpec: baseGridSpecNow(), shapeSizeFactor: shapeSizeFactor, outerCorners: outerCorners, centroid: centroid, altNet: !!altNetSeed, nonSquare: !gridIsSquare(),
                    f: shapeSizeFactor, W: canvasW, H: canvasH, nodes: nodes };
                var r = alignLayerSameShape(base, { shape: currentShape, ordnung: ${OE}, lage: 1 }, { canvasW: canvasW, canvasH: canvasH });
                return { r: r, X: gridSizeX(), Y: gridSizeY(), cover: r.achievable ? __cover(currentShape, base, ${OB}, ${OE}, r) : null };
            })()`)));
            n2++;
            const c = res.cover;
            if (res.X !== 3 || res.Y !== 4 || !res.r.achievable || !c || c[0] !== c[1] || c[2] !== c[3]) bad2.push([s, OB, OE, res.X + 'x' + res.Y, res.r.reason, J(c)]);
        }
        check('(2) a base of size 3 x 4 (X != Y) is computed, not refused: 100 / 100 in both directions, triangle / square / hexagon, ' + n2 + ' cases (2/3, 3/2, 2/4, 1/3, 4/6, 5/2)', bad2.length === 0, J(bad2.slice(0, 3)));
    }

    // (3) the offset
    {
        let bad = [], n = 0, worst = 0;
        for (const s of SHAPES) for (const fB of [1, 3, 7]) {
            const rows = sweep(s, fB, 'if (r.achievable) out.push([OB, OE, r.offsetX, r.offsetY, r.rotation, r.kind, Object.keys(r).length, Math.hypot(base.outerCorners[1].x - base.outerCorners[0].x, base.outerCorners[1].y - base.outerCorners[0].y) / OB]);');
            for (const [OB, OE, ox, oy, rot, kind, keys, mesh] of rows) {
                n++;
                const zero = s === 'hex' ? true : s === 'triangle' ? (OB - OE) % 3 === 0 : (OB - OE) % 2 === 0;
                const len = Math.hypot(ox, oy);
                worst = Math.max(worst, len / mesh);
                if ((ox === 0 && oy === 0) !== zero || !(len < mesh) || rot !== 0 || kind !== 'grid' || keys !== 6) bad.push([s, fB, OB, OE, ox, oy, rot, kind]);
            }
        }
        check('(3) offset zero exactly when OB = OE mod 3 (triangle) / mod 2 (square) / always (hexagon), shorter than one mesh (longest ' + worst.toFixed(4) + ' mesh), rotation 0, kind grid (' + n + ' cases)', bad.length === 0, J(bad.slice(0, 3)));
        const pin = run(`(function () {
            var g = buildGrid({ shape: 'triangle', ordnung: 2, lage: 1 }, { sizeFactor: 3, canvasW: 600, canvasH: 600 });
            return alignLayerSameShape({ shape: 'triangle', gridSpec: { shape: 'triangle', ordnung: 2, lage: 1 }, shapeSizeFactor: 3, outerCorners: g.outerCorners, centroid: g.centroid, altNet: false },
                { shape: 'triangle', ordnung: 3, lage: 1 }, { canvasW: 600, canvasH: 600 });
        })()`);
        check('(3) triangle f_B 3, ordnung 2 -> 3: size 2, offset one third of a mesh diagonal (|offset| = 100 / sqrt(3) = 57.735 px): ' + J(pin), pin.achievable && pin.shapeSizeFactor === 2 && Math.abs(Math.hypot(pin.offsetX, pin.offsetY) - 100 / Math.sqrt(3)) < 1e-9);
    }

    // (4) refusals and the alt-net fallback
    {
        const res = run(`(function () {
            var g = buildGrid({ shape: 'square', ordnung: 2, lage: 1 }, { sizeFactor: 3, canvasW: 600, canvasH: 600 }), v = { canvasW: 600, canvasH: 600 };
            var b = function (o) { return Object.assign({ shape: 'square', gridSpec: { shape: 'square', ordnung: 2, lage: 1 }, shapeSizeFactor: 3, outerCorners: g.outerCorners, centroid: g.centroid, altNet: false }, o || {}); };
            var t = buildGrid({ shape: 'triangle', ordnung: 1, lage: 1 }, { sizeFactor: 1, canvasW: 600, canvasH: 600 });
            var h = buildGrid({ shape: 'hex', ordnung: 12, lage: 1 }, { sizeFactor: 9, canvasW: 600, canvasH: 600 });
            return {
                below1: alignLayerSameShape({ shape: 'triangle', gridSpec: { shape: 'triangle', ordnung: 1, lage: 1 }, shapeSizeFactor: 1, outerCorners: t.outerCorners, centroid: t.centroid, altNet: false }, { shape: 'triangle', ordnung: 6, lage: 1 }, v),
                above100: alignLayerSameShape({ shape: 'hex', gridSpec: { shape: 'hex', ordnung: 12, lage: 1 }, shapeSizeFactor: 9, outerCorners: h.outerCorners, centroid: h.centroid, altNet: false }, { shape: 'hex', ordnung: 1, lage: 1 }, v),
                baseLage2: alignLayerSameShape(b({ gridSpec: { shape: 'square', ordnung: 2, lage: 2 } }), { shape: 'square', ordnung: 3, lage: 1 }, v),
                layerLage2: alignLayerSameShape(b(), { shape: 'square', ordnung: 3, lage: 2 }, v),
                altNet: alignLayerSameShape(b({ altNet: true }), { shape: 'square', ordnung: 3, lage: 1 }, v),
                altNetLage2: alignLayerSameShape(b({ altNet: true }), { shape: 'square', ordnung: 3, lage: 2 }, v),
                nonSquareFlag: alignLayerSameShape(b({ nonSquare: true }), { shape: 'square', ordnung: 3, lage: 1 }, v).achievable,
                noBase: alignLayerSameShape(null, { shape: 'square', ordnung: 3, lage: 1 }, v),
                otherShape: alignLayerSameShape(b(), { shape: 'hex', ordnung: 3, lage: 1 }, v),
                badSpec: alignLayerSameShape(b(), { shape: 'square', ordnung: 0, lage: 1 }, v),
                badSize: alignLayerSameShape(b({ shapeSizeFactor: NaN }), { shape: 'square', ordnung: 3, lage: 1 }, v),
                noView: alignLayerSameShape(b(), { shape: 'square', ordnung: 3, lage: 1 }),
                unknownShape: alignLayerSameShape(b({ shape: 'circle' }), { shape: 'circle', ordnung: 3, lage: 1 }, v),
            };
        })()`);
        const want = { below1: 'range', above100: 'range', baseLage2: 'lage', layerLage2: 'lage', altNet: 'alt-net-fallback', altNetLage2: 'lage', noBase: 'invalid', otherShape: 'invalid', badSpec: 'invalid', badSize: 'invalid', noView: 'invalid', unknownShape: 'invalid' };
        const bad = Object.keys(want).filter(k => !(res[k].achievable === false && res[k].reason === want[k] && Object.keys(res[k]).length === 2));
        check('(4) refusals with their reason, no values: range (triangle 1, 1 -> 6 = 1/6; hexagon 9, 12 -> 1 = 108), lage (base, layer), invalid (no base, other shape, ordnung 0, size NaN, no view, unknown shape)', bad.filter(k => k !== 'altNet').length === 0, J(bad.map(k => [k, res[k]])));
        check('(4) the alternative net gives { achievable: false, reason: alt-net-fallback } and nothing else (lage 2 under it stays lage)', bad.indexOf('altNet') < 0 && bad.indexOf('altNetLage2') < 0, J([res.altNet, res.altNetLage2]));
        check('(4) no size refusal: a base flagged nonSquare is computed', res.nonSquareFlag === true, J(res.nonSquareFlag));
    }

    // (5) alignMeshClass
    {
        const cls = run(`(function () { var o = {}; ['triangle', 'hex'].forEach(function (bs) { var ls = bs === 'triangle' ? 'hex' : 'triangle', c = {};
            for (var OB = 1; OB <= 12; OB++) for (var OE = 1; OE <= 12; OE++) { var k = alignMeshClass(bs, OB, ls, OE); c[k] = (c[k] || 0) + 1; } o[bs] = c; }); return o; })()`);
        const okCount = J(cls.triangle) === J({ partial: 86, baseOnLayer: 44, layerOnBase: 8, equal: 6 }) || (cls.triangle.equal === 6 && cls.triangle.baseOnLayer === 44 && cls.triangle.layerOnBase === 8 && cls.triangle.partial === 86);
        const okMirror = cls.hex.equal === 6 && cls.hex.baseOnLayer === 8 && cls.hex.layerOnBase === 44 && cls.hex.partial === 86;
        check('(5) counts over ordnung 1..12: triangle <- hexagon ' + J(cls.triangle) + ', hexagon <- triangle ' + J(cls.hex) + ' (analysis: 6 / 44 / 8 / 86, mirrored)', okCount && okMirror);
        const others = run(`[alignMeshClass('triangle', 3, 'triangle', 5), alignMeshClass('square', 2, 'triangle', 3), alignMeshClass('triangle', 2, 'square', 3), alignMeshClass('square', 2, 'hex', 2), alignMeshClass('hex', 2, 'square', 2), alignMeshClass('triangle', 0, 'hex', 2), alignMeshClass('triangle', 2.5, 'hex', 2), alignMeshClass('circle', 2, 'hex', 2)]`);
        check('(5) same shape equal, triangle <-> square edge, square <-> hexagon and invalid input null: ' + J(others), J(others) === J(['equal', 'edge', 'edge', null, null, null, null, null]));
        // against the real lattices: after alignLayerToBaseShape, the class says which node set lies on the other lattice
        const geo = run(`(function () { var out = [];
            ['triangle', 'hex'].forEach(function (bs) { var ls = bs === 'triangle' ? 'hex' : 'triangle';
                for (var OB = 1; OB <= 6; OB++) { var g = buildGrid({ shape: bs, ordnung: OB, lage: 1 }, { sizeFactor: 3, canvasW: 600, canvasH: 600 });
                    for (var OE = 1; OE <= 6; OE++) {
                        var r = alignLayerToBaseShape({ shape: bs, gridSpec: { shape: bs, ordnung: OB, lage: 1 }, shapeSizeFactor: 3, outerCorners: g.outerCorners, centroid: g.centroid, altNet: false, nonSquare: false }, ls, { shape: ls, ordnung: OE, lage: 1 }, { canvasW: 600, canvasH: 600 });
                        var lay = layerGrid(g.outerCorners, g.centroid, bs, 3, r.shapeSizeFactor, toLegacy({ shape: ls, ordnung: OE, lage: 1 }), ls, 600, 600);
                        var sh = function (p) { return { x: p.x + r.offsetX, y: p.y + r.offsetY }; };
                        var LB = __lat(bs, g.outerCorners, OB), LL = __lat(ls, lay.outerCorners.map(sh), OE);
                        var bAll = g.nodes.every(function (p) { return __off(LL, p) < 1e-6; }), lAll = lay.nodes.every(function (p) { return __off(LB, sh(p)) < 1e-6; });
                        out.push([bs, OB, OE, alignMeshClass(bs, OB, ls, OE), bAll, lAll]);
                    } } });
            return out; })()`);
        const want = (c) => ({ equal: [true, true], baseOnLayer: [true, false], layerOnBase: [false, true], partial: [false, false] })[c];
        const bad = geo.filter(([, , , c, b, l]) => !want(c) || want(c)[0] !== b || want(c)[1] !== l);
        check('(5) each class against the real lattices after alignLayerToBaseShape (f_B 3, ordnung 1..6, both directions, ' + geo.length + ' cases): equal = both, baseOnLayer = base nodes only, layerOnBase = layer nodes only, partial = neither', geo.length === 72 && bad.length === 0, J(bad.slice(0, 3)));
    }

    // (6) purity
    {
        const w = S.world('triangle', 3, 3, 'none');
        const G = '({ outerCorners: outerCorners, centroid: centroid, shapeSizeFactor: shapeSizeFactor, nodes: nodes, additionalLayers: additionalLayers, gridSpec: baseGridSpecNow(), altNetSeed: altNetSeed })';
        const before = J(w.run(G));
        const argsOk = w.run(`(function () {
            var b = { shape: currentShape, gridSpec: baseGridSpecNow(), shapeSizeFactor: shapeSizeFactor, outerCorners: JSON.parse(JSON.stringify(outerCorners)), centroid: { x: centroid.x, y: centroid.y }, altNet: false };
            var s = { shape: 'triangle', ordnung: 4, lage: 1 }, v = { canvasW: canvasW, canvasH: canvasH }, t = JSON.stringify([b, s, v]);
            alignLayerSameShape(b, s, v); alignLayerSameShape(Object.assign({}, b, { altNet: true }), s, v); alignMeshClass('triangle', 2, 'hex', 3);
            return JSON.stringify([b, s, v]) === t; })()`);
        check('(6) pure: the arguments and the globals (corners, centroid, size, nodes, layers, grid spec, alt net seed) are unchanged, the alt-net call included', argsOk === true && J(w.run(G)) === before);
    }
    return results;
}

// ---- the working tree --------------------------------------------------------------------------------------------------------------
const main = suite(null);
main.forEach(r => console.log((r.ok ? 'PASS  ' : 'FAIL  ') + r.name + (r.ok ? '' : '  -> ' + r.detail)));

// ---- (7) sabotage on copies of core/forms.js ---------------------------------------------------------------------------------------------
const FORMS = fs.readFileSync(path.join(F.ROOT, 'core', 'forms.js'), 'utf8');
const SABOTAGE = [
    ['size rewritten as fB * (OB / OE) (other bits)', 'const fE = fB * OB / OE;', 'const fE = fB * (OB / OE);', /^\(1\)/],
    ['no reduction of the offset (the raw corner difference)', "const reduce = t => { let r = t - Math.round(t); if (r >= 0.5 - 1e-9) r -= 1; return Math.abs(r) < 1e-9 ? 0 : r; };", 'const reduce = t => t;', /^\(3\)/],
    ['offset with the wrong sign', 'offsetX: snap(a * u.x + b * v.x), offsetY: snap(a * u.y + b * v.y)', 'offsetX: snap(-(a * u.x + b * v.x)), offsetY: snap(-(a * u.y + b * v.y))', /^\((2|3)\)/],
    ['a size refusal at X != Y (as alignLayerToBaseShape has it)', "if (base.altNet) return no('alt-net-fallback');", "if (base.altNet) return no('alt-net-fallback');\n    if (base.nonSquare) return no('size');", /^\(2\) a base of size 3 x 4/],
    ['the alt net computed instead of the fallback', "if (base.altNet) return no('alt-net-fallback');", '', /^\(4\)/],
    ['range not refused', "if (!(fE >= 1 && fE <= 100)) return no('range');", '', /^\((1|4)\)/],
    ['baseOnLayer and layerOnBase swapped', "if (num % den === 0) return 'baseOnLayer';\n    if (den % num === 0) return 'layerOnBase';", "if (num % den === 0) return 'layerOnBase';\n    if (den % num === 0) return 'baseOnLayer';", /^\(5\)/],
];
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'align-same-'));
let sabotageOk = true;
for (const [name, from, to, expect] of SABOTAGE) {
    if (FORMS.split(from).length !== 2) { console.log('FAIL  (7) sabotage "' + name + '": the line to change is not found exactly once'); sabotageOk = false; continue; }
    const p = path.join(dir, 'forms.js');
    fs.writeFileSync(p, FORMS.replace(from, to));
    let red;
    try { red = suite(p).filter(r => !r.ok).map(r => r.name); } catch (e) { red = ['(threw) ' + e.message]; }
    const caught = red.some(n => expect.test(n));
    console.log((caught ? 'PASS  ' : 'FAIL  ') + '(7) sabotage "' + name + '" turns ' + red.length + ' check(s) red: ' + red.map(n => n.slice(0, 4)).join(' '));
    if (!caught) sabotageOk = false;
}
fs.rmSync(dir, { recursive: true, force: true });
{
    const unchanged = fs.readFileSync(path.join(F.ROOT, 'core', 'forms.js'), 'utf8') === FORMS;
    console.log((unchanged ? 'PASS  ' : 'FAIL  ') + '(7) the working tree is untouched by the sabotage runs');
    if (!unchanged) sabotageOk = false;
}
const passed = main.filter(r => r.ok).length + (sabotageOk ? 1 : 0), total = main.length + 1;
console.log(`${passed}/${total} checks passed`);
process.exit(passed === total ? 0 : 1);
