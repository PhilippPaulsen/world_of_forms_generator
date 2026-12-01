/**
 * tools/presets/convert-gaps-size.js - task 188 (gap list point 2), CLOSED by task 190 (B): an export with a NON-SQUARE base area (meta.size {x, y}, tasks 077 to 079) through tools/presets/convert.js.
 *   node tools/presets/convert-gaps-size.js        (deliberately not named test-<x>.js: tools/proof.sh collects such files by name into L2/L3, so this file is not part of them; run by hand)
 * History: at main b1afd3c3 convert.js did NOT read meta.size and stopped with the misleading "N current trail(s) without a colour entry". Task 190 (B): convertExport builds the base with
 * setGridSize(x, y) (function gridCallOf in convert.js) after checking the size with the core's validateGridSize() and against meta.shapeSizeFactor; the messages name meta.size.
 * Now: the exports are written by the CURRENT generator code (buildExportData of worlds built with setGridSize, not by hand): nine of them (3 shapes x 3 sizes) and, as a sweep, EVERY valid size
 * (integers 1..9, ratio at most 1 : 3, x != y: 54 pairs) for the three shapes (162 exports) convert, carry settings.size, and the loaded session gives the same SVG hash and export hash as the source
 * world and the same session text again (load -> save). Invalid sizes are refused with a message that names meta.size.
 * If this test fails: convert.js stopped reading meta.size (a regression), the validity rule of the core changed, or the core changed (for example after the Truchet merge): read the table first.
 */
'use strict';
const L = require('./convert-gaps-lib.js');
const rows = [];
for (const sz of [[3, 4], [4, 3], [2, 6]]) for (const [shape, ordnung, mode] of [['square', 3, 'rotation3'], ['hex', 3, 'rotation_reflection6'], ['triangle', 4, 'rotation_reflection6']]) {
    const cfg = { shape, ordnung, f: 3, mode, reps: [2, 5], size: sz }, label = `${shape} size ${sz[0]}/${sz[1]}`;
    const r = L.roundtrip(cfg, { grau: 'alt' });
    const ok = r.converted && !r.loadError;
    rows.push([label, JSON.stringify(r.exp.meta.size), ok ? 'converted' : (r.error || r.loadError), ok ? JSON.stringify(r.session.settings.size) : '-', ok ? r.nodesSrc + '/' + r.nodesBack : '-', ok ? r.cornersEqual : '-', ok ? r.svgEqual : '-', ok ? r.exportEqual : '-', ok ? r.resaveEqual : '-']);
    L.check(label + ': the export (written by the current generator code) carries meta.size', r.exp.meta.size && r.exp.meta.size.x === sz[0] && r.exp.meta.size.y === sz[1]);
    L.check(label + ': converts and loads', ok, r.error || r.loadError || '');
    if (!ok) continue;
    L.check(label + ': the session carries settings.size, the report names it, the area (canvas corners) is the export\'s', r.session.settings.size.x === sz[0] && r.session.settings.size.y === sz[1] && r.report.size && r.report.size.x === sz[0] && r.cornersEqual);
    L.check(label + ': SVG hash and export hash of the loaded session equal the source world; load -> save gives the same session text', r.svgEqual && r.exportEqual && r.resaveEqual === true);
}
L.table('Point 2 (closed by task 190 B): size {x,y} through convert.js', ['configuration', 'meta.size', 'result', 'settings.size', 'nodes src/back', 'corners equal', 'svg equal', 'export equal', 'resave equal'], rows);

// the sweep: every valid size, three shapes. A valid export must never be refused (the checks come from the core's validateGridSize and the writer's own rule shapeSizeFactor = min(x, y)).
{
    let pairs = 0, ok = 0; const bad = [];
    for (let X = 1; X <= 9; X++) for (let Y = 1; Y <= 9; Y++) {
        if (X === Y || Math.max(X, Y) > 3 * Math.min(X, Y)) continue;
        pairs++;
        for (const [shape, ordnung, mode] of [['square', 3, 'rotation3'], ['hex', 3, 'rotation_reflection6'], ['triangle', 4, 'rotation_reflection6']]) {
            const r = L.roundtrip({ shape, ordnung, f: 3, mode, reps: [2, 5], size: [X, Y] }, { grau: 'alt' });
            if (r.converted && !r.loadError && r.svgEqual && r.exportEqual && r.resaveEqual === true && r.session.settings.size.x === X) ok++; else bad.push(`${shape} ${X}/${Y}: ${r.error || r.loadError || 'hash or resave differs'}`.slice(0, 90));
        }
    }
    L.check(`sweep: all ${pairs} valid sizes x 3 shapes (${pairs * 3} exports) convert, load and round-trip with equal hashes`, ok === pairs * 3, `${ok}/${pairs * 3}` + (bad.length ? ' first: ' + bad[0] : ''));
}

// invalid sizes in an otherwise valid export: refused before any work, the message names meta.size
{
    const base = L.exportOf(L.buildWorld({ shape: 'square', ordnung: 3, f: 3, mode: 'rotation3', reps: [2, 5], size: [3, 4] }));
    const tryC = mut => { const e = JSON.parse(JSON.stringify(base)); mut(e); try { L.C.convertExport(e, { grau: 'alt' }); return 'converted'; } catch (err) { return String(err.message).split('\n')[0]; } };
    const cases = [
        ['ratio above 1 : 3 (2/9)', e => { e.meta.size = { x: 2, y: 9 }; e.meta.shapeSizeFactor = 2; }, /^meta\.size .* is not a valid base size/],
        ['count above 9 (3/12)', e => { e.meta.size = { x: 3, y: 12 }; e.meta.shapeSizeFactor = 3; }, /^meta\.size .* is not a valid base size/],
        ['count below 1 (0/3)', e => { e.meta.size = { x: 0, y: 3 }; e.meta.shapeSizeFactor = 0; }, /^meta\.size .* is not a valid base size/],
        ['not whole numbers (2.5/4)', e => { e.meta.size = { x: 2.5, y: 4 }; }, /^meta\.size must be \{x, y\} with whole numbers/],
        ['not an object ("3x4")', e => { e.meta.size = '3x4'; }, /^meta\.size must be \{x, y\} with whole numbers/],
        ['shapeSizeFactor does not match the smaller count (4 instead of 3)', e => { e.meta.shapeSizeFactor = 4; }, /^meta\.size .* does not match meta\.shapeSizeFactor 4/],
    ];
    const rows2 = [];
    for (const [name, mut, re] of cases) { const m = tryC(mut); rows2.push([name, m.slice(0, 100)]); L.check('invalid size, ' + name + ': refused with a message that names meta.size', re.test(m), m); }
    L.table('Point 2: invalid sizes', ['case', 'message'], rows2);
}
// the control: the same square without size converts as before
{
    const r = L.roundtrip({ shape: 'square', ordnung: 3, f: 3, mode: 'rotation3', reps: [2, 5] }, { grau: 'alt' });
    L.check('control: the same square without size converts and loads, no settings.size, report.size null', r.converted && !r.loadError && r.svgEqual === true && !('size' in r.session.settings) && r.report.size === null);
}
L.finish();
