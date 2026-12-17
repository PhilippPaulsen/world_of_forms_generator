// tools/ui/test-register-typography.js - task 319b: the register has no font, size, weight, line height, colour or border colour of its own; it uses the tokens and classes of style.css.
//   node tools/ui/test-register-typography.js
//   REG_HTML=... REG_JS=... node tools/ui/test-register-typography.js        (sabotage runs: a copy of gallery.html / gallery-register.js in place of the real one)
//
// Part A (source text, always): in gallery.html (the register block between 319b-register-begin / -end, the body and h1 rules above it, and every style="" attribute) and in gallery-register.js
//   (style assignments, style attributes) no declaration of font, font-*, line-height, color, background(-color), border / border-*, outline, box-shadow has a fixed value: only var(...), inherit,
//   currentColor, transparent, none, lengths and keywords. One fixed colour is allowed: #b36b00, the hit mark (task 311). Part A also proves itself: it runs the scan over mutated copies
//   (one fixed value of each kind) and over the allowed colour.
// Part B (headless Chrome, getComputedStyle): the register's title, label, stepper number, shape button and symmetry button have the same computed values as the studio element of the same role
//   (index.html: #tab-form, .lt-name-label, #node-count-input, #nav-shapes buttons, #btn-sym-rotation). Without Chrome: "SKIPPED", exit 3 (never a green result, as with the guards).
const fs = require('fs');
const path = require('path');
const http = require('http');
const os = require('os');
const { launch } = require('../dev/chrome-proc.cjs');
const ROOT = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(f, 'utf8');
let checks = 0, failures = 0;
const check = (name, ok, detail) => { checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); };

// ---- part A ----------------------------------------------------------------------------------------------------------------------------------
const ALLOWED_COLOUR = '#b36b00';
const COLOUR_PROPS = /^(color|background|background-color|border|border-(top|right|bottom|left)(-color)?|border-color|outline|outline-color|box-shadow|text-decoration-color|fill|stroke)$/;
const FONT_PROPS = /^(font|font-family|font-size|font-weight|font-style|font-variant|line-height)$/;
const NAMED = /\b(black|white|red|green|blue|gray|grey|silver|orange|yellow|purple|pink|brown|navy|teal|maroon|olive|lime|aqua|fuchsia|gold|crimson)\b/i;
function declarations(css) {   // [{ sel, prop, value }]
    const out = []; css = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const re = /([^{}]+)\{([^{}]*)\}/g; let m;
    while ((m = re.exec(css))) for (const d of m[2].split(';')) { const i = d.indexOf(':'); if (i > 0) out.push({ sel: m[1].trim().replace(/\s+/g, ' ').slice(-70), prop: d.slice(0, i).trim().toLowerCase(), value: d.slice(i + 1).trim() }); }
    return out;
}
function bad(d) {   // a reason, or ''
    const v = d.value.replace(/var\([^)]*\)/g, ' ').replace(/!important/g, '');
    if (FONT_PROPS.test(d.prop)) return /^\s*(inherit|normal|initial|unset)?\s*$/.test(v) ? '' : 'fixed font value ' + d.prop + ': ' + d.value;
    if (COLOUR_PROPS.test(d.prop)) {
        const hex = (v.match(/#[0-9a-f]{3,8}\b/gi) || []).filter(h => h.toLowerCase() !== ALLOWED_COLOUR);
        if (hex.length || /\b(rgb|rgba|hsl|hsla)\(/i.test(v) || NAMED.test(v.replace(/currentColor/i, ''))) return 'fixed colour ' + d.prop + ': ' + d.value;
    }
    return '';
}
function scanHtml(html) {
    const bl = html.match(/\/\* 319b-register-begin \*\/([\s\S]*?)\/\* 319b-register-end \*\//);
    const head = (html.match(/<style>([\s\S]*?)<\/style>/) || [, ''])[1];
    const top = (head.split('/* 319b-register-begin */')[0].match(/(^|\})\s*(body|h1)\s*\{[^}]*\}/g) || []).join('\n');   // the page rules above the block
    const found = [];
    if (!bl) found.push('the 319b-register block is missing');
    for (const d of declarations((bl ? bl[1] : '') + '\n' + top.replace(/^\}/gm, ''))) { const r = bad(d); if (r) found.push(d.sel + ' { ' + r + ' }'); }
    const body = html.slice(html.indexOf('<body'));
    for (const m of body.matchAll(/\sstyle="([^"]*)"/g)) for (const d of declarations('x{' + m[1] + '}')) { const r = bad(d); if (r) found.push('style attribute: ' + r); }
    if (/<font\b|\scolor="|\sbgcolor="/i.test(body)) found.push('a presentational attribute (font / color / bgcolor)');
    return found;
}
function scanJs(js) {
    const found = [];
    for (const m of js.matchAll(/\.style\.([a-zA-Z]+)\s*=\s*([^;\n]+)/g)) { const prop = m[1].replace(/[A-Z]/g, c => '-' + c.toLowerCase()); const r = bad({ prop, value: m[2].replace(/['"`]/g, '') }); if (r) found.push('style.' + m[1] + ': ' + r); }
    if (/\.style\.cssText|setAttribute\(\s*['"]style['"]/.test(js)) { for (const m of js.matchAll(/(?:cssText\s*=|setAttribute\(\s*['"]style['"]\s*,)\s*['"`]([^'"`]*)['"`]/g)) for (const d of declarations('x{' + m[1] + '}')) { const r = bad(d); if (r) found.push('style text: ' + r); } }
    for (const m of js.matchAll(/style="([^"]*)"/g)) for (const d of declarations('x{' + m[1] + '}')) { const r = bad(d); if (r) found.push('style attribute in a string: ' + r); }
    return found;
}
const HTML = read(process.env.REG_HTML || path.join(ROOT, 'gallery.html')), JS = read(process.env.REG_JS || path.join(ROOT, 'gallery-register.js'));
const fa = scanHtml(HTML), fj = scanJs(JS);
check('A1 gallery.html: the register block, the body and h1 rules and the style attributes hold no fixed font, size, weight, line height, colour or border colour (only #b36b00)', fa.length === 0, fa.slice(0, 4).join(' | '));
check('A2 gallery-register.js: no style assignment with a fixed font or colour', fj.length === 0, fj.slice(0, 4).join(' | '));
const ORG = read(process.env.REG_ORGAN || path.join(ROOT, 'gallery-organ.js')), fo = scanJs(ORG);
check('A7 (323b) gallery-organ.js: no style assignment, style attribute or style text with a fixed font or colour (the Form organ uses the classes of gallery.html: tokens only), and the scan proves itself on a mutated copy', fo.length === 0 && scanJs(ORG + "\nx.style.color = '#ff0000';").length === 1 && scanJs(ORG + "\nx.style.fontSize = '13px';").length === 1, fo.slice(0, 4).join(' | '));
check('A3 the hit mark #b36b00 is the one fixed colour of the block', /\.reg-tile\.reg-hit \{ box-shadow: inset 0 0 0 3px #b36b00;/.test(HTML) && (HTML.match(/\/\* 319b-register-begin \*\/[\s\S]*?\/\* 319b-register-end \*\//) || [''])[0].match(/#[0-9a-f]{3,8}\b/gi).every(h => h.toLowerCase() === ALLOWED_COLOUR));
check('A4 (319g) the family mark and the mirror icon use tokens only: .reg-mark has --size-secondary, --color-secondary, --lh-caption; .reg-mirror has --color-bg and --color-text', /\.reg-mark \{[^}]*font-size: var\(--size-secondary\)[^}]*line-height: var\(--lh-caption\)[^}]*color: var\(--color-secondary\)/.test(HTML) && /\.reg-mirror \{[^}]*background: var\(--color-bg\)[^}]*color: var\(--color-text\)/.test(HTML));
check('A5 (320b) the mark of the same picture uses tokens only: .reg-dup has --size-secondary, --lh-caption, --color-text, --color-bg and --color-hairline', /\.reg-dup \{[^}]*font-size: var\(--size-secondary\)[^}]*line-height: var\(--lh-caption\)[^}]*color: var\(--color-text\)/.test(HTML) && /\.reg-dup \{[^}]*background: var\(--color-bg\)[^}]*border: 1px solid var\(--color-hairline\)/.test(HTML));
check('A6 (320c) the two switches One per picture / One direction are plain .icon-btn: no rule and no style attribute of their own in gallery.html, no style set from the script', !/reg-(one|dir)-toggle[^{]*\{/.test((HTML.match(/<style>[\s\S]*?<\/style>/) || [''])[0]) && !/id="reg-(one|dir)-toggle"[^>]*style=/.test(HTML) && !/style="[^"]*"[^>]*id="reg-(one|dir)-toggle"/.test(HTML));
// the scan proves itself on mutated copies: each kind of fixed value must be found, the allowed colour must not
const mutate = (text, from, to) => { if (!text.includes(from)) throw new Error('sabotage anchor missing: ' + from); return text.replace(from, to); };
const SAB = [
    ['a fixed font size in .reg-btn', () => scanHtml(mutate(HTML, '.reg-btn { min-height: 44px;', '.reg-btn { font-size: 14px; min-height: 44px;'))],
    ['a fixed weight in .reg-count (319f)', () => scanHtml(mutate(HTML, '.reg-count { font-size', '.reg-count { font-weight: 600; font-size'))],
    ['a fixed line height in the search message field (319f)', () => scanHtml(mutate(HTML, 'font-size: var(--size-base); line-height: var(--lh-caption); }\n    .reg-search-msg.is-error', 'font-size: var(--size-base); line-height: 1.25; }\n    .reg-search-msg.is-error'))],
    ['a fixed colour on the search message field border (319f)', () => scanHtml(mutate(HTML, '.reg-search-msg.is-error { border-left-color: var(--danger); }', '.reg-search-msg.is-error { border-left-color: #c00; }'))],
    ['a fixed size in the suggestion list (319c)', () => scanHtml(mutate(HTML, '.reg-suggest [role="option"] { box-sizing: border-box;', '.reg-suggest [role="option"] { font-size: 15px; box-sizing: border-box;'))],
    ['a fixed colour in the suggestion list border (319c)', () => scanHtml(mutate(HTML, 'border: 1px solid var(--color-text); border-radius: var(--radius); }\n    .reg-suggest[hidden]', 'border: 1px solid #333; border-radius: var(--radius); }\n    .reg-suggest[hidden]'))],
    ['a fixed colour on the filter row (319c)', () => scanHtml(mutate(HTML, '<div id="reg-filters" class="reg-ctl"', '<div style="background: #eee" id="reg-filters" class="reg-ctl"'))],
    ['a fixed line height in .reg-note (319c)', () => scanHtml(mutate(HTML, 'line-height: var(--lh-caption); color: var(--color-secondary); margin: 0; }', 'line-height: 15px; color: var(--color-secondary); margin: 0; }'))],
    ['a fixed font size in the family mark (319g)', () => scanHtml(mutate(HTML, 'padding-bottom: 2px; font-weight: var(--weight-regular); font-size: var(--size-secondary);', 'padding-bottom: 2px; font-weight: var(--weight-regular); font-size: 12px;'))],
    ['a fixed colour in the family mark (319g)', () => scanHtml(mutate(HTML, 'color: var(--color-secondary); }\n    /* without subgrid', 'color: #757575; }\n    /* without subgrid'))],
    ['a fixed colour in the mark of the same picture (320b)', () => scanHtml(mutate(HTML, 'font-weight: var(--weight-regular); color: var(--color-text); font-variant-numeric: tabular-nums; }', 'font-weight: var(--weight-regular); color: #111; font-variant-numeric: tabular-nums; }'))],
    ['a fixed colour on the mirror icon (319g)', () => scanHtml(mutate(HTML, 'background: var(--color-bg); border-radius: 3px; color: var(--color-text); pointer-events: none; }', 'background: #fff; border-radius: 3px; color: var(--color-text); pointer-events: none; }'))],
    ['a fixed font family on body', () => scanHtml(mutate(HTML, '    body {\n      margin: 0;', '    body {\n      font-family: Arial, sans-serif;\n      margin: 0;'))],
    ['a fixed colour in .reg-note', () => scanHtml(mutate(HTML, '.reg-note { font-size', '.reg-note { color: #333; font-size'))],
    ['a fixed border colour in .reg-tile', () => scanHtml(mutate(HTML, 'border: 1px solid var(--color-border-ui); border-radius: 4px; cursor: pointer; font: inherit; }', 'border: 1px solid #ccc; border-radius: 4px; cursor: pointer; font: inherit; }'))],
    ['a fixed colour word', () => scanHtml(mutate(HTML, '.reg-note { font-size', '.reg-note { background: white; font-size'))],
    ['a style attribute with a colour', () => scanHtml(mutate(HTML, '<h2 class="reg-sr">', '<h2 style="color: red" class="reg-sr">'))],
    ['a fixed colour on the switch One per picture (320c, a style attribute)', () => scanHtml(mutate(HTML, 'id="reg-one-toggle" aria-pressed="false"', 'id="reg-one-toggle" style="color: #333" aria-pressed="false"'))],
    ['a fixed font size on the switch One direction (320c, a rule of its own)', () => scanHtml(mutate(HTML, '.reg-note { font-size', '#reg-dir-toggle { font-size: 13px; }\n    .reg-note { font-size'))],
    ['a fixed colour set from the script', () => scanJs(JS + '\nel.style.color = "#333";\n')],
    ['a fixed size set from the script', () => scanJs(JS + '\nel.style.fontSize = "13px";\n')],
];
for (const [name, run] of SAB) { let n = -1; try { n = run().length; } catch (e) { n = -1; } check('A-sabotage: ' + name + ' turns the scan red', n > 0, String(n)); }
check('A-control: the allowed hit colour in a copy is not a finding', scanHtml(mutate(HTML, 'inset 0 0 0 3px #b36b00;', 'inset 0 0 0 3px #b36b00; outline-color: #b36b00;')).length === fa.length);

// ---- part B ----------------------------------------------------------------------------------------------------------------------------------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.csv': 'text/csv' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
function chromePath() { return [process.env.AUFNAHME_CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find(p => fs.existsSync(p)); }
async function partB() {
    const exe = chromePath();
    if (!exe || typeof WebSocket !== 'function') { console.log('part B SKIPPED: no Chrome (set AUFNAHME_CHROME) or no WebSocket in this Node'); return false; }
    const srv = http.createServer((req, res) => {
        const u = decodeURIComponent(req.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        const over = u === '/gallery.html' && process.env.REG_HTML ? process.env.REG_HTML : null;
        const file = over || f;
        if (!file.startsWith(ROOT) && !over || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('no'); }
        res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(file).pipe(res);
    });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    const port = srv.address().port;
    const C = await launch(exe, ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--disable-extensions', '--disable-background-networking', '--hide-scrollbars', '--force-color-profile=srgb', 'about:blank'], 'typo-chrome-');   // task 319d: tools/dev/chrome-proc.cjs (process group, ended on a signal and a crash, the profile removed)
    const dp = C.port;
    const done = async () => { srv.close(); await C.stop(); };
    try {
        if (!dp) throw new Error('Chrome reports no debug port');
        const target = (await (await fetch(`http://127.0.0.1:${dp}/json/list`)).json()).find(t => t.type === 'page');
        const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
        let id = 0; const pend = new Map(), waiting = [];
        ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { const [ok, no] = pend.get(d.id); pend.delete(d.id); d.error ? no(new Error(d.error.message)) : ok(d.result); } else if (d.method) for (const w of waiting.splice(0)) { if (w.m === d.method) w.ok(); else waiting.push(w); } };
        const send = (method, params = {}) => new Promise((ok, no) => { pend.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params })); });
        const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + ((r.exceptionDetails.exception || {}).description || '')); return r.result.value; };
        await send('Page.enable'); await send('Emulation.setFocusEmulationEnabled', { enabled: true }); await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
        const load = async p => { const w = new Promise(ok => waiting.push({ m: 'Page.loadEventFired', ok })); await send('Page.navigate', { url: `http://127.0.0.1:${port}/${p}` }); await w; await sleep(900); };
        const PROPS = ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'color', 'backgroundColor', 'borderTopColor', 'borderTopWidth', 'borderTopStyle', 'borderRadius', 'width', 'height', 'textAlign', 'fontVariantNumeric', 'letterSpacing', 'textTransform', 'borderLeftColor'];
        const grab = sel => ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const c = getComputedStyle(e), r = e.getBoundingClientRect(); const o = {}; for (const p of ${JSON.stringify(PROPS)}) o[p] = c[p]; o.x = Math.round(r.left * 10) / 10; o.y = Math.round(r.top * 10) / 10; return o; })()`);
        await ev('try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}');
        await load('index.html'); await ev('try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}'); await load('index.html');
        const S = {
            title: await grab('#tab-form'), header: await grab('.app-header'), label: await grab('.lt-name-label'), nameLabel: null, number: await grab('#node-count-input'),
            shapeOff: await grab('#nav-shapes [data-shape="hex"]'), first: await grab('#nav-shapes button'), shapeOn: await grab('#nav-shapes .active'), sym: await grab('#btn-sym-rotation'),
            stepper: await grab('#nav-node-stepper'), row: await grab('#nav-form'),
            sizeStepper: await grab('#nav-size-stepper'), chevron: await grab('#nav-node-stepper .stepper-btn'), display: await grab('#net-art-value'), icon: await grab('#nav-shapes .icon-btn svg'),
        };
        await load('gallery.html'); await ev('try { localStorage.clear(); } catch (e) {}'); await load('gallery.html');
        const R = {
            title: await grab('#reg-title'), header: await grab('.app-header'), label: await grab('.reg-count'), number: await grab('#reg-order-input'),
            shapeOff: await grab('#reg-row-shape [data-shape="hex"]'), first: await grab('#reg-row-shape button'), shapeOn: await grab('#reg-row-shape .active'), sym: await grab('#btn-sym-rotation'),
            stepper: await grab('#reg-order-stepper'), row: await grab('#reg-nav'),
        };
        const cmp = (role, a, b, props) => { const diffs = props.filter(p => (a && a[p]) !== (b && b[p])).map(p => p + ': register ' + (a && a[p]) + ' / studio ' + (b && b[p])); check('B ' + role + ': computed values equal the studio element (' + props.join(', ') + ')', !!a && !!b && diffs.length === 0, !a || !b ? 'element missing (register ' + !!a + ', studio ' + !!b + ')' : diffs.join('; ')); };
        const FONT = ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'color'];
        cmp('title (#reg-title / #tab-form)', R.title, S.title, FONT.concat(['height', 'x', 'y']));
        cmp('header (the bar: height, border colour and width)', R.header, S.header, ['height', 'borderTopColor', 'fontFamily']);
        cmp('caption (.reg-count, task 319f: was .reg-status / .lt-name-label), line height 15 px from --lh-caption', R.label, S.label, ['fontFamily', 'fontSize', 'fontWeight', 'color', 'lineHeight']);
        cmp('stepper number (#reg-order-input / #node-count-input)', R.number, S.number, FONT.concat(['textAlign', 'fontVariantNumeric', 'width', 'height']));
        cmp('stepper frame (#reg-order-stepper / #nav-node-stepper)', R.stepper, S.stepper, ['height', 'borderRadius', 'backgroundColor', 'color']);
        cmp('shape button, not pressed (hex)', R.shapeOff, S.shapeOff, ['fontFamily', 'color', 'backgroundColor', 'borderTopColor', 'borderTopWidth', 'borderTopStyle', 'borderRadius', 'width', 'height']);
        cmp('shape button, pressed', R.shapeOn, S.shapeOn, ['color', 'backgroundColor', 'borderTopColor', 'borderRadius', 'width', 'height']);
        cmp('symmetry button (#btn-sym-rotation, pressed)', R.sym, S.sym, ['color', 'backgroundColor', 'borderTopColor', 'borderRadius', 'width', 'height']);
        check('B the register is on the same place as the studio for the first shape button (x and y)', R.shapeOff && S.shapeOff && Math.abs(R.first.x - S.first.x) < 0.6 && Math.abs(R.first.y - S.first.y) < 0.6, [R.first.x + ',' + R.first.y, S.first.x + ',' + S.first.y].join(' / '));
        // task 319c: filters, page stepper, suggestion list, tile border, tablet columns
        const R2 = {
            mirrorOff: await grab('#reg-mirror-toggle'), lenOff: await grab('#reg-row-length button'), sizeStepper: await grab('#reg-size-stepper'), display: await grab('#reg-size-value'),
            pager: await grab('#reg-pager'), pageInput: await grab('#reg-page-input'), chevron: await grab('#reg-next'), tile: await grab('.reg-tile'),
        };
        cmp('filter toggle, not pressed (#reg-mirror-toggle / studio shape button)', R2.mirrorOff, S.shapeOff, ['fontFamily', 'color', 'backgroundColor', 'borderTopColor', 'borderTopWidth', 'borderTopStyle', 'borderRadius', 'width', 'height']);
        cmp('length toggle, not pressed (first of three / studio shape button)', R2.lenOff, S.shapeOff, ['color', 'backgroundColor', 'borderTopColor', 'borderRadius', 'width', 'height']);
        await ev(`document.querySelector('#reg-mirror-toggle').click()`); await sleep(300);
        const pressed = await grab('#reg-mirror-toggle');
        cmp('filter toggle, pressed (#reg-mirror-toggle / studio shape button, pressed)', pressed, S.shapeOn, ['color', 'backgroundColor', 'borderTopColor', 'borderRadius', 'width', 'height']);
        check('B filter toggle: aria-pressed true after the click, the name is "Mirror-equal forms only"', await ev(`(() => { const b = document.querySelector('#reg-mirror-toggle'); return b.getAttribute('aria-pressed') === 'true' && b.getAttribute('aria-label') === 'Mirror-equal forms only' && !!b.querySelector('svg.ico'); })()`));
        cmp('size stepper frame (#reg-size-stepper / #nav-size-stepper)', R2.sizeStepper, S.sizeStepper, ['height', 'borderRadius', 'backgroundColor', 'color']);
        cmp('size stepper display (#reg-size-value / #net-art-value)', R2.display, S.display, ['fontFamily', 'fontSize', 'fontWeight', 'color', 'textAlign', 'fontVariantNumeric']);
        cmp('page stepper frame (#reg-pager / #nav-node-stepper)', R2.pager, S.stepper, ['height', 'borderRadius', 'backgroundColor', 'color']);
        cmp('page number (#reg-page-input / #node-count-input): font; the width is the class stepper-input-wide, wider than the studio field', R2.pageInput, S.number, FONT.concat(['textAlign', 'fontVariantNumeric', 'height']));
        check('B page number: four digits fit (width 4.4ch = 4.4 x the digit width, wider than the studio field)', !!R2.pageInput && !!S.number && parseFloat(R2.pageInput.width) > parseFloat(S.number.width), R2.pageInput && S.number && R2.pageInput.width + ' / ' + S.number.width);
        cmp('page chevron (#reg-next / studio stepper chevron): size and colour', R2.chevron, S.chevron, ['width', 'height', 'color', 'backgroundColor']);
        const tok = await ev(`(() => { const v = getComputedStyle(document.documentElement).getPropertyValue('--color-border-ui').trim(), t = document.querySelector('.reg-tile'); return { v, border: getComputedStyle(t).borderTopColor, st: getComputedStyle(document.querySelector('.reg-count')).lineHeight }; })()`);
        check('B tile border: the token --color-border-ui is #8a8a8a and the tile border is that colour (rgb 138 138 138)', tok.v.toLowerCase() === '#8a8a8a' && tok.border === 'rgb(138, 138, 138)', JSON.stringify(tok));
        // the suggestion list: a stored recently list, focus in the empty field
        await ev(`localStorage.setItem('wof-register-recent', JSON.stringify({ v: 1, forms: ['4q2_4s_21a'] }))`); await load('gallery.html');
        await ev(`document.getElementById('reg-search-input').focus()`); await sleep(200);
        const sug = await grab('#reg-suggest [role="option"]'), box = await grab('#reg-suggest'), field = await grab('#reg-search-input');
        check('B suggestion list: open with focus in the empty field, role listbox / option, the input is a combobox with aria-expanded true', await ev(`(() => { const i = document.getElementById('reg-search-input'), l = document.getElementById('reg-suggest'); return !l.hidden && i.getAttribute('role') === 'combobox' && i.getAttribute('aria-expanded') === 'true' && l.getAttribute('role') === 'listbox' && l.querySelectorAll('[role=option]').length === 2; })()`));
        cmp('suggestion option (font of the studio stepper number: 16 px, Book, black)', sug, S.number, ['fontFamily', 'fontSize', 'fontWeight', 'color']);
        cmp('suggestion list (box: white, black 1 px border, radius of the studio buttons)', box, S.shapeOff, ['backgroundColor', 'borderTopWidth', 'borderRadius']);
        check('B suggestion list: below the field and not over it (top of the list >= bottom of the field), black border', !!box && !!field && box.y >= field.y + parseFloat(field.height) - 0.5 && box.borderTopColor === 'rgb(0, 0, 0)', box && field && box.y + ' / ' + (field.y + parseFloat(field.height)));
        // task 319f: the count beside the title, the suffix, the notice window and the search message field
        const R3 = { count: await grab('.reg-count'), suffix: await grab('.stepper-suffix'), title: R.title };
        cmp('count (.reg-count) and the page suffix (.stepper-suffix) are both the caption: 12 px, Book, secondary grey', R3.count, R3.suffix, ['fontFamily', 'fontSize', 'fontWeight', 'color']);
        await ev(`UI.notify('Recently viewed cleared', {})`); await sleep(200);
        const note = await grab('#ui-notices .notice'), note2 = await grab('#ui-notices .notice .notice-text');
        cmp('notice window (UI.notify, the studio pattern): 16 px, Book, black text in the studio font', note, S.number, ['fontFamily', 'fontSize', 'fontWeight', 'color']);
        check('B notice window: white, black 1 px border, radius of the studio buttons (the one of the studio notices)', !!note && note.backgroundColor === 'rgb(255, 255, 255)' && note.borderTopWidth === '1px' && note.borderTopColor === 'rgb(0, 0, 0)' && note.borderRadius === S.shapeOff.borderRadius, JSON.stringify(note && [note.backgroundColor, note.borderTopWidth, note.borderRadius]));
        await ev(`document.getElementById('reg-search-input').value = 'zz'; regSearch('zz')`); await sleep(500);
        const msg = await grab('#reg-search-msg'), fld = await grab('#reg-search-input');
        cmp('search message field: white, black 1 px border, radius of the studio buttons', msg, S.shapeOff, ['backgroundColor', 'borderTopWidth', 'borderRadius']);
        check('B search message field: visible, below the search field (top >= bottom of the field), error edge is --danger', !!msg && !!fld && msg.display !== 'none' && msg.y >= fld.y + parseFloat(fld.height) - 0.5 && msg.borderLeftColor === await ev(`(() => { const x = document.createElement('i'); x.style.color = 'var(--danger)'; document.body.appendChild(x); const c = getComputedStyle(x).color; x.remove(); return c; })()`), msg && fld && msg.y + ' / ' + (fld.y + parseFloat(fld.height)));
        // task 319g: the family mark is the caption (12 px, Book, secondary grey, line 15 px) and the mirror icon is the studio's symMirror in the text colour
        { const mark = await grab('.reg-mark'); cmp('family mark (.reg-mark) is the caption like the count: 12 px, Book, secondary grey', mark, R3.count, ['fontFamily', 'fontSize', 'fontWeight', 'color']);
          check('B family mark: line height 15 px (--lh-caption), not bold', !!mark && mark.lineHeight === '15px' && R3.count.fontWeight === mark.fontWeight, mark && mark.lineHeight); }
        await ev(`regSetState('group', 'rotation'); regSetNet('hex', 9, 2)`); for (let i = 0; i < 400 && !(await ev(`(() => { const l = document.getElementById('reg-list'); return !!l && l.getAttribute('aria-busy') === 'false' && !!l.querySelector('.reg-mirror'); })()`)); i++) await sleep(50);   // task 320a: waits for the cold 9*2 (with the class step about 0.8 s), no fixed 800 ms
        { const mi = await ev(`(() => { const e = document.querySelector('.reg-mirror'), s = e && e.querySelector('svg'); if (!s) return null; const c = getComputedStyle(e), r = s.getBoundingClientRect(); return { color: c.color, bg: c.backgroundColor, w: r.width, h: r.height, stroke: getComputedStyle(s.querySelector('path')).stroke }; })()`);
          check('B mirror icon (.reg-mirror): the symMirror of the studio, 18 px, black on white, stroke in the text colour', !!mi && mi.w === 18 && mi.h === 18 && mi.color === 'rgb(0, 0, 0)' && mi.bg === 'rgb(255, 255, 255)' && mi.stroke === 'rgb(0, 0, 0)', JSON.stringify(mi)); }
        await ev(`regSetState('group', 'main'); regSetNet('square', 4, 1)`); await sleep(500);
        // tablet: "large" shows three columns
        await ev(`localStorage.setItem('wof-register-size', JSON.stringify({ v: 1, size: 'l' }))`);
        await send('Emulation.setDeviceMetricsOverride', { width: 768, height: 1024, deviceScaleFactor: 1, mobile: false }); await load('gallery.html');
        const cols = await ev(`getComputedStyle(document.querySelector('.reg-list')).gridTemplateColumns.trim().split(/\\s+/).length`);
        check('B tablet (768 px), tile size large: three columns (was four)', cols === 3, String(cols));
        await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
        await done(); return true;
    } catch (e) { check('B Chrome run', false, String(e && e.message)); await done(); return true; }
}
(async () => {
    const ran = await partB();
    console.log(`\n${checks - failures}/${checks} checks passed`);
    if (failures) { console.log('FAIL'); process.exit(1); }
    if (!ran) { console.log('part B SKIPPED: not a green result'); process.exit(3); }
    if (!process.env.REG_HTML) {   // B-sabotage (319g): a copy whose mark has the wrong size (a token, so part A stays green) must turn part B red
        const cp = require('child_process'), tmp = path.join(require('os').tmpdir(), 'reg-typo-sab-' + process.pid + '.html');
        fs.writeFileSync(tmp, mutate(HTML, 'padding-bottom: 2px; font-weight: var(--weight-regular); font-size: var(--size-secondary);', 'padding-bottom: 2px; font-weight: var(--weight-regular); font-size: var(--size-base);'));
        const r = cp.spawnSync(process.execPath, [__filename], { env: Object.assign({}, process.env, { REG_HTML: tmp }), encoding: 'utf8', timeout: 120000 }); fs.unlinkSync(tmp);
        const red = r.status === 1 && /FAIL\s+B family mark/.test(r.stdout);
        console.log((red ? 'PASS' : 'FAIL') + '  B-sabotage: a mark of 16 px (a token, part A green) turns part B red'); if (!red) process.exit(1);
    }
    console.log('PASS');
})();
