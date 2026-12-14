/*
 * tools/ui/test-form-url.js - task 306 (Pfad A part 3): the link ?form=<file form> loads a form into the BASE. The REAL ui-open-file.js (window.formUrlPattern), the REAL core files and the
 * REAL text of sketch.js from "let catalogTransportRejection" to the end of parseCatalogUrlParams plus resolveCatalogPatternConnections (cut out of the file, run in ONE vm world).
 *   1. every single main and rotation form of every studio net up to order 4: the link gives a pattern, whose connections name the SAME form again (the hand is right: sigFormFromConnections);
 *      chiral pairs (h = +1 / -1) give different pairs;
 *   2. over the limit (99q1_4s_21a, 399q1_4s_21a, 20s2_6s_2): null, sigParseFile is never called (spy);
 *   3. an invalid name / a foreign text: null, only a console warning, no throw, the catalog rejection stays empty, the page starts as before (no pattern);
 *   4. no window.formUrlPattern: ?form= gives null without an error; ?v=2 stays as it was; ?v=2 wins nothing over ?form= only where both are given (form first, as the one line says);
 *   5. the source: the one line in sketch.js, the paste path (formPaste) still builds through the same function.
 * Then the sabotage: each class of check must turn red.
 *   node tools/ui/test-form-url.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..', '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const { loadSignature } = require('../signature/load.js');

const SK = read('sketch.js');
const SLICE = (() => {
    const a = SK.indexOf('let catalogTransportRejection = null;'), b = SK.indexOf('// The clipboard payload (the catalog');
    const c = SK.indexOf('function resolveCatalogPatternConnections(pattern) {'), d = SK.indexOf('\n}\n', c) + 3;
    if (a < 0 || b < a || c < 0) throw new Error('the cut of sketch.js did not find its markers');
    return SK.slice(a, b) + '\n' + SK.slice(c, d) + '\nthis.__getRejection = () => catalogTransportRejection;\n';
})();

function world(o) {
    o = o || {};
    const L = loadSignature(), sb = L.sb;
    const warns = [], calls = { parse: 0 };
    sb.console = { warn: m => warns.push(String(m)), log() { }, error() { } };
    sb.document = { activeElement: null, addEventListener() { }, getElementById: () => null, querySelector: () => null };
    sb.window = sb;
    sb.URLSearchParams = URLSearchParams;
    sb.UI = { t: k => k, notify() { }, notifyClear() { } };
    const realParse = sb.sigParseFile;
    sb.sigParseFile = name => { calls.parse++; return /^\d{2,3}[dqs]/.test(name) && parseInt(name, 10) > 30 ? { ok: false, reason: 'grid' } : realParse(name); };   // an order over the limit is never really parsed (it would not come back)
    vm.runInContext(o.ui || read('ui-open-file.js'), sb, { filename: 'ui-open-file.js' });
    if (o.noApi) vm.runInContext('delete globalThis.formUrlPattern', sb);
    vm.runInContext(o.sketch || SLICE, sb, { filename: 'sketch-slice.js' });
    return { sb, warns, calls, S: sb, parse: s => sb.parseCatalogUrlParams(s), rejection: () => sb.__getRejection() };
}
const q = name => '?form=' + encodeURIComponent(name);

function suite(o) {
    const res = []; const check = (name, ok, detail) => res.push({ name, ok: !!ok, detail });
    try {
        const W = world(o), S = W.S;
        // ---- 1. every form up to order 4, the hand ----
        let nMain = 0, nRot = 0, bad = [], chiral = 0, chiralBad = [], nets = 0;
        for (const shape of ['triangle', 'square', 'hex']) for (const lage of [1, 2]) {
            const mx = Math.min(4, S.maxOrdnungFor(shape, lage));
            for (let n = 1; n <= mx; n++) {
                const grid = { shape, ordnung: n, lage }; nets++;
                const conn = new Map();
                for (const rec of S._sigRotTable(grid).byFile.values()) {
                    const f = S.sigFormFromRotationLines(grid, [{ key: rec.key, h: rec.h }]); if (!f) continue;
                    const p = W.parse(q(f.file)); nRot++;
                    if (!p || p.shape !== shape || p.symmetryMode !== 'rotation6') { bad.push(f.file + ' (no pattern)'); continue; }
                    const conns = S.resolveCatalogPatternConnections(p), back = S.sigFormFromConnections(grid, conns, p.symmetryMode);
                    if (!back || back.file !== f.file) bad.push(f.file + ' -> ' + (back && back.file));
                    conn.set(f.file, JSON.stringify(conns));
                    if (rec.h === 1) { const m = S.sigFormFromRotationLines(grid, [{ key: rec.key, h: -1 }]); if (m && m.file !== f.file) { const pm = W.parse(q(m.file)); chiral++; if (!pm || JSON.stringify(S.resolveCatalogPatternConnections(pm)) === conn.get(f.file)) chiralBad.push(f.file + '/' + m.file); } }
                }
                for (const e of S.getLineKeyTable(grid).entries) {
                    const f = S.sigFormFromKeys(grid, [e.key]); if (!f) continue;
                    const p = W.parse(q(f.file)); nMain++;
                    if (!p || p.shape !== shape) { bad.push(f.file + ' (no pattern)'); continue; }
                    const back = S.sigFormFromConnections(grid, S.resolveCatalogPatternConnections(p), 'rotation_reflection6');
                    if (!back || back.file !== f.file) bad.push(f.file + ' -> ' + (back && back.file));
                }
            }
        }
        check('every single main and rotation form of ' + nets + ' nets up to order 4 (' + nMain + ' main, ' + nRot + ' rotation): ?form= gives a pattern that names the same form again (hand right, mode rotation6 for a rotation form)', bad.length === 0 && nRot > 100 && nMain > 100, bad.slice(0, 5).join(' ') + ' ' + nMain + '/' + nRot);
        check('chiral pairs (h = +1 / -1): ' + chiral + ' pairs give different pairs of connections', chiralBad.length === 0 && chiral > 20, chiralBad.slice(0, 5).join(' ') + ' ' + chiral);
        check('a rotation pattern is complete for the base: v2, shape, spec, order, symmetryMode rotation6, group, connections (no layer field)', (p => !!p && p.v2 === true && p.symmetryMode === 'rotation6' && Array.isArray(p.connections) && p.connections.length > 0 && p.spec.lage === 1 && p.layer === undefined && p.shape === 'square' && typeof p.order === 'number')(W.parse(q('3q1_4r_21a'))), JSON.stringify(W.parse(q('3q1_4r_21a'))));
        check('with an ending (.png) the link works too, like the paste', (p => !!p && p.shape === 'square')(W.parse(q('3q1_4s_21a_32g.png'))));
        // ---- 2. over the limit ----
        const W2 = world(o), lim = ['99q1_4s_21a', '399q1_4s_21a', '20s2_6s_2'];
        const r2 = lim.map(n => W2.parse(q(n)));
        check('over the studio limit (99q1_4s_21a, 399q1_4s_21a, 20s2_6s_2): null, sigParseFile is never called', r2.every(x => x === null) && W2.calls.parse === 0, W2.calls.parse + ' ' + JSON.stringify(r2));
        check('a limit refusal is a console warning only, no throw', W2.warns.length === 3 && W2.warns.every(w => /^\[form\] paste: link: tooBig/.test(w)), W2.warns.join('|'));
        // ---- 3. invalid ----
        const W3 = world(o), junk = ['hallo welt', '', '3q1_4s_zz', '3q1_5s_21a', '2q1_4r_zz', '<script>alert(1)</script>', '3q1_4s_21a_32g_99z', '../../x', 'a'.repeat(600)];
        let threw = false, r3 = [];
        try { r3 = junk.map(n => W3.parse(q(n))); } catch (e) { threw = true; }
        check('an invalid name or foreign text: null, no throw, the catalog rejection stays empty (the page starts as before)', !threw && r3.every(x => x === null) && W3.rejection() === null, JSON.stringify(r3));
        check('every refusal warns in the console, with the prefix [form]', W3.warns.length === junk.length && W3.warns.every(w => w.indexOf('[form]') === 0), W3.warns.length + '');
        check('a valid name warns nothing', (w => { w.parse(q('3q1_4s_21a_32g')); return w.warns.length === 0; })(world(o)));
        // ---- 4. no api, ?v=2, no ?form ----
        const W4 = world(Object.assign({}, o, { noApi: true }));
        let e4 = null, v4; try { v4 = W4.parse(q('3q1_4s_21a_32g')); } catch (e) { e4 = e; }
        check('without window.formUrlPattern: ?form= gives null, no error, no rejection', e4 === null && v4 === null && W4.rejection() === null);
        const v2 = '?v=2&shape=square&ordnung=3&lage=1&group=' + encodeURIComponent('4*') + '&lines=21a,32g';
        const pv = world(o).parse(v2), pv0 = world(Object.assign({}, o, { noApi: true })).parse(v2);
        check('?v=2 is unchanged: a pattern with its transport (also without the api), no connections field', !!pv && pv.shape === 'square' && pv.spec.ordnung === 3 && pv.connections === undefined && JSON.stringify(pv) === JSON.stringify(pv0));
        check('no query, an unknown query, the old format: null as before', (w => w.parse('') === null && w.parse('?x=1') === null && w.parse('?orbitIds=1') === null && w.rejection() && w.rejection().code === 'version')(world(o)));
        // ---- 5. source ----
        const SRC = o.sketch || SLICE, lines = SRC.split('\n').filter(l => /params\.has\('form'\)/.test(l));
        check('sketch.js: exactly one line reads params.has(\'form\'), directly before params.has(\'v\'), through window.formUrlPattern', lines.length === 1 && /typeof window\.formUrlPattern === 'function' \? window\.formUrlPattern\(params\.get\('form'\)\) : null;$/.test(lines[0]) && SRC.indexOf(lines[0]) + lines[0].length + 1 === SRC.indexOf("    if (params.has('v')) return parseCatalogUrlV2(params);"));
        const UIS = o.ui || read('ui-open-file.js');
        check('ui-open-file.js: the paste and the link build through ONE function (buildFormPattern), the gate before sigParseFile', (UIS.match(/buildFormPattern\(/g) || []).length === 3 && UIS.indexOf('validateGridSpec({ shape: cand.shape') < UIS.indexOf('sigParseFile(cand.name)') && /root\.formUrlPattern = formUrlPattern;/.test(UIS));
    } catch (e) { check('the suite itself ran', false, e && e.stack); }
    return res;
}

let failures = 0, checks = 0;
const real = suite({});
console.log('== the real files ==');
for (const r of real) { checks++; if (!r.ok) failures++; console.log((r.ok ? 'PASS' : 'FAIL') + '  ' + r.name + (r.ok && !/^every|chiral/.test(r.name) ? '' : '  [' + (r.detail || '') + ']').replace(/\[\s*\]/, '')); }

console.log('\n== sabotage: each class must turn the suite red ==');
const UI0 = read('ui-open-file.js');
const rep = (t, a, b) => { if (t.split(a).length !== 2) throw new Error('sabotage text not found once: ' + a.slice(0, 50)); return t.replace(a, () => b); };
const SAB = [
    ['the studio limit is skipped', { ui: rep(UI0, "if (!gate.ok) return bad('tooBig', gate.error);", '') }, /studio limit|refusal/],
    ['an invalid name still gives a pattern', { ui: rep(UI0, "if (!b.ok) { formWarn('link: ' + b.code + (b.detail ? ': ' + String(b.detail).slice(0, 200) : '')); return null; }", '') }, /invalid name|studio limit|every refusal/],
    ['the rotation form is built by the transport path (wrong hand)', { ui: rep(UI0, "connections: r.connections.map(function (c) { return [c[0], c[1]]; }) };", "connections: S_T(r) };").replace('function formUrlPattern', "function S_T(r) { return transportConnectionsV2({ spec: r.grid, shape: r.grid.shape, keys: r.form.lines.map(function (l) { return l.key; }) }); }\n    function formUrlPattern") }, /every single|chiral/],
    ['a warning is missing', { ui: rep(UI0, "if (!cand) { formWarn('link: not a form name'); return null; }", 'if (!cand) return null;') }, /warns|every refusal/],
    ['the rotation mode is lost', { ui: rep(UI0, "symmetryMode: 'rotation6', group: mainGroupSpec(r.grid.shape).name, connections", "symmetryMode: 'rotation_reflection6', group: mainGroupSpec(r.grid.shape).name, connections") }, /every single|complete/],
    ['sketch.js has no guard for a missing api', { sketch: rep(SLICE, "typeof window.formUrlPattern === 'function' ? window.formUrlPattern(params.get('form')) : null", 'window.formUrlPattern(params.get(\'form\'))') }, /without window\.formUrlPattern/],
    ['the line of ?form= comes after ?v=', { sketch: (t => { const L = "    if (params.has('form')) return typeof window.formUrlPattern === 'function' ? window.formUrlPattern(params.get('form')) : null;\n", V = "    if (params.has('v')) return parseCatalogUrlV2(params);\n"; return rep(rep(t, L, ''), V, V + L); })(SLICE) }, /sketch\.js: exactly one line/],
    ['the api is not exported', { ui: rep(UI0, 'root.formUrlPattern = formUrlPattern;', '') }, /every single|complete/],
];
for (const [name, o, re] of SAB) {
    let red;
    try { red = suite(o).filter(r => !r.ok); } catch (e) { red = [{ name: 'throw ' + e.message }]; }
    const ok = red.length > 0 && red.some(r => re.test(r.name));
    checks++; if (!ok) failures++;
    console.log((ok ? 'PASS' : 'FAIL') + '  sabotage: ' + name + '  [red: ' + red.map(r => r.name.slice(0, 40)).join(' | ').slice(0, 120) + ']');
}
console.log('\n' + (checks - failures) + '/' + checks + ' checks passed');
process.exit(failures ? 1 : 0);
