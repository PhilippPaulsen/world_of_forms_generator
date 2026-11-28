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
const { spawnSync } = require('child_process');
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
    // the ten presets: loading and saving again writes no autoFill (K-1: the preset files are reproducible)
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'presets', 'manifest.json'), 'utf8'));
    const withKey = manifest.presets.filter(p => { const c = loadPreset(p.file); const sn = S.snapOf(c, null); return 'autoFill' in sn.settings || sn.layers.some(l => 'autoFill' in l); });
    check('e: the ten presets, loaded and saved again, carry no autoFill key', withKey.length === 0, withKey.map(p => p.slug).join(','));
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
