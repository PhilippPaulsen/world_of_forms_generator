// Gallery smoke test: the page's scripts load and the render shim of gallery-render.js still works. Headless, no browser.
//   node tools/gallery/test-gallery-smoke.js
//   GALLERY_ROOT=/path/to/clean/export node tools/gallery/test-gallery-smoke.js          (a clean export of any commit; the tag pre-ui-rework is expected to FAIL)
//   GALLERY_HTML=/path/to/other-gallery.html GALLERY_FILE_OVERRIDES='{"gallery-render.js":"/path/to/mutated.js"}' node ...      (sabotage runs)
//
// What it does. It reads the <script src> list of gallery.html, in its order, and loads exactly those local scripts into one vm context - gallery.js
// included, with a minimal DOM stub - so a script that is removed from or reordered in gallery.html breaks this test, and so does a global that a loaded
// core file reads but nothing on the page defines (the gallery never loads core/state.js; gallery-render.js is the shim that stands in for it). Then it
// runs the shim's render paths on four patterns built from the codec of core/catalog.js (renderFullTessellationSVG(), buildOrbitTable() ->
// renderSingleCellSVG(), which swallows a failing tile as the text "render failed") and checks that the Studio links of those patterns
// (catalogLinkV2 / catalogPasteV2) parse with the generator's own parsers, extracted from sketch.js.
// Task 319e: the catalog view (manifest, detail dialog, orbit builder, combinations) is gone; what is left of it here is what the register page still
// depends on: the script list, the shim, the codec links. The register's own behaviour is tested in test-register-*.js.
// Deliberately NOT loaded in the gallery: core/faces.js, core/facecolor.js, core/color.js and core/farborgel-bridge.js (the shim sets showFaces = false and
// additionalLayers = [], so core/tiling.js never reaches them). If a gallery feature ever needs them, the exclusion in this test (the script list it reads from
// gallery.html, and the "not loaded" assumption of test-gallery-globals.js) and the shim in gallery-render.js have to change together.
// Why: the shim lacked six globals from 629e7575 (2026-09-24) on, so every detail view and every custom-combinations preview failed on the live site while the
// grid (pre-rendered SVG files) looked fine; nothing executed the gallery's render path.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const REPO = path.join(__dirname, '..', '..');
const ROOT = process.env.GALLERY_ROOT || REPO;
const overrides = process.env.GALLERY_FILE_OVERRIDES ? JSON.parse(process.env.GALLERY_FILE_OVERRIDES) : {};
const fileOf = rel => overrides[rel] || path.join(ROOT, rel);
const htmlPath = process.env.GALLERY_HTML || path.join(ROOT, 'gallery.html');

let failures = 0, checks = 0;
const check = (name, ok, detail) => { checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); };
const T = (name, fn) => { try { fn(); } catch (e) { check(name, false, 'threw: ' + String(e && e.message).slice(0, 120)); } };   // a check that crashes is a FAIL, not a crashed test

// ---- the DOM stub -------------------------------------------------------------------------------------------------------------------------------------
function makeDom() {
    const byId = new Map(), created = [], consoleErrors = [], clipboard = [];
    const mk = (tag, id) => {
        const base = { tagName: tag, id: id || '', children: [], dataset: {}, innerHTML: '', textContent: '', hidden: false, className: '', value: '', checked: false, href: '', onclick: null, type: '', title: '', listeners: {},
            style: new Proxy({}, { get: (t, k) => (k in t ? t[k] : ''), set: (t, k, v) => { t[k] = v; return true; } }),
            classList: { add() { }, remove() { }, toggle() { }, contains() { return false; } } };
        base.appendChild = c => { base.children.push(c); return c; };
        base.append = (...c) => { base.children.push(...c); };
        base.addEventListener = (ev, fn) => { (base.listeners[ev] = base.listeners[ev] || []).push(fn); };
        base.removeChild = c => c;
        base.setAttribute = (k, v) => { base[k] = v; };
        base.getAttribute = k => base[k];
        base.querySelector = () => mk('div');
        base.querySelectorAll = () => [];
        const el = new Proxy(base, { get(t, k) { if (k in t) return t[k]; if (typeof k === 'symbol') return undefined; return function () { return undefined; }; }, set(t, k, v) { t[k] = v; return true; } });
        created.push(el);
        return el;
    };
    const document = {
        getElementById(id) { if (!byId.has(id)) byId.set(id, mk('div', id)); return byId.get(id); },
        createElement: tag => mk(tag), createDocumentFragment: () => mk('fragment'), createTextNode: text => ({ textContent: String(text), nodeType: 3 }),
        querySelector: () => mk('div'), querySelectorAll: () => [], addEventListener() { }, body: null, documentElement: null,
    };
    document.body = mk('body'); document.documentElement = mk('html');
    return { document, byId, created, consoleErrors, clipboard };
}

// ---- load exactly the script list of gallery.html ----------------------------------------------------------------------------------------------------
const html = fs.readFileSync(htmlPath, 'utf8');
const scripts = [...html.matchAll(/<script\s+src="([^"]+)"[^>]*><\/script>/g)].map(m => m[1].replace(/\?.*$/, '')).filter(s => !/^(https?:)?\/\//.test(s));
console.log('gallery.html loads, in order: ' + scripts.join(', '));

// One fresh page = one vm context with exactly gallery.html's scripts. Two of them: the render paths create implicit globals as they run (drawTessellation()
// assigns activeNetWarp, gallery-render.js assigns nodes, ...), so a path that runs after another can hide a global the shim lacks. The custom-combinations
// path gets its own page and runs first there; so does the detail view.
function bootPage() {
    const dom = makeDom();
    const sandbox = {
        console: { log() { }, warn() { }, info() { }, error: (...a) => { dom.consoleErrors.push(a.map(String).join(' ')); } },
        document: dom.document, MutationObserver: class { observe() { } disconnect() { } }, setTimeout, clearTimeout, URLSearchParams, Promise,
        navigator: { clipboard: { writeText: async t => { dom.clipboard.push(t); } } },
        location: { href: 'http://localhost/gallery.html', search: '', pathname: '/gallery.html' },
        performance: { now: () => Date.now() },
        fetch: async url => {
            const file = fileOf(String(url));
            if (!fs.existsSync(file)) return { ok: false, status: 404, statusText: 'Not Found', text: async () => '' };
            return { ok: true, status: 200, statusText: 'OK', text: async () => fs.readFileSync(file, 'utf8') };
        },
    };
    const ctx = vm.createContext(sandbox);
    ctx.window = ctx;
    const loadErrors = [];
    for (const rel of scripts) {
        try { vm.runInContext(fs.readFileSync(fileOf(rel), 'utf8'), ctx, { filename: rel }); } catch (e) { loadErrors.push({ rel, message: String(e.message).slice(0, 140) }); }
    }
    return { dom, ctx, run: code => vm.runInContext(code, ctx), loadErrors };
}
const pageC = bootPage();   // custom combinations first
const pageD = bootPage();   // detail view first
const { dom, ctx, run } = pageD;

console.log('\n== the page loads ==');
for (const rel of scripts) check('script loads: ' + rel, !pageC.loadErrors.some(e => e.rel === rel), (pageC.loadErrors.find(e => e.rel === rel) || {}).message);
check('a second fresh page loads the same scripts the same way', JSON.stringify(pageD.loadErrors) === JSON.stringify(pageC.loadErrors), pageD.loadErrors.length + ' errors');
check('the list contains the render shim and the page script (a test of nothing otherwise)', scripts.includes('gallery-render.js') && scripts.includes('gallery.js') && scripts.some(s => /^core\/tiling\.js$/.test(s)), scripts.length + ' scripts');

(async () => {
    // ---- four patterns from the codec -------------------------------------------------------------------------------------------------------------------
    console.log('\n== patterns built from core/catalog.js ==');
    const J = JSON.stringify;
    const picks = [];
    for (const [shape, ordnung] of [['triangle', 2], ['square', 3], ['hex', 2], ['hex', 3]]) {
        const grid = { shape, ordnung, lage: 1 };
        const tokens = run(`getLineKeyTable(${J(grid)})`).entries.map(x => x.token).slice(0, 2);
        picks.push(Object.assign(JSON.parse(J(run(`catalogEntryV2(${J(grid)}, ${J(tokens)}, '2-catalog-v2')`))), { shape, order: ordnung }));
    }
    check('four distinct patterns built', picks.length === 4 && new Set(picks.map(p => p.path)).size === 4 && picks.every(p => p.lines.length === 2), picks.map(p => p.shape + p.order + ' ' + p.lines.join('+')).join(' | '));

    // the generator's own parsers, extracted from sketch.js (the same text the page runs)
    const sketch = fs.readFileSync(path.join(ROOT, 'sketch.js'), 'utf8');
    const fnSrc = name => { const m = sketch.match(new RegExp('\\nfunction ' + name + '\\([^)]*\\) \\{[\\s\\S]*?\\n\\}\\n')); return m ? m[0] : ''; };
    const parseCtx = vm.createContext({ URLSearchParams, console: { warn() { } } });
    for (const f of ['core/forms.js', 'core/symmetry.js', 'core/orbits.js', 'core/catalog.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), parseCtx);   // the v2 parsers use the line-key tables
    const parserSrc = fnSrc('parseCatalogUrlV2') + fnSrc('parseCatalogUrlParams') + fnSrc('parseClipboardCatalogPattern') + '\nlet catalogTransportRejection = null;\n';   // task 066: v2 only, the old-format reader is gone
    check('the generator\'s catalog parsers were found in sketch.js', ['function parseCatalogUrlV2', 'function parseCatalogUrlParams', 'function parseClipboardCatalogPattern'].every(s => parserSrc.includes(s)) && !/legacyCatalogReader|isWellFormedCatalogPattern/.test(parserSrc));
    vm.runInContext(parserSrc, parseCtx);

    // ---- the full tessellation of the shim (what the old detail view drew) and the Studio links of the same patterns ------------------------------------
    console.log('\n== the shim: renderFullTessellationSVG, and the Studio links ==');
    for (const e of picks) {
        const label = `${e.shape} ordnung ${e.order} lines ${e.lines.join('+')}`;
        T('full tessellation ' + label, () => {
            ctx.__entry = e;
            const svg = run('renderFullTessellationSVG(__entry)');
            check('full tessellation renders ' + label + ': an <svg> with paths, no error text', /<svg/.test(svg) && /<path /.test(svg) && !/Failed/.test(svg), (svg.match(/<path /g) || []).length + ' paths');
            const openUrl = run('catalogLinkV2(__entry, {})'), layerUrl = run("catalogLinkV2(__entry, { layer: 'new' })");
            const parsed = parseCtx.parseCatalogUrlParams(openUrl.slice(openUrl.indexOf('?')));
            check('Studio link: ' + openUrl.slice(0, 70) + '... parses back (v2) to the same pattern', parsed && parsed.v2 === true && parsed.shape === e.shape && parsed.spec.ordnung === e.order && J(parsed.tokens) === J(e.lines), openUrl.slice(0, 120));
            const parsedLayer = parseCtx.parseCatalogUrlParams(layerUrl.slice(layerUrl.indexOf('?')));
            check('layer=new link parses with layer=new', parsedLayer && parsedLayer.layer === 'new' && parsedLayer.shape === e.shape, layerUrl.slice(-30));
            const back = parseCtx.parseClipboardCatalogPattern(run('catalogPasteV2(__entry)'));
            check('paste payload is a v2 payload the generator\'s Paste Pattern parser accepts, equal to the pattern', !!back && back.v2 === true && back.shape === e.shape && back.spec.ordnung === e.order && J(back.tokens) === J(e.lines) && !/orbitIds/.test(run('catalogPasteV2(__entry)')));
        });
    }

    // ---- the orbit table tiles of the shim, on a fresh page (buildOrbitTable -> renderSingleCellSVG) ---------------------------------------------------
    console.log('\n== the shim on a fresh page (buildOrbitTable -> renderSingleCellSVG) ==');
    for (const e of picks) {
        const label = `${e.shape} ordnung ${e.order}`;
        T('orbit tiles ' + label, () => {
            pageC.ctx.__entry = e;
            pageC.run('orbitBuilderState = buildOrbitTable(__entry.shape, __entry.order);');
            const n = Math.min(6, pageC.run('orbitBuilderState.tokens.length'));
            let good = 0, failed = 0;
            for (let i = 0; i < n; i++) { pageC.ctx.__ids = [i]; const svg = pageC.run('renderSingleCellSVG(orbitBuilderState, __ids)'); if (/<path /.test(svg)) good++; if (/render failed/.test(svg)) failed++; }
            check('orbit tile previews ' + label + ': every one has paths, none says "render failed"', n > 0 && good === n && failed === 0, `${good}/${n} drawn, ${failed} failed`);
            pageC.ctx.__ids = Array.from({ length: Math.min(3, pageC.run('orbitBuilderState.tokens.length')) }, (_, i) => i);
            const svg = pageC.run('renderSingleCellSVG(orbitBuilderState, __ids)');
            check('combination preview ' + label + ' (' + pageC.ctx.__ids.length + ' lines) draws paths', /<path /.test(svg), (svg.match(/<path /g) || []).length + ' paths');
        });
    }

    console.log('\n== no console errors during all of it ==');
    const errs = pageC.dom.consoleErrors.concat(pageD.dom.consoleErrors);
    check('console.error was never called', errs.length === 0, errs[0] ? errs[0].slice(0, 100) : undefined);

    console.log(`\n${checks - failures}/${checks} checks passed`);
    console.log(failures ? 'FAIL' : 'PASS');
    process.exit(failures ? 1 : 0);
})();
