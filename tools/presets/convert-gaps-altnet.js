/**
 * tools/presets/convert-gaps-altnet.js - task 188, gap list point 3: an export of an ALTERNATIVE-NET base (meta.altNetSeed {p, q, side, n}, roadmap 1.2).
 *   node tools/presets/convert-gaps-altnet.js        (deliberately not named test-<x>.js: tools/proof.sh collects such files by name into L2/L3, so this file is not part of them; run by hand)
 * Result at main b1afd3c3: convert.js does NOT read meta.altNetSeed; it builds the standard grid with rebuildGrid(). The corners and the face trails then differ from the export and the
 * conversion STOPS with "N current trail(s) without a colour entry in the export (the file would render differently)" (a loud refusal by an unrelated check, no session written).
 * The session format CAN carry the seed (settings.altNetSeed), so the gap is only convert.js.
 * This test pins the current behaviour and stays green. If it fails, the gap was closed or the core changed (for example after the Truchet merge).
 */
'use strict';
const L = require('./convert-gaps-lib.js');
// task 190 (A): convert.js now sets baseAutoFill right after rebuildGrid(); the thought experiment below replaces that statement pair (temporary, removed when this gap is closed)
const ANCHOR_NOW = 'rebuildGrid(currentShape); baseAutoFill = ${m.autoFill === true};`);';
const P = { x: 120, y: 230 }, Q = { x: 310, y: 260 }, rows = [];
for (const [shape, ordnung, mode, n, side] of [['square', 3, 'rotation3', 4, 1], ['square', 3, 'rotation3', 4, -1], ['triangle', 4, 'rotation_reflection6', 3, 1], ['hex', 3, 'rotation_reflection6', 6, 1]]) {
    const cfg = { shape, ordnung, f: 3, mode, reps: [2, 5], altNet: { p: P, q: Q, n, side } }, label = `${shape} alt-net n=${n} side=${side}`;
    const r = L.roundtrip(cfg, { grau: 'alt' });
    const g = L.converterGrid(r.exp), e = r.exp.geometry;
    const sameCorners = JSON.stringify(L.normalize(g.outerCorners)) === JSON.stringify(L.normalize(e.outerCorners));
    rows.push([label, JSON.stringify(r.exp.meta.altNetSeed), `${e.nodes.length} / ${g.nodes}`, sameCorners, r.converted ? 'converted' : (r.error || '').replace(/ \(the file.*$/, '').replace(/: .*/, '')]);
    L.check(label + ': the export carries meta.altNetSeed', r.exp.meta.altNetSeed && r.exp.meta.altNetSeed.n === n && r.exp.meta.altNetSeed.side === side);
    L.check(label + ': convert.js refuses (a current trail without a colour entry), no session is written', !r.converted && /current trail\(s\) without a colour entry/.test(r.error || ''), (r.error || '').slice(0, 60));
    L.check(label + ': the grid convert.js builds has other corners than the export (the seed is not read)', !sameCorners);
}
// SILENT loss: an alt-net construction whose polygon IS the standard square (p, q = the standard bottom-left/top-right edge, side 1) gives the standard grid. The trail check passes by accident,
// the seed is dropped without a word: the picture (SVG hash) is equal, the export differs only in meta.altNetSeed (seed -> null). The construction history of the net is lost.
{
    const r = L.roundtrip({ shape: 'square', ordnung: 3, f: 3, mode: 'rotation3', reps: [2, 5], altNet: { p: { x: 200, y: 200 }, q: { x: 400, y: 200 }, n: 4, side: 1 } }, { grau: 'alt' });
    L.check('SILENT: an alt-net that equals the standard square converts without a word, the picture is equal (SVG hash)', r.converted && !r.loadError && r.svgEqual === true);
    L.check('SILENT: meta.altNetSeed is lost (export seed -> session settings.altNetSeed null -> re-export null), so the export hash differs', r.exp.meta.altNetSeed && r.session.settings.altNetSeed === null && r.back.meta.altNetSeed === null && r.exportEqual === false);
    L.check('SILENT: convert.js reports nothing about it (no field in the report mentions the seed)', !/altNet/i.test(JSON.stringify(r.report)));
}
// thought experiment (a COPY of convert.js in the temp folder, convert.js itself unchanged): ONE statement, rebuildGridFromConstruction(p, q, n, side) in place of rebuildGrid(), closes the gap
{
    const fixed = L.tempConvert(ANCHOR_NOW, "${m.altNetSeed ? 'rebuildGridFromConstruction(' + J(m.altNetSeed.p) + ', ' + J(m.altNetSeed.q) + ', ' + m.altNetSeed.n + ', ' + m.altNetSeed.side + ');' : 'rebuildGrid(currentShape);'}`);");
    const rows2 = [];
    for (const [shape, ordnung, mode, n, side] of [['square', 3, 'rotation3', 4, 1], ['square', 3, 'rotation3', 4, -1], ['triangle', 4, 'rotation_reflection6', 3, 1], ['hex', 3, 'rotation_reflection6', 6, 1]]) {
        const r = L.roundtrip({ shape, ordnung, f: 3, mode, reps: [2, 5], altNet: { p: P, q: Q, n, side } }, { grau: 'alt', convert: fixed });
        const ok = r.converted && !r.loadError;
        rows2.push([`${shape} alt-net n=${n} side=${side}`, ok ? 'converted' : (r.error || r.loadError), ok ? r.svgEqual : '-', ok ? r.exportEqual : '-', ok ? JSON.stringify(r.session.settings.altNetSeed) : '-']);
        L.check(`thought experiment ${shape} alt-net n=${n} side=${side}: with rebuildGridFromConstruction the session carries settings.altNetSeed and the loaded picture and export equal the source`, ok && r.svgEqual && r.exportEqual && r.session.settings.altNetSeed.n === n, r.error || r.loadError || '');
    }
    L.table('Point 3, thought experiment (copy of convert.js with rebuildGridFromConstruction; the real convert.js is unchanged)', ['configuration', 'result', 'svg hash equal', 'export hash equal', 'session settings.altNetSeed'], rows2);
}
L.table('Point 3: altNetSeed through convert.js', ['configuration', 'meta.altNetSeed', 'nodes export / converter grid', 'corners equal', 'result'], rows);
{
    const r = L.roundtrip({ shape: 'square', ordnung: 3, f: 3, mode: 'rotation3', reps: [2, 5] }, { grau: 'alt' });
    L.check('control: the standard square (altNetSeed null) converts and loads', r.converted && !r.loadError && r.exp.meta.altNetSeed === null && r.svgEqual === true);
}
L.finish();
