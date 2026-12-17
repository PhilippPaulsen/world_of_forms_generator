// tools/dev/measure-320b-erste-kachel.cjs - Auftrag 320b: Zeit bis zur ersten Kachel, drei Staende (Hilfsdatei, kein Test, nicht in proof.sh). Verfahren wie 319d / 320a:
//   node tools/dev/measure-320b-erste-kachel.cjs --stand NAME=DATEI [--stand NAME=DATEI ...] [--lauf 5] [--drossel 3]
//   DATEI = gallery-register.js des Standes (git show 41d4ce8c:gallery-register.js > DATEI; der Arbeitsstand: gallery-register.js selbst). Alles andere kommt aus dem Arbeitsbaum.
// (a) echter Worker, ungedrosselt, kalt (frisch geladene Seite): Zeit von regSetNet bis die Seite des Netzes gezeichnet ist (aria-busy false) und, wo es das Attribut gibt (320b), bis data-dup="ready"; Median von --lauf Laeufen.
//     Netze 9*2, 8*2, 12*1, 11*1. Die Zeit wird in der Seite mit performance.now() genommen (Poll alle <= 4 ms), nicht ueber CDP.
// (b) "Worker-Arbeit gedrosselt": CDP kann den Worker nicht drosseln ("only supported for pages"); dieselbe Rechnung (_regBuild bis zum Ende + regViewPage der ersten Seite) laeuft auf der Seite selbst
//     (kalt, Cache leer) mit Emulation.setCPUThrottlingRate 6; getrennt davon, wo es sie gibt, regDupEnsure (die Klassen). Median von --drossel Laeufen.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const { launch } = require('./chrome-proc.cjs');
const ROOT = path.join(__dirname, '..', '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const STAENDE = []; process.argv.forEach((a, i) => { if (a === '--stand') { const [n, f] = process.argv[i + 1].split('='); STAENDE.push({ name: n, src: fs.readFileSync(f, 'utf8') }); } });
const LAUF = +arg('--lauf', 5), DROSSEL = +arg('--drossel', 3), NETS = { '9*2': ['hex', 9, 2], '8*2': ['hex', 8, 2], '12*1': ['hex', 12, 1], '11*1': ['hex', 11, 1] };
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.csv': 'text/csv' };
const exe = [process.env.AUFNAHME_CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium'].find(p => p && fs.existsSync(p));
const median = a => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

async function cdp(wsUrl) {
    const ws = new WebSocket(wsUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    let id = 0; const pend = new Map();
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { const [ok, no] = pend.get(d.id); pend.delete(d.id); d.error ? no(new Error(d.error.message)) : ok(d.result); } };
    return { send: (method, params = {}) => new Promise((ok, no) => { const n = ++id; pend.set(n, [ok, no]); ws.send(JSON.stringify({ id: n, method, params })); setTimeout(() => { if (pend.has(n)) { pend.delete(n); no(new Error('timeout ' + method)); } }, 60000); }), close: () => ws.close() };
}
async function main() {
    if (!exe) { console.log('SKIPPED: no Chrome'); return; }
    if (!STAENDE.length) { console.log('usage: --stand NAME=DATEI ...'); process.exit(2); }
    let cur = STAENDE[0];
    const srv = http.createServer((req, res) => {
        const u = decodeURIComponent(req.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (u === '/gallery-register.js') { res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' }); return res.end(cur.src); }
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('no'); }
        res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(res);
    });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    const port = srv.address().port;
    const C = await launch(exe, ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--disable-extensions', '--disable-background-networking', '--hide-scrollbars', 'about:blank'], 'reg320b-');
    try {
        const list = async () => (await (await fetch(`http://127.0.0.1:${C.port}/json/list`)).json());
        const page = await cdp((await list()).find(t => t.type === 'page').webSocketDebuggerUrl);
        const ev = async expr => { const r = await page.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300)); return r.result.value; };
        await page.send('Page.enable'); await page.send('Runtime.enable');
        await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
        const ready = async () => { for (let i = 0; i < 4000; i++) { if (await ev(`(() => { const l = document.getElementById('reg-list'); return !!l && l.getAttribute('aria-busy') === 'false' && !!l.querySelector('.reg-tile'); })()`)) return true; await sleep(25); } return false; };
        const load = async () => { await page.send('Page.navigate', { url: `http://127.0.0.1:${port}/gallery.html` }); await sleep(300); await ready(); };
        const inPage = (s, o, l, waitDup) => `(async () => {
            const t0 = performance.now(); let tFirst = null, tDup = null;
            regSetNet(${JSON.stringify(s)}, ${o}, ${l});
            const list = document.getElementById('reg-list'), drawn = () => _regShown && _regShown.spec.shape === ${JSON.stringify(s)} && _regShown.spec.ordnung === ${o} && _regShown.spec.lage === ${l} && list.getAttribute('aria-busy') === 'false' && !!list.querySelector('.reg-tile');
            while (tFirst === null) { if (drawn()) tFirst = performance.now() - t0; else await new Promise(r => setTimeout(r, 0)); }
            if (${waitDup} && list.hasAttribute('data-dup')) { while (tDup === null && performance.now() - t0 < 30000) { if (list.getAttribute('data-dup') === 'ready') tDup = performance.now() - t0; else await new Promise(r => setTimeout(r, 0)); } }
            return { first: tFirst, dup: tDup, tiles: list.querySelectorAll('.reg-tile').length };
        })()`;
        const out = [];
        for (const st of STAENDE) {
            cur = st;
            const row = { name: st.name, a: {}, b: {} };
            for (const [k, [s, o, l]] of Object.entries(NETS)) {
                const f = [], d = [];
                for (let i = 0; i < LAUF; i++) { await load(); await sleep(200); const r = await ev(inPage(s, o, l, true)); f.push(r.first); if (r.dup !== null) d.push(r.dup); row.a[k + ' tiles'] = r.tiles; }
                row.a[k] = { first: median(f), all: f.map(x => Math.round(x)), dup: d.length ? median(d) : null };
            }
            // (b) die Rechnung auf der gedrosselten Seite (kalt: der Cache der Seite ist leer, weil frisch geladen; die Seite hat nur 4q1 gebaut)
            const ft = await ev(`typeof regDupEnsure === 'function'`);
            for (const k of ['9*2', '8*2', '12*1', '11*1']) {
                const [s, o, l] = NETS[k], bs = [], ds = [];
                for (let i = 0; i < DROSSEL; i++) {
                    await load();
                    await page.send('Emulation.setCPUThrottlingRate', { rate: 6 });
                    const r = await ev(`(() => { const g = regNetSpec(${JSON.stringify(s)}, ${o}, ${l}), t0 = performance.now(); _regBuild(g); const v = regViewPage({ spec: g, group: 'main', size: regPageSize(), page: 0, anchor: null, focus: null }); const t1 = performance.now(); let t2 = null; if (typeof regDupEnsure === 'function') { const u = performance.now(); regDupEnsure(g); t2 = performance.now() - u; } return { build: t1 - t0, dup: t2, tiles: v.families.reduce((n, f) => n + (f.main ? f.main.length : f.dreh.length + f.spiegel.length), 0) }; })()`);
                    await page.send('Emulation.setCPUThrottlingRate', { rate: 1 });
                    bs.push(r.build); if (r.dup !== null) ds.push(r.dup);
                }
                row.b[k] = { build: median(bs), all: bs.map(x => Math.round(x)), dup: ds.length ? median(ds) : null };
            }
            row.hasDupEnsure = ft;
            out.push(row);
        }
        console.log(JSON.stringify(out, null, 1));
        for (const r of out) {
            console.log('\nStand ' + r.name + ' (Median aus ' + LAUF + ' / ' + DROSSEL + ' Laeufen)');
            for (const k of Object.keys(NETS)) console.log('  ' + k.padEnd(5) + ' (a) erste Kachel ' + String(Math.round(r.a[k].first)).padStart(5) + ' ms [' + r.a[k].all.join(' ') + ']' + (r.a[k].dup !== null ? ', data-dup=ready nach ' + Math.round(r.a[k].dup) + ' ms' : '') + '   (b) 6x: Bau+Seite ' + String(Math.round(r.b[k].build)).padStart(5) + ' ms [' + r.b[k].all.join(' ') + ']' + (r.b[k].dup !== null ? ', regDupEnsure ' + Math.round(r.b[k].dup) + ' ms' : ''));
        }
    } finally { srv.close(); await C.stop(); }
}
main().catch(e => { console.log('FAIL ' + (e && e.stack || e)); process.exit(1); });
