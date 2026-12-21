/**
 * tools/presets/test-autofill.js - task 184 (plan: _Plaene/Auto-Fill-Bau.md, concept: _Plaene/Konzept-autofill.md). Auto-fill = "background as area".
 *   node tools/presets/test-autofill.js
 *   AUTOFILL_OVERRIDES='{"core/faces.js":"/path/copy.js"}'   core files replaced by copies (the sabotage runs); the tree is never written
 *
 * a) outline equivalence (square, triangle, hexagon): auto-fill without a line = a drawn outline, auto-fill + outline = the outline (polygon by polygon: area, centroid, colour),
 *    the sum of the face areas = the cell's area
 * b) the four collinear cases of the concept (section 2): lines exactly on the cell edge, with and without a drawn outline (pieces / sides)
 * c) the ten presets with autoFill on: the same face areas as today
 * d) the field off: opts absent or autoFill false = byte-equal; the ten fingerprints (test-output-pins.js) stay green
 * g) sabotage: the border without the collinear repair must fail (b)
 * (e: round trip of session and export, f: draw order: further sections follow with their steps)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync, execSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const F = require('../session/fixtures.js');
const S = require('../session/scenarios.js');
const J = JSON.stringify;
const OVERRIDES = process.env.AUTOFILL_OVERRIDES ? JSON.parse(process.env.AUTOFILL_OVERRIDES) : undefined;
const ONLY_B = process.argv.includes('--only-b');

let pass = 0, fail = 0;
function check(name, ok, info) { if (ok) pass++; else fail++; console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (info ? '  [' + info + ']' : '')); }

function mk() {
    const ctx = F.makeContext({ state: true, export: true, coreOverrides: OVERRIDES });
    const sb = ctx.sb;
    Object.assign(sb, { width: 600, height: 600, document: { body: {} }, getComputedStyle: () => ({ getPropertyValue: () => '#ffffff' }), CLOSE: 'close',
        floor: Math.floor, ceil: Math.ceil, min: Math.min, max: Math.max });
    ['fill', 'noFill', 'beginShape', 'vertex', 'endShape', 'push', 'pop', 'noStroke', 'stroke', 'ellipse', 'rect', 'line', 'bezier'].forEach(n => { sb[n] = () => { }; });
    return ctx;
}
function loadPreset(file, mutate) {
    const ctx = mk(), sb = ctx.sb;
    const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'presets', file), 'utf8'));
    if (mutate) mutate(raw);
    const parsed = sb.parseSession(J(raw));
    const plan = sb.planSessionRestore(parsed.snapshot, { canvasW: 600, canvasH: 600 });
    sb.applySessionSnapshot(parsed.snapshot, plan.plan, S.fakeHooks(ctx, null, S.uiOf(ctx, null, null), { skipCheck: true }));
    return ctx;
}
function world(shape, order, mode) {
    const ctx = mk();
    S.reset(ctx, shape, order, 3, mode);
    const sb = ctx.sb; Object.assign(sb, { width: 600, height: 600 });
    return ctx;
}
// the cell's border through the real nodes on every edge (corner to corner), as the chain of connections a user would draw as an outline: pieces (per net node) or sides (corner to corner)
const OUTLINE_SRC = `(function (pieces) {
    const conns = [];
    const dseg = (p, a, b) => { const vx = b.x - a.x, vy = b.y - a.y, L = vx * vx + vy * vy; let t = ((p.x - a.x) * vx + (p.y - a.y) * vy) / L; t = Math.max(0, Math.min(1, t)); return Math.hypot(p.x - (a.x + t * vx), p.y - (a.y + t * vy)); };
    for (let k = 0; k < outerCorners.length; k++) {
        const a = outerCorners[k], b = outerCorners[(k + 1) % outerCorners.length];
        const on = nodes.filter(p => !p.free && dseg(p, a, b) < 1e-6).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y));
        if (pieces) { for (let i = 0; i + 1 < on.length; i++) conns.push([on[i].id, on[i + 1].id]); }
        else if (on.length >= 2) conns.push([on[0].id, on[on.length - 1].id]);
    }
    return conns;
})`;
const outlineOf = (ctx, pieces) => ctx.run(OUTLINE_SRC + '(' + (pieces ? 'true' : 'false') + ')');

// the faces of the base cell with a FRESH store: sorted "area@centroid|colour" strings (colours from the store, so an auto-fill face and an outline face get the same ladder)
function sig(ctx, conns, opts) {
    ctx.run('globalThis.__st = new Map();');
    return ctx.run(`(function () {
        const r = computeCellFaces(${J(conns)}, nodes, globalThis.__st, null, null${opts === undefined ? '' : ', ' + J(opts)});
        const by = new Map(r.nodes.map(n => [n.id, n]));
        return { n: r.faces.length, area: r.faces.reduce((s, f) => s + Math.abs(f.area), 0), sig: r.faces.map(f => {
            const p = f.nodeIds.map(i => by.get(i)); let a = 0, cx = 0, cy = 0;
            p.forEach((u, i) => { const v = p[(i + 1) % p.length]; const w = u.x * v.y - v.x * u.y; a += w; cx += (u.x + v.x) * w; cy += (u.y + v.y) * w; });
            a /= 2; return Math.abs(a).toFixed(1) + '@' + (cx / (6 * a)).toFixed(1) + ',' + (cy / (6 * a)).toFixed(1) + '|' + String(f.color); }).sort() };
    })()`);
}
const cellArea = ctx => ctx.run('(function () { let a = 0; const p = outerCorners; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i].x * q.y - q.x * p[i].y; } return Math.abs(a) / 2; })()');
const same = (x, y) => x.n === y.n && J(x.sig) === J(y.sig);

// ---------------------------------------------------------------------------------------------------------------------------------------------- b
function sectionB() {
    // the preset "square, mirror, area" has [5,25] (a cell edge) and [5,11]; two inner lines E plus the outline are the concept's reference
    const E = [[3, 8], [8, 14]];
    const ctx = loadPreset('quadrat-spiegelung-flaeche.session.json');
    const pieces = outlineOf(ctx, true), sides = outlineOf(ctx, false);
    const ref = sig(ctx, E.concat(pieces));
    check('b: reference (today, drawn outline in pieces) has faces', ref.n > 0, 'faces ' + ref.n);
    check('b: today, an outline as sides gives the same picture as in pieces', same(sig(ctx, E.concat(sides)), ref));
    const c1 = sig(ctx, E, { autoFill: true });
    check('b1: auto-fill without a line = the drawn outline', same(c1, ref), c1.n + ' of ' + ref.n);
    const c2 = sig(ctx, E.concat(pieces), { autoFill: true });
    check('b2: auto-fill + outline in pieces (collinear with the border) = the drawn outline', same(c2, ref), c2.n + ' of ' + ref.n);
    const c3 = sig(ctx, E.concat(sides), { autoFill: true });
    check('b3: auto-fill + outline as sides (collinear with the border) = the drawn outline', same(c3, ref), c3.n + ' of ' + ref.n);
    const c4 = sig(ctx, [[5, 25], [5, 11]], { autoFill: true }), r4 = sig(ctx, [[5, 25], [5, 11]]);
    const areas = x => J(x.sig.map(t => t.split('@')[0]).sort());
    check('b4: the preset lines ([5,25] is a cell edge, a long line on the border): auto-fill = today (same face areas)', c4.n === r4.n && areas(c4) === areas(r4), r4.n + ' today, ' + c4.n + ' auto');
    return { c1: c1.n === ref.n, c2: c2.n === ref.n, c3: c3.n === ref.n };
}

if (ONLY_B) { const r = sectionB(); process.exit(fail ? 1 : 0); }

// ---------------------------------------------------------------------------------------------------------------------------------------------- a
for (const [shape, order, mode] of [['square', 3, 'rotation3'], ['triangle', 3, 'rotation_reflection6'], ['hex', 3, 'rotation_reflection6']]) {
    const ctx = world(shape, order, mode);
    const reps = S.orbitReps(ctx);
    const conns = [reps[Math.min(2, reps.length - 1)], reps[Math.min(5, reps.length - 1)]].filter(Boolean);
    const pieces = outlineOf(ctx, true);
    const ref = sig(ctx, conns.concat(pieces));
    const auto = sig(ctx, conns, { autoFill: true });
    const both = sig(ctx, conns.concat(pieces), { autoFill: true });
    check('a: ' + shape + ': auto-fill without a line = the drawn outline (area, centroid, colour of every face)', same(auto, ref), auto.n + ' of ' + ref.n);
    check('a: ' + shape + ': auto-fill + drawn outline = the drawn outline', same(both, ref), both.n + ' of ' + ref.n);
    const cell = cellArea(ctx);
    check('a: ' + shape + ': the face areas add up to the cell area', Math.abs(auto.area - cell) / cell < 1e-6, auto.area.toFixed(2) + ' of ' + cell.toFixed(2));
    check('a: ' + shape + ': today (no outline, no field) leaves the border region out', sig(ctx, conns).area < cell - 1);
}

// ---------------------------------------------------------------------------------------------------------------------------------------------- b
sectionB();

// ---------------------------------------------------------------------------------------------------------------------------------------------- c
{
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'presets', 'manifest.json'), 'utf8'));
    let allSame = 0; const bad = [];
    for (const p of manifest.presets) {
        const ctx = loadPreset(p.file), conns = ctx.run('JSON.stringify(connections)');
        const today = ctx.run(`(function () { const r = computeCellFaces(connections, nodes, null, null, null); return r.faces.map(f => Math.abs(f.area).toFixed(1)).sort(); })()`);
        const auto = ctx.run(`(function () { const r = computeCellFaces(connections, nodes, null, null, null, { autoFill: true }); return r.faces.map(f => Math.abs(f.area).toFixed(1)).sort(); })()`);
        if (J(today) === J(auto)) allSame++; else bad.push(p.slug + ' ' + today.length + '/' + auto.length);
    }
    check('c: the ten presets with autoFill on by hand: the same face areas as today (they all carry the cell edge [5,25])', allSame === manifest.presets.length && manifest.presets.length === 10, allSame + ' of ' + manifest.presets.length + (bad.length ? ' differ: ' + bad.join(', ') : ''));
}

// ---------------------------------------------------------------------------------------------------------------------------------------------- d
{
    const ctx = loadPreset('quadrat-spiegelung-flaeche.session.json');
    const conns = [[3, 8], [8, 14]];
    const a = sig(ctx, conns), b = sig(ctx, conns, null), c = sig(ctx, conns, { autoFill: false }), d = sig(ctx, conns, {});
    check('d: the field off (no opts, null, autoFill false, {}) = the same faces', same(a, b) && same(a, c) && same(a, d));
    const rep = ctx.run('faceRepairCollinear');
    sig(ctx, conns, { autoFill: true });
    check('d: faceRepairCollinear is put back after an auto-fill call', ctx.run('faceRepairCollinear') === rep && rep === false);
    const r = spawnSync(process.execPath, [path.join(__dirname, 'test-output-pins.js')], { encoding: 'utf8' });
    check('d: the ten output fingerprints (test-output-pins.js, K-1) are unchanged green', r.status === 0, (r.stdout.trim().split('\n').pop() || '').trim());
}

// ---------------------------------------------------------------------------------------------------------------------------------------------- e (session)
{
    const mkWorld = (base, layer) => {
        const c = world('square', 3, 'rotation_reflection6'); S.addLayer(c, { shape: 'square', order: 3, size: 3, offsetX: 100, offsetY: 100, showFaces: true });
        c.run(`baseAutoFill = ${base}; additionalLayers[0].autoFill = ${layer === undefined ? 'undefined' : layer};`);
        return c;
    };
    const on = mkWorld(true, true), snapOn = S.snapOf(on, null);
    check('e: the snapshot carries settings.autoFill and layers[].autoFill when they are on', snapOn.settings.autoFill === true && snapOn.layers[0].autoFill === true);
    const off = mkWorld(false, undefined), snapOff = S.snapOf(off, null);
    check('e: the snapshot has NO autoFill key when it is off (the ten presets stay reproducible)', !('autoFill' in snapOff.settings) && !('autoFill' in snapOff.layers[0]));
    const half = S.snapOf(mkWorld(true, false), null);
    check('e: base on, layer off: only settings.autoFill is written', half.settings.autoFill === true && !('autoFill' in half.layers[0]));
    const target = world('square', 3, 'rotation_reflection6');
    const r = S.applyInto(target, snapOn, S.fakeHooks(target, null, S.uiOf(target, null, null), { skipCheck: true }));
    check('e: apply restores baseAutoFill and layer.autoFill', r && r.ok === true && target.run('baseAutoFill') === true && target.run('additionalLayers[0].autoFill') === true);
    check('e: the round trip is stable (snapshot -> apply -> snapshot)', J(S.snapOf(target, null)) === J(snapOn));
    const t2 = mkWorld(true, true);
    const r2 = S.applyInto(t2, snapOff, S.fakeHooks(t2, null, S.uiOf(t2, null, null), { skipCheck: true }));
    check('e: a snapshot without the field restores OFF over an on state (an old session must not keep the flag of the page)', r2 && r2.ok === true && t2.run('baseAutoFill') === false && t2.run('additionalLayers[0].autoFill') !== true);
    const junk = JSON.parse(J(snapOn)); junk.settings.autoFill = 'yes'; junk.layers[0].autoFill = 1;
    const v = on.sb.validateSession(Object.assign({ savedAt: 1 }, junk));
    check('e: a bad value (not the boolean true) reads as off, never as an error', v.ok === true && !('autoFill' in v.snapshot.settings) && !('autoFill' in v.snapshot.layers[0]));
    const fals = JSON.parse(J(snapOn)); fals.settings.autoFill = false; fals.layers[0].autoFill = false;
    const v2 = on.sb.validateSession(Object.assign({ savedAt: 1 }, fals));
    check('e: autoFill false is dropped by the validator (written only when true)', v2.ok === true && !('autoFill' in v2.snapshot.settings) && !('autoFill' in v2.snapshot.layers[0]));
    // export (core/export.js): additive meta.autoFill / layers[].autoFill, only when on; geometry.faces carries the border faces
    const exOn = S.exportOf(mkWorld(true, true)), exOff = S.exportOf(mkWorld(false, undefined));
    check('e: the export has meta.autoFill and geometry.layers[].autoFill when on, formatVersion stays 2', exOn.meta.autoFill === true && exOn.geometry.layers[0].autoFill === true && exOn.formatVersion === 2);
    check('e: the export has NO autoFill key when off', !('autoFill' in exOff.meta) && !('autoFill' in exOff.geometry.layers[0]));
    const exBase = (() => { const c = mkWorld(true, false); c.run('showFaces = true; connections = ' + J(S.orbitReps(c).slice(0, 2))); return S.exportOf(c); })();
    const exBaseOff = (() => { const c = mkWorld(false, false); c.run('showFaces = true; connections = ' + J(S.orbitReps(c).slice(0, 2))); return S.exportOf(c); })();
    const area = ex => ex.geometry.faces.reduce((a, f) => a + Math.abs(f.area), 0);
    check('e: the exported faces of the base with auto-fill cover more (the border region) than without', exBase.geometry.faces.length > exBaseOff.geometry.faces.length && area(exBase) > area(exBaseOff) + 1, exBaseOff.geometry.faces.length + ' -> ' + exBase.geometry.faces.length + ' faces');
    // the ten presets: loading and saving again writes no autoFill (K-1: the preset files are reproducible)
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'presets', 'manifest.json'), 'utf8'));
    const withKey = manifest.presets.filter(p => { const c = loadPreset(p.file); const sn = S.snapOf(c, null); return 'autoFill' in sn.settings || sn.layers.some(l => 'autoFill' in l); });
    check('e: the ten presets, loaded and saved again, carry no autoFill key', withKey.length === 0, withKey.map(p => p.slug).join(','));
}

// ---------------------------------------------------------------------------------------------------------------------------------------------- f (draw order)
// A base with a background and a layer offset by 100/100 WITHOUT one (the exception): the layer must lie ON the base's background, not be covered by the next base tile.
// Reference C = the base alone, then the layer alone drawn over it (what the picture should be); the real scene must give the same elements in the same order.
const SVG_SIZE = 600;
function scene(over, o) {
    const ctx = F.makeContext({ state: true, export: true, coreOverrides: over });
    const sb = ctx.sb;
    Object.assign(sb, { width: SVG_SIZE, height: SVG_SIZE, document: { body: {} }, getComputedStyle: () => ({ getPropertyValue: () => '#ffffff' }), CLOSE: 'close', floor: Math.floor, ceil: Math.ceil, min: Math.min, max: Math.max });
    ['fill', 'noFill', 'beginShape', 'vertex', 'endShape', 'push', 'pop', 'noStroke', 'stroke', 'ellipse', 'rect', 'line', 'bezier'].forEach(n => { sb[n] = () => { }; });
    S.reset(ctx, 'square', 3, 3, 'rotation_reflection6');
    const reps = S.orbitReps(ctx), conns = [reps[Math.min(2, reps.length - 1)], reps[Math.min(5, reps.length - 1)]];
    ctx.run(`connections = ${J(conns)}; showFaces = ${!!o.baseFaces}; showNodes = false; baseAutoFill = ${!!o.baseOn}; baseFaceAssignments = new Map();`);
    if (o.layer) {
        S.addLayer(ctx, { shape: 'square', order: 3, size: 3, offsetX: 100, offsetY: 100, showFaces: true, connections: conns });
        ctx.run(`additionalLayers[0].autoFill = ${!!o.layerOn}; additionalLayers[0].enabled = ${o.layerEnabled !== false};`);
    }
    return ctx;
}
const elements = svg => svg.split('\n').filter(l => /<(polygon|path)/.test(l));
{
    const base = elements(scene(undefined, { baseFaces: true, baseOn: true }).get('generateSVGString()'));
    const real = elements(scene(undefined, { baseFaces: true, baseOn: true, layer: true, layerOn: false }).get('generateSVGString()'));
    const polys = a => a.filter(l => /<polygon/.test(l));
    const basePolys = polys(base), realPolys = polys(real);
    check('f: base with a background: its polygons come first and complete (the base is drawn as a whole, then the layer)', realPolys.length > basePolys.length && J(realPolys.slice(0, basePolys.length)) === J(basePolys), basePolys.length + ' base polygons, ' + realPolys.length + ' in all');
    // the layer's own polygons follow, none of them before the last base polygon
    const lastBase = real.lastIndexOf(basePolys[basePolys.length - 1]);
    const firstLayerPoly = real.findIndex((l, i) => /<polygon/.test(l) && i > lastBase);
    check('f: the layer (exception: no background) adds faces only after the whole base: no layer element is covered by a base tile', firstLayerPoly > lastBase, 'base ends at ' + lastBase + ', the layer starts at ' + firstLayerPoly);
    // the sabotage of the own pass: with the two guards of core/tiling.js back to the old ones, the layer is drawn tile by tile and the order differs
    const src = fs.readFileSync(path.join(ROOT, 'core', 'tiling.js'), 'utf8');
    const g1 = ' && !_autoFillAny()) return;', g2 = ' || _autoFillAny()) return;';
    check('f: the sabotage targets exist in core/tiling.js (the two guards)', src.includes(g1) && src.includes(g2));
    const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'af-til-')), copy = path.join(dir, 'tiling.js');
    fs.writeFileSync(copy, src.replace(g1, ') return;').replace(g2, ') return;'));
    const old = elements(scene({ 'core/tiling.js': copy }, { baseFaces: true, baseOn: true, layer: true, layerOn: false }).get('generateSVGString()'));
    fs.rmSync(dir, { recursive: true, force: true });
    check('f: sabotage (the old tile-by-tile order): the element order differs from the own pass', J(old) !== J(real) && old.length === real.length, old.length + ' elements each');
    // the field off: no sheet has it -> the order of today (nothing else changes): equal to the scene with the guards off
    const offReal = elements(scene(undefined, { baseFaces: true, baseOn: false, layer: true, layerOn: false }).get('generateSVGString()'));
    const dir2 = fs.mkdtempSync(path.join(require('os').tmpdir(), 'af-til-')), copy2 = path.join(dir2, 'tiling.js');
    fs.writeFileSync(copy2, src.replace(g1, ') return;').replace(g2, ') return;'));
    const offOld = elements(scene({ 'core/tiling.js': copy2 }, { baseFaces: true, baseOn: false, layer: true, layerOn: false }).get('generateSVGString()'));
    fs.rmSync(dir2, { recursive: true, force: true });
    check('f: no sheet has the field: the draw order is the one of today (same elements, same order)', J(offReal) === J(offOld));
}

// ---------------------------------------------------------------------------------------------------------------------------------------------- h (the old pins stay whole)
// tools/dev/before-task184.js lets the old "unchanged" pins ignore the task-184 parts. It must remove EXACTLY them: the result equals the file of the base (generator main 82490024), so the rest of
// every file stays pinned in full.
{
    const B = require('../dev/before-task184.js');
    let base = null; try { execSync('git cat-file -e 82490024', { cwd: ROOT, stdio: 'ignore' }); base = '82490024'; } catch (e) { /* no history here */ }
    if (!base) check('h: base 82490024 is not available here: skipped', true);
    else {
        const files = ['core/faces.js', 'core/facecolor.js', 'core/tiling.js', 'core/state.js', 'core/export.js', 'core/session.js', 'core/session-apply.js'];
        const bad = files.filter(f => B(require('../dev/before-task328.js')(require('../dev/before-truchet.js')(fs.readFileSync(path.join(ROOT, f), 'utf8'), f)), f) !== execSync('git show ' + base + ':' + f, { cwd: ROOT, maxBuffer: 1 << 26 }).toString());
        check('h: before-task184.js turns every task-184 core file back into the file of 82490024, byte for byte', bad.length === 0, bad.join(', ') || files.length + ' files');
    }
}

// ---------------------------------------------------------------------------------------------------------------------------------------------- i (the flag decides when opts is left out; the morph's own border)
{
    const ctx = loadPreset('quadrat-spiegelung-flaeche.session.json');
    const E2 = J([[3, 8], [8, 14]]);
    const run = (flag, optsSrc) => ctx.run(`baseAutoFill = ${flag}; (function () { const r = computeCellFaces(${E2}, nodes, new Map(), null, null${optsSrc}); return r.faces.length + ':' + r.faces.reduce((a, f) => a + Math.abs(f.area), 0).toFixed(3); })()`);
    const off = run(false, ''), onImplicit = run(true, ''), onExplicit = run(false, ', { autoFill: true }'), offExplicitNull = run(true, ', null');
    check('i: opts left out and the base flag off = the faces of today', off === run(false, ', null'));
    check('i: opts left out and the base flag on = auto-fill (the same as the explicit opts)', onImplicit === onExplicit && onImplicit !== off, off + ' -> ' + onImplicit);
    check('i: an explicit null means off even with the flag on', offExplicitNull === off);
    // a layer sheet carries the flag; a layer without it does not
    const w = world('square', 3, 'rotation_reflection6');
    S.addLayer(w, { shape: 'square', order: 3, size: 3, showFaces: true });
    const conns = J(S.orbitReps(w).slice(0, 2));
    const lay = (flag) => w.run(`additionalLayers[0].autoFill = ${flag}; (function () { const r = computeCellFaces(${conns}, additionalLayers[0].nodes, new Map(), null, faceSheetOverrideOfLayer(additionalLayers[0])); return r.faces.length; })()`);
    check('i: a layer\'s sheet override carries its flag: with the flag on the layer\'s faces include the border region', lay(true) > lay(false), lay(false) + ' -> ' + lay(true));
    // the spatial morph builds its OWN border (free nodes -1000001..) and now meets the flag on the sheet: the doubled border must change nothing (deduplicated)
    const ring = ctx.run('JSON.stringify(outerCorners.map((p, k) => ({ id: -1000001 - k, x: p.x, y: p.y, free: true })))');
    const withRing = ctx.run(`baseAutoFill = false; (function () { const ring = ${ring}; const cs = ring.map((n, k) => [n.id, ring[(k + 1) % ring.length].id]); faceRepairCollinear = true;
        try { const a = computeCellFaces(${E2}.concat(cs), nodes.concat(ring), new Map(), null, null, null), b = computeCellFaces(${E2}.concat(cs), nodes.concat(ring), new Map(), null, null, { autoFill: true });
        const sig = r => r.faces.map(f => Math.abs(f.area).toFixed(2)).sort().join(','); return sig(a) === sig(b) && a.faces.length > 0; } finally { faceRepairCollinear = false; } })()`);
    check('i: the morph\'s own border plus auto-fill (a doubled border) gives the faces of the morph\'s border alone', withRing === true);
}

// ---------------------------------------------------------------------------------------------------------------------------------------------- j (the timeline's playback layer)
{
    const mkTl = (a, b) => {
        const c = world('square', 3, 'rotation_reflection6');
        const reps = S.orbitReps(c);
        S.addLayer(c, { shape: 'square', order: 3, size: 3, showFaces: true, connections: [reps[Math.min(2, reps.length - 1)], reps[Math.min(5, reps.length - 1)]] });
        S.addLayer(c, { shape: 'square', order: 3, size: 3, showFaces: true, connections: [reps[Math.min(1, reps.length - 1)], reps[Math.min(4, reps.length - 1)]] });
        S.addLayer(c, { shape: 'square', order: 3, size: 3, showFaces: true, playback: true });
        c.run(`additionalLayers[0].autoFill = ${a}; additionalLayers[1].autoFill = ${b};
            timeline = { keyframeLayerIds: [0, 1], playbackLayerIndex: 2, segmentDurationsMs: [2000], elapsedMs: 0, playing: false, currentFrame: { segmentIndex: 0, localT: 0.5 } };
            [0, 1].forEach(i => { const l = additionalLayers[i]; l._timelineSavedEnabled = true; computeCellFaces(l.connections, l.nodes, faceAssignmentsFor(i), null, faceSheetOverrideOfLayer(l)); });
            const pb = additionalLayers[2]; pb._morphNodes = additionalLayers[0].nodes; pb._morphConnections = additionalLayers[0].connections;
            if (playbackAutoFillFlag(timeline, additionalLayers)) pb.autoFill = true; else delete pb.autoFill;`);
        return c;
    };
    const probe = c => c.run(`(function () { const pb = additionalLayers[2]; const res = computeCellFaces(pb._morphConnections, pb._morphNodes, null, null, faceSheetOverrideOfLayer(pb));
        const fade = playbackCrossfadeColors(res); const cell = (() => { let a = 0; const p = pb.outerCorners; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i].x * q.y - q.x * p[i].y; } return Math.abs(a) / 2; })();
        return { flag: pb.autoFill === true, n: res.faces.length, area: res.faces.reduce((s, f) => s + Math.abs(f.area), 0), cell, fadeNull: fade === null, fadeDefined: fade ? fade.filter(x => typeof x === 'string').length : 0, fadeOk: fade === null || (fade.length === res.faces.length && fade.every(x => x === undefined || x === null || typeof x === 'string')), colours: res.faces.every(f => typeof f.color === 'string' || f.color === undefined || f.color === null || typeof f.color === 'object') }; })()`);
    const same = probe(mkTl(true, true)), mixed = probe(mkTl(true, false)), mixed2 = probe(mkTl(false, true)), none = probe(mkTl(false, false));
    check('j: both keyframe layers with the field: the playback layer has it (flag on) and its faces fill the whole cell', same.flag && Math.abs(same.area - same.cell) / same.cell < 1e-6 && same.fadeOk && same.fadeDefined === same.n, J(same));
    check('j: mixed (first on, second off): the playback layer has none; the cross-fade still answers for every face', !mixed.flag && mixed.area < mixed.cell - 1 && mixed.fadeOk && mixed.fadeDefined === mixed.n, J(mixed));
    check('j: mixed the other way (only the SECOND keyframe layer has the field): none as well', !mixed2.flag && mixed2.area < mixed2.cell - 1 && mixed2.fadeOk && mixed2.fadeDefined === mixed2.n, J(mixed2));
    check('j: no keyframe layer with the field: the playback layer is as today (no flag, same faces as mixed)', !none.flag && none.n === mixed.n && Math.abs(none.area - mixed.area) < 1e-6, J(none));
    check('j: the flag is false without a timeline or without keyframes', mkTl(false, false).run('playbackAutoFillFlag(null, additionalLayers) === false && playbackAutoFillFlag({ keyframeLayerIds: [] }, additionalLayers) === false'));
}

// ---------------------------------------------------------------------------------------------------------------------------------------------- g
{
    const src = fs.readFileSync(path.join(ROOT, 'core', 'faces.js'), 'utf8');
    const needle = 'if (useRepair184) faceRepairCollinear = true;';
    check('g: the sabotage target exists in core/faces.js', src.includes(needle));
    const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'af-sab-'));
    const copy = path.join(dir, 'faces.js');
    fs.writeFileSync(copy, src.replace(needle, '/* sabotage: no repair */'));
    const r = spawnSync(process.execPath, [__filename, '--only-b'], { encoding: 'utf8', env: Object.assign({}, process.env, { AUTOFILL_OVERRIDES: J({ 'core/faces.js': copy }) }) });
    const failed = (r.stdout.match(/^FAIL /gm) || []).length;
    check('g: sabotage (border without the collinear repair): section b fails', r.status !== 0 && failed >= 1, failed + ' checks fail');
    fs.rmSync(dir, { recursive: true, force: true });
}

console.log('\n' + pass + '/' + (pass + fail) + ' checks passed');
process.exit(fail ? 1 : 0);
