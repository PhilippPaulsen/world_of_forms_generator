// tools/gallery/test-register-actions.js - task 305 (P6a part 2): the operation of the register view (search, recently viewed, hash, selection / actions, combine),
// driven with the REAL scripts of gallery.html in a vm (gallery.js is not loaded: initRegister is called by the test). Sabotage: one mutated copy of a real file per class.
//   node tools/gallery/test-register-actions.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..', '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const HTML = read('gallery.html');
const SCRIPTS = [...HTML.matchAll(/<script\s+src="([^"]+)"[^>]*><\/script>/g)].map(m => m[1].replace(/\?.*$/, '')).filter(s => s !== 'gallery.js' && s !== 'ui.js');   // ui.js needs a real DOM (dataset, events); the register guards its absence (typeof UI); the smoke test and the browser load it

// ---- a DOM that is enough for the register view: ids from gallery.html, classes, attributes, focus, events ------------------------------------------------
class El {
    constructor(tag, id) { this.tagName = tag; this.id = id || ''; this.attrs = {}; this.children = []; this.parent = null; this.listeners = {}; this._text = ''; this.innerHTML = ''; this.hidden = false; this.disabled = false; this.value = ''; this.style = {}; this.cls = new Set();
        const self = this; this.classList = { add(c) { self.cls.add(c); }, remove(c) { self.cls.delete(c); }, contains(c) { return self.cls.has(c); }, toggle(c, on) { if (on === undefined ? !self.cls.has(c) : on) self.cls.add(c); else self.cls.delete(c); } }; }
    set className(v) { this.cls = new Set(String(v).split(/\s+/).filter(Boolean)); }
    get className() { return [...this.cls].join(' '); }
    set textContent(v) { this._text = String(v); this.children.forEach(c => { c.parent = null; }); this.children = []; }
    get parentNode() { return this.parent; }
    get firstChild() { return this.children[0] || null; }
    get textContent() { return this._text + this.children.map(c => c.textContent || '').join(''); }
    appendChild(c) { c.parent = this; this.children.push(c); return c; }
    insertBefore(c, ref) { c.parent = this; const i = this.children.indexOf(ref); if (i < 0) this.children.push(c); else this.children.splice(i, 0, c); return c; }
    remove() { if (this.parent) this.parent.children = this.parent.children.filter(x => x !== this); this.parent = null; }
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = String(v); }
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
    removeAttribute(k) { delete this.attrs[k]; }
    addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }
    fire(ev, extra) { const e = Object.assign({ type: ev, key: '', defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() { }, target: this }, extra); for (const f of this.listeners[ev] || []) f(e); if (e.bubbles !== false && this.parent) this.parent._bubble(ev, e); return e; }
    _bubble(ev, e) { for (const f of this.listeners[ev] || []) f(e); if (this.parent) this.parent._bubble(ev, e); }
    click() { return this.fire('click'); }
    focus() { this.ownerDoc.activeElement = this; }
    walk(fn) { for (const c of this.children) { fn(c); c.walk(fn); } }
    matches(sel) {
        const m = /^([a-z0-9]*)((?:\.[a-z0-9_-]+)*)(?:\[([a-z-]+)(?:="([^"]*)")?\])?$/i.exec(sel);
        if (!m) return false;
        if (m[1] && this.tagName !== m[1]) return false;
        for (const c of m[2].split('.').filter(Boolean)) if (!this.cls.has(c)) return false;
        if (m[3]) { const v = this.getAttribute(m[3]); if (v === null || (m[4] !== undefined && v !== m[4])) return false; }
        return true;
    }
    querySelectorAll(sel) { const out = []; this.walk(n => { if (n.matches(sel)) out.push(n); }); return out; }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    closest(sel) { for (let n = this; n; n = n.parent) if (n.matches(sel)) return n; return null; }
    scrollIntoView() { }
}

function makeDom(opts) {
    const byId = new Map();
    const document = { activeElement: null, listeners: {},
        getElementById(id) { return byId.get(id) || null; },
        createElement(tag) { const e = new El(tag); e.ownerDoc = document; return e; },
        createDocumentFragment() { const e = new El('fragment'); e.ownerDoc = document; return e; },
        createTextNode(t) { const e = new El('#text'); e.ownerDoc = document; e._text = String(t); return e; },
        querySelector: () => null, querySelectorAll: () => [], addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); },
        body: null, execCommand: () => !!(opts && opts.exec) };
    for (const m of HTML.matchAll(/<([a-z0-9]+)\b([^>]*)\bid="([^"]+)"([^>]*)>/g)) {
        const el = document.createElement(m[1]); el.id = m[3];
        const attrs = m[2] + ' ' + m[4];
        for (const a of attrs.matchAll(/\s([a-z-]+)(?:="([^"]*)")?/g)) { if (a[1] === 'id') continue; if (a[1] === 'class') el.className = a[2]; else if (a[1] === 'hidden') el.hidden = true; else el.attrs[a[1]] = a[2] === undefined ? '' : a[2]; }
        if (m[1] === 'button') el.attrs.type = el.attrs.type || 'submit';
        byId.set(m[3], el);
    }
    document.body = document.createElement('body');
    return { document, byId };
}

function makeStorage(mode) {   // mode: 'ok' | 'throw' | 'absent'
    const mem = new Map();
    if (mode === 'absent') return null;
    const boom = () => { throw new Error('storage blocked'); };
    return { mem, getItem: k => mode === 'throw' ? boom() : (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mode === 'throw' ? boom() : void mem.set(k, String(v)), removeItem: k => mode === 'throw' ? boom() : void mem.delete(k) };
}

// One page: the scripts of gallery.html in order (spies go in just before the register script), then initRegister().
function bootPage(files, opts) {
    opts = opts || {};
    const dom = makeDom(opts), handlers = {}, clip = { text: null, mode: opts.clipboard || 'ok' };
    const storage = makeStorage(opts.storage || 'ok');
    const sandbox = { console: { log() { }, warn() { }, info() { }, error() { } }, document: dom.document, setTimeout, clearTimeout, URLSearchParams, URL, Promise, performance,
        navigator: opts.clipboard === 'absent' ? {} : { clipboard: { writeText: async t => { if (clip.mode === 'reject') throw new Error('denied'); clip.text = t; } } },
        location: { href: 'http://localhost/gallery.html', search: '', pathname: '/gallery.html', origin: 'http://localhost', hash: opts.hash || '' },
        addEventListener: (ev, fn) => { (handlers[ev] = handlers[ev] || []).push(fn); }, matchMedia: () => ({ matches: false, addEventListener() { } }),
        fetch: async () => ({ ok: false, status: 404, text: async () => '' }) };
    if (storage) sandbox.localStorage = storage;
    const ctx = vm.createContext(sandbox);
    ctx.window = ctx; ctx.innerWidth = opts.width || 1280;
    const errors = [];
    for (const rel of SCRIPTS) {
        if (rel === 'gallery-register.js') vm.runInContext(`(function(){ const p = sigParseFile; globalThis.__spy = { parse: 0, args: [] }; sigParseFile = function (t) { __spy.parse++; __spy.args.push(t); const m = /^([0-9]+)[dqs]/.exec(String(t)); if (m && +m[1] > 12) return { ok: false, reason: 'spy: order over the ceiling is never built' }; return p(t); }; })();`, ctx);
        const text = files[rel] !== undefined ? files[rel] : read(rel);
        try { vm.runInContext(text, ctx, { filename: rel }); } catch (e) { errors.push(rel + ': ' + String(e.message).slice(0, 120)); }
    }
    try { vm.runInContext('initRegister()', ctx); } catch (e) { errors.push('initRegister: ' + String(e.message).slice(0, 160)); }
    return { dom, ctx, handlers, storage, clip, errors, R: code => vm.runInContext(code, ctx),
        el: id => dom.document.getElementById(id),
        search(text) { this.el('reg-search-input').value = text; this.el('reg-search').fire('submit'); },
        msg() { return this.el('reg-msg').textContent; },
        live() { return this.el('reg-live').textContent; },   // task 319f: a confirmation is a notice (UI.notify); this test page has no ui.js, so it is announced directly
        hit() { return this.el('reg-list').querySelectorAll('button.reg-hit').map(b => b.getAttribute('data-file')); },
        focusedFile() { const a = dom.document.activeElement; return a && a.getAttribute ? a.getAttribute('data-file') : null; },
        tiles() { return this.el('reg-list').querySelectorAll('button.reg-tile'); },
        state() { return JSON.parse(this.R('JSON.stringify({ shape: regState.shape, order: regState.order, lage: regState.lage, group: regState.group })')); } };
}

// ---- the suite: returns the names of the failed checks ----------------------------------------------------------------------------------------------
const TALLY = { n: 0, bad: 0 };   // K8: the checks of the real run plus one per sabotage, for the last line
async function suite(files, log) {
    const fails = [];
    const check = (name, ok, detail) => { if (log) TALLY.n++; if (log && !ok) TALLY.bad++; if (log) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + String(detail).slice(0, 150) + ']' : ''}`); if (!ok) fails.push(name); };
    const T = async (name, fn) => { try { await fn(); } catch (e) { check(name, false, 'threw: ' + String(e && e.stack).slice(0, 220)); } };
    const html = files['gallery.html'] !== undefined ? files['gallery.html'] : HTML;
    const P0 = bootPage(files);
    check('the page boots without an error', P0.errors.length === 0, P0.errors.join(' | '));
    const R = P0.R;
    // sample forms of net 4q2 (data of the real functions)
    const S = JSON.parse(R(`JSON.stringify((function () {
        const spec = regNetSpec('square', 4, 2), M = regMainForms(spec), RO = regRotationForms(spec), keyOf = e => e.key;
        const one = M[10], chiral = RO.find(e => e.h === 1), mirror = RO.find(e => e.h === -1), achiral = RO.find(e => e.h === 0);
        const two = sigFormFromKeys(spec, [M[3].key, M[40].key]), three = sigFormFromKeys(spec, [M[3].key, M[40].key, M[60].key]);
        const rot2 = sigFormFromRotationLines(spec, [{ key: chiral.key, h: 1 }, { key: RO.find(e => e.h === -1 && e.family.z1 !== chiral.family.z1).key, h: -1 }]);
        return { one: one.file, oneDisp: one.display, chiral: chiral.file, chiralDisp: chiral.display, mirror: mirror.file, mirrorDisp: mirror.display, achiral: achiral.file, two: two.file, twoDisp: two.display, three: three.file, rot2: rot2.file, rot2Disp: rot2.display,
            ambMain: '4q2_4s_32g', ambRot: '4q2_4r_32g', ambText: '4q2/4* 32g' };
    })())`));
    const orbit1 = f => R(`regOrbitFiles(sigParseFile(${JSON.stringify(f)}).form)[0]`);

    // 1. search: every kind of input finds the form: net, group, page, the tile highlighted and focused, the message, an entry in recently --------------------------------
    const kinds = [
        ['file form, main group', S.one, S.one], ['file form, rotation (chiral)', S.chiral, S.chiral], ['file form, rotation (achiral)', S.achiral, S.achiral], ['file form with 2 orbits', S.two, S.two], ['file form with 3 orbits', S.three, S.three],
        ['rotation form with 2 orbits, mixed hands', S.rot2], ['with .png', S.one + '.png', S.one], ['with .PNG (case)', S.one + '.PNG', S.one], ['with .svg', S.one + '.svg', S.one], ['with .json', S.one + '.json', S.one], ['with .session.json', S.one + '.session.json', S.one],
        ['with a Windows path and .png', 'C:\\Users\\x\\Downloads\\' + S.one + '.png', S.one], ['with a folder path', '/tmp/a.b/' + S.one, S.one], ['with blanks around', '   ' + S.one + '  ', S.one],
        ['display form, main group', S.oneDisp, S.one], ['display form with 2 orbits', S.twoDisp, S.two], ['display form, rotation (mirror hand, no main reading)', S.mirrorDisp, S.mirror], ['display form, rotation, mixed hands', S.rot2Disp, S.rot2],
    ];
    await T('search', () => {
        const P = bootPage(files);
        for (const [name, text, expect] of kinds) {
            P.search(text);
            const f = P.R(`(function () { const r = regFindForm(${JSON.stringify(text)}); return r.ok ? r.form.file : null; })()`);
            const o1 = f ? P.R(`regOrbitFiles(sigParseFile(${JSON.stringify(f)}).form)[0]`) : null;
            const st = P.state(), form = f ? JSON.parse(P.R(`JSON.stringify((function () { const x = sigParseFile(${JSON.stringify(f)}).form; return { grid: x.grid, kind: x.kind, display: x.display }; })())`)) : null;
            const ok = !!f && (expect === undefined ? true : f === expect) && P.hit().join() === o1 && P.focusedFile() === o1 && st.shape === form.grid.shape && st.order === form.grid.ordnung && st.lage === form.grid.lage && st.group === (form.kind === 'rotation' ? 'rotation' : 'main') && P.msg() === 'Found ' + form.display;
            check('search: ' + name, ok, f + ' hit ' + P.hit().join() + ' focus ' + P.focusedFile() + ' msg ' + P.msg());
        }
        check('search: the display form of 4q2 reads as the same file as the file form', P.R(`regFindForm(${JSON.stringify(S.oneDisp)}).form.file`) === S.one && P.R(`regFindForm(${JSON.stringify(S.twoDisp)}).form.file`) === S.two);
    });
    await T('search (stem)', () => {
        const info = JSON.parse(R(`JSON.stringify((function () {
            for (const spec of regNetSpecs()) for (const e of regMainForms(spec)) { if (e.file.endsWith('-')) { const f = sigParseFile(e.file).form; return { file: e.file, stem: sigStemOf(f) }; } }
            return null; })())`));
        check('search: a stem with the tail _x finds the form (the form file ends with a bar)', !!info && /_x[0-9a-f]{6}$/.test(info.stem) && R(`regFindForm(${JSON.stringify(info.stem)}).form.file`) === info.file, info && info.stem);
        const bad = info.stem.slice(0, -1) + (info.stem.slice(-1) === '0' ? '1' : '0');
        const P = bootPage(files); P.search(bad);
        check('search: a stem with a wrong check value says "Check value does not match"', P.msg() === 'Check value does not match' && P.hit().length === 0, P.msg());
    });
    await T('search (sample)', () => {   // from every one of the 36 nets every 97th form, as file form and as display form
        let n = 0, bad = [];
        const list = JSON.parse(R(`JSON.stringify(regNetSpecs().map(spec => { const out = []; let i = 0; for (const e of regMainForms(spec).concat(regRotationForms(spec))) { if (i++ % 97 === 0) out.push([e.file, e.display]); } return out; }))`));
        for (const net of list) for (const [file, disp] of net) {
            n++;
            const a = JSON.parse(R(`JSON.stringify((function () { const r = regFindForm(${JSON.stringify(file)}), d = regFindForm(${JSON.stringify(disp)}); return { a: r.ok && r.form.file, d: d.ok && d.form.file, alt: d.ok && d.alt ? d.alt.file : null }; })())`));
            if (a.a !== file || !(a.d === file || a.alt === file)) bad.push(file);
        }
        check('search: ' + n + ' forms of all 36 nets are found by file form and by display form (an ambiguous display form leads to the main form, the rotation form is the alternative)', n > 300 && bad.length === 0, bad.slice(0, 3).join());
    });

    // 2. the gate: sigParseFile is never called for a text the gate refuses -------------------------------------------------------------------------------------------
    await T('gate', () => {
        const P = bootPage(files);
        for (const [text, msg] of [['99q1_4s_21a', 'Order too large'], ['399q1_4s_21a', 'Order too large'], ['20s2_6s_2', 'Order too large'], ['99q1/4* 21a', 'Order too large'], ['99q1_4s_21a.png', 'Order too large'],
            ['13q1_4s_21a', 'Order too large'], ['12s2_6s_21a', 'Order too large'], ['10s2_6s_21a', 'Order too large'], ['13d1_3s_21a', 'Order too large'], ['13s1_6s_21a', 'Order too large'], ['13q2_4s_21a', 'Order too large'], ['13*1/6* 21a', 'Order too large'], ['12s2_6s_21a.png', 'Order too large'], ['4q1_4s_' + 'a'.repeat(505), 'Not a form name'],
            ['hello', 'Not a form name'], ['', 'Not a form name'], ['   ', 'Not a form name'], ['x'.repeat(513), 'Not a form name'], ['4q2_4s_21a' + '_21a'.repeat(200), 'Not a form name'], ['1000q1_4s_21a', 'Not a form name'], ['4q2 4s 21a', 'Not a form name']]) {
            P.R('__spy.parse = 0'); const t0 = process.hrtime.bigint(); P.search(text); const ms = Number(process.hrtime.bigint() - t0) / 1e6;
            if (/^\d+[sdq*]/.test(text) && msg === 'Order too large') check('order limit: "' + text.slice(0, 20) + '" refused in under 5 ms (' + ms.toFixed(2) + ' ms)', ms < 5, ms);
            check('gate: "' + text.slice(0, 20) + (text.length > 20 ? '...' : '') + '" -> ' + msg + ', sigParseFile never called, nothing found', P.msg() === msg && P.R('__spy.parse') === 0 && P.hit().length === 0 && P.R('_regRecent.length') === 0, P.msg() + ' parse ' + P.R('__spy.parse'));
        }
        P.R('__spy.parse = 0'); P.search('4q1_4s_21a_21a');
        check('duplicates: "4q1_4s_21a_21a" says "Orbit listed twice", nothing found, nothing remembered', P.msg() === 'Orbit listed twice' && P.hit().length === 0 && P.R('_regRecent.length') === 0 && P.R('_regSel.length') === 0, P.msg());
        P.search('4q2_4s_99z');
        check('messages: a form file whose token does not exist says "No such form in this net"', P.msg() === 'No such form in this net', P.msg());
        const sw = S.two.split('_'); const swapped = [sw[0], sw[1], sw[3], sw[2]].join('_');
        const P2 = P; P2.search(swapped);
        check('messages: tokens in a non-canonical order are refused (no repair)', P2.msg() === 'No such form in this net', P2.msg());
        P2.search(S.one);
        check('messages: a success replaces the message (the live region is #reg-live, task 311)', P2.msg() === 'Found ' + S.oneDisp && !/id="reg-msg"[^>]*aria-live/.test(html), P2.msg());
    });
    await T('ambiguous', () => {
        const P = bootPage(files); P.search(S.ambText);
        const btn = P.el('reg-msg-action');
        check('ambiguous display form: the main form wins, the message offers "Show as rotation form"', P.R('regState.group') === 'main' && P.hit()[0] === '4q2_4s_32g' && btn.hidden === false && btn.textContent === 'Show as rotation form', P.msg());
        btn.click();
        check('ambiguous display form: the button shows the rotation form (group rotation, tile focused)', P.R('regState.group') === 'rotation' && P.focusedFile() === S.ambRot, P.focusedFile());
        P.search(S.one);
        check('ambiguous display form: the button disappears with the next search', btn.hidden === true);
    });

    // 3. recently viewed ------------------------------------------------------------------------------------------------------------------------------------------------
    await T('recently', () => {
        const P = bootPage(files);
        const all = JSON.parse(P.R(`JSON.stringify(regMainForms(regNetSpec('square', 4, 2)).slice(0, 15).map(e => e.file))`));
        check('recently: empty at the start, the suggestion list is closed and has no options (task 319c: was the row #reg-recent)', P.el('reg-suggest').hidden === true && P.el('reg-suggest').children.length === 0 && P.R('_regRecent.length') === 0);
        for (const f of all) P.search(f);
        const stored = JSON.parse(P.storage.mem.get('wof-register-recent'));
        check('recently: at most 12, the newest first, only file names', P.R('_regRecent.length') === 12 && stored.forms.length === 12 && stored.forms[0] === all[14] && stored.forms[11] === all[3], stored.forms.length);
        check('recently: the format is { v: 1, forms: [...] } under the key wof-register-recent', stored.v === 1 && Object.keys(stored).sort().join() === 'forms,v' && [...P.storage.mem.keys()].join() === 'wof-register-recent');
        P.search(all[5]); P.search(all[5]);
        const s2 = JSON.parse(P.storage.mem.get('wof-register-recent')).forms;
        check('recently: a repeated form moves to the front without a duplicate', s2[0] === all[5] && s2.filter(f => f === all[5]).length === 1 && s2.length === 12);
        check('recently: the options (task 319c: was buttons): one role=option per form plus the last "Clear list", the visible text = the display form and the accessible name (no aria-label), the file name in data-recent', P.el('reg-suggest').children.length === 13 && P.el('reg-suggest').children.every(o => o.getAttribute('role') === 'option') && P.el('reg-suggest').children[12].getAttribute('data-clear') === '1' && P.el('reg-suggest').children[12].textContent === 'Clear list' && P.el('reg-suggest').children[0].getAttribute('aria-label') === null && P.el('reg-suggest').children[0].getAttribute('data-recent') === all[5] && P.el('reg-suggest').children[0].textContent === P.R(`_regRecentDisplay.get(${JSON.stringify(all[5])})`) && /\s/.test(P.el('reg-suggest').children[0].textContent), P.el('reg-suggest').children[0].textContent);
        check('recently: the display map is cut with the list (12 entries, K10)', P.R('_regRecentDisplay.size') === 12, P.R('_regRecentDisplay.size'));
        P.search('  ' + all[1] + '.PNG '); P.search('hello'); P.search('99q1_4s_21a');
        const s3 = JSON.parse(P.storage.mem.get('wof-register-recent')).forms;
        check('recently: only the file name of a form that passed the gate is stored (never the typed text), a refused text adds nothing', s3[0] === all[1] && !s3.some(f => !/^[0-9a-z._-]+$/.test(f)) && !s3.some(f => /png/i.test(f)), s3.slice(0, 2).join());
        const first = P.el('reg-suggest').children[3];
        first.click();
        check('recently: a click on an option takes the way of the search (the tile is highlighted and focused)', P.focusedFile() === P.R(`regOrbitFiles(sigParseFile(${JSON.stringify(first.getAttribute('data-recent'))}).form)[0]`));
        P.el('reg-suggest').children[12].click();
        check('recently: "Clear list" empties the list, removes the key and closes the list', P.R('_regRecent.length') === 0 && !P.storage.mem.has('wof-register-recent') && P.el('reg-suggest').hidden === true && P.el('reg-suggest').children.length === 0);
        // a reload reads the list again; damaged content is dropped
        const Q = bootPage(files, {});
        Q.storage.mem.set('wof-register-recent', JSON.stringify({ v: 1, forms: [all[2], 'hello', 7, all[2], '99q1_4s_21a', all[4], { a: 1 }] }));
        Q.R('_regRecent = regRecentLoad()');
        check('recently: reading drops everything that is not a form of the gate (and duplicates)', Q.R('_regRecent').join() === [all[2], all[4]].join(), Q.R('_regRecent').join());
        Q.storage.mem.set('wof-register-recent', '{not json');
        check('recently: damaged JSON gives an empty list, no error', Q.R('regRecentLoad().length') === 0);
    });
    await T('recently hardening', () => {
        const mk = () => { const Q = bootPage(files, {}); Q.R('globalThis.__jp = 0; (function () { const p = JSON.parse; JSON.parse = function (t) { __jp++; return p(t); }; })()'); return Q; };
        const good = JSON.parse(bootPage(files).R(`JSON.stringify(regMainForms(regNetSpec('square', 4, 2)).slice(0, 3).map(e => e.file))`));
        const KEY = 'wof-register-recent';
        {   // an entry of 4.8 MB: the raw text is over 16 KB, so it is not even parsed as JSON
            const Q = mk(), big = '4q2_4s_21a' + '_21a'.repeat(1200000);
            Q.storage.mem.set(KEY, JSON.stringify({ v: 1, forms: [good[0], big] })); Q.R('__spy.parse = 0');
            const t0 = process.hrtime.bigint(), n = Q.R('regRecentLoad().length'), ms = Number(process.hrtime.bigint() - t0) / 1e6;
            check('recently raw: a stored text of 4.8 MB is dropped unparsed (no JSON.parse, no sigParseFile), the list is empty, in under 50 ms (' + ms.toFixed(1) + ' ms)', n === 0 && Q.R('__jp') === 0 && Q.R('__spy.parse') === 0 && ms < 50, 'n=' + n + ' jp=' + Q.R('__jp') + ' parse=' + Q.R('__spy.parse'));
        }
        {   // 1 million entries
            const Q = mk(), forms = new Array(1000000).fill('x');
            Q.storage.mem.set(KEY, JSON.stringify({ v: 1, forms })); Q.R('__spy.parse = 0');
            const t0 = process.hrtime.bigint(), n = Q.R('regRecentLoad().length'), ms = Number(process.hrtime.bigint() - t0) / 1e6;
            check('recently raw: 1 million entries are dropped unparsed, in under 50 ms (' + ms.toFixed(1) + ' ms)', n === 0 && Q.R('__jp') === 0 && Q.R('__spy.parse') === 0 && ms < 50, 'n=' + n + ' jp=' + Q.R('__jp'));
        }
        {   // an entry over 512 characters inside a small list: only that entry goes, and it never reaches the parser
            const Q = mk(), longEntry = '4q2_4s_21a' + '_21a'.repeat(140);
            Q.storage.mem.set(KEY, JSON.stringify({ v: 1, forms: [good[0], longEntry, good[1]] })); Q.R('__spy.parse = 0');
            const got = Q.R('regRecentLoad()');
            check('recently length: an entry over 512 characters is dropped without a parse, the valid ones stay', got.join() === [good[0], good[1]].join() && !Q.R('__spy.args').some(a => a.length > 512), got.join() + ' / ' + Q.R('__spy.args.length'));
        }
        {   // an order-9 entry, damaged JSON
            const Q = mk();
            Q.storage.mem.set(KEY, JSON.stringify({ v: 1, forms: [good[0], '9s2_6s_21a', '13q1_4s_21a', '12s1_6s_21a', '12s2_6s_21a', good[1]] })); Q.R('__spy.parse = 0');
            const t0 = process.hrtime.bigint(), got = Q.R('regRecentLoad()'), ms = Number(process.hrtime.bigint() - t0) / 1e6;
            check('recently gate only (319d): at the start no name is parsed (0 calls); order 9 and 12 stay, over the core limit (13q1, 12s2) is dropped (' + ms.toFixed(2) + ' ms)', got.join() === [good[0], '9s2_6s_21a', '12s1_6s_21a', good[1]].join() && Q.R('__spy.parse') === 0 && ms < 5, got.join() + ' parse ' + Q.R('__spy.parse'));
            check('recently gate only (319d): the display map is empty after a start (the list shows the file names until an entry is opened)', Q.R('_regRecentDisplay.size') === 0, Q.R('_regRecentDisplay.size'));
            Q.storage.mem.set(KEY, '{"v":1,"forms":[');
            check('recently: damaged JSON gives an empty list and keeps the page alive', Q.R('regRecentLoad().length') === 0 && Q.errors.length === 0);
        }
        {   // an order-9 name is not stored by regRecentAdd either
            const Q = mk(); Q.R(`regRecentAdd('12s2_6s_21a', 'x'); regRecentAdd('13q1_4s_21a', 'x')`);
            check('recently order limit: regRecentAdd refuses a name over the core limit (12s2, 13q1)', Q.R('_regRecent.length') === 0 && !Q.storage.mem.has(KEY));
            Q.R('__spy.parse = 0'); Q.R(`regRecentAdd('9s2_6s_21a', '9*2/6* 21a')`);
            check('recently (319d): regRecentAdd takes 9s2 (the gate, no parse)', Q.R('_regRecent.join()') === '9s2_6s_21a' && Q.R('__spy.parse') === 0);
        }
    });
    await T('recently without storage', () => {
        for (const mode of ['throw', 'absent']) {
            const P = bootPage(files, { storage: mode });
            P.search(S.one); P.search(S.two);
            check('recently (' + mode + '): the page boots, the search works, the list lives in memory (try/catch)', P.errors.length === 0 && P.R('_regRecent.length') === 2 && P.hit().length === 1, P.errors.join());
            P.el('reg-suggest').children[P.el('reg-suggest').children.length - 1].click();
            check('recently (' + mode + '): Clear works without storage', P.R('_regRecent.length') === 0);
        }
    });

    // 3b. the tile size (task 313a): key wof-register-size, content { v: 1, size }, hardened like the recently list (task 310) -------------------------------------------
    await T('tile size', () => {
        const KEY = 'wof-register-size', btn = (P, z) => ({ click() { const R = P.R('_regSizeRefs'); R.input.value = String(['s', 'm', 'l'].indexOf(z)); R.input.fire('change'); } });   // task 319c: the size is a stepper; the chevrons need a real DOM, the carrier input is what they write into
        const P = bootPage(files, {});
        check('size: no storage entry at the start, medium, data-size m, the stepper display shows M (Medium)', !P.storage.mem.has(KEY) && P.R('regState.size') === 'm' && P.el('register-view').getAttribute('data-size') === 'm' && P.R('_regSizeRefs').display.textContent === 'M' && P.R('_regSizeRefs').display.getAttribute('aria-valuetext') === 'Medium', P.R('regState.size'));
        P.el('reg-next').click();
        const before = P.R('_regAnchor'), idsBefore = () => P.el('reg-list').querySelectorAll('div.reg-family').map(x => x.getAttribute('aria-label'));
        btn(P, 'l').click();
        check('size: a click writes exactly { "v": 1, "size": "l" } under wof-register-size and nothing else', P.storage.mem.get(KEY) === '{"v":1,"size":"l"}' && [...P.storage.mem.keys()].filter(k => k !== 'wof-register-recent').join() === KEY, [...P.storage.mem.entries()].join(' | '));
        check('size: large = data-size l, at most 35 tiles on a desktop page (before 48)', P.el('register-view').getAttribute('data-size') === 'l' && P.tiles().length <= 35 && P.tiles().length > 0, P.tiles().length);
        check('size: the page keeps the family it showed first (the anchor)', before && idsBefore().some(l => l.indexOf('Family ' + P.R('lkFamilyName(' + before.z1 + ',' + before.z2 + ')') + ',') === 0), JSON.stringify(before) + ' in ' + idsBefore().join());
        btn(P, 's').click();
        check('size: small: at most 63 tiles, written as s', P.storage.mem.get(KEY) === '{"v":1,"size":"s"}' && P.tiles().length <= 63 && P.R('regPageSize()') === 63, P.tiles().length);
        check('size: nothing is sent: the page never calls fetch for it (no network use in the size code)', !/fetch|XMLHttpRequest|sendBeacon/.test(P.R('[regSizeLoad, regSizeSave].map(String).join()')));
        // reading
        const Q = bootPage(files, {});
        Q.storage.mem.set(KEY, '{"v":1,"size":"s"}');
        check('size: a stored { v: 1, size: "s" } is read as s (a reload)', Q.R('regSizeLoad()') === 's');
        Q.storage.mem.set(KEY, '{"size":"l","v":1}');
        check('size: the key order does not matter', Q.R('regSizeLoad()') === 'l');
        const bad = ['x', '"x"', 'null', '[]', '7', '{not json', '{"v":2,"size":"l"}', '{"v":"1","size":"l"}', '{"v":1,"size":"xl"}', '{"v":1,"size":"L"}', '{"v":1,"size":7}', '{"v":1,"size":["l"]}', '{"v":1}', '{"size":"l"}', '{"v":1,"size":"l","a":1}', '{"v":1,"size":"l","forms":[]}', JSON.stringify({ v: 1, size: 'l', pad: 'x'.repeat(20000) }), ' '.repeat(100) + '{"v":1,"size":"l"}', '{"__proto__":{"v":1},"size":"l"}'];
        const worse = bad.filter(t => { Q.storage.mem.set(KEY, t); return Q.R('regSizeLoad()') !== 'm'; });
        check('size: a broken value does not give medium (kaputter Wert ergibt nicht mittel): ' + worse.map(t => t.slice(0, 30)).join(' ; '), worse.length === 0);
        {   // over the limit: not even parsed
            const R = bootPage(files, {});
            R.R('globalThis.__jp = 0; (function () { const p = JSON.parse; JSON.parse = function (t) { __jp++; return p(t); }; })()');
            R.storage.mem.set(KEY, JSON.stringify({ v: 1, size: 'l', pad: 'x'.repeat(2000000) }));
            const t0 = process.hrtime.bigint(), z = R.R('regSizeLoad()'), ms = Number(process.hrtime.bigint() - t0) / 1e6;
            check('size: a stored text of 2 MB is dropped unparsed (no JSON.parse), medium, in under 50 ms (' + ms.toFixed(1) + ' ms): over the limit', z === 'm' && R.R('__jp') === 0 && ms < 50, z + ' jp=' + R.R('__jp'));
        }
        check('size: a bad value from outside never reaches the state: regSetState("size", "xl") gives medium and writes m', (() => { const T2 = bootPage(files, {}); T2.R('regSetState("size", "xl")'); return T2.R('regState.size') === 'm' && T2.storage.mem.get(KEY) === '{"v":1,"size":"m"}'; })());
        // a reload: the choice comes back at the start
        const C = bootPage(files, {});
        C.storage.mem.set(KEY, '{"v":1,"size":"l"}');
        C.R('regState.size = regSizeLoad(); regRender()');
        check('size: after a reload the stored size is used for the first page (large: at most 35 tiles)', C.R('regState.size') === 'l' && C.tiles().length <= 35 && C.el('register-view').getAttribute('data-size') === 'l');
        // no storage
        for (const mode of ['throw', 'absent']) {
            const N = bootPage(files, { storage: mode });
            btn(N, 'l').click();
            check('size (' + mode + '): the page boots, the click works in memory (try/catch)', N.errors.length === 0 && N.R('regState.size') === 'l' && N.tiles().length <= 35 && N.R('regSizeLoad()') === 'm', N.errors.join());
        }
        // widths
        const W = bootPage(files, { width: 900 }), W2 = bootPage(files, { width: 400 });
        btn(W, 'l').click(); btn(W2, 's').click();
        check('size: page lengths by device: tablet large 27, phone small 36', W.R('regPageSize()') === 27 && W2.R('regPageSize()') === 36, W.R('regPageSize()') + ' / ' + W2.R('regPageSize()'));
    });

    // 4. the hash opens a form the way the search does -----------------------------------------------------------------------------------------------------------------
    // task 319d: order 7 to 12. Without a worker (this test DOM, file://, an old browser) a net over order 6 is never built here: a notice, no parser, the register stays where it is.
    await T('order 7 to 12', async () => {
        const P = bootPage(files), live = () => P.el('reg-live').textContent, wait = () => new Promise(r => setTimeout(r, 5));
        const st0 = P.state(), tiles0 = P.tiles().length;
        for (const text of ['9s2_6s_21a', '7q1_4s_21a', '12q1_4s_21a', '12d2/3* 21a']) {
            P.R('__spy.parse = 0'); const t0 = process.hrtime.bigint(); P.search(text); const ms = Number(process.hrtime.bigint() - t0) / 1e6; await wait();
            check('order 7-12 without a worker: "' + text + '" is not parsed on the main thread, the register stays on its net, the notice "Large nets need a browser with web workers." is announced (' + ms.toFixed(2) + ' ms)', P.R('__spy.parse') === 0 && JSON.stringify(P.state()) === JSON.stringify(st0) && P.tiles().length === tiles0 && live() === 'Large nets need a browser with web workers.' && ms < 5, P.R('__spy.parse') + ' ' + JSON.stringify(P.state()) + ' ' + live());
        }
        const oi = P.R('_regNavRefs.input');
        oi.value = '9'; oi.fire('change'); await wait();
        check('order 7-12 without a worker: the order field set to 9 builds nothing; state and field go back to 4, the notice is announced', P.R('regState.order') === 4 && oi.value === '4' && P.R('_REG_CACHE.has("square|9|1")') === false && live() === 'Large nets need a browser with web workers.', oi.value + ' ' + live());
        check('order 7-12: the ceiling of the stepper is the studio\'s (gridMaxOrdnung): 12 / 12 / 12 in position 1, 12 / 12 / 9 in position 2; the field max is 12', ['triangle', 'square', 'hex'].map(s => P.R('regMaxOrder("' + s + '", 1)') + '/' + P.R('regMaxOrder("' + s + '", 2)')).join() === '12/12,12/12,12/9' && oi.getAttribute('max') === '12', oi.getAttribute('max'));
        // with the local limit lifted (what the worker does in the browser), the view of a large net in the test DOM
        const Q = bootPage(files); Q.R('_regSyncMax = 12; globalThis.__live = []; (function () { const a = regAnnounce; regAnnounce = function (t) { __live.push(t); return a(t); }; })()');
        Q.search('7q1_4s_21a');
        check('order 7-12 (local limit lifted): "7q1_4s_21a" is found and shown (net 7q1, the tile highlighted)', Q.state().order === 7 && Q.hit().length === 1 && Q.msg() === 'Found ' + Q.R('regFindForm("7q1_4s_21a").form.display'), Q.msg());
        Q.search('12q1_4s_21a');
        check('order 7-12 (local limit lifted): "12q1_4s_21a" is found and shown', Q.state().order === 12 && Q.state().shape === 'square' && Q.hit().length === 1, Q.msg());
        const qi = Q.R('_regNavRefs.input'), sh = n => Q.R('_regNavRefs.shapes.' + n);
        Q.R('regSetNet("square", 12, 2)'); await wait();
        sh('hex').click(); await wait();
        check('order 7-12 (clamp): square position 2 order 12 -> hexagon keeps position 2, the order is held to 9 and said once ("Order 9: the largest for the hexagon in position 2.")', Q.state().shape === 'hex' && Q.state().lage === 2 && Q.state().order === 9 && qi.value === '9' && Q.R('_regRecent.length') >= 0 && /Order 9: the largest for the hexagon in position 2\./.test(Q.R('__live.join("|")')), Q.R('__live.join("|")'));
        Q.R('regSetNet("hex", 12, 1)'); await wait();
        sh('hex').click(); await wait();
        check('order 7-12 (clamp): hexagon order 12 refuses position 2 as in the studio (the reason is said), stays in position 1', Q.state().lage === 1 && Q.state().order === 12 && /Position 2 of the hexagon goes up to order 9\./.test(Q.R('__live.join("|")')));
        qi.value = '13'; qi.fire('change');
        check('order 7-12: 13 never reaches the state; the field goes back', Q.state().order === 12 && qi.value === '12', qi.value);
        for (const [t, ok] of [['7q1_4s_21a', true], ['12s1_6s_21a', true], ['9s2_6s_21a', true], ['12d2_3s_21a', true], ['12s2_6s_21a', false], ['10s2_6s_21a', false], ['13q1_4s_21a', false]])
            check('order 7-12: regGate("' + t + '") is ' + ok, P.R('regGate(' + JSON.stringify(t) + ')') === ok);
    });
    await T('hash', () => {
        const P = bootPage(files, { hash: '#' + S.chiral });
        check('hash: loading with #<file form> opens the form (group rotation, tile focused, message)', P.R('regState.group') === 'rotation' && P.focusedFile() === orbit1(S.chiral) && /^Found /.test(P.msg()), P.msg());
        const D = bootPage(files, { hash: '#' + encodeURIComponent(S.twoDisp) });
        check('hash: a percent-encoded display form (blanks, slash) in the hash is decoded and found', D.focusedFile() === orbit1(S.two) && D.msg() === 'Found ' + S.twoDisp, D.msg());
        const Q = bootPage(files, { hash: '#hello' });
        check('hash: an invalid hash says "Not a form name" and the page works', Q.msg() === 'Not a form name' && Q.errors.length === 0 && Q.tiles().length > 0);
        const G2 = bootPage(files, { hash: '#12s2_6s_21a' });
        check('hash: #12s2_6s_21a (hexagon position 2 ends at 9) says "Order too large", sigParseFile is never called', G2.msg() === 'Order too large' && G2.R('__spy.parse') === 0, G2.msg());
        const G = bootPage(files, { hash: '#99q1_4s_21a' });
        check('hash: a hash over the gate says "Order too large", sigParseFile is never called', G.msg() === 'Order too large' && G.R('__spy.parse') === 0);
        const B = bootPage(files, { hash: '#%E0%A4%A' });
        check('hash: a hash that cannot be decoded is refused, no error', B.msg() === 'Not a form name' && B.errors.length === 0);
        const H = bootPage(files);
        H.ctx.location.hash = '#' + S.two; for (const f of H.handlers.hashchange || []) f({});
        check('hash: a change of the hash opens the form', H.focusedFile() === orbit1(S.two) && /^Found /.test(H.msg()), H.msg());
        const N = bootPage(files, { hash: '' });
        check('hash: without a hash nothing is searched (the start net only)', N.R('__spy.parse') === 0 && N.msg() === '');
    });


    // 6. selection, the bar, the actions ---------------------------------------------------------------------------------------------------------------------------------
    await T('bar', async () => {
        const P = bootPage(files), tiles = P.tiles(), t0 = tiles[2], file = t0.getAttribute('data-file');
        check('tiles: every tile is a <button type=button> with aria-pressed=false and no key handler of its own (Enter and Space click it natively)', tiles.length > 10 && tiles.every(b => b.tagName === 'button' && b.type === 'button' && b.getAttribute('aria-pressed') === 'false' && !(b.listeners.keydown || []).length));
        t0.click();
        const bar = P.el('reg-list').querySelector('div.reg-bar');
        const form = JSON.parse(P.R(`JSON.stringify((function () { const f = sigParseFile(${JSON.stringify(file)}).form; return { file: f.file, display: f.display, kind: f.kind, grid: f.grid, tokens: f.tokens }; })())`));
        check('bar: a tap on a tile selects it (aria-pressed=true) and opens one bar, role=region, labelled "Selected form"', !!bar && t0.getAttribute('aria-pressed') === 'true' && bar.getAttribute('role') === 'region' && bar.getAttribute('aria-label') === 'Selected form' && P.el('reg-list').querySelectorAll('div.reg-bar').length === 1);
        check('bar: it shows the display form, the file form and "1 orbit", and a picture', bar.querySelector('div.reg-bar-display').textContent === form.display && bar.querySelector('code.reg-bar-file').textContent === form.file && bar.querySelector('div.reg-bar-count').textContent === '1 orbit' && /<use /.test(bar.querySelector('div.reg-bar-tile').innerHTML));
        const stripId = h => String(h).replace(/(rm|rb)\d+/g, 'x');
        check('bar: its picture is the picture of the tile (same drawing)', stripId(bar.querySelector('div.reg-bar-tile').innerHTML) === stripId(t0.innerHTML.replace(/<span.*$/, '')), '');
        check('bar: the symbol ids of the bar do not collide with those of the list', !/id="rm/.test(bar.querySelector('div.reg-bar-tile').innerHTML) && /id="rb/.test(bar.querySelector('div.reg-bar-tile').innerHTML));
        check('recently: opening the bar records the form', P.R('_regRecent[0]') === file);
        // task 319g: the bar sits in the DOM right behind the cell of the tile (in its family group, a grid item), over the full width (CSS grid-column 1 / -1)
        check('bar: it sits in the tile container of the tile (a grid item, not outside the list) and the CSS spans the whole row', bar.parent === t0.parent.parent && bar.parent.children.indexOf(bar) === bar.parent.children.indexOf(t0.parent) + 1 && /\.reg-bar \{ grid-column: 1 \/ -1;/.test(html));
        // a second tile joins the selection (Combine)
        const t5 = P.tiles()[5]; t5.click();
        check('selection: a second tile joins the first; still one bar, now "2 orbits"', t0.getAttribute('aria-pressed') === 'true' && t5.getAttribute('aria-pressed') === 'true' && P.el('reg-list').querySelectorAll('div.reg-bar').length === 1 && P.el('reg-list').querySelector('div.reg-bar-count').textContent === '2 orbits');
        t0.click(); t5.click();
        check('selection: a tap on a selected tile deselects it; the last one closes the bar', t5.getAttribute('aria-pressed') === 'false' && t0.getAttribute('aria-pressed') === 'false' && P.el('reg-list').querySelectorAll('div.reg-bar').length === 0);
        // keyboard: Esc closes the bar and gives the focus back to the tile
        const t7 = P.tiles()[7]; t7.click(); t7.focus();
        const barNow = P.el('reg-list').querySelector('div.reg-bar');
        const copyBtn = barNow.querySelectorAll('button').find(b => b.textContent === 'Copy name'); copyBtn.focus();
        const e = barNow.fire('keydown', { key: 'Escape' });
        check('keyboard: Esc (from a button of the bar) closes the bar, unpresses the tile, the focus returns to the tile, the key is handled', P.el('reg-list').querySelectorAll('div.reg-bar').length === 0 && t7.getAttribute('aria-pressed') === 'false' && P.dom.document.activeElement === t7 && e.defaultPrevented === true);
        t7.click(); P.el('reg-list').querySelector('div.reg-bar').querySelectorAll('button').find(b => b.textContent === 'Close').click();
        check('keyboard: the Close button does the same as Esc', P.el('reg-list').querySelectorAll('div.reg-bar').length === 0 && P.dom.document.activeElement === t7);
        P.dom.document.activeElement = null; const t9 = P.tiles()[9]; t9.click();
        const eNo = P.el('reg-list').fire('keydown', { key: 'Enter' });
        check('keyboard: another key leaves the bar open', P.el('reg-list').querySelectorAll('div.reg-bar').length === 1 && eNo.defaultPrevented === false);
        // the focus survives a redraw (the tiles are rebuilt)
        t9.focus(); P.R('regRender()');
        check('keyboard: after a redraw the focus is on the NEW tile with the same file, the bar and the selection are back', P.focusedFile() === t9.getAttribute('data-file') && P.dom.document.activeElement !== t9 && !!P.el('reg-list').querySelector('div.reg-bar') && P.tiles().filter(b => b.getAttribute('aria-pressed') === 'true').length === 1);
        // a selection belongs to one view
        P.R("regSetNet('square', 4, 2)");
        check('selection: a change of net clears the selection and the bar', !P.el('reg-list').querySelector('div.reg-bar') && P.tiles().every(b => b.getAttribute('aria-pressed') === 'false'));
        P.tiles()[1].click(); P.R("regSetState('group', 'rotation')");
        check('selection: a change of group clears it', !P.el('reg-list').querySelector('div.reg-bar'));
    });
    await T('actions', async () => {
        const P = bootPage(files, { clipboard: 'ok' });
        P.tiles()[4].click();
        const bar = P.el('reg-list').querySelector('div.reg-bar'), file = bar.querySelector('code.reg-bar-file').textContent;
        const form = JSON.parse(P.R(`JSON.stringify((function () { const f = sigParseFile(${JSON.stringify(file)}).form; return { file: f.file, grid: f.grid, tokens: f.tokens, keys: f.lines.map(l => l.key) }; })())`));
        const a = bar.querySelector('a.reg-link'), href = a && a.getAttribute('href');
        check('studio: a main-group form has the link "Open in Studio" (an <a>, a new tab: target=_blank, rel noopener)', !!a && a.textContent === 'Open in Studio' && a.getAttribute('target') === '_blank' && /noopener/.test(a.getAttribute('rel') || ''), href);
        const u = new URL(href, 'http://localhost/gallery.html'), u2 = new URL(href, 'https://example.org/studio/gallery.html');
        check('studio: the link is index.html?v=2&shape&ordnung&lage&group&lines of the transport (relative)', /^index\.html\?/.test(href) && u.searchParams.get('v') === '2' && u.searchParams.get('shape') === form.grid.shape && u.searchParams.get('ordnung') === String(form.grid.ordnung) && u.searchParams.get('lage') === String(form.grid.lage) && u.searchParams.get('group') === P.R(`mainGroupSpec('${form.grid.shape}').name`) && u.searchParams.get('lines') === form.tokens.join(','), href);
        check('studio: the link equals the transport of core/orbits.js (formatTransportUrlV2)', href === 'index.html' + P.R(`formatTransportUrlV2(${JSON.stringify(form.grid)}, ${JSON.stringify(form.keys)})`));
        check('studio: relative to the page it is the sibling index.html in the repository root and under /studio/', u.pathname === '/index.html' && u2.pathname === '/studio/index.html' && u2.origin === 'https://example.org');
        a.click();
        check('studio: opening it records the form in recently', P.R('_regRecent[0]') === file);
        // a rotation form (task 306): the link ?form=<file form>, no disabled button, no hint
        P.R("regSetState('group', 'rotation')"); P.tiles()[3].click();
        const rb = P.el('reg-list').querySelector('div.reg-bar');
        const ra = rb.querySelector('a.reg-link'), rfile = rb.querySelector('code.reg-bar-file').textContent;
        check('studio: a rotation form has the link "Open in Studio" (an <a>, a new tab: target=_blank, rel noopener), no disabled button and no hint "Copy the name, then use Paste Pattern in the Studio"', !!ra && ra.textContent === 'Open in Studio' && ra.getAttribute('target') === '_blank' && /noopener/.test(ra.getAttribute('rel') || '') && !rb.querySelectorAll('button').some(b => b.textContent === 'Open in Studio') && !rb.querySelector('p.reg-bar-hint') && !rb.textContent.includes('Paste Pattern'));
        check('studio: the link of a rotation form is index.html?form=<file form> (relative, URL-encoded, the form of the bar)', !!ra && ra.getAttribute('href') === 'index.html?form=' + encodeURIComponent(rfile) && new URL(ra.getAttribute('href'), 'http://localhost/gallery.html').searchParams.get('form') === rfile, ra && ra.getAttribute('href'));
        check('studio: regStudioHref of a rotation form is that link, of a main form still the v2 link', P.R("regStudioHref(sigParseFile(" + JSON.stringify(rfile) + ").form)") === 'index.html?form=' + encodeURIComponent(rfile) && /^index\.html\?v=2&/.test(P.R("regStudioHref(sigParseFile(" + JSON.stringify(S.one) + ").form)")));
        // copy
        const copy = async (Q, label) => { const b = Q.el('reg-list').querySelector('div.reg-bar').querySelectorAll('button').find(x => x.textContent === label); b.click(); await new Promise(r => setTimeout(r, 5)); };
        const Q = bootPage(files, { clipboard: 'ok' }); Q.ctx.location.href = 'http://localhost/gallery.html#old'; Q.tiles()[2].click();
        const qf = Q.el('reg-list').querySelector('code.reg-bar-file').textContent;
        await copy(Q, 'Copy name');
        check('copy name: the file form goes to the clipboard, message "Copied name" (319f: a notice, announced once through #reg-live)', Q.clip.text === qf && Q.live() === 'Copied name', Q.clip.text);
        await copy(Q, 'Copy link');
        check('copy link: <page without hash>#<file form>, message "Copied link" (319f: a notice, announced once through #reg-live)', Q.clip.text === 'http://localhost/gallery.html#' + qf && Q.live() === 'Copied link', Q.clip.text);
        const L = new URL(Q.clip.text), Lp = bootPage(files, { hash: L.hash });
        check('copy link: the link opens the same form (the hash takes the way of the search)', Lp.msg() === 'Found ' + P.R(`sigParseFile(${JSON.stringify(qf)}).form.display`) && Lp.hit()[0] === Lp.R(`regOrbitFiles(sigParseFile(${JSON.stringify(qf)}).form)[0]`));
        // clipboard refused: fallback, then the selected field
        const F = bootPage(files, { clipboard: 'reject', exec: true }); F.tiles()[2].click(); await copy(F, 'Copy name');
        check('copy: the clipboard refuses, the fallback (execCommand) copies, message "Copied name" (319f: a notice, announced once through #reg-live)', F.live() === 'Copied name');
        const N = bootPage(files, { clipboard: 'absent', exec: true }); N.tiles()[2].click(); await copy(N, 'Copy name');
        check('copy: no clipboard object at all, the fallback copies', N.live() === 'Copied name');
        const X = bootPage(files, { clipboard: 'reject', exec: false }); X.tiles()[2].click(); await copy(X, 'Copy name');
        const field = X.el('reg-list').querySelector('input.reg-bar-copy');
        check('copy: nothing copies: the name stands selected in a read-only field and the message says so', field.hidden === false && field.value === X.el('reg-list').querySelector('code.reg-bar-file').textContent && /^Copy failed/.test(X.live()), X.msg());
        check('copy: Copy name and Copy link record the form in recently', Q.R('_regRecent[0]') === qf);
    });
    await T('targets', async () => {
        check('targets: buttons, links and the field have min-height 44px (tablet), the selected tile is not shown by colour only', /\.reg-btn \{ min-height: 44px; min-width: 44px;/.test(html) && /\.reg-input \{[^}]*min-height: 44px/.test(html) && !/outline: 3px solid/.test(html) && /\.reg-tile\[aria-pressed="true"\] \{ box-shadow: inset 0 0 0 3px/.test(html) && /\.reg-tile\.reg-hit \{ box-shadow/.test(html));
        check('targets: the tile is at least 44px (min-height) and there is no hover-only rule in the register CSS', /\.reg-tile \{[^}]*min-height: 44px/.test(html) && !/\.reg-[a-z-]+:hover/.test(html));
    });

    // 7. Combine: up to 4 orbits of one view ---------------------------------------------------------------------------------------------------------------------------
    await T('combine', async () => {
        const P = bootPage(files), tl = P.tiles(), barOf = () => P.el('reg-list').querySelector('div.reg-bar');
        const sig = f => JSON.parse(P.R(`JSON.stringify((function () { const r = sigParseFile(${JSON.stringify(f)}); return r.ok ? { file: r.form.file, kind: r.form.kind, n: r.form.lines.length, tokens: r.form.tokens } : null; })())`));
        [0, 3, 8, 12].forEach(i => tl[i].click());
        const f4 = barOf().querySelector('code.reg-bar-file').textContent, want4 = P.R(`sigFormFromKeys(regNetSpec(regState.shape, regState.order, regState.lage), [${[0, 3, 8, 12].map(i => `sigParseFile(${JSON.stringify(tl[i].getAttribute('data-file'))}).form.lines[0].key`).join(',')}]).file`);
        check('combine: 4 tiles of one view give one form of 4 orbits, named by sigFormFromKeys, read back by sigParseFile to itself', f4 === want4 && sig(f4) && sig(f4).n === 4 && sig(f4).file === f4 && barOf().querySelector('div.reg-bar-count').textContent === '4 orbits', f4);
        tl[15].click();
        check('combine: a 5th tile is refused (task 315: the text is in the bar, not in the message line above; was P.msg()), still 4 selected, the tile is not pressed', barOf().querySelector('p.reg-bar-note').textContent === 'At most 4 orbits' && !barOf().querySelector('p.reg-bar-note').hidden && P.msg() === '' && tl[15].getAttribute('aria-pressed') === 'false' && P.R('_regSel.length') === 4);
        tl[3].click();
        check('combine: deselecting one leaves 3 orbits and a new name', sig(barOf().querySelector('code.reg-bar-file').textContent).n === 3 && P.R('_regSel.length') === 3);
        check('combine: only the first tile recorded the form in recently (no intermediate state)', P.R('_regRecent.length') === 1 && P.R('_regRecent[0]') === tl[0].getAttribute('data-file'));
        const copyName = barOf().querySelectorAll('button').find(b => b.textContent === 'Copy name'); copyName.click(); await new Promise(r => setTimeout(r, 5));
        check('combine: Copy name copies the combined name and records it in recently', P.clip.text === barOf().querySelector('code.reg-bar-file').textContent && P.R('_regRecent[0]') === P.clip.text && P.R('_regRecent.length') === 2, P.clip.text);
        const href = barOf().querySelector('a.reg-link').getAttribute('href'), u = new URL(href, 'http://localhost/gallery.html');
        check('combine (main group): "Open in Studio" carries all lines of the combined form', u.searchParams.get('lines') === sig(P.clip.text).tokens.join(',') && u.searchParams.get('lines').split(',').length === 3, href);
        // across pages: the selection stays, the bar moves to the top of the list when its tile is not on the page
        P.R('regGoPage(1)');
        const pressedHere = P.tiles().filter(b => b.getAttribute('aria-pressed') === 'true').length;
        check('combine: the selection stays over a change of page; the bar stays (above the list when no selected tile is on the page)', P.R('_regSel.length') === 3 && pressedHere === 0 && !!barOf() && barOf().parent === P.el('reg-list'));
        P.tiles()[0].click();
        check('combine: a tile of the next page joins (4 orbits) and the name reads back', sig(barOf().querySelector('code.reg-bar-file').textContent).n === 4 && barOf().parent === P.tiles()[0].parent.parent);
        P.R('regGoPage(-1)');
        const pr = P.tiles().filter(b => b.getAttribute('aria-pressed') === 'true');
        check('combine: back on the first page (the last selected tile is on the other page) the bar sits in the row of the last selected tile that IS on this page', pr.length === 3 && !!barOf() && barOf().parent !== P.el('reg-list') && barOf().parent === pr[pr.length - 1].parent.parent);
        // the rotation view: mixed hands are allowed and name uniquely
        P.R("regSetState('group', 'rotation')");
        P.R(`regSetNet('square', 4, 2)`); P.R("regSetState('group', 'rotation')");
        const pick = f => { for (let k = 0; k < 40; k++) { const t = P.tiles().find(x => x.getAttribute('data-file') === f); if (t) return t; P.R('regGoPage(1)'); } return null; };
        const info2 = JSON.parse(P.R(`JSON.stringify((function () { const R = regRotationForms(regNetSpec('square', 4, 2)), a = R.find(e => e.h === 1), b = R.find(e => e.h === -1 && (e.family.z1 !== a.family.z1 || e.family.z2 !== a.family.z2)); return { a: a.file, b: b.file, p: a.partner }; })())`));
        P.R('regGoPage(-100)');
        for (const f of [info2.a, info2.b, info2.p]) { const t = pick(f); if (t) t.click(); }
        const rf = barOf().querySelector('code.reg-bar-file').textContent, rs = sig(rf);
        const wantR = P.R(`sigFormFromRotationLines(regNetSpec('square', 4, 2), [${[info2.a, info2.b, info2.p].map(f => `{ key: sigParseFile(${JSON.stringify(f)}).form.lines[0].key, h: sigParseFile(${JSON.stringify(f)}).form.lines[0].h }`).join(',')}]).file`);
        check('combine (rotation only): a chiral orbit, a mirror-hand orbit of another family and the mirror partner together: mixed hands are named by sigFormFromRotationLines and read back to themselves', rs && rs.kind === 'rotation' && rs.n === 3 && rs.file === rf && rf === wantR, rf);
        check('combine (rotation only): no hint text about hands is needed (no restriction), no hint at all, the link ?form= of the combined form', !barOf().textContent.includes('hand') && !barOf().querySelector('p.reg-bar-hint') && /^index\.html\?form=/.test(barOf().querySelector('a.reg-link').getAttribute('href')));
    });
    await T('combine from the search', async () => {
        const P = bootPage(files), barOf = () => P.el('reg-list').querySelector('div.reg-bar');
        P.search(S.two);
        check('search: a form of 2 orbits fills the Combine selection (2 tiles pressed, bar with the name)', P.R('_regSel.length') === 2 && barOf() && barOf().querySelector('code.reg-bar-file').textContent === S.two && P.tiles().filter(b => b.getAttribute('aria-pressed') === 'true').length >= 1 && P.R('_regRecent[0]') === S.two);
        P.search(S.three);
        check('search: a form of 3 orbits fills it with 3', P.R('_regSel.length') === 3 && barOf().querySelector('code.reg-bar-file').textContent === S.three);
        P.search(S.rot2);
        check('search: a rotation form of 2 orbits with mixed hands fills it (group rotation)', P.R('regState.group') === 'rotation' && P.R('_regSel.length') === 2 && barOf().querySelector('code.reg-bar-file').textContent === S.rot2);
        P.search(S.one);
        check('search: a form of 1 orbit highlights the tile but does not open the bar', P.R('_regSel.length') === 0 && !barOf() && P.hit().length === 1);
        const five = P.R(`sigFormFromKeys(regNetSpec('square', 4, 2), regMainForms(regNetSpec('square', 4, 2)).slice(0, 30).filter((e, i) => i % 6 === 0).map(e => e.key)).file`);
        P.search(five);
        check('search: more than 4 orbits: message "This form has 5 orbits; Combine builds up to 4", the selection stays empty, the first orbit is highlighted, recently has the form', /This form has 5 orbits; Combine builds up to 4$/.test(P.msg()) && P.R('_regSel.length') === 0 && !barOf() && P.hit().length === 1 && P.R('_regRecent[0]') === five, P.msg());
    });
    await T('combine (sample)', async () => {
        const out = JSON.parse(R(`JSON.stringify((function () {
            let seed = 305, n = 0, bad = [], mixed = 0;
            const rnd = m => { seed = (seed * 48271) % 2147483647; return seed % m; };
            for (const spec of regNetSpecs()) {
                for (const rotation of [false, true]) {
                    const L = rotation ? regRotationForms(spec) : regMainForms(spec);
                    for (let r = 0; r < 28; r++) {
                        const k = 2 + rnd(3), pick = [];
                        if (L.length < k) continue;
                        while (pick.length < k) { const e = L[rnd(L.length)]; if (!pick.some(p => p.file === e.file)) pick.push(e); }
                        const form = rotation ? sigFormFromRotationLines(spec, pick.map(e => ({ key: e.key, h: e.h }))) : sigFormFromKeys(spec, pick.map(e => e.key));
                        n++;
                        const back = form ? sigParseFile(form.file) : null;
                        if (!back || !back.ok || back.form.file !== form.file || back.form.lines.length !== k) bad.push(spec.shape + spec.ordnung + spec.lage + (rotation ? 'r' : 's'));
                        else if (rotation && new Set(pick.map(e => e.h).filter(h => h !== 0)).size > 1) mixed++;
                    }
                }
            }
            return { n, bad: bad.slice(0, 5), mixed };
        })())`));
        check('combine: ' + out.n + ' random combinations of 2..4 orbits over all 36 nets (main and rotation, ' + out.mixed + ' with mixed hands) read back to themselves, with the right number of orbits', out.n > 1500 && out.bad.length === 0 && out.mixed > 100, JSON.stringify(out));
    });

    // 4b. task 319b: the net choice in the studio's form row -----------------------------------------------------------------------------------------------------
    await T('nav', async () => {
        const tick = () => new Promise(r => setTimeout(r, 5));
        const P = bootPage(files), nav = P.R('_regNavRefs'), sh = s => nav.shapes[s], live = P.el('reg-live'), log = [];
        let cur = ''; Object.defineProperty(live, 'textContent', { get() { return cur; }, set(v) { cur = String(v); if (cur) log.push(cur); } });
        const cls = b => b.className.split(/\s+/);
        check('nav: three shape buttons (triangle, square, hexagon) with the studio classes, the start shape (square) is active and pressed, the others are not', Object.keys(nav.shapes).join() === 'triangle,square,hex' && Object.values(nav.shapes).every(b => cls(b).includes('shape-icon-btn') && cls(b).includes('icon-btn') && /<svg class="ico"/.test(b.innerHTML)) && cls(sh('square')).includes('active') && sh('square').getAttribute('aria-pressed') === 'true' && sh('hex').getAttribute('aria-pressed') === 'false' && !cls(sh('square')).includes('lage-2'));
        check('nav: the active button says "Click again: position 2" (order 4 is inside the lage-2 ceiling)', sh('square').getAttribute('aria-label') === 'Square, position 1. Click again: position 2' && sh('square').getAttribute('title') === sh('square').getAttribute('aria-label'), sh('square').getAttribute('aria-label'));
        sh('hex').click();
        check('nav: another shape sets the shape and keeps the position', P.R('regState.shape') === 'hex' && P.R('regState.lage') === 1 && sh('hex').getAttribute('aria-pressed') === 'true' && sh('square').getAttribute('aria-pressed') === 'false');
        sh('hex').click();
        check('nav: a second click on the active shape switches to position 2 (class lage-2, name "position 2. Click again: position 1")', P.R('regState.lage') === 2 && cls(sh('hex')).includes('lage-2') && sh('hex').getAttribute('aria-label') === 'Hexagon, position 2. Click again: position 1', sh('hex').getAttribute('aria-label'));
        sh('hex').click();
        check('nav: and a third click back to position 1 (no lage-2)', P.R('regState.lage') === 1 && !cls(sh('hex')).includes('lage-2'));
        check('nav: the ceiling of the stepper is the studio\'s (gridMaxOrdnung), no cap of its own (319d): hexagon position 2 goes to 9, square to 12', P.R('gridMaxOrdnung("hex", 2)') === 9 && P.R('regMaxOrder("hex", 2)') === 9 && P.R('regMaxOrder("square", 1)') === 12 && P.R('typeof REG_ORDER_MAX') === 'undefined');
        const oi = nav.input;
        check('nav: the order field (id reg-order-input, number, min 1, max 12 for the hexagon in position 1) shows the state and its aria-label is "Order"', oi.id === 'reg-order-input' && oi.value === String(P.R('regState.order')) && oi.getAttribute('max') === '12' && oi.getAttribute('aria-label') === 'Order', oi.getAttribute('max'));
        oi.value = '3'; oi.fire('change'); await tick();
        check('nav: a changed field sets the order (net 3, one announcement of count and page)', P.R('regState.order') === 3 && P.R('regState.page') === 0 && log.length === 1 && /^\d+ forms?, page \d+ of \d+$/.test(log[0]), log.join(' | '));
        oi.value = '13'; oi.fire('change');
        check('nav: a value outside 1..12 never reaches the state; the field goes back', P.R('regState.order') === 3 && oi.value === '3', oi.value);
        const mir = nav.mir, rot = nav.rot;
        check('nav: the symmetry pair #btn-sym-rotation / #btn-sym-mirror, both pressed at the start (main group)', rot.id === 'btn-sym-rotation' && mir.id === 'btn-sym-mirror' && rot.getAttribute('aria-pressed') === 'true' && mir.getAttribute('aria-pressed') === 'true' && P.R('regState.group') === 'main');
        mir.click();
        check('nav: the mirror button switches to the rotation forms and is then not pressed, rotation stays pressed', P.R('regState.group') === 'rotation' && mir.getAttribute('aria-pressed') === 'false' && rot.getAttribute('aria-pressed') === 'true');
        log.length = 0; rot.click(); await tick();
        check('nav: a click on rotation changes nothing and says why through #reg-live (no new live region)', P.R('regState.group') === 'rotation' && rot.getAttribute('aria-pressed') === 'true' && log.length === 1 && log[0] === 'Rotation is always on in the register.', log.join(' | '));
        mir.click();
        check('nav: mirror again: the main group', P.R('regState.group') === 'main' && mir.getAttribute('aria-pressed') === 'true');
        check('nav: the search button carries the studio search icon (UI_ICONS.search)', P.el('reg-search-go').innerHTML === P.R('UI_ICONS.search') && /<svg class="ico"/.test(P.el('reg-search-go').innerHTML));
    });

    // 5. markup of the search ------------------------------------------------------------------------------------------------------------------------------------------
    await T('markup', () => {
        check('markup: the search is a form role=search with a label for the input; the message is NOT live itself (task 311: one live region, #reg-live)', /<form id="reg-search"[^>]*role="search"/.test(html) && /<label for="reg-search-input"[^>]*>Find a form<\/label>/.test(html) && /<span id="reg-msg"><\/span>/.test(html));
        check('markup: the suggestion list of the search field is a listbox inside the search form, hidden at the start; the old row and Clear button are gone (task 319c)', /<ul id="reg-suggest" class="reg-suggest" role="listbox" aria-label="Recently viewed" hidden>/.test(html) && !/id="reg-recent/.test(html));
        check('markup: no data-i18n on the register view (the gallery is English only)', !/data-i18n/.test(html));
    });

    // 6. task 311: ONE live region, the announcements, the bar message, the contrast of the hit mark ------------------------------------------------------------------
    await T('announce', async () => {
        const tick = () => new Promise(r => setTimeout(r, 5));
        check('announce: exactly one aria-live in gallery.html, on #reg-live (visually hidden), none on reg-msg / reg-count / reg-page-info', (html.match(/aria-live=/g) || []).length === 1 && /<div id="reg-live" class="reg-sr" role="status" aria-live="polite"/.test(html) && /\.reg-sr \{[^}]*clip: rect\(0 0 0 0\)/.test(html));
        const spy = Q => { const live = Q.el('reg-live'), log = []; let cur = ''; Object.defineProperty(live, 'textContent', { get() { return cur; }, set(v) { cur = String(v); if (cur) log.push(cur); } }); return log; };
        const visible = Q => Q.el('reg-count').textContent + ', page ' + Q.el('reg-page-input').value + ' of ' + Q.el('reg-page-info').textContent.slice(1);   // task 319f: field value and "/N" (the spoken text keeps "of")
        const P = bootPage(files), log = spy(P);
        await tick(); log.length = 0;   // the start announces nothing
        const click = (Q, id, label) => Q.el(id).querySelectorAll('button').find(b => b.textContent === label).click();
        { const oi = P.R('_regNavRefs.input'); oi.value = '3'; oi.fire('change'); } await tick();   // task 319b: the order stepper's field
        check('announce: a filter click says count and page once, the text of the visible count and page ("N forms, page X of Y")', log.length === 1 && log[0] === visible(P) && /^\d+ forms?, page \d+ of \d+$/.test(log[0]), log.join(' | '));
        log.length = 0;
        P.R("regSetState('order', 4)"); P.R("regSetState('shape', 'square')"); await tick(); log.length = 0;
        const pages = +/\/(\d+)$/.exec(P.el('reg-page-info').textContent)[1];   // task 319f: reg-page-info is "/N"
        if (pages > 1) { P.el('reg-next').click(); await tick(); check('announce: a page change says count and page once ("page 2 of N")', log.length === 1 && log[0] === visible(P) && /, page 2 of /.test(log[0]), log.join(' | ')); }
        else check('announce: the net has more than one page (precondition)', false, 'pages=' + pages);
        log.length = 0;
        P.search('4q2_4s_999999'); await tick();
        check('announce: a search error is its own announcement (the error text, once), not overwritten by a count', log.length === 1 && log[0] === P.msg() && log[0].length > 0 && !/page \d+ of/.test(log[0]), log.join(' | '));
        // the search: exactly "Found ..." and no count text afterwards (also "Show as rotation form")
        const S = bootPage(files), sl = spy(S); await tick(); sl.length = 0;
        const one = S.R("regMainForms(regNetSpec('square', 4, 2))[10].file");
        S.search(one); await tick(); await tick();
        check('announce: a search says exactly "Found ..." once and no count text after it', sl.length === 1 && /^Found /.test(sl[0]) && sl[0] === S.msg(), sl.join(' | '));
        sl.length = 0;
        const amb = bootPage(files), al = spy(amb); await tick(); al.length = 0;
        amb.search('4q2/4* 32g'); await tick();
        const act = amb.el('reg-msg-action');
        if (!act.hidden) { al.length = 0; act.click(); await tick(); await tick(); check('announce: "Show as rotation form" says exactly "Found ..." once and no count text', al.length === 1 && /^Found /.test(al[0]), al.join(' | ')); }
        else check('announce: the ambiguous form 4q2/4* 32g offers "Show as rotation form" (precondition)', false);
        // the bar
        const B = bootPage(files), bl = spy(B); await tick(); bl.length = 0;
        B.tiles()[2].click(); await tick();
        const disp = B.el('reg-list').querySelector('div.reg-bar-display').textContent;
        check('announce: opening the bar from the empty selection says "Selected <name> · Open in Studio, Copy name, Copy link" exactly once', bl.length === 1 && bl[0] === 'Selected ' + disp + ' · Open in Studio, Copy name, Copy link', bl.join(' | '));
        bl.length = 0; B.tiles()[5].click(); await tick();
        check('announce: a second orbit (the bar renames itself) stays silent', bl.length === 0, bl.join(' | '));
        bl.length = 0; B.tiles()[5].click(); B.tiles()[2].click(); await tick();
        check('announce: closing the bar (last orbit off) stays silent', bl.length === 0, bl.join(' | '));
        B.tiles()[2].click(); await tick(); bl.length = 0;
        B.el('reg-list').querySelector('div.reg-bar').querySelectorAll('button').find(b => b.textContent === 'Close').click(); await tick();
        check('announce: the Close button stays silent', bl.length === 0, bl.join(' | '));
    });
    // 7. task 315: the 5th tile in the bar, the link in a new tab, the page field -----------------------------------------------------------------------------------
    await T('t315-bar', async () => {
        const tick = () => new Promise(r => setTimeout(r, 5));
        const spy = Q => { const live = Q.el('reg-live'), log = []; let cur = ''; Object.defineProperty(live, 'textContent', { get() { return cur; }, set(v) { cur = String(v); if (cur) log.push(cur); } }); return log; };
        const Q = bootPage(files), log = spy(Q), tl = Q.tiles(), barOf = () => Q.el('reg-list').querySelector('div.reg-bar'), noteOf = () => barOf() && barOf().querySelector('p.reg-bar-note');
        Q.R("regSetMessage('earlier text')"); await tick();
        [0, 3, 8, 12].forEach(i => tl[i].click()); await tick();
        check('315 / 319g: the bar has a note line (a fixed place), empty and aria-hidden while nothing is refused', !!noteOf() && noteOf().getAttribute('aria-hidden') === 'true' && noteOf().textContent === '');
        Q.R("globalThis.__sm = 0; (function () { const o = regSetMessage; regSetMessage = function () { __sm++; return o.apply(this, arguments); }; })()");
        const siv = [], oldSiv = El.prototype.scrollIntoView; El.prototype.scrollIntoView = function (o) { siv.push(this.className + ':' + JSON.stringify(o)); };
        log.length = 0; tl[15].click(); await tick(); El.prototype.scrollIntoView = oldSiv;
        check('315: a 5th tile: the text "At most 4 orbits" is visible in the bar note', !!noteOf() && noteOf().getAttribute('aria-hidden') === null && noteOf().textContent === 'At most 4 orbits', noteOf() && noteOf().textContent);
        check('315: the note is scrolled into view (block nearest) when it is shown', siv.length === 1 && siv[0] === 'reg-bar-note:{"block":"nearest"}', siv.join(' | '));
        check('315: a 5th tile is announced exactly once (#reg-live), regSetMessage is not called, the message line above keeps its earlier text', log.length === 1 && log[0] === 'At most 4 orbits' && Q.R('__sm') === 0 && Q.msg() === 'earlier text', log.join(' | ') + ' sm=' + Q.R('__sm') + ' msg=' + Q.msg());
        check('315: the selection is unchanged (4, the 5th tile not pressed)', Q.R('_regSel.length') === 4 && tl[15].getAttribute('aria-pressed') === 'false');
        tl[3].click(); await tick();
        check('315: the note is gone at the next action (deselect)', !noteOf() || (noteOf().getAttribute('aria-hidden') === 'true' && noteOf().textContent === ''));
        tl[3].click(); tl[15].click(); await tick();
        check('315: refused again (4 selected, 5th refused): the note shows again', noteOf() && noteOf().getAttribute('aria-hidden') === null);
        Q.R('regSetState("group", "rotation")'); Q.R('regSetState("group", "main")');
        check('315: the note is gone after a filter / page change (the bar is built anew)', !noteOf() || noteOf().getAttribute('aria-hidden') === 'true');
        const Q2 = bootPage(files), t2 = Q2.tiles(), bar2 = () => Q2.el('reg-list').querySelector('div.reg-bar');
        [0, 3, 8, 12].forEach(i => t2[i].click()); t2[15].click();
        bar2().querySelectorAll('button').find(b => b.textContent === 'Close').click();
        check('315: Close removes the bar with the note', !bar2());
        const Q3 = bootPage(files), t3 = Q3.tiles();
        [0, 3, 8, 12].forEach(i => t3[i].click()); t3[15].click(); Q3.R('regGoPage(0)');
        const n3 = Q3.el('reg-list').querySelector('div.reg-bar') && Q3.el('reg-list').querySelector('div.reg-bar').querySelector('p.reg-bar-note');
        check('315: a page change (regGoPage) removes the note', !n3 || n3.getAttribute('aria-hidden') === 'true');
    });
    await T('t315-pager', async () => {
        const tick = () => new Promise(r => setTimeout(r, 5));
        const spy = Q => { const live = Q.el('reg-live'), log = []; let cur = ''; Object.defineProperty(live, 'textContent', { get() { return cur; }, set(v) { cur = String(v); if (cur) log.push(cur); } }); return log; };
        const Q = bootPage(files), log = spy(Q);
        Q.R('regSetNet("square", 4, 2)'); await tick(); log.length = 0;
        const top = Q.el('reg-page-input'), vals = () => top.value + ' ' + Q.el('reg-page-info').textContent;   // task 319f: ONE pager (the lower one is gone: the upper one stays in view, the control row is fixed)
        const visible = () => Q.el('reg-count').textContent + ', page ' + top.value + ' of ' + Q.el('reg-page-info').textContent.slice(1);
        check('315 / 319f: the field shows 1, "/3", max 3, named "Page 1 of 3", not aria-disabled', vals() === '1 /3' && top.getAttribute('max') === '3' && top.getAttribute('aria-label') === 'Page 1 of 3' && top.getAttribute('aria-disabled') !== 'true', vals());
        const jump = async (el, v, how) => { log.length = 0; el.value = v; if (how === 'enter') { el.fire('keydown', { key: 'Enter' }); el.fire('change'); } else el.fire('change'); await tick(); };
        top.focus(); await jump(top, '3', 'enter');
        check('315: typing 3 and Enter jumps to page 3, announced once (Enter and change together)', vals() === '3 /3' && log.length === 1 && log[0] === visible() && /, page 3 of 3$/.test(log[0]), vals() + ' | ' + log.join(' | '));
        check('315: the focus stays in the field after the jump (Enter)', Q.dom.document.activeElement === top, String(Q.dom.document.activeElement && Q.dom.document.activeElement.id));
        check('315: on the last page next is disabled, previous is not', Q.el('reg-next').getAttribute('aria-disabled') === 'true' && Q.el('reg-prev').getAttribute('aria-disabled') !== 'true');
        top.focus(); await jump(top, '1');
        check('315: leaving the field (change) with 1 jumps back to page 1', vals() === '1 /3' && log.length === 1 && Q.dom.document.activeElement === top, vals() + ' | ' + log.join(' | '));
        await jump(top, '0');
        check('315: 0 is held to page 1 (no change, no announcement)', vals() === '1 /3' && log.length === 0, vals() + ' | ' + log.join(' | '));
        await jump(top, '999');
        check('315: 999 is held to the last page 3, announced once', vals() === '3 /3' && log.length === 1 && /, page 3 of 3$/.test(log[0]), vals() + ' | ' + log.join(' | '));
        await jump(top, 'abc');
        check('315: "abc" goes back to the current page (3), nothing announced', vals() === '3 /3' && log.length === 0, vals() + ' | ' + log.join(' | '));
        await jump(top, '');
        check('315: an empty field goes back to the current page (3), nothing announced', vals() === '3 /3' && log.length === 0, vals() + ' | ' + log.join(' | '));
        await jump(top, '2.7');
        check('315: 2.7 is rounded DOWN to page 2, announced once', vals() === '2 /3' && log.length === 1 && /, page 2 of 3$/.test(log[0]), vals() + ' | ' + log.join(' | '));
        await jump(top, '-4');
        check('315: a negative number is held to page 1', vals() === '1 /3', vals());
        log.length = 0; Q.el('reg-next').click(); await tick();
        check('315: Next still works and announces once; the fields follow (page 2)', vals() === '2 /3' && log.length === 1 && log[0] === visible(), vals() + ' | ' + log.join(' | '));
        Q.R('regSetNet("square", 2, 1)'); await tick();
        const single = +/\/(\d+)$/.exec(Q.el('reg-page-info').textContent)[1];
        check('315: a net with one page: the field shows 1 "/1" and is aria-disabled (task 319c: was disabled), the chevrons Previous and Next are aria-disabled', single === 1 && top.getAttribute('aria-disabled') === 'true' && top.value === '1' && Q.el('reg-prev').getAttribute('aria-disabled') === 'true' && Q.el('reg-next').getAttribute('aria-disabled') === 'true', vals());
        log.length = 0; top.fire('keydown', { key: 'Enter' }); await tick();
        check('315: Enter in a disabled single-page field does nothing (no announcement)', log.length === 0);
        check('315 / 319f: markup: ONE number input with min 1, inputmode numeric, aria-label "Page 1 of 1" (kept current by the register); no lower pager; the visible "Page x of y" text is gone', /<input type="number"[^>]*id="reg-page-input"[^>]*min="1"[^>]*inputmode="numeric"[^>]*aria-label="Page 1 of 1"/.test(html) && !/reg-page-input-bottom|reg-pager-bottom/.test(html) && !/>Page \d/.test(html));
        const css = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
        check('315 / 319c: the page stepper is the studio .stepper; the four-digit width of the field is a class of style.css (4.4ch), the page has no width of its own for it (no .reg-page-input rule, no style attribute)', /class="stepper reg-pager" id="reg-pager"/.test(html) && /\.stepper input\[type="number"\]\.stepper-input-wide \{ width: 4\.4ch; \}/.test(css) && !/reg-page-input \{/.test(html) && !/id="reg-page-input[^>]*style=/.test(html));
    });
    await T('contrast', () => {
        const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
        const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
        const css = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8'), bgVar = /:root \{[^}]*--background: (#[0-9a-f]{6});/i.exec(css);   // task 319b: the tint #fff6dc is gone; the tile background is var(--background) of style.css
        const m0 = /\.reg-tile\.reg-hit \{ box-shadow: inset 0 0 0 3px (#[0-9a-f]{6});/i.exec(html), m = m0 && bgVar ? [m0[0], m0[1], bgVar[1]] : null;
        check('contrast: .reg-tile has background var(--background) and the rule has no background of its own (no tint, no text in the mark colour)', /\.reg-tile \{[^}]*background: var\(--background\)/.test(html) && !/\.reg-tile\.reg-hit \{[^}]*(background|color):/.test(html));
        check('contrast: the rule .reg-tile.reg-hit is found (mark colour, background)', !!m);
        if (!m) return;
        const onBg = ratio(m[1], m[2]), onWhite = ratio(m[1], '#ffffff');
        if (log) console.log(`      hit mark ${m[1]} on ${m[2]}: ${onBg.toFixed(2)} : 1; on white: ${onWhite.toFixed(2)} : 1; (old #f5a800 on #fff6dc: ${ratio('#f5a800', '#fff6dc').toFixed(2)} : 1)`);
        check('contrast: WCAG formula reproduces the known value of the old colour (1.86 : 1)', Math.abs(ratio('#f5a800', '#fff6dc') - 1.86) < 0.01);
        check('contrast: the hit mark on its background is at least 3 : 1 (WCAG 1.4.11)', onBg >= 3, onBg.toFixed(2));
        check('contrast: the hit mark against white is at least 3 : 1 as well', onWhite >= 3, onWhite.toFixed(2));
    });
    return fails;
}

(async () => {
// ---- run -------------------------------------------------------------------------------------------------------------------------------------------------
console.log('\n== the real files ==');
const real = await suite({}, true);
if (process.env.NOSAB) { console.log(real.length ? real.length + ' FAILED' : 'real ok'); process.exit(real.length ? 1 : 0); }
let failures = real.length;

console.log('\n== sabotage: each class must turn the suite red ==');
const SAB = [
    ['gate: sigParseFile reached without the gate', [['gallery-register.js', "if (!regGate(text)) return { ok: false, msg: hm ? REG_MSG.tooLarge : REG_MSG.notForm };   // REG_ORDER: the limit of the core (gridMaxOrdnung / LAGE2_MAX), before the parser", ''], ['gallery-register.js', "    if (!regGate(text)) return { ok: false, reason: 'gate' };   // REG_GATE\n", '']], /gate:/],
    ['message of the gate swapped', [['gallery-register.js', 'msg: hm ? REG_MSG.tooLarge : REG_MSG.notForm };   // REG_ORDER', 'msg: REG_MSG.notForm };   // REG_ORDER']], /gate:/],
    ['order limit of the core removed (Order too large expected for 13 and 12s2)', [['gallery-register.js', 'ordnung: +m[1], lage: +m[3] }, { enforceMax: true })', 'ordnung: +m[1], lage: +m[3] }, { beyondCeiling: true })']], /order limit:|gate: "(13q1|12s2|10s2|13d1|13s1|13q2|13\*1)|hash: #12s2|order 7-12: regGate/],
    ['319d: the old cap of 6 back in the stepper', [['gallery-register.js', 'return Math.max(1, core || 1);', 'return Math.max(1, Math.min(6, core || 1));']], /order 7-12|nav: the ceiling|nav: the order field/],
    ['319d: a large net built on the main thread without a worker', [['gallery-register.js', "    if (_regOrderOfCall(op, args) > _regSyncMax) { cb({ tooBig: true }); return; }   // REG_SYNC_GUARD: never built on the main thread\n", '']], /order 7-12 without a worker/],
    ['319d: recently checks every name fully at the start again', [['gallery-register.js', 'if (regRecentGate(f)) out.push(f);', '{ const r = regLookup(f); if (r.ok && r.form.file === f) { out.push(f); _regRecentDisplay.set(f, r.form.display); } }']], /recently gate only/],
    ['319d: the clamp of the order is not said', [['gallery-register.js', "_regNotify('Order ' + max + ': the largest for the '", "(() => {})('Order ' + max + ': the largest for the '"]], /order 7-12 \(clamp\)/],
    ['length check of a stored entry removed', [['gallery-register.js', 'f.length > REG_INPUT_MAX || ', ''], ['gallery-register.js', 'f.length <= REG_INPUT_MAX && regGate(f)', 'regGate(f)']], /recently length:/],
    ['raw length check of the stored text removed', [['gallery-register.js', 'if (typeof raw !== \'string\' || raw.length > REG_RAW_MAX) return out;', 'if (typeof raw !== \'string\') return out;']], /recently raw:/],
    ['duplicate check removed', [['gallery-register.js', 'if (seen.has(k)) return { ok: false, msg: REG_MSG.twice };', '']], /duplicates:/],
    ['token check removed', [['gallery-register.js', "if (text.split('_').some(t => t.length > REG_TOKEN_MAX)) return { ok: false, msg: REG_MSG.notForm };", '']], /gate: "4q1_4s_aaa/],
    ['aria-label back on the recently options', [['gallery-register.js', "o.setAttribute('data-recent', f);", "o.setAttribute('data-recent', f); o.setAttribute('aria-label', f);"]], /recently: the options/],
    ['display map not cut', [['gallery-register.js', "    for (const k of [..._regRecentDisplay.keys()]) if (_regRecent.indexOf(k) < 0) _regRecentDisplay.delete(k);   // REG_DISPLAY_TRIM\n", '']], /recently: the display map/],
    ['.session.json not cut off', [['gallery-register.js', "t = /\\.session\\.json$/i.test(t) ? t.replace(/\\.session\\.json$/i, '') : t.replace(", "t = t.replace("]], /search: with \.session\.json/],
    ['path in front of the file name not cut off', [['gallery-register.js', "if (!/\\s/.test(t)) t = t.replace(/^.*[\\\\/]/, '');", '']], /search: with a (Windows path|folder path)/],
    ['display form read with the parser of the display (hand of the tokens lost: rotation tokens as they are)', [['gallery-register.js', "const rot = toks.map(t => t.replace(/[A-N]/g, '').replace(/_/g, 'u'));", 'const rot = toks;']], /search: (display form, rotation|display form with 2 orbits|[0-9]+ forms)/],
    ['recently keeps 13', [['gallery-register.js', 'REG_RECENT_MAX = 12', 'REG_RECENT_MAX = 13']], /recently: at most 12/],
    ['recently stores the typed text', [['gallery-register.js', "regRecentAdd(r.form.file, r.form.display);\n    });", "regRecentAdd(String(raw), r.form.display);\n    });"]], /recently: only the file name|search: with \.png/],
    ['recently: no try/catch around the storage', [['gallery-register.js', "function regRecentSave() { try { localStorage.setItem(REG_RECENT_KEY, JSON.stringify({ v: 1, forms: _regRecent })); } catch (e) { /* memory only */ } }", 'function regRecentSave() { localStorage.setItem(REG_RECENT_KEY, JSON.stringify({ v: 1, forms: _regRecent })); }']], /recently( without storage|: the page boots| \()/],
    ['hash: a hash is not decoded', [['gallery-register.js', "try { h = decodeURIComponent(h); } catch (e) { regSetMessage(REG_MSG.notForm, null, true); return; }", '']], /hash:/],
    ['bar placed by the last selected tile only (not found on this page: top of the list)', [['gallery-register.js', "for (let i = _regSel.length - 1; i >= 0 && !tile; i--) tile = _regTileOf(_regSel[i].file);", "tile = _regSel.length ? _regTileOf(_regSel[_regSel.length - 1].file) : null;"]], /combine: back on the first page/],
    ['Combine allows 5', [['gallery-register.js', 'const REG_SEL_MAX = 4;', 'const REG_SEL_MAX = 5;']], /combine: a 5th tile/],
    ['Combine ignores the hand (h always +1)', [['gallery-register.js', "_regSel.push({ file: file, key: Object.assign({}, e.key), h: e.h });", "_regSel.push({ file: file, key: Object.assign({}, e.key), h: 1 });"]], /combine \(rotation only\)/],
    ['search does not fill the selection', [['gallery-register.js', "const fill = files.length >= 2 && files.length <= REG_SEL_MAX;", "const fill = false;"]], /search: a form of (2|3) orbits|search: a rotation form of 2/],
    ['search: no message for more than 4 orbits', [['gallery-register.js', "(o.over ? '. This form has ' + o.orbits + ' orbits; Combine builds up to ' + REG_SEL_MAX : ''), !alt && r.alt", "'', !alt && r.alt"]], /search: more than 4/],
    ['recently records every state of the selection', [['gallery-register.js', "if (opened && n === 1) regRecentAdd", "if (opened) regRecentAdd"]], /combine: only the first tile/],
    ['Esc does not close the bar', [['gallery-register.js', "if (e.key === 'Escape' && _regSel.length)", "if (e.key === 'Escape_' && _regSel.length)"]], /keyboard: Esc/],
    ['focus not given back after Esc', [['gallery-register.js', "if (refocus && _regLastTile) {", "if (false) {"]], /keyboard: Esc|keyboard: the Close/],
    ['focus lost after a redraw', [['gallery-register.js', "if (focusFile) { const t = _regTileOf(focusFile);", "if (false) { const t = _regTileOf(focusFile);"]], /keyboard: after a redraw/],
    ['link without v=2 (studio link built by hand)', [['gallery-register.js', "return catalogLinkV2({ grid: form.grid, lines: form.tokens });", "return 'index.html?shape=' + form.grid.shape + '&lines=' + form.tokens.join(',');"]], /studio: the link/],
    ['rotation form without link', [['gallery-register.js', "if (form.kind === 'rotation') return 'index.html?form=' + encodeURIComponent(form.file);", "if (form.kind === 'rotation') return null;"]], /studio: a rotation form|studio: regStudioHref|combine \(rotation only\)/],
    ['copy link keeps the old hash', [['gallery-register.js', "String(location.href || '').replace(/#.*$/, '')", "String(location.href || '')"]], /copy link/],
    ['no fallback when the clipboard refuses', [['gallery-register.js', "const ok = typeof document.execCommand === 'function' && document.execCommand('copy') === true;", "const ok = false;"]], /copy: the clipboard refuses|copy: no clipboard/],
    ['bar picture ids collide with the list', [['gallery-register.js', "form.kind === 'rotation', undefined, 'rb');", "form.kind === 'rotation', undefined);"]], /bar: the symbol ids/],
    ['selection survives a change of net', [['gallery-register.js', "if (_regSelNet !== regSelNetKey()) { _regSel = []; _regSelNet = regSelNetKey(); }", "_regSelNet = regSelNetKey();"]], /selection: a change of net/],
    ['a second aria-live area again', [['gallery.html', '<span class="reg-count" id="reg-count"></span>', '<span class="reg-count" id="reg-count" aria-live="polite"></span>']], /announce: exactly one aria-live/],
    ['no message when the bar opens', [['gallery-register.js', "const opening = wasEmpty && _regSel.length;", "const opening = false;"]], /announce: opening the bar/],
    ['old hit mark colour back', [['gallery.html', 'box-shadow: inset 0 0 0 3px #b36b00;', 'box-shadow: inset 0 0 0 3px #f5a800;']], /contrast: the hit mark on its background/],
    ['the search also announces the count', [['gallery-register.js', "r.alt ? { label: 'Show as rotation form', file: r.alt.file } : null);", "r.alt ? { label: 'Show as rotation form', file: r.alt.file } : null); regAnnounceCount();"]], /announce: a search says exactly/],
    ['315: the bar note text removed', [['gallery-register.js', "note.textContent = text; note.removeAttribute('aria-hidden');", "note.removeAttribute('aria-hidden');"]], /315: a 5th tile: the text/],
    ['315: the 5th tile goes to the message line again (double announcement)', [['gallery-register.js', "{ regBarNote('At most ' + REG_SEL_MAX + ' orbits'); return; }", "{ regBarNote('At most ' + REG_SEL_MAX + ' orbits'); regSetMessage('At most ' + REG_SEL_MAX + ' orbits'); return; }"]], /315: a 5th tile is announced exactly once/],
    ['315: the note is not scrolled into view', [['gallery-register.js', "if (typeof note.scrollIntoView === 'function') note.scrollIntoView({ block: 'nearest' });", '']], /315: the note is scrolled into view/],
    ['315: link without target=_blank', [['gallery-register.js', "a.setAttribute('target', '_blank'); ", ""]], /studio: a main-group form has the link/],
    ['315: link without rel=noopener', [['gallery-register.js', "a.setAttribute('rel', 'noopener'); ", ""]], /studio: a rotation form has the link/],
    ['315: page field without the upper clamp (in the field and in the render)', [['gallery-register.js', "Math.min(n, Math.max(1, v)) - 1", "Math.max(1, v) - 1"], ['gallery-register.js', "page = Math.min(page, Math.max(0, pages.length - 1));", ""]], /315: 999 is held/],
    ['315: page field without the lower clamp', [['gallery-register.js', "Math.min(n, Math.max(1, v)) - 1", "Math.min(n, v) - 1"]], /315: 0 is held|315: a negative/],
    ['315: page field takes a decimal as it is (rounded up)', [['gallery-register.js', "Math.floor(Number(t))", "Math.ceil(Number(t))"]], /315: 2\.7 is rounded DOWN/],
    ['315: an invalid entry jumps to page 1', [['gallery-register.js', ": regState.page;\n    if (target === regState.page)", ": 0;\n    if (target === regState.page)"]], /315: "abc" goes back|315: an empty field/],
    ['315: the page field is not disabled on one page', [['gallery-register.js', "p.input.readOnly = n <= 1; if (n <= 1) p.input.setAttribute('aria-disabled', 'true'); else", "p.input.readOnly = false; if (false) p.input.setAttribute('aria-disabled', 'true'); else"]], /315: a net with one page/],
    ['size: the whitelist removed', [['gallery-register.js', " && o.v === 1 && REG_SIZES.indexOf(o.size) >= 0) return o.size;", ' && o.v === 1) return o.size;']], /size: a broken value/],
    ['size: the key check removed', [['gallery-register.js', "Object.keys(o).sort().join() === 'size,v' && ", '']], /size: a broken value/],
    ['size: the raw length limit removed', [['gallery-register.js', "if (typeof raw !== 'string' || raw.length > REG_SIZE_RAW_MAX) return 'm';", "if (typeof raw !== 'string') return 'm';"]], /over the limit/],
    ['size: another key than wof-register-size', [['gallery-register.js', "REG_SIZE_KEY = 'wof-register-size'", "REG_SIZE_KEY = 'wof-size'"]], /size: a click writes exactly/],
    ['ambiguous display form: the rotation form wins', [['gallery-register.js', 'return { ok: true, form: found[0], alt: found.length > 1 ? found[1] : null };', 'return { ok: true, form: found[found.length - 1], alt: found.length > 1 ? found[0] : null };']], /ambiguous display form/],
];
for (const [name, edits, expect] of SAB) {
    const files = {};
    let bad = null;
    for (const [file, from, to] of edits) {
        const text = files[file] !== undefined ? files[file] : (file === 'gallery.html' ? HTML : read(file));
        const n = text.split(from).length - 1;
        if (n !== 1) { bad = `the marker occurs ${n} times: ${from.slice(0, 50)}`; break; }
        files[file] = text.replace(from, () => to);
    }
    if (bad) { failures++; TALLY.n++; TALLY.bad++; console.log(`FAIL  sabotage "${name}": ${bad}`); continue; }
    const fails = await suite(files, false);
    const hit = fails.some(f => expect.test(f));
    TALLY.n++; if (!hit) TALLY.bad++;
    if (!hit) failures++;
    console.log(`${hit ? 'PASS' : 'FAIL'}  sabotage "${name}" turns the suite red`, hit ? '[' + fails.filter(f => expect.test(f))[0].slice(0, 70) + ']' : '[red: ' + fails.length + '; ' + fails.join(' | ').slice(0, 160) + ']');
}
console.log((failures ? `\n${failures} FAILED\n` : '\n') + `${TALLY.n - TALLY.bad}/${TALLY.n} checks passed`);
process.exit(failures ? 1 : 0);
})();
