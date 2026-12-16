// tools/dev/measure-dubletten-320a-heap.cjs - Auftrag 320a: Heap des Register-Workers (CDP Runtime.getHeapUsage nach zweimaliger GC), Verfahren von 319d. Hilfsdatei, kein Test.
//   node tools/dev/measure-dubletten-320a-heap.cjs [--base DATEI]     DATEI = gallery-register.js des Vergleichsstands (git show BASIS:gallery-register.js > DATEI); ohne --base: der Arbeitsstand
// Szenarien (je ein frisch geladenes gallery.html): A) 9*2 allein; B) die vier groessten Netze zusammen 9*2, 8*2, 12*1, 11*1 (Cache <= 4);
// C) Wechsel 9*2 -> 12*1 -> 12q2 viermal hintereinander. Je Schritt: Zeit bis zur ersten Kachel (ms, ohne Drosselung) und Heap von Worker und Hauptthread (MB).
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const { launch } = require('./chrome-proc.cjs');
const ROOT = path.join(__dirname, '..', '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const bi = process.argv.indexOf('--base'), BASE = bi > 0 ? fs.readFileSync(process.argv[bi + 1], 'utf8') : null;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.csv': 'text/csv' };
const exe = [process.env.AUFNAHME_CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium'].find(p => p && fs.existsSync(p));
const NETS = { '9*2': ['hex', 9, 2], '8*2': ['hex', 8, 2], '12*1': ['hex', 12, 1], '11*1': ['hex', 11, 1], '12q2': ['square', 12, 2], '4q1': ['square', 4, 1] };

async function cdp(wsUrl) {
    const ws = new WebSocket(wsUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    let id = 0; const pend = new Map(), workers = [];
    ws.onmessage = m => {
        const d = JSON.parse(m.data);
        if (d.id && pend.has(d.id)) { const [ok, no] = pend.get(d.id); pend.delete(d.id); d.error ? no(new Error(d.error.message)) : ok(d.result); }
        else if (d.method === 'Target.attachedToTarget' && d.params.targetInfo.type === 'worker') workers.push(d.params.sessionId);
        else if (d.method === 'Target.detachedFromTarget') { const i = workers.indexOf(d.params.sessionId); if (i >= 0) workers.splice(i, 1); }
    };
    return { workers, send: (method, params = {}, sessionId) => new Promise((ok, no) => { const n = ++id; pend.set(n, [ok, no]); ws.send(JSON.stringify(Object.assign({ id: n, method, params }, sessionId ? { sessionId } : {}))); setTimeout(() => { if (pend.has(n)) { pend.delete(n); no(new Error('timeout ' + method)); } }, 20000); }), close: () => ws.close() };
}
async function main() {
    if (!exe) { console.log('SKIPPED: no Chrome'); return; }
    const srv = http.createServer((req, res) => {
        const u = decodeURIComponent(req.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (u === '/gallery-register.js' && BASE !== null) { res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' }); return res.end(BASE); }
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('no'); }
        res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(res);
    });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    const port = srv.address().port;
    const C = await launch(exe, ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--disable-extensions', '--disable-background-networking', '--hide-scrollbars', 'about:blank'], 'regheap-');
    try {
        const list = async () => (await (await fetch(`http://127.0.0.1:${C.port}/json/list`)).json());
        const page = await cdp((await list()).find(t => t.type === 'page').webSocketDebuggerUrl);
        const ev = async expr => { const r = await page.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text); return r.result.value; };
        await page.send('Page.enable'); await page.send('Runtime.enable'); await page.send('HeapProfiler.enable');
        await page.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
        await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
        const ready = async () => { for (let i = 0; i < 4000; i++) { if (await ev(`(() => { const l = document.getElementById('reg-list'); return !!l && l.getAttribute('aria-busy') === 'false' && !!l.querySelector('.reg-tile'); })()`)) return true; await sleep(25); } return false; };
        const load = async () => { await page.send('Page.navigate', { url: `http://127.0.0.1:${port}/gallery.html` }); await sleep(300); await ready(); };
        const heaps = async () => {
            const sid = page.workers[page.workers.length - 1];
            for (let i = 0; i < 2; i++) { await page.send('HeapProfiler.collectGarbage'); if (sid) await page.send('HeapProfiler.collectGarbage', {}, sid); }
            const m = await page.send('Runtime.getHeapUsage'), w = sid ? await page.send('Runtime.getHeapUsage', {}, sid) : null;
            return { worker: w ? w.usedSize / 1048576 : NaN, main: m.usedSize / 1048576 };
        };
        const go = async k => { const [s, o, l] = NETS[k]; const t0 = Date.now(); await ev(`regSetNet(${JSON.stringify(s)}, ${o}, ${l})`); await sleep(30); await ready(); return Date.now() - t0; };
        const fmt = h => 'Worker ' + h.worker.toFixed(1) + ' MB, Hauptthread ' + h.main.toFixed(1) + ' MB';
        console.log('Stand: ' + (BASE !== null ? 'Vergleich (--base)' : 'Arbeitsstand'));
        await load(); console.log('Start 4q1:', fmt(await heaps()));
        // A
        await load(); let ms = await go('9*2'); console.log('A) 9*2 allein: erste Kachel nach ' + ms + ' ms,', fmt(await heaps()));
        // B
        await load(); const row = [];
        for (const k of ['9*2', '8*2', '12*1', '11*1']) { ms = await go(k); row.push(k + ' ' + ms + ' ms'); }
        const st = await ev(`new Promise(r => _regCall('stats', [], null, r))`);
        console.log('B) die vier groessten (' + row.join(', ') + '): Cache ' + st.reg + ' Netze (LRU ' + st.lru.join(' ') + '),', fmt(await heaps()));
        // C
        await load(); const seq = []; let h;
        for (let r = 0; r < 4; r++) for (const k of ['9*2', '12*1', '12q2']) { await go(k); }
        h = await heaps(); console.log('C) Wechsel 9*2 -> 12*1 -> 12q2, viermal:', fmt(h));
        void seq;
        // T) Zeit bis zur ersten Kachel von 9*2 mit gedrosselter CPU (wie 319d: 4x und 6x), kalt
        for (const rate of [4, 6]) {
            await load(); const sid = page.workers[page.workers.length - 1];
            await page.send('Emulation.setCPUThrottlingRate', { rate }); await page.send('Emulation.setCPUThrottlingRate', { rate }, sid).catch(e => console.log('   (Drosselung im Worker: ' + e.message + ')'));
            ms = await go('9*2');
            await page.send('Emulation.setCPUThrottlingRate', { rate: 1 }); await page.send('Emulation.setCPUThrottlingRate', { rate: 1 }, sid).catch(() => 0);
            console.log('T) 9*2 kalt bei ' + rate + 'x (Seite und Worker gedrosselt): erste Kachel nach ' + ms + ' ms');
        }
    } finally { srv.close(); await C.stop(); }
}
main().catch(e => { console.log('FAIL ' + (e && e.stack || e)); process.exit(1); });
