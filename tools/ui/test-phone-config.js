// Guard for the phone layout's DATA and its CSS (phone layout, commit 1a): ui-phone-config.js (pure data + validate()), the script tags in index.html and the phone block of style.css. No browser.
//   node tools/ui/test-phone-config.js
//   PHONE_CONFIG_JS=... INDEX_HTML=... STYLE_CSS=... UI_PHONE_JS=... node tools/ui/test-phone-config.js        (sabotage runs)
//
// What it pins. (1) validate() of the real config against the ids of index.html finds nothing: every control id exists in index.html (once) or is created by a named script, a control is listed at most once per tab,
// every row fits the 343px of a 375px phone (and the 288px of a 320px one with the narrow widths), a panel holds two rows, the tool row fits, the shared sub-tabs resolve in every tab that lists them, and a tab
// that is not covered has stubs only (stubs are validated as stubs). (2) validate() itself is not blind: a copy of the config with a control twice, a row of 344px, three rows, an id that is nowhere, a stub in a
// covered tab, a missing sub-tab, content in an uncovered tab ... each gives its own problem. (3) The wrapper ids that were added to index.html (#nav-shapes ...) exist once and no other listed control sits inside
// one (the engine moves a listed element with everything in it). (4) The numbers of the config are the numbers of the CSS tokens (--ph-header-h ... --panel-h, --chrome-h) and the canvas formula is the one the
// plan fixed. (5) The two scripts are loaded in index.html after ui-layers.js, ui-timeline.js and ui-rail.js, config before engine, with the page's ?v=. (6) The phone CSS: from the marker comment to the end
// of style.css every rule is inside @media (max-width: 767px) and every selector starts with `html.ph`; nothing above the marker mentions `html.ph` or a `.ph-` class.
// (7) Since patterns commit C0a the phone block is ORDERED by what its rules serve (a reordering only): ONE media query holding seven banner-delimited blocks, PAGE LAYOUT, SHARED, OTHER SURFACES, TRAILS,
// NETZ, LAYER SHEET, TIMELINE; no rule appears twice; a surface's class names only occur in its own block; a `[hidden]` rule or a narrower-width variant comes after the rule it modifies.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const read = (env, rel) => fs.readFileSync(process.env[env] || path.join(ROOT, rel), 'utf8');
const CFG_PATH = process.env.PHONE_CONFIG_JS || path.join(ROOT, 'ui-phone-config.js');
const HTML = read('INDEX_HTML', 'index.html'), CSS = read('STYLE_CSS', 'style.css'), ENGINE = read('UI_PHONE_JS', 'ui-phone.js');
// Since patterns commit C0b-1 style.css ends with TWO regions: the phone block (the comment "=== Phone layout (" up to the closing brace of its media query) and, after it, the surfaces region (the comment "=== Surfaces (":
// the twins of the phone block's surface rules under the gates html.sr*). PHONE_END is where the phone block ends; every check of the phone block slices there, the twins have their own section ('twins').
const SURF_MARK = CSS.indexOf('=== Surfaces ('), PHONE_END = SURF_MARK < 0 ? CSS.length : CSS.lastIndexOf('/*', SURF_MARK);
const API = require(CFG_PATH);
const { config, validate, chromeH } = API;

let failures = 0, checks = 0;
const check = (name, ok, detail) => { checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); };
const T = (name, fn) => { try { fn(); } catch (e) { check(name, false, 'threw: ' + String(e && e.stack).slice(0, 300)); } };
const clone = o => JSON.parse(JSON.stringify(o));

const htmlNoComments = HTML.replace(/<!--[\s\S]*?-->/g, '');
const ids = []; htmlNoComments.replace(/\bid="([^"]+)"/g, (m, id) => { ids.push(id); return m; });
const idSet = new Set(ids);
const controlsOf = (cfg, tab) => {
    const t = cfg.tabs[tab], out = [];
    const tr = cfg.toolRows[t.toolRow]; if (tr) { tr.groups.forEach(g => g.forEach(id => out.push(id))); tr.end.forEach(id => out.push(id)); if (tr.sheet) tr.sheet.items.forEach(id => out.push(id)); }
    t.subtabs.forEach(s => { const st = cfg.subtabs[s]; if (st && st.rows) st.rows.forEach(r => r.items.forEach(it => { if (it.id) out.push(it.id); (it.also || []).forEach(x => out.push(x)); })); });
    return out;
};

console.log('== the real config ==');
T('real', () => {
    const problems = validate(config, { ids: idSet });
    check('validate(config, the ids of index.html) finds nothing', problems.length === 0, problems.join(' ; ') || 'no problems');
    check('the query is the phone query (max-width: 767px) - the one ui.js calls SHEET_QUERY', config.query === '(max-width: 767px)' && /SHEET_QUERY = '\(max-width: 767px\)'/.test(read('UI_JS', 'ui.js')));
    check('three tabs: form, farbe, netz, ALL covered (Form 1a / 1b, Farbe commit 2, Netz commit 3)', Object.keys(config.tabs).join() === 'form,farbe,netz' && Object.keys(config.tabs).every(t => config.tabs[t].covered === true));
    const labels = tab => config.tabs[tab].subtabs.map(s => config.subtabs[s].label).join(' | ');
    check('the sub-tabs of each tab (the targets): Form: Raster | Ebenen | Zeit; Farbe: Harmonie | Spuren | Ebenen | Zeit; Netz: Art | Achsen | Ebenen | Zeit', labels('form') === 'Raster | Ebenen | Zeit' && labels('farbe') === 'Harmonie | Spuren | Ebenen | Zeit' && labels('netz') === 'Art | Achsen | Ebenen | Zeit', labels('form') + ' / ' + labels('farbe') + ' / ' + labels('netz'));
    check('"ebenen" and "zeit" are defined ONCE (one entry each) and listed by every tab', ['ebenen', 'zeit'].every(s => Object.keys(config.subtabs).filter(k => k === s).length === 1 && Object.keys(config.tabs).every(t => config.tabs[t].subtabs.includes(s))));
    check('every sub-tab has rows now (no stub is left: all tabs are covered)', Object.keys(config.subtabs).every(s => !config.subtabs[s].stub && config.subtabs[s].rows.length >= 1) && Object.keys(config.subtabs).join() === 'raster,ebenen,zeit,harmonie,spuren,art,achsen');
    check('the panel is 104px: two rows of 48 and an 8px gap; the stack chrome is 40 + 8 + 64 + 44 + 8 + 104 = 268', config.tabs.form.panelH === 104 && chromeH(config, 'form') === 268, String(chromeH(config, 'form')));
    const f = controlsOf(config, 'form');
    check('Form: the tool row is Undo, Redo, Random | Nodes, Fill | More; the sheet gets Lines (task 024: a 7th 48px key does not fit the 358px row; it moves to Mehr), the Formorgel link, Paste Pattern, Info, Download, Clear', JSON.stringify(config.toolRows.form.groups) === '[["btn-undo","btn-redo","btn-random"],["btn-toggle-nodes","btn-toggle-faces"]]' && config.toolRows.form.end.join() === 'btn-more-rail' && config.toolRows.form.sheet.items.join() === 'btn-toggle-lines,btn-gallery,btn-paste-pattern,btn-info,btn-save,btn-clear' && config.toolRows.form.sheet.id === 'more-rail');
    check('Raster: row 1 = the shapes and the symmetry radios, row 2 = the node stepper, the size stepper and the form "Mehr" button (its own #more-form sheet, NOT merged with the rail\'s)', JSON.stringify(config.subtabs.raster.rows.map(r => r.items.map(i => i.id))) === '[["nav-shapes","nav-symmetry"],["nav-node-stepper","nav-size-stepper","btn-more-form"]]');
    check('Ebenen is the layer strip as it is (a 104px block), Zeit the timeline strip as it is (one row)', JSON.stringify(config.subtabs.ebenen.rows.map(r => r.items.map(i => i.id + ':' + (i.h || 48)))) === '[["layer-strip:104"]]' && JSON.stringify(config.subtabs.zeit.rows.map(r => r.items.map(i => i.id + ':' + (i.h || 48)))) === '[["timeline-strip:48"]]');
    const widths = config.subtabs.raster.rows.map(r => r.items.reduce((a, i) => a + i.w, 0) + 8 * (r.items.length - 1));
    check('the Raster rows are 272 and 298px at the design widths (fit 343), 272 and 282px with the narrow widths (fit 288)', widths.join() === '272,298' && config.subtabs.raster.rows.map(r => r.items.reduce((a, i) => a + (i.wMin || i.w), 0) + 8 * (r.items.length - 1)).join() === '272,282');
    check('every control of Form is listed exactly once (' + f.length + ' ids)', new Set(f).size === f.length);
    check('every control id of the config is in index.html exactly once', f.every(id => ids.filter(x => x === id).length === 1), f.filter(id => ids.filter(x => x === id).length !== 1).join(','));
});

console.log('\n== validate() is not blind (copies of the config) ==');
T('mutants', () => {
    const env = { ids: idSet };
    const mut = (name, fn, re) => {
        const c = clone(config); fn(c);
        const p = validate(c, env);
        check(`validate rejects: ${name}`, p.some(m => re.test(m)), p.join(' ; ') || 'no problem found');
    };
    mut('a control listed twice in one tab (the size stepper again in Zeit)', c => { c.subtabs.zeit.rows[0].items.push({ id: 'nav-size-stepper', w: 117 }); }, /listed twice/);
    mut('a control in the tool row AND in a row (Undo in Raster)', c => { c.subtabs.raster.rows[0].items.push({ id: 'btn-undo', w: 48 }); }, /btn-undo is listed twice/);
    mut('a control of the sheet also in the tool row', c => { c.toolRows.form.groups[0].push('btn-save'); }, /btn-save is listed twice/);
    mut('a row 344px wide (the shapes widened by 16)', c => { c.subtabs.raster.rows[0].items[0].w = 160 + 72; }, /row 1 is 344px wide|more than the 343px/);
    mut('a row that fits 375 but not 320 even with its narrow widths (no wMin on the steppers)', c => { c.subtabs.raster.rows[1].items.forEach(i => { delete i.wMin; }); }, /even with its narrow widths/);
    mut('three rows in a sub-tab', c => { c.subtabs.raster.rows.push({ items: [{ id: 'btn-sym-none', w: 48 }] }); }, /3 rows, the panel holds two|rows are .*high/);
    mut('a block 160px high', c => { c.subtabs.ebenen.rows[0].items[0].h = 160; }, /rows are 160px high|rows, the panel holds two/);
    mut('an id that is nowhere (neither in index.html nor created by a named script)', c => { c.subtabs.raster.rows[0].items.push({ id: 'btn-does-not-exist', w: 10 }); }, /neither in index\.html nor created/);
    mut('a covered tab with a stub sub-tab', c => { c.subtabs.stubby = { label: 'S', stub: true }; c.tabs.form.subtabs.push('stubby'); }, /covered, but sub-tab stubby is a stub/);
    mut('a sub-tab that is not defined', c => { c.tabs.form.subtabs.push('nirgends'); }, /nirgends is not defined/);
    mut('a sub-tab listed twice in a tab', c => { c.tabs.form.subtabs.push('zeit'); }, /zeit is listed twice/);
    mut('an uncovered tab with content in a sub-tab of its own', c => { c.subtabs.other = { label: 'O', rows: [{ items: [{ id: 'btn-undo', w: 48 }] }] }; c.tabs.netz = { covered: false, subtabs: ['other'] }; }, /not covered, but sub-tab other has content/);
    mut('an uncovered tab with a tool row', c => { c.tabs.netz.covered = false; }, /not covered, but has a tool row/);
    mut('a stub with rows', c => { c.subtabs.stubby = { label: 'S', stub: true, rows: [{ items: [{ id: 'btn-undo', w: 48 }] }] }; }, /a stub has no rows/);
    mut('a default sub-tab that the tab does not list', c => { c.tabs.form.defaultSubtab = 'art'; }, /defaultSubtab/);
    mut('a panel height that is not two rows', c => { c.tabs.form.panelH = 120; }, /panelH 120/);
    mut('a tool row too wide (a seventh icon: 6 x 48 + ... + 48 > 343)', c => { c.toolRows.form.end.push('btn-sym-none'); c.toolRows.form.groups[1].push('btn-help'); }, /the tool row is \d+px wide/);
    mut('a tool row that is not defined', c => { c.tabs.form.toolRow = 'nope'; }, /tool row nope is not defined/);
    mut('an afterShow hook for an unknown id', c => { c.afterShow['nobody'] = ['x', 'y']; }, /afterShow: id nobody is unknown/);
    mut('a fluid strip that shares its row with a button', c => { c.subtabs.zeit.rows[0].items.push({ id: 'btn-sym-none', w: 48 }); }, /timeline-strip is fluid but has a width or shares its row/);
    mut('a fluid strip given a width', c => { c.subtabs.zeit.rows[0].items[0].w = 200; }, /is fluid but has a width/);
    mut('a shared sub-tab defined a second time (the timeline strip in "zeit" and in "zeit2")', c => { c.subtabs.zeit2 = clone(c.subtabs.zeit); }, /timeline-strip is defined by two sub-tabs/);
    mut('a wrong query', c => { c.query = '(max-width: 800px)'; }, /query must be/);
    // the accepted created-by-script id produces NO problem about that id
    const ok = clone(config); ok.createdByScript['btn-made'] = 'ui-x.js'; ok.subtabs.raster.rows[0].items.push({ id: 'btn-made', w: 8 }); ok.subtabs.raster.rows[0].items[0].w = 100;
    check('an id created by a named script is accepted (no "neither in index.html" problem)', !validate(ok, env).some(m => /btn-made/.test(m)), validate(ok, env).join(' ; '));
});

console.log('\n== the wrapper ids in index.html ==');
T('wrappers', () => {
    // the element span of an id: from its opening tag to the matching close of the same tag name (div), comments already stripped
    const span = id => {
        const m = new RegExp('<([a-z0-9]+)\\b[^>]*\\bid="' + id + '"[^>]*>').exec(htmlNoComments); if (!m) return null;
        const tag = m[1], re = new RegExp('<(/?)' + tag + '\\b[^>]*>', 'g'); re.lastIndex = m.index + m[0].length;
        let depth = 1, r; while ((r = re.exec(htmlNoComments))) { depth += r[1] ? -1 : (/\/>$/.test(r[0]) ? 0 : 1); if (!depth) return htmlNoComments.slice(m.index, re.lastIndex); }
        return null;
    };
    const wrappers = ['nav-shapes', 'nav-symmetry', 'nav-node-stepper', 'nav-size-stepper'];
    check('the four wrapper ids exist once each in index.html (added in 1a: markup, no handler or class changed)', wrappers.every(id => ids.filter(x => x === id).length === 1));
    const all = new Set(Object.keys(config.tabs).flatMap(t => controlsOf(config, t)));
    const nested = [];
    all.forEach(id => { const s = span(id); if (!s) return; all.forEach(o => { if (o !== id && new RegExp('\\bid="' + o + '"').test(s)) nested.push(o + ' in ' + id); }); });
    check('no listed control sits INSIDE another listed one (the engine moves an element with everything in it)', nested.length === 0, nested.join(', ') || 'none');
    const sh = span('nav-shapes') || '';
    check('#nav-shapes holds the three shape buttons; #nav-symmetry the two symmetry toggles (Drehung, Spiegelung: a group of aria-pressed buttons; the wrappers are the elements the Form row had)', (sh.match(/data-shape=/g) || []).length === 3 && /btn-sym-rotation"/.test(span('nav-symmetry') || '') && /btn-sym-mirror"/.test(span('nav-symmetry') || ''));
    check('#nav-node-stepper holds #node-count-input, #nav-size-stepper #shape-size-input', /id="node-count-input"/.test(span('nav-node-stepper') || '') && /id="shape-size-input"/.test(span('nav-size-stepper') || ''));
});

console.log('\n== config and CSS agree ==');
T('css', () => {
    const tok = n => { const m = new RegExp('--' + n + ':\\s*([^;]+);').exec(CSS.slice(CSS.indexOf('=== Phone layout ('), PHONE_END)); return m ? m[1].trim() : null; };
    const S = config.sizes;
    check('--ph-header-h, --ph-toolrow-h, --ph-subtabs-h, --panel-h in the CSS are the sizes of the config (40, 64, 44, 104)', tok('ph-header-h') === S.header + 'px' && tok('ph-toolrow-h') === S.toolRow + 'px' && tok('ph-subtabs-h') === S.subtabs + 'px' && tok('panel-h') === config.tabs.form.panelH + 'px', [tok('ph-header-h'), tok('ph-toolrow-h'), tok('ph-subtabs-h'), tok('panel-h')].join(' '));
    check('--chrome-h is the sum of the six zones (header + 8 above the canvas + tool row + sub-tab row + 8 above the panel + panel) = the config\'s chromeH', tok('chrome-h') === 'calc(var(--ph-header-h) + var(--sp-2) + var(--ph-toolrow-h) + var(--ph-subtabs-h) + var(--sp-2) + var(--panel-h))' && S.gap === config.scale[1] && chromeH(config, 'form') === S.header + S.gap + S.toolRow + S.subtabs + S.gap + config.tabs.form.panelH, tok('chrome-h'));
    check('the coarse target is forced to 48px while the phone layout is on (a mouse at a narrow width gets the same boxes)', tok('target') === '48px' && S.target === 48);
    check('the canvas: --canvas-ratio 1; --canvas-h = min((100vw - 2 x --sp-3) / ratio, the viewport height - --chrome-h); --canvas-w = --canvas-h x ratio', tok('canvas-ratio') === '1' && tok('canvas-h') === 'min(calc((100vw - 2 * var(--sp-3)) / var(--canvas-ratio)), calc(var(--ph-h) - var(--chrome-h)))' && tok('canvas-w') === 'calc(var(--canvas-h) * var(--canvas-ratio))', tok('canvas-h'));
    check('the viewport height is svh where it exists and the pixel fallback (--ph-inner-h, set from window.innerHeight by the script) elsewhere', tok('ph-h') === 'var(--ph-inner-h, 100vh)' && /@supports \(height: 100svh\)\s*\{\s*html\.ph\s*\{\s*--ph-h:\s*100svh;/.test(CSS) && /--ph-inner-h/.test(ENGINE) && /innerHeight/.test(ENGINE));
    check('the canvas box uses --canvas-w and --canvas-h and no margin (the 2px frame is drawn inside the bitmap; the bitmap, the sketch and the pointer mapping are not touched)', /html\.ph \.canvas-row #canvas-container \{[^}]*width: var\(--canvas-w\);[^}]*height: var\(--canvas-h\);[^}]*margin: 0;/.test(CSS));
});

console.log('\n== the spacing scale ==');
T('scale', () => {
    const body = CSS.slice(CSS.indexOf('=== Phone layout ('), PHONE_END);
    // the style rules of the phone block (a brace-aware parse, comments out); defined again below for the CSS section, hence a local copy
    const parse = text => { const t = text.replace(/\/\*[\s\S]*?\*\//g, ''), out = []; (function walk(s, at) { let i = 0; while (i < s.length) { const o = s.indexOf('{', i); if (o < 0) break; const prelude = s.slice(i, o).trim(); let d = 1, j = o + 1; while (j < s.length && d) { if (s[j] === '{') d++; else if (s[j] === '}') d--; j++; } const inner = s.slice(o + 1, j - 1); if (prelude.startsWith('@')) { if (/^@(media|supports)/.test(prelude)) walk(inner, at.concat(prelude)); } else out.push({ sel: prelude, at, body: inner }); i = j; } })(t, []); return out; };
    const rs = parse(body.slice(body.indexOf('*/') + 2));
    const tokenOf = n => { const m = new RegExp('--sp-' + n + ':\\s*([^;]+);').exec(body); return m ? m[1].trim() : null; };
    check('the four spacings --sp-1 .. --sp-4 are 4, 8, 16 and 32px, the config\'s scale; the config\'s gap is --sp-2 and its gutter --sp-3', [1, 2, 3, 4].every(n => tokenOf(n) === config.scale[n - 1] + 'px') && config.scale.join() === '4,8,16,32' && config.sizes.gap === 8 && config.sizes.gutter === 16 && config.sizes.rowGap === 8, [1, 2, 3, 4].map(tokenOf).join(' '));
    const decls = [];   // [selector, property, value] of every padding, margin and gap declaration of the phone rules
    rs.forEach(r => r.body.split(';').forEach(d => { const m = /^\s*([a-z-]+)\s*:\s*([\s\S]+?)\s*$/.exec(d); if (m && /^(padding|margin)(-(top|right|bottom|left|block|inline)(-(start|end))?)?$|^(row-gap|column-gap|gap)$/.test(m[1])) decls.push([r.sel, m[1], m[2]]); }));
    const words = v => { const out = []; let d = 0, cur = ''; for (const c of v) { if (c === '(') d++; if (c === ')') d--; if (/\s/.test(c) && !d) { if (cur) out.push(cur); cur = ''; } else cur += c; } if (cur) out.push(cur); return out; };
    const fromScale = w => w === '0' || /^var\(--sp-[1-4]\)$/.test(w) || (/^calc\(/.test(w) && /var\(--sp-[1-4]\)/.test(w) && !/[0-9.]+(px|em|rem|%)|var\((?!--sp-[1-4]\))/.test(w));
    const bad = []; decls.forEach(([sel, prop, val]) => words(val).forEach(w => { if (!fromScale(w)) bad.push(sel + ' { ' + prop + ': ' + val + ' } -> ' + w); }));
    check('EVERY padding, margin and gap of the html.ph rules is 0, a --sp-N token or a calc of tokens (' + decls.length + ' declarations)', bad.length === 0 && decls.length >= 15, bad.join(' ; ') || decls.length + ' declarations, all from the scale');
    // the canvas's left margin is the buttons' gutter: the same value (16px) in the canvas row, the tool row, the sub-tab row and the panel
    const inline = sel => { const r = rs.find(x => x.sel === sel && !x.at.slice(1).length); const m = r && /padding:\s*([^;]+);/.exec(r.body); const w = m ? words(m[1]) : []; return w.length === 3 ? w[1] : w.length === 2 ? w[1] : w[0]; };
    const gutters = ['html.ph .canvas-row', 'html.ph .ph-toolrow', 'html.ph .ph-subtabs', 'html.ph .ph-slot'].map(inline);
    check('the canvas\'s left margin equals the buttons\' left gutter: the canvas row, the tool row, the sub-tab row and the panel all have the inline padding var(--sp-3) = 16px', gutters.every(g => g === 'var(--sp-3)') && tokenOf(3) === '16px', gutters.join(' '));
    const row = rs.find(r => r.sel === 'html.ph .canvas-row');
    check('the canvas is LEFT aligned (justify-content: flex-start), not centred, and 8px under the header (padding-top var(--sp-2))', !!row && /justify-content:\s*flex-start/.test(row.body) && /padding:\s*var\(--sp-2\) var\(--sp-3\) 0/.test(row.body));
    check('the width limit takes both margins off: 100vw - 2 x --sp-3 (a width-limited canvas has 16px on the right as well)', /--canvas-h:\s*min\(calc\(\(100vw - 2 \* var\(--sp-3\)\)/.test(body));
    const hdr = rs.filter(r => /^html\.ph \.app-header(\s|$)/.test(r.sel));
    check('the header is --ph-header-h (40px) high and the Help icon has a 40px hit area (width, height and the coarse minimum)', hdr.some(r => /height:\s*var\(--ph-header-h\)/.test(r.body)) && hdr.some(r => /min-height:\s*var\(--ph-header-h\)/.test(r.body) && /min-width:\s*var\(--ph-header-h\)/.test(r.body)));
    const tr = rs.find(r => r.sel === 'html.ph .ph-toolrow');
    check('the tool row is 64px = padding var(--sp-2) + 48 + var(--sp-2), its hairline an inset shadow (it takes no room)', !!tr && /height:\s*var\(--ph-toolrow-h\)/.test(tr.body) && /padding:\s*var\(--sp-2\) var\(--sp-3\)/.test(tr.body) && /box-shadow:\s*inset 0 -1px 0 var\(--color-hairline\)/.test(tr.body) && !/border-bottom/.test(tr.body));
});

console.log('\n== the sheets (commit 1b) ==');
T('sheets', () => {
    const LAYERS = read('UI_LAYERS_JS', 'ui-layers.js'), TIMELINE = read('UI_TIMELINE_JS', 'ui-timeline.js');
    check('three sheets, "layer", "timeline" and (stage e2a) "morph", and every tab lists all three', Object.keys(config.sheets).join() === 'layer,timeline,morph' && ['form', 'farbe', 'netz'].every(t => config.tabs[t].sheets.join() === 'layer,timeline,morph'));
    const L = config.sheets.layer, M = config.sheets.timeline;
    check('the layer sheet hosts #layer-more-panel, opened by the .lt-more button of #layer-strip, open = the block is not hidden; the timeline sheet hosts #timeline-group, opened by .ts-more of #timeline-strip, open = class ts-open', L.content === 'layer-more-panel' && L.trigger.within === 'layer-strip' && L.trigger.selector === '.lt-more' && L.open.notHidden === true && M.content === 'timeline-group' && M.trigger.within === 'timeline-strip' && M.trigger.selector === '.ts-more' && M.open.hasClass === 'ts-open');
    check('the contents and trigger containers exist once in index.html; the host ids do not (a script makes the hosts)', [L.content, M.content, L.trigger.within, M.trigger.within].every(id => ids.filter(x => x === id).length === 1) && !idSet.has(L.host) && !idSet.has(M.host) && L.host !== M.host);
    check('the labels (the dialogs\' names) are German and not empty: "Ebenen-Einstellungen", "Zeitleiste: Mehr"', L.label === 'Ebenen-Einstellungen' && M.label === 'Zeitleiste: Mehr');
    check('the triggers exist in the scripts that make them: ui-layers.js makes the strip\'s button with the classes "lt-more lr-more" (its click runs layerApi.toggleMore, which flips #layer-more-panel\'s hidden), ui-timeline.js makes "ts-more nav-more" and toggles ts-open on #timeline-group', /cell\('lt-more lr-more'/.test(LAYERS) && /toggleMore\(\)/.test(LAYERS) && /btn\('ts-more nav-more'/.test(TIMELINE) && /group\.classList\.toggle\('ts-open'/.test(TIMELINE));
    check('#layer-more-panel starts hidden in index.html (the state the sheet follows)', /<div id="layer-more-panel" hidden>/.test(htmlNoComments));
    // a block that contains the strip or a listed control would be moved with it
    const span = id => { const m = new RegExp('<([a-z0-9]+)\\b[^>]*\\bid="' + id + '"[^>]*>').exec(htmlNoComments); if (!m) return ''; const tag = m[1], re = new RegExp('<(/?)' + tag + '\\b[^>]*>', 'g'); re.lastIndex = m.index + m[0].length; let depth = 1, r; while ((r = re.exec(htmlNoComments))) { depth += r[1] ? -1 : 1; if (!depth) return htmlNoComments.slice(m.index, re.lastIndex); } return ''; };
    const listed = new Set(controlsOf(config, 'form'));
    const inside = []; [L.content, M.content].forEach(c => listed.forEach(id => { if (new RegExp('\\bid="' + id + '"').test(span(c))) inside.push(id + ' in ' + c); }));
    check('no listed control (strip, tool row, panel) sits INSIDE a sheet\'s block: moving the block would take it along', inside.length === 0, inside.join(', ') || 'none');
    check('the four contextual groups (and the task 024 line-weight slider) the rail\'s sheet takes along are in index.html once and claimed by the tool row\'s sheet (settings)', JSON.stringify(config.toolRows.form.sheet.settings) === '["curve-fold-group","curve-strength-group","free-roughness-group","free-controls-group","line-weight-group"]' && config.toolRows.form.sheet.settings.every(id => ids.filter(x => x === id).length === 1));
});
T('keyboard', () => {
    const tag = id => { const m = new RegExp('<input\\b[^>]*\\bid="' + id + '"[^>]*>').exec(htmlNoComments); return m ? m[0] : ''; };
    check('the pairing filter (a non-negative decimal, "max Σd²") asks for the decimal pad: inputmode="decimal"', /inputmode="decimal"/.test(tag('timeline-pairing-filter')) && /min="0"/.test(tag('timeline-pairing-filter')));
    check('the layer offsets and the rotation can be NEGATIVE, and the numeric / decimal pads of iOS have no minus sign: they carry no inputmode (the full keyboard is the default of type=number); a future inputmode here would lose the function', ['layer-offset-x-input', 'layer-offset-y-input', 'layer-rotation-input'].every(id => tag(id) && !/inputmode=/.test(tag(id))));
    check('the node and size inputs keep inputmode="none" (steppers are the input; no keyboard)', /inputmode="none"/.test(tag('node-count-input')) && /inputmode="none"/.test(tag('shape-size-input')) && /inputmode="none"/.test(tag('layer-node-count-input')) && /inputmode="none"/.test(tag('layer-shape-size-input')));
});
T('sheet-mutants', () => {
    const env = { ids: idSet };
    const mut = (name, fn, re) => { const c = clone(config); fn(c); const p = validate(c, env); check(`validate rejects: ${name}`, p.some(m => re.test(m)), p.join(' ; ') || 'no problem found'); };
    mut('a tab that lists a sheet nobody defines', c => { c.tabs.form.sheets.push('nirgends'); }, /sheet nirgends is not defined/);
    mut('a sheet whose block is also a row item (the layer block in Zeit)', c => { c.subtabs.zeit.rows.push({ items: [{ id: 'layer-more-panel', w: 48 }] }); }, /layer-more-panel is listed twice/);
    mut('a sheet whose content is not in index.html', c => { c.sheets.layer.content = 'layer-gone'; }, /layer-gone is neither in index\.html/);
    mut('a host id that index.html already has (the script would make a second element with it)', c => { c.sheets.layer.host = 'canvas-container'; }, /its host id canvas-container is in index\.html/);
    mut('a sheet without a label', c => { c.sheets.timeline.label = ''; }, /sheet timeline: no label/);
    mut('a sheet without a trigger selector', c => { delete c.sheets.layer.trigger.selector; }, /sheet layer: no trigger/);
    mut('a trigger container that is nowhere', c => { c.sheets.layer.trigger.within = 'no-strip'; }, /trigger container no-strip is unknown/);
    mut('a sheet that does not say how to read its state', c => { c.sheets.timeline.open = {}; }, /open must be/);
    mut('a contextual group of the rail\'s sheet that is nowhere', c => { c.toolRows.form.sheet.settings.push('nope-group'); }, /nope-group is neither in index\.html/);
    mut('a contextual group listed twice (also in a row)', c => { c.subtabs.zeit.rows.push({ items: [{ id: 'curve-fold-group', w: 48 }] }); }, /curve-fold-group is listed twice/);
    mut('a sheet that no tab lists (never built, never checked)', c => { c.tabs.form.sheets = ['layer']; c.tabs.farbe.sheets = ['layer']; c.tabs.netz.sheets = ['layer']; }, /sheet timeline is defined but no tab lists it/);
    mut('one block claimed by two sheets (the timeline sheet hosts the layer block as well)', c => { c.sheets.timeline.content = 'layer-more-panel'; }, /layer-more-panel is listed twice/);
});

console.log('\n== the Farbe tab (commit 2) ==');
T('farbe', () => {
    const F = config.tabs.farbe, tr = config.toolRows.farbe, H = config.subtabs.harmonie, SP = config.subtabs.spuren;
    check('Farbe: covered, a 104px panel, the sub-tabs Harmonie | Spuren | Ebenen | Zeit, Harmonie first, the same two sheets as Form; the stack chrome is the same 268', F.covered === true && F.panelH === 104 && F.subtabs.join() === 'harmonie,spuren,ebenen,zeit' && F.defaultSubtab === 'harmonie' && F.toolRow === 'farbe' && chromeH(config, 'farbe') === 268);
    check('the tool row: Fill | the strategy radiogroup (ONE wrapper of four icons) | More at the end; 334px of the 343 (6 icons, 4px gaps in the group, two hairlines)', JSON.stringify(tr.groups) === '[["btn-toggle-faces"],["farbe-strategy-group"]]' && tr.icons['farbe-strategy-group'] === 4 && JSON.stringify(tr.end) === '["btn-more-rail"]' && (6 * 48 + 3 * 4 + 2 * 17) === 334);
    check('the More sheet gets Reset Color, Nodes, the Farborgel link, Info and Download (what the Farbe rail showed besides Fill and the strategies); the opener has a Farbe name with a data-i18n key', JSON.stringify(tr.sheet.items) === '["btn-face-colors-reset","btn-toggle-nodes","btn-toggle-lines","btn-farborgel","btn-info","btn-save"]' && tr.sheet.id === 'more-rail' && tr.sheet.opener === 'btn-more-rail' && /^Mehr: /.test(tr.sheet.openerLabel.text) && /^more\./.test(tr.sheet.openerLabel.i18n) && JSON.stringify(tr.sheet.settings) === '["line-weight-group"]');
    check('Undo, Redo, Random, Clear and the Formorgel link are NOT in Farbe\'s config (they are hidden in Farbe today: style.css hides their groups for html[data-tab=farbe])', ['btn-undo', 'btn-redo', 'btn-random', 'btn-clear', 'btn-gallery', 'btn-paste-pattern'].every(id => !controlsOf(config, 'farbe').includes(id)) && /html\[data-tab="farbe"\] #rail-group-a,[\s\S]*?#rail-group-e,[\s\S]*?#rail-group-more,[\s\S]*?#btn-gallery \{ display: none; \}/.test(CSS));
    const row = r => r.items.reduce((a, i) => a + (i.w || 0), 0) + 8 * (r.items.length - 1), rowMin = r => r.items.reduce((a, i) => a + (i.wMin || i.w || 0), 0) + 8 * (r.items.length - 1);
    check('Harmonie row 1 = Kreis + Dreieck (104), a hairline, ONE slot for the two harmony clusters (216, four buttons: the circle\'s three share it): 337px, scrolls from 340px down; row 2 = the two steppers and the 48px swatch: 298px, 282 with the narrow widths', H.rows.length === 2 && H.rows[0].items.map(i => i.id || 'sep').join() === 'nav-anchor-views,sep,farbe-family-triangle' && H.rows[0].items[2].also.join() === 'farbe-family-circle' && row(H.rows[0]) === 337 && H.rows[0].scroll === true && H.rows[1].items.map(i => i.id).join() === 'farbe-anchor-hue-stepper,farbe-anchor-register-stepper,farbe-anchor-preview' && row(H.rows[1]) === 298 && rowMin(H.rows[1]) === 282 && !H.rows[1].scroll);
    check('Spuren: two fluid rows, the chips and the stepper of the selected trail; both ids are made by ui-phone-chips.js (createdByScript)', SP.rows.length === 2 && SP.rows[0].items[0].id === 'ph-trail-chips' && SP.rows[0].items[0].fluid && SP.rows[1].items[0].id === 'ph-trail-stepper' && SP.rows[1].items[0].fluid && config.createdByScript['ph-trail-chips'] === 'ui-phone-chips.js' && config.createdByScript['ph-trail-stepper'] === 'ui-phone-chips.js' && config.afterShow['ph-trail-chips'].join() === 'uiPhoneChips,refresh');
    check('every control of Farbe is listed once (' + controlsOf(config, 'farbe').length + ' ids) and every one of them that index.html holds is there exactly once', (() => { const f = controlsOf(config, 'farbe'); return new Set(f).size === f.length && f.filter(id => !config.createdByScript[id]).every(id => ids.filter(x => x === id).length === 1); })());
    check('the wrapper #nav-anchor-views is in index.html once, holds the two anchor views (Kreis, Dreieck) and no other listed control', ids.filter(x => x === 'nav-anchor-views').length === 1 && /id="nav-anchor-views"[^>]*>\s*<button id="btn-open-kreis"[\s\S]*?<button id="btn-open-dreieck"/.test(htmlNoComments));
    check('the Farbe strategy radiogroup keeps its radio semantics: role radiogroup on the wrapper, four role=radio buttons (moved whole, not button by button)', /<div id="farbe-strategy-group"[^>]*role="radiogroup"/.test(htmlNoComments) && (htmlNoComments.match(/id="btn-strategy-[a-z]+"[^>]*role="radio"/g) || []).length === 4);
    check('the strategy wrapper also appears in the tool row only: no strategy button is listed on its own', !controlsOf(config, 'farbe').some(id => /^btn-strategy-/.test(id)));
});
T('farbe-mutants', () => {
    const env = { ids: idSet };
    const mut = (name, fn, re) => { const c = clone(config); fn(c); const p = validate(c, env); check(`validate rejects (Farbe): ${name}`, p.some(m => re.test(m)), p.join(' ; ') || 'no problem found'); };
    mut('a control listed twice (Info also in the harmony panel)', c => { c.subtabs.harmonie.rows[1].items.push({ id: 'btn-info', w: 48 }); }, /btn-info is listed twice/);
    mut('a control of the sheet also in the tool row (Nodes)', c => { c.toolRows.farbe.groups[0].push('btn-toggle-nodes'); }, /btn-toggle-nodes is listed twice/);
    mut('a row over 343px (the anchor views widened by 8)', c => { c.subtabs.harmonie.rows[0].items[0].w = 112; }, /row 1 is 345px wide, more than the 343px/);
    mut('a row that does not fit 288px with no scroll flag (the harmony row)', c => { delete c.subtabs.harmonie.rows[0].scroll; }, /even with its narrow widths/);
    mut('a scroll flag on a row that fits (the steppers row)', c => { c.subtabs.harmonie.rows[1].scroll = true; }, /marked scroll but fits/);
    mut('the second harmony cluster forgotten (the circle cluster not in `also`: it stays behind in the Farbe row)', c => { c.subtabs.harmonie.rows[0].items[2].also = ['farbe-family-nowhere']; }, /farbe-family-nowhere is neither in index\.html/);
    mut('a separator with an id', c => { c.subtabs.harmonie.rows[0].items[1].id = 'btn-info'; }, /a separator has a width and no id/);
    mut('a separator without a width', c => { delete c.subtabs.harmonie.rows[0].items[1].w; }, /a separator has a width and no id/);
    mut('a fluid chip container that shares its row', c => { c.subtabs.spuren.rows[0].items.push({ id: 'btn-info', w: 48 }); }, /ph-trail-chips is fluid but has a width or shares its row/);
    mut('a chip container that no script makes (createdByScript lost)', c => { delete c.createdByScript['ph-trail-chips']; }, /ph-trail-chips is neither in index\.html nor created by a named script/);
    mut('the tool row too wide: the strategy wrapper counted as 5 icons and a fourth group icon', c => { c.toolRows.farbe.icons['farbe-strategy-group'] = 5; c.toolRows.farbe.groups[0].push('btn-toggle-nodes'); c.toolRows.farbe.sheet.items = c.toolRows.farbe.sheet.items.filter(i => i !== 'btn-toggle-nodes'); }, /the tool row is \d+px wide/);
    mut('the Farbe tab with a stub sub-tab', c => { c.subtabs.harmonie = { label: 'Harmonie', stub: true }; }, /covered, but sub-tab harmonie is a stub/);
    mut('Farbe without a default sub-tab it lists', c => { c.tabs.farbe.defaultSubtab = 'art'; }, /defaultSubtab/);
});

console.log('\n== the Netz tab (commit 3) ==');
T('netz', () => {
    const N = config.tabs.netz, tr = config.toolRows.netz, A = config.subtabs.art, X = config.subtabs.achsen;
    check('Netz: covered, a 104px panel, the sub-tabs Art | Achsen | Ebenen | Zeit (no "Feld": the domain and Macro stay in #more-netz), Art first, the same two sheets; the chrome is the same 268', N.covered === true && N.panelH === 104 && N.subtabs.join() === 'art,achsen,ebenen,zeit' && N.defaultSubtab === 'art' && N.toolRow === 'netz' && chromeH(config, 'netz') === 268);
    check('the tool row: Undo, Redo | Nodes, Net lines, Fill | More at the end: 6 icons, 4px inside a group, two hairlines = 334px of the 343', JSON.stringify(tr.groups) === '[["btn-undo","btn-redo"],["btn-toggle-nodes","net-lines-btn","btn-toggle-faces"]]' && JSON.stringify(tr.end) === '["btn-more-rail"]' && (6 * 48 + 3 * 4 + 2 * 17) === 334 && !tr.icons);
    check('the rail\'s sheet gets Lines (task 024), Random, the catalog link, Info, Download and Clear (Paste Pattern is Form only), plus the Curve / Free settings groups like Form\'s; More keeps its own name (no openerLabel)', JSON.stringify(tr.sheet.items) === '["btn-toggle-lines","btn-random","btn-gallery","btn-info","btn-save","btn-clear"]' && JSON.stringify(tr.sheet.settings) === JSON.stringify(config.toolRows.form.sheet.settings) && tr.sheet.opener === 'btn-more-rail' && !tr.sheet.openerLabel);
    const w = r => r.items.reduce((a, i) => a + (i.w || 0), 0) + 8 * (r.items.length - 1), wMin = r => r.items.reduce((a, i) => a + (i.wMin || i.w || 0), 0) + 8 * (r.items.length - 1);
    check('Art (task 122): row 1 = the Netzart stepper (117), the strength (Netzart 1) or a (3C, the same slot) (117) and the panel\'s own More (48): 298px, 282 with the narrow steppers; row 2 = the three laws (3 x 48 + 2 gaps = 160; Aus is a hidden element) or b (3C, same slot) and Reverse (Geo only) or the format (2 x 48 + 8 = 104, same slot): 272px; both fit 288 - nothing scrolls', A.rows.length === 2 && A.rows[0].items.map(i => i.id + ':' + i.w).join() === 'net-art-stepper:117,net-strength-stepper:117,btn-more-netz:48' && A.rows[1].items.map(i => i.id + ':' + i.w).join() === 'nav-kinds:160,net-reverse-btn:104' && A.rows[0].items[1].also.join() === 'net-a-stepper' && A.rows[1].items[0].also.join() === 'net-b-stepper' && A.rows[1].items[1].also.join() === 'net-format,net-3c-reason-btn' && w(A.rows[0]) === 298 && wMin(A.rows[0]) === 282 && w(A.rows[1]) === 272 && !A.rows.some(r => r.scroll));
    check('Achsen: row 1 = XY / X / Y (154px measured at a coarse pointer: 48 + 48 + 48 + 2 gaps; "Both" was 52 wide), row 2 = the Fokus stepper (117); no row scrolls', X.rows.length === 2 && X.rows[0].items[0].id === 'net-axes-row' && X.rows[0].items[0].w === 154 && X.rows[1].items.map(i => i.id).join() === 'net-focus-stepper' && X.rows[1].items[0].w === 117 && !X.rows.some(r => r.scroll));
    check('follow: the Fokus stepper follows #net-focus-row (sketch.js shows that row for Sin and Tan only) in mode "disable": it stays shown and is disabled with the reason "Der Fokus gilt für Netzart 1 mit Sin und Tan."', JSON.stringify(config.follow) === '{"net-focus-stepper":{"of":"net-focus-row","mode":"disable","reason":"Der Fokus gilt für Netzart 1 mit Sin und Tan.","i18n":"net.reason.focus"}}' && JSON.stringify(API.followSpec('x')) === '{"of":"x","mode":"hide"}');
    check('labels: Net lines has its own name while the Netz tool row is on: "Netzlinien zeigen" with a data-i18n key; no other tool row has labels', JSON.stringify(tr.labels) === '{"net-lines-btn":{"text":"Netzlinien zeigen","i18n":"netz.lines.button"}}' && !config.toolRows.form.labels && !config.toolRows.farbe.labels);
    const f = controlsOf(config, 'netz');
    check('every control of Netz is listed once (' + f.length + ' ids) and each is in index.html exactly once', new Set(f).size === f.length && f.every(id => ids.filter(x => x === id).length === 1), f.filter(id => ids.filter(x => x === id).length !== 1).join());
    const span = id => { const m = new RegExp('<([a-z0-9]+)\\b[^>]*\\bid="' + id + '"[^>]*>').exec(htmlNoComments); if (!m) return ''; const tag = m[1], re = new RegExp('<(/?)' + tag + '\\b[^>]*>', 'g'); re.lastIndex = m.index + m[0].length; let depth = 1, r; while ((r = re.exec(htmlNoComments))) { depth += r[1] ? -1 : 1; if (!depth) return htmlNoComments.slice(m.index, re.lastIndex); } return ''; };
    check('#nav-kinds is the radiogroup of the four kind buttons (role=radiogroup, four .net-kind-btn with role=radio: Aus, Sin, Tan, Geo); #net-strength-stepper holds #net-strength-value and the two chevrons', /id="nav-kinds"[^>]*role="radiogroup"/.test(htmlNoComments) && ['regular', 'sinus', 'tangens', 'geometric'].every(k => new RegExp('net-kind-btn[^>]*data-kind="' + k + '"[^>]*role="radio"').test(span('nav-kinds'))) && /id="net-strength-value"/.test(span('net-strength-stepper')) && (span('net-strength-stepper').match(/class="stepper-btn"/g) || []).length === 2);
    check('the Fokus stepper sits INSIDE #net-focus-row (the block sketch.js shows and hides) next to the exact field, which does NOT move; #net-geo-row keeps Reverse and Alternate in the markup (only Reverse is moved at run time: it has its own hidden in sketch.js)', /id="net-focus-stepper"/.test(span('net-focus-row')) && /id="net-focus-exact"/.test(span('net-focus-row')) && !new RegExp('id="net-focus-exact"').test(span('net-focus-stepper')) && /id="net-reverse-btn"/.test(span('net-geo-row')) && /id="net-alternate-btn"/.test(span('net-geo-row')));
    check('Net lines is an icon button with no text of its own (C0b-4): id net-lines-btn, title and aria-label "Netzlinien zeigen" (its name, the dictionary key netz.lines.button), still in #net-group where it is at 768px and up', /<button class="layer-btn" id="net-lines-btn" title="Netzlinien zeigen" aria-label="Netzlinien zeigen" data-i18n="netz\.lines\.button"><\/button>/.test(htmlNoComments) && /id="net-lines-btn"/.test(span('net-group')));
    check('Reverse is an icon button with no text (C0b-4): id net-reverse-btn, title and aria-label "Richtung umkehren" (key netz.reverse), in #net-geo-row; the three axes buttons read XY / X / Y with the names "Beide Achsen" / "Nur X" / "Nur Y" (data-i18n-label net.axes.both / x / y), not the English "Both"', /<button class="layer-btn" id="net-reverse-btn" title="Richtung umkehren" aria-label="Richtung umkehren" data-i18n="netz\.reverse"><\/button>/.test(span('net-geo-row')) && ['both:net.axes.both:Beide Achsen:XY', 'x:net.axes.x:Nur X:X', 'y:net.axes.y:Nur Y:Y'].every(t => { const [a, k, n, g] = t.split(':'); return htmlNoComments.indexOf('<button class="layer-btn net-axes-btn' + (a === 'both' ? ' active' : '') + '" data-axes="' + a + '" title="' + n + '" aria-label="' + n + '" data-i18n-label="' + k + '">' + g + '</button>') > 0; }) && !/>Both</.test(htmlNoComments));
    check('the wrapper ids added to index.html exist once: nav-kinds, net-strength-stepper, net-focus-stepper', ['nav-kinds', 'net-strength-stepper', 'net-focus-stepper'].every(id => ids.filter(x => x === id).length === 1));
});
T('netz-mutants', () => {
    const env = { ids: idSet };
    const mut = (name, fn, re) => { const c = clone(config); fn(c); const p = validate(c, env); check(`validate rejects (Netz): ${name}`, p.some(m => re.test(m)), p.join(' ; ') || 'no problem found'); };
    mut('a control listed twice (Undo again in the Achsen panel)', c => { c.subtabs.achsen.rows[1].items.push({ id: 'btn-undo', w: 48 }); }, /btn-undo is listed twice/);
    mut('a control of the sheet also in the tool row (Random)', c => { c.toolRows.netz.groups[0].push('btn-random'); }, /btn-random is listed twice/);
    mut('a row over 343px (the strength slot 200px wide: 381 does not fit)', c => { c.subtabs.art.rows[0].items[1].w = 200; }, /row 1 is 381px wide, more than the 343px/);
    mut('the second row over 343px (the Reverse / format slot 200px)', c => { c.subtabs.art.rows[1].items[1].w = 200; }, /row 2 is \d+px wide, more than the 343px/);
    mut('the tool row too wide (a seventh icon)', c => { c.toolRows.netz.groups[1].push('btn-help'); }, /the tool row is \d+px wide/);
    mut('a third row in a Netz panel', c => { c.subtabs.achsen.rows.push({ items: [{ id: 'btn-info', w: 48 }] }); }, /3 rows, the panel holds two|rows are .*high/);
    mut('a kind button / id that index.html does not have (the wrapper id lost)', c => { c.subtabs.art.rows[1].items[0].id = 'nav-kinds-gone'; }, /nav-kinds-gone is neither in index\.html/);
    mut('a follower whose source is nowhere', c => { c.follow['net-focus-stepper'] = 'net-focus-nowhere'; }, /follow: .* is unknown/);
    mut('a follower that follows itself', c => { c.follow['net-focus-stepper'] = 'net-focus-stepper'; }, /follows itself/);
    mut('a follower (object form) that follows itself', c => { c.follow['net-focus-stepper'].of = 'net-focus-stepper'; }, /follows itself/);
    mut('a follow mode that does not exist', c => { c.follow['net-focus-stepper'].mode = 'vanish'; }, /unknown mode vanish/);
    mut('a disabled follower without a reason', c => { delete c.follow['net-focus-stepper'].reason; }, /disabled but has no reason/);
    mut('a disabled follower with a blank reason', c => { c.follow['net-focus-stepper'].reason = '  '; }, /disabled but has no reason/);
    mut('a label for a control that is not in that tool row', c => { c.toolRows.netz.labels['btn-help'] = { text: 'Hilfe', i18n: 'x' }; }, /btn-help is not in that tool row/);
    mut('a label without text', c => { c.toolRows.netz.labels['net-lines-btn'].text = ''; }, /net-lines-btn has no text/);
    mut('a label without a data-i18n key', c => { delete c.toolRows.netz.labels['net-lines-btn'].i18n; }, /no data-i18n key/);
    mut('the Netz tab without a tool row', c => { delete c.tabs.netz.toolRow; }, /tool row undefined is not defined/);
    mut('the Netz tab not covered but with content', c => { c.tabs.netz.covered = false; }, /not covered, but/);
});
T('netz-sources', () => {
    const SK = read('SKETCH_JS', 'sketch.js'), NET = read('UI_NET_JS', 'ui-net.js');
    const sk = SK.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    check('sketch.js (UNCHANGED by commit 3) still provides what the Netz panel relies on: the group shown for the square, the triangle and the hexagon on the base (task 088/089), Reverse hidden unless Geo, the Fokus row hidden unless Sin / Tan, Net lines a toggle of netLinesOn on its own id, the kinds / axes handlers on the classes', /const groupHide = !\(\(currentShape === 'square' \|\| currentShape === 'triangle' \|\| currentShape === 'hex'\) && activeLayer === 'base'\);/.test(sk) && /reverseBtn\.elt\.hidden = !geo/.test(sk) && /focusRow\.elt\.hidden = !trig/.test(sk) && /select\('#net-lines-btn'\)/.test(sk) && /linesBtn\.mousePressed\(\(\) => \{ netLinesOn = !netLinesOn; linesBtn\.elt\.classList\.toggle\('active', netLinesOn\)/.test(sk) && /selectAll\('\.net-kind-btn'\), axesBtns = selectAll\('\.net-axes-btn'\)/.test(sk) && /select\('#net-reverse-btn'\)/.test(sk) && /select\('#net-focus-row'\)/.test(sk));
    check('ui-net.js: the guard of a disabled net control sits on the DOCUMENT (the kind buttons, the axes buttons and Reverse live in the phone panel, outside #nav-netz) and covers all three; the sync disables axes and Reverse with the reason', /document\.addEventListener\('mousedown'[\s\S]*?GUARDED[\s\S]*?\}, true\)/.test(NET) && /const GUARDED = '\.net-kind-btn\[aria-disabled="true"\], \.net-axes-btn\[aria-disabled="true"\], #net-reverse-btn\[aria-disabled="true"\]'/.test(NET) && /document\.addEventListener\('click'[\s\S]*?UI\.showReason/.test(NET) && !/row\.addEventListener\('(mousedown|click)'/.test(NET) && /axesBtns\.forEach\(function \(b\) \{ UI\.setDisabled\(b, all \|\| \(artNow\(\) === 'n3c' \? tt\('net\.art\.reason\.needsN1\.axes'\) : null\)\); \}\)/.test(NET) && /UI\.setDisabled\(reverseBtn, all \|\| \(artNow\(\) === 'n3c' \? tt\('net\.art\.reason\.needsN1\.reverse'\) : null\)\)/.test(NET));
    check('ui-net.js (commit 3b): the Fokus exact field says and keeps the same as the disabled Fokus stepper: reasonFocus() = the net reason, else the root\'s own aria-disabled reason; the field\'s change handler and its lock use it', /function reasonFocus\(\) \{ return reasonAll\(\) \|\| \(artNow\(\) !== 'n1' \? tt\('net\.art\.reason\.needsN1\.focus'\) : null\) \|\| \(UI\.isDisabled\(focusRoot\) \? focusRoot\.dataset\.reason/.test(NET) && /T\['reason\.focus\.exact'\], reasonFocus\)/.test(NET) && /setLocked\(focusExact, reasonFocus\(\)\)/.test(NET));
    check('ui-net.js: a change of the Fokus root\'s aria-disabled (the engine marks it in the middle of a UI tick, after ui-net\'s own sync) runs the sync at once: a MutationObserver on focusRoot (attributeFilter aria-disabled), so the exact field is locked / unlocked without waiting for a redraw', /new MutationObserver\(sync\)\.observe\(focusRoot, \{ attributes: true, attributeFilter: \['aria-disabled'\] \}\)/.test(NET));
    check('ui-net.js: the Fokus stepper is NOT disabled by ui-net.js itself (only the engine, through the config, marks its root): no setDisabled on focusRoot', !/setDisabled\(focusRoot/.test(NET));
});

console.log('\n== the script tags ==');
T('tags', () => {
    const tags = []; htmlNoComments.replace(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>/g, (m, s) => { tags.push(s); return m; });
    const at = n => tags.findIndex(s => s.startsWith(n + '?') || s === n);
    const ver = n => (tags[at(n)] || '').split('?v=')[1];
    check('ui-phone-config.js and ui-phone.js are loaded, config first', at('ui-phone-config.js') >= 0 && at('ui-phone.js') === at('ui-phone-config.js') + 1);
    check('both come after ui-layers.js, ui-timeline.js and ui-rail.js (the strips are filled, the handlers bound) - and after nav.js', ['ui-layers.js', 'ui-timeline.js', 'ui-rail.js', 'nav.js'].every(n => at(n) >= 0 && at(n) < at('ui-phone-config.js')));
    check('ui-phone-chips.js is loaded after ui-farbe.js (UI.onSync order: the model rows are rebuilt before the view reads them) and before ui-phone-config.js, with the page\'s ?v=', at('ui-phone-chips.js') > at('ui-farbe.js') && at('ui-phone-chips.js') < at('ui-phone-config.js') && ver('ui-phone-chips.js') === ver('sketch.js'), at('ui-farbe.js') + ' < ' + at('ui-phone-chips.js') + ' < ' + at('ui-phone-config.js'));
    check('they carry the same ?v= as sketch.js (one version string for the page)', ver('ui-phone-config.js') && ver('ui-phone-config.js') === ver('sketch.js') && ver('ui-phone.js') === ver('sketch.js'), ver('ui-phone.js') + ' / ' + ver('sketch.js'));
    check('the engine listens to nav.js\'s own signal: the tabchange event, whose detail is { tab } (nav.js dispatches it)', /addEventListener\('tabchange'/.test(ENGINE) && /new CustomEvent\('tabchange', \{ detail: \{ tab: tab \} \}\)/.test(read('NAV_JS', 'nav.js')));
    check('nothing was added to nav.js: it still has no reference to the phone layout', !/phone|\bph\b|uiPhone/i.test(read('NAV_JS', 'nav.js')));
});

console.log('\n== the phone CSS ==');
// A brace-aware parse of a CSS text without comments: [{ sel, at: [the at-rule preludes around it] }] for every style rule.
function rules(text) {
    const t = text.replace(/\/\*[\s\S]*?\*\//g, ''), out = [];
    (function walk(s, at) {
        let i = 0;
        while (i < s.length) {
            const o = s.indexOf('{', i); if (o < 0) break;
            const prelude = s.slice(i, o).trim();
            let d = 1, j = o + 1; while (j < s.length && d) { if (s[j] === '{') d++; else if (s[j] === '}') d--; j++; }
            const body = s.slice(o + 1, j - 1);
            if (prelude.startsWith('@')) { if (/^@(media|supports)/.test(prelude)) walk(body, at.concat(prelude)); }   // @font-face and @keyframes are not style rules of ours
            else out.push({ sel: prelude, at, body });
            i = j;
        }
    })(t, []);
    return out;
}
T('css', () => {
    const marker = CSS.indexOf('=== Phone layout (');
    check('the phone block starts at the marker comment "=== Phone layout (" once and is followed only by the surfaces region ("=== Surfaces (", the twins): nothing else comes after it', marker > 0 && CSS.indexOf('=== Phone layout (', marker + 1) < 0 && SURF_MARK > marker && PHONE_END > marker && CSS.indexOf('=== Surfaces (', SURF_MARK + 1) < 0);
    const before = CSS.slice(0, marker).replace(/\/\*[\s\S]*?\*\//g, ''), block = CSS.slice(marker, PHONE_END);
    check('nothing above the block mentions html.ph or a .ph- class: no phone rule hides outside the gate', !/html\.ph\b|\.ph-[a-z]|#ph-/.test(before));
    const rs = rules(block.slice(block.indexOf('*/') + 2));
    check('the block has rules (' + rs.length + ')', rs.length > 20);
    const outside = rs.filter(r => r.at[0] !== '@media (max-width: 767px)');
    check('EVERY rule of the block is inside @media (max-width: 767px)', outside.length === 0, outside.map(r => r.sel).slice(0, 5).join(' ; ') || 'all ' + rs.length);
    const bad = rs.filter(r => r.sel.split(',').some(s => !/^\s*html\.ph(\s|$|\[|\.|:)/.test(s)));
    check('EVERY selector of the block starts with html.ph', bad.length === 0, bad.map(r => r.sel).slice(0, 5).join(' ; ') || 'all ' + rs.length);
    const nested = rs.filter(r => r.at.length > 1).map(r => r.at.slice(1).join(' > '));
    check('the only at-rules nested in the phone media query are narrower width queries and @supports (' + [...new Set(nested)].join(', ') + ')', nested.every(a => /^@media \(max-width: \d+px\)$|^@supports \(height: 100svh\)$/.test(a)));
    const gate = rs.filter(r => /^html\.ph\s*$/.test(r.sel) && !r.at.slice(1).length);
    check('the tokens sit on html.ph (the custom properties of the layout exist only while the layout is on)', gate.length >= 1 && /--chrome-h/.test(gate[0].body));
    check('the Form nav row and the rail are display: none while the layout is on (their controls are in the panel)', rs.some(r => /html\.ph \.nav-rows/.test(r.sel) && /html\.ph \.rail-left/.test(r.sel) && /display: none/.test(r.body)));
    const hid = rs.filter(r => /\.ph-park/.test(r.sel));
    check('the parking container is display: none (hidden: out of the Tab order and the accessibility tree)', hid.length === 1 && /display: none/.test(hid[0].body) && /\[hidden\]/.test(hid[0].sel) && /b\.park\.hidden = true/.test(ENGINE));
    // ---- commit 1b ----
    const above = rules(CSS.slice(0, marker));
    const clips = above.filter(r => r.sel.split(',').some(x => /^\s*(html|body)\s*$/.test(x)) && /overflow(-y)?:\s*hidden/.test(r.body));
    check('NOTHING above the phone block clips the page: no rule on html or body sets overflow hidden (Farbe, Netz and the widths from 768 scroll as before)', clips.length === 0, clips.map(r => r.sel).join(' ; ') || 'none');
    const clip = rs.filter(r => /overflow(-y)?:\s*hidden/.test(r.body) && r.sel.split(',').some(x => /^\s*html\.ph(\s+body)?\s*$/.test(x)));
    check('the page is clipped only by `html.ph, html.ph body { height: var(--ph-h); min-height: 0; overflow: hidden }` inside the phone media query: the viewport height, no page scroll, and only while the layout is on', clip.length === 1 && clip[0].sel.replace(/\s+/g, ' ') === 'html.ph, html.ph body' && clip[0].at.join() === '@media (max-width: 767px)' && /height:\s*var\(--ph-h\)/.test(clip[0].body) && /min-height:\s*0/.test(clip[0].body), clip.map(r => r.sel + ' @ ' + r.at.join()).join(' ; '));
    check('every `overflow: hidden` of the phone block sits on a selector with html.ph (a stray one in a sheet or a dialog rule would clip content)', rs.filter(r => /overflow(-x|-y)?:\s*hidden/.test(r.body)).every(r => r.sel.split(',').every(x => /^\s*html\.ph/.test(x))));
    check('the leftover controls container takes no room while the layout is on: html.ph .main-container { display: none }', rs.some(r => r.sel === 'html.ph .main-container' && /display:\s*none/.test(r.body)));
    const dlg = rs.filter(r => r.sel === 'html.ph .dialog-content');
    check('a dialog never gets taller than the screen and scrolls inside: html.ph .dialog-content { max-height: calc(var(--ph-h) - 2 x var(--sp-3)); overflow-y: auto } - once, in the phone media query', dlg.length === 1 && dlg[0].at.join() === '@media (max-width: 767px)' && /max-height:\s*calc\(var\(--ph-h\) - 2 \* var\(--sp-3\)\)/.test(dlg[0].body) && /overflow-y:\s*auto/.test(dlg[0].body) && /box-sizing:\s*border-box/.test(dlg[0].body), dlg.map(r => r.body.trim()).join(' | '));
    const btnRule = rs.filter(r => r.sel === 'html.ph .dialog-content button');
    check('every dialog button is --target (48px) high while the layout is on, whatever the pointer: html.ph .dialog-content button { min-height: var(--target) } (once, in the phone media query; the coarse rule above gave a finger 48 and a mouse at a phone width 41)', btnRule.length === 1 && btnRule[0].at.join() === '@media (max-width: 767px)' && /min-height:\s*var\(--target\)/.test(btnRule[0].body), btnRule.map(r => r.body.trim()).join(' | '));
    check('the dialogs a sheet opens are UI.dialog dialogs: they are aria-modal (what UI.overlay\'s outside-tap rule looks for) - ui.js sets it and the rule names it', /setAttribute\('aria-modal', 'true'\)/.test(read('UI_JS', 'ui.js')) && /closest\('\[aria-modal="true"\](, \.notice)?'\)/.test(read('UI_JS', 'ui.js')));
    check('commit 4: UI.overlay\'s outside-tap rule also leaves a tap on a notice alone (`.notice`): the notice lies over an open sheet under the phone layout, and dismissing it must not close the sheet', /closest\('\[aria-modal="true"\], \.notice'\)/.test(read('UI_JS', 'ui.js')));
    const sheetCss = rules(CSS.slice(0, marker)).filter(r => r.sel === '.overlay.sheet');
    check('the sheets scroll: UI.overlay\'s `.overlay.sheet` (above the block, shared with every overlay) has max-height 80dvh (80vh before it) and overflow auto', sheetCss.length === 1 && /max-height:\s*80vh;[\s\S]*max-height:\s*80dvh/.test(sheetCss[0].body) && /overflow:\s*auto/.test(sheetCss[0].body));
    const shs = rs.filter(r => /\.ph-sheet|#more-rail/.test(r.sel));
    check('the sheet rules of the block (.ph-sheet, #more-rail .more-settings) all start with html.ph and sit in the phone media query (' + shs.length + ' rules)', shs.length >= 3 && shs.every(r => r.sel.split(',').every(x => /^\s*html\.ph(\s|\[)/.test(x)) && r.at[0] === '@media (max-width: 767px)'), shs.map(r => r.sel).join(' ; '));
    check('the sheet host is laid out as rows that wrap, on the scale: html.ph .ph-sheet { flex-direction: row; flex-wrap: wrap; gap: var(--sp-3) }', shs.some(r => r.sel === 'html.ph .ph-sheet' && /flex-direction:\s*row/.test(r.body) && /flex-wrap:\s*wrap/.test(r.body) && /gap:\s*var\(--sp-3\)/.test(r.body)));
    // ---- commit 2 ----
    const stab = rs.filter(r => r.sel === 'html.ph .ph-subtabs');
    check('the sub-tab row\'s gap is 24px = calc(var(--sp-3) + var(--sp-2)) in every tab (the header tabs keep 32); no narrower gap below 340px - the row scrolls instead (overflow-x: auto)', stab.length === 1 && /gap:\s*calc\(var\(--sp-3\) \+ var\(--sp-2\)\)/.test(stab[0].body) && /overflow-x:\s*auto/.test(stab[0].body) && !rs.some(r => r.sel === 'html.ph .ph-subtabs' && r.at.length > 1) && !/var\(--sp-4\)/.test(stab[0].body));
    check('a sub-tab button has no side padding (the labels are 24px apart, the first starts at the gutter) and keeps its hit area through an ::after of half the gap on each side', rs.some(r => r.sel === 'html.ph .ph-subtab' && /padding:\s*0;/.test(r.body)) && rs.some(r => r.sel === 'html.ph .ph-subtab::after' && /left:\s*calc\(-1 \* \(var\(--sp-2\) \+ var\(--sp-1\)\)\)/.test(r.body)));
    const chipCss = rs.filter(r => /\.ph-chip\b/.test(r.sel));
    check('the chip rules are all html.ph in the phone media query: a 48px square (var(--target)), the selected chip black, a 4px colour bar at the bottom edge (' + chipCss.length + ' rules)', chipCss.length >= 3 && chipCss.every(r => /^html\.ph /.test(r.sel) && r.at[0] === '@media (max-width: 767px)') && rs.some(r => r.sel === 'html.ph .ph-chip' && /width:\s*var\(--target\)/.test(r.body) && /height:\s*var\(--target\)/.test(r.body)) && rs.some(r => r.sel === 'html.ph .ph-chip.active' && /background:\s*var\(--color-text\)/.test(r.body)) && rs.some(r => r.sel === 'html.ph .ph-chip-bar' && /height:\s*4px/.test(r.body) && /bottom:\s*0/.test(r.body)));
    check('the rail\'s sheet in Farbe hides Form\'s first row (Curve ... Neu anfangen) only for html.ph[data-tab="farbe"]: the Form sheet keeps it', rs.some(r => r.sel === 'html.ph[data-tab="farbe"] #more-rail > .more-row:not(.more-extra)' && /display:\s*none/.test(r.body)));
    check('the chip holder needs no CSS of its own and nothing above the phone block names a chip: it is hidden by its attribute outside the layout', !/ph-chip|ph-trail/.test(CSS.slice(0, marker)));
    // ---- commit 3 ----
    const hdr = rs.filter(r => /app-header/.test(r.sel));
    check('the header is the 40px rule in EVERY tab: the html.ph .app-header rules carry no [data-tab] (Form, Farbe and Netz are all covered), so the 72px of the coarse Farbe / Netz header is gone under html.ph', hdr.length >= 2 && hdr.every(r => !/data-tab/.test(r.sel)) && hdr.some(r => /height:\s*var\(--ph-header-h\)/.test(r.body)) && !rs.some(r => /data-tab="netz"/.test(r.sel) && /height|overflow|display: none/.test(r.body)));
    check('the page clip (overflow hidden, the viewport height) has no [data-tab] either: no tab scrolls under html.ph', rs.filter(r => /overflow(-y)?:\s*hidden/.test(r.body) && /^html\.ph/.test(r.sel) && /body/.test(r.sel)).every(r => !/data-tab/.test(r.sel)) && rs.some(r => r.sel.replace(/\s+/g, ' ') === 'html.ph, html.ph body'));
    const lines = rs.filter(r => /net-lines-btn/.test(r.sel));
    check('Net lines as an icon: ONLY in the tool row (html.ph .ph-toolrow #net-lines-btn), 48 x 48, its text emptied with font-size 0, the icon a ::before drawn with a mask of an inline SVG data URI (two wavy lines in currentColor, so the active state inverts it); all inside the phone media query (' + lines.length + ' rules)', lines.length === 2 && lines.every(r => /^html\.ph \.ph-toolrow #net-lines-btn(::before)?$/.test(r.sel) && r.at[0] === '@media (max-width: 767px)') && lines.some(r => r.sel === 'html.ph .ph-toolrow #net-lines-btn' && /font-size:\s*0/.test(r.body) && /width:\s*var\(--target\)/.test(r.body) && /height:\s*var\(--target\)/.test(r.body)) && lines.some(r => /::before$/.test(r.sel) && /background-color:\s*currentColor/.test(r.body) && /mask:\s*url\("data:image\/svg\+xml/.test(r.body) && /-webkit-mask:\s*url\("data:image\/svg\+xml/.test(r.body)));
    check('nothing above the phone block touches #net-lines-btn\'s look except its old rules: no ::before, no font-size 0 (768px and up keep the text button)', !/net-lines-btn[^{]*::before|#net-lines-btn[^{]*\{[^}]*font-size:\s*0/.test(CSS.slice(0, marker)));
    check('an element sketch.js hides (Reverse, the Fokus stepper) stays hidden in the panel whatever display its class gives it: html.ph .ph-slot [hidden] { display: none }', rs.some(r => r.sel === 'html.ph .ph-slot [hidden]' && /display:\s*none/.test(r.body)));
    check('the law buttons are 48px wide in the panel (task 122: three laws, Aus is hidden; the format buttons 48px too) and the text buttons (Both / X / Y, Reverse) are --target high: html.ph .ph-slot .net-kind-btn { width: 48px }, html.ph .ph-slot .layer-btn { min-height: var(--target) }', rs.some(r => r.sel === 'html.ph .ph-slot .net-kind-btn' && /width:\s*48px/.test(r.body)) && rs.some(r => r.sel === 'html.ph .ph-slot .net-format-btn' && /width:\s*48px/.test(r.body)) && rs.some(r => r.sel === 'html.ph .ph-slot .layer-btn' && /min-height:\s*var\(--target\)/.test(r.body)));
    // ---- commit 4: the notices ----
    const nrules = rs.filter(r => /\.notices\b/.test(r.sel));
    const N = nrules.find(r => r.sel === 'html.ph .notices'), NO = nrules.find(r => r.sel === 'html.ph.overlay-open .notices');
    check('the notices rules: exactly TWO, `html.ph .notices` and `html.ph.overlay-open .notices`, both inside @media (max-width: 767px) (the block guard above); nothing else of the stack is restyled (no .notice rule in the block)', nrules.length === 2 && !!N && !!NO && nrules.every(r => r.at.length === 1 && r.at[0] === '@media (max-width: 767px)') && !rs.some(r => /\.notice(\b|-)/.test(r.sel) && !/\.notices\b/.test(r.sel)));
    check('while an overlay is open the stack goes to the TOP of the canvas: top = header + 8px (var(--ph-header-h) + var(--sp-2)), no transform, derived from the variables (no pixel value)', !!NO && /top:\s*calc\(var\(--ph-header-h\) \+ var\(--sp-2\)\)/.test(NO.body) && /transform:\s*none/.test(NO.body) && !/\d+px/.test(NO.body.replace(/var\(--[a-z0-9-]+\)/g, '')) && rs.indexOf(NO) > rs.indexOf(N));
    check('its anchor is derived from the layout variables: top = header + 8px above the canvas + --canvas-h - 8px (the bottom edge 8px above the canvas bottom), no fixed pixel value', !!N && /top:\s*calc\(var\(--ph-header-h\) \+ var\(--sp-2\) \+ var\(--canvas-h\) - var\(--sp-2\)\)/.test(N.body) && !/\d+px/.test(N.body.replace(/var\(--[a-z0-9-]+\)/g, '')));
    check('it grows UPWARD from that edge (translateY(-100%)), is as wide as the canvas (--canvas-w) at its left edge (--sp-3, the gutter), and lets go of the bottom anchor (bottom: auto)', !!N && /transform:\s*translateY\(-100%\)/.test(N.body) && /width:\s*var\(--canvas-w\)/.test(N.body) && /left:\s*var\(--sp-3\)/.test(N.body) && /bottom:\s*auto/.test(N.body));
    const base = rules(CSS.slice(0, marker)).filter(r => r.sel === '.notices');
    check('above the block the stack keeps its bottom anchor for 768px and up (and for every tab the layout does not apply to): `.notices { bottom: calc(16px + env(safe-area-inset-bottom, 0px)) }`, z-index 60', base.length === 1 && /bottom:\s*calc\(16px \+ env\(safe-area-inset-bottom, 0px\)\)/.test(base[0].body) && /z-index:\s*60/.test(base[0].body) && base[0].at.length === 0);
});


console.log('\n== the layer sheet in rows (sheets redesign, commit 3a) ==');
T('layer-rows', () => {
    const sh = config.sheets.layer, rowsFlat = [].concat.apply([], sh.blocks);
    const rowW = (row, key) => row.items.reduce((a, i) => a + (key === 'min' && i.wMin ? i.wMin : i.w), 0) + 8 * (row.items.length - 1);
    check('the layer sheet is data: two blocks (5 rows: 3 + 2), the ten .control-group wrappers of #layer-more-panel, each once, every id in index.html once', sh.blocks.length === 2 && sh.blocks[0].length === 3 && sh.blocks[1].length === 2 && rowsFlat.reduce((a, r) => a + r.items.length, 0) === 10 && rowsFlat.every(r => r.items.every(i => ids.filter(x => x === i.id).length === 1 && /^layer-.*-group$/.test(i.id))));
    check('the rows at 375 (343 available): 328 (3 shapes + 3 modes), 242 (node + size steppers), 104 (fold), 298 (offset X, offset Y: steppers 117, align 48), 229 (mesh x2 104 + the rotation stepper 117)', rowsFlat.map(r => rowW(r)).join() === '328,242,104,298,229', rowsFlat.map(r => rowW(r)).join());
    check('at 320 (288 available) only the first row does not fit (328): it is the one row with wrap; the steppers have wMin 109 (242 -> 226, 298 -> 282, 229 -> 221) and everything else fits as it is', rowsFlat.filter(r => rowW(r, 'min') > 288).length === 1 && rowsFlat.filter(r => r.wrap).length === 1 && rowsFlat[0].wrap === true && rowW(rowsFlat[1], 'min') === 226 && rowW(rowsFlat[3], 'min') === 282 && rowW(rowsFlat[4], 'min') === 221);
    const API2 = API, H = (o) => API2.sheetHeight(config, 'layer', o);
    check('the expected height of the sheet at 375: 16 + 104 + 16 + 104 + 16 = 256 (the fold row collapsed), 312 with the fold row (hexagon layer); at 320 the wrap row adds 56: 312 / 368', H({ hide: ['layer-fold-group'] }) === 256 && H() === 312 && H({ narrow: true, hide: ['layer-fold-group'] }) === 312 && H({ narrow: true }) === 368, [H({ hide: ['layer-fold-group'] }), H(), H({ narrow: true, hide: ['layer-fold-group'] }), H({ narrow: true })].join());
    check('the base active: every group hidden = no rows and no blocks left: the height is only the padding (32)', H({ hide: [].concat.apply([], sh.blocks.map(b => [].concat.apply([], b.map(r => r.items.map(i => i.id))))) }) === 32);
    check('the engine knows no layer control: ui-phone.js names none of the ten group ids (the rows are data)', !/layer-[a-z-]*-group|layer-more-panel|btn-align|btn-mesh/.test(ENGINE.replace(/\/\/.*$/gm, '')) , (ENGINE.match(/layer-[a-z-]*-group/g) || []).join());
    check('the engine moves the groups whole with take() and does not clone them: buildBlocks() has no cloneNode and no innerHTML', (() => { const b = /function buildBlocks[\s\S]*?\n    }\n/.exec(ENGINE); return !!b && !/cloneNode|innerHTML/.test(b[0]) && /take\(it\.id, r\)/.test(b[0]); })());
    check('sketch.js still decides what shows: it shows and hides each of the ten groups through the `hidden` attribute (elt.hidden) the rows follow (and the fold group by the layer\'s own shape)', ['offsetXGroup', 'offsetYGroup', 'meshPresetGroup', 'shapeGroup', 'modeGroup', 'foldGroup', 'alignGroup', 'nodeCountGroup', 'shapeSizeGroup', 'rotationGroup'].every(v => new RegExp(v + '\\.elt\\.hidden = ').test(read('SKETCH_JS', 'sketch.js'))) && /foldGroup\.elt\.hidden = layer\.shape !== 'hex'/.test(read('SKETCH_JS', 'sketch.js')));
});
T('layer-rows-mutants', () => {
    const env = { ids: idSet };
    const mut = (name, fn, re) => { const c = clone(config); fn(c); const p = validate(c, env); check(`validate rejects: ${name}`, p.some(m => re.test(m)), p.join(' ; ') || 'no problem found'); };
    mut('a control listed twice in the layer sheet (the align group again in row 2 of block 2)', c => { c.sheets.layer.blocks[1][1].items.push({ id: 'layer-align-group', w: 48 }); }, /layer-align-group is listed twice/);
    mut('a control of the sheet also in a panel row of the tab (the rotation group in Raster)', c => { c.subtabs.raster.rows[0].items.push({ id: 'layer-rotation-group', w: 48 }); }, /layer-rotation-group is listed twice/);
    mut('a row 344px wide (the shape group widened by 16)', c => { c.sheets.layer.blocks[0][0].items[0].w = 176; }, /344px wide|more than the 343px/);
    mut('a row that does not fit 320px and does not wrap (the wrap flag removed from row 1)', c => { delete c.sheets.layer.blocks[0][0].wrap; }, /even with its narrow widths/);
    mut('a row marked wrap that fits 320px anyway (the fold row)', c => { c.sheets.layer.blocks[0][2].wrap = true; }, /is marked wrap but fits/);
    mut('the offset row with steppers 117px wide and no narrow width (117 + 117 + 48 + 16 = 298 > 288 at 320px)', c => { c.sheets.layer.blocks[1][0].items = [{ id: 'layer-offset-x-group', w: 117 }, { id: 'layer-offset-y-group', w: 117 }, { id: 'layer-align-group', w: 48 }]; }, /even with its narrow widths|and does not wrap/);
    mut('an id that is not in index.html', c => { c.sheets.layer.blocks[1][1].items.push({ id: 'layer-nirgends-group', w: 10 }); }, /neither in index\.html nor created/);
    mut('an empty row', c => { c.sheets.layer.blocks[0].push({ items: [] }); }, /is empty/);
    mut('an empty block', c => { c.sheets.layer.blocks.push([]); }, /has no rows/);
    mut('an item without a width', c => { delete c.sheets.layer.blocks[1][1].items[1].w; }, /has no width/);
    mut('a wMin above its w', c => { c.sheets.layer.blocks[0][1].items[0].wMin = 200; }, /wMin above its w/);
    mut('blocks that is not a list', c => { c.sheets.layer.blocks = 'rows'; }, /blocks must be a non-empty list/);
});
T('layer-rows-css', () => {
    const marker = CSS.indexOf('=== Phone layout ('), block = CSS.slice(marker, PHONE_END), rs = rules(block.slice(block.indexOf('*/') + 2));
    const find = sel => rs.filter(r => r.sel.replace(/\s+/g, ' ') === sel);
    const inPhone = r => r.at[0] === '@media (max-width: 767px)';
    const sheetRules = rs.filter(r => /\.ph-sheet-(rows|block|row)/.test(r.sel) || /#layer-more-panel/.test(r.sel));
    check('the rows\' rules (' + sheetRules.length + ') all start with html.ph and sit in the phone media query; nothing above the block names a row, a block or the sheet\'s wrap class', sheetRules.length >= 8 && sheetRules.every(r => inPhone(r) && r.sel.split(',').every(x => /^\s*html\.ph[\s\[.]/.test(x))) && !/ph-sheet-(rows|block|row)/.test(CSS.slice(0, marker)));
    check('the sheet is a column of blocks 16px apart: html.ph .ph-sheet.ph-sheet-rows { flex-direction: column; gap: var(--sp-3) } (the timeline sheet, which has no blocks, keeps its wrapping row)', find('html.ph .ph-sheet.ph-sheet-rows').length === 1 && /flex-direction:\s*column/.test(find('html.ph .ph-sheet.ph-sheet-rows')[0].body) && /gap:\s*var\(--sp-3\)/.test(find('html.ph .ph-sheet.ph-sheet-rows')[0].body));
    check('a block is a column of rows 8px apart (gap: var(--sp-2)), a row a flex row, left aligned, 8px between its items', /flex-direction:\s*column/.test(find('html.ph .ph-sheet-block')[0].body) && /gap:\s*var\(--sp-2\)/.test(find('html.ph .ph-sheet-block')[0].body) && /flex-direction:\s*row/.test(find('html.ph .ph-sheet-row')[0].body) && /justify-content:\s*flex-start/.test(find('html.ph .ph-sheet-row')[0].body) && /gap:\s*var\(--sp-2\)/.test(find('html.ph .ph-sheet-row')[0].body));
    check('a collapsed row and block take no room: html.ph .ph-sheet-block[hidden], html.ph .ph-sheet-row[hidden] { display: none } (the gap goes with them)', rs.some(r => /\.ph-sheet-block\[hidden\]/.test(r.sel) && /\.ph-sheet-row\[hidden\]/.test(r.sel) && /display:\s*none/.test(r.body)));
    check('a group in a row stays hidden when sketch.js hides it: html.ph .ph-sheet-row .control-group[hidden] { display: none } beats the row rule', find('html.ph .ph-sheet-row .control-group[hidden]').length === 1 && /display:\s*none/.test(find('html.ph .ph-sheet-row .control-group[hidden]')[0].body));
    check('a group in a row is a flex row of its own (the label is display: none by the label rule), left aligned, no margin or padding', /flex-direction:\s*row/.test(find('html.ph .ph-sheet-row .control-group')[0].body) && /margin:\s*0/.test(find('html.ph .ph-sheet-row .control-group')[0].body) && /padding:\s*0/.test(find('html.ph .ph-sheet-row .control-group')[0].body) && /label[^{]*\{\s*display:\s*none/.test(CSS.slice(0, marker)));
    check('the typed fields are 60 x --target (48px at a coarse pointer): html.ph .ph-sheet-row .control-group > input[type="number"]', find('html.ph .ph-sheet-row .control-group > input[type="number"]').length === 1 && /width:\s*60px/.test(find('html.ph .ph-sheet-row .control-group > input[type="number"]')[0].body) && /height:\s*var\(--target\)/.test(find('html.ph .ph-sheet-row .control-group > input[type="number"]')[0].body));
    const wrap = rs.filter(r => /\.ph-sheet-row-wrap/.test(r.sel)), nar = rs.filter(r => r.at.length > 1 && /max-width: 339px/.test(r.at[1]) && /#layer-more-panel \.stepper/.test(r.sel));
    check('a wrap row wraps when it does not fit (flex-wrap: wrap, NOT in a nested media query since 5b: 340 to 359px phones overflowed by up to 20px before) and below 340px the sheet\'s steppers give up 8px (40px field)', wrap.length === 1 && wrap[0].at.length === 1 && wrap[0].sel === 'html.ph .ph-sheet-row-wrap' && /flex-wrap:\s*wrap/.test(wrap[0].body) && nar.length === 1 && /width:\s*40px/.test(nar[0].body));
    check('the steppers of the sheet are as wide as the Form row\'s: the field is --target wide (html.ph #layer-more-panel .stepper > input[type="number"]: an id rule of the layer block would win over a class)', rs.some(r => r.sel === 'html.ph #layer-more-panel .stepper > input[type="number"]' && /width:\s*var\(--target\)/.test(r.body) && r.at.length === 1));
    check('every length in those rules is on the scale (0, var(--sp-N), --target, 60px, 40px): no other px value in a gap, margin or padding', sheetRules.every(r => { const m = r.body.match(/\b(gap|margin|padding)[a-z-]*:\s*[^;]+/g) || []; return m.every(d => !/\d+px/.test(d)); }));
});


console.log('\n== the layer sheet steppers (sheets redesign, commit 3b) ==');
T('layer-steppers', () => {
    const sh = config.sheets.layer, sp = sh.steppers, ids3 = ['layer-offset-x-input', 'layer-offset-y-input', 'layer-rotation-input'];
    check('three steppers, on the three inputs, each inside a row item (the group): offset X, offset Y, rotation', JSON.stringify(Object.keys(sp)) === JSON.stringify(ids3) && ids3.every(id => ids.filter(x => x === id).length === 1));
    check('offsets: step 10, round 0, no min / max (the sketch does not clamp them: parseFloat(..) || 0), no wrap, no typing', ['layer-offset-x-input', 'layer-offset-y-input'].every(id => sp[id].step === 10 && sp[id].round === 0 && sp[id].min === undefined && sp[id].max === undefined && !sp[id].wrap && sp[id].noTyping === true));
    const r = sp['layer-rotation-input'];
    check('rotation: step 15, wrap 0..360, round 0, no typing (345 + 15 = 0, 0 - 15 = 345: the stepper wraps itself, setActiveLayerRotation does not write back)', r.step === 15 && r.min === 0 && r.max === 360 && r.wrap === true && r.round === 0 && r.noTyping === true);
    check('icons: arrow right (X), arrow down (Y), rotate (rotation), and the two chevrons are the paths of every other stepper (M6 15 L12 9 L18 15 / M6 9 L12 15 L18 9); every icon is a list of stroke paths', sp['layer-offset-x-input'].icon === 'arrow-right' && sp['layer-offset-y-input'].icon === 'arrow-down' && r.icon === 'rotate' && config.icons['chevron-up'][0] === 'M6 15 L12 9 L18 15' && config.icons['chevron-down'][0] === 'M6 9 L12 15 L18 9' && Object.keys(config.icons).every(k => config.icons[k].every(d => /^[MLHVACmlhvac0-9 .,-]+$/.test(d))) && HTML.includes('d="M6 15 L12 9 L18 15"') && HTML.includes('d="M6 9 L12 15 L18 9"'));
    const rows = [].concat.apply([], sh.blocks), item = id => { for (const r2 of rows) for (const i of r2.items) if (i.id === id) return i; };
    check('the items that hold them are 117px wide (109 at 320): block 2 row 1 = 117 + 8 + 117 + 8 + 48 = 298 (282 narrow), row 2 = 104 + 8 + 117 = 229 (221 narrow); the sheet stays 256px (312 with the fold row; 312 / 368 at 320)', ['layer-offset-x-group', 'layer-offset-y-group', 'layer-rotation-group'].every(g => item(g).w === 117 && item(g).wMin === 109) && API.sheetHeight(config, 'layer', { hide: ['layer-fold-group'] }) === 256 && API.sheetHeight(config, 'layer') === 312 && API.sheetHeight(config, 'layer', { narrow: true, hide: ['layer-fold-group'] }) === 312 && API.sheetHeight(config, 'layer', { narrow: true }) === 368);
    check('the three input ids and the sketch hooks are untouched: the inputs keep their ids and sketch.js still reads them with parseFloat / setActiveLayerRotation (sketch.js is unchanged by this commit)', ids3.every(id => HTML.includes('id="' + id + '"')) && /offsetXInput\.input\(\(\) => \{[\s\S]{0,200}parseFloat\(offsetXInput\.value\(\)\) \|\| 0/.test(read('SKETCH_JS', 'sketch.js')) && /setActiveLayerRotation\(layerRotationInput\.value\(\)\)/.test(read('SKETCH_JS', 'sketch.js')));
    const eng = ENGINE.replace(/\/\/.*$/gm, '');
    check('the engine is control-agnostic: decorateSteppers() names no input or group id (the config does), makes the wrapper from config data (icons, names) and never uses innerHTML or cloneNode', (() => { const m = /function buildStepper[\s\S]*?\n    }\n/.exec(eng), d = /function decorateSteppers[\s\S]*?\n    }\n/.exec(eng); return !!m && !!d && !/innerHTML|cloneNode|layer-|offset|rotation/.test(m[0] + d[0]); })());
    check('the engine moves the input (take(), a marker stays), keeps its listeners off it (the key handler is bound to the wrapper: keyEl), sets readOnly + inputmode itself and gives them back at release', /take\(iid, c\.root, c\.chevrons\)/.test(eng) && /keyEl: c\.root/.test(eng) && /readonly: false/.test(eng) && /d\.input\.readOnly = d\.saved\.readOnly/.test(eng) && /eachSurface\(function \(st\) \{\s*undecorateSteppers\(st\);/.test(eng));
    check('the native number spinners are hidden for every stepper input (CSS above the phone block): -webkit-appearance none on the spin buttons and textfield appearance on `.stepper input[type="number"]`', /\.stepper input\[type="number"\]::-webkit-outer-spin-button,\s*\.stepper input\[type="number"\]::-webkit-inner-spin-button \{\s*-webkit-appearance: none;/.test(CSS) && /\.stepper input\[type="number"\] \{[^}]*-moz-appearance: textfield;[^}]*appearance: textfield;/.test(CSS));
});
T('layer-steppers-mutants', () => {
    const env = { ids: idSet };
    const mut = (name, fn, re) => { const c = clone(config); fn(c); const p = validate(c, env); check(`validate rejects: ${name}`, p.some(m => re.test(m)), p.join(' ; ') || 'no problem found'); };
    mut('a stepper on an input that is not in index.html', c => { c.sheets.layer.steppers['layer-nirgends-input'] = clone(c.sheets.layer.steppers['layer-offset-x-input']); }, /the input is not in index\.html/);
    mut('a stepper input that is also a row item', c => { c.sheets.layer.blocks[1][1].items.push({ id: 'layer-rotation-input', w: 60 }); }, /also a row item|listed twice/);
    mut('a step of 0', c => { c.sheets.layer.steppers['layer-offset-x-input'].step = 0; }, /step must be a positive number/);
    mut('no step', c => { delete c.sheets.layer.steppers['layer-rotation-input'].step; }, /step must be a positive number/);
    mut('wrap without min and max', c => { delete c.sheets.layer.steppers['layer-rotation-input'].max; }, /wrap needs min and max/);
    mut('a fractional round', c => { c.sheets.layer.steppers['layer-offset-y-input'].round = 0.5; }, /round must be a whole number/);
    mut('an icon that is not defined', c => { c.sheets.layer.steppers['layer-offset-y-input'].icon = 'arrow-left'; }, /the icon arrow-left is not defined/);
    mut('a missing chevron', c => { delete c.icons['chevron-up']; }, /chevron-up is missing/);
    mut('a name without a dictionary key', c => { delete c.sheets.layer.steppers['layer-offset-x-input'].more.i18n; }, /more needs an i18n key and a German text/);
    mut('a name without its German text', c => { c.sheets.layer.steppers['layer-offset-x-input'].name.text = ''; }, /name needs an i18n key and a German text/);
    mut('the stepper items too wide at 320 (117 with no narrow width in the offset row)', c => { delete c.sheets.layer.blocks[1][0].items[0].wMin; delete c.sheets.layer.blocks[1][0].items[1].wMin; }, /even with its narrow widths/);
});


console.log('\n== the Netz sheet in rows (sheets redesign, commit 4a) ==');
T('netz-overlay', () => {
    const ov = config.overlays.netz, rows = [].concat.apply([], ov.blocks), item = id => { for (const r of rows) for (const i of r.items) if (i.id === id) return i; };
    const rowW = (row, key) => row.items.reduce((a, i) => a + (i.fluid ? 0 : key === 'min' && i.wMin ? i.wMin : i.w), 0) + 8 * (row.items.length - 1);
    check('the Netz overlay is data: #more-netz itself is the content (it has its own UI.overlay in ui-net.js), listed by the Netz tab only; two blocks of 1 and 4 rows, six items, each once, every id in index.html once', ov.content === 'more-netz' && JSON.stringify(config.tabs.netz.overlays) === '["netz"]' && config.tabs.form.overlays === undefined && config.tabs.farbe.overlays === undefined && ov.blocks.length === 2 && ov.blocks[0].length === 1 && ov.blocks[1].length === 4 && rows.reduce((a, r) => a + r.items.length, 0) === 6 && rows.every(r => r.items.every(i => ids.filter(x => x === i.id).length === 1)) && ids.filter(x => x === 'more-netz').length === 1);
    check('block 1 = the strength and focus exact fields (steppers since 4b: 117 + 8 + 117 = 242, 226 narrow); block 2 = the domain row 160 (3 x 48 + 2 x 8), the macro row 192 (3 x 58.5 + 16), the Alternate wrapper 48, the readout (fluid, 20px high)', JSON.stringify(ov.blocks[0][0].items.map(i => i.id)) === '["net-strength-exact","net-focus-exact"]' && rowW(ov.blocks[0][0]) === 242 && rowW(ov.blocks[0][0], 'min') === 226 && item('net-domain-row').w === 160 && item('net-macro-row').w === 192 && item('net-geo-row').w === 48 && item('net-readout').fluid === true && item('net-readout').w === undefined && ov.blocks[1][3].h === 20 && ov.blocks[1].slice(0, 3).every(r => r.h === undefined));
    const H = o => API.sheetHeight(config, 'netz', o);
    check('the expected height at 375: 16 + 48 + 16 + 48 + 8 + 20 + 16 = 172 for the common case (Field: no macro row, no Alternate); 228 with the macro row, 228 with Alternate, 284 with both; the sheet keeps max-height 80dvh and scrolls', H({ hide: ['net-macro-row', 'net-geo-row'] }) === 172 && H({ hide: ['net-geo-row'] }) === 228 && H({ hide: ['net-macro-row'] }) === 228 && H() === 284, [H({ hide: ['net-macro-row', 'net-geo-row'] }), H({ hide: ['net-geo-row'] }), H({ hide: ['net-macro-row'] }), H()].join());
    check('at 320 (288 available) every row of the overlay fits as it is (no wrap row): the widest is the macro row (192)', rows.every(r => rowW(r, 'min') <= 288) && rows.every(r => !r.wrap));
    check('the elements the sheet needs have ids: the three domain buttons (net-domain-single, net-domain-tiled, net-field-btn), the readout, the exact fields; the domain row and the macro row wrap the buttons', ['net-domain-single', 'net-domain-tiled', 'net-field-btn', 'net-readout', 'net-strength-exact', 'net-focus-exact', 'net-macro-row', 'net-geo-row', 'net-domain-row'].every(id => ids.includes(id)) && /id="net-domain-row"[\s\S]{0,900}id="net-domain-single"[\s\S]{0,700}id="net-domain-tiled"[\s\S]{0,700}id="net-field-btn"/.test(htmlNoComments));
    check('sketch.js keeps the hooks the rows follow: it shows and hides the macro row, the Alternate wrapper and the Alternate button with the `hidden` attribute, and the Field button is natively disabled (no reason can reach the user: a native disabled button fires no click - ROADMAP)', /macroRow\.elt\.hidden = /.test(read('SKETCH_JS', 'sketch.js')) && /geoRow\.elt\.hidden = /.test(read('SKETCH_JS', 'sketch.js')) && /alternateBtn\.elt\.hidden = /.test(read('SKETCH_JS', 'sketch.js')) && /fieldBtn\.elt\.disabled = !fieldOk/.test(read('SKETCH_JS', 'sketch.js')));
    const eng = ENGINE.replace(/\/\/.*$/gm, '');
    check('the engine is control-agnostic here too: buildOverlay() names no id and reads config.overlays (an inline host may switch the steppers off: host.steppers === false, name some: a list of ids; and park items: host.park); an item is hidden when it is, or when all its element children are (itemHidden); the surface loop builds it for a surface whose host kind is overlay', (() => { const m = /function buildOverlay\(oid, st, host\)[\s\S]*?\n    }\n/.exec(eng); return !!m && !/net-|more-netz|layer-/.test(m[0]) && /config\.overlays/.test(m[0]) && /function itemHidden/.test(eng) && /host\.kind === 'overlay'\) buildOverlay\(host\.id, st, host\)/.test(eng); })());
});
T('netz-overlay-mutants', () => {
    const env = { ids: idSet };
    const mut = (name, fn, re) => { const c = clone(config); fn(c); const p = validate(c, env); check(`validate rejects: ${name}`, p.some(m => re.test(m)), p.join(' ; ') || 'no problem found'); };
    mut('a control twice in the Netz overlay (the domain row again in block 1)', c => { c.overlays.netz.blocks[0][0].items.push({ id: 'net-domain-row', w: 160 }); }, /net-domain-row is listed twice/);
    mut('a control of the overlay also in a panel row (the readout in Achsen)', c => { c.subtabs.achsen.rows[0].items.push({ id: 'net-readout', w: 20 }); }, /net-readout is listed twice/);
    mut('a row wider than 343 (the macro row 340 + the Alternate wrapper)', c => { c.overlays.netz.blocks[1][1].items[0].w = 340; c.overlays.netz.blocks[1][1].items.push({ id: 'net-geo-row', w: 48 }); c.overlays.netz.blocks[1].splice(2, 1); }, /wide, more than the 343px|more than the 343px/);
    mut('an id that is not in index.html', c => { c.overlays.netz.blocks[0][0].items.push({ id: 'net-nirgends', w: 10 }); }, /neither in index\.html nor created/);
    mut('an overlay whose content id is not in index.html', c => { c.overlays.netz.content = 'more-nirgends'; }, /more-nirgends/);
    mut('an overlay no tab lists', c => { c.tabs.netz.overlays = []; }, /overlay netz is defined but no tab lists it/);
    mut('a tab that lists an overlay that is not defined', c => { c.tabs.farbe.overlays = ['nirgends']; }, /overlay nirgends is not defined/);
    mut('the readout with a width (a fluid item must have none)', c => { c.overlays.netz.blocks[1][3].items[0].w = 100; }, /fluid but has a width or shares its row/);
    mut('the readout sharing its row', c => { c.overlays.netz.blocks[1][3].items.push({ id: 'net-geo-row', w: 48 }); c.overlays.netz.blocks[1].splice(2, 1); }, /fluid but has a width or shares its row/);
    mut('a bad row height', c => { c.overlays.netz.blocks[1][3].h = -4; }, /bad height/);
    mut('an empty block list', c => { c.overlays.netz.blocks = []; }, /blocks must be a non-empty list/);
    mut('an overlay without blocks', c => { delete c.overlays.netz.blocks; }, /no blocks/);
});
T('netz-overlay-css', () => {
    const marker = CSS.indexOf('=== Phone layout ('), block = CSS.slice(marker, PHONE_END), rs = rules(block.slice(block.indexOf('*/') + 2));
    const one = sel => rs.filter(r => r.sel.replace(/\s+/g, ' ') === sel);
    const mine = rs.filter(r => /#more-netz|\.ph-sheet-row (#net|\.net|>)|#net-(readout|focus-hint|macro-hint|field-hint|field-info|size-hint)|\.overlay\.ph-sheet-rows/.test(r.sel));
    check('the Netz sheet\'s rules (' + mine.length + ') all start with html.ph and sit in the phone media query, none above the block', mine.length >= 14 && mine.every(r => r.at[0] === '@media (max-width: 767px)' && r.sel.split(',').every(x => /^\s*html\.ph[\s\[.#]/.test(x))));
    check('the overlay is a column 16px apart (gap: var(--sp-3)); the leftover strength section and #net-group take no room (display: none) so no empty container adds a gap', /flex-direction:\s*column/.test(one('html.ph .overlay.ph-sheet-rows')[0].body) && /gap:\s*var\(--sp-3\)/.test(one('html.ph .overlay.ph-sheet-rows')[0].body) && rs.some(r => /#more-netz\.ph-sheet-rows > \.overlay-section/.test(r.sel) && /#more-netz\.ph-sheet-rows > #net-group/.test(r.sel) && /display:\s*none/.test(r.body)));
    const hintRule = rs.find(r => /#net-focus-hint/.test(r.sel));
    check('the five hints and the macro title are parked hidden (display: none): #net-focus-hint, #net-macro-hint, #net-field-hint, #net-field-info, #net-size-hint, and the macro row\'s label', !!hintRule && ['#net-focus-hint', '#net-macro-hint', '#net-field-hint', '#net-field-info', '#net-size-hint', '#net-macro-row > label'].every(x => hintRule.sel.includes(x)) && /display:\s*none/.test(hintRule.body));
    const dom = one('html.ph .ph-sheet-row .net-domain-btn, html.ph .ph-sheet-row #net-alternate-btn');
    check('the three domain buttons and Alternate are 48 x 48 icon buttons: the text is emptied visually (font-size 0, it stays the accessible name), width and height --target', dom.length === 1 && /width:\s*var\(--target\)/.test(dom[0].body) && /height:\s*var\(--target\)/.test(dom[0].body) && /font-size:\s*0/.test(dom[0].body) && /position:\s*relative/.test(dom[0].body));
    const icons = ['#net-domain-single', '#net-domain-tiled', '#net-field-btn', '#net-alternate-btn'].map(id => rs.find(r => r.sel === 'html.ph .ph-sheet-row ' + id + '::before'));
    check('each of the four has its own mask icon (a data-URI SVG in currentColor, like Net lines in the tool row): single tile, separated tiles, continuous grid, mirrored tiles; four different drawings', icons.every(r => r && /mask:\s*url\("data:image\/svg\+xml,/.test(r.body) && /-webkit-mask:/.test(r.body)) && new Set(icons.map(r => r.body)).size === 4);
    check('...and in each rule the prefixed and the standard mask are the SAME drawing (a browser reads one of them)', icons.every(r => { const m = /-webkit-mask:\s*(url\("[^"]+"\))/.exec(r.body), n = /[^-]mask:\s*(url\("[^"]+"\))/.exec(r.body); return !!m && !!n && m[1] === n[1]; }));
    const before = one('html.ph .ph-sheet-row .net-domain-btn::before, html.ph .ph-sheet-row #net-alternate-btn::before');
    check('the icon box is 20px and centred and takes the text colour (so the active button inverts it)', before.length === 1 && /width:\s*20px/.test(before[0].body) && /background-color:\s*currentColor/.test(before[0].body) && /translate\(-50%, -50%\)/.test(before[0].body));
    check('a hidden button or row stays hidden whatever display its class gives it: the macro row, the Alternate wrapper and button, the domain buttons carry [hidden] rules', rs.some(r => /#net-macro-row\[hidden\]/.test(r.sel) && /#net-geo-row\[hidden\]/.test(r.sel) && /display:\s*none/.test(r.body)) && rs.some(r => /#net-alternate-btn\[hidden\]/.test(r.sel) && /display:\s*none/.test(r.body)));
    check('the exact fields in block 1 are 60px wide and --target high (typed fields until 4b), a locked one looks disabled (aria-disabled: the reason is the lock\'s)', one('html.ph .ph-sheet-row > input.exact-field').length === 1 && /width:\s*60px/.test(one('html.ph .ph-sheet-row > input.exact-field')[0].body) && /height:\s*var\(--target\)/.test(one('html.ph .ph-sheet-row > input.exact-field')[0].body) && rs.some(r => /input\.exact-field\[aria-disabled="true"\]/.test(r.sel)));
    check('every gap, margin and padding in them is on the scale (var(--sp-N) or 0)', mine.every(r => (r.body.match(/\b(gap|margin|padding)[a-z-]*:\s*[^;]+/g) || []).every(d => !/\d+px/.test(d))));
});


console.log('\n== the fine steppers and the offset display (sheets redesign, commit 4b) ==');
T('netz-fine', () => {
    const ov = config.overlays.netz, sp = ov.steppers, NET = read('UI_NET_JS', 'ui-net.js');
    check('the Netz overlay has two steppers, on the two exact fields; they are row items themselves (the wrapper takes the field\'s place in its row)', JSON.stringify(Object.keys(sp)) === '["net-strength-exact","net-focus-exact"]' && ov.blocks[0][0].items.map(i => i.id).join() === 'net-strength-exact,net-focus-exact');
    check('step 0.01, two decimals written (fixed 2) and rounded (round 2), no typing (readonly, inputmode none), icons sliders (strength) and target (focus)', Object.keys(sp).every(k => sp[k].step === 0.01 && sp[k].round === 2 && sp[k].fixed === 2 && sp[k].noTyping === true) && sp['net-strength-exact'].icon === 'sliders' && sp['net-focus-exact'].icon === 'target' && config.icons.sliders.length >= 3 && config.icons.target.length >= 3);
    const m1 = /bindExact\(strengthExact, strengthInput, (-?[\d.]+), (-?[\d.]+),/.exec(NET), m2 = /bindExact\(focusExact, focusInput, (-?[\d.]+), (-?[\d.]+),/.exec(NET);
    check('the limits are the ones bindExact has in ui-net.js (read from its source): strength ' + (m1 && m1[1] + '..' + m1[2]) + ', focus ' + (m2 && m2[1] + '..' + m2[2]) + ' - so the stepper never writes what bindExact would clamp', !!m1 && !!m2 && sp['net-strength-exact'].min === Number(m1[1]) && sp['net-strength-exact'].max === Number(m1[2]) && sp['net-focus-exact'].min === Number(m2[1]) && sp['net-focus-exact'].max === Number(m2[2]));
    check('names from the dictionary (net.strengthFine / net.focusFine and their .more / .less), the German fallback in the config', sp['net-strength-exact'].name.i18n === 'net.strengthFine' && sp['net-focus-exact'].name.i18n === 'net.focusFine' && sp['net-strength-exact'].more.i18n === 'net.strengthFine.more' && sp['net-focus-exact'].less.i18n === 'net.focusFine.less' && sp['net-strength-exact'].name.text === 'Stärke fein' && sp['net-focus-exact'].name.text === 'Fokus fein');
    const rowW = (row, key) => row.items.reduce((a, i) => a + (key === 'min' && i.wMin ? i.wMin : i.w), 0) + 8 * (row.items.length - 1);
    check('block 1 is two steppers: 117 + 8 + 117 = 242 (226 at 320, 109 each); the sheet stays 172px (common case), 228, 284', rowW(ov.blocks[0][0]) === 242 && rowW(ov.blocks[0][0], 'min') === 226 && API.sheetHeight(config, 'netz', { hide: ['net-macro-row', 'net-geo-row'] }) === 172 && API.sheetHeight(config, 'netz') === 284);
    check('the panel\'s own coarse steppers stay: the strength and focus steppers of ui-net.js still use step 0.1 (gridStep: multiples of 10 percent)', /function gridStep\(p, dir, lo, hi\)/.test(NET) && /\(Math\.floor\(p \/ 10\) \+ 1\) \* 10/.test(NET));
    check('ui-net.js\'s setLocked() leaves readOnly alone on a field with data-stepper (the layout owns it) and still sets the lock (UI.setDisabled)', /function setLocked\(field, why\) \{\s*if \(!field\.hasAttribute\('data-stepper'\) && field\.readOnly !== !!why\) field\.readOnly = !!why;\s*UI\.setDisabled\(field, why\);\s*\}/.test(NET));
    const eng = ENGINE.replace(/\/\/.*$/gm, '');
    check('the engine marks a decorated no-typing input with data-stepper and removes the mark at release, mirrors an input\'s lock onto its stepper (syncLocks: UI.setDisabled on the root with the input\'s reason, on every tick and on a change of aria-disabled), and asks for a tick after release', /setAttribute\('data-stepper', ''\)/.test(eng) && /removeAttribute\('data-stepper'\)/.test(eng) && /function syncLocks/.test(eng) && /UI\.setDisabled\(d\.root, locked \?/.test(eng) && /attributeFilter: \['aria-disabled', 'data-reason'\]/.test(eng) && /win\.uiSync\(\)/.test(eng));
    check('the Fokus stepper of the panel is untouched: it stays disabled with its reason for Aus and Geo (the follow entry of net-focus-stepper), ui-net.js still reads that reason for the exact field', config.follow['net-focus-stepper'].mode === 'disable' && config.follow['net-focus-stepper'].reason === 'Der Fokus gilt für Netzart 1 mit Sin und Tan.' && /UI\.isDisabled\(focusRoot\) \? focusRoot\.dataset\.reason/.test(NET));
});
T('display', () => {
    const sp = config.sheets.layer.steppers, eng = ENGINE.replace(/\/\/.*$/gm, '');
    check('the three layer steppers (offset X, offset Y, rotation) DISPLAY at most one decimal: display { decimals: 1 } on each', ['layer-offset-x-input', 'layer-offset-y-input', 'layer-rotation-input'].every(k => sp[k].display && sp[k].display.decimals === 1) && Object.keys(config.overlays.netz.steppers).every(k => config.overlays.netz.steppers[k].display === undefined));
    check('the display layer is an own `value` accessor on the INPUT (the sketch and the events read the full value; the native value shows the rounded one) made and undone by the engine: no change to sketch.js, which still writes .value(layer.offsetX) and reads parseFloat(.value())', /function showRounded/.test(eng) && /Object\.defineProperty\(input, 'value', \{ configurable: true/.test(eng) && /delete input\.value/.test(eng) && /offsetXInput\.value\(layer\.offsetX\)/.test(read('SKETCH_JS', 'sketch.js')) && /parseFloat\(offsetXInput\.value\(\)\) \|\| 0/.test(read('SKETCH_JS', 'sketch.js')));
    check('the rounding is a display function of the text only (displayOf): it never changes the stored text and leaves anything that is not a number as it is', /function displayOf\(raw, decimals\)/.test(eng) && /Math\.round\(n \* f\) \/ f/.test(eng) && /if \(t\.trim\(\) === '' \|\| !isFinite\(n\)\) return t;/.test(eng));
});
T('netz-fine-css', () => {
    const marker = CSS.indexOf('=== Phone layout ('), block = CSS.slice(marker, PHONE_END), rs = rules(block.slice(block.indexOf('*/') + 2));
    const one = sel => rs.filter(r => r.sel.replace(/\s+/g, ' ') === sel);
    const rule = one('html.ph #more-netz .stepper > input.exact-field');
    check('the exact field inside its stepper is the display like the other steppers\' fields: --target wide, no frame, transparent, tabular figures, centred (html.ph #more-netz .stepper > input.exact-field), at 320px 40px wide in a nested @media (max-width: 339px)', rule.length === 2 && rule.some(r => r.at.length === 1 && /width:\s*var\(--target\)/.test(r.body) && /border:\s*0/.test(r.body) && /background:\s*transparent/.test(r.body) && /text-align:\s*center/.test(r.body)) && rule.some(r => r.at.length === 2 && r.at[1] === '@media (max-width: 339px)' && /width:\s*40px/.test(r.body)));
    check('a locked exact field inside a stepper looks disabled (aria-disabled), all inside the phone media query with html.ph', one('html.ph #more-netz .stepper > input.exact-field[aria-disabled="true"]').length === 1 && one('html.ph #more-netz .stepper > input.exact-field[aria-disabled="true"]')[0].at[0] === '@media (max-width: 767px)' && /color:\s*var\(--color-disabled\)/.test(one('html.ph #more-netz .stepper > input.exact-field[aria-disabled="true"]')[0].body));
    check('the 4a rule for the PLAIN exact field (a direct child of the row) stays for the case without UI.stepper', one('html.ph .ph-sheet-row > input.exact-field').length === 1);
});
T('netz-fine-mutants', () => {
    const env = { ids: idSet };
    const mut = (name, fn, re) => { const c = clone(config); fn(c); const p = validate(c, env); check(`validate rejects: ${name}`, p.some(m => re.test(m)), p.join(' ; ') || 'no problem found'); };
    mut('an overlay stepper on an input that is not a row item (Reverse)', c => { c.overlays.netz.steppers['net-reverse-btn'] = clone(c.overlays.netz.steppers['net-focus-exact']); }, /must be a row item of the overlay|input must be a row item/);
    mut('an overlay stepper whose field is not a row item (the strength field dropped from its row)', c => { c.overlays.netz.blocks[0][0].items = [{ id: 'net-focus-exact', w: 117, wMin: 109 }]; }, /must be a row item/);
    mut('max below min', c => { c.overlays.netz.steppers['net-focus-exact'].max = -2; }, /max must be above min/);
    mut('a step of 0', c => { c.overlays.netz.steppers['net-strength-exact'].step = 0; }, /step must be a positive number/);
    mut('fixed that is not a whole number of decimals', c => { c.overlays.netz.steppers['net-strength-exact'].fixed = 1.5; }, /fixed must be a whole number/);
    mut('a display without decimals', c => { c.sheets.layer.steppers['layer-offset-x-input'].display = {}; }, /display needs a whole number of decimals/);
    mut('a display with negative decimals', c => { c.sheets.layer.steppers['layer-offset-y-input'].display = { decimals: -1 }; }, /display needs a whole number of decimals/);
    mut('the target icon missing', c => { delete c.icons.target; }, /the icon target is not defined/);
    mut('a name without a key (the focus stepper)', c => { delete c.overlays.netz.steppers['net-focus-exact'].name.i18n; }, /name needs an i18n key/);
    mut('the two steppers too wide at 320 (117 without the narrow width)', c => { delete c.overlays.netz.blocks[0][0].items[0].wMin; delete c.overlays.netz.blocks[0][0].items[1].wMin; c.overlays.netz.blocks[0][0].items.push({ id: 'net-domain-row', w: 160 }); c.overlays.netz.blocks[1].shift(); }, /even with its narrow widths|more than the/);
});


console.log('\n== the timeline sheet (sheets redesign, commit 5a) ==');
T('timeline-sheet', () => {
    const sh = config.sheets.timeline, rows = [].concat.apply([], sh.blocks);
    const rowW = (row, key) => row.items.reduce((a, i) => a + (i.fluid ? 0 : key === 'min' && i.wMin ? i.wMin : i.w), 0) + 8 * (row.items.length - 1);
    check('the timeline sheet is data: three blocks; block 1 = the icon row (286px) and the readout (fluid, 20px high); block 2 = the pairing view: three rows (the chips, fluid; the moves 160 + the variant group 155, a wrap row; [list][filter][reset] 48 + 48 + 48), every item behind the gate ph-tl-editor-show; block 3 = the list: the header and the list (both fluid) behind ph-tl-list-show; the elements the two views make are named in createdByScript; the old editor is no row item any more', sh.blocks.length === 3 && sh.blocks[0].length === 2 && sh.blocks[1].length === 3 && sh.blocks[2].length === 2 && sh.blocks[2].every(r => r.items[0].fluid === true && r.items[0].gate === 'ph-tl-list-show') && sh.blocks[2][0].items[0].id === 'ph-tl-listhead' && sh.blocks[2][1].items[0].id === 'ph-tl-list' && sh.blocks[0][0].items[0].id === 'ph-tl-icons' && sh.blocks[0][0].items[0].w === 286 && sh.blocks[0][1].h === 20 && sh.blocks[0][1].items[0].id === 'ph-tl-readout' && sh.blocks[0][1].items[0].fluid === true && sh.blocks[1][0].items[0].id === 'ph-tl-chips' && sh.blocks[1][0].items[0].fluid === true && sh.blocks[1][1].wrap === true && sh.blocks[1][1].items.map(i => i.id + ':' + i.w).join() === 'ph-tl-moves:160,ph-tl-variant:155' && sh.blocks[1][2].items.map(i => i.id + ':' + i.w).join() === 'ph-tl-listbtn:48,ph-tl-conclusive:48,ph-tl-reset:48' && rows.slice(2, 5).every(r => r.items.every(i => i.gate === 'ph-tl-editor-show')) && !rows.some(r => r.items.some(i => i.id === 'timeline-pairing')) && ['ph-tl-icons', 'ph-tl-readout'].every(id => config.createdByScript[id] === 'ui-phone-timeline.js') && ['ph-tl-chips', 'ph-tl-moves', 'ph-tl-variant', 'ph-tl-reset', 'ph-tl-listbtn', 'ph-tl-listhead', 'ph-tl-list'].every(id => config.createdByScript[id] === 'ui-phone-pairing.js') && ids.filter(x => x === 'timeline-pairing').length === 1);
    check('the icon row is 48 + 8 + 9 + 8 + 48 + 8 + 84 + 8 + 9 + 8 + 48 = 286px: it fits 343 and 288 at 320px (no wrap); the pairing row is 160 + 8 + 155 = 323px: it fits 343, not 288, so it wraps (exactly: validate() asks for the flag), and its parts fit 288 alone', sh.blocks[0][0].items[0].w === 48 * 3 + 84 + 2 * 9 + 5 * 8 && rowW(sh.blocks[0][0], 'min') <= 288 && !sh.blocks[0][0].wrap && rowW(sh.blocks[1][1], 'min') === 323 && rowW(sh.blocks[1][1], 'min') > 288 && sh.blocks[1][1].items.every(i => i.w <= 288) && rows.filter(r => r.wrap).length === 1);
    const H = o => API.sheetHeight(config, 'timeline', o), G = ['ph-tl-editor-show'];
    check('the heights: CLOSED at 375 (and at 320, 430) 16 + 48 + 8 + 20 + 16 = 108px; OPEN 16 + 48 + 8 + 20 + 16 + (48 + 8 + 48 + 8 + 48) + 16 = 284px; OPEN at 320, where the pairing row wraps into two lines, 284 + 56 = 340px; the LIST state (one list row counted) 16 + 48 + 8 + 20 + 16 + (48 + 8 + 48) + 16 = 228px', H() === 108 && H({ narrow: true }) === 108 && H({ gates: G }) === 284 && H({ gates: G, narrow: true }) === 340 && H({ gates: ['ph-tl-list-show'] }) === 228);
    check('the timeline sheet is listed by all three tabs, the old keys of the sheet (host, label, trigger, open) are as they were in 1b', ['form', 'farbe', 'netz'].every(t => config.tabs[t].sheets.includes('timeline')) && sh.host === 'ph-sheet-timeline' && sh.label === 'Zeitleiste: Mehr' && sh.content === 'timeline-group' && sh.trigger.selector === '.ts-more' && sh.open.hasClass === 'ts-open');
    const eng = ENGINE.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    check('the engine knows the GATE as a generic rule (an item counts as hidden unless the content has the class) and names no timeline id', /gates\[it\.id\] = it\.gate/.test(eng) && /r\.content\.classList\.contains\(r\.gates\[id\]\)/.test(eng) && !/timeline|ph-tl-|pairing/.test(eng));
    check('the parked old pieces keep their ids in index.html (the icon buttons forward to two of them): #timeline-keyframe-list, #timeline-net-state, #timeline-status, #btn-clear-timeline', ['timeline-keyframe-list', 'timeline-net-state', 'timeline-status', 'btn-clear-timeline'].every(id => ids.filter(x => x === id).length === 1));
});
T('timeline-sheet-mutants', () => {
    const env = { ids: idSet };
    const mut = (name, fn, re) => { const c = clone(config); fn(c); const p = validate(c, env); check(`validate rejects: ${name}`, p.some(m => re.test(m)), p.join(' ; ') || 'no problem found'); };
    mut('a control twice in the timeline sheet (the readout again in block 2)', c => { c.sheets.timeline.blocks[1].push({ items: [{ id: 'ph-tl-readout', fluid: true }] }); }, /ph-tl-readout is listed twice/);
    mut('the pairing row without its wrap flag (323px do not fit the 288px of a 320px phone)', c => { delete c.sheets.timeline.blocks[1][1].wrap; }, /even with its narrow widths/);
    mut('the icon row marked wrap although it fits 288px', c => { c.sheets.timeline.blocks[0][0].wrap = true; }, /is marked wrap but fits/);
    mut('the pairing row widened beyond 343px', c => { c.sheets.timeline.blocks[1][1].items[1].w = 200; }, /more than the 343px/);
    mut('an element no script makes (createdByScript lost for the icon row)', c => { delete c.createdByScript['ph-tl-icons']; }, /ph-tl-icons is neither in index\.html nor created by a named script/);
    mut('the icon row wider than 343', c => { c.sheets.timeline.blocks[0][0].items[0].w = 350; }, /wide, more than the 343px|more than the 343px/);
    mut('the icon row wider than 288 without a wrap (the narrow phone)', c => { c.sheets.timeline.blocks[0][0].items[0].w = 300; }, /even with its narrow widths/);
    mut('the readout given a width', c => { c.sheets.timeline.blocks[0][1].items[0].w = 100; }, /fluid but has a width or shares its row/);
    mut('a bad gate (not a class name)', c => { c.sheets.timeline.blocks[1][0].items[0].gate = 'Not A Class!'; }, /bad gate/);
    mut('a gate that is a number', c => { c.sheets.timeline.blocks[1][0].items[0].gate = 5; }, /bad gate/);
    mut('a pairing view container that no script makes (createdByScript lost for the chips)', c => { delete c.createdByScript['ph-tl-chips']; }, /ph-tl-chips is neither in index\.html nor created by a named script/);
    mut('the sheet\'s content id unknown', c => { c.sheets.timeline.content = 'timeline-nirgends'; }, /timeline-nirgends/);
    mut('an id that is nowhere (the readout misspelled)', c => { c.sheets.timeline.blocks[0][1].items[0].id = 'ph-tl-readot'; }, /ph-tl-readot is neither in index\.html nor created/);
});
T('timeline-sheet-css', () => {
    const marker = CSS.indexOf('=== Phone layout ('), block = CSS.slice(marker, PHONE_END), rs = rules(block.slice(block.indexOf('*/') + 2));
    const one = sel => rs.filter(r => r.sel.replace(/\s+/g, ' ') === sel);
    const mine = rs.filter(r => /#timeline-group|ph-tl-|#ph-tl-|#timeline-pairing/.test(r.sel));
    check('the timeline sheet\'s rules (' + mine.length + ') all start with html.ph and sit in the phone media query, none above the block', mine.length >= 8 && mine.every(r => r.at[0] === '@media (max-width: 767px)' && r.sel.split(',').every(x => /^\s*html\.ph[\s\[.#:]/.test(x))));
    const park = rs.find(r => /#timeline-keyframe-list/.test(r.sel) && /#timeline-net-state/.test(r.sel));
    check('the keyframe list, the net box, the status span and the text button\'s row are PARKED hidden (display: none, not removed): html.ph #timeline-group > .icon-row, > #timeline-keyframe-list, > #timeline-net-state, > #timeline-status', !!park && ['> .icon-row', '> #timeline-keyframe-list', '> #timeline-net-state', '> #timeline-status'].every(x => park.sel.includes(x)) && /display:\s*none/.test(park.body));
    check('#timeline-group takes no box of its own while the layout is on (display: contents, also without ts-open: the inline rule hides it, the sheet host does not need that)', one('html.ph #timeline-group, html.ph #timeline-group:not(.ts-open)').length === 1 && /display:\s*contents/.test(one('html.ph #timeline-group, html.ph #timeline-group:not(.ts-open)')[0].body));
    const sep = one('html.ph .ph-tl-sep')[0], btn = one('html.ph .ph-tl-btn')[0], icons = one('html.ph #ph-tl-icons')[0];
    check('the hairline is 1px wide, 32px high with 4px side margins (var(--sp-1)) and the hairline colour; the buttons are --target x --target; the icon row is a flex row left aligned with 8px gaps (var(--sp-2), the mock\'s: 286px with the select)', !!sep && /width:\s*1px/.test(sep.body) && /height:\s*32px/.test(sep.body) && /margin:\s*0 var\(--sp-1\)/.test(sep.body) && /background:\s*var\(--color-hairline\)/.test(sep.body) && !!btn && /width:\s*var\(--target\)/.test(btn.body) && /height:\s*var\(--target\)/.test(btn.body) && !!icons && /display:\s*flex/.test(icons.body) && /justify-content:\s*flex-start/.test(icons.body) && /gap:\s*var\(--sp-2\)/.test(icons.body));
    check('the trash is the danger colour (var(--danger), the token of the dialogs) and a disabled icon is grey (it wins over the danger colour: the rule comes after, with the attribute)', /color:\s*var\(--danger\)/.test(one('html.ph .ph-tl-trash')[0].body) && one('html.ph .ph-tl-btn[aria-disabled="true"]').length === 1 && rs.indexOf(one('html.ph .ph-tl-btn[aria-disabled="true"]')[0]) > rs.indexOf(one('html.ph .ph-tl-trash')[0]) && /--danger:/.test(HTML));
    const ro = one('html.ph #ph-tl-readout')[0];
    check('the readout is ONE line of 20px, 14px type, muted, no wrapping (the same look as the Netz readout)', !!ro && /(^|[;\s])height:\s*20px/.test(ro.body) && /font-size:\s*14px/.test(ro.body) && /line-height:\s*20px/.test(ro.body) && /color:\s*var\(--color-secondary\)/.test(ro.body) && /white-space:\s*nowrap/.test(ro.body));
    check('every gap, margin and padding of these rules is on the scale (var(--sp-N), 0)', mine.every(r => (r.body.match(/\b(gap|margin|padding)[a-z-]*:\s*[^;]+/g) || []).every(d => !/\d+px/.test(d))));
});

// ---- the labels carry a dictionary key (sheets redesign, commit 6a) ----
T('label-keys', () => {
    const env = { ids: idSet };
    const mut = (name, fn, re) => { const c = clone(config); fn(c); const p = validate(c, env); check(`validate rejects (labels): ${name}`, p.some(m => re.test(m)), p.join(' ; ') || 'no problem found'); };
    mut('a sub-tab without an i18n key', c => { delete c.subtabs.art.i18n; }, /subtab art: no i18n key/);
    mut('a sub-tab with an empty i18n key', c => { c.subtabs.zeit.i18n = ''; }, /subtab zeit: no i18n key/);
    mut('a sheet without an i18n key', c => { delete c.sheets.timeline.i18n; }, /sheet timeline: no i18n key/);
    mut('the tool row\'s name without a key', c => { delete c.names.tools.i18n; }, /names\.tools: no i18n key/);
    mut('the sub-tab row\'s name missing altogether', c => { delete c.names; }, /names\.subtabs: no text/);
    check('validate accepts the real config (the new fields are all there)', validate(config, { ids: idSet }).length === 0);
    const I = require(path.join(ROOT, 'ui-i18n.js'));
    const entries = [].concat(Object.keys(config.subtabs).map(k => ['subtab ' + k, config.subtabs[k].label, config.subtabs[k].i18n]), Object.keys(config.sheets).map(k => ['sheet ' + k, config.sheets[k].label, config.sheets[k].i18n]), ['tools', 'subtabs'].map(k => ['names.' + k, config.names[k].text, config.names[k].i18n]));
    check('every label of the config (' + entries.length + ': 7 sub-tabs, 3 sheets, 2 group names) has a key that is in the dictionary with a German and an English text, and the German text written here equals the dictionary German', entries.length === 12 && entries.every(e => I.has(e[2]) && I.DICT[e[2]].de === e[1] && typeof I.DICT[e[2]].en === 'string' && I.DICT[e[2]].en.trim() !== ''), entries.filter(e => !(I.has(e[2]) && I.DICT[e[2]].de === e[1])).map(e => e[0]).join());
    const src = fs.readFileSync(CFG_PATH, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
    const labels = src.match(/\blabel: '[^']*'/g) || [], keyed = src.match(/\blabel: '[^']*', i18n: '[a-z][\w.]*'/g) || [];
    check('source guard: every `label: \'...\'` in ui-phone-config.js (' + labels.length + ': sub-tabs and sheets) is followed by its i18n key (' + keyed.length + '); no label can be added without one', labels.length === 10 && keyed.length === labels.length);
    check('the names are keyed too: `names: { tools: { text, i18n }, subtabs: { text, i18n } }` in the source', /names: \{ tools: \{ text: '[^']+', i18n: 'phone\.tools' \}, subtabs: \{ text: '[^']+', i18n: 'phone\.subtabs' \} \}/.test(src));
    const eng = ENGINE.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
    check('the engine writes the sub-tab text, the group names and the host label through say(key, German text), and holds no German label of its own', /say\(config\.subtabs\[sid\]\.i18n, config\.subtabs\[sid\]\.label\)/.test(eng) && /say\(config\.names\.tools\.i18n, config\.names\.tools\.text\)/.test(eng) && /say\(config\.names\.subtabs\.i18n, config\.names\.subtabs\.text\)/.test(eng) && /'aria-label': say\(def\.i18n, def\.label\)/.test(eng) && !/'Werkzeuge'|'Unterbereiche'|textContent = config\.subtabs\[sid\]\.label/.test(eng));
});

T('registry', () => {
    const env = { ids: idSet }, R = config.surfaces;
    check('the surface registry exists with five surfaces in the order the engine applies them: layer, timeline, morph, netz, trails', !!R && Object.keys(R).join() === 'layer,timeline,morph,netz,trails');
    check('each surface says its tabs: layer and timeline every tab, netz the Netz tab, trails the Farbe tab', R.layer.tabs.join() === 'form,farbe,netz' && R.timeline.tabs.join() === 'form,farbe,netz' && R.netz.tabs.join() === 'netz' && R.trails.tabs.join() === 'farbe');
    check('the flags are unique: layer none, timeline sr-timeline, morph sr-morph, netz sr-netz, trails sr-trails (the gate classes of the twin rules; the general html.sr is set by the engine for any applied surface)', R.layer.flag === null && R.timeline.flag === 'sr-timeline' && R.morph.flag === 'sr-morph' && R.netz.flag === 'sr-netz' && R.trails.flag === 'sr-trails' && new Set(Object.values(R).map(x => x.flag).filter(Boolean)).size === 4);
    check('EVERY surface has its inline switch (a boolean); since C0b-3 it is ON for the Netz surface (the overlay content at 768px and up), since C0b-5 for the trails (the chip view in the Face Colors group), since C0b-6a for the timeline (the frame inside #timeline-group), OFF for layer only', Object.values(R).every(x => typeof x.inlineOn === 'boolean') && R.netz.inlineOn === true && R.trails.inlineOn === true && R.timeline.inlineOn === true && R.layer.inlineOn === false);
    check('the phone hosts are what the engine always had: the layer sheet, the timeline sheet, the Netz overlay (#more-netz) and the Spuren pane of the layout', R.layer.hosts.phone.kind === 'sheet' && R.layer.hosts.phone.id === 'layer' && R.timeline.hosts.phone.kind === 'sheet' && R.timeline.hosts.phone.id === 'timeline' && R.netz.hosts.phone.kind === 'overlay' && R.netz.hosts.phone.id === 'netz' && R.trails.hosts.phone.kind === 'pane' && R.trails.hosts.phone.id === 'spuren');
    check('tabs.<tab>.sheets and .overlays list exactly what the registry says (one source in effect): every tab the three sheets, Netz the overlay', ['form', 'farbe', 'netz'].every(t => config.tabs[t].sheets.join() === 'layer,timeline,morph') && config.tabs.netz.overlays.join() === 'netz' && !config.tabs.form.overlays && !config.tabs.farbe.overlays);
    check('the engine owns the classes: the flag names are in the registry data only; it sets html.sr (any surface) and the flag of each applied surface and removes them in release()', /html\.classList\.add\('sr'\)/.test(ENGINE) && /html\.classList\.add\(surfaceState\[n\]\.flag\)/.test(ENGINE) && /html\.classList\.remove\(surfaceState\[n\]\.flag\)/.test(ENGINE) && /html\.classList\.remove\('sr'\)/.test(ENGINE) && !/sr-(netz|trails|timeline)/.test(ENGINE.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '')));
    check('the engine names no surface and no id: apply = layout + surfaces; the surface loop reads config.surfaces; at 768px and up only a surface whose inlineOn is true is applied', /Object\.keys\(config\.surfaces \|\| \{\}\)/.test(ENGINE) && /sf\.inlineOn !== true/.test(ENGINE) && /mode === 'inline' && sf\.inlineOn/.test(ENGINE));
    const mut = (name, fn, re) => { const c = clone(config); fn(c); const p = validate(c, env); check(`validate rejects: ${name}`, p.some(m => re.test(m)), p.join(' ; ') || 'no problem found'); };
    mut('a surface without its inline switch', c => { delete c.surfaces.netz.inlineOn; }, /surface netz: no inline switch/);
    mut('an inline switch that is a string', c => { c.surfaces.trails.inlineOn = 'off'; }, /surface trails: no inline switch/);
    mut('two surfaces with the same flag', c => { c.surfaces.trails.flag = 'sr-netz'; }, /the flag sr-netz is also the flag of/);
    mut('a flag that is not an sr- class', c => { c.surfaces.netz.flag = 'netz'; }, /surface netz: the flag must be/);
    mut('a surface without a phone host', c => { delete c.surfaces.timeline.hosts.phone; }, /surface timeline: no phone host/);
    mut('a phone host sheet nobody defines', c => { c.surfaces.timeline.hosts.phone.id = 'nirgends'; }, /phone host sheet nirgends is not defined/);
    mut('a phone host overlay nobody defines', c => { c.surfaces.netz.hosts.phone.id = 'nirgends'; }, /phone host overlay nirgends is not defined/);
    mut('a phone host pane that is not a sub-tab', c => { c.surfaces.trails.hosts.phone.id = 'nirgends'; }, /phone host pane nirgends is not a sub-tab/);
    mut('a surface on a tab that does not exist', c => { c.surfaces.netz.tabs = ['netz', 'nirgends']; }, /surface netz: tabs must be/);
    mut('the inline switch on with no inline host', c => { c.surfaces.timeline.inlineOn = true; delete c.surfaces.timeline.hosts.inline; }, /surface timeline: the inline switch is on but there is no inline host/);
    mut('the inline switch on for a host the engine does not build (a popover)', c => { c.surfaces.timeline.hosts.inline.kind = 'popover'; }, /surface timeline: the inline switch is on but the engine builds no inline host of kind popover/);
    mut('the timeline content host that names no sheet', c => { c.surfaces.timeline.hosts.inline.sheet = 'nope'; }, /the inline host content names the sheet nope, which is not defined/);
    mut('the timeline content host with another content than the sheet\'s', c => { c.surfaces.timeline.hosts.inline.id = 'timeline-strip'; }, /the inline host content timeline-strip is not the content of the sheet timeline/);
    mut('the timeline content host listing a block the sheet does not have', c => { c.surfaces.timeline.hosts.inline.blocks = [0, 7]; }, /the inline host content lists blocks that the sheet does not have/);
    mut('the trails group host without its hostId', c => { delete c.surfaces.trails.hosts.inline.hostId; }, /surface trails: the inline host group has no hostId/);
    mut('the trails hostId that is an id of index.html', c => { c.surfaces.trails.hosts.inline.hostId = 'face-colors-list'; }, /the hostId face-colors-list is also an id of index\.html/);
    mut('the trails group host with an item nobody makes', c => { c.surfaces.trails.hosts.inline.items = ['ph-trail-chips', 'ph-nobody']; }, /the inline host group item ph-nobody is neither in index\.html nor made by a script/);
    mut('the trails group host with no items', c => { c.surfaces.trails.hosts.inline.items = []; }, /the inline host group lists no items/);
    mut('the trails group that is not in index.html', c => { c.surfaces.trails.hosts.inline.id = 'no-such-group'; }, /the inline host group no-such-group is not in index\.html/);
    mut('the registry and tabs.<tab>.sheets disagree (Form lists no timeline sheet)', c => { c.tabs.form.sheets = ['layer']; }, /tabs\.form\.sheets and the registry disagree about sheet timeline/);
    mut('the registry and tabs.<tab>.overlays disagree (Farbe lists the Netz overlay)', c => { c.tabs.farbe.overlays = ['netz']; }, /tabs\.farbe\.overlays and the registry disagree about overlay netz/);
    mut('no registry at all', c => { delete c.surfaces; }, /surfaces: no registry/);
    mut('the inline host decorates a stepper the overlay does not have', c => { c.surfaces.netz.hosts.inline.steppers = ['net-nope-exact']; }, /surface netz: the inline host's steppers must be true, false or a list of ids of the overlay's steppers/);
    mut('the inline host parks an id that is no item of the overlay', c => { c.surfaces.netz.hosts.inline.park = ['net-nope-exact']; }, /surface netz: the inline host's park must be a list of ids that are items of the overlay's blocks/);
    mut('the inline host\'s park is not a list', c => { c.surfaces.netz.hosts.inline.park = 'net-strength-exact'; }, /the inline host's park must be a list/);
    const ok = clone(config); ok.surfaces.netz.inlineOn = true;
    check('a surface with a switch ON and an inline host the engine builds (the Netz overlay) is accepted (the later Netz commit turns it on)', !validate(ok, env).some(m => /surface netz/.test(m)), validate(ok, env).join(' ; '));
});

T('timeline-desktop', () => {
    const region = CSS.slice(PHONE_END), R = rules(region), TL = R.filter(r => /^html\.sr-timeline:not\(\.ph\)/.test(r.sel)), t = config.surfaces.timeline, ih = t.hosts.inline;
    const TLV = fs.readFileSync(process.env.UI_PHONE_TIMELINE_JS || path.join(ROOT, 'ui-phone-timeline.js'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
    check('the timeline surface is ON at 768px and up (C0b-6a the frame, C0b-6b the pairing view): flag sr-timeline; the inline host is the CONTENT itself - #timeline-group - with ALL THREE blocks of the timeline sheet (the icon row and the readout, the pairing editor, the pairing list); the phone host (the sheet) is unchanged; the layout switch tells the timeline view to reset and then the pairing view to look again (the ORDER)', t.inlineOn === true && t.flag === 'sr-timeline' && ih.kind === 'content' && ih.id === 'timeline-group' && ih.sheet === 'timeline' && JSON.stringify(ih.blocks) === '[0,1,2]' && config.sheets.timeline.blocks.length === 3 && t.hosts.phone.kind === 'sheet' && t.hosts.phone.id === 'timeline' && config.sheets.timeline.content === 'timeline-group' && JSON.stringify(config.layoutSwitch) === '[["uiPhoneTimeline","reset"],["uiPhonePairing","refresh"]]');
    check('the engine calls the layout-switch hooks when the phone layout is built and when it is released (layoutSwitched(): config.layoutSwitch, by name, no view named in the engine) and validate() wants [global, method] pairs', (() => { const e = ENGINE.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ''); return /function layoutSwitched\(\) \{[\s\S]*?config\.layoutSwitch[\s\S]*?\}\n/.test(e) && (e.match(/layoutSwitched\(\)/g) || []).length === 3 && !/uiPhoneTimeline|uiPhonePairing/.test(e); })());
    check('the engine builds a content host by data: buildContent() names no id, reads config.sheets[host.sheet] and host.blocks, builds the blocks inside the content element (no sheet host, no UI.overlay, no trigger) and the surface loop calls it for kind content', (() => { const m = /function buildContent\(host, st\)[\s\S]*?\n    }\n/.exec(ENGINE.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '')); return !!m && !/timeline|ph-tl|ts-open/.test(m[0]) && /host\.sheet/.test(m[0]) && /host\.blocks/.test(m[0]) && /buildBlocks\(/.test(m[0]) && !/UI\.overlay|el\('div', 'overlay/.test(m[0]) && /host\.kind === 'content'\) buildContent\(host, st\)/.test(ENGINE); })());
    const by = sel => TL.find(r => r.sel === sel), P = 'html.sr-timeline:not(.ph) ', bd = r => (r ? r.body : '');
    check('the timeline rules for 768px and up (3, all html.sr-timeline:not(.ph), after the twins): the OPEN group (.ts-open, the open state stays the strip\'s own) is a flex column box with a FIXED width of --canvas-size (never fit-content), at most 100%, margins of (100% - --canvas-size) / 2 (stage e2b: the box is ONE line of the wrapping controls container whatever the layer "Mehr" block or another group does, and centred on the canvas: its left edge is the canvas\' left edge), padding 0, left aligned (text-align: left, align-items: stretch so every block and row starts at the group\'s left edge, no centring); a closed group keeps the base rule (display: none: no rule of the region sets display on it without .ts-open)', TL.length === 3 && /display:\s*flex/.test(bd(by(P + '#timeline-group.ts-open.ph-sheet-rows'))) && /flex-direction:\s*column/.test(bd(by(P + '#timeline-group.ts-open.ph-sheet-rows'))) && /width:\s*var\(--canvas-size\)/.test(bd(by(P + '#timeline-group.ts-open.ph-sheet-rows'))) && !/fit-content|shrink|max-content/.test(bd(by(P + '#timeline-group.ts-open.ph-sheet-rows'))) && /max-width:\s*100%/.test(bd(by(P + '#timeline-group.ts-open.ph-sheet-rows'))) && /margin-left:\s*max\(0px,\s*calc\(\(100% - var\(--canvas-size\)\) \/ 2\)\)/.test(bd(by(P + '#timeline-group.ts-open.ph-sheet-rows'))) && /padding:\s*0\b/.test(bd(by(P + '#timeline-group.ts-open.ph-sheet-rows'))) && /text-align:\s*left/.test(bd(by(P + '#timeline-group.ts-open.ph-sheet-rows'))) && !TL.some(r => /(justify-content|align-items|text-align):\s*center/.test(r.body)) && R.filter(r => /#timeline-group(?![-.\w:>])/.test(r.sel) && /display:\s*(flex|block|grid)/.test(r.body)).every(r => /\.ts-open/.test(r.sel)));
    check('...the blocks come BEFORE the old (parked) children (order: -1: the icon row, the readout, then the editor or the list: nothing moves when the editor opens); the pairing list is capped at FIVE rows: max-height: calc(5 * var(--target) + 4 * var(--sp-2)) (212px at 36, 232 at 48), the phone\'s 80dvh cap does not apply (no rule of the region mentions dvh); the old line-pairing editor stays parked (the twin) and no rule shows it again', /order:\s*-1/.test(bd(by(P + '#timeline-group > .ph-sheet-block'))) && /align-items:\s*flex-start/.test(bd(by(P + '#timeline-group > .ph-sheet-block'))) && /max-height:\s*calc\(5 \* var\(--target\) \+ 4 \* var\(--sp-2\)\)/.test(bd(by(P + '.ph-tl-list'))) && !/dvh/.test(TL.map(r => r.body).join(' ')) && /html\.sr-timeline #timeline-pairing \{ display: none; \}/.test(region) && !/#timeline-pairing:not\(\[hidden\]\)/.test(region) && !/\.ph-tl-segment \{ display: none; \}\n/.test(region.slice(region.indexOf('TIMELINE AT 768PX AND UP'))));
    check('the parked parts stay parked by the twins, never removed: the keyframe list, the net box, the status span and the text remove button are display: none under html.sr-timeline (one twin rule), the markup still holds them', /html\.sr-timeline #timeline-group > \.icon-row, html\.sr-timeline #timeline-group > #timeline-keyframe-list, html\.sr-timeline #timeline-group > #timeline-net-state, html\.sr-timeline #timeline-group > #timeline-status \{ display: none; \}/.test(region) && ['btn-clear-timeline', 'timeline-keyframe-list', 'timeline-net-state', 'timeline-status', 'timeline-pairing'].every(id => HTML.indexOf('id="' + id + '"') > 0));
    check('the icon buttons and the readout follow the token and the line of the phone sheet: .ph-tl-btn is var(--target) square, #ph-tl-readout 20px (the twins), and no html.sr-timeline rule fixes a size of 36px or 48px', (() => { const tw = R.filter(r => /^html\.sr-timeline /.test(r.sel)); const btn = tw.find(r => r.sel === 'html.sr-timeline .ph-tl-btn'), ro = tw.find(r => r.sel === 'html.sr-timeline #ph-tl-readout'); return !!btn && /width:\s*var\(--target\)/.test(btn.body) && /height:\s*var\(--target\)/.test(btn.body) && !!ro && /height:\s*20px/.test(ro.body) && !R.filter(r => /sr-timeline/.test(r.sel)).some(r => /(^|[;\s])(min-)?(width|height)\s*:\s*(48|36)px/.test(r.body)); })());
    check('the view needs no sheet: the toggle resets when the group loses ts-open (the open state of the inline group is the sheet\'s too) and sync() reads html.sr-timeline, not html.ph', /classList\.contains\('ts-open'\)/.test(TLV) && /classList\.contains\('sr-timeline'\)/.test(TLV) && !/classList\.contains\('ph'\)/.test(TLV));
});

T('trails-desktop', () => {
    const region = CSS.slice(PHONE_END), R = rules(region), CHIPS_SRC = fs.readFileSync(process.env.UI_PHONE_CHIPS_JS || path.join(ROOT, 'ui-phone-chips.js'), 'utf8'), chipsCode = CHIPS_SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    const t = config.surfaces.trails, ih = t.hosts.inline;
    check('the trails surface is ON at 768px and up (C0b-5): flag sr-trails; the inline host is a GROUP: the existing #face-colors-group gets a row host `sr-trails-host` (made by the engine, not in index.html) that holds the two containers ui-phone-chips.js makes; the phone host (the Spuren pane) is unchanged', t.inlineOn === true && t.flag === 'sr-trails' && ih.kind === 'group' && ih.id === 'face-colors-group' && ih.hostId === 'sr-trails-host' && JSON.stringify(ih.items) === '["ph-trail-chips","ph-trail-stepper"]' && t.hosts.phone.kind === 'pane' && t.hosts.phone.id === 'spuren' && HTML.indexOf('sr-trails-host') < 0);
    check('the engine builds a group host by data: buildGroup() names no id, takes host.items into a div.sr-host with the config\'s hostId, appends it to the group, remembers it (groupHosts) and release() removes it after restoreAll(); the surface loop calls it for kind group', (() => { const m = /function buildGroup\(host, st\)[\s\S]*?\n    }\n/.exec(ENGINE.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '')); return !!m && !/face-colors|ph-trail|sr-trails/.test(m[0]) && /host\.items/.test(m[0]) && /'sr-host'/.test(m[0]) && /host\.hostId/.test(m[0]) && /group\.appendChild\(h\)/.test(m[0]) && /groupHosts\.push\(h\)/.test(m[0]) && /host\.kind === 'group'\) buildGroup\(host, st\)/.test(ENGINE) && /groupHosts \|\| \[\]\)\.forEach\(function \(h\) \{ if \(h\.parentNode\) h\.parentNode\.removeChild\(h\)/.test(ENGINE); })());
    const TR = R.filter(r => /^html\.sr-trails:not\(\.ph\)/.test(r.sel)), P = 'html.sr-trails:not(.ph) #face-colors-group > ';
    const park = TR.find(r => r.sel === P + ':not(.sr-host)'), host = TR.find(r => r.sel === P + '.sr-host'), empty = TR.find(r => r.sel === 'html.sr-trails:not(.ph) .ph-chips-empty');
    const grp = TR.find(r => r.sel === 'html.sr-trails:not(.ph) #face-colors-group');
    check('the trails rules for 768px and up (4, all html.sr-trails:not(.ph), after the twins; C0b-6b): the group has a FIXED width of --canvas-size (at most 100%, margins of (100% - --canvas-size) / 2 as the Morph block since stage e2b, padding 0, left aligned: its left edge is the canvas\' left edge); the group\'s own children are PARKED (display: none, never removed: the list is the model); the host is a flex column, 8px gap, 100% of the group, left aligned; the muted line ellipsizes; nothing centres', TR.length === 4 && !!grp && /width:\s*var\(--canvas-size\)/.test(grp.body) && /max-width:\s*100%/.test(grp.body) && /margin-left:\s*max\(0px,\s*calc\(\(100% - var\(--canvas-size\)\) \/ 2\)\)/.test(grp.body) && /padding:\s*0\b/.test(grp.body) && /align-items:\s*flex-start/.test(grp.body) && /text-align:\s*left/.test(grp.body) && !!park && /display:\s*none/.test(park.body) && !!host && /display:\s*flex/.test(host.body) && /flex-direction:\s*column/.test(host.body) && /gap:\s*var\(--sp-2\)/.test(host.body) && /width:\s*100%/.test(host.body) && /align-items:\s*flex-start/.test(host.body) && !TR.some(r => /(justify-content|align-items|text-align):\s*center/.test(r.body) || /fit-content|max-content/.test(r.body)) && !!empty && /text-overflow:\s*ellipsis/.test(empty.body));
    check('the chips and the stepper buttons follow the pointer token at 768px and up, never a fixed size: the trails twins use var(--target) and no html.sr-trails rule declares 48px or 36px', (() => { const tw = R.filter(r => /^html\.sr-trails /.test(r.sel)); const chip = tw.find(r => r.sel === 'html.sr-trails .ph-chip'); return !!chip && /width:\s*var\(--target\)/.test(chip.body) && /height:\s*var\(--target\)/.test(chip.body) && !R.filter(r => /sr-trails/.test(r.sel)).some(r => /(^|[;\s])(min-)?(width|height)\s*:\s*(48|36)px/.test(r.body)); })());
    check('the view never writes the hover itself: ui-phone-chips.js has no assignment to faceHover; it forwards `mouseenter` / `mouseleave` to the model row (a plain MouseEvent that does not bubble) looked up by its key at that moment, and only for a MOUSE pointer', !/faceHover\s*=[^=]/.test(chipsCode) && /new Ev\(m\.type, \{ bubbles: false/.test(chipsCode) && /pointerType !== 'mouse'/.test(chipsCode) && /function rowByKey\(key\)[^\n]*dataset\.key === key/.test(chipsCode) && !/hoverRow\s*=|rowRef\s*=/.test(chipsCode));
});

T('netz-desktop', () => {
    const region = CSS.slice(PHONE_END), R = rules(region), netz = R.filter(r => /^html\.sr-netz\b/.test(r.sel.split(',')[0].trim())), find = sel => netz.find(r => r.sel.split(',').map(x => x.trim()).includes(sel));
    const body = r => (r ? r.body : '');
    check('the Netz surface is ON at 768px and up: the inline host is the overlay itself; it decorates ONLY the fine Fokus input (steppers: [net-focus-exact]) and parks the typed strength field (park: [net-strength-exact]); the config\'s phone host is unchanged (every stepper, nothing parked)', config.surfaces.netz.inlineOn === true && config.surfaces.netz.hosts.inline.kind === 'overlay' && JSON.stringify(config.surfaces.netz.hosts.inline.steppers) === '["net-focus-exact"]' && JSON.stringify(config.surfaces.netz.hosts.inline.park) === '["net-strength-exact"]' && config.surfaces.netz.hosts.phone.steppers === undefined && config.surfaces.netz.hosts.phone.park === undefined);
    check('the long hints are parked hidden under html.sr-netz, as on the phone: #net-focus-hint, #net-macro-hint, #net-field-hint, #net-field-info, #net-size-hint and the macro label are display: none', (() => { const r = netz.find(x => /#net-focus-hint/.test(x.sel)); return !!r && ['#net-focus-hint', '#net-macro-hint', '#net-field-hint', '#net-field-info', '#net-size-hint', '.ph-sheet-row #net-macro-row > label'].every(h => r.sel.indexOf('html.sr-netz ' + h) >= 0) && /display:\s*none/.test(r.body); })());
    check('the readout line shows under html.sr-netz: `html.sr-netz #net-readout { display: block; ... }` (the base .net-readout is display: none)', /display:\s*block/.test(body(find('html.sr-netz #net-readout'))) && /\.net-readout \{ display: none; \}/.test(CSS.slice(0, CSS.indexOf('=== Phone layout ('))));
    check('control sizes follow the pointer token, never a fixed 48px: the domain and Alternate buttons, the macro buttons and the exact fields use var(--target); no html.sr-netz rule declares width, height or min-height as 48px', /width:\s*var\(--target\)/.test(body(find('html.sr-netz .ph-sheet-row .net-domain-btn'))) && /height:\s*var\(--target\)/.test(body(find('html.sr-netz .ph-sheet-row .net-domain-btn'))) && /min-height:\s*var\(--target\)/.test(body(find('html.sr-netz .ph-sheet-row #net-macro-buttons .layer-btn'))) && /height:\s*var\(--target\)/.test(body(find('html.sr-netz .ph-sheet-row > input.exact-field'))) && !netz.some(r => /(^|[;\s])(min-)?(width|height)\s*:\s*48px/.test(r.body)));
    const dk = R.filter(r => /^html\.sr-netz:not\(\.ph\)/.test(r.sel));
    const grp = dk.find(r => r.sel === 'html.sr-netz:not(.ph) #more-netz.ph-sheet-rows > #net-group'), grpH = dk.find(r => r.sel === 'html.sr-netz:not(.ph) #more-netz.ph-sheet-rows > #net-group[hidden]');
    check('the leftover #net-group (XY / X / Y and the Net lines icon) is SHOWN again at 768px and up by html.sr-netz:not(.ph), as one left aligned flex ROW (wrapping, 8px gaps), and keeps its own hidden attribute: it comes after the twin that hides it on the phone (equal-or-lower specificity would lose)', !!grp && !!grpH && /display:\s*flex/.test(grp.body) && /flex-direction:\s*row/.test(grp.body) && /justify-content:\s*flex-start/.test(grp.body) && /gap:\s*var\(--sp-2\)/.test(grp.body) && /display:\s*none/.test(grpH.body) && region.indexOf('html.sr-netz:not(.ph)') > region.indexOf('html.sr-netz #more-netz.ph-sheet-rows > .overlay-section'));
    check('the phone-only parts are not here: no rule of the Netz surface mentions the sheet host (.ph-sheet without -rows/-row/-block), the scroll lock, the panel (.ph-slot) or html.ph', netz.every(r => !/\.ph-sheet(?![-\w])|\.ph-slot|html\.ph\b/.test(r.sel)));
    const ui = fs.readFileSync(path.join(ROOT, 'ui-net.js'), 'utf8');
    check('ui-net.js gives the icon-only toggles Net lines, Reverse and Alternate aria-pressed (UI.pressed follows sketch.js\'s active class): a control without text must say its state', /\[\$\('#net-lines-btn'\), reverseBtn, \$\('#net-alternate-btn'\)\]\.forEach\(function \(b\) \{ if \(b\) UI\.pressed\(b\); \}\);/.test(ui));
    check('ui-net.js locks the Fokus exact field from the hidden Fokus row too (the layout\'s follow rule is the phone\'s): reasonFocus() ends with focusRowEl.hidden -> UI.t("net.reason.focus")', /function reasonFocus\(\)[^\n]*focusRowEl && focusRowEl\.hidden \? UI\.t\('net\.reason\.focus'\)/.test(ui) && /const focusRowEl = \$\('#net-focus-row'\)/.test(ui));
});

T('structure', () => {
    const marker = CSS.indexOf('=== Phone layout (');
    const block = CSS.slice(marker, PHONE_END);
    const NAMES = ['PAGE LAYOUT (patterns C0a', 'SHARED (patterns C0a', 'OTHER SURFACES (patterns C0a', 'SURFACE: TRAILS (patterns C0a', 'SURFACE: NETZ (patterns C0a', 'SURFACE: LAYER SHEET (patterns C0a', 'SURFACE: TIMELINE (patterns C0a'];
    const pos = NAMES.map(n => block.indexOf(n));
    check('the phone block has its seven banner-delimited blocks, each once and in this order: PAGE LAYOUT, SHARED, OTHER SURFACES, TRAILS, NETZ, LAYER SHEET, TIMELINE', pos.every((x, i) => x > 0 && block.indexOf(NAMES[i], x + 1) < 0 && (i === 0 || x > pos[i - 1])), pos.join());
    const gate = block.indexOf('@media (max-width: 767px) {');
    check('the blocks sit inside the ONE phone media query: it opens before the first banner and no other top-level @media (max-width: 767px) follows the marker', gate > 0 && gate < pos[0] && block.indexOf('@media (max-width: 767px) {', gate + 1) < 0);
    // the rules of each block: a banner starts a block and the next banner ends it (the last one ends before the media query's closing brace)
    const cut = (a, b) => block.slice(block.lastIndexOf('/*', a), b < 0 ? block.lastIndexOf('}') : block.lastIndexOf('/*', b));
    const seg = NAMES.map((n, i) => rules(cut(pos[i], i + 1 < pos.length ? pos[i + 1] : -1).replace(/^\s*\/\*[\s\S]*?\*\//, '')));
    const all = rules(block.slice(block.indexOf('*/') + 2));
    check('the seven blocks hold every rule of the phone block exactly once (' + seg.map(x => x.length).join(' + ') + ' = ' + all.length + ')', seg.reduce((n, x) => n + x.length, 0) === all.length && all.length > 100 && seg.every(x => x.length >= 3));
    check('the blocks hold 50 / 11 / 4 / 9 / 33 / 3 / 28 rules: a dropped or an added rule changes a count (change the numbers with the rule, and say in which block it belongs; fix F2 moved the anchor swatch\'s rule out of OTHER SURFACES: 5 -> 4; I-T4: the five html.ph rules of the Truchet bar (#truchet-bar, #truchet-seed, .canvas-row:has(> #truchet-bar)) belong to PAGE LAYOUT: 39 -> 44; task 193: seven more rules of the Truchet bar on the phone (the canvas height while the bar is shown, the status line without a box, the cancel button, the status strip, its quiet state, and the two rules of the below-358px media query) belong to PAGE LAYOUT: 44 -> 51; task 194: the below-358px media query shrinks from two rules to one (the stepper icons give way, no third row): 51 -> 50)', seg.map(x => x.length).join(' / ') === '50 / 11 / 4 / 9 / 33 / 3 / 28', seg.map(x => x.length).join(' / '));
    // no rule twice (the same media chain, selector and body)
    const keys = all.map(r => r.at.join('>') + '|' + r.sel.replace(/\s+/g, ' ') + '|' + r.body.replace(/\s+/g, ' ').trim());
    const dup = keys.filter((k, i) => keys.indexOf(k) !== i);
    check('no rule appears twice in the phone block (same media chain, selector and declarations)', dup.length === 0, dup.map(k => k.split('|')[1]).slice(0, 4).join(' ; ') || all.length + ' rules, all different');
    const selTwice = keys.map(k => k.split('|').slice(0, 2).join('|')).filter((k, i, a) => a.indexOf(k) !== i);
    check('no selector is restated in the same media chain (a second rule for one selector would be a cascade you cannot see in the block)', selTwice.length === 0, selTwice.map(k => k.split('|')[1]).slice(0, 4).join(' ; ') || 'none');
    // a surface's class names only occur in its own block
    const SURF = [
        ['TRAILS', /\.ph-chip|\.ph-trail/, 3], ['TIMELINE', /\.ph-tl-|#ph-tl-|#timeline-|ts-open/, 6], ['LAYER SHEET', /#layer-more-panel/, 5],
        ['NETZ', /#more-netz|#net-|\.net-kind-btn|\.net-domain-btn|exact-field/, 4]];
    SURF.forEach(([name, re, bi]) => {
        const where = seg.map((x, i) => x.filter(r => re.test(r.sel)).length);
        check(name + ': every rule that names its classes sits in its own block (' + where.join('/') + ' per block, all in block ' + (bi + 1) + ')', where.every((n, i) => i === bi || n === 0) && where[bi] > 0, where.join());
    });
    const pageSel = seg[0].map(r => r.sel).join(' ; ');
    check('PAGE LAYOUT names no surface: no chip, trail, timeline, Netz or layer-sheet selector in it', !/\.ph-chip|\.ph-trail|\.ph-tl-|#timeline-|#more-netz|#net-|#layer-more-panel|\.ph-sheet/.test(pageSel));
    const shared = seg[1].map(r => r.sel).join(' ; ');
    check('SHARED holds only the sheet host, the rows and blocks of the sheets in rows, the wrapping row and the panel slot\'s [hidden] rule', seg[1].every(r => /^html\.ph \.ph-sheet|^html\.ph \.ph-slot \[hidden\]/.test(r.sel.split(',')[0].trim())) && /\.ph-sheet-row-wrap/.test(shared));
    // order: the rule a [hidden] variant or a narrower-width variant modifies comes first
    const order = [], parts = r => r.sel.split(',').map(x => x.trim());
    all.forEach((r, i) => {
        parts(r).filter(x => /\[hidden\]/.test(x)).forEach(x => {
            const base = x.replace(/\[hidden\]/g, '');
            const j = all.findIndex(q => q.at.join() === r.at.join() && parts(q).includes(base));
            if (j >= 0 && j > i) order.push(x + ' before ' + base);
        });
        if (r.at.length > 1) {
            const j = all.findIndex(q => q.at.length === 1 && q.sel === r.sel);
            if (j > i) order.push(r.sel + ' (narrow) before its base rule');
        }
    });
    check('every [hidden] variant and every narrower-width variant comes AFTER the rule it modifies (the cascade of equal specificity is the source order)', order.length === 0, order.join(' ; ') || 'all in order');
    const pairs = [['html.ph .ph-sep', 'html.ph .ph-row > .ph-sep'], ['html.ph .ph-sheet', 'html.ph .ph-sheet.ph-sheet-rows'], ['html.ph .ph-sheet-block', 'html.ph .ph-sheet-block > .ph-sheet-row'], ['html.ph .ph-tl-sep', 'html.ph .ph-tl-variant .ph-tl-sep'], ['html.ph .ph-tl-chips', 'html.ph .ph-tl-chip']];
    check('the pairs of rules that style one element in layers keep the base first (' + pairs.map(p => p[1].split(' ').pop()).join(', ') + ')', pairs.every(p => { const a = all.findIndex(r => r.sel === p[0] && r.at.length === 1), b = all.findIndex(r => r.sel === p[1] && r.at.length === 1); return a >= 0 && b >= 0 && a < b; }));
    const sepAt = ['', '@media (max-width: 365px)', '@media (max-width: 349px)', '@media (max-width: 339px)'].map(a => all.findIndex(r => r.sel === 'html.ph .ph-sep' && (r.at[1] || '') === a));
    check('the separator margin: the base rule, then the 365, 349 and 339px variants in THIS order (equal specificity: the narrowest, later one wins)', sepAt.every((x, i) => x >= 0 && (i === 0 || x > sepAt[i - 1])), sepAt.join());
    // every rule is still gated: media query + html.ph
    check('EVERY rule of the seven blocks is inside @media (max-width: 767px) and EVERY selector starts with html.ph (the media query is the one opened before the first banner, checked above)', all.length > 100 && all.every(r => r.at[0] === '@media (max-width: 767px)' && r.sel.split(',').every(s => /^\s*html\.ph(\s|$|\[|\.|:)/.test(s))));
    check('the legacy narrow-width rules (not html.ph: the old wrapped rows) stay ABOVE the marker, untouched by the reorganization: the six other @media (max-width: 767px) blocks of style.css', (CSS.slice(0, marker).match(/@media \(max-width: 767px\)/g) || []).length === 6);
});

T('twins', () => {
    const marker = CSS.indexOf('=== Phone layout (');
    const phone = rules(CSS.slice(marker, PHONE_END).slice(CSS.slice(marker, PHONE_END).indexOf('*/') + 2));
    check('the surfaces region ("=== Surfaces (") exists once, after the phone block, and is the LAST thing in style.css (the phone block ends with its media query before it)', SURF_MARK > marker && CSS.indexOf('=== Surfaces (', SURF_MARK + 1) < 0 && /\}\s*$/.test(CSS.slice(marker, PHONE_END)));
    const region = CSS.slice(PHONE_END);
    const ban = ['NEUTRAL HOST CLASSES (html.sr)', 'TOKENS (html.sr)', 'SHARED ROWS AND BLOCKS (html.sr)', 'TRAILS (html.sr-trails)', 'NETZ SHEET (html.sr-netz)', 'NETZ AT 768PX AND UP (html.sr-netz:not(.ph))', 'TRAILS AT 768PX AND UP (html.sr-trails:not(.ph))', 'TIMELINE (html.sr-timeline)', 'TIMELINE AT 768PX AND UP (html.sr-timeline:not(.ph))', 'MORPH (html.sr-morph; morph stage e2a; ui-morph.js, config.surfaces.morph)'];
    const bpos = ban.map(b => region.indexOf(b));
    check('the region has its ten banner-delimited blocks, each once and in this order: neutral host classes, tokens, shared rows and blocks, trails, Netz sheet, Netz at 768px and up, trails at 768px and up, timeline, timeline at 768px and up, morph', bpos.every((x, i) => x > 0 && region.indexOf(ban[i], x + 1) < 0 && (i === 0 || x > bpos[i - 1])), bpos.join());
    const cut = (i) => region.slice(region.lastIndexOf('/*', bpos[i]), i + 1 < bpos.length ? region.lastIndexOf('/*', bpos[i + 1]) : region.length).replace(/^\s*\/\*[\s\S]*?\*\//, '');
    const seg = ban.map((b, i) => rules(cut(i)));
    check('the rules per block: 9 neutral / 1 tokens / 7 shared / 9 trails / 22 Netz twins / 10 Netz at 768px and up / 4 trails at 768px and up / 27 timeline / 3 timeline at 768px and up / 18 morph (stage e2a: no twins, its own rules; the 65 twins of phone rules and the 9 neutral host twins; the token rule and the seventeen desktop rules are not twins)', seg.map(x => x.length).join(' / ') === '9 / 1 / 7 / 9 / 22 / 10 / 4 / 27 / 3 / 18', seg.map(x => x.length).join(' / '));
    const TW = [0, 2, 3, 4, 7];                       // the blocks whose rules are twins of phone rules
    const all = TW.flatMap(i => seg[i]);
    const GATES = { 0: /^html\.sr /, 2: /^html\.sr /, 3: /^html\.sr-trails /, 4: /^html\.sr-netz /, 7: /^html\.sr-timeline / };
    const parts = r => r.sel.split(',').map(x => x.trim());
    check('every selector of a twin starts with the gate of its block (html.sr, html.sr, html.sr-trails, html.sr-netz, html.sr-timeline) and nothing in the region mentions html.ph', TW.every(i => seg[i].every(r => parts(r).every(q => GATES[i].test(q) && !/html\.ph/.test(q)))) && seg.flat().every(r => !/html\.ph/.test(r.sel)));
    check('NO rule of the region is inside the phone media query: the media queries are the narrower-width variants only (max-width 339 and 354), never @media (max-width: 767px)', seg.flat().every(r => !r.at.some(a => /767px/.test(a)) && r.at.every(a => /^@media \(max-width: (339|354)px\)$/.test(a))), [...new Set(seg.flat().map(r => r.at.join('>')))].join(' | '));
    check('nothing outside the region mentions html.sr: not the phone block, not the CSS above it', !/html\.sr\b/.test(CSS.slice(0, PHONE_END)));
    // each twin has an original: the same rule with html.ph back, same media chain, same declarations
    const norm = x => x.replace(/\s+/g, ' ').trim();
    const NEUTRAL = [['html.sr .sr-pane', 'html.ph .ph-pane'], ['html.sr .sr-row', 'html.ph .ph-row'], ['html.sr .sr-host .icon-btn', 'html.ph .ph-slot .icon-btn'], ['html.sr .sr-host .nav-cluster', 'html.ph .ph-slot .nav-cluster'],
        ['html.sr .sr-host .icon-btn[aria-disabled="true"]', 'html.ph .ph-slot .icon-btn[aria-disabled="true"]'], ['html.sr .sr-row > .ph-sep', 'html.ph .ph-row > .ph-sep'], ['html.sr .sr-row-scroll', 'html.ph .ph-row-scroll'],
        ['html.sr .sr-row-scroll::-webkit-scrollbar', 'html.ph .ph-row-scroll::-webkit-scrollbar'], ['html.sr .sr-row-scroll > *', 'html.ph .ph-row-scroll > *']];
    const origOf = (r, i) => i === 0 ? (NEUTRAL.find(n => n[0] === r.sel) || [])[1] : parts(r).map(q => q.replace(/^html\.sr(-[a-z]+)?/, 'html.ph')).join(', ');
    const missing = [], bodyDiff = [];
    TW.forEach(i => seg[i].forEach(r => {
        const o = origOf(r, i);
        const cand = phone.filter(q => q.at.slice(1).join() === r.at.join() && (i === 0 ? parts(q).includes(o) : norm(q.sel) === norm(o)));
        if (!cand.length) missing.push(r.sel); else if (!cand.some(q => norm(q.body) === norm(r.body))) bodyDiff.push(r.sel);
    }));
    check('every twin has its original in the phone block (selector with html.ph put back, the same narrower-width chain) (' + all.length + ' twins)', missing.length === 0, missing.slice(0, 3).join(' ; ') || 'all found');
    check('the declarations of every twin are EXACTLY those of its original (same properties, same values, same order)', bodyDiff.length === 0, bodyDiff.slice(0, 3).join(' ; ') || 'all equal');
    // the rules that are not twins: the tokens (the four spacings, the values of the phone block's html.ph rule; --target is not among them) and the two desktop rules of the Netz surface
    const phTok = phone.find(r => r.sel === 'html.ph' && !r.at.slice(1).length), tokOf = (b) => { const o = {}; b.replace(/--sp-(\d):\s*([^;]+);/g, (m, n, v) => { o[n] = v.trim(); return m; }); return o; };
    check('the token rule is `html.sr { --sp-1 .. --sp-4 }` with the values of the phone block\'s html.ph rule (4, 8, 16, 32px) and defines nothing else: no --target (it follows the pointer), no panel or canvas token', seg[1].length === 1 && seg[1][0].sel === 'html.sr' && JSON.stringify(tokOf(seg[1][0].body)) === JSON.stringify(tokOf(phTok.body)) && Object.keys(tokOf(seg[1][0].body)).join() === '1,2,3,4' && (seg[1][0].body.match(/--[a-z0-9-]+\s*:/g) || []).length === 4);
    const bd = r => (r ? r.body : ''), D = seg[5], dsel = D.map(r => r.sel), dby = sel => D.find(r => r.sel === sel);
    const P = 'html.sr-netz:not(.ph) #more-netz';
    check('the Netz rules for 768px and up (10): every one is html.sr-netz:not(.ph) (one class more than the twins they follow) and they come AFTER the twins of the Netz sheet', D.length === 10 && dsel.every(x => /^html\.sr-netz:not\(\.ph\) /.test(x.split(',')[0].trim())) && bpos[5] > bpos[4]);
    check('...LEFT aligned, no centring: the overlay has align-items: flex-start and text-align: left, the leftover group and its icon rows justify-content: flex-start, and no rule of the region says center for justify-content, align-items on a column or text-align', /align-items:\s*flex-start/.test(bd(dby(P + '.ph-sheet-rows'))) && /text-align:\s*left/.test(bd(dby(P + '.ph-sheet-rows'))) && /justify-content:\s*flex-start/.test(bd(dby(P + ' #net-group .icon-row'))) && D.every(r => !/justify-content:\s*center|text-align:\s*center/.test(r.body)));
    check('...the old Fokus row (heading and the 0.1 stepper) and the empty strength row are parked hidden (display: none), the DOM keeps them for sketch.js', /display:\s*none/.test(bd(dby(P + ' #net-focus-row, ' + P + ' #net-strength-row'))));
    check('...Net lines and Reverse are icon buttons: --target square, a ::before drawn with a mask (the mechanism of the domain icons), no text; Reverse hides again with its [hidden]', /width:\s*var\(--target\)/.test(bd(dby(P + ' #net-lines-btn, ' + P + ' #net-reverse-btn'))) && /height:\s*var\(--target\)/.test(bd(dby(P + ' #net-lines-btn, ' + P + ' #net-reverse-btn'))) && /mask:\s*url\(/.test(bd(dby(P + ' #net-lines-btn::before'))) && /mask:\s*url\(/.test(bd(dby(P + ' #net-reverse-btn::before'))) && /display:\s*none/.test(bd(dby(P + ' #net-reverse-btn[hidden]'))));
    check('...the axes buttons are at least --target wide (XY / X / Y: a glyph each)', /min-width:\s*var\(--target\)/.test(bd(dby(P + ' .net-axes-btn'))));
    const rv = phone.filter(r => /#net-reverse-btn/.test(r.sel));
    check('the phone: Reverse in the Art panel is an icon too (C0b-4): html.ph .ph-slot #net-reverse-btn is --target square with a mask ::before and hides with [hidden]; the three rules sit in the Netz block of the phone block and have NO twin (the panel does not exist at 768px and up)', rv.length === 3 && rv.every(r => /^html\.ph \.ph-slot #net-reverse-btn/.test(r.sel)) && /width:\s*var\(--target\)/.test(rv[0].body) && /mask:\s*url\(/.test(rv[1].body) && /display:\s*none/.test(rv[2].body) && (() => { const a = CSS.indexOf('SURFACE: NETZ (patterns C0a'), b = CSS.indexOf('SURFACE: LAYER SHEET (patterns C0a'), at = CSS.indexOf('html.ph .ph-slot #net-reverse-btn {'); return a > 0 && b > a && at > a && at < b; })());
    check('no rule of the region forces --target (html.ph does; a gate must not): no `--target:` declaration in it', !/--target\s*:/.test(region));
    // the 20 rules that stay phone-only have no twin (the sheet host, the panel, the notices, the Netz panel buttons and the Net lines and Reverse icons, the layer sheet, the rail sheet, the dialogs, the timeline group box)
    const PHONE_ONLY = ['html.ph .ph-sheet', 'html.ph .ph-sheet .control-group', 'html.ph .ph-sheet.ph-sheet-rows', 'html.ph .ph-slot [hidden]', 'html.ph .ph-slot .net-kind-btn', 'html.ph .ph-slot .layer-btn', 'html.ph .ph-toolrow #net-lines-btn',
        'html.ph .ph-toolrow #net-lines-btn::before', 'html.ph .ph-slot #net-reverse-btn', 'html.ph .ph-slot #net-reverse-btn::before', 'html.ph .ph-slot #net-reverse-btn[hidden]', 'html.ph #timeline-group, html.ph #timeline-group:not(.ts-open)', 'html.ph #layer-more-panel .stepper > input[type="number"]', 'html.ph .ph-sheet-row .control-group > input[type="number"]',
        'html.ph .dialog-content', 'html.ph .dialog-content button', 'html.ph #more-rail .more-settings', 'html.ph[data-tab="farbe"] #more-rail > .more-row:not(.more-extra)', 'html.ph .notices', 'html.ph.overlay-open .notices'];
    const twinSels = new Set(all.flatMap(r => parts(r).map(q => q.replace(/^html\.sr(-[a-z]+)?/, 'html.ph'))));
    const stray = PHONE_ONLY.filter(sel => sel.split(',').map(q => q.trim()).some(q => twinSels.has(q)));
    check('the phone-only rules have NO twin (' + PHONE_ONLY.length + ' listed: sheet host, panel, notices, Netz panel buttons, Net lines and Reverse icons, layer sheet, rail sheet, dialogs, the timeline group box)', stray.length === 0 && PHONE_ONLY.every(sel => phone.some(r => norm(r.sel) === norm(sel))), stray.join(' ; ') || 'none');
    // the order of the twins inside a block is the order of their originals
    let orderBad = [];
    [2, 3, 4, 6].forEach(bi => {
        const x = seg[bi], idx = x.map(r => { const o = origOf(r, bi); return phone.findIndex(q => q.at.slice(1).join() === r.at.join() && norm(q.sel) === norm(o)); });
        for (let k = 1; k < idx.length; k++) if (idx[k] < idx[k - 1]) orderBad.push(x[k].sel);
    });
    check('the twins keep the relative order of their originals within every block (the cascade of equal specificity is the source order)', orderBad.length === 0, orderBad.slice(0, 3).join(' ; ') || 'in order');
    check('every [hidden] variant and every narrower-width variant of the twins comes AFTER the rule it modifies', all.every((r, i) => parts(r).filter(q => /\[hidden\]/.test(q)).every(q => { const base = q.replace(/\[hidden\]/g, ''); const j = all.findIndex(o => o.at.join() === r.at.join() && parts(o).includes(base)); return j < 0 || j < i; })));
    // the gates are only set by the engine (a class of <html>)
    const scripts = ['sketch.js', 'ui.js', 'ui-phone.js', 'ui-phone-chips.js', 'ui-phone-timeline.js', 'ui-phone-pairing.js', 'ui-net.js', 'ui-layers.js', 'ui-timeline.js', 'ui-rail.js', 'ui-farbe.js', 'nav.js'].map(f => [f, fs.readFileSync(path.join(ROOT, f), 'utf8')]);
    const setters = scripts.filter(([f, t]) => /classList\.(add|toggle)\(\s*['"]sr(-[a-z]+)?['"]/.test(t) || /classList\.add\(\s*surfaceState\[/.test(t) || /classList\.add\(sf\.flag|classList\.add\(st\.flag/.test(t));
    check('ONLY the engine sets a gate class (html.sr and the flags of the surface registry): ui-phone.js, in setSurfaceFlags(); no other script', setters.map(x => x[0]).join() === 'ui-phone.js', setters.map(x => x[0]).join() || 'no script');
    check('no markup uses the new classes: index.html has no class "sr", "sr-host", "sr-pane", "sr-row" or "sr-row-scroll" (the neutral classes are made by the engine later)', !/class="[^"]*\bsr(-host|-pane|-row|-row-scroll)?\b/.test(HTML));
});

// ---- the MORPH surface (stage e2a) ------------------------------------------------------------------------------------------------------------------------------------------------------------
T('morph', () => {
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const sh = config.sheets.morph, sf = config.surfaces.morph, region = CSS.slice(PHONE_END), start = region.indexOf('MORPH (html.sr-morph;'), block = region.slice(region.lastIndexOf('/*', start));
    const R = rules(block.replace(/^\s*\/\*[\s\S]*?\*\//, '')), by = sel => R.find(r => r.sel.split(',').map(x => x.trim()).includes(sel)), bd = r => (r ? r.body : '');
    check('the morph sheet: host ph-sheet-morph, content #morph-group, the trigger is the strip\'s .lt-morph, the open state is the class mo-open of the group (the Morph button flips it, as ts-open), ONE block of three rows: on/off + the modes (216px), the angle stepper (117px, 109 at 320), the status line (20px, fluid)',
        sh.host === 'ph-sheet-morph' && sh.content === 'morph-group' && sh.trigger.within === 'layer-strip' && sh.trigger.selector === '.lt-morph' && sh.open.hasClass === 'mo-open' && sh.blocks.length === 1 && sh.blocks[0].length === 3
        && same(sh.blocks[0][0].items, [{ id: 'morph-toggle', w: 48 }, { id: 'morph-modes', w: 160 }]) && same(sh.blocks[0][1].items, [{ id: 'morph-angle', w: 117, wMin: 109 }]) && sh.blocks[0][2].h === 20 && sh.blocks[0][2].items[0].fluid === true);
    check('the morph surface: all three tabs, flag sr-morph, a bottom sheet at the phone, the CONTENT itself at 768px and up (like the timeline group), switched ON',
        same(sf.tabs, ['form', 'farbe', 'netz']) && sf.flag === 'sr-morph' && same(sf.hosts.phone, { kind: 'sheet', id: 'morph' }) && same(sf.hosts.inline, { kind: 'content', id: 'morph-group', sheet: 'morph', blocks: [0] }) && sf.inlineOn === true);
    check('the controls are in the markup once (ids morph-toggle, morph-modes, morph-mode-linear / -radial / -bilinear, morph-angle, morph-angle-input, morph-status, morph-group); the radio group and the toggle carry their roles and states',
        ['morph-group', 'morph-toggle', 'morph-modes', 'morph-mode-linear', 'morph-mode-radial', 'morph-mode-bilinear', 'morph-angle', 'morph-angle-input', 'morph-status'].every(id => (HTML.match(new RegExp('id="' + id + '"', 'g')) || []).length === 1) && /id="morph-modes"[^>]*role="radiogroup"/.test(HTML) && /id="morph-toggle"[^>]*aria-pressed="false"/.test(HTML) && (HTML.match(/class="icon-btn morph-mode-btn[^"]*"[^>]*role="radio"[^>]*aria-checked="(true|false)"/g) || []).length === 3);
    check('ui-morph.js is loaded once, after ui-layers.js (the views exist) and before ui-phone-config.js, with the page\'s ?v=', (() => { const i = HTML.indexOf('src="ui-morph.js?v='), a = HTML.indexOf('src="ui-layers.js?v='), c = HTML.indexOf('src="ui-phone-config.js?v='); return i > a && i < c && HTML.indexOf('src="ui-morph.js', i + 1) < 0; })());
    check('the MORPH block of the surfaces region: every rule is under html.sr-morph, except the closed block, the Morph button (.lt-morph) and its table cell (they exist before the engine applies a surface); no html.ph, no @media, no fixed 48px / 36px (the controls follow var(--target))',
        R.length === 18 && R.every(r => r.sel.split(',').every(q => { const t = q.trim(); return /^html\.sr-morph(\s|\.|:|$|\[)/.test(t) || t === '#morph-group:not(.mo-open)' || t === '.lt-morph' || t === '.layer-table .lt-morph' || /^\.lt-morph::before$/.test(t); })) && !/html\.ph(\s|$|\.|:)(?!.*sr-morph)/.test(R.map(r => r.sel).join('\n').replace(/html\.sr-morph\.ph/g, '')) && !/@media/.test(block) && !/\b(48|36)px/.test(R.map(r => r.body).join(' ').replace(/translate\([^)]*\)/g, '')));
    check('the closed block is not shown at any width (#morph-group:not(.mo-open) { display: none }); at the phone the group is the sheet\'s content and takes no box (html.sr-morph.ph #morph-group { display: contents })', /display:\s*none/.test(bd(by('#morph-group:not(.mo-open)'))) && /display:\s*contents/.test(bd(by('html.sr-morph.ph #morph-group'))));
    const dk = by('html.sr-morph:not(.ph) #morph-group.mo-open.ph-sheet-rows');
    check('from 768px the block is a FIXED width of --canvas-size (at most 100%), its left edge on the canvas\' left edge (e2a: margins of (100% - --canvas-size) / 2 make it ONE line of the wrapping controls container, so the layer "Mehr" block cannot share its line), rows left aligned, gap 16', !!dk && /width:\s*var\(--canvas-size\)/.test(bd(dk)) && /max-width:\s*100%/.test(bd(dk)) && /margin-left:\s*max\(0px,\s*calc\(\(100% - var\(--canvas-size\)\) \/ 2\)\)/.test(bd(dk)) && /margin-right:\s*max\(0px,\s*calc\(\(100% - var\(--canvas-size\)\) \/ 2\)\)/.test(bd(dk)) && /text-align:\s*left/.test(bd(dk)) && /gap:\s*var\(--sp-3\)/.test(bd(dk)) && /flex-direction:\s*column/.test(bd(dk)));
    check('the buttons and the angle input follow the pointer token (width and height var(--target)), the status line has a reserved height of 20px and ellipsis, the angle row is DIMMED and has no pointer while aria-disabled (it never collapses: stage e2b), the arrow turns through a custom property (no layout)',
        /width:\s*var\(--target\)/.test(bd(by('html.sr-morph .morph-toggle'))) && /height:\s*var\(--target\)/.test(bd(by('html.sr-morph .morph-toggle'))) && /width:\s*var\(--target\)/.test(bd(by('html.sr-morph .morph-angle input'))) && /height:\s*20px/.test(bd(by('html.sr-morph #morph-status'))) && /text-overflow:\s*ellipsis/.test(bd(by('html.sr-morph #morph-status'))) && /opacity:\s*0\.4/.test(bd(by('html.sr-morph .morph-angle[aria-disabled="true"]'))) && /pointer-events:\s*none/.test(bd(by('html.sr-morph .morph-angle[aria-disabled="true"]'))) && !/morph-angle\[hidden\]/.test(block) && /rotate\(var\(--morph-angle/.test(bd(by('html.sr-morph .morph-angle-icon'))));
    check('the Morph button sits in the third cell of the table\'s foot (.layer-table .lt-morph { grid-column: 3 }) and has a mask icon (a data URI) like the other icon buttons', /grid-column:\s*3/.test(bd(by('.layer-table .lt-morph'))) && R.some(r => r.sel.trim() === '.lt-morph::before' && /data:image\/svg\+xml/.test(r.body)));
    check('no script but ui-phone.js sets a gate class: ui-morph.js reads html.ph only', !/classList\.(add|toggle)\(\s*['"]sr/.test(fs.readFileSync(path.join(ROOT, 'ui-morph.js'), 'utf8')));
});

console.log(`\n${checks - failures}/${checks} checks passed`);
console.log(failures ? 'FAIL' : 'PASS');
process.exit(failures ? 1 : 0);
