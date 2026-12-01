/**
 * tools/presets/convert-gaps-version.js - task 188, gap list point 7: what convert.js does with an export of ANOTHER formatVersion or a damaged one.
 *   node tools/presets/convert-gaps-version.js        (deliberately not named test-<x>.js: tools/proof.sh collects such files by name into L2/L3, so this file is not part of them; run by hand)
 * Result at main b1afd3c3: formatVersion is hard-wired to the number 2 (convert.js line 68). Every other value (1, 3, "2", 2.5, missing), a missing meta or geometry, null and a non-object are
 * rejected CLEANLY with the same message "not an export of formatVersion 2" before any work. Nothing is read wrongly. The message does not say which version was found.
 * Separate small gaps found on the way: a missing meta.faceColoring.base is refused with its own message; unknown meta.shapeType / grid fail later with a core error (no friendly message).
 * This test pins the current behaviour and stays green. If it fails, the gap was closed or the core changed (for example after the Truchet merge).
 */
'use strict';
const L = require('./convert-gaps-lib.js');
const exp = L.exportOf(L.buildWorld({ shape: 'square', ordnung: 3, f: 3, mode: 'rotation3', reps: [2, 5] }));
const tryConvert = e => { try { L.C.convertExport(e, { grau: 'alt' }); return 'converted'; } catch (err) { return String(err && err.message || err).split('\n')[0]; } };
const clone = o => JSON.parse(JSON.stringify(o));
const variants = [
    ['formatVersion 1', e => { e.formatVersion = 1; }], ['formatVersion 3', e => { e.formatVersion = 3; }], ['formatVersion "2" (string)', e => { e.formatVersion = '2'; }],
    ['formatVersion 2.5', e => { e.formatVersion = 2.5; }], ['formatVersion missing', e => { delete e.formatVersion; }], ['meta missing', e => { delete e.meta; }], ['geometry missing', e => { delete e.geometry; }],
];
const rows = [];
for (const [name, mut] of variants) {
    const e = clone(exp); mut(e);
    const m = tryConvert(e);
    rows.push([name, m]);
    L.check(name + ': rejected cleanly with "not an export of formatVersion 2"', m === 'not an export of formatVersion 2', m);
}
for (const [name, v] of [['null', null], ['a string', 'x'], ['an empty object', {}]]) {
    const m = tryConvert(v); rows.push([name, m]);
    L.check(name + ': rejected cleanly with "not an export of formatVersion 2" (or a plain TypeError for null)', m === 'not an export of formatVersion 2', m);
}
{
    const e = clone(exp); delete e.meta.faceColoring; const m = tryConvert(e); rows.push(['meta.faceColoring missing', m]);
    L.check('meta.faceColoring missing: refused with its own message', m === 'export has no meta.faceColoring.base', m);
    const e2 = clone(exp); e2.meta.shapeType = 'pentagon'; const m2 = tryConvert(e2); rows.push(['meta.shapeType unknown ("pentagon")', m2]);
    L.check('unknown shapeType: the conversion does not succeed (message comes from the core, not from convert.js)', m2 !== 'converted', m2.slice(0, 80));
    const e3 = clone(exp); e3.meta.grid = { shape: 'square', ordnung: 99, lage: 1 }; const m3 = tryConvert(e3); rows.push(['meta.grid ordnung 99', m3]);
    L.check('grid ordnung above the ceiling: the conversion does not succeed (core message)', m3 !== 'converted', m3.slice(0, 80));
    const e4 = clone(exp); e4.meta.shapeSizeFactor = 12; const m4 = tryConvert(e4); rows.push(['meta.shapeSizeFactor 12 (above 9)', m4]);
    console.log('info: shapeSizeFactor 12 ->', m4.slice(0, 100));
}
L.table('Point 7: formatVersion and damaged exports through convert.js', ['export', 'result'], rows.map(r => [r[0], String(r[1]).slice(0, 110)]));
L.check('the version check is hard-wired: the source of convert.js contains the literal check formatVersion !== 2 (line 68)', /exp\.formatVersion !== 2/.test(require('fs').readFileSync(require('path').join(__dirname, 'convert.js'), 'utf8').split('\n')[67]));
L.finish();
