/*
 * tools/ui/test-export-name-gate.js - task 299 (B1 of the overall review): the name field of the Download dialog must not hand a text to sigParseFile
 * that is over the studio limit. The REAL ui-export.js and ui-open-file.js (window.formGate) and the real core files in ONE vm world; sigParseFile is a SPY:
 * a text over the limit is answered by the spy itself ({ ok: false }) so a missing gate shows as a counted call, never as a frozen test.
 *   1. no parser call for order 99, 20s2_6s_2, 16s2_6s_2 (typing and the stored name when the dialog opens), and each one takes < 50 ms;
 *   2. valid forms and texts that are no head behave as before (the stale hint, the parser is reached only for forms inside the limit);
 *   3. window.formGate missing: the field counts as "no file form" (no parse, no hint, no crash);
 *   4. window.formGate itself (head, limit, non-strings).
 *   SABOTAGE=1 node tools/ui/test-export-name-gate.js  runs the same checks with the gate cut out of ui-export.js: it must FAIL (exit 1).
 *   node tools/ui/test-export-name-gate.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..', '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
let failures = 0, checks = 0;
const check = (name, ok, detail) => { checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); };
process.on('uncaughtException', e => { console.log('FAIL  the test run itself crashed: ' + (e && e.stack)); process.exit(1); });
const i18n = require('../../ui-i18n.js'), dict = i18n.DICT;
const SABOTAGE = process.env.SABOTAGE === '1';
const GOOD = '3q1_4s_21a_32g';
const BIG = ['99q1_4s_21a', '20s2_6s_2', '16s2_6s_2', '399q1_4s_21a'];

function makeEl(id) {
    const attrs = {}, handlers = {};
    return { id, value: '', textContent: '', classList: { _c: new Set(), contains(c) { return this._c.has(c); }, add(c) { this._c.add(c); }, remove(c) { this._c.delete(c); } },
        setAttribute(k, v) { attrs[k] = String(v); }, getAttribute(k) { return k in attrs ? attrs[k] : null; }, removeAttribute(k) { delete attrs[k]; }, hasAttribute(k) { return k in attrs; },
        addEventListener(t, f) { (handlers[t] = handlers[t] || []).push(f); }, dispatchEvent(ev) { (handlers[ev.type] || []).forEach(f => f(ev)); return true; }, _attrs: attrs };
}
function world(o) {
    o = o || {};
    const calls = { parse: [] };
    const els = { 'export-name': makeEl('export-name'), 'export-name-from-pattern': makeEl('export-name-from-pattern'), 'export-signature-note': makeEl('export-signature-note'), 'export-signature-explain': makeEl('export-signature-explain'), 'export-signature-more': makeEl('export-signature-more'), 'export-overlay': makeEl('export-overlay') };
    const observers = [];
    const sb = { console, Math, Number, Object, Error, Set, Map, WeakMap, JSON, String, Array, Infinity, NaN, parseInt, Event: function (type, o) { this.type = type; Object.assign(this, o); },
        MutationObserver: function (cb) { observers.push(cb); this.observe = () => {}; }, document: { getElementById: id => els[id] || null, activeElement: null }, radians: d => d * Math.PI / 180, degrees: r => r * 180 / Math.PI, cos: Math.cos, sin: Math.sin, sqrt: Math.sqrt, atan2: Math.atan2, PI: Math.PI, abs: Math.abs,
        dist: (a, b, c, d) => Math.hypot(c - a, d - b) };
    sb.window = { uiI18n: i18n, sessionWriter: { markDirty() {} } };
    sb.UI = { t: (k, p) => i18n.t(k, p), onSync: () => {} };
    sb.document.addEventListener = () => {}; sb.document.querySelector = () => null;
    vm.createContext(sb);
    for (const f of ['core/forms.js', 'core/symmetry.js', 'core/orbits.js', 'core/catalog.js', 'core/signature.js', 'core/export.js']) vm.runInContext(read(f), sb, { filename: f });
    vm.runInContext("let exportName = ''; let connections = []; let additionalLayers = []; let symmetryMode = 'rotation_reflection6'; let altNetSeed = null; let baseNetTransform = null; let currentShape = 'square'; let nodeCount = 4; let gridSpec = { shape: 'square', ordnung: 3, lage: 1 }; let netTransformNow = () => baseNetTransform;", sb);
    // the spy: a text over the studio limit never reaches the real parser (the spy answers); everything else runs through
    const real = sb.sigParseFile;
    sb.sigParseFile = name => { calls.parse.push(name); return BIG.some(b => String(name).indexOf(b) === 0) ? { ok: false, reason: 'spy' } : real(name); };
    if (!o.noGate) {
        sb.window.UI = { t: (k, p) => i18n.t(k, p), notify() { return {}; }, notifyClear() {} };
        vm.runInContext(read('ui-open-file.js'), sb, { filename: 'ui-open-file.js' });
    }
    let code = read('ui-export.js');
    if (SABOTAGE) code = code.replace("typeof window.formGate === 'function' && window.formGate(field) && ", '');
    vm.runInContext(code, sb, { filename: 'ui-export.js' });
    const input = els['export-name'], note = els['export-signature-note'], overlay = els['export-overlay'];
    const type = text => { input.value = text; vm.runInContext('exportName = ' + JSON.stringify(text), sb); const t0 = process.hrtime.bigint(); input.dispatchEvent({ type: 'input' }); return Number(process.hrtime.bigint() - t0) / 1e6; };
    const openDialog = (stored) => { vm.runInContext('exportName = ' + JSON.stringify(stored), sb); overlay.classList.add('hidden'); const t0 = process.hrtime.bigint(); overlay.classList.remove('hidden'); observers.forEach(f => f()); return Number(process.hrtime.bigint() - t0) / 1e6; };
    return { sb, calls, input, note, type, openDialog, stale: () => note.textContent.includes(dict['export.sig.stale'].de) };
}

console.log('== 1. over the studio limit: no parser call, no blocking ==');
for (const name of BIG) {
    const w = world(), ms = w.type(name);
    check('typing "' + name + '": no sigParseFile call, ' + ms.toFixed(1) + ' ms (< 50), no stale hint', w.calls.parse.length === 0 && ms < 50 && !w.stale(), w.calls.parse.length);
    const w2 = world(), ms2 = w2.openDialog(name);
    check('the stored name "' + name + '" when the dialog opens: no call, ' + ms2.toFixed(1) + ' ms (< 50)', w2.calls.parse.length === 0 && ms2 < 50, w2.calls.parse.length);
}
{
    const w = world(), long = ('99q1_4s_21a_' + '32g_'.repeat(15)).slice(0, 80), ms = w.openDialog(long);
    check('a stored name of 80 characters over the limit: no call, < 50 ms', w.calls.parse.length === 0 && ms < 50, ms.toFixed(1));
}

console.log('\n== 2. valid forms and other texts as before ==');
{
    const w = world(); w.type(GOOD);
    check('a valid form is parsed (the parser is reached) and, with no pattern, gets the stale hint exactly as before', w.calls.parse.includes(GOOD) && w.stale());
    for (const t of ['6d1_3s_21a', '2s1_3s_21a']) { const w3 = world(); w3.type(t); check('a form inside the limit "' + t + '" reaches the parser', w3.calls.parse.includes(t)); }
    for (const t of ['Hallo', 'mein_bild', 'q1_4s_21a', '0q1_4s_21a', '3x1_4s_21a', '3q3_4s_21a', '3q1_5s_21a', '1000q1_4s_21a', '']) {
        const w4 = world(); w4.type(t);
        check('"' + t + '" is no head: not parsed, no hint', w4.calls.parse.length === 0 && !w4.stale());
    }
    const w5 = world(); w5.type(GOOD + 'x');
    check('a head inside the limit with a bad tail still reaches the parser (rejected there) and gives no hint', w5.calls.parse.length >= 1 && !w5.stale());
    const w6 = world(); w6.openDialog(GOOD);
    check('the stored valid name when the dialog opens: parsed, hint as before', w6.calls.parse.includes(GOOD) && w6.stale());
}

console.log('\n== 3. window.formGate missing ==');
{
    const w = world({ noGate: true });
    check('the world has no window.formGate', typeof w.sb.window.formGate === 'undefined');
    w.type(GOOD); w.type('99q1_4s_21a'); w.openDialog(GOOD);
    check('a field of any kind: nothing parsed, no hint, no crash', w.calls.parse.length === 0 && !w.stale(), w.calls.parse.length);
}

console.log('\n== 4. window.formGate itself ==');
{
    const w = world(), g = w.sb.window.formGate;
    check('it is a function', typeof g === 'function');
    check('inside the limit: true', g(GOOD) === true && g('6d1_3s_21a') === true && g('3q1_4r_21a_32g') === true);
    check('over the limit: false (99, 20s, 16s, 399)', BIG.every(b => g(b) === false));
    check('no head / non-strings: false', [GOOD.slice(1), '', 'abc', 12, null, undefined, {}, ' ' + GOOD].every(x => g(x) === false));
}

console.log('\n' + (checks - failures) + '/' + checks + ' checks passed');
console.log(failures ? 'FAIL' : 'PASS');
process.exit(failures ? 1 : 0);
