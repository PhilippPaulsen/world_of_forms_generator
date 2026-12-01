/**
 * tools/presets/convert-gaps-altnet.js - task 188 (gap list point 3), CLOSED by task 190 (C): an export of an ALTERNATIVE-NET base (meta.altNetSeed {p, q, side, n}, roadmap 1.2) through convert.js.
 *   node tools/presets/convert-gaps-altnet.js        (deliberately not named test-<x>.js: tools/proof.sh collects such files by name into L2/L3, so this file is not part of them; run by hand)
 * History: at main b1afd3c3 convert.js did NOT read meta.altNetSeed: it refused with the misleading "N current trail(s) without a colour entry", and in one special case (the construction polygon equals
 * the standard square) it converted SILENTLY and dropped the seed. Task 190 (C): convertExport rebuilds the base with rebuildGridFromConstruction(p, q, n, side) (function altNetCall in convert.js,
 * reached through gridCallOf) after checking the seed; settings.altNetSeed is written.
 * Now: the exports are written by the CURRENT generator code (worlds built with rebuildGridFromConstruction). Four named cases and a sweep (4 point pairs incl. reversed and fractional ones x side +1 / -1 x
 * 6 shape / symmetry configurations = 48 exports) convert, carry settings.altNetSeed and give the same SVG hash and export hash as the source world and the same session text again (load -> save).
 * The special case (polygon = standard square) keeps its seed. Invalid seeds, a seed with meta.shapeType that does not fit n, and meta.size together with meta.altNetSeed are refused with messages that
 * name meta.altNetSeed / meta.size.
 * If this test fails: convert.js stopped reading meta.altNetSeed (a regression), or the core changed (for example after the Truchet merge): read the table first.
 */
'use strict';
const L = require('./convert-gaps-lib.js');
const P = { x: 120, y: 230 }, Q = { x: 310, y: 260 }, rows = [];
for (const [shape, ordnung, mode, n, side] of [['square', 3, 'rotation3', 4, 1], ['square', 3, 'rotation3', 4, -1], ['triangle', 4, 'rotation_reflection6', 3, 1], ['hex', 3, 'rotation_reflection6', 6, 1]]) {
    const cfg = { shape, ordnung, f: 3, mode, reps: [2, 5], altNet: { p: P, q: Q, n, side } }, label = `${shape} alt-net n=${n} side=${side}`;
    const r = L.roundtrip(cfg, { grau: 'alt' });
    const ok = r.converted && !r.loadError;
    rows.push([label, JSON.stringify(r.exp.meta.altNetSeed), ok ? 'converted' : (r.error || r.loadError), ok ? JSON.stringify(r.session.settings.altNetSeed) : '-', ok ? r.cornersEqual : '-', ok ? r.svgEqual : '-', ok ? r.exportEqual : '-', ok ? r.resaveEqual : '-']);
    L.check(label + ': the export (written by the current generator code) carries meta.altNetSeed', r.exp.meta.altNetSeed && r.exp.meta.altNetSeed.n === n && r.exp.meta.altNetSeed.side === side);
    L.check(label + ': converts and loads', ok, r.error || r.loadError || '');
    if (!ok) continue;
    L.check(label + ': the session carries settings.altNetSeed (equal to the export\'s), the report names it, the corners are the export\'s', JSON.stringify(r.session.settings.altNetSeed) === JSON.stringify(r.exp.meta.altNetSeed) && JSON.stringify(r.report.altNetSeed) === JSON.stringify(r.exp.meta.altNetSeed) && r.cornersEqual);
    L.check(label + ': SVG hash and export hash of the loaded session equal the source world; load -> save gives the same session text', r.svgEqual && r.exportEqual && r.resaveEqual === true);
}
L.table('Point 3 (closed by task 190 C): altNetSeed through convert.js', ['configuration', 'meta.altNetSeed', 'result', 'settings.altNetSeed', 'corners equal', 'svg equal', 'export equal', 'resave equal'], rows);

// the special case of task 188 (SILENT loss): the construction polygon IS the standard square. Now the seed is kept.
{
    const r = L.roundtrip({ shape: 'square', ordnung: 3, f: 3, mode: 'rotation3', reps: [2, 5], altNet: { p: { x: 200, y: 200 }, q: { x: 400, y: 200 }, n: 4, side: 1 } }, { grau: 'alt' });
    L.check('special case (polygon = standard square): converts, the seed is KEPT (session, loaded world), SVG hash and export hash equal the source', r.converted && !r.loadError && r.session.settings.altNetSeed && r.session.settings.altNetSeed.n === 4 && r.back.meta.altNetSeed && r.svgEqual && r.exportEqual && r.resaveEqual === true);
}
// the sweep
{
    const pts = [[{ x: 120, y: 230 }, { x: 310, y: 260 }], [{ x: 200, y: 200 }, { x: 400, y: 200 }], [{ x: 50.5, y: 500.25 }, { x: 300, y: 80 }], [{ x: 310, y: 260 }, { x: 120, y: 230 }]];
    let n = 0, ok = 0; const bad = [];
    for (const [p, q] of pts) for (const side of [1, -1]) for (const [shape, ordnung, mode, nn] of [['square', 3, 'rotation3', 4], ['triangle', 4, 'rotation_reflection6', 3], ['hex', 3, 'rotation_reflection6', 6], ['square', 3, 'rotation_reflection6', 4], ['hex', 3, 'rotation3', 6], ['triangle', 4, 'rotation3', 3]]) {
        n++; const r = L.roundtrip({ shape, ordnung, f: 3, mode, reps: [2, 5], altNet: { p, q, n: nn, side } }, { grau: 'alt' });
        if (r.converted && !r.loadError && r.svgEqual && r.exportEqual && r.resaveEqual === true && JSON.stringify(r.session.settings.altNetSeed) === JSON.stringify(r.exp.meta.altNetSeed)) ok++; else bad.push(`${shape} ${mode} p=${JSON.stringify(p)} side=${side}: ${r.error || r.loadError || 'hash or resave differs'}`.slice(0, 100));
    }
    L.check(`sweep: ${n} alt-net exports (4 point pairs x side +1/-1 x 6 configurations) convert, keep the seed and round-trip with equal hashes`, ok === n, `${ok}/${n}` + (bad.length ? ' first: ' + bad[0] : ''));
}
// invalid seeds and combinations: refused before any work, the message names the field
{
    const base = L.exportOf(L.buildWorld({ shape: 'square', ordnung: 3, f: 3, mode: 'rotation3', reps: [2, 5], altNet: { p: P, q: Q, n: 4, side: 1 } }));
    const tryC = mut => { const e = JSON.parse(JSON.stringify(base)); mut(e); try { L.C.convertExport(e, { grau: 'alt' }); return 'converted'; } catch (err) { return String(err.message).split('\n')[0]; } };
    const cases = [
        ['n 5', e => { e.meta.altNetSeed.n = 5; }, /^meta\.altNetSeed\.n must be 3, 4 or 6, got 5/],
        ['side 2', e => { e.meta.altNetSeed.side = 2; }, /^meta\.altNetSeed\.side must be 1 or -1, got 2/],
        ['p missing', e => { delete e.meta.altNetSeed.p; }, /^meta\.altNetSeed must be \{p, q, side, n\}/],
        ['q not finite (NaN as null)', e => { e.meta.altNetSeed.q = { x: null, y: 1 }; }, /^meta\.altNetSeed must be \{p, q, side, n\}/],
        ['not an object ("x")', e => { e.meta.altNetSeed = 'x'; }, /^meta\.altNetSeed must be \{p, q, side, n\}/],
        ['p = q', e => { e.meta.altNetSeed.q = { x: P.x, y: P.y }; }, /^meta\.altNetSeed\.p and q are the same point/],
        ['n 3 with meta.shapeType square', e => { e.meta.altNetSeed.n = 3; }, /^meta\.altNetSeed\.n 3 does not belong to meta\.shapeType "square" \(it needs 4\)/],
        ['meta.size together with meta.altNetSeed', e => { e.meta.size = { x: 3, y: 4 }; e.meta.shapeSizeFactor = 3; }, /^meta\.size together with meta\.altNetSeed is not supported \(not tested\)/],
    ];
    const rows2 = [];
    for (const [name, mut, re] of cases) { const m = tryC(mut); rows2.push([name, m.slice(0, 100)]); L.check('invalid / unsupported, ' + name + ': refused with a message that names the field', re.test(m), m); }
    L.table('Point 3: invalid seeds and unsupported combinations', ['case', 'message'], rows2);
}
{
    const r = L.roundtrip({ shape: 'square', ordnung: 3, f: 3, mode: 'rotation3', reps: [2, 5] }, { grau: 'alt' });
    L.check('control: the standard square (altNetSeed null) converts and loads, no settings.altNetSeed, report.altNetSeed null', r.converted && !r.loadError && r.exp.meta.altNetSeed === null && r.svgEqual === true && r.session.settings.altNetSeed === null && r.report.altNetSeed === null);
}
L.finish();
