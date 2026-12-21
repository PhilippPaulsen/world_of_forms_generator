// Guard for the canvas rail's five groups (rail rearrangement, commit 1): source text of index.html, style.css, ui-rail.js and sketch.js. No browser.
//   node tools/ui/test-rail-groups.js
//   INDEX_HTML=... STYLE_CSS=... SKETCH_JS=... UI_RAIL_JS=... node tools/ui/test-rail-groups.js        (sabotage runs)
//
// What it pins. The rail is A undo, redo, random | B points, fill | More | C the catalog link (Formorgel; Farborgel in the Farbe tab), Paste Pattern | D info, download | E clear, each a
// .rail-group. The DOM order is the visual order (so the tab order is too): the ONLY `order` on the tablet / desktop rail is More's (it is the last item there, so its popover hangs under the
// rail). Which controls show in which tab is decided by CSS (html[data-tab]; nav.js sets it) and is computed here from the rules, not copied. The links are <a> elements that need border-box (a link
// is content-box: 48 + the border made them 50px). Paste Pattern is an icon in the rail (Form tab only). Nothing here may add a p5 mousePressed binding: the buttons are the same elements
// sketch.js wires by id.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const read = (env, rel) => fs.readFileSync(process.env[env] || path.join(ROOT, rel), 'utf8');
const HTML = read('INDEX_HTML', 'index.html');
const CSS = read('STYLE_CSS', 'style.css');
const SKETCH = read('SKETCH_JS', 'sketch.js');
const RAILJS = read('UI_RAIL_JS', 'ui-rail.js');

let failures = 0, checks = 0;
const check = (name, ok, detail) => { checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); };
const T = (name, fn) => { try { fn(); } catch (e) { check(name, false, 'threw: ' + String(e && e.message).slice(0, 140)); } };

// ---- the rail markup -----------------------------------------------------------------------------------------------------------------------------------------------------------
const a = HTML.indexOf('<div class="canvas-row">'), b = HTML.indexOf('<div class="main-container">');
const rail = a >= 0 && b > a ? HTML.slice(a, b) : '';
// depth-aware reading of the groups: [{ id, cls, ids: [element ids in DOM order] }]
function groups(markup) {
    const out = [];
    const re = /<div\b([^>]*\bclass="[^"]*\brail-group\b[^"]*"[^>]*)>/g;
    let m;
    while ((m = re.exec(markup))) {
        let depth = 1, i = re.lastIndex;
        const tag = /<(\/?)div\b/g; tag.lastIndex = i;
        let t;
        while (depth && (t = tag.exec(markup))) { depth += t[1] ? -1 : 1; i = tag.lastIndex; }
        const inner = markup.slice(re.lastIndex, i);
        out.push({ id: (m[1].match(/\bid="([^"]+)"/) || [])[1], cls: (m[1].match(/\bclass="([^"]+)"/) || [])[1], ids: [...inner.matchAll(/<(?:button|a)\b[^>]*\bid="([^"]+)"/g)].map(x => x[1]) });
    }
    return out;
}
const G = groups(rail);
const byId = id => G.find(g => g.id === id);

console.log('== the markup: groups, order, membership ==');
T('markup', () => {
    check('the canvas row and its rail were found', rail.includes('class="rail-left"') && rail.includes('id="canvas-container"'));
    check('the groups are, in DOM order: A, B, More, C, D, E, the strategies, Reset Color', JSON.stringify(G.map(g => g.id)) === JSON.stringify(['rail-group-a', 'rail-group-b', 'rail-group-more', 'rail-group-c', 'rail-group-d', 'rail-group-e', 'farbe-strategy-group', 'rail-group-reset']), G.map(g => g.id).join(' '));
    const want = {
        'rail-group-a': ['btn-undo', 'btn-redo', 'btn-random'],
        'rail-group-b': ['btn-toggle-nodes', 'btn-toggle-lines', 'btn-toggle-faces'],   // Toggle Curve is in the More popover since commit 2
        'rail-group-more': ['btn-more-rail'],
        'rail-group-c': ['btn-gallery', 'btn-farborgel', 'btn-open'],
        'rail-group-d': ['btn-info', 'btn-save'],
        'rail-group-e': ['btn-clear'],
        'farbe-strategy-group': ['btn-strategy-cyclic', 'btn-strategy-area', 'btn-strategy-symmetry', 'btn-strategy-rings'],
        'rail-group-reset': ['btn-face-colors-reset'],
    };
    for (const id of Object.keys(want)) check(`${id}: ${want[id].join(', ')}`, byId(id) && JSON.stringify(byId(id).ids) === JSON.stringify(want[id]), byId(id) && byId(id).ids.join(', '));
    // I-T4: the Truchet bar (#truchet-bar) is a canvas-row child of its own, not part of the rail: it is cut out depth-aware before the rail controls are counted,
    // and its own buttons are pinned separately (only truchet-* ids, none of them inside a rail group)
    const tb = rail.indexOf('<div id="truchet-bar"');
    let tbEnd = tb;
    if (tb >= 0) { let d = 0; const re = /<(\/?)div\b/g; re.lastIndex = tb; let m; while ((m = re.exec(rail))) { d += m[1] ? -1 : 1; if (d === 0) { tbEnd = rail.indexOf('>', m.index) + 1; break; } } }
    const barMarkup = tb >= 0 ? rail.slice(tb, tbEnd) : '', railOnly = tb >= 0 ? rail.slice(0, tb) + rail.slice(tbEnd) : rail;
    const barIds = [...barMarkup.matchAll(/<(?:button|a)\b[^>]*\bid="([^"]+)"/g)].map(x => x[1]);
    check('the Truchet bar sits in the canvas row outside every rail group and holds only truchet-* controls', tb >= 0 && tbEnd > tb && barIds.length > 0 && barIds.every(id => /^truchet-/.test(id)) && G.every(g => g.ids.every(id => !barIds.includes(id))), barIds.join(', '));
    const all = [...railOnly.matchAll(/<(?:button|a)\b[^>]*\bid="([^"]+)"/g)].map(x => x[1]);
    check('every rail button / link is in a group, once (no stray rail button)', all.length === new Set(all).size && all.length === G.reduce((n, g) => n + g.ids.length, 0), all.length + ' controls');
    // the wrappers: .rail-top = A + B + More (B and More inside .rail-bm), .rail-bottom = C + D + E + the Farbe groups
    const top = rail.slice(rail.indexOf('class="rail-top"'), rail.indexOf('class="rail-bottom"')), bottom = rail.slice(rail.indexOf('class="rail-bottom"'));
    check('.rail-top holds A and .rail-bm (B + More); .rail-bottom holds C, D, E and the two Farbe groups', top.includes('id="rail-group-a"') && /class="rail-bm"[\s\S]*id="rail-group-b"[\s\S]*id="rail-group-more"/.test(top) && !top.includes('rail-group-c') && ['rail-group-c', 'rail-group-d', 'rail-group-e', 'farbe-strategy-group', 'rail-group-reset'].every(id => bottom.includes(id)) && !bottom.includes('rail-group-more'));
    check('the old .rail-break spans and the old .button-group are gone (no forced-break element is left)', !/rail-break|button-group/.test(HTML) && !/rail-break|\.button-group/.test(CSS));
    check('the Farbe-only groups keep rail-farbe-only; the strategy group keeps role="radiogroup"', /id="farbe-strategy-group" class="rail-group rail-farbe-only" role="radiogroup"/.test(rail) && /id="rail-group-reset" class="rail-group rail-farbe-only"/.test(rail));
});

console.log('\n== the links and Paste Pattern ==');
T('links', () => {
    const tag = id => (rail.match(new RegExp('<(?:a|button)\\b[^>]*\\bid="' + id + '"[^>]*>')) || [''])[0];
    const attr = (t, n) => (t.match(new RegExp('\\b' + n + '="([^"]*)"')) || [])[1];
    const gal = tag('btn-gallery'), far = tag('btn-farborgel');
    check('Formorgel: an <a> to gallery.html in a new tab (noopener), title = aria-label "Formorgel (öffnet in neuem Tab)", data-i18n', /^<a /.test(gal) && attr(gal, 'href') === 'gallery.html' && attr(gal, 'target') === '_blank' && attr(gal, 'rel') === 'noopener' && attr(gal, 'title') === 'Formorgel (öffnet in neuem Tab)' && attr(gal, 'aria-label') === attr(gal, 'title') && !!attr(gal, 'data-i18n'), gal.slice(0, 80));
    check('Farborgel: an <a> to color-harmony/ui/index.html, id and class "icon-btn rail-farbe-only" unchanged, new tab (noopener), title = aria-label "Farborgel (öffnet in neuem Tab)", data-i18n', /^<a /.test(far) && attr(far, 'href') === 'color-harmony/ui/index.html' && attr(far, 'class') === 'icon-btn rail-farbe-only' && attr(far, 'target') === '_blank' && attr(far, 'rel') === 'noopener' && attr(far, 'title') === 'Farborgel (öffnet in neuem Tab)' && attr(far, 'aria-label') === attr(far, 'title') && !!attr(far, 'data-i18n'), far.slice(0, 80));
    check('...and in the order id, class, href, target, rel (the regex of tools/color/test-farborgel-prefill.js reads it that way)', /<a id="btn-farborgel"[^>]*class="[^"]*rail-farbe-only[^"]*"[^>]*target="_blank"[^>]*rel="noopener"/.test(HTML));
    const pas = tag('btn-open');
    check('Öffnen (task 329, was Paste Pattern): a <button type="button"> icon (class "icon-btn rail-form-only"), with title, aria-label and data-i18n, an svg and no visible text', /^<button /.test(pas) && attr(pas, 'type') === 'button' && attr(pas, 'class') === 'icon-btn rail-form-only' && !!attr(pas, 'title') && attr(pas, 'aria-label') === attr(pas, 'title') && !!attr(pas, 'data-i18n') && /id="btn-open"[\s\S]*?<svg[\s\S]*?<\/svg>\s*<\/button>/.test(rail));
    check('...it is no longer a .layer-btn of a layer row; the old layer row and its status line #paste-pattern-status are GONE from the markup (cleanup step 4)', !/layer-btn"[^>]*id="btn-paste-pattern"|id="btn-paste-pattern"[^>]*layer-btn/.test(HTML) && !HTML.includes('id="paste-pattern-status"') && !HTML.includes('id="btn-add-layer"') && HTML.includes('id="btn-open"') && !HTML.includes('id="btn-paste-pattern"'));
    check('sketch.js still wires Paste Pattern by id (select(\'#btn-paste-pattern\')); its four error texts go to the notices (say(\'paste\', ..., \'error\')), the success path ends them (UI.notifyClear(\'paste\')) and it no longer looks up or writes #paste-pattern-status (the element is gone)', /select\('#btn-paste-pattern'\)/.test(SKETCH) && (SKETCH.match(/say\('paste', /g) || []).length === 4 && /UI\.notifyClear\('paste'\)/.test(SKETCH) && !/paste-pattern-status/.test(SKETCH) && !/id="paste-pattern-status"/.test(HTML));
});

console.log('\n== the CSS: per-tab visibility, computed from the rules ==');
const css = CSS.replace(/\/\*[\s\S]*?\*\//g, '');
const railCss = css.slice(css.indexOf(':root {\n  --rail-gap'), css.indexOf('#more-rail .more-row'));
const popCss = css.slice(css.indexOf('#more-rail .more-row'), css.indexOf('a:focus-visible, button:focus-visible'));
// balanced-brace blocks of a given @media header inside the rail CSS
function media(text, header) {
    const out = [];
    let at = 0;
    for (;;) {
        const i = text.indexOf(header, at);
        if (i < 0) break;
        let depth = 0, j = text.indexOf('{', i), k = j;
        for (; k < text.length; k++) { if (text[k] === '{') depth++; else if (text[k] === '}') { depth--; if (!depth) break; } }
        out.push(text.slice(j + 1, k));
        at = k;
    }
    return out;
}
const DESKS = media(railCss, '@media (min-width: 768px)'), PHONES = media(railCss, '@media (max-width: 767px)');
const DESK = DESKS.join('\n'), PHONE = PHONES.join('\n');
let top = railCss;
for (const blk of DESKS.concat(PHONES)) top = top.replace(blk, '');
const rules = text => [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({ sel: m[1].split(',').map(s => s.trim().replace(/\s+/g, ' ')), body: m[2].trim() }));
const TOP = rules(top), DRULES = rules(DESK), PRULES = rules(PHONE);
const find = (rs, sel) => rs.filter(r => r.sel.includes(sel));
T('visibility', () => {
    check('the rail CSS was found', railCss.length > 500 && TOP.length > 5 && DRULES.length > 3 && PRULES.length > 3, `${TOP.length} / ${DRULES.length} / ${PRULES.length} rules`);
    const farbeOnly = find(TOP, 'html:not([data-tab="farbe"]) .rail-farbe-only'), formOnly = find(TOP, 'html:not([data-tab="form"]) .rail-form-only');
    check('.rail-farbe-only is hidden outside the Farbe tab (html:not([data-tab="farbe"]))', farbeOnly.length === 1 && /display:\s*none/.test(farbeOnly[0].body));
    check('.rail-form-only (new) is hidden outside the Form tab, right next to it', formOnly.length === 1 && /display:\s*none/.test(formOnly[0].body) && railCss.indexOf('.rail-form-only') > railCss.indexOf('.rail-farbe-only'));
    const farbeHide = TOP.filter(r => /display:\s*none/.test(r.body) && r.sel.some(s => s.startsWith('html[data-tab="farbe"] ')));
    const hiddenInFarbe = new Set(farbeHide.flatMap(r => r.sel.map(s => s.replace('html[data-tab="farbe"] ', '').replace(/^#/, ''))));
    // a group hidden as a whole, or a single control
    const ids = [...new Set(G.flatMap(g => g.ids))];
    const visible = tab => {
        const out = [];
        for (const g of G) {
            if (tab !== 'farbe' && /rail-farbe-only/.test(g.cls)) continue;
            if (tab === 'farbe' && hiddenInFarbe.has(g.id)) continue;
            const items = g.ids.filter(id => {
                const el = (rail.match(new RegExp('<(?:a|button)\\b[^>]*\\bid="' + id + '"[^>]*>')) || [''])[0];
                const cls = (el.match(/\bclass="([^"]*)"/) || [, ''])[1];
                if (tab !== 'farbe' && /rail-farbe-only/.test(cls)) return false;
                if (tab !== 'form' && /rail-form-only/.test(cls)) return false;
                if (tab === 'farbe' && hiddenInFarbe.has(id)) return false;
                return true;
            });
            if (items.length) out.push(items);
        }
        return out;
    };
    const flat = tab => visible(tab).map(g => g.join(' ')).join(' | ');
    check('Form: A | B | C (Formorgel, Paste Pattern) | D | E | More (More is the last item on the desktop through CSS order)', flat('form') === 'btn-undo btn-redo btn-random | btn-toggle-nodes btn-toggle-lines btn-toggle-faces | btn-more-rail | btn-gallery btn-open | btn-info btn-save | btn-clear', flat('form'));
    check('Netz: as Form, without Paste Pattern', flat('netz') === 'btn-undo btn-redo btn-random | btn-toggle-nodes btn-toggle-lines btn-toggle-faces | btn-more-rail | btn-gallery | btn-info btn-save | btn-clear', flat('netz'));
    check('Farbe: points, fill | Farborgel (in the link\'s place) | info, download | the strategies | Reset Color; A, E, More (with the popover: Curve, Free, Neu anfangen) and the Formorgel link are hidden', flat('farbe') === 'btn-toggle-nodes btn-toggle-lines btn-toggle-faces | btn-farborgel | btn-info btn-save | btn-strategy-cyclic btn-strategy-area btn-strategy-symmetry btn-strategy-rings | btn-face-colors-reset', flat('farbe'));
    check('the Formorgel link is shown in Form and Netz, the Farborgel link only in Farbe; Paste Pattern only in Form', ['form', 'netz'].every(t => flat(t).includes('btn-gallery') && !flat(t).includes('btn-farborgel')) && flat('farbe').includes('btn-farborgel') && !flat('farbe').includes('btn-gallery') && flat('form').includes('btn-open') && !flat('netz').includes('btn-paste-pattern') && !flat('farbe').includes('btn-paste-pattern'));
    check('Farbe still hides Undo, Redo, Random, Clear and More (as a whole group each: a hidden group leaves no gap)', ['rail-group-a', 'rail-group-e', 'rail-group-more'].every(id => hiddenInFarbe.has(id)) && !hiddenInFarbe.has('btn-toggle-curve'));
});

console.log('\n== the CSS: order, spacing, links, phone ==');
T('layout', () => {
    // the order exceptions: DOM order = visual order everywhere except More on the desktop
    const orders = (rs) => rs.filter(r => /(^|;|\s)order\s*:/.test(r.body)).map(r => r.sel.join(','));
    check('on the tablet / desktop the ONLY rule with `order` is #rail-group-more (the last item); the Farbe `order: 1` of Info and Download is gone', JSON.stringify(orders(DRULES)) === JSON.stringify(['#rail-group-more']) && orders(TOP).length === 0, orders(DRULES).concat(orders(TOP)).join(' ; ') || 'none');
    check('...More\'s `order` is positive (it goes after every other group) and its margin is the rail gap, not the group gap, with no hairline', find(DRULES, '#rail-group-more').some(r => /order:\s*[1-9]/.test(r.body) && /margin-top:\s*var\(--rail-gap\)/.test(r.body)) && find(DRULES, '#rail-group-more::before').some(r => /display:\s*none/.test(r.body)));
    check('on the phone no group has an `order` (the rows are the wrappers; the canvas keeps order: 0)', JSON.stringify(orders(PRULES)) === JSON.stringify(['.canvas-row #canvas-container']), orders(PRULES).join(' ; ') || 'none');
    check('there is no per-button margin-top rule left: the spacing is on .rail-group (a gap inside, a margin above, a hairline in the margin)', !TOP.concat(DRULES, PRULES).some(r => r.sel.some(s => /^#btn-/.test(s) && !/::|:/.test(s)) && /margin-top/.test(r.body)) && find(TOP, '.rail-group').some(r => /flex-direction:\s*column/.test(r.body) && /gap:\s*var\(--rail-gap\)/.test(r.body) && /margin-top:\s*var\(--rail-group-gap\)/.test(r.body)) && find(DRULES, '.rail-group::before').some(r => /height:\s*1px/.test(r.body)));
    check('the first visible group has the row\'s top margin and no hairline: group A, and group B in the Farbe tab', find(DRULES, '#rail-group-a').some(r => /margin-top:\s*var\(--gap\)/.test(r.body)) && DRULES.some(r => r.sel.includes('html[data-tab="farbe"] #rail-group-b') && /margin-top:\s*var\(--gap\)/.test(r.body)) && DRULES.some(r => r.sel.includes('#rail-group-a::before') && r.sel.includes('html[data-tab="farbe"] #rail-group-b::before') && /display:\s*none/.test(r.body)));
    check('the wrappers are transparent on the desktop (display: contents: .rail-top, .rail-bm, .rail-bottom)', TOP.some(r => ['.rail-top', '.rail-bm', '.rail-bottom'].every(s => r.sel.includes(s)) && /display:\s*contents/.test(r.body)));
    // the links
    const btn = TOP.filter(r => r.sel.includes('.canvas-row .icon-btn'));
    check('.canvas-row .icon-btn is border-box with the --target size (an <a> is content-box: 48 + border made the links 50px)', btn.length === 1 && /box-sizing:\s*border-box/.test(btn[0].body) && /width:\s*var\(--target\)/.test(btn[0].body) && /height:\s*var\(--target\)/.test(btn[0].body));
    check('...and .icon-btn is display: flex in index.html (the links lay out like the buttons: flex, centred, same hover and active states)', /\n    \.icon-btn \{[^}]*display:\s*flex;[^}]*\}/.test(HTML) && /\.icon-btn:hover/.test(HTML) && /\.icon-btn\.active/.test(HTML));
    // the phone
    check('phone: .rail-left is display: contents; .rail-top and .rail-bottom are the rows (flex, wrap, 100% wide); .rail-bm keeps B and More together (flex: none)', find(PRULES, '.rail-left').some(r => /display:\s*contents/.test(r.body)) && PRULES.some(r => r.sel.includes('.rail-top') && r.sel.includes('.rail-bottom') && /display:\s*flex/.test(r.body) && /flex-wrap:\s*wrap/.test(r.body) && /flex:\s*0 0 100%/.test(r.body)) && find(PRULES, '.rail-bm').some(r => /display:\s*flex/.test(r.body) && /flex:\s*none/.test(r.body)));
    check('phone: a group is a row with the row gap and no margin; no extra gap between groups', find(PRULES, '.rail-group').some(r => /flex-direction:\s*row/.test(r.body) && /gap:\s*var\(--gap\)/.test(r.body) && /margin-top:\s*0/.test(r.body)));
    check('phone, Farbe: the rows are not forced (display: contents), so B, Farborgel and D share a line and the strategies the next', PRULES.some(r => r.sel.includes('html[data-tab="farbe"] .rail-top') && r.sel.includes('html[data-tab="farbe"] .rail-bottom') && /display:\s*contents/.test(r.body)));
    check('the rail CSS has no `flex-wrap` outside the phone block (the desktop rail, Farbe included, is one column with no wrap)', !TOP.concat(DRULES).some(r => /flex-wrap/.test(r.body)));
});

console.log('\n== the More popover (commit 2) ==');
T('popover', () => {
    const pa = HTML.indexOf('<div id="more-rail"'), pb = HTML.indexOf('<!-- Info card (UI rework 5a)');
    const pop = pa >= 0 && pb > pa ? HTML.slice(pa, pb) : '';
    check('the popover was found and Toggle Curve is INSIDE #more-rail (not in the rail any more)', pop.includes('id="btn-toggle-curve"') && !rail.includes('id="btn-toggle-curve"'));
    const order = ['btn-toggle-curve', 'btn-toggle-free', 'btn-toggle-free-endpoints', 'btn-alternative-net', 'more-sep', 'btn-restart', 'id="more-name"'].map(k => pop.indexOf(k.includes('=') ? k : (k === 'more-sep' ? 'class="more-sep"' : 'id="' + k + '"')));
    check('ONE row, in this order: Curve, Free, Free Endpoints, Alternative Net, a separator, "Neu anfangen", and the name line after it', order.every((x, i) => x > 0 && (i === 0 || x > order[i - 1])) && /<div class="more-row">/.test(pop), order.join(','));
    check('the four toggles are inside .more-toggles (the part that never wraps), the separator and the restart icon are siblings of it', /<div class="more-toggles">[\s\S]*btn-alternative-net[\s\S]*?<\/div>\s*<span class="more-sep" aria-hidden="true"><\/span>[\s\S]*id="btn-restart"/.test(pop));
    const rs = (pop.match(/<button id="btn-restart"[^>]*>[\s\S]*?<\/button>/) || [''])[0];
    check('#btn-restart: an icon-only button (no visible text), title = aria-label "Neu anfangen", data-i18n="restart.open", type=button, the Feather file-plus paths, 24 viewBox, stroke 2, 20px', /^<button id="btn-restart" class="icon-btn" type="button" title="Neu anfangen" aria-label="Neu anfangen" data-i18n="restart\.open"(?: data-level="advanced")?>/.test(rs) && rs.replace(/<svg[\s\S]*?<\/svg>/, '').replace(/<[^>]+>/g, '').trim() === '' && /viewBox="0 0 24 24"/.test(rs) && /stroke-width="2"/.test(rs) && /width="20" height="20"/.test(rs) && ['M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z', 'M14 2v6h6', 'M12 18v-6', 'M9 15h6'].every(d => rs.includes('d="' + d + '"')), rs.slice(0, 90));
    check('...and it is not the trash can of Clear and Reset Color', !rs.includes('M3 6h18M19 6v14'));
    const nm = (pop.match(/<p id="more-name"[^>]*>/) || [''])[0];
    check('the name line is a <p aria-hidden="true"> (no repeat to screen readers) with a state span and a label span', /aria-hidden="true"/.test(nm) && /class="more-name"/.test(nm) && /more-name-state[\s\S]*more-name-label/.test(pop.slice(pop.indexOf('id="more-name"'))));
    const nameCss = (popCss.match(/#more-rail \.more-name\s*\{([^}]*)\}/) || [, ''])[1];
    check('...with a RESERVED height (em), overflow hidden, clamped to its lines, and as wide as the row but never wider (width: 0; min-width: 100%): filling or emptying it moves nothing', /(^|;|\s)height:\s*[\d.]+em/.test(nameCss) && /overflow:\s*hidden/.test(nameCss) && /width:\s*0/.test(nameCss) && /min-width:\s*100%/.test(nameCss) && /line-clamp/.test(nameCss), nameCss.replace(/\s+/g, ' ').slice(0, 120));
    check('the row: flex, wraps (only the toggles and "Neu anfangen" are its children), the toggles never wrap, the icons are the rail\'s --target size, the separator is hidden below 320px', /#more-rail \.more-row\s*\{[^}]*flex-wrap:\s*wrap/.test(popCss) && /#more-rail \.more-toggles\s*\{[^}]*display:\s*flex[^}]*flex:\s*none/.test(popCss) && /#more-rail \.icon-btn\s*\{[^}]*width:\s*var\(--target\)[^}]*height:\s*var\(--target\)/.test(popCss) && /max-width:\s*319px\)\s*\{\s*#more-rail \.more-sep\s*\{\s*display:\s*none/.test(popCss));
    const mb = (rail.match(/<button id="btn-more-rail"[^>]*>/) || [''])[0];
    check('the Mehr button is named by its content ("Mehr: Kurve, Frei, Freie Endpunkte, Alternatives Netz": title = aria-label), has data-i18n, keeps aria-controls="more-rail", and is a .nav-more (the state dot of .nav-more.has-state::after)', /class="icon-btn nav-more"/.test(mb) && /title="Mehr: Kurve, Frei, Freie Endpunkte, Alternatives Netz"/.test(mb) && /aria-label="Mehr: Kurve, Frei, Freie Endpunkte, Alternatives Netz"/.test(mb) && /data-i18n="more\.rail\.button"/.test(mb) && /aria-controls="more-rail"/.test(mb));
    check('the restart dialog and its confirm flow are unchanged: Cancel before Confirm, #restart-overlay outside the popover', HTML.indexOf('id="cancel-restart"') > 0 && HTML.indexOf('id="confirm-restart"') > HTML.indexOf('id="cancel-restart"') && HTML.includes('id="restart-overlay"') && !pop.includes('id="restart-overlay"'));
    // ui-rail.js
    check('ui-rail.js: the aria-pressed mirror covers the six toggles, reads the class, and runs inside UI.onSync (every draw)', ['btn-toggle-nodes', 'btn-toggle-curve', 'btn-toggle-faces', 'btn-toggle-free', 'btn-toggle-free-endpoints', 'btn-alternative-net'].every(id => RAILJS.includes("'" + id + "'")) && /classList\.contains\('active'\)[\s\S]{0,80}'aria-pressed'|'aria-pressed'[\s\S]{0,200}classList\.contains\('active'\)/.test(RAILJS) && /UI\.onSync\(function \(\) \{ if \(typeof syncAutoFillControls === 'function'\) syncAutoFillControls\(\); syncGroundTip\(\); syncPressed\(\); syncDot\(\); refreshName\(\); \}\)/.test(RAILJS));
    check('ui-rail.js: the dot is the has-state class of #btn-more-rail, from the FOUR toggles inside the popover only (Fill and Nodes are not in the list)', /IN_MORE = \['btn-toggle-curve', 'btn-toggle-free', 'btn-toggle-free-endpoints', 'btn-alternative-net'\]/.test(RAILJS) && /toggle\('has-state'/.test(RAILJS));
    check('ui-rail.js: the name line listens to pointerdown (capture), focusin and a MOUSE-only pointerover (the touch path is pointerdown: iOS does not focus a button on a tap), and the words are keyed', /addEventListener\('pointerdown', touched, true\)/.test(RAILJS) && /addEventListener\('focusin', touched\)/.test(RAILJS) && /pointerType === 'mouse'/.test(RAILJS) && ['more.state.on', 'more.state.off', 'more.hint'].every(k => RAILJS.includes("'" + k + "'")));
    // sessionRestart untouched
    const sr = (SKETCH.match(/window\.sessionRestart = function \(\) \{[\s\S]*?\n    \};/) || [''])[0];
    const sha = require('crypto').createHash('sha1').update(sr).digest('hex');
    check('sessionRestart in sketch.js is byte-identical to its commit-1 text (writer.disable(), the key removals, the navigation: its order is guarded by tools/session/test-session-wiring.js)', sha === '7a5e39e0979a20f614e08c473a5967efa5ceb048', sha);
});

console.log('\n== wiring: no new binding, nothing moved out of reach ==');
T('wiring', () => {
    check('ui-rail.js has no p5 mousePressed binding and no select()', !/mousePressed|\bselect\(/.test(RAILJS));
    check('the rail markup has no inline handler (onclick and the like)', !/\son[a-z]+\s*=/.test(rail));
    check('no CSS rule restyles the rail by an id of a button that moved (#btn-clear, #btn-save, #btn-info, #btn-random)', !/#btn-(clear|save|info|random|undo|redo)\b/.test(railCss));
    check('every id the rail had before is still in the document exactly once', ['btn-undo', 'btn-redo', 'btn-clear', 'btn-random', 'btn-toggle-nodes', 'btn-toggle-curve', 'btn-toggle-free', 'btn-toggle-free-endpoints', 'btn-alternative-net', 'btn-restart', 'btn-toggle-faces', 'btn-info', 'btn-save', 'btn-more-rail', 'btn-gallery', 'btn-farborgel', 'btn-open', 'btn-face-colors-reset', 'btn-strategy-cyclic', 'btn-strategy-area', 'btn-strategy-symmetry', 'btn-strategy-rings', 'farbe-strategy-group', 'farbe-harmony-select'].every(id => (HTML.match(new RegExp('\\bid="' + id + '"', 'g')) || []).length === 1));
});

console.log(`\n${checks - failures}/${checks} checks passed`);
console.log(failures ? 'FAIL' : 'PASS');
process.exit(failures ? 1 : 0);
