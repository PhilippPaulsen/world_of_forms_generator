// Task 217: Truchet under a net draws WITHOUT the view shift (one guard line in viewAnchor(), core/truchet.js).
//   node tools/truchet/test-view-shift-net.js
// Netzart 3C maps the net region exactly onto the canvas (core/netwarp.js, _projPx); a view shift drawn after the warp left an
// empty strip of the size of the shift at the canvas edge (task 216, _Plaene/Netzart-3C-Rand-Analyse.md: triangle p6, R26 to R176).
// No browser: core/truchet.js runs in a vm context with the globals viewAnchor() reads; the two consumers that draw the shift
// (sketch.js canvas translate, core/export.js SVG group) are cut from the source and run against it.
// Input values are measured in the browser (task 217, triangle p6 M3, hexagon p6, square p1, canvas 600 x 600).
// The comparison function is the same source WITHOUT the guard line (= main 96ec153d); part E checks that the test sees the bug there.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..', '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const SRC = read('core/truchet.js'), SKETCH = read('sketch.js'), EXPORT = read('core/export.js');
let failures = 0, checks = 0;
const check = (name, ok, detail) => { checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); };
const T = (name, fn) => { try { fn(); } catch (e) { check(name, false, 'threw: ' + String(e && e.message).slice(0, 160)); } };
const body = (src, head) => { const i = src.indexOf(head); if (i < 0) return ''; let d = 0, j = src.indexOf('{', i); const s = j; for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) break; } return src.slice(s, j + 1); };

const GUARD = "  if((typeof activeNetWarp!=='undefined'&&activeNetWarp)||(typeof netWarpBaseNow==='function'&&netWarpBaseNow()))return null;";
const guardLine = SRC.split('\n').find(l => l.startsWith(GUARD)) || '';
const OLD_SRC = SRC.split('\n').filter(l => l !== guardLine).join('\n');   // the source as on main 96ec153d

// Load core/truchet.js in a fresh context; a test-only hook sets the module-internal `state` (the source on disk is untouched).
function load(src, globals) {
  const hooked = src.replace('return {lists,', 'globalThis.__setState=s=>{state=s;};return {lists,');
  if (hooked === src) throw new Error('export object not found');
  const ctx = vm.createContext({ Math, JSON, Number, Object, Array, Set, Map, ...globals });
  vm.runInContext(hooked + '\nglobalThis.Truchet=Truchet;', ctx);
  return ctx;
}

// Measured cases (task 217, browser, canvas 600 x 600). viewAnchor() reads canvasW/H, outerCorners, centroid and the layer.
const P = (x, y) => ({ x, y });
const TRI = { outerCorners: [P(300, 248.03847577293368), P(240, 351.9615242270663), P(360, 351.9615242270663)], centroid: P(300, 317.3205080756888) };
const HEX = { outerCorners: [P(265.3589838486225, 240), P(334.6410161513775, 240), P(369.2820323027551, 300), P(334.6410161513775, 360), P(265.3589838486225, 360), P(230.7179676972449, 300)], centroid: P(300, 300) };
const SQ = { outerCorners: [P(240, 240), P(360, 240), P(360, 360), P(240, 360)], centroid: P(300, 300) };
const CASES = [
  { name: 'triangle p6 M3 anchor [2,2]', base: TRI, group: 'p6', layer: { shape: 'triangle', centroid: TRI.centroid, quarterResult: { anchor: [2, 2] } }, expect: P(0, -51.96) },
  { name: 'triangle p6 anchor [-4,-4]', base: TRI, group: 'p6', layer: { shape: 'triangle', centroid: TRI.centroid, quarterResult: { anchor: [-4, -4] } }, expect: P(0, 51.96) },
  { name: 'triangle p3 anchor [6,-2]', base: TRI, group: 'p3', layer: { shape: 'triangle', centroid: TRI.centroid, quarterResult: { anchor: [6, -2] } } },
  { name: 'triangle pm_ anchor [1,3] (cell)', base: TRI, group: 'pm_x', layer: { shape: 'triangle', centroid: TRI.centroid, quarterResult: { anchor: [1, 3] } } },
  { name: 'triangle p1 (centroid)', base: TRI, group: 'p1', layer: { shape: 'triangle', centroid: TRI.centroid, quarterResult: { anchor: [0, 0] } }, expect: P(0, -17.32) },
  { name: 'hexagon p6 anchor [0,0]', base: HEX, group: 'p6', layer: { shape: 'hex', quarterResult: { anchor: [0, 0] } }, expect: null },
  { name: 'hexagon p6 anchor [2,1]', base: HEX, group: 'p6', layer: { shape: 'hex', quarterResult: { anchor: [2, 1] } } },
  { name: 'square p1 size 2 ops [1,0,0,1,0,0]', base: SQ, group: 'p1', layer: { shape: 'square', outerCorners: SQ.outerCorners, trailOps: [[1, 0, 0, 1, 0, 0]], quarterResult: { size: 2 } }, expect: null },
  { name: 'square p4 size 2 ops R4', base: SQ, group: 'p4', layer: { shape: 'square', outerCorners: SQ.outerCorners, trailOps: [[0, -1, 1, 0, 0, 0]], quarterResult: { size: 2 } } },
];
const NETS = {
  '3C (projective)': { netWarpBaseNow: () => ({ projective: { a: 2, b: 8 } }) },
  'Netzart 1 Field': { netWarpBaseNow: () => ({ domain: 'field', field: true }) },
  'activeNetWarp while drawing': { activeNetWarp: { kind: 'tiled' }, netWarpBaseNow: () => null },
};
const NO_NET = { 'no net (netWarpBaseNow null)': { netWarpBaseNow: () => null, activeNetWarp: null }, 'worker context (no net globals)': {} };

function run(src, c, net) {
  const ctx = load(src, { canvasW: 600, canvasH: 600, outerCorners: c.base.outerCorners, centroid: c.base.centroid, spatialMorph: { enabled: false }, ...net });
  ctx.__setState({ layer: { isTruchet: true, ...c.layer }, group: c.group, restoring: false });
  return ctx;
}
const shiftOf = ctx => ctx.Truchet.appliedViewShift();
const r2 = v => v && { x: +v.x.toFixed(2), y: +v.y.toFixed(2) };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// Empty strip per edge: the 3C net region is the canvas [0,W]x[0,H]; drawn shifted by s it covers [s.x, W+s.x] x [s.y, H+s.y].
const strip = s => s ? { L: Math.max(0, s.x), R: Math.max(0, -s.x), T: Math.max(0, s.y), B: Math.max(0, -s.y) } : { L: 0, R: 0, T: 0, B: 0 };
const stripMax = s => Math.max(...Object.values(strip(s)));

// The two consumers that draw the shift, cut from the source and run against a loaded module.
const CANVAS_LINES = SKETCH.split('\n').filter(l => /const viewShift = typeof Truchet !== 'undefined' \? Truchet\.appliedViewShift\(\) : null;/.test(l) || /^\s*if \(viewShift\) translate\(viewShift\.x, viewShift\.y\);/.test(l)).map(l => l.trim());
const SVG_LINES = EXPORT.split('\n').slice(537, 539).map(l => l.trim());
function canvasTranslate(ctx) { const calls = []; vm.runInContext(`(function(translate){${CANVAS_LINES.join('\n')}})`, ctx)((x, y) => calls.push([+x.toFixed(2), +y.toFixed(2)])); return calls; }
function svgHead(ctx) { return vm.runInContext(`(function(){let svg='';${SVG_LINES.join('\n')}return svg;})`, ctx)(); }

T('A source', () => {
  check('A1 the guard line stands exactly once in core/truchet.js', SRC.split('\n').filter(l => l.startsWith(GUARD)).length === 1);
  const va = body(SRC, 'function viewAnchor(){');
  check('A2 it stands inside viewAnchor(), before the first computation (let dx=0)', va.includes(GUARD.trim()) && va.indexOf(GUARD.trim()) < va.indexOf('let dx=0'));
  const COND = GUARD.trim().replace(/return null;$/, '');
  check('A3 its condition is literally the one of fillEligible()', body(SRC, 'function fillEligible(L){').includes(COND + 'return false;'));
  check('A4 apart from that line the source is unchanged (comparison source differs by exactly one line)', SRC.split('\n').length - OLD_SRC.split('\n').length === 1);
  check('A5 the consumers were found (sketch.js canvas translate, core/export.js SVG group)', CANVAS_LINES.length === 2 && /appliedViewShift/.test(SVG_LINES[0]) && /translate\(/.test(SVG_LINES[1]), CANVAS_LINES.length + '/' + SVG_LINES.length);
});

T('B no net: unchanged (triangle, hexagon, square)', () => {
  for (const [nn, net] of Object.entries(NO_NET)) for (const c of CASES) {
    const a = run(SRC, c, net), b = run(OLD_SRC, c, net);
    const va = a.Truchet.viewAnchor(), vb = b.Truchet.viewAnchor();
    let ok = same(va, vb);
    if (ok && c.expect !== undefined) ok = same(r2(va && va.shift), c.expect);
    check(`B ${nn}, ${c.name}: viewAnchor() equals the old function${c.expect !== undefined ? ' and the measured value' : ''}`, ok, JSON.stringify(r2(va && va.shift)));
  }
  const tri = run(SRC, CASES[0], NO_NET['no net (netWarpBaseNow null)']);
  check('B the triangle keeps its canvas translate (0, -51.96) without a net', same(canvasTranslate(tri), [[0, -51.96]]), JSON.stringify(canvasTranslate(tri)));
  check('B the triangle keeps its SVG group translate(0.00 -51.96) without a net', svgHead(tri).includes('<g transform="translate(0.00 -51.96)">'));
  const sq = run(SRC, CASES[7], NO_NET['no net (netWarpBaseNow null)']), hx = run(SRC, CASES[5], NO_NET['no net (netWarpBaseNow null)']);
  check('B square and hexagon: shift 0, no translate, no SVG group (as before)', shiftOf(sq) === null && shiftOf(hx) === null && canvasTranslate(sq).length === 0 && svgHead(hx) === '');
});

T('C under a net: no shift, no edge strip', () => {
  for (const [nn, net] of Object.entries(NETS)) for (const c of CASES) {
    const ctx = run(SRC, c, net);
    check(`C ${nn}, ${c.name}: viewAnchor() null, no translate, no SVG group, strip 0`, ctx.Truchet.viewAnchor() === null && shiftOf(ctx) === null && canvasTranslate(ctx).length === 0 && !svgHead(ctx).includes('translate(') && stripMax(shiftOf(ctx)) === 0);
    const p = { x: 123.5, y: 77 };
    if (c === CASES[0]) check(`C ${nn}: viewToModel() leaves a click unchanged (hit = drawn node)`, same(ctx.Truchet.viewToModel(p), p));
  }
});

T('D worker context', () => {
  let ok = true;
  for (const c of CASES) { try { run(SRC, c, {}).Truchet.viewAnchor(); } catch (e) { ok = false; } }
  check('D without activeNetWarp / netWarpBaseNow (worker) viewAnchor() does not throw', ok);
});

T('E sabotage: the old function shows the bug', () => {
  const c = CASES[0], ctx = run(OLD_SRC, c, NETS['3C (projective)']), s = shiftOf(ctx);
  check('E1 without the guard line, triangle p6 under 3C keeps the shift (the bug of task 216)', !!s && stripMax(s) > 40, JSON.stringify(strip(r2(s))));
  let caught = 0, total = 0;
  for (const cc of CASES) {
    const free = shiftOf(run(OLD_SRC, cc, NO_NET['no net (netWarpBaseNow null)']));
    if (!free) continue;
    for (const net of Object.values(NETS)) { total++; if (same(shiftOf(run(OLD_SRC, cc, net)), free)) caught++; }
  }
  check('E2 for every case with a shift, the old function keeps it under every net (part C would fail there)', total > 0 && caught === total, caught + '/' + total);
  check('E3 the old SVG export under 3C carries the translate group', svgHead(ctx).includes('<g transform="translate(0.00 -51.96)">'));
});

console.log(`\n${checks - failures}/${checks} checks passed`);
process.exit(failures ? 1 : 0);
