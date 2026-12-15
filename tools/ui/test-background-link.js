/*
 * tools/ui/test-background-link.js - task 317: "Hintergrund als Fläche" (baseAutoFill / layer.autoFill) is ON also for a form loaded through ?v=2, ?form= or "Paste Pattern"
 * (task 184 question 3 is cancelled). REAL index.html in a headless Chrome (tools/dev/chrome-harness.cjs), a fresh page and cleared storage per case.
 *   1. ?v=2 (square, hexagon, triangle) and ?form= (main form, rotation forms): flag on, a background face (a face with a border node, id <= -2000001) exists, face count as with the switch on
 *      (values of Berichte-Truchet/316-hintergrundflaeche-analyse.md: 4q2_4s_21a 1, 3d1_3s_31a 3, 3q1_4r_21a_12d 5);
 *   2. ?v=2&layer=new, "Paste Pattern" with a form name and with JSON: the new layer carries autoFill, the base keeps its flag;
 *   3. a session: switch off stays off after a reload, switch on stays on (core/session-apply.js: baseAutoFill = st.autoFill === true);
 *   4. a blank sheet and a hand-drawn form: flag on as before; a curve (not straight) stays locked: no face, a reason is given.
 * Then the sabotage (a patched sketch.js is served): the condition put back, and addLayer({ autoFill: false }) put back: each must turn the named checks red.
 *   node tools/ui/test-background-link.js
 * No Chrome: exit 3 (never green), as tools/truchet/waechter.mjs.
 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const H = require('../dev/chrome-harness.cjs');

const probe = `(() => {
    const r = computeCellFaces(connections, nodes, faceAssignmentsFor('base'), null);
    return JSON.stringify({ af: baseAutoFill === true, faces: r.faces.length, bg: r.faces.some(f => f.nodeIds.some(id => id <= -2000001)),
        layers: additionalLayers.map(l => l.autoFill === true), reason: autoFillUnavailableReason() || '', btn: document.getElementById('btn-toggle-autofill').getAttribute('aria-pressed') });
})()`;
const FORMS_V2 = [['square', '4q2_4s_21a', 1], ['hex', '3s1_6s_31a', 1], ['triangle', '3d1_3s_31a', 3]];
const FORMS_Q = [['main', '4q2_4s_21a', 1], ['rotation', '3q1_4r_21a_12d', 5], ['hex rotation', '2s1_6r_21a', 1], ['triangle rotation', '3d1_3r_21a', 3]];

async function suite(overrides) {
    const res = [], check = (name, ok, detail) => res.push({ name, ok: !!ok, detail });
    const C = await H.start(ROOT, overrides);
    if (!C) return null;
    try {
        const get = async () => JSON.parse(await C.tab.evaluate(probe));
        await C.open('/index.html');
        const blank = await get();
        check('blank sheet: flag on (unchanged)', blank.af === true && blank.btn === 'true', JSON.stringify(blank));
        const linkOf = f => C.tab.evaluate(`(() => { const f = sigParseFile(${JSON.stringify(f)}).form; return catalogLinkV2({ grid: f.grid, lines: f.tokens }); })()`);
        const v2 = {};
        for (const [label, file, n] of FORMS_V2) {
            v2[file] = await linkOf(file);
            await C.open('/' + v2[file]);
            const s = await get();
            check('?v=2 ' + label + ' ' + file + ': flag on, button pressed, background face, ' + n + ' face(s)', s.af && s.btn === 'true' && s.bg && s.faces === n && s.reason === '', JSON.stringify(s));
        }
        for (const [label, file, n] of FORMS_Q) {
            await C.open('/index.html?form=' + encodeURIComponent(file));
            const s = await get();
            check('?form= ' + label + ' ' + file + ': flag on, button pressed, background face, ' + n + ' face(s)', s.af && s.btn === 'true' && s.bg && s.faces === n && s.reason === '', JSON.stringify(s));
        }
        // 2. layer=new, paste
        await C.open('/' + v2['4q2_4s_21a'] + '&layer=new');
        let s = await get();
        check('?v=2&layer=new: the new layer carries autoFill, the base keeps its flag', s.af && s.layers.length === 1 && s.layers[0] === true, JSON.stringify(s));
        await C.open('/index.html');
        const pr = JSON.parse(await C.tab.evaluate(`JSON.stringify(formPaste.paste('4q2_4s_21a'))`));
        s = await get();
        check('"Paste Pattern" with a form name: the new layer carries autoFill', pr.ok !== false && s.layers.length === 1 && s.layers[0] === true && s.af, JSON.stringify({ pr, s }));
        await C.open('/index.html');
        const q = new URLSearchParams(v2['3d1_3s_31a'].split('?')[1]);
        const json = JSON.stringify({ version: 2, grid: { shape: q.get('shape'), ordnung: Number(q.get('ordnung')), lage: Number(q.get('lage')) }, group: q.get('group'), lines: q.get('lines').split(',') });
        const okJ = await C.tab.evaluate(`(() => { const p = parseClipboardCatalogPattern(${JSON.stringify(json)}); return !!p && applyCatalogPatternToNewLayer(p); })()`);
        s = await get();
        check('"Paste Pattern" with JSON: the new layer carries autoFill', okJ === true && s.layers.length === 1 && s.layers[0] === true && s.af, JSON.stringify({ okJ, s }));
        // 3. session
        const url = '/index.html?form=3d1_3r_21a';
        for (const [want, label] of [[false, 'off'], [true, 'on']]) {
            await C.open(url);
            const flip = await C.tab.evaluate(`(() => { if ((baseAutoFill === true) !== ${want}) toggleAutoFill(); sessionWriter.flush(); return baseAutoFill === true; })()`);
            await C.open(url, false);
            s = await get();
            check('session with the switch ' + label + ': after reloading the same link it is still ' + label, flip === want && s.af === want, JSON.stringify({ flip, s }));
        }
        // 4. hand-drawn + locked curve
        await C.open('/' + v2['3d1_3s_31a']);
        const locked = JSON.parse(await C.tab.evaluate(`(() => { const k = curveType.kind; curveType.kind = 'circle'; const r = computeCellFaces(connections, nodes, faceAssignmentsFor('base'), null); const out = { faces: r.faces.length, reason: autoFillUnavailableReason() || '' }; curveType.kind = k; return JSON.stringify(out); })()`));
        check('curve stays locked on a link-loaded form: no face, a reason is given', locked.faces === 0 && locked.reason !== '', JSON.stringify(locked));
    } finally { await C.stop(); }
    return res;
}

(async () => {
    const SK = fs.readFileSync(path.join(ROOT, 'sketch.js'), 'utf8');
    const real = await suite();
    if (!real) { console.log('test-background-link: SKIPPED (no Chrome) - never green'); process.exit(3); }
    let fails = 0;
    for (const r of real) { console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.ok ? '' : '   ' + r.detail)); if (!r.ok) fails++; }
    // sabotage
    const sab = [
        ['the condition put back (if (!catalogUrlPattern) baseAutoFill = true)', 'baseAutoFill = true;\n    rebuildGrid(currentShape);', 'if (!catalogUrlPattern) baseAutoFill = true;\n    rebuildGrid(currentShape);', /^\?v=2|^\?form=/],
        ['addLayer({ autoFill: false }) put back', 'addLayer();   // task 317', 'addLayer({ autoFill: false });   // task 317', /layer carries autoFill|new layer carries/],
    ];
    for (const [label, from, to, expect] of sab) {
        if (SK.split(from).length !== 2) { console.log('FAIL sabotage "' + label + '": the place is not found exactly once'); fails++; continue; }
        const red = (await suite({ '/sketch.js': SK.replace(from, () => to) })).filter(r => !r.ok).map(r => r.name);
        const hit = red.filter(n => expect.test(n));
        const ok = hit.length > 0;
        console.log((ok ? 'PASS ' : 'FAIL ') + 'sabotage ' + label + ': red = ' + red.length + ' (' + red.slice(0, 3).join(' | ') + (red.length > 3 ? ' ...' : '') + ')');
        if (!ok) fails++;
    }
    console.log('test-background-link: ' + (fails ? fails + ' FAILED' : 'all passed'));
    process.exit(fails ? 1 : 0);
})().catch(e => { console.log('test-background-link: ERROR ' + (e && e.stack || e)); process.exit(1); });
