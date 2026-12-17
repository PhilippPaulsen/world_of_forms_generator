/* tools/gallery/reg-cdp.cjs - task 319g: a small Chrome (DevTools) harness for the register tests that need a real layout. Not a test itself.
 *   const h = await open(ROOT);   // { ev, send, load(w, h, query), center(sel), mouse, key, rect, over: { html, js }, sleep, close }
 * `over.html` / `over.js` are served in place of gallery.html / gallery-register.js (the sabotage runs of the tests). Without Chrome open() returns null.
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const { launch } = require('../dev/chrome-proc.cjs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.csv': 'text/csv' };
const chromePath = () => [process.env.AUFNAHME_CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find(p => fs.existsSync(p));
async function open(ROOT) {
    const exe = chromePath();
    if (!exe || typeof WebSocket !== 'function') return null;
    const over = { html: null, js: null, files: {} };   // files: served path -> text (task 323b: any other file, e.g. '/gallery-organ.js')
    const srv = http.createServer((req, res) => {
        const u = decodeURIComponent(req.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (over.files[u] !== undefined) { res.writeHead(200, { 'content-type': MIME[path.extname(u)] || 'text/plain', 'cache-control': 'no-store' }); return res.end(over.files[u]); }
        if (u === '/gallery-register.js' && over.js !== null) { res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' }); return res.end(over.js); }
        if (u === '/gallery.html' && over.html !== null) { res.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' }); return res.end(over.html); }
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('no'); }
        res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(res);
    });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    const port = srv.address().port;
    const C = await launch(exe, ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--disable-extensions', '--disable-background-networking', '--hide-scrollbars', 'about:blank'], 'regcdp-');
    const close = async () => { srv.close(); await C.stop(); };
    try {
        const target = (await (await fetch(`http://127.0.0.1:${C.port}/json/list`)).json()).find(t => t.type === 'page');
        const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
        let id = 0; const pend = new Map(), waiting = [];
        ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { const [ok, no] = pend.get(d.id); pend.delete(d.id); d.error ? no(new Error(d.error.message)) : ok(d.result); } else if (d.method) for (const w of waiting.splice(0)) { if (w.m === d.method) w.ok(); else waiting.push(w); } };
        const send = (method, params = {}) => new Promise((ok, no) => { pend.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params })); });
        const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + ((r.exceptionDetails.exception || {}).description || '')); return r.result.value; };
        await send('Page.enable'); await send('Emulation.setFocusEmulationEnabled', { enabled: true });
        const idle = async () => { for (let i = 0; i < 400 && (await ev(`document.getElementById('reg-list').getAttribute('aria-busy')`)) !== 'false'; i++) await sleep(25); };
        const load = async (w, hgt, q) => {
            await send('Emulation.setDeviceMetricsOverride', { width: w, height: hgt, deviceScaleFactor: 1, mobile: false });
            const wt = new Promise(ok => waiting.push({ m: 'Page.loadEventFired', ok }));
            await send('Page.navigate', { url: `http://127.0.0.1:${port}/gallery.html${q || ''}` }); await wt; await sleep(300);
            await idle(); await sleep(200);
        };
        const mouse = (type, [x, y]) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'mouse' });
        const center = sel => ev(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
        const click = async sel => { const c = await center(sel); await mouse('mouseMoved', c); await mouse('mousePressed', c); await mouse('mouseReleased', c); };
        const KEYS = { Escape: 27, Tab: 9 };
        const key = async (name, shift) => { const c = KEYS[name], m = shift ? 8 : 0; await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: name, code: name, modifiers: m, windowsVirtualKeyCode: c, nativeVirtualKeyCode: c }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: name, modifiers: m, windowsVirtualKeyCode: c, nativeVirtualKeyCode: c }); };
        const rect = sel => ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; })()`);
        return { ev, send, load, idle, center, mouse, click, key, rect, over, sleep, close, ROOT };
    } catch (e) { await close(); throw e; }
}
module.exports = { open, sleep };
