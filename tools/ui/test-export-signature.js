/*
 * tools/ui/test-export-signature.js - task 259 (P2): "Name aus Muster" in the Download dialog.
 *   1. markup, keys (de/en), page loading, cache name;  2. the button in a stub DOM driven by the REAL core files and the REAL ui-export.js: click, locks and their reasons, the bar tail, the stale hint, de/en
 *   3. the invariant: exportFileBase(stem) = stem for every single key up to ordnung 6, the empty field keeps world_of_forms;  4. scope: sketch.js, core/export.js unchanged against 25fead3a
 *   node tools/ui/test-export-signature.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const cp = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
let failures = 0, checks = 0;
const check = (name, ok, detail) => { checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); };
process.on('uncaughtException', e => { console.log('FAIL  the test run itself crashed: ' + (e && e.stack)); process.exit(1); });
const i18n = require('../../ui-i18n.js'), dict = i18n.DICT;
const KEYS = ['export.name.fromPattern', 'export.sig.display', 'export.sig.file', 'export.sig.scope', 'export.sig.stale', 'export.sig.no.lines', 'export.sig.no.layers', 'export.sig.no.net', 'export.sig.no.symmetry', 'export.sig.no.free', 'export.sig.no.long'];

console.log('== 1. markup, keys, loading ==');
{
    const html = read('index.html'), gal = read('gallery.html'), harm = read('color-harmony/ui/index.html');
    const btn = /<button[^>]*id="export-name-from-pattern"[^>]*>/.exec(html), note = /<span[^>]*id="export-signature-note"[^>]*>/.exec(html);
    check('index.html: button #export-name-from-pattern (type=button, aria-disabled, class format-btn, data-i18n, NO disabled, NO data-level: both modes) right after #export-name, inside the Download dialog', !!btn && /type="button"/.test(btn[0]) && /aria-disabled="/.test(btn[0]) && /class="format-btn"/.test(btn[0]) && /data-i18n="export\.name\.fromPattern"/.test(btn[0]) && !/ disabled/.test(btn[0]) && !/data-level/.test(btn[0]) && /<div id="export-overlay"[\s\S]*?id="export-name"[\s\S]*?id="export-name-from-pattern"/.test(html));
    check('index.html: note #export-signature-note with aria-live="polite", no data-level', !!note && /aria-live="polite"/.test(note[0]) && !/data-level/.test(note[0]));
    check('the keys exist in both languages', KEYS.every(k => dict[k] && dict[k].de && dict[k].en));
    check('the German of the button in the markup equals the dictionary', />Name aus Muster<\/button>/.test(html) && dict['export.name.fromPattern'].de === 'Name aus Muster');
    const order = ['core/orbits.js', 'core/catalog.js', 'core/signature.js', 'ui-export.js'].map(f => html.indexOf('<script src="' + f + '?v='));
    check('index.html loads core/catalog.js and core/signature.js after core/orbits.js and before ui-export.js', order.every(i => i > 0) && order[0] < order[1] && order[1] < order[2] && order[2] < order[3], order.join());
    const cn = require('./cache-name').inspect(), VER = cn.name;   // task 302: name, counts, predecessor live in tools/ui/cache-name.js
    check('one cache name (' + VER + ') in the agreed places, the predecessor nowhere; the two new tags carry it', cn.identical.ok && cn.counts.ok && cn.noPredecessor.ok && cn.larger.ok && html.includes('core/signature.js?v=' + VER) && html.includes('core/catalog.js?v=' + VER), cn.counts.detail);
    const galTags = [...gal.matchAll(/<script src="([^"?]+)\?v=/g)].map(m => m[1]), gi = f => galTags.indexOf(f);
    check('gallery.html loads core/signature.js exactly once, after core/catalog.js and core/tiling.js and before gallery-render.js; the Harmony page does not', galTags.filter(f => f === 'core/signature.js').length === 1 && gi('core/catalog.js') >= 0 && gi('core/catalog.js') < gi('core/signature.js') && gi('core/tiling.js') < gi('core/signature.js') && gi('core/signature.js') < gi('gallery-render.js') && !harm.includes('core/signature.js'), galTags.join());
    const css = read('style.css'), pos = css.indexOf('export-name-from-pattern'), phone = css.indexOf('html.ph');
    check('style.css: the rules of task 259 exist (44 px button, note) and carry no html.ph', pos > 0 && /#export-name-from-pattern \{ min-height: 44px/.test(css) && /export-signature-note \{[^}]*color-secondary/.test(css) && !/export-name-from-pattern[^{]*html\.ph|html\.ph[^{]*export-name-from-pattern|html\.ph[^{]*export-signature/.test(css));
}

console.log('\n== 2. the button, driven by the real files ==');
function makeEl(id) {
    const attrs = {}, handlers = {};
    return { id, value: '', textContent: '', classList: { _c: new Set(), contains(c) { return this._c.has(c); }, add(c) { this._c.add(c); }, remove(c) { this._c.delete(c); } },
        setAttribute(k, v) { attrs[k] = String(v); }, getAttribute(k) { return k in attrs ? attrs[k] : null; }, removeAttribute(k) { delete attrs[k]; }, hasAttribute(k) { return k in attrs; },
        addEventListener(t, f) { (handlers[t] = handlers[t] || []).push(f); }, dispatchEvent(ev) { (handlers[ev.type] || []).forEach(f => f(ev)); return true; }, _attrs: attrs };
}
function world() {
    const els = { 'export-name': makeEl('export-name'), 'export-name-from-pattern': makeEl('export-name-from-pattern'), 'export-signature-note': makeEl('export-signature-note'), 'export-signature-explain': makeEl('export-signature-explain'), 'export-signature-more': makeEl('export-signature-more'), 'export-overlay': makeEl('export-overlay') };
    const syncs = [], marks = [];
    const sb = { console, Math, Number, Object, Error, Set, Map, WeakMap, JSON, String, Array, Infinity, NaN, parseInt, Event: function (type, o) { this.type = type; Object.assign(this, o); },
        MutationObserver: function () { this.observe = () => {}; }, document: { getElementById: id => els[id] || null, activeElement: null }, radians: d => d * Math.PI / 180, degrees: r => r * 180 / Math.PI, cos: Math.cos, sin: Math.sin, sqrt: Math.sqrt, atan2: Math.atan2, PI: Math.PI, abs: Math.abs,
        dist: (a, b, c, d) => Math.hypot(c - a, d - b) };
    sb.window = { uiI18n: i18n, sessionWriter: { markDirty() { marks.push(1); } } };
    sb.UI = { t: (k, p) => i18n.t(k, p), onSync: f => syncs.push(f) };
    vm.createContext(sb);
    for (const f of ['core/forms.js', 'core/symmetry.js', 'core/orbits.js', 'core/catalog.js', 'core/signature.js', 'core/export.js']) vm.runInContext(read(f), sb, { filename: f });
    vm.runInContext("let exportName = ''; let connections = []; let additionalLayers = []; let symmetryMode = 'rotation_reflection6'; let altNetSeed = null; let baseNetTransform = null; let currentShape = 'square'; let nodeCount = 4; let gridSpec = { shape: 'square', ordnung: 3, lage: 1 }; let netTransformNow = () => baseNetTransform;", sb);
    // task 299: the name field asks window.formGate (the REAL one of ui-open-file.js) before the parser; the page loads ui-open-file.js before ui-export.js
    sb.document.addEventListener = () => {}; sb.document.querySelector = () => null;
    sb.window.UI = { t: (k, p) => i18n.t(k, p), notify() { return {}; }, notifyClear() {} };
    vm.runInContext(read('ui-open-file.js'), sb, { filename: 'ui-open-file.js' });
    vm.runInContext(read('ui-export.js'), sb, { filename: 'ui-export.js' });
    const run = s => vm.runInContext(s, sb), btn = els['export-name-from-pattern'], note = els['export-signature-note'], explain = els['export-signature-explain'], more = els['export-signature-more'], input = els['export-name'];
    const pairFor = (grid, token) => run(`(() => { const t = getLineKeyTable(${JSON.stringify(grid)}); return pairForLineKey(t, parseLineKey(${JSON.stringify(token)})); })()`);
    const setGrid = (shape, ordnung, lage) => { run(`currentShape = ${JSON.stringify(shape)}; nodeCount = toLegacy(${JSON.stringify({ shape, ordnung, lage: 1 })}); gridSpec = ${JSON.stringify({ shape, ordnung, lage })};`); };
    const tick = () => syncs.forEach(f => f());
    return { sb, run, btn, note, explain, more, input, els, marks, pairFor, setGrid, tick, click: () => btn.dispatchEvent({ type: 'click' }) };
}
function lines(w, grid, tokens) { w.setGrid(grid.shape, grid.ordnung, grid.lage); w.run('connections = ' + JSON.stringify(tokens.map(t => w.pairFor(grid, t)))); w.tick(); }
const SQ3 = { shape: 'square', ordnung: 3, lage: 1 };
{
    const w = world();
    check('start: no lines -> locked, the reason in the note and in the title, aria-disabled="true", nothing written', w.btn.getAttribute('aria-disabled') === 'true' && w.note.textContent === dict['export.sig.no.lines'].de && w.btn.getAttribute('title') === dict['export.sig.no.lines'].de && w.run('exportName') === '');
    w.click(); check('a click on a locked button does nothing (the field stays empty, no autosave mark)', w.input.value === '' && w.run('exportName') === '' && w.marks.length === 0);
    lines(w, SQ3, ['32g', '21a']);
    check('two lines, whole main group: open (aria-disabled="false", no title); the note is empty and the explanation holds display name, file name, the scope sentence (task 291)', w.btn.getAttribute('aria-disabled') === 'false' && !w.btn.hasAttribute('title') && w.note.textContent === '' && w.note.getAttribute('data-state') === 'ok' && w.explain.textContent === 'Anzeige: 3q1/4* 21a+32g\nDateiname: 3q1_4s_21a_32g\n' + dict['export.sig.scope'].de, JSON.stringify(w.note.textContent));
    w.run('connections.push([3])'); w.tick();
    check('an unfinished line ([id], a press on the dialog over a node starts one in the sketch) is no line of the pattern: the button stays open with the same name', w.btn.getAttribute('aria-disabled') === 'false' && w.explain.textContent.includes('Dateiname: 3q1_4s_21a_32g'));
    w.click();
    check('click: the field and exportName hold the file form 3q1_4s_21a_32g; the autosave was told (the field\'s own input event)', w.input.value === '3q1_4s_21a_32g' && w.run('exportName') === '3q1_4s_21a_32g' && w.marks.length === 1);
    check('what the click wrote is a name the file system keeps: exportFileStem() is the form itself; the name parses back', w.run('exportFileStem()') === '3q1_4s_21a_32g' && w.run("sigParseFile('3q1_4s_21a_32g').ok") === true);
    check('no stale hint right after the click', !w.note.textContent.includes(dict['export.sig.stale'].de));
    lines(w, SQ3, ['32g']);
    check('the pattern changes: the field still holds the old form -> the hint "Name passt nicht mehr zum Muster" is added, the field is not changed', w.note.textContent.endsWith(dict['export.sig.stale'].de) && w.input.value === '3q1_4s_21a_32g');
    w.input.value = 'Mein Muster'; w.input.dispatchEvent({ type: 'input' });
    check('a field that does not look like a file form gets no hint', !w.note.textContent.includes(dict['export.sig.stale'].de));
    w.run("exportName = ''"); w.input.value = ''; w.input.dispatchEvent({ type: 'input' });
    check('an empty field stays empty without a click; the default stem stays world_of_forms', w.run('exportFileStem()') === 'world_of_forms');
}
{
    const w = world();
    // the bar last: the tail
    const t = w.run(`getLineKeyTable(${JSON.stringify(SQ3)}).entries.filter(e => e.key.gegen).map(e => e.token)`);
    lines(w, SQ3, [t[t.length - 1]]);
    w.click();
    const v = w.input.value, m = /^(.*-)_x([0-9a-f]{6})$/.exec(v);
    check('a bar token last: the field gets the tail _x + the 6-hex check value of the file form (' + v + '); exportFileBase keeps it whole', !!m && m[2] === w.run(`sigCheckValue(${JSON.stringify(m ? m[1] : '')})`) && w.run('exportFileStem()') === v && w.explain.textContent.includes('Dateiname: ' + v) && w.run(`sigParseFile(${JSON.stringify(v)}).ok`) === true, v);
    // the pure rotation
    w.run("symmetryMode = 'rotation3'"); lines(w, SQ3, ['32g']); w.click();
    check('the pure rotation gives the rotation form (group 4r)', /^3q1_4r_(23|32)g$/.test(w.input.value), w.input.value);
}
{
    const lockCases = [
        ['layers', w => { w.run('additionalLayers = [{}]'); }],
        ['net', w => { w.run("baseNetTransform = { kind: 'geometric' }"); }],
        ['net', w => { w.run("altNetSeed = { p: 3, q: 3 }"); }],
        ['symmetry', w => { w.run("symmetryMode = 'mirror'"); }],
        ['free', w => { w.run('connections = [[1, 999999]]'); }],
        ['lines', w => { w.run('connections = []'); }],
    ];
    for (const [reason, fn] of lockCases) {
        const w = world(); lines(w, SQ3, ['32g']); const open = w.btn.getAttribute('aria-disabled') === 'false'; fn(w); w.tick();
        check(`lock "${reason}": open before, locked after, the reason in the title and the note (de), a click writes nothing`, open && w.btn.getAttribute('aria-disabled') === 'true' && w.btn.getAttribute('title') === dict['export.sig.no.' + reason].de && w.note.textContent.startsWith(dict['export.sig.no.' + reason].de) && (w.click(), w.input.value === ''));
    }
    // the order: the first match wins
    const w = world(); lines(w, SQ3, ['32g']); w.run("additionalLayers = [{}]; symmetryMode = 'mirror'; baseNetTransform = { kind: 'x' }"); w.tick();
    check('order: layers before net before symmetry (the first match gives the reason)', w.note.textContent.startsWith(dict['export.sig.no.layers'].de));
    // too long: more than 60 characters
    const g = { shape: 'square', ordnung: 4, lage: 2 }, w2 = world(), toks = w2.run(`getLineKeyTable(${JSON.stringify(g)}).entries.slice(30, 50).map(e => e.token)`);
    lines(w2, g, toks);
    check('too long (20 lines, over 60 characters): locked with the reason "long", a form of a few lines on the same grid is open', w2.btn.getAttribute('aria-disabled') === 'true' && w2.note.textContent.startsWith(dict['export.sig.no.long'].de) && (lines(w2, g, toks.slice(0, 5)), w2.btn.getAttribute('aria-disabled') === 'false'));
    // curve, size and colour do not lock
    const w3 = world(); lines(w3, SQ3, ['32g']); w3.run("var curveType = { kind: 'curve' }; var shapeSizeFactorX = 3, shapeSizeFactorY = 5;"); w3.tick();
    check('curve kind and size X x Y do not lock (the note says the form only)', w3.btn.getAttribute('aria-disabled') === 'false' && w3.explain.textContent.includes(dict['export.sig.scope'].de));
    // English
    i18n.setLang('en');
    const w4 = world(); lines(w4, SQ3, ['32g', '21a']);
    check('English: display, file name, scope and a reason in English', w4.explain.textContent === 'Display: 3q1/4* 21a+32g\nFile name: 3q1_4s_21a_32g\n' + dict['export.sig.scope'].en && (w4.run("additionalLayers = [{}]"), w4.tick(), w4.note.textContent === dict['export.sig.no.layers'].en && w4.btn.getAttribute('title') === dict['export.sig.no.layers'].en));
    w4.run('additionalLayers = []'); w4.tick(); i18n.setLang('de'); w4.tick();
    check('a language switch is followed on the next tick', w4.explain.textContent.startsWith('Anzeige: '));
}

console.log('\n== 2b. task 291: the note shows only the reason or the stale hint; the explanation holds the success lines ==');
{
    const w = world();
    check('locked: data-state="locked", the reason in the note, the explanation empty, the "?" not expanded', w.note.getAttribute('data-state') === 'locked' && w.note.textContent === dict['export.sig.no.lines'].de && w.explain.textContent === '' && w.more.getAttribute('aria-expanded') !== 'true');
    lines(w, SQ3, ['32g']);
    check('open: data-state="ok", the note is empty (the CSS hides an empty note)', w.note.getAttribute('data-state') === 'ok' && w.note.textContent === '');
    w.explain.removeAttribute('hidden'); w.more.setAttribute('aria-expanded', 'true');
    w.run('additionalLayers = [{}]'); w.tick();
    check('locking folds an open explanation (hidden set, aria-expanded false) and empties it', w.explain.hasAttribute('hidden') && w.more.getAttribute('aria-expanded') === 'false' && w.explain.textContent === '' && w.note.getAttribute('data-state') === 'locked');
    w.run('additionalLayers = []'); lines(w, SQ3, ['32g']); w.click();
    lines(w, SQ3, ['21a']);
    check('the stale hint stays in the note while the button is open (data-state ok); the explanation holds the new facts', w.note.getAttribute('data-state') === 'ok' && w.note.textContent === dict['export.sig.stale'].de && w.explain.textContent.startsWith('Anzeige: '));
    const html = read('index.html'), css = read('style.css');
    const more = /<button[^>]*id="export-signature-more"[^>]*>/.exec(html);
    check('markup: the "?" is type=button, class export-more, aria-expanded="false", aria-controls the explanation, title = aria-label (the same text), data-i18n-label', !!more && /type="button"/.test(more[0]) && /class="export-more"/.test(more[0]) && /aria-expanded="false"/.test(more[0]) && /aria-controls="export-signature-explain"/.test(more[0]) && /title="Mehr zum Namen aus Muster"/.test(more[0]) && /aria-label="Mehr zum Namen aus Muster"/.test(more[0]) && /data-i18n-label="export\.sig\.more"/.test(more[0]));
    check('markup: the explanation #export-signature-explain is hidden at the start; the button keeps aria-describedby="export-signature-note"', /id="export-signature-explain"[^>]*\shidden/.test(html) && /id="export-name-from-pattern"[^>]*aria-describedby="export-signature-note"/.test(html));
    check('CSS: the button is in the label row (grid-row: 1, grid-column: 2), the field spans the row below, the "?" is hidden while the note is locked; no html.ph', /#export-name-from-pattern \{[^}]*grid-column: 2; grid-row: 1/.test(css) && /#export-name \{ grid-column: 1 \/ -1; grid-row: 2/.test(css) && /export-signature-note\[data-state="locked"\] ~ \.export-more \{ display: none/.test(css) && !/html\.ph[^{]*export-(more|signature)/.test(css));
    check('keys export.sig.more in de and en', dict['export.sig.more'].de === 'Mehr zum Namen aus Muster' && dict['export.sig.more'].en === 'More about the name from the pattern');
}

console.log('\n== 3. the invariant and the default ==');
{
    const w = world(), bad = [];
    let n = 0, tails = 0;
    for (const shape of ['triangle', 'square', 'hex']) for (const lage of [1, 2]) for (let o = 1; o <= 6; o++) {
        const grid = { shape, ordnung: o, lage };
        w.run(`(() => { globalThis.__T = getLineKeyTable(${JSON.stringify(grid)}); })()`);
        const toks = w.run('__T.entries.map(e => e.token)');
        for (const tk of toks) {
            const stem = w.run(`(() => { const e = __T.byToken.get(${JSON.stringify(tk)}); return sigStemOf(sigFormFromKeys(${JSON.stringify(grid)}, [e.key])); })()`);
            n++; if (/_x[0-9a-f]{6}$/.test(stem)) tails++;
            if (w.run(`exportFileBase(${JSON.stringify(stem)})`) !== stem || stem.length > 60) bad.push(stem);
        }
    }
    check(`for all ${n} single keys of the 36 nets: exportFileBase(stem) = stem and at most 60 characters (${tails} with the tail)`, bad.length === 0 && n === 12683 && tails > 2000, bad.slice(0, 3).join());
    check('the empty field keeps the old stem world_of_forms and the old file names', world().run("exportFileStem() === 'world_of_forms' && exportFileName('world_of_forms.json') === 'world_of_forms.json'"));
}

console.log('\n== 4. scope ==');
{
    const r = cp.spawnSync('git', ['diff', '--name-only', '25fead3a'], { cwd: ROOT, encoding: 'utf8' });
    const files = (r.stdout || '').split('\n').filter(Boolean);
    check('against 25fead3a (task 296: sketch.js left out, changed on purpose at six approved places; task 328: core/facecolor.js left out, newFaceAnchor() only; task 329: test-phone-config.js left out, btn-paste-pattern -> btn-open only): core/export.js, core/faces.js, core/forms.js, core/orbits.js, output-pins.json are untouched', r.status === 0 && !files.some(f => ['core/export.js', 'core/faces.js', 'core/forms.js', 'core/orbits.js', 'tools/presets/output-pins.json'].includes(f)) && !files.some(f => /^tools\/ui\/baseline-/.test(f) && !/^tools\/ui\/baseline-(farbe-327l?|ordnung4-(netzart|grenz|farbe)|open-(netzart|grenz))(-simple)?\.json$/.test(f) /* task 327: the two Farbe-tab baselines of the equal-lightness switch */), files.join());
}
console.log(`\n${checks - failures}/${checks} checks passed`);
console.log(failures === 0 ? 'PASS' : 'FAIL');
process.exit(failures === 0 ? 0 : 1);
