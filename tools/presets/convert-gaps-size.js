/**
 * tools/presets/convert-gaps-size.js - task 188, gap list point 2: an export with a NON-SQUARE base area (meta.size {x, y}, task 077 to 079).
 *   node tools/presets/convert-gaps-size.js        (deliberately not named test-<x>.js: tools/proof.sh collects such files by name into L2/L3, so this file is not part of them; run by hand)
 * Result at main b1afd3c3: convert.js does NOT read meta.size (it sets shapeSizeFactor = the smaller count and a fixed 600 x 600 canvas). The grid it builds is another one (other centre
 * and corners), so the face trails of the export do not match and the conversion STOPS with "N current trail(s) without a colour entry in the export (the file would render differently)".
 * That is a loud refusal by an unrelated check, not a silent loss, and no session is written. The session format itself CAN carry size (settings.size, task 079), so the gap is only convert.js.
 * This test pins the current behaviour and stays green. If it fails, the gap was closed or the core changed (for example after the Truchet merge).
 */
'use strict';
const L = require('./convert-gaps-lib.js');
// task 190 (A): convert.js now sets baseAutoFill right after rebuildGrid(); the thought experiment below replaces that statement pair (temporary, removed when this gap is closed)
const ANCHOR_NOW = 'rebuildGrid(currentShape); baseAutoFill = ${m.autoFill === true};`);';
const rows = [];
for (const sz of [[3, 4], [4, 3], [2, 6]]) for (const [shape, ordnung, mode] of [['square', 3, 'rotation3'], ['hex', 3, 'rotation_reflection6'], ['triangle', 4, 'rotation_reflection6']]) {
    const cfg = { shape, ordnung, f: 3, mode, reps: [2, 5], size: sz }, label = `${shape} size ${sz[0]}/${sz[1]}`;
    const r = L.roundtrip(cfg, { grau: 'alt' });
    const g = L.converterGrid(r.exp), e = r.exp.geometry;
    const sameCorners = JSON.stringify(L.normalize(g.outerCorners)) === JSON.stringify(L.normalize(e.outerCorners));
    rows.push([label, JSON.stringify(r.exp.meta.size), `${e.nodes.length} / ${g.nodes}`, sameCorners, JSON.stringify(g.canvas), r.converted ? 'converted' : (r.error || '').replace(/ \(the file.*$/, '').replace(/: .*/, '')]);
    L.check(label + ': the export carries meta.size', r.exp.meta.size && r.exp.meta.size.x === sz[0] && r.exp.meta.size.y === sz[1]);
    L.check(label + ': convert.js refuses (a current trail without a colour entry), no session is written', !r.converted && /current trail\(s\) without a colour entry/.test(r.error || ''), (r.error || '').slice(0, 60));
    L.check(label + ': the grid convert.js builds has the same node count but other corners and a 600 x 600 canvas without size (that is why the trails do not match)', e.nodes.length === g.nodes && !sameCorners && g.canvas[0] === 600 && g.canvas[1] === 600 && g.sizeXY[0] === null);
}
L.table('Point 2: size {x,y} through convert.js', ['configuration', 'meta.size', 'nodes export / converter grid', 'corners equal', 'converter canvas', 'result'], rows);
// thought experiment (a COPY of convert.js in the temp folder, convert.js itself unchanged): ONE statement, setGridSize(x, y) in place of rebuildGrid(), closes the gap
{
    const fixed = L.tempConvert(ANCHOR_NOW, "${m.size ? 'setGridSize(' + m.size.x + ', ' + m.size.y + ');' : 'rebuildGrid(currentShape);'}`);");
    const rows2 = [];
    for (const sz of [[3, 4], [4, 3], [2, 6]]) for (const [shape, ordnung, mode] of [['square', 3, 'rotation3'], ['hex', 3, 'rotation_reflection6'], ['triangle', 4, 'rotation_reflection6']]) {
        const r = L.roundtrip({ shape, ordnung, f: 3, mode, reps: [2, 5], size: sz }, { grau: 'alt', convert: fixed });
        const ok = r.converted && !r.loadError;
        rows2.push([`${shape} size ${sz[0]}/${sz[1]}`, ok ? 'converted' : (r.error || r.loadError), ok ? r.svgEqual : '-', ok ? r.exportEqual : '-', ok ? JSON.stringify(r.session.settings.size) : '-']);
        L.check(`thought experiment ${shape} size ${sz[0]}/${sz[1]}: with setGridSize the session carries settings.size and the loaded picture and export equal the source (SVG and export hash)`, ok && r.svgEqual && r.exportEqual && r.session.settings.size.x === sz[0], r.error || r.loadError || '');
    }
    L.table('Point 2, thought experiment (copy of convert.js with setGridSize; the real convert.js is unchanged)', ['configuration', 'result', 'svg hash equal', 'export hash equal', 'session settings.size'], rows2);
}
// the control: the same worlds as a square area convert (point 1), so the refusal comes from the size
{
    const r = L.roundtrip({ shape: 'square', ordnung: 3, f: 3, mode: 'rotation3', reps: [2, 5] }, { grau: 'alt' });
    L.check('control: the same square without size converts and loads', r.converted && !r.loadError && r.svgEqual === true);
}
L.finish();
