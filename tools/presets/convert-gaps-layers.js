/**
 * tools/presets/convert-gaps-layers.js - task 188, gap list point 4: exports WITH LAYERS through tools/presets/convert.js (unchanged).
 *   node tools/presets/convert-gaps-layers.js        (deliberately not named test-<x>.js: tools/proof.sh collects such files by name into L2/L3, so this file is not part of them; run by hand)
 * Result at main b1afd3c3:
 *   (a) convert.js refuses an export with layers: tools/presets/convert.js line 71, Error "exports with layers are not converted (a preset is one sheet)", thrown before any work.
 *   (b) It is NOT only a guard: with the guard removed (a copy made at run time in the OS temp folder, never in the repo) the conversion succeeds and SILENTLY drops every layer and the layer colours:
 *       the session has layers [], the loaded picture differs (SVG hash), meta.faceColoring.layers is read nowhere.
 *   (c) The SESSION format and the core loader support layers fully (shape, grid, size, offset, rotation, autoFill, colours): the Studio's own writer round-trips all five configurations.
 *       So what is missing is only the export -> state translation inside convert.js (table "session field <- export source").
 *   (d) SILENT loss at the export itself: a DISABLED layer is not exported at all (buildExportData lists only enabled layers), so convert.js converts such an export without a word.
 * This test pins the current behaviour and stays green. If it fails, the gap was closed or the core changed (for example after the Truchet merge).
 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const L = require('./convert-gaps-lib.js');
const ROOT = path.join(__dirname, '..', '..');
const BASE = { shape: 'square', ordnung: 3, f: 3, mode: 'rotation3', reps: [2, 5] };
const CFG = {
    'same size, same shape': { ...BASE, layers: [{ shape: 'square', f: 3, legacyOrder: 4, reps: [1, 3], mode: 'rotation3' }] },
    'other size + offset': { ...BASE, layers: [{ shape: 'square', f: 6, legacyOrder: 3, offsetX: 40, offsetY: 25, reps: [1, 3], mode: 'rotation3' }] },
    'other shape (hex on square)': { ...BASE, layers: [{ shape: 'hex', f: 4, legacyOrder: 2, reps: [1, 2], mode: 'rotation_reflection6' }] },
    'rotation 30': { ...BASE, layers: [{ shape: 'square', f: 3, legacyOrder: 3, rotation: 30, reps: [1, 3], mode: 'rotation3' }] },
    'autoFill on base and layer': { ...BASE, autoFill: true, layers: [{ shape: 'square', f: 3, legacyOrder: 3, autoFill: true, offsetX: 30, reps: [1, 3], mode: 'rotation3' }] },
};
// the copy without the guard, made at run time in the OS temp folder (never in the repo), removed at the end
const src = fs.readFileSync(path.join(__dirname, 'convert.js'), 'utf8').split('\n');
const guardIdx = src.findIndex(l => /exp\.geometry\.layers && exp\.geometry\.layers\.length/.test(l));
L.check('the guard is convert.js line 71 and throws "exports with layers are not converted (a preset is one sheet)"', guardIdx === 70 && /exports with layers are not converted \(a preset is one sheet\)/.test(src[guardIdx]), 'line ' + (guardIdx + 1));
const tmp = path.join(os.tmpdir(), 'convert-noguard-188-' + process.pid + '.js');
const copy = src.filter((l, i) => i !== guardIdx).join('\n').split("require('../session/").join("require('" + ROOT + "/tools/session/");
fs.writeFileSync(tmp, copy);
let NG;
try { NG = require(tmp); } finally { fs.unlinkSync(tmp); }
const rowsA = [], rowsB = [], rowsC = [];
for (const [name, cfg] of Object.entries(CFG)) {
    const r = L.roundtrip(cfg, { grau: 'alt' });
    const lay = r.exp.geometry.layers;
    L.check(name + ': the export lists the layer (geometry.layers) with its own grid fields', lay && lay.length === 1 && ['nodes', 'outerCorners', 'centroid', 'shape', 'symmetryMode', 'shapeSizeFactor', 'grid', 'offsetX', 'offsetY', 'rotation', 'edges'].every(k => k in lay[0]));
    L.check(name + ': convert.js refuses with the guard message, no session is written', !r.converted && r.error === 'exports with layers are not converted (a preset is one sheet)', r.error);
    // (b) without the guard
    const g = L.roundtrip(cfg, { grau: 'alt', convert: NG.convertExport });
    const ok = g.converted && !g.loadError;
    L.check(name + ': WITHOUT the guard it converts and SILENTLY drops the layers (session layers [], loaded export has none, picture differs)', ok && g.session.layers.length === 0 && !(g.back.geometry.layers && g.back.geometry.layers.length) && g.svgEqual === false, ok ? 'layers in session: ' + g.session.layers.length : (g.error || g.loadError));
    L.check(name + ': without the guard the report says nothing about layers or layer colours', ok && !/layer/i.test(JSON.stringify(g.report)));
    // (c) the session format supports the world as it is (the Studio's writer, no convert.js)
    const w = L.buildWorld(cfg), text = L.directSession(w), ld = L.loadSession(text);
    const sOk = !ld.error, hw = L.hashes(w), hl = sOk ? L.hashes(ld.ctx) : {};
    L.check(name + ': the Studio session writer round-trips the layered world (SVG hash and export hash equal)', sOk && hw.svg === hl.svg && hw.export === hl.export, ld.error || '');
    const lk = JSON.parse(text).layers[0];
    L.check(name + ': the session layer carries shape, grid, size, offset, rotation, enabled, showFaces' + (cfg.layers[0].autoFill ? ', autoFill' : ''), ['shape', 'grid', 'shapeSizeFactor', 'offsetX', 'offsetY', 'rotation', 'enabled', 'showFaces'].every(k => k in lk) && (!cfg.layers[0].autoFill || lk.autoFill === true));
    rowsA.push([name, r.error === 'exports with layers are not converted (a preset is one sheet)' ? 'refused (line 71)' : 'other', lay.length, Object.keys(lay[0]).length]);
    rowsB.push([name, ok ? 'converted' : 'failed', ok ? g.session.layers.length : '-', ok ? g.svgEqual : '-', ok ? (g.back.geometry.layers || []).length : '-']);
    rowsC.push([name, sOk ? 'loaded' : ld.error, sOk ? hw.svg === hl.svg : '-', sOk ? hw.export === hl.export : '-']);
}
L.table('Point 4a: convert.js with the guard', ['configuration', 'result', 'layers in export', 'layer keys in export'], rowsA);
L.table('Point 4b: the same exports through a copy WITHOUT the guard (temp folder, not in the repo)', ['configuration', 'result', 'layers in session', 'picture (SVG hash) equal', 'layers after load'], rowsB);
L.table('Point 4c: the session writer of the Studio, no convert.js (does the FORMAT carry layers?)', ['configuration', 'result', 'SVG hash equal', 'export hash equal'], rowsC);

// the session fields of a layer and where convert.js could take them from (the export): a measured table
{
    const cfg = CFG['other size + offset'];
    const exp = L.exportOf(L.buildWorld(cfg)), lay = exp.geometry.layers[0], fc = exp.meta.faceColoring;
    const sessionKeys = Object.keys(JSON.parse(L.directSession(L.buildWorld(cfg))).layers[0]);
    const map = {   // session layer field -> [where the export has it (checked below), note]
        connections: ['geometry.layers[].edges', () => Array.isArray(lay.edges)],
        redoStack: ['not exported', () => !('redoStack' in lay)],
        freeNodes: ['geometry.layers[].nodes (free ones above the grid count)', () => Array.isArray(lay.nodes)],
        nodeCheck: ['computed by the writer from the rebuilt grid', () => true],
        faceAssignments: ['meta.faceColoring.layers[layerIndex].assignments', () => !!(fc && fc.layers && fc.layers[0] && Array.isArray(fc.layers[0].assignments))],
        facePalette: ['not exported (default null)', () => !('facePalette' in lay)],
        faceAnchor: ['not exported (default null / neutral for the gray modes)', () => !('faceAnchor' in lay)],
        lastHarmonyType: ['not exported (default null)', () => !('lastHarmonyType' in lay)],
        lastSelection: ['not exported (default null)', () => !('lastSelection' in lay)],
        distributionStrategy: ['not exported (default null)', () => !('distributionStrategy' in lay)],
        shape: ['geometry.layers[].shape', () => 'shape' in lay], symmetryMode: ['geometry.layers[].symmetryMode', () => 'symmetryMode' in lay],
        grid: ['geometry.layers[].grid', () => 'grid' in lay], shapeSizeFactor: ['geometry.layers[].shapeSizeFactor', () => 'shapeSizeFactor' in lay],
        offsetX: ['geometry.layers[].offsetX', () => 'offsetX' in lay], offsetY: ['geometry.layers[].offsetY', () => 'offsetY' in lay], rotation: ['geometry.layers[].rotation', () => 'rotation' in lay],
        enabled: ['always true: only ENABLED layers are exported (a disabled layer is lost)', () => true],
        showFaces: ['not exported (faces are exported either way): a policy is needed, like opts.showFaces for the base', () => !('showFaces' in lay)],
        isTimelinePlayback: ['not exported (the timeline is not part of the export)', () => !('isTimelinePlayback' in lay) && !('timeline' in exp)],
        timelineSavedEnabled: ['not exported', () => !('timelineSavedEnabled' in lay)],
    };
    const rows = sessionKeys.map(k => [k, map[k] ? map[k][0] : 'UNKNOWN', map[k] ? map[k][1]() : false]);
    L.table('Point 4d: session layer field <- source in the export (the second column is what a conversion would have to read or default)', ['session layer field', 'source / default', 'as stated (checked)'], rows);
    L.check('every field of a session layer is accounted for in the table (none unknown) and each statement about the export holds', rows.every(r => r[2] === true), rows.filter(r => r[2] !== true).map(r => r[0]).join(','));
    L.check('layer colours are exported under meta.faceColoring.layers (layerIndex, assignments) and read by convert.js nowhere (the copy without the guard reports no layer entries)', !!(fc.layers && fc.layers.length === 1));
}
// the helpers the core already has for building a layer from data (what a conversion could reuse)
{
    const ctx = L.mkCtx(), names = ['layerGridForSpec', 'layerGrid', 'projectLayerGridSpec', 'layerGridSpecOf', 'buildSessionSnapshot', 'serializeSession', 'planSessionRestore', 'applySessionSnapshot', 'setFaceAssignment', 'computeFaceTrails', 'sheetGroupElements', 'faceSheetOverrideOfLayer', 'sessionLayerBuildSize', 'alignLayerToBase'];
    const rows = names.map(n => [n, ctx.run(`typeof ${n}`) === 'function' ? 'present' : 'absent']);
    L.table('Point 4e: core helpers a layer conversion could reuse', ['function', 'state'], rows);
    L.check('the helpers for a layer (grid for a spec, spec projection, sheet group elements, layer face sheet override, session writer and loader) exist in the core', ['layerGridForSpec', 'projectLayerGridSpec', 'sheetGroupElements', 'faceSheetOverrideOfLayer', 'buildSessionSnapshot', 'planSessionRestore', 'applySessionSnapshot'].every(n => ctx.run(`typeof ${n}`) === 'function'));
}
// (d) a DISABLED layer is not exported: silent loss, no guard involved
{
    const r = L.roundtrip({ ...BASE, layers: [{ shape: 'square', f: 3, legacyOrder: 4, reps: [1, 3], mode: 'rotation3', enabled: false }] }, { grau: 'alt' });
    L.check('SILENT: a DISABLED layer is not in the export (no geometry.layers), so the export converts without a word and the layer is gone', r.converted && !r.exp.geometry.layers && r.session.layers.length === 0 && r.svgEqual === true);
}
L.finish();
