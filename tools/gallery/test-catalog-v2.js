// Catalog codec and the Studio link (core/catalog.js; task 064 G7a, reduced in task 319e when the catalog view, its data and its generator were removed).
//   node tools/gallery/test-catalog-v2.js
//   The register (gallery-register.js) links every form to the Studio through catalogLinkV2 and the Studio reads it (?v=2), so this file keeps what core/catalog.js does:
//   1. links: URL (?v=2, layer=new) and paste of an entry parse back through the Studio's parsers to the entry's own lines and resolve to its pairs; no orbitIds
//   2. names: catalogNameV2 = formatGridName of the source = the export name of the live generator for the same pattern
//   3. the codec: one source (core/catalog.js), reversible paths, numeric token order, lage in the path; the page scripts carry no codec of their own; gallery/ is gone (task 319e)
//   4. sabotage: core/catalog.js is mutated (a COPY of the source text, in memory) and the group of checks that guards that function must turn red
// The entries are built here from the line-key tables (every shape x ordnung 1..3, lage 1: k = 1 for every line key, k = 2 for the neighbour pairs and first + last), not read from files.
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..', '..');
let pass = 0, fail = 0;
const check = (n, ok, d) => { if (ok) pass++; else { fail++; console.log('FAIL', n, d === undefined ? '' : d); } };
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const J = JSON.stringify;
process.on('uncaughtException', e => { console.log('FAIL  the test run itself crashed: ' + (e && e.stack)); process.exit(1); });
const H = require('../morph/render-harness.js');
const SHAPES = ['triangle', 'square', 'hex'], ORDNUNGEN = [1, 2, 3];

// the page's core: the scripts of gallery.html that matter for rendering, in its order (core/catalog.js replaceable for the sabotage)
const html = read('gallery.html');
const scripts = [...html.matchAll(/<script\s+src="([^"]+)"[^>]*><\/script>/g)].map(m => m[1].replace(/\?.*$/, '')).filter(s => !/^(https?:)?\/\//.test(s) && !/combinations|gallery\.js$/.test(s));
const sketch = read('sketch.js');
const fnSrc = name => { const m = sketch.match(new RegExp('\\nfunction ' + name + '\\([^)]*\\) \\{[\\s\\S]*?\\n\\}\\n')); return m ? m[0] : ''; };
const constSrc = name => { const m = sketch.match(new RegExp('\\nconst ' + name + ' = [^\\n]*\\n')); return m ? m[0] : ''; };
const PARSER_SRC = constSrc('CATALOG_URL_SHAPES') + constSrc('CATALOG_URL_MODES') + ['isWellFormedCatalogPattern', 'legacyCatalogReader', 'parseCatalogUrlV2', 'parseCatalogUrlParams', 'parseClipboardCatalogPattern', 'resolveCatalogPatternConnections'].map(fnSrc).join('') + '\nlet catalogTransportRejection = null;\n';
function contexts(catSrc) {
    const page = vm.createContext({ console, Math, JSON, URLSearchParams });
    scripts.forEach(f => vm.runInContext(f === 'core/catalog.js' && catSrc !== null ? catSrc : read(f), page, { filename: f }));
    const parseCtx = vm.createContext({ URLSearchParams, console: { warn() { } } });
    ['core/forms.js', 'core/symmetry.js', 'core/orbits.js'].forEach(f => vm.runInContext(read(f), parseCtx));
    vm.runInContext(catSrc !== null ? catSrc : read('core/catalog.js'), parseCtx);
    vm.runInContext(PARSER_SRC, parseCtx);
    return { page, P: code => vm.runInContext(code, page), PC: code => vm.runInContext(code, parseCtx) };
}
function entriesOf(P) {
    const out = [];
    for (const shape of SHAPES) for (const ordnung of ORDNUNGEN) {
        const grid = { shape, ordnung, lage: 1 }, tokens = P(`getLineKeyTable(${J(grid)})`).entries.map(e => e.token);
        const sets = tokens.map(t => [t]);
        for (let i = 0; i + 1 < tokens.length; i++) sets.push([tokens[i], tokens[i + 1]]);
        if (tokens.length > 2) sets.push([tokens[0], tokens[tokens.length - 1]]);
        for (const s of sets) out.push(JSON.parse(J(P(`catalogEntryV2(${J(grid)}, ${J(s)}, '2-catalog-v2')`))));
    }
    return out;
}

// ---- the three groups, as functions of the catalog source and a set of entries: each returns the names of the failed checks (the real run reports each as one check) ----------
function linkGroup(c, entries) {
    const bad = [];
    for (const e of entries) {
        const { P, PC } = c;
        const url = PC(`catalogLinkV2(${J(e)}, {})`), urlNew = PC(`catalogLinkV2(${J(e)}, { layer: 'new' })`), paste = PC(`catalogPasteV2(${J(e)})`);
        if (!/^index\.html\?v=2&/.test(url) || !/[?&]layer=new(&|$)/.test(urlNew) || /layer=/.test(url)) { bad.push(e.path + ':form'); continue; }
        const pu = JSON.parse(J(PC(`parseCatalogUrlParams(${J(url.slice(url.indexOf('?')))})`))), pn = JSON.parse(J(PC(`parseCatalogUrlParams(${J(urlNew.slice(urlNew.indexOf('?')))})`))), pp = JSON.parse(J(PC(`parseClipboardCatalogPattern(${J(paste)})`)));
        if (!pu || !pn || !pp || J(pu.tokens) !== J(e.lines) || J(pp.tokens) !== J(e.lines) || pn.layer !== 'new' || pu.layer !== null || pu.shape !== e.grid.shape || pu.spec.ordnung !== e.grid.ordnung || /orbitIds/.test(url + paste)) { bad.push(e.path + ':link'); continue; }
        const st = P(`buildOrbitTable(${J(e.grid.shape)}, ${e.grid.ordnung})`);
        const idx = e.lines.map(t => st.tokens.indexOf(t));
        c.page.__st = st;
        const conns = JSON.parse(J(PC(`resolveCatalogPatternConnections(parseCatalogUrlParams(${J(url.slice(url.indexOf('?')))}))`)));
        const want = idx.map(i => JSON.parse(J(P(`pairForLineKey(__st.table, __st.table.entries[${i}].key)`))));
        if (idx.some(i => i < 0) || J(conns) !== J(want)) bad.push(e.path + ':pairs');
    }
    return bad;
}
function nameGroup(c, entries) {
    const bad = [];
    for (const e of entries) {
        const keys = e.lines.map(t => c.P(`parseLineKey(${J(t)})`));
        const want = c.P(`formatGridName(${J(e.grid)}, ${J(keys)}, { symmetryMode: 'rotation_reflection6' })`), got = c.P(`catalogNameV2(${J(e.grid)}, ${J(e.lines)})`);
        if (!want || want !== got) bad.push(e.path + ' ' + got + ' vs ' + want);
    }
    return bad;
}
function codecGroup(c, entries) {
    const { P } = c, bad = [];
    if (!entries.every(e => { const b = P(`parseCatalogPathV2(${J(e.path)})`); return b && J(JSON.parse(J(b.grid))) === J(e.grid) && J(JSON.parse(J(b.tokens))) === J(e.lines); })) bad.push('reversible');
    if (!entries.every(e => e.path.startsWith(`gallery/v2/${e.grid.shape}/${e.grid.ordnung}/lage${e.grid.lage}/k${e.count}/${{ triangle: 3, square: 4, hex: 6 }[e.grid.shape]}star/`) && e.path.endsWith('.svg'))) bad.push('layout');
    const sorted = P("catalogSortedTokensV2(['65a', '12.11a', '21a', '21a'])");
    if (J(sorted) !== J(['21a', '21a', '65a', '12.11a']) || P("catalogPathV2({ shape: 'hex', ordnung: 3, lage: 1 }, catalogSortedTokensV2(['65a', '12.11a']))") !== 'gallery/v2/hex/3/lage1/k2/6star/65a_12.11a.svg') bad.push('order');
    const l2 = P("catalogPathV2({ shape: 'square', ordnung: 2, lage: 2 }, ['11e'])");
    if (l2 === P("catalogPathV2({ shape: 'square', ordnung: 2, lage: 1 }, ['11e'])") || !/\/lage2\//.test(l2)) bad.push('lage');
    return bad;
}

const real = contexts(null);
const entries = entriesOf(real.P);

// ---- 1. links -----------------------------------------------------------------------------------------------------------------------------------------
check('scope: ' + entries.length + ' entries built from the line-key tables (3 shapes x ordnung 1..3, k = 1 and k = 2)', entries.length > 200 && new Set(entries.map(e => e.path)).size === entries.length, entries.length);
{
    const bad = linkGroup(real, entries);
    check('(1) for all ' + entries.length + ' entries: the Studio link (index.html?v=2&..., layer=new on request) and the paste parse back through the Studio\'s parsers to the entry\'s lines (no orbitIds) and resolve to the entry\'s own pairs', bad.length === 0, bad.slice(0, 3).join(' | '));
}

// ---- 2. names -----------------------------------------------------------------------------------------------------------------------------------------
{
    const bad = nameGroup(real, entries);
    check('(2) the catalog name of every entry (' + entries.length + ') is formatGridName of its source: "{ordnung}{d|q|*}1/{group} {tokens}"', bad.length === 0, bad.slice(0, 2).join(' | '));
    let nb = [], nc = 0;
    for (const shape of SHAPES) for (const ordnung of ORDNUNGEN) {
        const e = entries.find(x => x.grid.shape === shape && x.grid.ordnung === ordnung && x.count === 2) || entries.find(x => x.grid.shape === shape && x.grid.ordnung === ordnung && x.count === 1);   // triangle / square ordnung 1 has a single line
        if (!e) continue;
        const c = shape === 'hex' ? ordnung : ordnung + 1;
        const w = H.makeRenderWorld(shape, c, 3, 'rotation_reflection6');
        const conns = e.lines.map(t => real.P(`pairForLineKey(getLineKeyTable(${J(e.grid)}), parseLineKey(${J(t)}))`));
        w.baseConnections(JSON.parse(J(conns)));
        const live = w.get('buildExportData().name');
        nc++; if (live !== real.P(`catalogNameV2(${J(e.grid)}, ${J(e.lines)})`)) nb.push(shape + ordnung + ': ' + live);
    }
    check('(2) the live generator\'s export name for the same pattern equals the catalog name (' + nc + ' patterns: every shape x ordnung)', nb.length === 0 && nc === 9, nb.join(' | '));
}

// ---- 3. the codec ---------------------------------------------------------------------------------------------------------------------------------------
{
    const bad = codecGroup(real, entries);
    check('(3) the codec is reversible for every path: parseCatalogPathV2(path) = the entry\'s grid and lines', !bad.includes('reversible'));
    check('(3) the path has the layout gallery/v2/{shape}/{ordnung}/lage{lage}/k{count}/{3|4|6}star/{segment}.svg (lage in the path)', !bad.includes('layout') && entries.some(e => e.lines.some(t => t.endsWith('~'))) === entries.some(e => e.path.includes('-')));
    check('(3) tokens are sorted NUMERICALLY (compareLineKeys), duplicates kept: 21a 21a 65a 12.11a, not the string order 12.11a 21a 21a 65a', !bad.includes('order'));
    check('(3) a lage-2 grid has its own path (lage in the path: two grids never share a file)', !bad.includes('lage'));
    // one source: the page scripts carry no path template or name builder of their own
    const own = ['gallery.js', 'gallery-register.js'].map(read).join('\n');
    check('(3) gallery.js and gallery-register.js have no codec of their own (no gallery/v2 path template, no k${count} segment, no name builder): they call core/catalog.js', !/gallery\/v2\/\$\{|`gallery\/|k\$\{|star['`]/.test(own) && !/function (catalogPathV2|catalogNameV2|catalogLinkV2|catalogPasteV2|catalogSortedTokensV2|catalogEntryV2)\b/.test(own) && /catalogLinkV2\(/.test(read('gallery-register.js')));
    check('(3) the catalog is gone (task 319e): no gallery/ folder, no catalog generator or old catalog tools, no catalog view in gallery.html', !fs.existsSync(path.join(ROOT, 'gallery')) && ['generate-v2.js', 'generate.js', 'catalogPath.js', 'convert-backfill.js'].every(f => !fs.existsSync(path.join(ROOT, 'tools/gallery', f))) && !/catalog-view|tab-catalog|detail-overlay/.test(html));
}

// ---- 4. sabotage: a mutated COPY of core/catalog.js must turn the guarding group red; the unmutated copy stays green --------------------------------------------------
{
    const src = read('core/catalog.js');
    const sample = entries.filter((e, i) => i % 11 === 0 || e.grid.ordnung === 1);
    const mutate = (from, to) => { if (src.split(from).length !== 2) throw new Error('sabotage anchor not unique: ' + from); return src.replace(from, () => to); };
    const run = (name, catSrc, groupFn, expectRed) => {
        const c = contexts(catSrc), bad = groupFn(c, sample);
        check('sabotage: ' + name + (expectRed ? ' -> the group turns red' : ' -> the group stays green'), expectRed ? bad.length > 0 : bad.length === 0, bad.slice(0, 2).join(' | '));
    };
    run('unmutated copy of core/catalog.js (control)', src, linkGroup, false);
    run('catalogLinkV2 drops the opts (layer=new lost)', mutate("formatTransportUrlV2(entry.grid, keys, opts)", "formatTransportUrlV2(entry.grid, keys, {})"), linkGroup, true);
    run('catalogLinkV2 writes another page ("gallery.html")', mutate("return 'index.html' + formatTransportUrlV2", "return 'gallery.html' + formatTransportUrlV2"), linkGroup, true);
    run('catalogLinkV2 leaves the second line out', mutate("const keys = entry.lines.map(t => parseLineKey(t));\n    return 'index.html'", "const keys = entry.lines.slice(0, 1).map(t => parseLineKey(t));\n    return 'index.html'"), linkGroup, true);
    run('catalogPasteV2 pastes no lines', mutate("formatTransportPasteV2(entry.grid, entry.lines.map(t => parseLineKey(t)))", "formatTransportPasteV2(entry.grid, [])"), linkGroup, true);
    run('catalogNameV2 names only the first line', mutate("return formatGridName(grid, keys);", "return formatGridName(grid, keys.slice(0, 1));"), nameGroup, true);
    run('catalogSortedTokensV2 sorts by string', mutate("keys.sort(compareLineKeys).map(k => formatLineKey(k))", "keys.map(k => formatLineKey(k)).sort()"), codecGroup, true);
    run('catalogPathV2 leaves the lage out of the path', mutate("'lage' + grid.lage, ", ""), codecGroup, true);
}

console.log(`\n${pass}/${pass + fail} checks passed`);
process.exit(fail ? 1 : 0);
