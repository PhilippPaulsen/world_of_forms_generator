/**
 * tools/presets/convert-gaps-autofill.js - task 188 (gap list points 5 and 6), CLOSED by task 190 (A): AUTO-FILL ("Hintergrund als Fläche", task 184) through tools/presets/convert.js.
 *   node tools/presets/convert-gaps-autofill.js        (deliberately not named test-<x>.js: tools/proof.sh collects such files by name into L2/L3, so this file is not part of them; run by hand)
 * History: at main b1afd3c3 convert.js did NOT read meta.autoFill (baseAutoFill stayed false: the session had no settings.autoFill, the border-face colour entries were dropped as "orphans" SILENTLY,
 * the triangle was refused). Task 190 (A) sets baseAutoFill = (meta.autoFill === true) after the grid is built (convertExport in convert.js).
 * Now: square, triangle, hexagon with the field on convert, the session carries settings.autoFill, no orphans, the SVG hash and the export hash of the loaded session equal the source, load -> save
 * gives the same session text. The cleaning rules (null edges, duplicates) still work with the field on. A world without the field writes no settings.autoFill.
 * If this test fails: convert.js stopped reading meta.autoFill (a regression), or the core changed (for example after the Truchet merge): read the table before changing the test.
 */
'use strict';
const L = require('./convert-gaps-lib.js');
const SHAPES = [['square', 3, 'rotation3'], ['triangle', 4, 'rotation_reflection6'], ['hex', 3, 'rotation_reflection6']];
const rows = [];
for (const [shape, ordnung, mode] of SHAPES) for (const grau of ['alt', 'abbild']) {
    const cfg = { shape, ordnung, f: 3, mode, reps: [2, 5] }, label = `${shape} o${ordnung} / ${grau}`;
    const off = L.roundtrip(cfg, { grau }), on = L.roundtrip({ ...cfg, autoFill: true }, { grau });
    const ok = on.converted && !on.loadError;
    L.check(label + ': the export carries meta.autoFill = true only when the field is on, and has more colour entries than without (square, hexagon)', on.exp.meta.autoFill === true && !('autoFill' in off.exp.meta) && (shape === 'triangle' || on.exp.meta.faceColoring.base.length > off.exp.meta.faceColoring.base.length));
    L.check(label + ': converts and loads (the triangle is no longer refused)', ok, on.error || on.loadError || '');
    if (!ok) continue;
    L.check(label + ': the session carries settings.autoFill = true, the report says autoFill true, no orphan colour entry is dropped', on.session.settings.autoFill === true && on.report.autoFill === true && on.report.orphanColors === 0, 'orphans ' + on.report.orphanColors);
    L.check(label + ': the loaded world has the field on and the same faces (count and nodes) as the source', on.back.meta.autoFill === true && on.facesNodesEqual && on.back.geometry.faces.length === on.exp.geometry.faces.length);
    if (grau === 'alt') L.check(label + ': SVG hash and export hash of the loaded session equal the source world', on.svgEqual && on.exportEqual);
    else L.check(label + ': the grays are remapped by design: geometry equal, the picture differs only by the gray tones', on.facesNodesEqual && on.edgesEqual);
    L.check(label + ': load -> save gives the same session text', on.resaveEqual === true, String(on.resaveEqual));
    L.check(label + ': control without the field: no settings.autoFill in the session, report.autoFill false', off.converted && !('autoFill' in off.session.settings) && off.report.autoFill === false);
    rows.push([label, `${on.exp.geometry.faces.length} / ${off.exp.geometry.faces.length}`, on.exp.meta.faceColoring.base.length, on.report.orphanColors, on.session.settings.autoFill, on.back.geometry.faces.length, on.svgEqual, on.exportEqual, on.resaveEqual]);
}
L.table('Points 5 and 6 (closed by task 190 A): meta.autoFill through convert.js (faces with / without the field, colour entries, orphans, settings.autoFill, faces after load, svg / export hash equal to the source, resave equal)', ['configuration', 'faces on / off', 'entries', 'orphans', 'settings.autoFill', 'faces after load', 'svg equal', 'export equal', 'resave equal'], rows);

// point 6: null edge, duplicate and orphan are still cleaned with the field on (the lines of test-convert.js: [5,25],[5,11] + a null edge [14,14] + the duplicate [25,5])
{
    const r = L.roundtrip({ shape: 'square', ordnung: 4, f: 3, mode: 'rotation3', conns: [[5, 25], [5, 11], [14, 14], [25, 5]], autoFill: true });
    L.check('with the field on: the null edge and the duplicate are removed, reported (1 and 1), the cleaned lines come back, the field is kept', r.converted && r.report.nullEdges === 1 && r.report.duplicateEdges === 1 && JSON.stringify(r.back.geometry.edges) === JSON.stringify([[5, 25], [5, 11]]) && r.session.settings.autoFill === true, r.converted ? JSON.stringify({ n: r.report.nullEdges, d: r.report.duplicateEdges, o: r.report.orphanColors }) : r.error);
    const clean = L.buildWorld({ shape: 'square', ordnung: 4, f: 3, mode: 'rotation3', conns: [[5, 25], [5, 11]], autoFill: true });
    L.check('with the field on: the loaded picture (SVG hash) equals the source world built from the cleaned lines', r.converted && !r.loadError && r.hBack.svg === L.hashes(clean).svg);
}
L.finish();
