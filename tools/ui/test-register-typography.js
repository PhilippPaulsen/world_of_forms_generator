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
const { spawn } = require('child_process');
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
check('A3 the hit mark #b36b00 is the one fixed colour of the block', /\.reg-tile\.reg-hit \{ box-shadow: inset 0 0 0 3px #b36b00;/.test(HTML) && (HTML.match(/\/\* 319b-register-begin \*\/[\s\S]*?\/\* 319b-register-end \*\//) || [''])[0].match(/#[0-9a-f]{3,8}\b/gi).every(h => h.toLowerCase() === ALLOWED_COLOUR));
// the scan proves itself on mutated copies: each kind of fixed value must be found, the allowed colour must not
const mutate = (text, from, to) => { if (!text.includes(from)) throw new Error('sabotage anchor missing: ' + from); return text.replace(from, to); };
const SAB = [
    ['a fixed font size in .reg-btn', () => scanHtml(mutate(HTML, '.reg-btn { min-height: 44px;', '.reg-btn { font-size: 14px; min-height: 44px;'))],
    ['a fixed weight in .reg-label', () => scanHtml(mutate(HTML, '.reg-label { font-size', '.reg-label { font-weight: 600; font-size'))],
    ['a fixed font family on body', () => scanHtml(mutate(HTML, '    body {\n      margin: 0;', '    body {\n      font-family: Arial, sans-serif;\n      margin: 0;'))],
    ['a fixed colour in .reg-note', () => scanHtml(mutate(HTML, '.reg-note { font-size', '.reg-note { color: #333; font-size'))],
    ['a fixed border colour in .reg-tile', () => scanHtml(mutate(HTML, 'border: 1px solid var(--color-hairline); border-radius: 4px; cursor: pointer; font: inherit; }', 'border: 1px solid #ccc; border-radius: 4px; cursor: pointer; font: inherit; }'))],
    ['a fixed colour word', () => scanHtml(mutate(HTML, '.reg-note { font-size', '.reg-note { background: white; font-size'))],
    ['a style attribute with a colour', () => scanHtml(mutate(HTML, '<h2 class="reg-sr">', '<h2 style="color: red" class="reg-sr">'))],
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
    const port = srv.address().port, profile = fs.mkdtempSync(path.join(os.tmpdir(), 'typo-chrome-'));
    const proc = spawn(exe, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run', '--disable-extensions', '--disable-background-networking', '--hide-scrollbars', '--force-color-profile=srgb', 'about:blank'], { stdio: 'ignore' });
    let dp = 0; for (let i = 0; i < 100 && !dp; i++) { try { dp = Number(read(path.join(profile, 'DevToolsActivePort')).split('\n')[0]) || 0; } catch (e) { /* not yet */ } if (!dp) await sleep(200); }
    const done = async () => { try { proc.kill(); } catch (e) { /* gone */ } srv.close(); await sleep(300); try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* temp */ } };
    try {
        if (!dp) throw new Error('Chrome reports no debug port');
        const target = (await (await fetch(`http://127.0.0.1:${dp}/json/list`)).json()).find(t => t.type === 'page');
        const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
        let id = 0; const pend = new Map(), waiting = [];
        ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { const [ok, no] = pend.get(d.id); pend.delete(d.id); d.error ? no(new Error(d.error.message)) : ok(d.result); } else if (d.method) for (const w of waiting.splice(0)) { if (w.m === d.method) w.ok(); else waiting.push(w); } };
        const send = (method, params = {}) => new Promise((ok, no) => { pend.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params })); });
        const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + ((r.exceptionDetails.exception || {}).description || '')); return r.result.value; };
        await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
        const load = async p => { const w = new Promise(ok => waiting.push({ m: 'Page.loadEventFired', ok })); await send('Page.navigate', { url: `http://127.0.0.1:${port}/${p}` }); await w; await sleep(900); };
        const PROPS = ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'color', 'backgroundColor', 'borderTopColor', 'borderTopWidth', 'borderTopStyle', 'borderRadius', 'width', 'height', 'textAlign', 'fontVariantNumeric', 'letterSpacing', 'textTransform'];
        const grab = sel => ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const c = getComputedStyle(e), r = e.getBoundingClientRect(); const o = {}; for (const p of ${JSON.stringify(PROPS)}) o[p] = c[p]; o.x = Math.round(r.left * 10) / 10; o.y = Math.round(r.top * 10) / 10; return o; })()`);
        await ev('try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}');
        await load('index.html'); await ev('try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}'); await load('index.html');
        const S = {
            title: await grab('#tab-form'), header: await grab('.app-header'), label: await grab('.lt-name-label'), number: await grab('#node-count-input'),
            shapeOff: await grab('#nav-shapes [data-shape="hex"]'), first: await grab('#nav-shapes button'), shapeOn: await grab('#nav-shapes .active'), sym: await grab('#btn-sym-rotation'),
            stepper: await grab('#nav-node-stepper'), row: await grab('#nav-form'),
        };
        await load('gallery.html'); await ev('try { localStorage.clear(); } catch (e) {}'); await load('gallery.html');
        const R = {
            title: await grab('#reg-title'), header: await grab('.app-header'), label: await grab('#reg-lbl-mirror'), number: await grab('#reg-order-input'),
            shapeOff: await grab('#reg-row-shape [data-shape="hex"]'), first: await grab('#reg-row-shape button'), shapeOn: await grab('#reg-row-shape .active'), sym: await grab('#btn-sym-rotation'),
            stepper: await grab('#reg-order-stepper'), row: await grab('#reg-nav'),
        };
        const cmp = (role, a, b, props) => { const diffs = props.filter(p => (a && a[p]) !== (b && b[p])).map(p => p + ': register ' + (a && a[p]) + ' / studio ' + (b && b[p])); check('B ' + role + ': computed values equal the studio element (' + props.join(', ') + ')', !!a && !!b && diffs.length === 0, !a || !b ? 'element missing (register ' + !!a + ', studio ' + !!b + ')' : diffs.join('; ')); };
        const FONT = ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'color'];
        cmp('title (#reg-title / #tab-form)', R.title, S.title, FONT.concat(['height', 'x', 'y']));
        cmp('header (the bar: height, border colour and width)', R.header, S.header, ['height', 'borderTopColor', 'fontFamily']);
        cmp('label (#reg-lbl-mirror / .lt-name-label)', R.label, S.label, ['fontFamily', 'fontSize', 'fontWeight', 'color']);
        cmp('stepper number (#reg-order-input / #node-count-input)', R.number, S.number, FONT.concat(['textAlign', 'fontVariantNumeric', 'width', 'height']));
        cmp('stepper frame (#reg-order-stepper / #nav-node-stepper)', R.stepper, S.stepper, ['height', 'borderRadius', 'backgroundColor', 'color']);
        cmp('shape button, not pressed (hex)', R.shapeOff, S.shapeOff, ['fontFamily', 'color', 'backgroundColor', 'borderTopColor', 'borderTopWidth', 'borderTopStyle', 'borderRadius', 'width', 'height']);
        cmp('shape button, pressed', R.shapeOn, S.shapeOn, ['color', 'backgroundColor', 'borderTopColor', 'borderRadius', 'width', 'height']);
        cmp('symmetry button (#btn-sym-rotation, pressed)', R.sym, S.sym, ['color', 'backgroundColor', 'borderTopColor', 'borderRadius', 'width', 'height']);
        cmp('net row (#reg-nav / #nav-form): height, border colour, x of the first button', R.row, S.row, ['height', 'borderTopColor']);
        check('B the register is on the same place as the studio for the first shape button (x and y)', R.shapeOff && S.shapeOff && Math.abs(R.first.x - S.first.x) < 0.6 && Math.abs(R.first.y - S.first.y) < 0.6, [R.first.x + ',' + R.first.y, S.first.x + ',' + S.first.y].join(' / '));
        await done(); return true;
    } catch (e) { check('B Chrome run', false, String(e && e.message)); await done(); return true; }
}
(async () => {
    const ran = await partB();
    console.log(`\n${checks - failures}/${checks} checks passed`);
    if (failures) { console.log('FAIL'); process.exit(1); }
    if (!ran) { console.log('part B SKIPPED: not a green result'); process.exit(3); }
    console.log('PASS');
})();
