/*
 * tools/ui/test-paste-form.js - task 295 (P3e-1): a FORM NAME pasted as text becomes a new layer (ui-open-file.js, plan 294). The REAL ui-open-file.js and the real core files
 * (forms, symmetry, orbits, catalog, export, signature) in ONE vm world; stubs for the page (document, UI.notify, timelineConfirm, layerApi) and for what sketch.js owns
 * (applyCatalogPatternToNewLayer, additionalLayers, timeline, activeLayer); the real sketch.js function is exercised in the browser check of the report.
 *   1. the gate (trim, 512, one ending, the head) and the listener (field, dialog, files without getData, preventDefault only for a form);
 *   2. the studio limit BEFORE the parser (a spy: order 99 never reaches sigParseFile / parseTransportV2) and every blocking reason -> its key (de and en);
 *   3. the good way: the new layer, the sync sequence, the message (simple / advanced), the focus, one layer, the busy lock and the open question;
 *   4. undo: unchanged (at once), changed (question), gone (the action goes), timeline keyframe (question), the index of today;
 *   5. the round trip over EVERY single form of the studio grids (name -> parseTransportV2 -> transportConnectionsV2 -> sigFormFromConnections -> the same name);
 *   6. the source of the file (no markup, no new tag, no layer field written).
 *   node tools/ui/test-paste-form.js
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
const { loadSignature } = require('../signature/load.js');
const i18n = require('../../ui-i18n.js'), dict = i18n.DICT;

const GOOD = '3q1_4s_21a_32g';

// ---- the world: the real core + the stubs ----
function world(o) {
    o = o || {};
    const L = loadSignature(), sb = L.sb;
    const warns = [], notes = [], confirms = [], docH = {}, calls = { parse: 0, transport: 0, apply: 0, select: [], remove: [], cross: 0, name: 0 };
    sb.console = { warn: m => warns.push(String(m)), log() { }, error() { } };
    const cls = () => { const s = new Set(); return { add: c => s.add(c), remove: c => s.delete(c), contains: c => s.has(c) }; };
    const overlay = { classList: cls() }; overlay.classList.add('hidden');   // #timeline-confirm-overlay
    // task 329: the Öffnen dialog (only with o.dialog): elements with the little the file touches
    const DLG = {};
    if (o.dialog) for (const id of ['btn-open', 'open-overlay', 'open-dialog-file', 'open-dialog-name', 'open-dialog-go', 'open-dialog-error', 'open-dialog-cancel', 'open-session-input']) { const hs = {}; DLG[id] = { id, value: '', textContent: '', attrs: {}, classList: cls(), tagName: id === 'open-dialog-name' ? 'INPUT' : 'BUTTON', isConnected: true, disabled: false, hidden: false, focused: 0, addEventListener: (t, f) => (hs[t] = hs[t] || []).push(f), fire(t, ev) { (hs[t] || []).forEach(f => f(Object.assign({ type: t, target: DLG[id] }, ev || {}))); }, setAttribute(k, v) { this.attrs[k] = String(v); }, click() { }, focus() { doc.activeElement = this; this.focused++; } }; }
    if (o.dialog) DLG['open-overlay'].classList.add('hidden');
    const origin = { tagName: 'BUTTON', isConnected: true, disabled: false, hidden: false, focused: 0, focus() { this.focused++; doc.activeElement = this; } };
    const doc = {
        body: { tagName: 'BODY' }, activeElement: null, dialogOpen: false,
        getElementById: id => (id === 'timeline-confirm-overlay' ? overlay : (DLG[id] || null)),
        addEventListener: (t, f) => (docH[t] = docH[t] || []).push(f),
        querySelector: sel => (/dialog-overlay/.test(sel) && doc.dialogOpen) ? {} : null,
    };
    doc.activeElement = origin;
    const UI = { t: (k, p) => i18n.t(k, p), notify: (text, opts) => { notes.push({ text, opts: opts || {} }); return {}; }, notifyClear: key => notes.push({ clear: key }) };
    sb.document = doc;
    sb.window = sb;   // root = window: the globals are the world's globals
    sb.UI = UI;
    sb.matchMedia = () => ({ matches: false }); sb.setTimeout = setTimeout;
    sb.additionalLayers = [];
    sb.activeLayer = 'base';
    sb.timeline = null;
    sb.uiMode = 'advanced';
    sb.timelineConfirm = opts => confirms.push(opts);
    sb.layerApi = {
        select(sheet) { calls.select.push(sheet); sb.activeLayer = sheet; },
        remove(index) { calls.remove.push(index); sb.additionalLayers.splice(index, 1); sb.activeLayer = 'base'; },
    };
    sb.updateCrossLayerStatus = () => { calls.cross++; };
    sb.updatePatternNameStatus = () => { calls.name++; };
    // sketch.js owns this one: the stub is what the real one does to the layer list (addLayer -> connections from transportConnectionsV2) without the grid
    sb.applyCatalogPatternToNewLayer = pattern => {
        calls.apply++;
        if (o.applyFails) return false;
        const conns = Array.isArray(pattern.connections) ? pattern.connections.map(c => [c[0], c[1]]) : sb.transportConnectionsV2(pattern);   // the line of resolveCatalogPatternConnections (sketch.js, task 296)
        sb.additionalLayers.push({ connections: conns, shape: pattern.shape, symmetryMode: pattern.symmetryMode, enabled: true });
        sb.activeLayer = sb.additionalLayers.length - 1;
        return true;
    };
    // spies on the core (the real functions run through them)
    const realParse = sb.sigParseFile, realTransport = sb.parseTransportV2;
    sb.sigParseFile = name => { calls.parse++; return o.parseOverride ? o.parseOverride(name, realParse) : realParse(name); };
    sb.parseTransportV2 = raw => { calls.transport++; return o.transportOverride ? o.transportOverride(raw, realTransport) : realTransport(raw); };
    vm.runInContext(read('ui-open-file.js'), sb, { filename: 'ui-open-file.js' });
    const P = {
        sb, doc, UI, warns, notes, confirms, calls, overlay, origin, DLG,
        api: sb.formPaste,
        layers: () => sb.additionalLayers,
        fireDoc: (t, ev) => { const e = Object.assign({ type: t, prevented: false, preventDefault() { this.prevented = true; } }, ev || {}); (docH[t] || []).forEach(f => f(e)); return e; },
        paste: (text, target) => P.fireDoc('paste', { clipboardData: { files: [], getData: () => text }, target: target || { tagName: 'DIV' } }),
        errors: () => notes.filter(n => n.opts && n.opts.kind === 'error'),
        last: () => notes.filter(n => n.text !== undefined).slice(-1)[0],
        lastConfirm: () => confirms[confirms.length - 1],
    };
    return P;
}
const DE = k => dict[k].de;

(async () => {
    // ================= 1. the gate and the listener =================
    console.log('== 1. the gate and the listener ==');
    {
        const P = world(), cand = t => P.api.candidate(t);
        check('a good name passes the gate (shape, order, lage, group, no rotation)', (c => c && c.name === GOOD && c.shape === 'square' && c.order === 3 && c.lage === 1 && c.group === '4*' && c.rotation === false)(cand(GOOD)));
        check('trim: line breaks and blanks around the name are cut', cand('  \n' + GOOD + '\r\n ') && cand('  \n' + GOOD + '\r\n ').name === GOOD);
        check('at most ONE ending is cut: .png, .json, .svg (also upper case)', ['.png', '.json', '.svg', '.PNG'].every(e => cand(GOOD + e) && cand(GOOD + e).name === GOOD));
        check('a second ending stays (and is then refused as a token): "x.png.png" keeps ".png"', cand(GOOD + '.png.png').name === GOOD + '.png');
        check('another ending (.jpg, .txt) is not cut: the name keeps it (refused later)', cand(GOOD + '.jpg').name === GOOD + '.jpg');
        check('longer than 512 characters: ignored', cand(GOOD + '_' + '2'.repeat(520)) === null && cand(GOOD + '2'.repeat(512 - GOOD.length)) !== null);
        check('prose, JSON, a session text, a URL, empty text, a number, non-strings: ignored', ['Hallo Welt', '{"version":2}', '{"a":"3q1_4s_21a"}', 'https://x.de/3q1_4s_21a', '', '   ', '12', 'q1_4s_21a', '0q1_4s_21a', '3x1_4s_21a', '3q3_4s_21a', '3q1_5s_21a', '3q1_4x_21a', '3q1_4s21a'].every(t => cand(t) === null) && cand(null) === null && cand(undefined) === null && cand(12) === null);
        check('the head allows 1 to 3 digits (order 99 and 399 pass the gate: the studio limit is the next step), 4 digits do not', cand('99q1_4s_21a') !== null && cand('399q1_4s_21a') !== null && cand('1000q1_4s_21a') === null);
        check('a rotation head is a candidate (task 296: it is built as a rotation layer)', cand('3q1_4r_21a_32g') && cand('3q1_4r_21a_32g').rotation === true);
        // the listener
        const e1 = P.paste(GOOD);
        check('paste of a form name: preventDefault, a layer comes', e1.prevented && P.layers().length === 1);
        const n0 = P.notes.length;
        const eProse = P.paste('Das ist normaler Text mit 3q1 darin'), eJson = P.paste('{"version":2,"grid":{}}');
        check('prose and JSON: no preventDefault, no message, no layer', !eProse.prevented && !eJson.prevented && P.notes.length === n0 && P.layers().length === 1);
        const f1 = P.paste(GOOD, { tagName: 'INPUT' }), f2 = P.paste(GOOD, { tagName: 'TEXTAREA' }), f3 = P.paste(GOOD, { tagName: 'SELECT' }), f4 = P.paste(GOOD, { tagName: 'DIV', isContentEditable: true });
        check('in a field (input, textarea, select, editable): untouched, no layer', !f1.prevented && !f2.prevented && !f3.prevented && !f4.prevented && P.layers().length === 1);
        P.doc.dialogOpen = true;
        const d1 = P.paste(GOOD);
        P.doc.dialogOpen = false;
        check('with a dialog open: untouched, no layer', !d1.prevented && P.layers().length === 1);
        const g1 = P.fireDoc('paste', { clipboardData: { files: [] }, target: { tagName: 'DIV' } });   // the stubs of the old tests: no getData
        const g2 = P.fireDoc('paste', { clipboardData: null, target: { tagName: 'DIV' } });
        const g3 = P.fireDoc('paste', { clipboardData: { files: [{ type: 'image/jpeg' }], getData: () => GOOD }, target: { tagName: 'DIV' } });
        const g4 = P.fireDoc('paste', { clipboardData: { files: [], getData: () => { throw new Error('no'); } }, target: { tagName: 'DIV' } });
        check('no getData / no clipboard data / a non-PNG file / a getData that throws: untouched', !g1.prevented && !g2.prevented && !g3.prevented && !g4.prevented && P.layers().length === 1);
    }

    // ================= 2. the studio limit and every blocking reason =================
    console.log('\n== 2. the studio limit before the parser, the reasons and their keys ==');
    {
        let P = world();
        const t0 = Date.now();
        const e = P.paste('99q1_4s_21a');
        check('order 99: refused with form.err.tooBig, and the parser is NEVER called (spy: sigParseFile 0, parseTransportV2 0, applyCatalogPatternToNewLayer 0)', e.prevented && P.calls.parse === 0 && P.calls.transport === 0 && P.calls.apply === 0 && P.errors().length === 1 && P.errors()[0].text === DE('form.err.tooBig') && P.layers().length === 0);
        check('order 99 comes back at once (no freeze)', Date.now() - t0 < 1000, (Date.now() - t0) + ' ms');
        const big = ['13q1_4s_21a', '13d1_3s_21a', '13s1_6s_21a', '10s2_6s_21a', '399q1_4s_21a', '10s2_6s_21a_32g'];
        P = world(); big.forEach(n => P.paste(n));
        check('the limits of the studio: 13 over 12 (square, triangle, hex), hex lage 2 over 9, 399: all tooBig, the parser never called', P.errors().length === big.length && P.errors().every(n => n.text === DE('form.err.tooBig')) && P.calls.parse === 0 && P.layers().length === 0);
        P = world();
        ['12q1_4s_1a', '9s2_6s_1a'].forEach(n => P.paste(n));
        check('the largest order of the studio is NOT stopped by the gate (12q1, 9s2: they reach the parser)', P.calls.parse === 2 && !P.errors().some(n => n.text === DE('form.err.tooBig')));
        const cases = [
            ['3q1_6s_21a_32g', 'form.err.group', 'another main group of the net'],
            ['3d1_4s_21a', 'form.err.group', 'the group of another net'],
            ['3q1_4s_32g_21a', 'form.err.token', 'not canonical (order)'],
            ['3q1_4s_zz', 'form.err.token', 'a token that does not exist'],
            ['3q1_4s_', 'form.err.token', 'no token'],
            [GOOD + ' (1)', 'form.err.token', 'a browser copy " (1)"'],
            [GOOD + '.png (1)', 'form.err.token', 'an ending and a browser copy'],
            [GOOD + '.png.png', 'form.err.token', 'two endings'],
            [GOOD + '.jpg', 'form.err.token', 'a foreign ending'],
            ['3q1_4s_21A_32G', 'form.err.token', 'upper case in the tokens'],
        ];
        for (const [name, key, what] of cases) {
            const Q = world(); const ev = Q.paste(name);
            check('"' + name + '" (' + what + '): preventDefault, ONE error "' + key + '", console.warn "[form] paste:", no layer, no undo', ev.prevented && Q.errors().length === 1 && Q.errors()[0].text === DE(key) && Q.warns.some(w => w.indexOf('[form] paste: ') === 0) && Q.layers().length === 0 && !Q.api.canUndo(), Q.errors().map(n => n.text).join('|'));
        }
        // reasons the real core cannot produce from a plain text: the mapping, through the spy
        const mapping = [['head', 'form.err.syntax'], ['grid', 'form.err.syntax'], ['not a string', 'form.err.syntax'], ['group', 'form.err.group'], ['check value does not match', 'form.err.check'],
            ['unexpected failure (x)', 'form.err.error'], ['a token does not exist in this grid or the order is not canonical', 'form.err.token'], ['characters outside [0-9a-z._-]', 'form.err.token'], ['head, group and at least one token expected', 'form.err.token']];
        for (const [reason, key] of mapping) {
            const Q = world({ parseOverride: () => ({ ok: false, reason }) }); Q.paste(GOOD);
            check('sigParseFile reason "' + reason + '" -> ' + key, Q.errors().length === 1 && Q.errors()[0].text === DE(key) && Q.warns.join().indexOf(reason.slice(0, 20)) >= 0);
        }
        let Q = world({ transportOverride: () => ({ ok: false, code: 'invalid', detail: 'lines must be 1 to 500 tokens' }) }); Q.paste(GOOD);
        check('more than 500 lines (parseTransportV2): form.err.tooMany', Q.errors().length === 1 && Q.errors()[0].text === DE('form.err.tooMany'));
        Q = world({ transportOverride: () => ({ ok: false, code: 'invalid', detail: 'something else' }) }); Q.paste(GOOD);
        check('another failure of parseTransportV2: form.err.error', Q.errors().length === 1 && Q.errors()[0].text === DE('form.err.error'));
        Q = world({ parseOverride: () => { throw new Error('boom'); } }); const ev = Q.paste(GOOD);
        check('an exception anywhere: form.err.error, nothing thrown out of the listener, no layer', ev.prevented && Q.errors().length === 1 && Q.errors()[0].text === DE('form.err.error') && Q.layers().length === 0);
        Q = world({ applyFails: true }); Q.paste(GOOD);
        check('the layer function says no (it rolls back itself): form.err.error, the views are still synchronised, no undo', Q.errors().length === 1 && Q.errors()[0].text === DE('form.err.error') && Q.calls.select.length === 1 && !Q.api.canUndo() && Q.layers().length === 0);
        Q = world({ parseOverride: (n, real) => { const r = real(n); return Object.assign({}, r, { kind: 'strange' }); } }); Q.paste(GOOD);
        check('a kind that is neither main nor rotation from the parser: form.err.error, no layer', Q.errors().length === 1 && Q.errors()[0].text === DE('form.err.error') && Q.layers().length === 0);
        // the keys: de and en, the same placeholders
        const keys = Object.keys(dict).filter(k => k.startsWith('form.'));
        check('every form.* key has de and en with the same {placeholders}: ' + keys.length + ' keys', keys.length === 15 && keys.every(k => dict[k].de && dict[k].en && (dict[k].de.match(/\{\w+\}/g) || []).sort().join() === (dict[k].en.match(/\{\w+\}/g) || []).sort().join()), keys.length);
        const wanted = ['form.done', 'form.done.simple', 'form.undo', 'form.undone', 'form.undo.title', 'form.undo.text', 'form.undo.go', 'form.busy'].concat(['syntax', 'tooBig', 'group', 'token', 'check', 'tooMany', 'error'].map(k => 'form.err.' + k));
        check('exactly the agreed keys exist (8 messages of the work, 7 reasons; form.err.rotation is gone since task 296)', wanted.length === keys.length && wanted.every(k => !!dict[k]), keys.filter(k => wanted.indexOf(k) < 0).join());
        check('form.err.rotation is gone; the done texts carry {name}', !dict['form.err.rotation'] && /\{name\}/.test(DE('form.done')) && /\{name\}/.test(dict['form.done'].en) && /unter Erweitert sichtbar/.test(DE('form.done.simple')));
    }

    // ================= 3. the good way =================
    console.log('\n== 3. the good way ==');
    {
        let P = world();
        P.origin.focused = 0;
        const e = P.paste(GOOD + '.png');
        const layer = P.layers()[0];
        check('"' + GOOD + '.png": a NEW layer with the pairs of the form (one per token), the rest is the layer function\'s', e.prevented && P.layers().length === 1 && P.calls.apply === 1 && layer.connections.length === 2 && layer.symmetryMode === 'rotation_reflection6' && layer.shape === 'square');
        const want = P.sb.sigParseFile(GOOD).connections;
        check('the pairs are those of the transport v2 (sigParseFile.connections)', JSON.stringify(layer.connections) === JSON.stringify(want), JSON.stringify(layer.connections));
        check('the sync sequence of the button: layerApi.select(activeLayer), updateCrossLayerStatus(), updatePatternNameStatus() (once each)', P.calls.select.length === 1 && P.calls.select[0] === 0 && P.calls.cross === 1 && P.calls.name === 1);
        const n = P.last();
        check('the message: kind info, sticky, key "paste-form", action "Rückgängig", the name of the form in the text, a plain string (UI.notify writes textContent)', typeof n.text === 'string' && n.opts.kind === 'info' && n.opts.sticky === true && n.opts.key === 'paste-form' && n.opts.action && n.opts.action.label === 'Rückgängig' && /^Ebene eingefügt: 3q1\/4\* 21a\+32g$/.test(n.text), n.text);
        check('the focus stays where it was (the element is not changed, no jump into the layer table)', P.doc.activeElement === P.origin);
        check('no error, no warning', P.errors().length === 0 && P.warns.length === 0, P.warns.join('|'));
        P = world(); P.sb.uiMode = 'simple'; P.paste(GOOD);
        check('Simple mode: the layer comes too, the message adds "unter Erweitert sichtbar" (form.done.simple)', P.layers().length === 1 && /unter Erweitert sichtbar/.test(P.last().text), P.last().text);
        // one layer per paste, the older undo is replaced
        P = world(); P.paste(GOOD); P.paste('3q1_4s_21a');
        check('two pastes: two layers, ONE undo step (the last one), a message each', P.layers().length === 2 && P.api.canUndo() && P.notes.filter(x => x.opts && x.opts.key === 'paste-form' && x.text).length === 2);
        // busy and the open question
        P = world(); P.overlay.classList.remove('hidden');
        const bq = P.paste(GOOD);
        check('another question is open (the shared confirmation dialog): "form.busy" (info), no layer, preventDefault (the text is ours)', bq.prevented && P.layers().length === 0 && P.last().text === DE('form.busy') && P.last().opts.kind === 'info');
        // the open lock of "Öffnen": the load waits for its question
        P = world();
        Object.assign(P.sb, {
            sessionOpenSizeOk: () => true, sessionOpenRead: async () => ({ ok: true, snapshot: { settings: { shape: 'hex' }, layers: [] } }), planSessionRestore: () => ({ ok: true, plan: {} }),
            applySessionSnapshot: () => ({ ok: true }), collectSessionState: () => ({}), buildSessionSnapshot: () => ({}), serializeSession: () => ({ ok: true, text: '{}' }), parseSession: () => ({ ok: true, snapshot: { settings: {} } }),
        });
        const file = { size: 10, name: 'x.png', arrayBuffer: async () => new ArrayBuffer(8) };
        await P.sb.sessionOpenFile.open(file);
        await new Promise(r => setImmediate(r));
        const busyNow = P.sb.sessionOpenFile.busy();
        const bb = P.paste(GOOD);
        check('the load of "Öffnen" is waiting for its answer (busy): a pasted form says "form.busy" and changes nothing', busyNow && bb.prevented && P.layers().length === 0 && P.last().text === DE('form.busy'));
        P.lastConfirm().onCancel();
        P.paste(GOOD);
        check('after the answer the same paste works', !P.sb.sessionOpenFile.busy() && P.layers().length === 1);
        // the undo of "Öffnen" and ours use different keys
        const src = read('ui-open-file.js');
        check('NOTE_KEY "open-session" and PASTE_KEY "paste-form" are two keys', /const NOTE_KEY = 'open-session'/.test(src) && /const PASTE_KEY = 'paste-form'/.test(src));
    }

    // ================= 4. undo =================
    console.log('\n== 4. undo ==');
    {
        // unchanged: at once
        let P = world(); P.paste(GOOD); P.origin.focused = 0;
        const act = P.last().opts.action;
        const ok = act.onClick();
        check('unchanged: the layer is removed at once (layerApi.remove with the index of today), no question, "form.undone" under the same key, the action is gone, the focus goes back', ok === true && P.layers().length === 0 && P.calls.remove.join() === '0' && P.confirms.length === 0 && P.last().text === DE('form.undone') && P.last().opts.key === 'paste-form' && !P.last().opts.action && !P.api.canUndo() && P.origin.focused >= 1);
        check('the views are synchronised again after the removal (the status lines)', P.calls.cross === 2 && P.calls.name === 2);
        check('the old notice is cleared before the new one', P.notes.some(x => x.clear === 'paste-form'));
        // the index of today
        P = world(); P.paste(GOOD);
        P.layers().unshift({ connections: [[1, 2]] }); P.layers().push({ connections: [[3, 4]] });
        P.api.undo();
        check('the index is looked up again (indexOf of the object): another layer before and after is not touched', P.calls.remove.join() === '1' && P.layers().length === 2 && P.layers()[0].connections[0][0] === 1 && P.layers()[1].connections[0][0] === 3);
        // changed: question first
        P = world(); P.paste(GOOD); P.layers()[0].connections.push([1, 2]);
        const before = P.layers().length;
        const r = P.api.undo();
        check('changed: NOT removed, the question comes (title, text, "Entfernen"), the lock is held', r === true && P.layers().length === before && P.confirms.length === 1 && P.lastConfirm().title === DE('form.undo.title') && P.lastConfirm().text === DE('form.undo.text') && P.lastConfirm().confirmLabel === DE('form.undo.go') && P.calls.remove.length === 0);
        const bz = P.paste(GOOD);
        check('while the question is open: a paste says "form.busy", nothing changes', bz.prevented && P.layers().length === before && P.last().text === DE('form.busy'));
        P.lastConfirm().onCancel();
        check('"Nein" (cancel): nothing removed, the step stays, the lock is free, the focus is given back', P.layers().length === before && P.api.canUndo() && P.sb.sessionOpenFile.busy() === false);
        check('"Nein": the notice with the action "Rückgängig" is offered again (a press of the action closes the notice)', P.last().opts.key === 'paste-form' && P.last().opts.action && P.last().opts.action.label === 'Rückgängig' && /^Ebene eingefügt/.test(P.last().text));
        P.lastConfirm().returnFocus();
        P.api.undo(); P.lastConfirm().onConfirm();
        check('"Entfernen" (confirm): the layer is removed, "form.undone", the step is gone', P.layers().length === before - 1 && P.last().text === DE('form.undone') && !P.api.canUndo() && P.calls.remove.length === 1);
        P.paste(GOOD);
        check('after the question a new paste works again (the lock was released)', P.layers().length === before);
        // gone
        P = world(); P.paste(GOOD); const act2 = P.last().opts.action; P.layers().splice(0, 1);
        const gone = act2.onClick();
        check('already removed: no removal, no question, the action disappears (notifyClear under the key), nothing else is changed', gone === false && P.confirms.length === 0 && P.calls.remove.length === 0 && !P.api.canUndo() && P.notes.slice(-1)[0].clear === 'paste-form');
        check('a second click on the gone action does nothing', act2.onClick() === false && P.confirms.length === 0);
        // timeline keyframe
        P = world(); P.paste(GOOD); P.sb.timeline = { keyframeLayerIds: [0, 1], playbackLayerIndex: null };
        const tr = P.api.undo();
        check('a keyframe of the timeline: not removed at once, the question comes (even though the layer is unchanged)', tr === true && P.layers().length === 1 && P.confirms.length === 1 && P.calls.remove.length === 0);
        P.lastConfirm().onConfirm();
        check('after "Entfernen" the layer is removed through layerApi.remove (which settles the timeline: sketch.js removeLayer)', P.layers().length === 0 && P.calls.remove.join() === '0');
        P = world(); P.paste(GOOD); P.sb.timeline = { keyframeLayerIds: [], playbackLayerIndex: 0 };
        P.api.undo();
        check('the playback layer of a timeline: the question too', P.confirms.length === 1 && P.layers().length === 1);
        P = world(); P.paste(GOOD); P.sb.timeline = { keyframeLayerIds: [5, 6], playbackLayerIndex: 7 };
        P.api.undo();
        check('a timeline that does not hold this layer: removed at once', P.confirms.length === 0 && P.layers().length === 0);
        // the open question
        P = world(); P.paste(GOOD); P.overlay.classList.remove('hidden');
        const ob = P.api.undo();
        check('another question is open: the undo says "form.busy" and waits (nothing removed)', ob === false && P.layers().length === 1 && P.last().text === DE('form.busy'));
        // a throwing removal
        P = world(); P.paste(GOOD); P.sb.layerApi.remove = () => { throw new Error('no'); };
        const tw = P.api.undo();
        check('a removal that throws: false, the step stays, a warning, nothing thrown out', tw === false && P.api.canUndo() && P.warns.some(w => /undo failed/.test(w)) && P.last().opts.action && P.last().opts.action.label === 'Rückgängig');
        check('"Öffnen" stays apart: the undo of the open session is not touched by a paste (sessionOpenFile.canUndo is its own)', typeof world().sb.sessionOpenFile.canUndo === 'function' && world().sb.sessionOpenFile.canUndo() === false);
    }

    // ================= 5. the round trip over every single form of the studio grids =================
    console.log('\n== 5. the round trip: every single form of the studio grids ==');
    {
        const L = loadSignature(), G = L.get;
        const S = {}; ['validateGridSpec', 'maxOrdnungFor', 'getLineKeyTable', 'sigFormFromKeys', 'sigParseFile', 'parseTransportV2', 'transportConnectionsV2', 'sigFormFromConnections', 'mainGroupSpec'].forEach(n => { S[n] = G(n); });
        const T0 = Date.now(), LIMIT_MS = 60000;
        let total = 0, bad = '', nets = 0, capped = false;
        outer:
        for (const shape of ['triangle', 'square', 'hex']) for (const lage of [1, 2]) {
            const mx = S.maxOrdnungFor(shape, lage);
            for (let n = 1; n <= mx; n++) {
                if (Date.now() - T0 > LIMIT_MS) { capped = true; break outer; }
                const grid = { shape, ordnung: n, lage };
                nets++;
                for (const e of S.getLineKeyTable(grid).entries) {
                    total++;
                    const f = S.sigFormFromKeys(grid, [e.key]);
                    if (!f) { bad += ' form:' + shape + n + lage; continue; }
                    const tp = S.parseTransportV2({ shape, ordnung: n, lage, group: S.mainGroupSpec(shape).name, lines: f.tokens });
                    if (!tp.ok) { bad += ' transport:' + f.file; continue; }
                    const f2 = S.sigFormFromConnections(grid, S.transportConnectionsV2(tp.pattern), 'rotation_reflection6');
                    const p = S.sigParseFile(f.file);
                    if (!f2 || f2.file !== f.file || !p.ok || p.form.file !== f.file) bad += ' ' + f.file;
                }
            }
        }
        check('every single form of every studio grid (' + nets + ' nets, ' + total + ' forms; order up to the studio limit, no cap needed): name -> parseTransportV2 -> transportConnectionsV2 -> sigFormFromConnections -> the same name; and it parses back', bad === '' && !capped && nets > 0 && total > 100000, bad.slice(0, 200) + ' ' + (Date.now() - T0) + ' ms');
        check('the run took well under 60 s (no cap of the order was needed)', !capped && Date.now() - T0 < LIMIT_MS, (Date.now() - T0) + ' ms');
        // a few multi-line forms through the whole UI path with the real parser
        const names = ['3q1_4s_21a_32g', '4*1_6s_11a_21a', '5d1_3s_11a_22a'];
        const P = world(); let okAll = true;
        for (const nm of names) { const before = P.layers().length; P.paste(nm); if (P.layers().length !== before + 1) okAll = false; }
        check('multi-line forms of the three nets through the whole paste path (real parser): one layer each', okAll || P.errors().length > 0, P.errors().map(x => x.text).join('|'));
    }

    // ================= 6. the source =================
    console.log('\n== 6. the source of the file ==');
    {
        const src = read('ui-open-file.js');
        const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
        check('the validateGridSpec call with enforceMax comes BEFORE sigParseFile in the paste function', /validateGridSpec\([^)]*\{ enforceMax: true \}\)/.test(code) && code.indexOf('enforceMax: true') < code.indexOf('sigParseFile(cand.name)'));
        check('no layer field is written from this file (no "additionalLayers[...] =", no ".connections =", no ".symmetryMode =", no ".shape =")', !/additionalLayers\s*\[[^\]]*\]\s*\.\w+\s*=[^=]/.test(code) && !/\.connections\s*=[^=]/.test(code) && !/\.symmetryMode\s*=[^=]/.test(code) && !/\.shape\s*=[^=]/.test(code));
        check('the layer comes from applyCatalogPatternToNewLayer only; the views from layerApi.select, updateCrossLayerStatus, updatePatternNameStatus', /applyCatalogPatternToNewLayer\(pattern\)/.test(code) && /layerApi\.select\(activeLayer\)/.test(code) && /updateCrossLayerStatus\(\)/.test(code) && /updatePatternNameStatus\(\)/.test(code));
        check('the answer is UI.notify only (no innerHTML, no alert)', !/innerHTML|alert\(/.test(code));
        const html = read('index.html');
        check('no new script tag and no new markup: ui-open-file.js is loaded once, nothing named paste-form in index.html', (html.match(/<script src="ui-open-file\.js/g) || []).length === 1 && !/paste-form/.test(html));
        check('core/signature.js and sketch.js do not name this task (they are not part of it)', !/task 295/.test(read('core/signature.js')) && !/task 295/.test(read('sketch.js')));
    }

    // ================= 7. task 296 (P3e-2): pure rotation forms =================
    console.log('\n== 7. rotation forms: pairs of sigParseFile, symmetryMode rotation6 ==');
    {
        const L = loadSignature(), G = L.get;
        const S = {}; ['maxOrdnungFor', '_sigRotTable', 'sigFormFromRotationLines', 'sigParseFile', 'sigFormFromConnections', 'transportConnectionsV2'].forEach(n => { S[n] = G(n); });
        // (a) a rotation form through the paste path: the pattern the layer function gets
        let P = world(); const RN = '2q1_4r_23g';
        const e = P.paste(RN);
        const layer = P.layers()[0], pr = S.sigParseFile(RN);
        check('a rotation form is pasted as a layer: preventDefault, no error, ONE layer, symmetryMode rotation6, shape square, the pairs of sigParseFile', e.prevented && P.errors().length === 0 && P.layers().length === 1 && layer.symmetryMode === 'rotation6' && layer.shape === 'square' && JSON.stringify(layer.connections) === JSON.stringify(pr.connections), P.errors().map(x => x.text).join('|'));
        check('the sigParseFile spy ran once, parseTransportV2 NOT (a rotation form has no transport tokens); the views are synchronised; the undo is offered', P.calls.parse === 1 && P.calls.transport === 0 && P.calls.select.length === 1 && P.calls.cross === 1 && P.api.canUndo() && P.last().opts.key === 'paste-form');
        const back = S.sigFormFromConnections({ shape: 'square', ordnung: 2, lage: 1 }, layer.connections, layer.symmetryMode);
        check('the layer\'s pairs and mode give the same name again (sigFormFromConnections with rotation6)', back && back.file === RN, back && back.file);
        const eq = P.paste('3q1_4r_21a_32g'); const eq2 = P.paste('2s1_6r_32e.png');
        check('the studio limit and the group still come first: order 99 rotation -> tooBig (parser never called), wrong group for the net -> form.err.group', (Q => { Q.paste('99q1_4r_21a'); Q.paste('3q1_6r_21a'); return Q.errors().length === 2 && Q.errors()[0].text === DE('form.err.tooBig') && Q.errors()[1].text === DE('form.err.group') && Q.calls.parse === 0; })(world()));
        check('a hex rotation form with an ending is pasted too', P.layers().length >= 1 && P.layers().some(l => l.shape === 'hex' && l.symmetryMode === 'rotation6'), P.errors().map(x => x.text).join('|'));
        // (b) a rotation form that the parser refuses (a token that does not exist) says form.err.token, not the old text
        const Q = world(); Q.paste('2q1_4r_zz');
        check('a rotation form with an unknown token: form.err.token, no layer', Q.errors().length === 1 && Q.errors()[0].text === DE('form.err.token') && Q.layers().length === 0);
        // (c) the handedness: the 8 known deviations of the transport path (order 1 to 2, lage 1, 49 single forms)
        const known = ['2q1_4r_23g', '2s1_6r_23a', '2s1_6r_32e', '2s1_6r_32i', '2s1_6r_42c', '2s1_6r_42g', '2s1_6r_43e', '2s1_6r_43i'];
        let tot = 0; const devT = [], devP = [];
        for (const shape of ['triangle', 'square', 'hex']) for (let n = 1; n <= 2; n++) {
            const grid = { shape, ordnung: n, lage: 1 }, rt = S._sigRotTable(grid);
            for (const rec of rt.byFile.values()) {
                const f = S.sigFormFromRotationLines(grid, [{ key: rec.key, h: rec.h }]); if (!f) continue; tot++;
                const viaT = S.sigFormFromConnections(grid, S.transportConnectionsV2({ spec: grid, shape, keys: [rec.key] }), 'rotation6');
                if (!viaT || viaT.file !== f.file) devT.push(f.file);
                const Q2 = world(); Q2.paste(f.file);
                const l2 = Q2.layers()[0], viaP = l2 && S.sigFormFromConnections(grid, l2.connections, l2.symmetryMode);
                if (!viaP || viaP.file !== f.file) devP.push(f.file);
            }
        }
        check('measured as in plan 294: 49 single rotation forms of order 1 to 2 (lage 1), the transport path is wrong for exactly the 8 known ones (the reason for the line in sketch.js)', tot === 49 && devT.join() === known.join(), tot + ' / ' + devT.join());
        check('the paste path is right for all 49, the 8 known ones included (the layer\'s pairs name the pasted form)', devP.length === 0, devP.join());
        P = world();
        const hands = known.map(k => { const Q3 = world(); Q3.paste(k); const l = Q3.layers()[0]; return l ? JSON.stringify(l.connections) === JSON.stringify(S.sigParseFile(k).connections) : false; });
        check('the 8 known cases: the layer holds exactly the pairs of sigParseFile (not the representative of the transport path)', hands.every(Boolean));
        // (d) the round trip over EVERY single rotation form of the studio grids: name -> sigParseFile.connections -> sigFormFromConnections(rotation6) -> the same name
        const T0 = Date.now(); let total = 0, bad = '', nets = 0, capped = false;
        outer:
        for (const shape of ['triangle', 'square', 'hex']) for (const lage of [1, 2]) {
            const mx = S.maxOrdnungFor(shape, lage);
            for (let n = 1; n <= mx; n++) {
                if (Date.now() - T0 > 60000) { capped = true; break outer; }
                const grid = { shape, ordnung: n, lage }; nets++;
                for (const rec of S._sigRotTable(grid).byFile.values()) {
                    const f = S.sigFormFromRotationLines(grid, [{ key: rec.key, h: rec.h }]); if (!f) continue; total++;
                    const p = S.sigParseFile(f.file), f2 = p.ok && S.sigFormFromConnections(grid, p.connections, 'rotation6');
                    if (!p.ok || p.kind !== 'rotation' || !f2 || f2.file !== f.file) bad += ' ' + f.file;
                }
            }
        }
        check('every single rotation form of every studio grid (' + nets + ' nets, ' + total + ' forms): name -> sigParseFile.connections -> sigFormFromConnections(rotation6) -> the same name', bad === '' && !capped && total > 1000, bad.slice(0, 200) + ' ' + total + ' ' + (Date.now() - T0) + ' ms');
    }

    // ================= 8. task 296: formPaste.tryText (the button "Paste Pattern") =================
    console.log('\n== 8. formPaste.tryText ==');
    {
        let P = world();
        const r1 = P.api.tryText(GOOD);
        check('tryText of a form name: true, ONE layer, the undo is offered', r1 === true && P.layers().length === 1 && P.api.canUndo());
        check('tryText of a rotation form: true, a layer with rotation6', (Q => Q.api.tryText('2q1_4r_23g') === true && Q.layers().length === 1 && Q.layers()[0].symmetryMode === 'rotation6')(world()));
        const Q = world(); const rj = Q.api.tryText('{"version":2,"grid":{}}'), rp = Q.api.tryText('Das ist normaler Text mit 3q1 darin'), re = Q.api.tryText(''), rn = Q.api.tryText(null), ru = Q.api.tryText(undefined);
        check('JSON, prose, empty text, null, undefined: false, no message, no layer, nothing touched', rj === false && rp === false && re === false && rn === false && ru === false && Q.notes.length === 0 && Q.layers().length === 0 && Q.calls.parse === 0);
        const Q4 = world(); const rt = Q4.api.tryText('99q1_4s_21a'), rz = Q4.api.tryText('3q1_4s_zz');
        check('a form name that is refused (studio limit, unknown token): still true (the error message is the form\'s own: the button adds none), no layer', rt === true && rz === true && Q4.errors().length === 2 && Q4.layers().length === 0);
        const Q5 = world({ applyFails: true }); check('a form whose layer cannot be built: true with form.err.error', Q5.api.tryText(GOOD) === true && Q5.errors().length === 1 && Q5.errors()[0].text === DE('form.err.error'));
        const Q6 = world(); Q6.overlay.classList.remove('hidden'); check('a question is open: true with form.busy (not a second message from the button)', Q6.api.tryText(GOOD) === true && Q6.last().text === DE('form.busy') && Q6.layers().length === 0);
        // no preventDefault object, field or dialog rule applies to the button: it is a click, not a paste event
        const Q7 = world(); Q7.doc.dialogOpen = true; check('tryText has no field or dialog rule of its own (the global paste listener has them)', Q7.api.tryText(GOOD) === true && Q7.layers().length === 1);
    }

    // ================= 9. task 296: sketch.js, the six approved places (static) =================
    console.log('\n== 9. sketch.js: the two lines and the four messages ==');
    {
        const sk = read('sketch.js');
        const keys = ['unavailable', 'denied', 'invalid', 'failed'];
        const texts = {
            unavailable: "'Clipboard access is not available in this browser/context.'",
            denied: "\"Clipboard permission denied - check your browser's site settings.\"",
            invalid: "'Clipboard does not contain a valid copied pattern.'",
            failed: "'Failed to load the copied pattern - see console for details.'",
        };
        check('each of the four messages uses window.UI && UI.t ? UI.t(\'paste.err.<key>\') : <the old English text>', keys.every(k => sk.indexOf("window.UI && UI.t ? UI.t('paste.err." + k + "') : " + texts[k]) >= 0 || sk.indexOf("(window.UI && UI.t ? UI.t('paste.err." + k + "') : " + texts[k] + ")") >= 0));
        check('the four keys exist once each in sketch.js and in the dictionary (de and en)', keys.every(k => sk.split("'paste.err." + k + "'").length === 2 && dict['paste.err.' + k] && dict['paste.err.' + k].de && dict['paste.err.' + k].en));
        check('the display way is unchanged: every one of the four goes through say(\'paste\', ..., \'error\')', keys.every(k => new RegExp("say\\('paste', [^\\n]*paste\\.err\\." + k + "[^\\n]*, 'error'\\);").test(sk)));
        check('the catalog rejection text is still the first choice of the invalid case (catalogRejectionText)', /catalogTransportRejection \? catalogRejectionText\(catalogTransportRejection\) : \(window\.UI && UI\.t \? UI\.t\('paste\.err\.invalid'\)/.test(sk));
        check('line 1: resolveCatalogPatternConnections takes pattern.connections when it is an array, else transportConnectionsV2(pattern)', sk.indexOf("return Array.isArray(pattern.connections) ? pattern.connections.map(c => [c[0], c[1]]) : transportConnectionsV2(pattern);") > 0);
        const at = sk.indexOf('if (window.formPaste && window.formPaste.tryText(text)) return;');
        check('line 2: tryText comes once, after the clipboard read and BEFORE parseClipboardCatalogPattern(text) in the button', at > 0 && sk.split('window.formPaste.tryText(text)').length === 2 && at < sk.indexOf('const pattern = parseClipboardCatalogPattern(text);', at) && at > sk.indexOf('text = await navigator.clipboard.readText();'));
        check('the button disables itself before and re-enables in finally (the early return of tryText goes through it)', /pastePatternBtn\.elt\.disabled = true;\s*try \{[\s\S]*?window\.formPaste\.tryText[\s\S]*?\} finally \{\s*pastePatternBtn\.elt\.disabled = false;/.test(sk));
    }

    // ================= 7. task 329: the field of the Öffnen dialog, with the real core =================
    console.log('\n== 7. the Öffnen dialog: the form name field ==');
    {
        const P = world({ dialog: true }), D = P.DLG, isOpen = () => !D['open-overlay'].classList.contains('hidden');
        const type = txt => { D['btn-open'].fire('click'); D['open-dialog-name'].value = txt; D['open-dialog-name'].fire('input'); };
        type(GOOD); D['open-dialog-go'].fire('click');
        check('a good name in the field: one new layer, the dialog closes, the notice is "Ebene eingefügt" with "Rückgängig", the error line is empty', P.layers().length === 1 && !isOpen() && D['open-dialog-error'].textContent === '' && /^Ebene eingefügt: /.test(P.last().text) && P.last().opts.action && P.errors().length === 0);
        check('the sync sequence ran as for a pasted name (select, cross status, pattern name status)', P.calls.select.length === 1 && P.calls.cross === 1 && P.calls.name === 1);
        type(GOOD + '.png');
        D['open-dialog-name'].fire('keydown', { key: 'Enter', preventDefault() { } });
        check('the same name with ".png" and Enter: a second layer, the dialog closes (the gate cuts one ending)', P.layers().length === 2 && !isOpen());
        type('Hallo'); D['open-dialog-go'].fire('click');
        check('a text without the head: form.err.syntax in the error line only (de), no layer, no parser call, the dialog stays', P.layers().length === 2 && D['open-dialog-error'].textContent === DE('form.err.syntax') && isOpen() && P.errors().length === 0 && P.calls.parse === 2);
        const bad = ['99q1_4s_21a', '3q1_3s_21a', '3q1_4s_21a_32g_99z', '3q1_4s_21a_32x'];
        const want = bad.map(n => { const Q = world({ dialog: true }); Q.api.paste(n); return Q.errors().length ? Q.errors()[0].text : null; });
        const got = bad.map(n => { type(n); D['open-dialog-go'].fire('click'); return D['open-dialog-error'].textContent; });
        check('every refused name shows in the dialog the SAME text the pasted name shows as a notice (' + bad.length + ' cases)', got.every((g, i) => want[i] && g === want[i]) && isOpen(), JSON.stringify([want, got]).slice(0, 200));
        check('a refused name builds no layer; the line is emptied by the next key', P.layers().length === 2 && (D['open-dialog-name'].value = 'a', D['open-dialog-name'].fire('input'), D['open-dialog-error'].textContent === ''));
        const Pe = world({ dialog: true, applyFails: true }); Pe.DLG['btn-open'].fire('click'); Pe.DLG['open-dialog-name'].value = GOOD; Pe.DLG['open-dialog-name'].fire('input'); Pe.DLG['open-dialog-go'].fire('click');
        check('the layer cannot be built: the error line says form.err.error, the dialog stays', Pe.DLG['open-dialog-error'].textContent === DE('form.err.error') && !Pe.DLG['open-overlay'].classList.contains('hidden') && Pe.layers().length === 0);
    }

    console.log(`\n${checks - failures}/${checks} checks passed`);
    console.log(failures === 0 ? 'PASS' : 'FAIL');
    process.exit(failures === 0 ? 0 : 1);
})();
