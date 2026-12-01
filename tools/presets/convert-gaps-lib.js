/**
 * tools/presets/convert-gaps-lib.js - task 188. Helpers of the gap tests tools/presets/convert-gaps-*.js (NOT a test: no test- name, nothing runs when it is required).
 * Builds worlds with the real core in a vm (tools/session/fixtures.js), writes the export the Studio would write (buildExportData), sends it through convert.js
 * (unchanged), loads the session back with the real loader and compares picture and data. Reads core/, writes nothing.
 *
 * NOT IN L2 / L3, ON PURPOSE: tools/proof.sh collects every tools/<dir>/test-<x>.js by name (glob in SUITES). The gap tests tools/presets/convert-gaps-<x>.js are deliberately NOT named
 * test-<x>.js, so they do not run in L2 / L3. This is a decision (task 188, approved), not an oversight. They pin the CURRENT behaviour of convert.js; run them by hand with node.
 */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const F = require('../session/fixtures.js'), S = require('../session/scenarios.js'), C = require('./convert.js');
const J = JSON.stringify, sha = t => crypto.createHash('sha256').update(t).digest('hex');
const STUBS = ['fill', 'noFill', 'beginShape', 'vertex', 'endShape', 'push', 'pop', 'noStroke', 'stroke', 'ellipse', 'rect', 'line', 'bezier'];

function mkCtx() {
    const ctx = F.makeContext({ state: true, export: true }), sb = ctx.sb;
    Object.assign(sb, { width: 600, height: 600, document: { body: {} }, getComputedStyle: () => ({ getPropertyValue: () => '#ffffff' }), CLOSE: 'close', floor: Math.floor, ceil: Math.ceil, min: Math.min, max: Math.max });
    STUBS.forEach(n => { sb[n] = () => { }; });
    return ctx;
}
function normalize(v) {   // numbers to 1e-6, -0 = 0 (as tools/presets/test-output-pins.js)
    if (typeof v === 'number') { const r = Math.round(v * 1e6) / 1e6; return r === 0 ? 0 : r; }
    if (Array.isArray(v)) return v.map(normalize);
    if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) o[k] = normalize(v[k]); return o; }
    return v;
}
/**
 * cfg = { shape, ordnung, f, mode, conns | reps: [i, j, ...] (indices of the orbit representatives), size: [X, Y], altNet: {p:{x,y}, q:{x,y}, n, side},
 *         autoFill: true, layers: [{ shape, ordnung, f, offsetX, offsetY, rotation, mode, reps | conns, autoFill }] }
 * The base is coloured with the legacy gray fill (grayTones 0) for every current trail, like the Studio does and like test-convert.js.
 */
function buildWorld(cfg) {
    const ctx = mkCtx(), sb = ctx.sb;
    ctx.run(`currentShape = ${J(cfg.shape)}; projectGridSpec({ shape: ${J(cfg.shape)}, ordnung: ${cfg.ordnung}, lage: 1 }); shapeSizeFactor = ${cfg.f || 3}; canvasW = 600; canvasH = 600; symmetryMode = ${J(cfg.mode)};
        curveType = { kind: 'straight' }; showNodes = false; freeEndpointsEnabled = false; lineColor = '#000000'; baseNetTransform = null; redoStack = []; grayTones = 0;`);
    if (cfg.size) ctx.run(`setGridSize(${cfg.size[0]}, ${cfg.size[1]});`);
    else if (cfg.altNet) ctx.run(`rebuildGridFromConstruction(${J(cfg.altNet.p)}, ${J(cfg.altNet.q)}, ${cfg.altNet.n}, ${cfg.altNet.side});`);
    else ctx.run('rebuildGrid(currentShape);');
    if (cfg.autoFill) ctx.run('baseAutoFill = true;');
    const reps = ctx.run('computeThemeLineOrbits(nodes, centroid, currentShape, symmetryMode, outerCorners).orbits.map(o => o.pairs[0].slice())');
    const conns = cfg.conns || cfg.reps.map(i => reps[Math.min(i, reps.length - 1)]);
    ctx.run(`showFaces = true; connections = ${J(conns)};
        (function () { const g = sheetGroupElements(nodes, null); const fr = computeCellFaces(connections, nodes, null, null, null); ensureDefaultGrayFill(baseFaceAssignments, computeFaceTrails(fr, g)); })();`);
    for (const L of cfg.layers || []) {
        S.addLayer(ctx, { connections: L.conns || [], offsetX: L.offsetX || 0, offsetY: L.offsetY || 0, rotation: L.rotation || 0, shape: L.shape, mode: L.mode || 'rotation_reflection6', size: L.f, order: L.legacyOrder, showFaces: true, enabled: L.enabled });
        if (L.reps) {
            const lr = ctx.run(`(function () { const l = additionalLayers[additionalLayers.length - 1]; return computeThemeLineOrbits(l.nodes, l.centroid, l.shape, l.symmetryMode, l.outerCorners).orbits.map(o => o.pairs[0].slice()); })()`);
            ctx.run(`additionalLayers[additionalLayers.length - 1].connections = ${J(L.reps.map(i => lr[Math.min(i, lr.length - 1)]))};`);
        }
        if (L.autoFill) ctx.run('additionalLayers[additionalLayers.length - 1].autoFill = true;');
        if (L.gray !== false) ctx.run(`(function () { const l = additionalLayers[additionalLayers.length - 1]; const sh = faceSheetOverrideOfLayer(l); l.faceAssignments = new Map();
            const g = sheetGroupElements(l.nodes, sh); const fr = computeCellFaces(l.connections, l.nodes, null, null, sh); ensureDefaultGrayFill(l.faceAssignments, computeFaceTrails(fr, g)); })();`);
    }
    return ctx;
}
const exportOf = ctx => { const d = JSON.parse(J(ctx.sb.buildExportData(null))); delete d.exportedAt; return d; };
function hashes(ctx) {
    const svg = ctx.get('generateSVGString()'), ex = ctx.sb.buildExportData(null); delete ex.exportedAt;
    return { svg: sha(svg), export: sha(J(normalize(JSON.parse(J(ex))))), polygons: (svg.match(/<polygon /g) || []).length, paths: (svg.match(/<path /g) || []).length };
}
// session text -> { ctx } loaded with the real loader and headless hooks, or { error }
function loadSession(text) {
    try {
        const ctx = mkCtx(), sb = ctx.sb, ui = S.uiOf(ctx, null, null);
        const parsed = sb.parseSession(text); if (!parsed.ok) return { error: 'parse: ' + parsed.code + ' ' + parsed.detail };
        const plan = sb.planSessionRestore(parsed.snapshot, { canvasW: 600, canvasH: 600 }); if (!plan.ok) return { error: 'plan: ' + plan.code + ' ' + String(plan.detail).slice(0, 140) };
        const r = sb.applySessionSnapshot(parsed.snapshot, plan.plan, S.fakeHooks(ctx, null, ui, { skipCheck: true })); if (!r.ok) return { error: 'apply failed' };
        return { ctx };
    } catch (e) { return { error: String(e && e.message || e).split('\n')[0] }; }
}
const faceSig = e => J(((e.geometry || {}).faces || []).map(f => f.nodeIds.join(',') + ':' + f.color));
const faceNodes = e => J(((e.geometry || {}).faces || []).map(f => f.nodeIds.join(',')));
// the session the Studio would write from a loaded world (load -> save), the symmetry UI fields (set by the headless hooks) left out
function resave(ctx) {
    const r = ctx.run(`(function () { const r = serializeSession(buildSessionSnapshot(collectSessionState(undefined), 0)); return r.ok ? r.text : 'ERR ' + r.code; })()`);
    if (/^ERR /.test(r)) return { error: r };
    const o = JSON.parse(r); delete o.settings.symmetryCategory; delete o.settings.symmetryFold; return { obj: o };
}
const withoutSym = text => { const o = JSON.parse(text); delete o.settings.symmetryCategory; delete o.settings.symmetryFold; return o; };
// the full comparison of one configuration: source world -> export -> convert -> load -> export again
function roundtrip(cfg, opts) {
    opts = opts || {};
    const src = buildWorld(cfg), exp = exportOf(src), hs = hashes(src), row = { exp, hSrc: hs, converted: false };
    let r;
    try { r = (opts.convert || C.convertExport)(exp, { grau: opts.grau || 'alt', showFaces: true }); row.converted = true; row.report = r.report; row.text = r.text; }
    catch (e) { row.error = String(e && e.message || e); return row; }
    const ld = loadSession(r.text);
    if (ld.error) { row.loadError = ld.error; return row; }
    const back = exportOf(ld.ctx); row.back = back; row.hBack = hashes(ld.ctx); row.session = JSON.parse(r.text);
    row.nodesSrc = exp.geometry.nodes.length; row.nodesBack = back.geometry.nodes.length;
    row.cornersEqual = J(normalize(exp.geometry.outerCorners)) === J(normalize(back.geometry.outerCorners));
    row.edgesEqual = J(exp.geometry.edges) === J(back.geometry.edges);
    row.facesNodesEqual = faceNodes(exp) === faceNodes(back); row.facesEqual = faceSig(exp) === faceSig(back);
    row.svgEqual = row.hSrc.svg === row.hBack.svg; row.exportEqual = row.hSrc.export === row.hBack.export;
    { const rs = resave(ld.ctx); row.resaveEqual = rs.obj ? J(rs.obj) === J(withoutSym(r.text)) : 'error ' + rs.error; }
    row.shapeEqual = exp.meta.shapeType === back.meta.shapeType && J(exp.meta.grid) === J(back.meta.grid) && exp.meta.symmetryMode === back.meta.symmetryMode;
    return row;
}
// the session the Studio writes for a world directly (no export, no convert.js): the same writer convert.js ends with
function directSession(ctx) { return ctx.run(`(function () { const r = serializeSession(buildSessionSnapshot(collectSessionState(undefined), 0)); if (!r.ok) throw new Error('serialize: ' + r.code); return r.text; })()`); }
// What convert.js builds from an export before it looks at the faces (the same statements as convert.js lines 74-77, repeated here to MEASURE them; convert.js itself is not changed):
// currentShape, grid spec, shapeSizeFactor, a 600 x 600 canvas, symmetry mode, rebuildGrid(). Used to show what a size / alt-net export would become.
function converterGrid(exp) {
    const ctx = mkCtx(), m = exp.meta;
    ctx.run(`currentShape = ${J(m.shapeType)}; projectGridSpec(${J(m.grid)}); shapeSizeFactor = ${m.shapeSizeFactor}; canvasW = 600; canvasH = 600; symmetryMode = ${J(m.symmetryMode)}; rebuildGrid(currentShape);`);
    return JSON.parse(ctx.run('JSON.stringify({ outerCorners, centroid, nodes: nodes.length, canvas: [canvasW, canvasH], sizeXY: [shapeSizeFactorX, shapeSizeFactorY] })'));
}
// A COPY of convert.js with one replacement, made at run time in the OS temp folder (never in the repo, removed at once): a thought experiment that measures what a small change would close.
// The replacement must hit exactly once, else the test says so (convert.js changed: the gap may be closed or moved). Returns the copy's convertExport.
function tempConvert(from, to) {
    const os = require('os');
    let src = fs.readFileSync(path.join(__dirname, 'convert.js'), 'utf8');
    if (src.split(from).length !== 2) throw new Error('tempConvert: the anchor is not found exactly once in convert.js (changed?): ' + from.slice(0, 60));
    src = src.replace(from, () => to).split("require('../session/").join("require('" + path.join(__dirname, '..', 'session') + "/");
    const tmp = path.join(os.tmpdir(), 'convert-thought-188-' + process.pid + '-' + Math.random().toString(36).slice(2) + '.js');
    fs.writeFileSync(tmp, src);
    try { return require(tmp).convertExport; } finally { fs.unlinkSync(tmp); }
}
const GRID_ANCHOR = 'rebuildGrid(currentShape);`);';
// ---- tiny test harness
let checks = 0, failures = 0;
function check(name, ok, detail) { checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); }
function table(title, head, rows) {
    console.log('\n' + title);
    const w = head.map((h, i) => Math.max(String(h).length, ...rows.map(r => String(r[i]).length)));
    const line = r => '| ' + r.map((c, i) => String(c).padEnd(w[i])).join(' | ') + ' |';
    console.log(line(head)); console.log('|' + w.map(n => '-'.repeat(n + 2)).join('|') + '|'); rows.forEach(r => console.log(line(r))); console.log('');
}
function finish() { console.log(`\n${checks - failures}/${checks} checks passed`); process.exit(failures ? 1 : 0); }
module.exports = { tempConvert, GRID_ANCHOR, directSession, converterGrid, F, S, C, J, sha, mkCtx, normalize, buildWorld, exportOf, hashes, loadSession, faceSig, faceNodes, roundtrip, check, table, finish };
