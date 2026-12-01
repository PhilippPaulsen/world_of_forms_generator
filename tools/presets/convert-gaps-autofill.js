/**
 * tools/presets/convert-gaps-autofill.js - task 188, gap list points 5 and 6: AUTO-FILL fields ("Hintergrund als Fläche", task 184) and the cleaning rules through tools/presets/convert.js.
 *   node tools/presets/convert-gaps-autofill.js        (deliberately not named test-<x>.js: tools/proof.sh collects such files by name into L2/L3, so this file is not part of them; run by hand)
 * Result at main b1afd3c3:
 *   (5) convert.js does NOT read meta.autoFill: baseAutoFill stays false, the session has no settings.autoFill, the picture loses the background faces. The layer field geometry.layers[].autoFill
 *       is never reached (exports with layers are refused, see convert-gaps-layers.js).
 *   (6) The face trails are computed WITHOUT auto-fill, so the colour entries of the faces that exist only with the field are dropped as "orphans" SILENTLY (report.orphanColors > 0) when the
 *       converter's trails are a subset of the export's (square, hexagon). When a border cut changes a trail key that also exists without the field (triangle here) the conversion is refused
 *       ("current trail(s) without a colour entry"). Null edges and duplicates are removed as before (also with the field on).
 *   Thought experiment (a COPY of convert.js in the temp folder; convert.js unchanged): ONE statement, baseAutoFill = (meta.autoFill === true) after rebuildGrid(), closes both for the single sheet:
 *       session settings.autoFill true, no orphans, SVG hash and export hash of the loaded session equal the source.
 * This test pins the current behaviour and stays green. If it fails, the gap was closed or the core changed (for example after the Truchet merge).
 */
'use strict';
const L = require('./convert-gaps-lib.js');
const SHAPES = [['square', 3, 'rotation3'], ['triangle', 4, 'rotation_reflection6'], ['hex', 3, 'rotation_reflection6']];
const rows = [];
for (const [shape, ordnung, mode] of SHAPES) {
    const cfg = { shape, ordnung, f: 3, mode, reps: [2, 5] }, label = shape + ' o' + ordnung;
    const off = L.roundtrip(cfg), on = L.roundtrip({ ...cfg, autoFill: true });
    L.check(label + ': the export carries meta.autoFill = true only when the field is on', on.exp.meta.autoFill === true && !('autoFill' in off.exp.meta));
    if (shape === 'triangle') L.check(label + ': (this configuration: the lines already reach the border, the field adds no face and no entry, but the trail keys of the border faces still change)', on.exp.geometry.faces.length === off.exp.geometry.faces.length && on.exp.meta.faceColoring.base.length === off.exp.meta.faceColoring.base.length, `${off.exp.geometry.faces.length} -> ${on.exp.geometry.faces.length} faces`);
    else L.check(label + ': with the field on the export has more faces and more colour entries than without (the border region)', on.exp.geometry.faces.length > off.exp.geometry.faces.length && on.exp.meta.faceColoring.base.length > off.exp.meta.faceColoring.base.length, `${off.exp.geometry.faces.length} -> ${on.exp.geometry.faces.length} faces, ${off.exp.meta.faceColoring.base.length} -> ${on.exp.meta.faceColoring.base.length} entries`);
    if (on.converted) {
        L.check(label + ': SILENT: convert.js converts, drops the field (session has no settings.autoFill) and the colour entries of the border faces as orphans (report.orphanColors > 0)', !('autoFill' in on.session.settings) && on.report.orphanColors > 0 && !on.loadError, 'orphans ' + on.report.orphanColors);
        L.check(label + ': the loaded session has fewer faces (the background faces are gone) and another picture (SVG hash differs)', on.back.geometry.faces.length === off.exp.geometry.faces.length && on.svgEqual === false && !('autoFill' in on.back.meta));
    } else {
        L.check(label + ': convert.js refuses: a trail of the converter (computed without the field) has no colour entry in the export', /current trail\(s\) without a colour entry/.test(on.error || ''), (on.error || '').slice(0, 60));
    }
    rows.push([label, on.exp.geometry.faces.length + ' / ' + off.exp.geometry.faces.length, on.exp.meta.faceColoring.base.length, on.converted ? 'converted, field dropped' : 'refused (trail)', on.converted ? on.report.orphanColors : '-', on.converted ? on.back.geometry.faces.length : '-', on.converted ? on.svgEqual : '-']);
}
L.table('Points 5 and 6: meta.autoFill through convert.js (faces with / without the field, colour entries of the export, result, orphans dropped, faces after load, picture equal)', ['configuration', 'faces on / off', 'entries', 'result', 'orphans', 'faces after load', 'svg equal'], rows);

// point 6: null edge, duplicate and orphan are still cleaned with the field on (the lines of test-convert.js: [5,25],[5,11] + a null edge [14,14] + the duplicate [25,5])
{
    const world = { shape: 'square', ordnung: 4, f: 3, mode: 'rotation3', conns: [[5, 25], [5, 11], [14, 14], [25, 5]], autoFill: true };
    const r = L.roundtrip(world);
    L.check('with the field on: the null edge and the duplicate are removed, reported (1 and 1), the cleaned lines come back', r.converted && r.report.nullEdges === 1 && r.report.duplicateEdges === 1 && JSON.stringify(r.back.geometry.edges) === JSON.stringify([[5, 25], [5, 11]]), r.converted ? JSON.stringify({ n: r.report.nullEdges, d: r.report.duplicateEdges, o: r.report.orphanColors }) : r.error);
}

// thought experiment: ONE statement closes the single-sheet gap
{
    const fixed = L.tempConvert(L.GRID_ANCHOR, "rebuildGrid(currentShape); baseAutoFill = ${m.autoFill === true};`);");
    const rows2 = [];
    for (const [shape, ordnung, mode] of SHAPES) {
        const r = L.roundtrip({ shape, ordnung, f: 3, mode, reps: [2, 5], autoFill: true }, { convert: fixed });
        const ok = r.converted && !r.loadError;
        rows2.push([shape + ' o' + ordnung, ok ? 'converted' : (r.error || r.loadError), ok ? r.report.orphanColors : '-', ok ? r.session.settings.autoFill : '-', ok ? r.svgEqual : '-', ok ? r.exportEqual : '-', ok ? r.resaveEqual : '-']);
        L.check(`thought experiment ${shape}: with baseAutoFill set from meta.autoFill: no orphans, settings.autoFill true, SVG hash and export hash equal, load -> save equal`, ok && r.report.orphanColors === 0 && r.session.settings.autoFill === true && r.svgEqual && r.exportEqual && r.resaveEqual === true, r.error || r.loadError || '');
    }
    L.table('Points 5 and 6, thought experiment (copy of convert.js with one statement; the real convert.js is unchanged)', ['configuration', 'result', 'orphans', 'session settings.autoFill', 'svg equal', 'export equal', 'resave equal'], rows2);
}
L.finish();
