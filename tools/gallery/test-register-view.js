// tools/gallery/test-register-view.js - task 304 (P6a): the register view of gallery.html, driven with the REAL scripts of the page in a vm (the script list is read from gallery.html).
//   node tools/gallery/test-register-view.js
// Classes: markup / ARIA, the view switch (the real gallery.js), net choice (all 36), lazy start, filter counts (fixed numbers), page size, tiles (SVG hash per kind), tile vectors against core/tiling.js
// (the real tileSquare / tileHex / tileTriangle with a recording drawShapeCell), the aspect of the tile, the mesh edge (off at the start), no IntersectionObserver.
// Sabotage: each class gets one mutated copy of a real file (in memory); the suite must turn red on it, and the real files must stay green.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..', '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const HTML = read('gallery.html');
const SCRIPTS = [...HTML.matchAll(/<script\s+src="([^"]+)"[^>]*><\/script>/g)].map(m => m[1].replace(/\?.*$/, ''));

// ---- a small DOM: enough for gallery.js, the markup of gallery.html and the register view ------------------------------------------------------------
function makeDom() {
    const byId = new Map();
    class El {
        constructor(tag, id) { this.tagName = tag; this.id = id || ''; this.attrs = {}; this.children = []; this.listeners = {}; this._text = ''; this.innerHTML = ''; this.className = ''; this.hidden = false; this.disabled = false; this.dataset = {}; this.style = {}; this.focused = false; this.value = ''; this.type = ''; this.href = ''; this.checked = false; this.classList = { add() { }, remove() { }, toggle() { }, contains() { return false; } }; }
        set textContent(v) { this._text = String(v); this.children = []; }
        get textContent() { return this._text; }
        get firstChild() { return this.children[0] || null; }
        appendChild(c) { this.children.push(c); return c; }
        append(...c) { this.children.push(...c); }
        removeChild(c) { this.children = this.children.filter(x => x !== c); return c; }
        setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = String(v); }
        removeAttribute(k) { delete this.attrs[k]; }   // task 319c: the chevrons of the page stepper lose aria-disabled
        getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
        addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }
        fire(ev, extra) { const e = Object.assign({ type: ev, key: '', defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, target: this }, extra); for (const f of this.listeners[ev] || []) f(e); return e; }
        click() { return this.fire('click'); }
        focus() { this.focused = true; }
        walk(fn) { fn(this); for (const c of this.children) if (c && c.walk) c.walk(fn); }
        querySelectorAll(sel) {
            const m = /^button\[([a-z-]+)\]$/.exec(sel), out = [];
            if (!m) return out;
            this.walk(n => { if (n !== this && n.tagName === 'button' && n.getAttribute(m[1]) !== null) out.push(n); });
            return out;
        }
        querySelector() { return null; }
    }
    const lenient = el => new Proxy(el, { get(t, k) { if (k in t) return t[k]; if (typeof k === 'symbol') return undefined; return function () { return undefined; }; }, set(t, k, v) { t[k] = v; return true; } });
    const document = {
        getElementById(id) { if (!byId.has(id)) byId.set(id, lenient(new El('div', id))); return byId.get(id); },
        createElement: tag => lenient(new El(tag)), createDocumentFragment: () => lenient(new El('fragment')), createTextNode: text => ({ textContent: String(text), nodeType: 3 }),
        querySelector: () => null, querySelectorAll: () => [], addEventListener() { },
    };
    // the static elements the register view builds into / reads (their ids are the ones of gallery.html)
    const ids = [...HTML.matchAll(/<(button|div|span|details|p)\b[^>]*\bid="(reg-[a-z-]+|register-view|catalog-view|tab-register|tab-catalog)"/g)];
    for (const m of ids) { const el = document.getElementById(m[2]); el.tagName = m[1]; }
    for (const m of HTML.matchAll(/<button\b[^>]*\bid="(reg-[a-z-]+|tab-[a-z]+)"[^>]*>/g)) {
        const el = document.getElementById(m[1]); el.tagName = 'button';
        for (const a of m[0].matchAll(/\s(aria-[a-z]+|tabindex)="([^"]*)"/g)) el.attrs[a[1]] = a[2];
    }
    const reg = document.getElementById('register-view');
    for (const id of ['reg-row-shape', 'reg-row-group', 'reg-row-size', 'reg-row-length', 'reg-mesh-toggle', 'reg-mirror-toggle', 'reg-list', 'reg-prev', 'reg-next', 'reg-prev-bottom', 'reg-next-bottom']) reg.appendChild(document.getElementById(id));
    document.getElementById('catalog-view').hidden = true; document.getElementById('catalog-view').hidden = true;
    return { document, byId, El };
}

// One page: the scripts of gallery.html in order, with an optional in-memory replacement of a file's text.
function bootPage(files, opts) {
    opts = opts || {};
    const dom = makeDom(), spy = { gridKeys: new Set(), parse: 0, lineKey: 0 };
    const sandbox = { console: { log() { }, warn() { }, info() { }, error() { } }, document: dom.document, MutationObserver: class { observe() { } disconnect() { } }, setTimeout, clearTimeout, URLSearchParams, Promise, performance,
        navigator: { clipboard: { writeText: async () => { } } }, location: { href: 'http://localhost/gallery.html', search: '', pathname: '/gallery.html' },
        fetch: async () => ({ ok: false, status: 404, statusText: 'Not Found', text: async () => '' }) };
    const ctx = vm.createContext(sandbox);
    ctx.window = ctx; ctx.innerWidth = opts.width || 1280;
    const errors = [];
    for (const rel of SCRIPTS) {
        if (rel === 'gallery.js' && opts.noInit) continue;
        if (rel === 'gallery-register.js' || rel === 'gallery.js') {   // spies go in just before the register script runs: they wrap the core functions the page itself calls
            if (rel === 'gallery-register.js') vm.runInContext(`(function(){ const g = getLineKeyTable, p = sigParseFile; globalThis.__spy = { grids: new Set(), parse: 0, calls: 0, args: [] };
                getLineKeyTable = function (grid, o) { __spy.calls++; __spy.grids.add(grid.shape + '|' + grid.ordnung + '|' + grid.lage); return g(grid, o); };
                sigParseFile = function (t) { __spy.parse++; __spy.args.push(t); return p(t); }; })();`, ctx);
        }
        const text = files[rel] !== undefined ? files[rel] : read(rel);
        try { vm.runInContext(text, ctx, { filename: rel }); } catch (e) { errors.push(rel + ': ' + String(e.message).slice(0, 120)); }
    }
    return { dom, ctx, R: code => vm.runInContext(code, ctx), errors };
}

// ---- the suite: returns the names of the failed checks ----------------------------------------------------------------------------------------------
const TALLY = { n: 0, bad: 0 };   // K8: the checks of the real run plus one per sabotage, for the last line
function suite(files, log) {
    const fails = [];
    const check = (name, ok, detail) => { if (log) TALLY.n++; if (log && !ok) TALLY.bad++; if (log) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); if (!ok) fails.push(name); };
    const T = (name, fn) => { try { fn(); } catch (e) { check(name, false, 'threw: ' + String(e && e.message).slice(0, 140)); } };
    const reg = files['gallery-register.js'] !== undefined ? files['gallery-register.js'] : read('gallery-register.js');
    const html = files['gallery.html'] !== undefined ? files['gallery.html'] : HTML;
    const hash = s => crypto.createHash('sha256').update(String(s).replace(/rm\d+/g, 'rm')).digest('hex').slice(0, 16);

    // 1. markup and ARIA -------------------------------------------------------------------------------------------------------------------------
    T('markup', () => {
        check('markup (task 319b): <title> "Form organ", <header class="app-header"> with the h1 title link (the studio\'s .app-tabs pattern), <main>', /<title>Form organ<\/title>/.test(html) && /<header class="app-header">\s*<h1 class="app-tabs"><a id="reg-title" href="gallery\.html" aria-current="page">Form organ<\/a><\/h1>/.test(html) && /<main>/.test(html) && /<\/main>/.test(html) && !/Formorgel|site-sub/.test(html.replace(/<!--[\s\S]*?-->/g, '')));
        check('markup (task 319b): the net row holds the shape group, the order stepper group and the symmetry group (role=group, English names), the search is in the header', /id="reg-row-shape"[^>]*role="group" aria-label="Shape"/.test(html) && /id="reg-order-stepper" class="stepper" role="group" aria-label="Order"/.test(html) && /id="reg-row-group"[^>]*role="group" aria-label="Symmetry"/.test(html) && /<header class="app-header">[\s\S]*<form id="reg-search"[\s\S]*<\/header>/.test(html));
        check('markup: tablist "View" with the tabs Register (selected, tabindex 0) and Catalog, aria-controls the panels', /role="tablist" aria-label="View"/.test(html) && /id="tab-register"[^>]*aria-controls="register-view" aria-selected="true" tabindex="0"/.test(html) && /id="tab-catalog"[^>]*aria-controls="catalog-view" aria-selected="false" tabindex="-1"/.test(html));
        check('markup: panels are tabpanels labelled by their tab; the catalog panel is hidden at the start', /id="register-view"[^>]*role="tabpanel" aria-labelledby="tab-register"/.test(html) && /id="catalog-view" role="tabpanel" aria-labelledby="tab-catalog" hidden/.test(html));
        check('markup: every register button is type=button with aria-pressed where it is a toggle; mesh edge and mirror-equal start at false', /id="reg-mesh-toggle" aria-pressed="false"/.test(html) && /id="reg-mirror-toggle" aria-pressed="false"/.test(html) && !/<button(?![^>]*type="(?:button|submit)")[^>]*id="reg-/.test(html));
        check('markup: count and page info are plain text (task 311: the one live region is #reg-live)', /<span id="reg-count"><\/span>/.test(html) && /<span class="stepper-suffix" id="reg-page-info"><\/span>/.test(html) && /<input type="number" class="stepper-input-wide" id="reg-page-input" min="1"[^>]*inputmode="numeric" aria-label="Page"/.test(html) && /id="reg-page-input-bottom"/.test(html) && (html.match(/aria-live=/g) || []).length === 1);
        check('markup: the note about several spellings', /Some forms have more than one spelling\./.test(html));
        check('markup: no data-i18n on the page (English only)', !/data-i18n/.test(html));
        const tags = SCRIPTS.filter(s => s !== undefined), i = f => tags.indexOf(f);
        check('script order: tiling < signature < gallery-render; combinations < gallery-register < gallery', i('core/tiling.js') < i('core/signature.js') && i('core/signature.js') < i('gallery-render.js') && i('tools/gallery/combinations.js') < i('gallery-register.js') && i('gallery-register.js') < i('gallery.js'), tags.join());
        check('the register file has no IntersectionObserver', !/IntersectionObserver/.test(reg));
    });

    // 2. a fresh page: lazy start, the standard view, the mesh edge off ------------------------------------------------------------------------------
    const P = bootPage(files, {});
    T('page', () => {
        check('the page scripts load without an error', P.errors.length === 0, P.errors.join('; '));
        const spy = P.R('__spy');
        check('lazy start: only the start net 4q1 was asked of getLineKeyTable, no sigParseFile call at the start', spy.grids.size === 1 && spy.grids.has('square|4|1') && spy.parse === 0, [...spy.grids].join() + ' parse=' + spy.parse);
        const d = P.dom.document;
        check('the register view is the standard view, the catalog hidden', d.getElementById('register-view').hidden === false && d.getElementById('catalog-view').hidden === true);
        check('start state: group main, mesh edge OFF, mirror-equal off, no length', P.R('regState.group') === 'main' && P.R('regState.mesh') === false && P.R('regState.mirrorEqual') === false && P.R('regState.lengths.length') === 0);
        const mesh = d.getElementById('reg-mesh-toggle');
        check('start: aria-pressed of the mesh edge is "false" and no tile draws a mesh edge', mesh.getAttribute('aria-pressed') === 'false' && !P.R('document.getElementById("reg-list")').children.some(f => JSON.stringify(f.children.map(c => c.children.map(b => b.children && b.innerHTML))).includes('reg-mesh')) && !JSON.stringify(P.R('document.getElementById("reg-list").children.map(f => f.children.map(b => (b.children || []).map(t => (t.children || []).map(x => x.innerHTML))))')).includes('reg-mesh'));
        check('the start net label and count', d.getElementById('reg-net-label').textContent === 'Square · order 4 · position 1 (4q1)' && d.getElementById('reg-count').textContent === '49 forms', d.getElementById('reg-net-label').textContent + ' / ' + d.getElementById('reg-count').textContent);
        const tiles = [];
        P.R('document.getElementById("reg-list")').walk(n => { if (n.className === 'reg-tile') tiles.push(n); });
        check('the tiles are buttons with aria-label = the display form, 49 on the start net (4q1 fits one page of 48? no: whole families, at most 48)', tiles.length > 0 && tiles.length <= 48 && tiles.every(b => b.tagName === 'button' && b.getAttribute('aria-label') && b.innerHTML.includes('<svg') && b.innerHTML.includes('>' + b.getAttribute('aria-label') + '</span>')), tiles.length);
    });

    // 3. the view switch: the real gallery.js ---------------------------------------------------------------------------------------------------------
    T('tabs', () => {
        const d = P.dom.document, tr = d.getElementById('tab-register'), tc = d.getElementById('tab-catalog'), rv = d.getElementById('register-view'), cv = d.getElementById('catalog-view');
        const state = () => [tr.getAttribute('aria-selected'), tc.getAttribute('aria-selected'), tr.getAttribute('tabindex'), tc.getAttribute('tabindex'), rv.hidden, cv.hidden].join();
        check('tabs: start = Register selected', state() === 'true,false,0,-1,false,true', state());
        tr.fire('keydown', { key: 'ArrowRight' });
        check('tabs: ArrowRight selects Catalog, shows it, hides the register, focuses the tab', state() === 'false,true,-1,0,true,false' && tc.focused === true, state());
        tc.fire('keydown', { key: 'ArrowRight' });
        check('tabs: ArrowRight wraps to Register', state() === 'true,false,0,-1,false,true', state());
        tr.fire('keydown', { key: 'End' });
        check('tabs: End selects the last tab (Catalog)', state() === 'false,true,-1,0,true,false', state());
        tc.fire('keydown', { key: 'Home' });
        check('tabs: Home selects the first tab (Register)', state() === 'true,false,0,-1,false,true', state());
        tr.fire('keydown', { key: 'ArrowLeft' });
        check('tabs: ArrowLeft wraps to Catalog', state() === 'false,true,-1,0,true,false', state());
        tr.click();
        check('tabs: a click on Register selects it', state() === 'true,false,0,-1,false,true', state());
    });

    // 4. net choice: all 36 -------------------------------------------------------------------------------------------------------------------------
    T('nets', () => {
        const specs = P.R('regNetSpecs()');
        check('36 nets: 3 shapes x orders 1..6 x position 1/2, each with the code of gridCodeFor', specs.length === 36 && new Set(specs.map(s => P.R('regNetCode(' + JSON.stringify(s) + ')'))).size === 36);
        let bad = [], n = 0;
        for (const s of specs) { try { P.R(`regSetNet(${JSON.stringify(s.shape)}, ${s.ordnung}, ${s.lage})`); n++; if (!/ forms?$/.test(P.dom.document.getElementById('reg-count').textContent)) bad.push(s.shape + s.ordnung); } catch (e) { bad.push(s.shape + s.ordnung + s.lage + ':' + e.message); } }
        check('all 36 nets load and draw without an error', n === 36 && bad.length === 0, bad.join());
        check('the shape words are the studio\'s (Triangle, Square, Hexagon)', P.R('regNetLabel({shape:"hex",ordnung:6,lage:2})') === 'Hexagon · order 6 · position 2' && P.R('regNetLabel({shape:"triangle",ordnung:1,lage:1})') === 'Triangle · order 1 · position 1');
        // sums over all 36 nets, by length group: task 313a thirds per net (before: 2804 / 5227 / 4652 = 12683, fixed thresholds of task 303)
        const sum = L => specs.reduce((a, s) => a + P.R(`regCountForms(regViewFamilies(${JSON.stringify(s)}, { group: 'main', mirrorEqual: false, lengths: ['${L}'] }))`), 0);
        check('filter by length over all nets (thirds per net): short 4244, medium 4202, long 4237 (together 12683)', sum('short') === 4244 && sum('medium') === 4202 && sum('long') === 4237, [sum('short'), sum('medium'), sum('long')].join());
        const rot = specs.reduce((a, s) => a + P.R(`regCountForms(regViewFamilies(${JSON.stringify(s)}, { group: 'rotation', mirrorEqual: false, lengths: [] }))`), 0);
        check('rotation only over all nets: 23678 forms', rot === 23678, rot);
    });

    // 5. filters: fixed numbers (4q2), through the buttons ------------------------------------------------------------------------------------------
    T('filters', () => {
        const d = P.dom.document, count = () => d.getElementById('reg-count').textContent, pressed = id => d.getElementById(id).getAttribute('aria-pressed');
        P.R('regSetNet("square", 4, 2)');
        check('4q2 main group: 125 forms', count() === '125 forms', count());
        d.getElementById('reg-mirror-toggle').click();
        check('4q2 main group, mirror-equal: 44 forms, the button is pressed', count() === '44 forms' && pressed('reg-mirror-toggle') === 'true', count() + ' ' + pressed('reg-mirror-toggle'));
        d.getElementById('reg-mirror-toggle').click();
        const lenBtn = l => P.R('document.getElementById("register-view")').querySelectorAll('button[data-length]').find(b => b.getAttribute('data-length') === l);
        lenBtn('short').click();
        check('4q2 length short: 42 forms (thirds of 125; before 30), pressed', count() === '42 forms' && lenBtn('short').getAttribute('aria-pressed') === 'true', count());
        lenBtn('medium').click(); lenBtn('short').click(); lenBtn('medium').click(); lenBtn('long').click();
        check('4q2 length long: 40 forms (before 46; medium on and off, short off)', count() === '40 forms', count());
        lenBtn('long').click();
        const mir = () => P.R('_regNavRefs.mir'), rot = () => P.R('_regNavRefs.rot');   // task 319b: the symmetry pair of the net row (mirror switches main group <-> rotation forms, rotation stays pressed)
        const parse0 = P.R('__spy.args.length');
        mir().click();
        check('4q2 rotation only: 206 forms, the mirror button not pressed, the rotation button pressed', count() === '206 forms' && mir().getAttribute('aria-pressed') === 'false' && rot().getAttribute('aria-pressed') === 'true', count());
        d.getElementById('reg-mirror-toggle').click();
        check('4q2 rotation only, mirror-equal: 44 forms', count() === '44 forms', count());
        d.getElementById('reg-mirror-toggle').click();
        const bays = []; d.getElementById('reg-list').walk(n => { if (n.className === 'reg-bay') bays.push(n); });
        const fams = d.getElementById('reg-list').children.length;
        check('rotation view: two bays per family (rotational | mirror form)', fams > 0 && bays.length === 2 * fams, bays.length + '/' + fams);
        const shown = []; d.getElementById('reg-list').walk(n => { if (n.className === 'reg-tile') shown.push(n); });
        check('rotation tiles read their pairs with sigParseFile: one call per shown tile', shown.length > 0 && shown.length <= 48 && (function () { const got = new Set(P.R('__spy.args').slice(parse0)), want = new Set(shown.map(n => n.getAttribute('data-file'))); return [...want].every(f => got.has(f)); })(), shown.length + ' tiles');
        mir().click();
        check('back to the main group: 125 forms, the mirror button pressed again', count() === '125 forms' && mir().getAttribute('aria-pressed') === 'true', count());
    });

    // 6. page size and paging -------------------------------------------------------------------------------------------------------------------------
    T('paging', () => {
        check('page size by width: desktop 48, tablet 36, phone 24', P.R('regPageSizeForWidth(1280)') === 48 && P.R('regPageSizeForWidth(1024)') === 48 && P.R('regPageSizeForWidth(900)') === 36 && P.R('regPageSizeForWidth(768)') === 36 && P.R('regPageSizeForWidth(767)') === 24 && P.R('regPageSizeForWidth(375)') === 24);
        check('page size by tile size and device (task 313a): desktop 63/48/35, tablet 48/36/27, phone 36/24/12', [1280, 900, 400].map(w => ['s', 'm', 'l'].map(z => P.R('regPageSizeForWidth(' + w + ', "' + z + '")')).join('/')).join(' ') === '63/48/35 48/36/27 36/24/12', [1280, 900, 400].map(w => ['s', 'm', 'l'].map(z => P.R('regPageSizeForWidth(' + w + ', "' + z + '")')).join('/')).join(' '));
        {   // the tile size stepper (task 319c: was three buttons): the display follows the state, the carrier input (index 0..2) sets data-size
            const R = P.R('_regSizeRefs'), setSize = i => { R.input.value = String(i); R.input.fire('change'); };
            const st = () => R.display.textContent + '/' + R.display.getAttribute('aria-valuetext') + '/' + R.display.getAttribute('aria-valuenow');
            const s0 = st(); setSize(2); const s1 = st(), a1 = P.dom.document.getElementById('register-view').getAttribute('data-size'); setSize(1);
            check('size stepper: M / Medium at the start, L / Large after the step (data-size l), M again', s0 === 'M/Medium/1' && s1 === 'L/Large/2' && a1 === 'l' && st() === 'M/Medium/1', s0 + ' ' + s1 + ' ' + a1);
        }
        check('the register view carries data-size m at the start, and CSS rules for s and l in all three width ranges (no overflow rule needed: the grid columns are minmax)', P.dom.document.getElementById('register-view').getAttribute('data-size') === 'm' && (html.match(/#register-view\[data-size="[sl]"\] \.reg-tiles/g) || []).length === 6, (html.match(/#register-view\[data-size="[sl]"\] \.reg-tiles/g) || []).length);
        const specs = P.R('regNetSpecs()');
        let worst = 0, whole = true, gaps = false;
        for (const s of specs) for (const g of ['main', 'rotation']) for (const size of [48, 36, 24]) {
            const out = P.R(`(function () { const f = regViewFamilies(${JSON.stringify(s)}, { group: '${g}', mirrorEqual: false, lengths: [] }), p = regPaginate(f, ${size}); return { sizes: p.map(x => x.reduce((n, y) => n + regFamilySize(y), 0)), multi: p.map(x => x.length), n: f.length, flat: p.reduce((n, x) => n + x.length, 0), tot: regCountForms(f) }; })()`);
            const over = out.sizes.filter((n, i) => n > size && out.multi[i] > 1).length;
            worst = Math.max(worst, ...out.sizes);
            if (over) whole = false;
            if (out.flat !== out.n || out.sizes.reduce((a, b) => a + b, 0) !== out.tot) gaps = true;
        }
        check('no page of any net / group / size holds more than its size (a family never splits; the largest family is 24 tiles)', whole && worst <= 48, 'largest page ' + worst);
        check('the pages together hold every family exactly once (all nets, both groups, 3 sizes)', !gaps);
        check('4q2 main group pages (48): families : forms = 19:48 15:47 10:30', P.R('regPaginate(regViewFamilies({shape:"square",ordnung:4,lage:2}, {group:"main",mirrorEqual:false,lengths:[]}), 48).map(p => p.length + ":" + p.reduce((n, f) => n + regFamilySize(f), 0)).join(" ")') === '19:48 15:47 10:30');
        const d = P.dom.document;
        P.R('regSetNet("square", 4, 2)');
        const info = () => d.getElementById('reg-page-input').value + ' ' + d.getElementById('reg-page-info').textContent, infoBottom = () => d.getElementById('reg-page-input-bottom').value + ' ' + d.getElementById('reg-page-info-bottom').textContent, tiles = () => { let n = 0; d.getElementById('reg-list').walk(x => { if (x.className === 'reg-tile') n++; }); return n; };
        check('paging: field 1 and "of 3" (task 315: was the text "Page 1 of 3"), previous aria-disabled (task 319c: was disabled), at most 48 tiles', info() === '1 of 3' && d.getElementById('reg-prev').getAttribute('aria-disabled') === 'true' && d.getElementById('reg-next').getAttribute('aria-disabled') !== 'true' && tiles() <= 48, info() + ' ' + tiles());
        const go = (id, n) => { const e = d.getElementById(id); e.value = String(n); e.fire('change'); };   // the chevrons need a real DOM (UI.stepper): the field is what they write into
        go('reg-page-input', 2);
        check('paging: the field goes to 2 / "of 3" in both pagers (was "Page 2 of 3")', info() === '2 of 3' && infoBottom() === '2 of 3', info());
        go('reg-page-input-bottom', 3);
        check('paging: the last page disables next', info() === '3 of 3' && infoBottom() === '3 of 3' && d.getElementById('reg-next').getAttribute('aria-disabled') === 'true', info());
        go('reg-page-input-bottom', 2);
        check('paging: previous goes back', info() === '2 of 3', info());
        P.R('regSetState("group", "rotation")');
        check('a group change goes back to page 1', /^1 of /.test(info()), info());
        P.R('regSetState("group", "main")');
    });

    // 7. tiles: one SVG per kind (hash), counts of <use>, no fill, the mesh edge only on request --------------------------------------------------------
    const tile = (shape, o, l, rot, ix) => { P.R(`globalThis.__s = { shape: '${shape}', ordnung: ${o}, lage: ${l} }; globalThis.__e = (${rot ? 'regRotationForms' : 'regMainForms'})(__s)[${ix}]`); return { e: P.R('__e'), svg: P.R(`regTileSVG(_regNet(__s), __e, ${rot ? 'true' : 'false'}, false)`) }; };
    T('tiles', () => {
        const sq = tile('square', 4, 1, 0, 5), tr = tile('triangle', 4, 1, 0, 5), hx = tile('hex', 4, 1, 0, 5), l2 = tile('square', 4, 2, 0, 5), rt = tile('square', 4, 1, 1, 5);
        const uses = s => (s.svg.match(/<use /g) || []).length;
        check('tile: square = 9 <use>, triangle = 16, hexagon = 7', uses(sq) === 9 && uses(tr) === 16 && uses(hx) === 7, [uses(sq), uses(tr), uses(hx)].join());
        check('tile SVG text (hash): square 4q1 32g', sq.e.file === '4q1_4s_32g' && hash(sq.svg) === '2a044d1063e03a53', sq.e.file + ' ' + hash(sq.svg));
        check('tile SVG text (hash): triangle 4d1 31e', tr.e.file === '4d1_3s_31e' && hash(tr.svg) === 'b53e1d2530f595e9', tr.e.file + ' ' + hash(tr.svg));
        check('tile SVG text (hash): hexagon 4s1 32a', hx.e.file === '4s1_6s_32a' && hash(hx.svg) === '1ba7194de0aa5f56', hx.e.file + ' ' + hash(hx.svg));
        check('tile SVG text (hash): position 2 (square 4q2 32g) differs from position 1 and is stable', l2.e.file === '4q2_4s_32g' && hash(l2.svg) === 'cb78dcd7f04e04cf' && hash(l2.svg) !== hash(sq.svg), hash(l2.svg));
        check('tile SVG text (hash): a rotation form (square 4q1 rotation 23a)', rt.e.file === '4q1_4r_23a' && hash(rt.svg) === '596c14bed86a904b', rt.e.file + ' ' + hash(rt.svg));
        const partner = P.R('(function () { const s = __s, e = __e; return regRotationForms(s).find(x => x.file === e.partner); })()');
        P.R('globalThis.__e2 = regRotationForms(__s).find(x => x.file === __e.partner)');
        const pv = P.R('regTileSVG(_regNet(__s), __e2, true, false)');
        check('the mirror form of a rotation form is another picture (the hand)', !!partner && partner.file !== rt.e.file && hash(pv) !== hash(rt.svg), partner && partner.file);
        check('tiles: lines only, no area fill, 1.5 px black', [sq, tr, hx, rt].every(t => !/fill="(?!none)/.test(t.svg) && /stroke="#000" stroke-width="1.5"/.test(t.svg)));
        P.R('globalThis.__s = { shape: "square", ordnung: 4, lage: 1 }; globalThis.__e = regMainForms(__s)[5]');
        check('tiles: mesh=true adds the outline, mesh=false does not', /reg-mesh/.test(P.R('regTileSVG(_regNet(__s), __e, false, true)')) && !/reg-mesh/.test(P.R('regTileSVG(_regNet(__s), __e, false, false)')));
        P.R('regState.mesh = false');
        const d = P.dom.document; d.getElementById('reg-mesh-toggle').click();
        let withMesh = false; d.getElementById('reg-list').walk(n => { if (n.className === 'reg-tile' && n.innerHTML.includes('reg-mesh')) withMesh = true; });
        check('the toggle draws the mesh edge in the tiles and is pressed; a second click takes it off', withMesh && d.getElementById('reg-mesh-toggle').getAttribute('aria-pressed') === 'true', '');
        d.getElementById('reg-mesh-toggle').click();
        let still = false; d.getElementById('reg-list').walk(n => { if (n.className === 'reg-tile' && n.innerHTML.includes('reg-mesh')) still = true; });
        check('mesh edge off again', !still && d.getElementById('reg-mesh-toggle').getAttribute('aria-pressed') === 'false');
    });

    // 8. tile vectors = core/tiling.js (the real tile functions with a recording drawShapeCell) ---------------------------------------------------------------
    T('vectors', () => {
        for (const shape of ['square', 'hex', 'triangle']) {
            const out = P.R(`(function () {
                const spec = { shape: '${shape}', ordnung: 4, lage: 1 }, net = _regNet(spec), g = net.grid, lay = regTileLayout(spec.shape, g);
                centroid = g.centroid; outerCorners = g.outerCorners; currentShape = spec.shape; symmetryMode = CATALOG_MODE; width = REG_TILE_CANVAS; height = REG_TILE_CANVAS; nodes = g.nodes; additionalLayers = []; connections = [];
                const rec = [], orig = drawShapeCell;
                drawShapeCell = function (cs, tc, flip) { rec.push({ x: tc.x, y: tc.y, f: !!flip }); };
                try { ({ square: tileSquare, hex: tileHex, triangle: tileTriangle })[spec.shape](null, null, undefined); } finally { drawShapeCell = orig; }
                const miss = lay.cells.filter(c => !rec.some(r => Math.abs(r.x - c.x) < 1e-6 && Math.abs(r.y - c.y) < 1e-6 && r.f === c.flip));
                // integer combinations of v1, v2 of tiling.js: the place minus the centre of its own kind (up / down) solves a v1 + b v2 with integers a, b
                const oc = g.outerCorners, c0 = g.centroid;
                let v1, v2;
                if (spec.shape === 'square') { v1 = { x: oc[1].x - oc[0].x, y: oc[1].y - oc[0].y }; v2 = { x: oc[3].x - oc[0].x, y: oc[3].y - oc[0].y }; }
                else if (spec.shape === 'hex') { v1 = { x: oc[2].x - oc[0].x, y: oc[2].y - oc[0].y }; v2 = { x: oc[4].x - oc[0].x, y: oc[4].y - oc[0].y }; }
                else { v1 = { x: oc[2].x - oc[1].x, y: oc[2].y - oc[1].y }; v2 = { x: oc[2].x - oc[0].x, y: oc[2].y - oc[0].y }; }
                const det = v1.x * v2.y - v1.y * v2.x, dn = { x: (2 / 3) * v2.x - (1 / 3) * v1.x, y: (2 / 3) * v2.y - (1 / 3) * v1.y };
                const nonInt = lay.cells.filter(c => { const dx = c.x - c0.x - (c.flip ? dn.x : 0), dy = c.y - c0.y - (c.flip ? dn.y : 0), a = (dx * v2.y - dy * v2.x) / det, b = (v1.x * dy - v1.y * dx) / det; return Math.abs(a - Math.round(a)) > 1e-6 || Math.abs(b - Math.round(b)) > 1e-6; });
                let near = 0;   // square / hexagon: the places are exactly the N tiles the real tile function draws nearest to the centre (3 x 3 resp. middle + ring)
                if (spec.shape !== 'triangle') { const N = lay.cells.length, srt = rec.slice().sort((a, b) => Math.hypot(a.x - c0.x, a.y - c0.y) - Math.hypot(b.x - c0.x, b.y - c0.y)).slice(0, N); near = lay.cells.filter(c => !srt.some(r => Math.abs(r.x - c.x) < 1e-6 && Math.abs(r.y - c.y) < 1e-6)).length; }
                let zig = 0;   // triangle (task 305): rows of 3, 2, 3 rhombi; the row centres are equal (mirror symmetric), the row lengths are 3 / 2 / 3
                if (spec.shape === 'triangle') { const lens = [6, 4, 6]; let at = 0; const cen = []; lens.forEach(n => { const xs = lay.cells.slice(at, at + n).filter(c => !c.flip).map(c => c.x); at += n; cen.push((Math.min(...xs) + Math.max(...xs)) / 2); }); zig = Math.max(...cen) - Math.min(...cen); }
                return { cells: lay.cells.length, recorded: rec.length, miss: miss.length, nonInt: nonInt.length, ratio: lay.box[2] / lay.box[3], zig: zig, near: near };
            })()`);
            check(`vectors (${shape}): every place of the register tile is a tile the real tile function of core/tiling.js draws (same centre, same turn)`, out.recorded > out.cells && out.miss === 0, JSON.stringify(out));
            check(`vectors (${shape}): ${shape === 'triangle' ? 'places' : 'the places are the nearest tiles of the real tiling'}`, out.near === 0, JSON.stringify(out));
            check(`vectors (${shape}): every place is an integer combination of v1 and v2 of tiling.js`, out.nonInt === 0, JSON.stringify(out));
            if (shape === 'triangle') check('tile shape (triangle): rows of 3 / 2 / 3 rhombi, the row centres are equal (mirror symmetric), 16 triangles', out.zig <= 1e-6 && out.cells === 16, 'centre shift ' + out.zig.toFixed(6) + ' px, cells ' + out.cells);
            check(`tile aspect (${shape}): width / height of the hull between 0.7 and 1.4`, out.ratio >= 0.7 && out.ratio <= 1.4, out.ratio.toFixed(3));
        }
    });
    return fails;
}

// ---- run -------------------------------------------------------------------------------------------------------------------------------------------------
console.log('gallery.html loads, in order: ' + SCRIPTS.join(', '));
console.log('\n== the real files ==');
const real = suite({}, true);
let failures = real.length;

console.log('\n== sabotage: each class must turn the suite red (the real files above are the control) ==');
const SAB = [
    ['filter: mirror-equal inverted', 'gallery-register.js', "(!state.mirrorEqual || e.achiral)", "(!state.mirrorEqual || !e.achiral)", /4q2 main group, mirror-equal/],
    ['page size small desktop 64 instead of 63', 'gallery-register.js', 's: 63, m: REG_PAGE_DESKTOP', 's: 64, m: REG_PAGE_DESKTOP', /page size by tile size/],
    ['page size 49 instead of 48', 'gallery-register.js', 'REG_PAGE_DESKTOP = 48', 'REG_PAGE_DESKTOP = 49', /page size by width/],
    ['square tile with 6 <use> instead of 9', 'gallery-register.js', 'for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) add(c.x + i * v1.x', 'for (let i = -1; i <= 1; i++) for (let j = -1; j <= 0; j++) add(c.x + i * v1.x', /tile: square = 9/],
    ['triangle without the turn of 180 degrees', 'gallery-register.js', "') rotate(180) translate('", "') translate('", /tile SVG text \(hash\): triangle/],
    ['tile vector: the square takes c2 instead of c3 for v2', 'gallery-register.js', 'v2 = { x: oc[3].x - oc[0].x, y: oc[3].y - oc[0].y };\n        for (let i = -1', 'v2 = { x: oc[2].x - oc[0].x, y: oc[2].y - oc[0].y };\n        for (let i = -1', /vectors \(square\)/],
    ['triangle rows not centred (start without the row shift)', 'gallery-register.js', '(3 - rowLen[j]) / 2 - j / 2', '(3 - rowLen[j]) / 2', /tile shape \(triangle\)/],
    ['aria-pressed not written', 'gallery-register.js', "    btn.setAttribute('aria-pressed', on ? 'true' : 'false');\n", '\n', /4q2 main group, mirror-equal|length short|rotation only: 206/],
    ['tile without aria-label', 'gallery-register.js', "b.setAttribute('aria-label', entry.display);", "", /aria-label/],
    ['mesh edge on at the start', 'gallery-register.js', 'lengths: [], page: 0, mesh: false, size', 'lengths: [], page: 0, mesh: true, size', /start state|start: aria-pressed/],
    ['eager: all 36 nets built at the start', 'gallery-register.js', 'regRender();   // the start net only', 'regNetSpecs().forEach(s => regFamilies(s)); regRender();   // the start net only', /lazy start/],
    ['view switch: End key dead', 'gallery.js', "e.key === 'End'", "e.key === 'End_'", /End selects/],
    ['markup: mesh toggle starts pressed', 'gallery.html', 'id="reg-mesh-toggle" aria-pressed="false"', 'id="reg-mesh-toggle" aria-pressed="true"', /markup: every register button/],
];
for (const [name, file, from, to, expect] of SAB) {
    const text = file === 'gallery.html' ? HTML : read(file);
    const n = text.split(from).length - 1;
    if (n !== 1) { failures++; TALLY.n++; TALLY.bad++; console.log(`FAIL  sabotage "${name}": the marker occurs ${n} times (must be exactly 1)`); continue; }
    const fails = suite({ [file]: text.replace(from, () => to) }, false);
    const hit = fails.some(f => expect.test(f));
    TALLY.n++; if (!hit) TALLY.bad++;
    if (!hit) failures++;
    console.log(`${hit ? 'PASS' : 'FAIL'}  sabotage "${name}" turns the suite red`, hit ? '[' + fails.filter(f => expect.test(f))[0].slice(0, 70) + ']' : '[red: ' + fails.length + '; ' + fails.join(' | ').slice(0, 160) + ']');
}
console.log((failures ? `\n${failures} FAILED\n` : '\n') + `${TALLY.n - TALLY.bad}/${TALLY.n} checks passed`);
process.exit(failures ? 1 : 0);
