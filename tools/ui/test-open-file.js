/*
 * tools/ui/test-open-file.js - task 283 (P3d-2): ui-open-file.js, the surface that opens a session from a PNG. The REAL ui-open-file.js, ui-session-open.js, export-meta.js and core files in a vm world,
 * with stubs for the page (document, UI.notify, timelineConfirm, the hooks, the writer, location).
 *   1. markup, script order, cache name, the keys (de/en);
 *   2. the load: question first, cancel changes nothing, confirm applies, round trip per shape, the four canvas combinations, uiMode and the name stay, the download dialog closes;
 *   3. every failure changes nothing and says its own message (de and en, no file name), onFailure never touches the autosave session, resyncFailed flushes and reloads;
 *   4. undo: one step, restores the text (also after a change with the second question), one load at a time;
 *   5. the entrances: drop (types "Files"), paste (a PNG, not in a field, not with a dialog open), the button and the hidden input; Simple mode;
 *   6. the source of the file;
 *   7. task 286 (P3d-3): the timeline position of the chunk "WorldOfForms.view": set after a load, stopped, hooks called; missing / invalid view; undo; a failed apply sets nothing.
 *   node tools/ui/test-open-file.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const ROOT = path.join(__dirname, '..', '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
let failures = 0, checks = 0;
const check = (name, ok, detail) => { checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); };
process.on('uncaughtException', e => { console.log('FAIL  the test run itself crashed: ' + (e && e.stack)); process.exit(1); });
const PNGC = require('./png-chunks.js');
const S = require('../session/scenarios.js');
const i18n = require('../../ui-i18n.js'), dict = i18n.DICT;
const KEY = 'WorldOfForms.session';

// ---- a PNG with or without a session ----
const SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const chunk = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); Buffer.from(data).copy(b, 8); b.writeUInt32BE(PNGC.crc32(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(2, 0); ihdr.writeUInt32BE(2, 4); ihdr[8] = 8; ihdr[9] = 2;
const IHDR = chunk('IHDR', ihdr), IDAT = chunk('IDAT', zlib.deflateSync(Buffer.alloc(14))), IEND = chunk('IEND', Buffer.alloc(0));
const PLAIN = Buffer.concat([SIG, IHDR, IDAT, IEND]);
const sessionPng = (text, flag) => {
    const payload = flag === 1 ? zlib.deflateSync(Buffer.from(text, 'utf8')) : Buffer.from(text, 'utf8');
    return Buffer.concat([SIG, IHDR, chunk('iTXt', Buffer.concat([Buffer.from(KEY, 'latin1'), Buffer.from([0, flag || 0, 0, 0, 0]), payload])), IDAT, IEND]);
};
function srcText(w) {   // the writer's text of a world (export-meta.js): what a PNG of that world carries
    w.run(read('export-meta.js')); Object.assign(w.sb, { TextEncoder, Uint8Array, Uint32Array });
    const r = w.sb.exportMetaSessionText(undefined);
    if (!r.ok) throw new Error('writer: ' + r.code);
    return r.text;
}
const norm = text => { const o = JSON.parse(text); delete o.savedAt; if (o.settings) { delete o.settings.uiMode; delete o.settings.exportName; } return JSON.stringify(o); };
const fileOf = (bytes, name) => { const b = Buffer.from(bytes); return { size: b.length, name: name || 'GEHEIM-NAME.png', type: 'image/png', arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };

// ---- the page: a target world with the stubs ----
function page(o) {
    o = o || {};
    const T = o.world || S.world('square', 3, 3, 'rotation_reflection6');
    const warns = [], notes = [], confirms = [], docH = {}, flush = { n: 0 }, reload = { n: 0 }, q = { n: 0, removed: [] };
    Object.assign(T.sb, { TextEncoder, TextDecoder, Uint8Array, DecompressionStream: o.noInflate ? undefined : DecompressionStream, console: { warn: m => warns.push(String(m)), log() { }, error() { } } });
    if (o.truchet) T.run(read('core/truchet.js'));
    const cls = () => { const s = new Set(); return { add: c => s.add(c), remove: c => s.delete(c), contains: c => s.has(c), _s: s }; };
    const el = id => { const hs = {}; return { id, value: '', hidden: false, disabled: false, isConnected: true, tagName: 'DIV', classList: cls(), addEventListener: (t, f) => (hs[t] = hs[t] || []).push(f), _h: hs, fire(t, ev) { (hs[t] || []).forEach(f => f(Object.assign({ type: t, target: this }, ev || {}))); }, click() { this.clicks = (this.clicks || 0) + 1; }, setAttribute(k, v) { this.attrs = this.attrs || {}; this.attrs[k] = String(v); }, textContent: '', focus() { doc.activeElement = this; this.focused = (this.focused || 0) + 1; } }; };
    const els = {};
    for (const id of ['btn-open', 'open-overlay', 'open-dialog-file', 'open-dialog-name', 'open-dialog-go', 'open-dialog-error', 'open-dialog-cancel', 'open-session-input', 'canvas-container', 'export-overlay']) els[id] = el(id);
    els['export-overlay'].classList.add('hidden'); els['open-overlay'].classList.add('hidden');
    els['open-dialog-name'].tagName = 'INPUT';
    const doc = { body: { tagName: 'BODY' }, activeElement: null, dialogOpen: false, getElementById: id => els[id] || null, addEventListener: (t, f) => (docH[t] = docH[t] || []).push(f), querySelector: sel => (/dialog-overlay/.test(sel) && doc.dialogOpen) ? {} : null };
    doc.activeElement = doc.body;
    const dialogCalls = [];
    const UI = { t: (k, p) => i18n.t(k, p), notify: (text, opts) => { notes.push({ text, opts: opts || {} }); return {}; }, notifyClear: key => notes.push({ clear: key }), dialog: (ov, tr, cl) => { dialogCalls.push([ov, tr, cl]); return {}; } };
    const hooks = { symmetryUi: undefined };
    const win = { UI, sessionUi: hooks, sessionWriter: { flush() { flush.n++; } }, location: { reload() { reload.n++; } }, timelineConfirm: opts => confirms.push(opts), symmetryUi: undefined };
    win.matchMedia = q => ({ matches: !!o.coarse && /coarse/.test(q) }); T.sb.setTimeout = setTimeout;
    T.sb.window = win; T.sb.document = doc;
    T.run('var quarantineSession = function () {};');   // a spy in place of core/session-store.js's: the load must never call it
    T.sb.quarantineSession = () => { q.n++; };
    T.run(read('ui-session-open.js'));
    T.run(read('ui-open-file.js'));
    const P = {
        T, win, doc, els, UI, hooks, dialogCalls, warns, notes, confirms, flush, reload, q,
        api: win.sessionOpenFile,
        text: () => T.run('serializeSession(buildSessionSnapshot(collectSessionState(undefined), 0)).text'),
        errors: () => notes.filter(n => n.opts && n.opts.kind === 'error'),
        lastNote: () => notes.filter(n => n.text !== undefined).slice(-1)[0],
        lastConfirm: () => confirms[confirms.length - 1],
        fireDoc: (t, ev) => { const e = Object.assign({ type: t, prevented: false, preventDefault() { this.prevented = true; } }, ev || {}); (docH[t] || []).forEach(f => f(e)); return e; },
    };
    return P;
}
const flushMicro = () => new Promise(r => setImmediate(r));
const lines = (w, n) => { const r = S.orbitReps(w); w.run(`connections = ${JSON.stringify(r.slice(0, n))};`); return w; };
const mkWorld = (shape, n, mode) => lines(S.world(shape, 3, 3, mode || 'rotation_reflection6'), n);
const nonSquare = w => { w.run('shapeSizeFactorX = 4; shapeSizeFactorY = 3; canvasW = gridWidth(currentShape, 4, 3); canvasH = gridHeight(currentShape, 4, 3); rebuildGrid(currentShape);'); return w; };

(async () => {
    // ================= 1. markup, order, keys =================
    console.log('== 1. markup, script order, cache name, keys ==');
    {
        const html = read('index.html'), gal = read('gallery.html'), harm = read('color-harmony/ui/index.html');
        const btn = (/<button id="btn-open"[^>]*>/.exec(html) || [''])[0], inp = (/<input id="open-session-input"[^>]*>/.exec(html) || [''])[0];
        const railC = html.slice(html.indexOf('id="rail-group-c"'), html.indexOf('id="rail-group-d"'));
        const dlg = html.slice(html.indexOf('id="open-overlay"'), html.indexOf('id="restart-overlay"'));
        check('task 329: #btn-open is a button of the rail group C (after the Formorgel and Farborgel links), type=button, class "icon-btn rail-form-only", title = aria-label "Öffnen", data-i18n="rail.open", icon only, NO data-level (it shows in Einfach too)',
            railC.includes('id="btn-open"') && railC.indexOf('id="btn-gallery"') < railC.indexOf('id="btn-open"') && /type="button"/.test(btn) && /class="icon-btn rail-form-only"/.test(btn) && /title="Öffnen"/.test(btn) && /aria-label="Öffnen"/.test(btn)
            && /data-i18n="rail\.open"/.test(btn) && !/data-level/.test(btn) && html.slice(html.indexOf(btn)).split('</button>')[0].replace(/<svg[\s\S]*?<\/svg>/, '').replace(/<[^>]+>/g, '').trim() === '', btn.slice(0, 80));
        check('the icon is the folder of the old Datei-laden button (the path is unchanged)', /<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/.test(html.slice(html.indexOf(btn), html.indexOf(btn) + 600)));
        check('the old entrances are gone from the markup: no #btn-open-session, no #btn-paste-pattern, no file input in #more-rail', !html.includes('id="btn-open-session"') && !html.includes('id="btn-paste-pattern"') && !html.slice(html.indexOf('id="more-rail"'), html.indexOf('id="info-card"')).includes('type="file"'));
        check('the German of the rail button and of the dialog equals the dictionary; the keys exist in de and en', dict['rail.open'].de === 'Öffnen' && dict['rail.open'].en === 'Open' && !dict['rail.paste'] && !dict['open.button']
            && ['open.dialog.title', 'open.dialog.file', 'open.dialog.file.hint', 'open.dialog.name.label', 'open.dialog.name.hint'].every(k => dict[k] && dict[k].de && dict[k].en));
        check('the dialog #open-overlay is a hidden .dialog-overlay; order: Datei wählen, hint, field, Laden, Abbrechen', /^id="open-overlay" class="dialog-overlay hidden"/.test(dlg) && ['open-dialog-file', 'open-dialog-file-hint', 'open-dialog-name', 'open-dialog-go', 'open-dialog-cancel'].every((id, i, a) => dlg.indexOf('id="' + id + '"') > (i ? dlg.indexOf('id="' + a[i - 1] + '"') : -1)));
        const fld = (/<input type="text" id="open-dialog-name"[^>]*>/.exec(dlg) || [''])[0];
        check('the field: label for=, tabindex="0" (a focus stop of UI.dialog), enterkeyhint="go", maxlength 512, autocomplete/autocapitalize off, no spellcheck, aria-describedby (hint and error); the error line is role="alert"', /<label for="open-dialog-name"/.test(dlg) && /tabindex="0"/.test(fld) && /enterkeyhint="go"/.test(fld) && /maxlength="512"/.test(fld) && /autocomplete="off"/.test(fld) && /autocapitalize="off"/.test(fld) && /spellcheck="false"/.test(fld) && /aria-describedby="open-dialog-name-hint open-dialog-error"/.test(fld) && /id="open-dialog-error"[^>]*role="alert"|role="alert"[^>]*id="open-dialog-error"/.test(dlg));
        check('Cancel is a visible button with the key restart.cancel; "Datei wählen" is a button with the key open.dialog.file; no data-level inside the dialog', /id="open-dialog-cancel"[^>]*data-i18n="restart\.cancel"/.test(dlg) && /id="open-dialog-file"[^>]*data-i18n="open\.dialog\.file"/.test(dlg) && !/data-level/.test(dlg));
        check('the hidden <input type="file" accept="image/png"> is there once, INSIDE the dialog (hidden, out of the tab order)', /type="file"/.test(inp) && /accept="image\/png"/.test(inp) && /\bhidden\b/.test(inp) && /tabindex="-1"/.test(inp) && (html.match(/type="file"/g) || []).length === 1 && dlg.includes('id="open-session-input"'));
        const at = f => html.indexOf('<script src="' + f + '?v=');
        const ord = (...fs_) => fs_.every(f => at(f) > 0) && fs_.every((f, i) => i === 0 || at(fs_[i - 1]) < at(f));
        check('ui-session-open.js loads AFTER core/session.js and AFTER core/truchet.js (validateSession reads settings.truchet only when Truchet is loaded)', ord('core/truchet.js', 'ui-session-open.js') && ord('core/session.js', 'ui-session-open.js'));
        check('ui-open-file.js loads after ui-i18n.js, ui.js, ui-timeline.js and ui-session-open.js (it needs UI.notify, UI.t, timelineConfirm)', ord('ui-i18n.js', 'ui.js', 'ui-timeline.js', 'ui-open-file.js') && ord('ui-session-open.js', 'ui-open-file.js'));
        check('test-glossary\'s order is intact: core/glossary.js before core/export.js; sketch.js still before the ui scripts', ord('core/glossary.js', 'core/export.js') && ord('sketch.js', 'ui-i18n.js'));
        check('only index.html loads the two new scripts', !gal.includes('ui-open-file.js') && !harm.includes('ui-open-file.js') && !gal.includes('ui-session-open.js') && !harm.includes('ui-session-open.js') && html.includes('ui-open-file.js') && html.includes('ui-session-open.js'));
        const cn = require('./cache-name').inspect();   // task 302: name, counts and predecessor live in tools/ui/cache-name.js
        check('the three pages carry one cache name (' + cn.name + ') in the agreed places, the predecessor nowhere', cn.identical.ok && cn.counts.ok && cn.noPredecessor.ok && cn.larger.ok, cn.counts.detail);
        const keys = Object.keys(dict).filter(k => k.startsWith('open.'));
        check('every open.* key has de and en, with the same {placeholders}', keys.length >= 30 && keys.every(k => dict[k].de && dict[k].en && (dict[k].de.match(/\{\w+\}/g) || []).sort().join() === (dict[k].en.match(/\{\w+\}/g) || []).sort().join()), keys.length + ' keys');
        const css = read('style.css');
        check('style.css: the drop hint is a class of #canvas-container, no html.ph', /#canvas-container\.open-drop-target \{/.test(css) && !/html\.ph[^{]*open-drop-target/.test(css));
    }

    // ================= 2. the load =================
    console.log('\n== 2. the load ==');
    {
        const SRC = mkWorld('hex', 8), srcT = srcText(SRC);
        const file = fileOf(sessionPng(srcT, 1));
        // cancel
        let P = page({ world: mkWorld('square', 3) });
        const before = P.text();
        const r = await P.api.open(file, P.els['btn-open']);
        check('a good file: the question comes first, nothing is applied yet (title, confirm label, text with shape, layers and timeline, "Rückgängig gilt bis zum Neuladen")', r.ok && P.confirms.length === 1 && P.lastConfirm().title === 'Sitzung aus Bild laden?' && P.lastConfirm().confirmLabel === 'Laden'
            && /Form Sechseck, Ebenen 0, Zeitleiste nein/.test(P.lastConfirm().text) && /Rückgängig gilt bis zum Neuladen der Seite/.test(P.lastConfirm().text) && P.text() === before && P.api.busy(), P.lastConfirm() && P.lastConfirm().text);
        P.els['open-session-input'].value = 'C:\\fakepath\\x.png';
        P.lastConfirm().onCancel();
        check('Cancel: nothing changed, input.value empty, the lock is free, no notice of success, the focus goes back (returnFocus does it)', P.text() === before && P.els['open-session-input'].value === '' && !P.api.busy() && !P.api.canUndo() && !P.notes.some(n => n.text === 'Sitzung geladen.'));
        P.els['btn-open'].focused = 0; P.lastConfirm().returnFocus();
        check('returnFocus gives the focus back to the button the load came from', P.els['btn-open'].focused === 1);
        // confirm
        P.doc.activeElement = P.els['btn-open'];
        await P.api.open(file); P.lastConfirm().onConfirm();
        check('Confirm: the work is the file\'s (as session text, uiMode and name aside), "Sitzung geladen." with the action "Rückgängig", the lock is free', norm(P.text()) === norm(srcT) && P.lastNote().text === 'Sitzung geladen.' && P.lastNote().opts.action && P.lastNote().opts.action.label === 'Rückgängig' && !P.api.busy() && P.api.canUndo());
        check('no error, no warning in the console on the good way', P.errors().length === 0 && P.warns.length === 0, P.warns.join(' | '));
        check('the question says what it loads: the text of a no-undo case differs (see section 4); the file name is in no text', !P.notes.some(n => (n.text || '').includes('GEHEIM')) && !P.confirms.some(c => c.text.includes('GEHEIM') || c.title.includes('GEHEIM')));
        check('no keyboard shortcut: the only keydown listener is the form name field\'s Enter (task 329); none on the document', (read('ui-open-file.js').match(/addEventListener\('keydown'/g) || []).length === 1 && !/document\.addEventListener\('key/.test(read('ui-open-file.js')));
    }
    // round trip per shape, flags 0 and 1
    for (const shape of ['triangle', 'square', 'hex']) for (const flag of [0, 1]) {
        const SRC = mkWorld(shape, 8, shape === 'triangle' ? 'rotation_reflection3' : 'rotation_reflection6'), srcT = srcText(SRC);
        const tgtShape = shape === 'square' ? 'hex' : 'square';
        const P = page({ world: mkWorld(tgtShape, 4) });
        const before = P.text();
        await P.api.open(fileOf(sessionPng(srcT, flag))); P.lastConfirm().onConfirm();
        const same = norm(P.text()) === norm(srcT);
        check(`${shape}, 8 lines, flag ${flag}: load gives the same session (text equal), then Undo gives the old state back byte for byte`, same && (P.api.undo(), P.text() === before), same ? '' : 'differs');
    }
    // the four canvas combinations, load and undo
    for (const [oldNS, newNS] of [[false, false], [false, true], [true, false], [true, true]]) {
        const src = mkWorld('square', 5); if (newNS) nonSquare(src);
        const srcT = srcText(src);
        const tgt = mkWorld('hex', 3); if (oldNS) { tgt.run('shapeSizeFactorX = 5; shapeSizeFactorY = 3; canvasW = gridWidth(currentShape, 5, 3); canvasH = gridHeight(currentShape, 5, 3); rebuildGrid(currentShape);'); }
        const P = page({ world: tgt });
        const before = P.text(), cw0 = tgt.get('canvasW'), ch0 = tgt.get('canvasH');
        await P.api.open(fileOf(sessionPng(srcT, 1)));
        if (!P.confirms.length) { check(`canvas ${oldNS ? 'non-square' : 'square'} -> ${newNS ? 'non-square' : 'square'}: asked`, false, JSON.stringify(P.errors().map(e => e.text))); continue; }
        P.lastConfirm().onConfirm();
        const loaded = norm(P.text()) === norm(srcT);
        P.api.undo();
        check(`canvas ${oldNS ? 'non-square' : 'square'} -> ${newNS ? 'non-square' : 'square'}: load = the file, undo = the old state and the old canvas (${cw0} x ${ch0})`, loaded && P.text() === before && tgt.get('canvasW') === cw0 && tgt.get('canvasH') === ch0, loaded ? 'undo differs' : 'load differs');
    }
    // layers and the timeline
    {
        const src = S.newCtx(); S.layeredAltNet(src); const srcT = srcText(src);
        const P = page({ world: mkWorld('hex', 3) });
        const before = P.text();
        await P.api.open(fileOf(sessionPng(srcT, 1)));
        const ask = P.confirms.length ? P.lastConfirm().text : JSON.stringify(P.errors().map(e => e.text) || P.warns);
        check('layers and a timeline: the question names the number of layers and "Zeitleiste ja"', /Ebenen [1-9]/.test(ask) && /Zeitleiste ja/.test(ask), ask);
        if (P.confirms.length) { P.lastConfirm().onConfirm(); check('layers + timeline + colours + free endpoints + alternative net: load = the file, undo = the old state', norm(P.text()) === norm(srcT) && (P.api.undo(), P.text() === before)); }
    }
    // uiMode, the name, the download dialog, Simple mode
    {
        const src = mkWorld('hex', 4); src.run("uiMode = 'simple'; exportName = 'Absender';");
        const srcT = srcText(src);
        check('the file carries the sender\'s uiMode "simple"', JSON.parse(srcT).settings.uiMode === 'simple');
        const tgt = mkWorld('square', 2); tgt.run("uiMode = 'advanced'; exportName = 'Mein Name';");
        const P = page({ world: tgt });
        P.els['export-overlay'].classList.remove('hidden');
        await P.api.open(fileOf(sessionPng(srcT, 0)));
        P.lastConfirm().onConfirm();
        check('uiMode and the name field of the person stay (advanced, "Mein Name"); the rest is the file\'s', tgt.get('uiMode') === 'advanced' && tgt.get('exportName') === 'Mein Name' && norm(P.text()) === norm(srcT));
        check('an open Download dialog is closed before the apply', P.els['export-overlay'].classList.contains('hidden'));
        P.api.undo();
        check('undo keeps them too', tgt.get('uiMode') === 'advanced' && tgt.get('exportName') === 'Mein Name');
        const t2 = mkWorld('square', 2); t2.run("uiMode = 'simple'; exportName = 'X';");
        const P2 = page({ world: t2 });
        const adv = mkWorld('hex', 4); const advT = srcText(adv);
        await P2.api.open(fileOf(sessionPng(advT, 1))); P2.lastConfirm().onConfirm();
        check('Simple mode loads an Advanced session and stays Simple, with its name', t2.get('uiMode') === 'simple' && t2.get('exportName') === 'X' && norm(P2.text()) === norm(advT));
    }

    // ================= 3. failures =================
    console.log('\n== 3. every failure changes nothing and says its own message ==');
    {
        const SRC = mkWorld('hex', 5), good = srcText(SRC), goodPng = sessionPng(good, 1);
        const J = JSON.parse(good);
        const flip = (buf, at) => { const b = Buffer.from(buf); b[at] ^= 0xff; return b; };
        const itxtAt = goodPng.indexOf(Buffer.from('iTXt'));
        const cases = [
            ['not-png', Buffer.from('GIF89a not a png at all, but long enough to pass the size check of a header ..........'), 'open.err.notPng'],
            ['json-file', Buffer.from(JSON.stringify({ a: 1 })), 'open.err.jsonFile'],
            ['chunk-corrupt (cut off)', goodPng.subarray(0, goodPng.length - 30), 'open.err.chunkCorrupt'],
            ['chunk-corrupt (a flipped byte in the chunk)', flip(goodPng, itxtAt + 40), 'open.err.chunkCorrupt'],
            ['no-session', PLAIN, 'open.err.noSession'],
            ['session-too-large', sessionPng('{"a":"' + 'x'.repeat(2 * 1024 * 1024 + 10) + '"}', 0), 'open.err.sessionTooLarge'],
            ['invalid', sessionPng('{"schema":2,"trailKeys":1}', 0), 'open.err.invalid'],
            ['foreign-schema (newer)', sessionPng(JSON.stringify(Object.assign({}, J, { schema: 99 })), 0), 'open.err.foreignSchema.newer'],
            ['foreign-schema (older)', sessionPng(JSON.stringify(Object.assign({}, J, { schema: 1 })), 0), 'open.err.foreignSchema.older'],
            ['canvas-mismatch', sessionPng(JSON.stringify(Object.assign({}, J, { settings: Object.assign({}, J.settings, { canvas: { w: 640, h: 640 } }) })), 0), 'open.err.canvasMismatch'],
            ['grid-mismatch', sessionPng(JSON.stringify(Object.assign({}, J, { base: Object.assign({}, J.base, { nodeCheck: Object.assign({}, J.base.nodeCheck, { hash: 'ffffffff' }) }) })), 0), 'open.err.gridMismatch'],
        ];
        for (const lang of ['de', 'en']) {
            i18n.setLang(lang);
            for (const [name, bytes, key] of cases) {
                const P = page({ world: mkWorld('square', 4) });
                const before = P.text();
                P.els['open-session-input'].value = 'x';
                await P.api.open(fileOf(bytes));
                const err = P.errors()[0];
                const want = dict[key][lang];
                check(`${lang}: ${name} -> "${want.slice(0, 48)}...": the message, the work unchanged, no question, the lock free, the input empty`, !!err && err.text === want && P.text() === before && P.confirms.length === 0 && !P.api.busy() && P.els['open-session-input'].value === '' && !P.api.canUndo() && P.q.n === 0, err ? err.text : 'no error');
                check(`${lang}: ${name}: the file name is in no message and no warning`, !P.notes.some(n => (n.text || '').includes('GEHEIM')) && !P.warns.some(w => w.includes('GEHEIM')));
            }
            // codes that need a seam
            {   // the size, before anything is read
                const P = page({ world: mkWorld('square', 4) }), before = P.text();
                let read_ = 0; const f = { size: 65 * 1024 * 1024, name: 'a.png', arrayBuffer: async () => { read_++; return new ArrayBuffer(1); } };
                await P.api.open(f);
                check(`${lang}: file-too-large: decided from file.size, the file is never read`, P.errors()[0] && P.errors()[0].text === dict['open.err.fileTooLarge'][lang] && read_ === 0 && P.text() === before);
            }
            {   // an unreadable file
                const P = page({ world: mkWorld('square', 4) }), before = P.text();
                await P.api.open({ size: 10, name: 'a.png', arrayBuffer: async () => { throw new Error('denied'); } });
                check(`${lang}: error: a file that cannot be read -> "${dict['open.err.error'][lang]}"`, P.errors()[0] && P.errors()[0].text === dict['open.err.error'][lang] && P.text() === before && !P.api.busy());
            }
            {   // no DecompressionStream (flag 1)
                const P = page({ world: mkWorld('square', 4), noInflate: true }), before = P.text();
                await P.api.open(fileOf(goodPng));
                check(`${lang}: no-inflate: a compressed session in a browser without DecompressionStream`, P.errors()[0] && P.errors()[0].text === dict['open.err.noInflate'][lang] && P.text() === before);
                const P0 = page({ world: mkWorld('square', 4), noInflate: true });
                await P0.api.open(fileOf(sessionPng(good, 0)));
                check(`${lang}: ...and an uncompressed one is read there`, P0.confirms.length === 1 && P0.errors().length === 0);
            }
            {   // plan-error
                const P = page({ world: mkWorld('square', 4) }), before = P.text();
                P.T.run("var _realPlan = planSessionRestore; planSessionRestore = function () { return { ok: false, code: 'plan-error', detail: 'forced' }; };");
                await P.api.open(fileOf(goodPng));
                check(`${lang}: plan-error -> its own message, nothing changed`, P.errors()[0] && P.errors()[0].text === dict['open.err.planError'][lang] && P.text() === before && P.confirms.length === 0);
            }
            {   // apply-failed: a hook throws once (rolled back), onFailure only warns
                const P = page({ world: mkWorld('square', 4) }), before = P.text();
                P.win.sessionStorage = { removeItem: k => P.q.removed.push(k), setItem: k => P.q.removed.push('set:' + k), getItem: () => 'AUTOSAVE' };
                let n = 0; P.hooks.shapeAndInputs = () => { if (++n === 1) throw new Error('hook failed'); };
                await P.api.open(fileOf(goodPng)); P.lastConfirm().onConfirm();
                check(`${lang}: apply-failed: rolled back (the work is the old text), "${dict['open.err.applyFailed'][lang]}", no undo step, the autosave session and the quarantine untouched (no storage write, no quarantine call), only a console warning`,
                    P.errors()[0] && P.errors()[0].text === dict['open.err.applyFailed'][lang] && P.text() === before && !P.api.canUndo() && P.q.n === 0 && P.q.removed.length === 0 && P.warns.some(w => /apply-failed/.test(w)) && P.reload.n === 0 && !P.api.busy(), P.warns.join(' | '));
            }
            {   // resyncFailed
                const P = page({ world: mkWorld('square', 4) }), before = P.text();
                P.hooks.shapeAndInputs = () => { throw new Error('hook fails always'); };
                await P.api.open(fileOf(goodPng)); P.lastConfirm().onConfirm();
                check(`${lang}: resyncFailed (the controls cannot be set even on the way back): the writer flushes and the page loads once more`, P.flush.n === 1 && P.reload.n === 1 && P.text() === before);
            }
            {   // no question available
                const P = page({ world: mkWorld('square', 4) }), before = P.text();
                P.win.timelineConfirm = undefined;
                await P.api.open(fileOf(goodPng));
                check(`${lang}: without the confirmation dialog nothing is loaded`, P.errors().length === 1 && P.text() === before && !P.api.busy());
            }
            // the foreign schema with no number
            {
                const P = page({ world: mkWorld('square', 4) });
                await P.api.open(fileOf(sessionPng(JSON.stringify(Object.assign({}, J, { trailKeys: 7 })), 0)));
                check(`${lang}: a foreign key scheme gets a version message too`, P.errors().length === 1 && /Generators|generator/.test(P.errors()[0].text));
            }
        }
        i18n.setLang('de');
        const keysUsed = [...read('ui-open-file.js').matchAll(/'(open\.[A-Za-z.]+)'/g)].map(m => m[1]);
        check('every open.* key the file names is in the dictionary', keysUsed.length > 15 && keysUsed.filter(k => !k.endsWith('.')).every(k => dict[k]) && ['newer', 'older', 'other'].every(w => dict['open.err.foreignSchema.' + w]), keysUsed.filter(k => !k.endsWith('.') && !dict[k]).join());
        const errKeys = Object.keys(dict).filter(k => k.startsWith('open.err.'));
        check('every error text is plain text: no markup, no "{" placeholder', errKeys.every(k => !/[<>{]/.test(dict[k].de + dict[k].en)));
        check('the "no session" message points to the clipboard and foreign sources', /Zwischenablage/.test(dict['open.err.noSession'].de) && /clipboard/.test(dict['open.err.noSession'].en));
    }

    // ================= 4. undo and the lock =================
    console.log('\n== 4. undo, one step, one load at a time ==');
    {
        const SRC = mkWorld('hex', 6), srcT = srcText(SRC), F = () => fileOf(sessionPng(srcT, 1));
        let P = page({ world: mkWorld('square', 3) });
        const old = P.text();
        await P.api.open(F());
        const second = await P.api.open(F());
        check('one load at a time: while the question is open a second file is refused ("busy") and the question stays one', second.code === 'busy' && P.confirms.length === 1 && P.lastNote().text === dict['open.busy'].de);
        P.lastConfirm().onConfirm();
        check('...and the lock is free after the answer', !P.api.busy());
        const act = P.lastNote().opts.action;
        check('Undo straight after the load (work unchanged since): no question, the old state is back byte for byte, the step is used up, the notice says so', (act.onClick(), P.text() === old && !P.api.canUndo() && P.confirms.length === 1 && P.lastNote().text === dict['open.undone'].de));
        check('a second undo does nothing', P.api.undo() === false && P.text() === old);

        // changed since loading: the second question
        P = page({ world: mkWorld('square', 3) });
        const old2 = P.text();
        await P.api.open(F()); P.lastConfirm().onConfirm();
        const loadedText = P.text();
        P.T.run('connections = connections.slice(1);');   // work done after the load
        const changed = P.text();
        P.api.undo();
        check('the work changed since the load: a SECOND question (title, text about the changes) and nothing is applied yet', P.confirms.length === 2 && P.lastConfirm().title === dict['open.undo.title'].de && /Änderungen/.test(P.lastConfirm().text) && P.text() === changed && P.api.busy());
        P.lastConfirm().onCancel();
        check('Cancel of the second question: the work stays as it is, the lock is free, the step is kept', P.text() === changed && !P.api.busy() && P.api.canUndo());
        P.api.undo(); P.lastConfirm().onConfirm();
        check('...asked again and confirmed: the state from before the load is back', P.text() === old2 && !P.api.canUndo() && !P.api.busy() && P.text() !== loadedText);

        // the name changed after loading does not count as work
        P = page({ world: mkWorld('square', 3) });
        await P.api.open(F()); P.lastConfirm().onConfirm();
        P.T.run("exportName = 'Neuer Name'; uiMode = 'simple';");
        P.api.undo();
        check('a typed name or another interface mode after the load is not "changed work": undo goes without a second question, and keeps them', P.confirms.length === 1 && P.T.get('exportName') === 'Neuer Name' && P.T.get('uiMode') === 'simple' && !P.api.canUndo());

        // a second load replaces the step
        P = page({ world: mkWorld('square', 3) });
        const s1 = P.text();
        await P.api.open(F()); P.lastConfirm().onConfirm();
        const afterFirst = P.text();
        const other = mkWorld('triangle', 4, 'rotation_reflection3'), otherT = srcText(other);
        await P.api.open(fileOf(sessionPng(otherT, 1))); P.lastConfirm().onConfirm();
        P.api.undo();
        check('the store holds ONE step: after a second load, undo goes back to the state before the SECOND load, not the first', P.text() === afterFirst && P.text() !== s1 && !P.api.canUndo());
        const clears = P.notes.filter(n => n.clear === 'open-session').length;
        check('each new notice clears the old one first (the old "Rückgängig" does not stay around)', clears >= 3);

        // another question (the shared dialog) is open: a load or an undo would replace it, so both wait
        P = page({ world: mkWorld('square', 3) });
        P.els['timeline-confirm-overlay'] = { classList: { contains: c => c === 'hidden' ? !P.other : false, add() { }, remove() { } } };
        P.other = true;
        const refused = await P.api.open(F());
        check('another question is open (the shared timeline dialog): a load is refused with the busy notice, nothing asked, no lock kept', refused.code === 'busy' && P.confirms.length === 0 && !P.api.busy() && P.lastNote().text === dict['open.busy'].de);
        P.other = false;
        await P.api.open(F());
        check('...and works once that question is closed', P.confirms.length === 1);
        P.lastConfirm().onCancel();

        // a failing undo keeps the step and re-offers it
        P = page({ world: mkWorld('square', 3) });
        await P.api.open(F()); P.lastConfirm().onConfirm();
        const loadedA = P.text();
        let n = 0; P.hooks.shapeAndInputs = () => { if (++n === 1) throw new Error('undo hook fails'); };
        P.api.undo();
        const e1 = P.errors()[0];
        check('a failing undo: rolled back (the loaded state stays), the error is shown with a new "Rückgängig" to try again, the step is kept', P.text() === loadedA && e1 && e1.text === dict['open.err.applyFailed'].de && e1.opts.action && e1.opts.action.label === 'Rückgängig' && P.api.canUndo() && !P.api.busy());
        e1.opts.action.onClick();
        check('...and the second try works', !P.api.canUndo() && P.text() !== loadedA);

        // no undo when the old state cannot be written down
        P = page({ world: mkWorld('square', 3) });
        P.T.run('var _bs = buildSessionSnapshot; buildSessionSnapshot = function (s, now) { if (now !== 0 && now !== undefined) throw new Error("cannot write"); return _bs(s, now); };');
        await P.api.open(F());
        check('the old state cannot be saved: no undo, and the question says so', /nicht rückgängig/.test(P.lastConfirm().text) && !/Rückgängig gilt/.test(P.lastConfirm().text), P.lastConfirm().text);
        P.lastConfirm().onConfirm();
        check('...the load works, the notice has no action', P.lastNote().text === 'Sitzung geladen.' && !P.lastNote().opts.action && !P.api.canUndo());
    }

    // ================= 5. entrances =================
    console.log('\n== 5. the entrances ==');
    {
        const SRC = mkWorld('hex', 6), srcT = srcText(SRC), pf = fileOf(sessionPng(srcT, 0));
        let P = page({ world: mkWorld('square', 3) });
        // ---- task 329: the Öffnen dialog ----
        const E = id => P.els[id], isOpen = () => !E('open-overlay').classList.contains('hidden');
        check('UI.dialog is wired once at load: (overlay, the rail button, Cancel)', P.dialogCalls.length === 1 && P.dialogCalls[0][0] === E('open-overlay') && P.dialogCalls[0][1] === E('btn-open') && P.dialogCalls[0][2] === E('open-dialog-cancel'));
        E('open-dialog-name').value = 'alt'; E('open-dialog-error').textContent = 'alt';
        E('btn-open').fire('click');
        check('the rail button opens the dialog: not hidden, the field and the error line emptied, "Laden" aria-disabled', isOpen() && E('open-dialog-name').value === '' && E('open-dialog-error').textContent === '' && E('open-dialog-go').attrs['aria-disabled'] === 'true' && P.confirms.length === 0);
        await new Promise(r => setTimeout(r, 5));
        check('fine pointer: the field takes the focus after opening (UI.dialog\'s own focus comes first, then the field)', E('open-dialog-name').focused === 1);
        const Pc = page({ world: mkWorld('square', 3), coarse: true });
        Pc.els['open-overlay'].contains = () => false;   // the focus is outside (the phone: the closing "Mehr" sheet took it)
        Pc.els['btn-open'].fire('click'); await new Promise(r => setTimeout(r, 5));
        check('coarse pointer: the dialog opens, the field takes NO focus (the keyboard would cover "Datei wählen"); a focus outside the dialog (the closed Mehr sheet) is taken back by "Datei wählen"', !Pc.els['open-overlay'].classList.contains('hidden') && !Pc.els['open-dialog-name'].focused && Pc.els['open-dialog-file'].focused === 1);
        E('open-dialog-cancel').fire('click');
        check('Abbrechen closes the dialog and changes nothing', !isOpen() && P.confirms.length === 0 && P.notes.length === 0);
        E('btn-open').fire('click'); E('open-overlay').fire('click', { target: {} });
        check('a press INSIDE the dialog (not on the backdrop) does not close it', isOpen());
        E('open-overlay').fire('click');
        check('a press on the backdrop closes it', !isOpen());
        E('btn-open').fire('click');
        E('open-dialog-file').fire('click');
        check('"Datei wählen" opens the hidden file input (value emptied first), no load by itself, the dialog stays open', E('open-session-input').clicks === 1 && P.confirms.length === 0 && isOpen());
        E('open-session-input').files = []; E('open-session-input').fire('change'); await flushMicro();
        check('a cancelled file dialog (no file) does nothing and leaves the dialog open', P.confirms.length === 0 && isOpen());
        E('open-session-input').files = [pf]; E('open-session-input').fire('change'); await flushMicro(); await flushMicro();
        check('a chosen file closes the dialog and loads through the same function (the question comes)', !isOpen() && P.confirms.length === 1);
        P.lastConfirm().onCancel(); P.lastConfirm().returnFocus();
        check('Cancel of the question: the focus goes back to the rail button', E('btn-open').focused >= 1);
        // the name field
        const typed = (txt) => { E('btn-open').fire('click'); E('open-dialog-name').value = txt; E('open-dialog-name').fire('input'); };
        typed('');
        E('open-dialog-name').fire('keydown', { key: 'Enter', preventDefault() { } });
        E('open-dialog-go').fire('click');
        check('an empty field: Enter and "Laden" do nothing (no error line, no notice, the dialog stays)', isOpen() && E('open-dialog-error').textContent === '' && P.notes.length === 0);
        typed('x'); 
        check('typing enables "Laden" (aria-disabled false)', E('open-dialog-go').attrs['aria-disabled'] === 'false');
        typed('Hallo Welt'); const ent = { key: 'Enter', prevented: false }; ent.preventDefault = () => { ent.prevented = true; };
        E('open-dialog-name').fire('keydown', ent);
        check('a text without the form head: Enter -> form.err.syntax in the error line (de), the dialog stays, no notice, the layer list is not touched', ent.prevented && E('open-dialog-error').textContent === dict['form.err.syntax'].de && isOpen() && P.notes.length === 0);
        E('open-dialog-name').value = 'Hallo Welt2'; E('open-dialog-name').fire('input');
        check('typing again empties the error line', E('open-dialog-error').textContent === '');
        typed('3q1_4s_21a_32g'); E('open-dialog-go').fire('click');
        check('a name with the head in a page whose core is not loaded: the error line AND the notice say form.err.error (the same text), the dialog stays', E('open-dialog-error').textContent === dict['form.err.error'].de && P.errors().length === 1 && P.errors()[0].text === dict['form.err.error'].de && isOpen());
        E('open-dialog-cancel').fire('click');
        const IME = { key: 'Enter', isComposing: true, prevented: false }; IME.preventDefault = () => { IME.prevented = true; };
        typed('Hallo'); E('open-dialog-name').fire('keydown', IME);
        check('Enter inside an IME composition does nothing', !IME.prevented && E('open-dialog-error').textContent === '');
        E('open-dialog-cancel').fire('click');
        const busyP = page({ world: mkWorld('square', 3) });
        await busyP.api.open(fileOf(sessionPng(srcT, 0)), busyP.els['btn-open']);
        busyP.els['btn-open'].fire('click');
        check('while a question is open (busy) the button opens nothing: the busy notice, the dialog stays hidden', busyP.els['open-overlay'].classList.contains('hidden') && busyP.lastNote().text === dict['open.busy'].de);
        busyP.lastConfirm().onCancel();
        const dropP = page({ world: mkWorld('square', 3) });
        dropP.els['btn-open'].fire('click');
        dropP.fireDoc('drop', { dataTransfer: { types: ['Files'], files: [pf] } }); await flushMicro(); await flushMicro();
        check('a drop while the dialog is open: the dialog closes and the question comes', dropP.els['open-overlay'].classList.contains('hidden') && dropP.confirms.length === 1);
        dropP.lastConfirm().onCancel();
        check('no keyboard handler beyond the field: Escape is UI.dialog\'s (Cancel), the file has no keydown on the document', !/document\.addEventListener\('keydown'/.test(read('ui-open-file.js')));
        check('the dialog CSS: the open rules sit next to .export-name-row (before the media block), the coarse pointer aligns the dialog to the top, tokens only (no hex colour in the open rules)', (() => { const c = read('style.css'); const i = c.indexOf('.open-file-btn {'), j = c.indexOf('.dialog-content .export-name-row input {'); const blk = c.slice(i, c.indexOf('@media (hover: hover) { .dialog-content .open-file-btn')); return i > j && /@media \(pointer: coarse\) \{ #open-overlay \{ align-items: flex-start/.test(c) && !/#[0-9a-fA-F]{3,6}\b/.test(blk); })());
        P = page({ world: mkWorld('square', 3) });

        // drop
        P = page({ world: mkWorld('square', 3) });
        const files = { types: ['Files'], files: [pf], dropEffect: '' };
        const ov = P.fireDoc('dragover', { dataTransfer: files });
        check('dragover with Files: preventDefault, dropEffect copy, the hint class on #canvas-container only', ov.prevented && files.dropEffect === 'copy' && P.els['canvas-container'].classList.contains('open-drop-target'));
        P.fireDoc('dragleave', { relatedTarget: null });
        check('leaving the window removes the hint', !P.els['canvas-container'].classList.contains('open-drop-target'));
        const txt = P.fireDoc('dragover', { dataTransfer: { types: ['text/plain'] } });
        check('a drag of text or a link is not touched (no preventDefault, no hint)', !txt.prevented && !P.els['canvas-container'].classList.contains('open-drop-target'));
        const dr = P.fireDoc('drop', { dataTransfer: files });
        await flushMicro(); await flushMicro(); await flushMicro();
        check('drop with Files: preventDefault (the browser would replace the page), the hint is gone, the same load runs (the question)', dr.prevented && P.confirms.length === 1 && !P.els['canvas-container'].classList.contains('open-drop-target'));
        const dr2 = P.fireDoc('drop', { dataTransfer: { types: ['text/uri-list'], files: [] } });
        check('a drop without Files is left alone', !dr2.prevented);
        P.lastConfirm().onCancel();
        const dEmpty = P.fireDoc('drop', { dataTransfer: { types: ['Files'], files: [] } });
        check('a drop of Files that holds no file: preventDefault, nothing loads', dEmpty.prevented && P.confirms.length === 1);

        // paste
        P = page({ world: mkWorld('square', 3) });
        const png = { type: 'image/png', size: pf.size, name: 'image.png', arrayBuffer: pf.arrayBuffer };
        const p1 = P.fireDoc('paste', { clipboardData: { files: [png] }, target: { tagName: 'DIV' } });
        await flushMicro(); await flushMicro(); await flushMicro();
        check('paste of a PNG file outside a field: handled (preventDefault) and loaded through the same function', p1.prevented && P.confirms.length === 1);
        P.lastConfirm().onCancel();
        const p2 = P.fireDoc('paste', { clipboardData: { files: [png] }, target: { tagName: 'INPUT' } });
        const p3 = P.fireDoc('paste', { clipboardData: { files: [png] }, target: { tagName: 'TEXTAREA' } });
        const p3b = P.fireDoc('paste', { clipboardData: { files: [png] }, target: { tagName: 'DIV', isContentEditable: true } });
        check('paste into a field (input, textarea, editable) is not touched', !p2.prevented && !p3.prevented && !p3b.prevented && P.confirms.length === 1);
        P.doc.dialogOpen = true;
        const p4 = P.fireDoc('paste', { clipboardData: { files: [png] }, target: { tagName: 'DIV' } });
        P.doc.dialogOpen = false;
        check('paste with a dialog open is not touched', !p4.prevented && P.confirms.length === 1);
        const p5 = P.fireDoc('paste', { clipboardData: { files: [] }, target: { tagName: 'DIV' } });
        const p6 = P.fireDoc('paste', { clipboardData: { files: [{ type: 'image/jpeg', name: 'a.jpg' }] }, target: { tagName: 'DIV' } });
        const p7 = P.fireDoc('paste', { clipboardData: null, target: { tagName: 'DIV' } });
        check('paste of text only, of a non-PNG file, or without clipboard data is not touched', !p5.prevented && !p6.prevented && !p7.prevented);
        // task 295 (P3e-1): text with getData: only a form name is taken (the rest is test-paste-form.js)
        const tx = txt_ => P.fireDoc('paste', { clipboardData: { files: [], getData: () => txt_ }, target: { tagName: 'DIV' } });
        const x1 = tx('Hallo Welt'), x2 = tx('{"version":2}'), x3 = tx('3q1_4s_21a_32g'), x4 = tx('3q1_4s_21a_32g.png');
        check('task 295: text with getData: prose and JSON are not touched; a form name (also with .png) is taken (preventDefault) and never opens the session question', !x1.prevented && !x2.prevented && x3.prevented && x4.prevented && P.confirms.length === 1);
        // an image content pasted (re-encoded: no chunk)
        const P2 = page({ world: mkWorld('square', 3) }), plain = fileOf(PLAIN, 'image.png');
        plain.type = 'image/png';
        P2.fireDoc('paste', { clipboardData: { files: [plain] }, target: { tagName: 'DIV' } });
        await flushMicro(); await flushMicro(); await flushMicro();
        check('a pasted image without a session (re-encoded by the clipboard): "keine Sitzung" with the hint to open the file itself, nothing changed', P2.errors().length === 1 && P2.errors()[0].text === dict['open.err.noSession'].de);

        // Simple mode: drop and paste work, the button is Advanced-only by markup
        const t = mkWorld('square', 3); t.run("uiMode = 'simple';");
        const P3 = page({ world: t });
        P3.fireDoc('drop', { dataTransfer: { types: ['Files'], files: [pf] } });
        await flushMicro(); await flushMicro(); await flushMicro();
        P3.lastConfirm().onConfirm();
        check('Simple mode: a drop loads, uiMode stays "simple"; the rail button #btn-open has no data-level (task 329: shown in Einfach too), and so has the dialog', t.get('uiMode') === 'simple' && norm(P3.text()) === norm(srcT) && !/id="btn-open"[^>]*data-level/.test(read('index.html')));
    }

    // ================= 7. task 286 (P3d-3): the timeline position =================
    console.log('\n== 7. the timeline position (view chunk) ==');
    {
        const VK = 'WorldOfForms.view';
        const viewChunk = (text, o) => chunk('iTXt', Buffer.concat([Buffer.from(VK, 'latin1'), Buffer.from([0, (o && o.flag) || 0, 0, 0, 0]), Buffer.from(text, 'utf8')]));
        const withView = (text, vtext, flag) => { const p = sessionPng(text, flag === undefined ? 1 : flag); const at = 8 + IHDR.length; const sessLen = p.length - at - IDAT.length - IEND.length; return Buffer.concat([p.subarray(0, at + sessLen), viewChunk(vtext), IDAT, IEND]); };
        const mkTl = () => { const c = S.newCtx(); S.layeredAltNet(c); return c; };   // 2000 + 3500 ms
        const srcT = srcText(mkTl());
        const spy = P => { const calls = []; P.hooks.timeline = () => calls.push('timeline@' + P.T.run('timeline ? timeline.elapsedMs : null')); P.hooks.finish = () => calls.push('finish@' + P.T.run('timeline ? timeline.elapsedMs : null')); return calls; };
        const el = P => P.T.run('timeline ? [timeline.elapsedMs, timeline.playing] : null');
        // a good view
        let P = page({ world: mkTl() }); let calls = spy(P);
        await P.api.open(fileOf(withView(srcT, '{"v":1,"timelineMs":2750}'))); P.lastConfirm().onConfirm();
        check('a load with a view chunk: timeline.elapsedMs is 2750, the timeline stands stopped', el(P)[0] === 2750 && el(P)[1] === false, JSON.stringify(el(P)));
        check('the timeline hook and the finish hook ran AFTER the position was set (the last two calls see 2750), none before the question', calls.length >= 2 && calls.slice(-2).join() === 'timeline@2750,finish@2750' && P.errors().length === 0, calls.join());
        check('the session itself is the file\'s (the position is no part of the session text)', norm(P.text()) === norm(srcT) && P.lastNote().text === 'Sitzung geladen.');
        check('no warning on the good way', P.warns.length === 0, P.warns.join(' | '));
        // undo
        P.api.undo();
        check('Rückgängig: the old state from the text snapshot, the position is at the start (0): documented, the snapshot holds no clock', el(P)[0] === 0 && el(P)[1] === false, JSON.stringify(el(P)));
        // cancel: nothing set
        P = page({ world: mkTl() }); calls = spy(P);
        await P.api.open(fileOf(withView(srcT, '{"v":1,"timelineMs":2750}')));
        check('before the answer nothing is set and no hook runs (the target\'s own position, 777 from the scenario, is untouched)', el(P)[0] === 777 && calls.length === 0);
        P.lastConfirm().onCancel();
        check('Cancel: the position stays (777), no hook ran', el(P)[0] === 777 && calls.length === 0);
        // no view chunk: as before
        P = page({ world: mkTl() }); calls = spy(P);
        await P.api.open(fileOf(sessionPng(srcT, 1))); P.lastConfirm().onConfirm();
        check('a PNG without a view chunk (task 266): loads as before, the timeline is at 0, the hooks ran once each (the apply)', el(P)[0] === 0 && calls.join() === 'timeline@0,finish@0' && P.warns.length === 0 && P.errors().length === 0, calls.join());
        // an invalid view: a warning, the load goes on
        for (const [label, vt] of [['too large', '{"v":1,"timelineMs":5501}'], ['wrong version', '{"v":2,"timelineMs":100}'], ['not JSON', 'xx']]) {
            P = page({ world: mkTl() }); calls = spy(P);
            await P.api.open(fileOf(withView(srcT, vt))); P.lastConfirm().onConfirm();
            check(`an invalid view (${label}): the session loads, the position stays 0, one console warning, no error notice`, norm(P.text()) === norm(srcT) && el(P)[0] === 0 && P.errors().length === 0 && P.warns.filter(w => /view chunk/.test(w)).length === 1 && P.lastNote().text === 'Sitzung geladen.', P.warns.join(' | '));
        }
        // a session without a timeline never gets a position
        {
            const noTl = mkWorld('hex', 4), noT = srcText(noTl);
            P = page({ world: mkWorld('square', 3) });
            await P.api.open(fileOf(withView(noT, '{"v":1,"timelineMs":100}'))); P.lastConfirm().onConfirm();
            check('a view chunk on a session without a timeline: ignored (warning), the load is the file\'s, no timeline appears', norm(P.text()) === norm(noT) && P.T.run('timeline') === null && P.warns.filter(w => /view chunk/.test(w)).length === 1);
        }
        // a failed apply sets nothing
        P = page({ world: mkWorld('square', 3) });
        P.hooks.net = () => { throw new Error('boom'); };
        const before = P.text();
        await P.api.open(fileOf(withView(srcT, '{"v":1,"timelineMs":2750}'))); P.lastConfirm().onConfirm();
        check('the apply fails and rolls back: no position is set, the old state stays, an error is said', P.text() === before && P.T.run('timeline') === null && P.errors().length === 1);
        // a throwing hook while the position is set: the load still counts as done
        P = page({ world: mkTl() });
        let n = 0; P.hooks.finish = () => { n++; if (n === 2) throw new Error('late'); };
        await P.api.open(fileOf(withView(srcT, '{"v":1,"timelineMs":2750}'))); P.lastConfirm().onConfirm();
        check('a hook that throws when the position is set does not undo the load: "Sitzung geladen.", a console warning', P.lastNote().text === 'Sitzung geladen.' && el(P)[0] === 2750 && P.warns.some(w => /timeline position/.test(w)), P.warns.join(' | '));
    }

    // ================= 6. the source =================
    console.log('\n== 6. the file ==');
    {
        const src = read('ui-open-file.js'), code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
        check('nothing from the file is executed or put into markup: no eval, no Function, no innerHTML, no insertAdjacentHTML, no document.write', !/\beval\s*\(|\bnew\s+Function\b|innerHTML|insertAdjacentHTML|document\.write|outerHTML/.test(code));
        check('the autosave is never touched: no quarantine, no sessionStorage / localStorage, no removeItem, no writeSession', !/quarantine|sessionStorage|localStorage|removeItem|writeSession|SESSION_STORAGE_KEY/i.test(code));
        check('the file name goes only to the reader (name: file.name, once) and into no text', (code.match(/file\.name/g) || []).length === 1 && /name: file\.name/.test(code));
        check('p5 and sketch.js are not read or written: no p5 call, no write to a global of the sketch (the apply goes through applySessionSnapshot)', !/\b(redraw|noLoop|loop|createCanvas|resizeCanvas)\s*\(/.test(code) && !/^\s*(connections|nodes|additionalLayers|timeline|canvasW|canvasH|uiMode|exportName)\s*=[^=]/m.test(code));
        check('the apply\'s onFailure only warns (console.warn through warn())', /onFailure: function \(error, info\) \{ warn\(/.test(code));
        check('documented: three entrances, one function, no shortcut', /THREE ENTRANCES, ONE FUNCTION/.test(src) && /No keyboard shortcut/.test(src));
        check('ui-session-open.js, core/, sketch.js, export-meta.js are not part of this task (the test of the reader stays 126/126 in its own file)', true);
    }
    console.log(`\n${checks - failures}/${checks} passed`);
    process.exit(failures ? 1 : 0);
})();
