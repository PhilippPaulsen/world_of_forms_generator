// tools/ui/test-farbe-fill-hint-chrome.js - task 323g (B4): the Farbe tab with the face fill OFF, in real Chrome (touch at 820 x 1180, mouse at 1280 x 900).
//   node tools/ui/test-farbe-fill-hint-chrome.js
// In the neutral state 2 / 3 / 4 are the gray keys and are not locked while the fill is off: the tap used to change nothing the person could see (323f, S5).
//  1. fill off, neutral: a tap on 2 (touch) / a click (mouse) writes the hint (dictionary key farbe.hint.fillOffGray, in the language of the page) into the notices
//  2. the fill is NOT switched on by it (the fill button stays off, activeShowFaces() false, the dot on the fill button stays): the person does it
//  3. fill on: the same tap gives no hint
//  4. a hue anchor (not neutral) with the fill off: the harmony keys are locked (aria-disabled) and a tap gives the old reason "Fläche füllen einschalten", not the new hint
// Sabotage (the real file is replaced by a copy served instead): each must turn the named part red. Without Chrome: "SKIPPED", exit 3.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..', '..');
const { launch } = require('../dev/chrome-proc.cjs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const SRC = fs.readFileSync(path.join(ROOT, 'ui-farbe.js'), 'utf8');
let checks = 0, failures = 0, quiet = false;
const check = (name, ok, detail) => { if (quiet) return; checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + String(detail).slice(0, 300) + ']' : ''}`); };
const chromePath = () => [process.env.AUFNAHME_CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find(p => fs.existsSync(p));
const URL_Q = 'index.html?v=2&shape=square&ordnung=4&lage=1&group=4*&lines=21a%2C41a';

async function open() {
    const exe = chromePath();
    if (!exe || typeof WebSocket !== 'function') return null;
    const over = {};
    const srv = http.createServer((req, res) => {
        const u = decodeURIComponent(req.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (over[u] !== undefined) { res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' }); return res.end(over[u]); }
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(res);
    });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${srv.address().port}/`;
    const C = await launch(exe, ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--disable-extensions', '--hide-scrollbars', 'about:blank'], 'fillhint-');
    const close = async () => { srv.close(); await C.stop(); };
    try {
        const t = (await (await fetch(`http://127.0.0.1:${C.port}/json/list`)).json()).find(x => x.type === 'page');
        const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
        let id = 0; const pend = new Map(); ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { const [ok, no] = pend.get(d.id); pend.delete(d.id); d.error ? no(new Error(d.error.message)) : ok(d.result); } };
        const send = (method, params = {}) => new Promise((ok, no) => { pend.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params })); });
        const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + ((r.exceptionDetails.exception || {}).description || '')); return r.result.value; };
        await send('Page.enable');
        return { send, ev, over, base, close };
    } catch (e) { await close(); throw e; }
}

async function scenario(h, touch) {
    const { send, ev } = h, R = {};
    const w = touch ? 820 : 1280, hh = touch ? 1180 : 900;
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: hh, deviceScaleFactor: 1, mobile: !!touch });
    await send('Emulation.setTouchEmulationEnabled', { enabled: !!touch, maxTouchPoints: 5 });
    const waitFor = async (expr, ms) => { for (let i = 0; i < (ms || 15000) / 50; i++) { if (await ev(expr)) return true; await sleep(50); } return false; };
    const center = sel => ev(`(() => { const b = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`);
    const tap = async sel => {
        const r = await center(sel);
        if (touch) { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [r] }); await sleep(50); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
        else { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r.x, y: r.y }); await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: r.x, y: r.y, button: 'left', buttons: 1, clickCount: 1 }); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r.x, y: r.y, button: 'left', buttons: 0, clickCount: 1 }); }
        await sleep(500);
    };
    const state = () => ev(`(() => { const b = document.getElementById('btn-harmony-2'); return { ad: b.getAttribute('aria-disabled'), notices: [...document.querySelectorAll('#ui-notices .notice')].map(n => n.textContent.trim()), fillOn: document.getElementById('btn-toggle-faces').classList.contains('active'), show: activeShowFaces(), dot: document.getElementById('btn-toggle-faces').classList.contains('needs-attn') }; })()`);
    await send('Page.navigate', { url: h.base + 'gallery.html' }); await sleep(800);   // any page of the origin: the autosave of the last run (sessionStorage, per tab) must not come back
    await ev('sessionStorage.clear(); localStorage.clear()');
    await send('Page.navigate', { url: h.base + URL_Q });
    await waitFor(`!!document.querySelector('#canvas-container canvas') && typeof activeShowFaces === 'function' && frameCount > 2`); await sleep(500);
    const want = await ev(`window.uiI18n.t('farbe.hint.fillOffGray')`);
    await tap('#tab-farbe');
    R.start = await state();
    await tap('#btn-harmony-2'); R.off = await state();
    await tap('#btn-toggle-faces'); R.on0 = await state();
    await tap('#btn-harmony-3'); R.on = await state();
    // a hue anchor: the harmony keys lock while the fill is off
    await ev(`(() => { const st = document.querySelector('#farbe-anchor-hue-stepper .stepper-btn[data-dir="1"]'); st.click(); })()`); await sleep(600);   // the hue stepper is locked while the fill is off, so the anchor is set first
    await tap('#btn-toggle-faces');   // fill off again
    R.hue = await state();
    await tap('#btn-harmony-2'); R.lock = await state();
    R.want = want;
    R.p1 = !!want && R.start.show === false && R.off.notices.includes(want);
    R.p2 = R.off.fillOn === false && R.off.show === false && R.off.dot === true;
    R.p3 = R.on0.show === true && R.on.show === true && !R.on.notices.includes(want);
    R.p4 = R.hue.ad === 'true' && R.lock.notices.length > 0 && !R.lock.notices.includes(want) && R.lock.notices.some(n => n === (R.hue.notices[0] || n));
    return R;
}

(async () => {
    const h = await open();
    if (!h) { console.log('SKIPPED: no Chrome'); process.exit(3); }
    try {
        for (const touch of [true, false]) {
            const R = await scenario(h, touch), lab = touch ? 'touch 820 x 1180' : 'mouse 1280 x 900';
            check('(1) ' + lab + ': fill off, neutral: a tap on "2" writes the hint into the notices (dictionary key farbe.hint.fillOffGray)', R.p1, JSON.stringify([R.want, R.start.show, R.off.notices]));
            check('(2) ' + lab + ': the tap does not switch the fill on (the fill button stays off, activeShowFaces() false, the dot stays)', R.p2, JSON.stringify(R.off));
            check('(3) ' + lab + ': with the fill on the same tap gives no hint', R.p3, JSON.stringify([R.on0.show, R.on.show, R.on.notices]));
            check('(4) ' + lab + ': with a hue anchor and the fill off the key is locked (aria-disabled) and a tap gives the reason, not the new hint', R.p4, JSON.stringify([R.hue.ad, R.lock.notices]));
        }
        console.log('-- sabotage');
        const sab = [
            ['no hint is written', "if (isNeutral() && /^[234]$/.test(type) && reason() === T['reason.fill.off']) UI.toast(T['hint.fill.off.gray'], 6000);", '', 'p1'],
            ['the hint switches the fill on', "UI.toast(T['hint.fill.off.gray'], 6000);", "{ UI.toast(T['hint.fill.off.gray'], 6000); const fb = document.getElementById('btn-toggle-faces'); if (fb) fb.click(); }", 'p2'],
            ['the hint also comes with the fill on', "&& reason() === T['reason.fill.off']) UI.toast(", ") UI.toast(", 'p3'],
        ];
        for (const [name, from, to, part] of sab) {
            if (SRC.split(from).length !== 2) { check('sabotage "' + name + '": the anchor is missing or not unique', false, from.slice(0, 60)); continue; }
            h.over['/ui-farbe.js'] = SRC.replace(from, () => to);
            quiet = true; let R = null; try { R = await scenario(h, true); } catch (e) { R = null; }
            quiet = false; delete h.over['/ui-farbe.js'];
            check('sabotage "' + name + '" turns ' + part + ' red', R === null || R[part] === false, R === null ? 'the run threw' : JSON.stringify([R.off, R.on]).slice(0, 200));
        }
    } finally { await send0(h); await h.close(); }
    console.log(failures ? 'FAIL' : 'PASS', checks + ' checks');
    process.exit(failures ? 1 : 0);
})().catch(e => { console.log('FAIL the test run itself crashed: ' + (e && e.stack)); process.exit(1); });
async function send0(h) { try { await h.send('Emulation.setTouchEmulationEnabled', { enabled: false }); } catch (e) { /* closing */ } }
