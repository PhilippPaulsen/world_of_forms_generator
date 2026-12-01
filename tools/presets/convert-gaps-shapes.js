/**
 * tools/presets/convert-gaps-shapes.js - task 188, gap list point 1: TRIANGLE and HEXAGON through tools/presets/convert.js (unchanged), with the square as the control.
 *   node tools/presets/convert-gaps-shapes.js        (deliberately not named test-<x>.js: tools/proof.sh collects such files by name into L2/L3, so this file is not part of them; run by hand)
 * Result at main b1afd3c3: triangle and hexagon convert like the square. For --grau alt the session is valid, the picture (SVG hash) and the export hash of the loaded session equal
 * those of the source world, and load -> save gives the same session text. For --grau abbild the geometry is equal and only the grays are remapped (by design).
 * One real limit: an export WITHOUT any face (lines that enclose nothing) has no meta.faceColoring.base and is refused (the triangle with rotation3 and two orbit lines).
 * This test pins the CURRENT behaviour and stays green. If it fails, the gap was closed or the core changed (for example after the Truchet merge): read the table before changing the test.
 */
'use strict';
const L = require('./convert-gaps-lib.js');
const CFG = [
    ['square o3 rotation3 (control)', { shape: 'square', ordnung: 3, mode: 'rotation3', reps: [2, 5] }],
    ['square o3 rotation_reflection6 (control)', { shape: 'square', ordnung: 3, mode: 'rotation_reflection6', reps: [2, 5] }],
    ['triangle o3 rotation_reflection6', { shape: 'triangle', ordnung: 3, mode: 'rotation_reflection6', reps: [2, 5] }],
    ['triangle o4 rotation3', { shape: 'triangle', ordnung: 4, mode: 'rotation3', reps: [2, 5] }],
    ['triangle o4 rotation_reflection6', { shape: 'triangle', ordnung: 4, mode: 'rotation_reflection6', reps: [3, 7] }],
    ['hex o3 rotation3', { shape: 'hex', ordnung: 3, mode: 'rotation3', reps: [2, 5] }],
    ['hex o3 rotation_reflection6', { shape: 'hex', ordnung: 3, mode: 'rotation_reflection6', reps: [2, 5] }],
    ['hex o4 rotation_reflection6', { shape: 'hex', ordnung: 4, mode: 'rotation_reflection6', reps: [4, 9] }],
];
const rows = [];
for (const [name, cfg] of CFG) for (const grau of ['alt', 'abbild']) {
    const r = L.roundtrip(cfg, { grau });
    const ok = r.converted && !r.loadError;
    rows.push([name, grau, ok ? 'ok' : (r.error || r.loadError), ok ? r.nodesSrc + '/' + r.nodesBack : '-', ok ? r.exp.geometry.faces.length : '-', ok ? r.cornersEqual && r.edgesEqual && r.shapeEqual : '-', ok ? r.facesNodesEqual : '-', ok ? r.svgEqual : '-', ok ? r.exportEqual : '-', ok ? r.resaveEqual : '-']);
    const label = `${name} / ${grau}`;
    L.check(label + ': converts, session parses, restore plan ok, loads', ok, ok ? '' : (r.error || r.loadError));
    if (!ok) continue;
    L.check(label + ': grid, corners, edges, symmetry mode equal after load', r.cornersEqual && r.edgesEqual && r.shapeEqual && r.nodesSrc === r.nodesBack);
    L.check(label + ': the faces (node lists) equal the exported faces', r.facesNodesEqual);
    L.check(label + ': load -> save gives the same session text', r.resaveEqual === true, String(r.resaveEqual));
    if (grau === 'alt') L.check(label + ': SVG hash and export hash of the loaded session equal the source world', r.svgEqual && r.exportEqual);
    else L.check(label + ': the grays are remapped by design: geometry equal, picture (SVG hash) differs', r.facesNodesEqual && !r.svgEqual);
    L.check(label + ': session settings: shape, grid, grayTones, uiMode simple', r.session.settings.shape === cfg.shape && r.session.settings.grid.ordnung === cfg.ordnung && r.session.settings.uiMode === 'simple' && r.session.settings.grayTones === (grau === 'alt' ? 0 : 8));
}
L.table('Point 1: shapes through convert.js (nodes src/back, faces, geometry equal, face nodes equal, SVG hash equal, export hash equal, resave equal)',
    ['configuration', 'grau', 'result', 'nodes', 'faces', 'geometry', 'face nodes', 'svg', 'export', 'resave'], rows);
// the limit: no face at all
{
    const r = L.roundtrip({ shape: 'triangle', ordnung: 3, mode: 'rotation3', reps: [1, 3] }, { grau: 'alt' });
    L.check('limit: an export without any face is refused with "export has no meta.faceColoring.base" (triangle o3 rotation3, no enclosed face)', !r.converted && /no meta\.faceColoring\.base/.test(r.error || ''), r.error || 'converted');
}
L.finish();
