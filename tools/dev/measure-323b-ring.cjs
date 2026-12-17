// tools/dev/measure-323b-ring.cjs - Auftrag 323b: erster Ringaufbau in Chrome (Hilfsdatei, kein Test, nicht in proof.sh).
//   WOF_ROOT=<Arbeitsbaum> node tools/dev/measure-323b-ring.cjs [--lauf 3]
// Je Netz (4q1, 6*2, 9*2), frisch geladene Seite, echter Worker:
//   first   regSetNet bis die erste Seite gezeichnet ist (zur Kontrolle, wie 320b/323a)
//   idle    bis data-dup="ready" (der Worker ist leer; so steht es, wenn der Mensch eine Kachel waehlt)
//   ring1   _regCall('ring') fuer die erste Kachel der Seite bis zur Antwort (kalt: Zerlegung res.ring + Ring)
//   ring2   ein zweiter Ring (Mitte = erster dichterer Nachbar aus ring1), warm
//   list    ringList Seite 0 fuer dieselbe Mitte, warm
//   tiles   Hauptthread: 9 Kacheln (Mitte + 8) und 48 Listenkacheln mit regTileSVG zeichnen (nur Markup)
//   rank    Hauptthread (Seite, lokal): regRingEnsure + Messwerte aller Bilder, Rang der Mitte (Kosten einer Op ringRank)
// Zusaetzlich 9*2 mit 6x CPU-Drossel auf der Seite: regRingEnsure lokal (Groessenordnung des Workers auf einem langsamen Geraet).
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = process.env.WOF_ROOT || path.join(__dirname, '..', '..');
const { launch } = require('./chrome-proc.cjs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const LAUF = +arg('--lauf', 3), NETS = { '4q1': ['square', 4, 1], '6*2': ['hex', 6, 2], '9*2': ['hex', 9, 2] };
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.csv': 'text/csv' };
const exe = [process.env.AUFNAHME_CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium'].find(p => p && fs.existsSync(p));
const median = a => { const s = a.filter(x => x !== null).slice().sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
async function cdp(wsUrl) {
    const ws = new WebSocket(wsUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    let id = 0; const pend = new Map();
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { const [ok, no] = pend.get(d.id); pend.delete(d.id); d.error ? no(new Error(d.error.message)) : ok(d.result); } };
    return { send: (method, params = {}) => new Promise((ok, no) => { const n = ++id; pend.set(n, [ok, no]); ws.send(JSON.stringify({ id: n, method, params })); setTimeout(() => { if (pend.has(n)) { pend.delete(n); no(new Error('timeout ' + method)); } }, 120000); }) };
}
async function main() {
    if (!exe) { console.log('SKIPPED: no Chrome'); return; }
    const srv = http.createServer((req, res) => {
        const u = decodeURIComponent(req.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('no'); }
        res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(res);
    });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    const port = srv.address().port;
    const C = await launch(exe, ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--disable-extensions', '--disable-background-networking', '--hide-scrollbars', 'about:blank'], 'reg323b-');
    try {
        const list = async () => (await (await fetch(`http://127.0.0.1:${C.port}/json/list`)).json());
        const page = await cdp((await list()).find(t => t.type === 'page').webSocketDebuggerUrl);
        const ev = async expr => { const r = await page.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 400)); return r.result.value; };
        await page.send('Page.enable'); await page.send('Runtime.enable');
        await page.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
        const ready = async () => { for (let i = 0; i < 4000; i++) { if (await ev(`(() => { const l = document.getElementById('reg-list'); return !!l && l.getAttribute('aria-busy') === 'false' && !!l.querySelector('.reg-tile'); })()`)) return; await sleep(20); } throw new Error('no page'); };
        const load = async () => { await page.send('Page.navigate', { url: `http://127.0.0.1:${port}/gallery.html` }); await sleep(300); await ready(); };
        const run = (s, o, l) => `(async () => {
            const call = (op, args) => new Promise(ok => _regCall(op, args, 'm323b-' + op, ok));
            const t0 = performance.now(); let first = null, idle = null;
            regSetNet(${JSON.stringify(s)}, ${o}, ${l});
            const list = document.getElementById('reg-list'), drawn = () => _regShown && _regShown.spec.shape === ${JSON.stringify(s)} && _regShown.spec.ordnung === ${o} && _regShown.spec.lage === ${l} && list.getAttribute('aria-busy') === 'false' && !!list.querySelector('.reg-tile');
            while (first === null) { if (drawn()) first = performance.now() - t0; else await new Promise(r => setTimeout(r, 0)); }
            while (idle === null && performance.now() - t0 < 60000) { if (list.getAttribute('data-dup') === 'ready') idle = performance.now() - t0; else await new Promise(r => setTimeout(r, 2)); }
            const spec = regNetSpec(${JSON.stringify(s)}, ${o}, ${l}), file = list.querySelector('.reg-tile').getAttribute('data-file');
            let t = performance.now(); const r1 = await call('ring', [spec, 'main', file, null]); const ring1 = performance.now() - t;
            const nb = r1 && r1.ring.find(x => x.dir === 'denser');
            t = performance.now(); const r2 = await call('ring', [spec, 'main', null, nb.sel]); const ring2 = performance.now() - t;
            t = performance.now(); const L = await call('ringList', [spec, 'main', null, nb.sel, 0]); const lst = performance.now() - t;
            const net = _regNet(spec);
            t = performance.now();
            let html = regTileSVG(net, { file: r2.centre.file, key: null, multi: true, conns: r2.centre.conns }, false, undefined, 'mz');
            for (const x of r2.ring) html += regTileSVG(net, { file: x.file, key: null, multi: true, conns: x.conns }, false, undefined, 'mz');
            const tiles9 = performance.now() - t; t = performance.now();
            for (const x of L.items) html += regTileSVG(net, { file: x.file, key: null, multi: true, conns: x.conns }, false, undefined, 'mz');
            for (const x of L.items) html += regTileSVG(net, { file: x.file, key: null, multi: true, conns: x.conns }, false, undefined, 'mz');
            const tiles48 = performance.now() - t;
            // rank (page, local): ensure + the values of all pictures of the net
            t = performance.now(); const rd = regRingEnsure(spec); const ens = performance.now() - t;
            t = performance.now();
            const seen = new Map();
            for (let i = 0; i < rd.E.length; i++) { const k = rd.E[i].join(','); if (!seen.has(k)) { let v = 0; for (const e of rd.E[i]) v += rd.len[e]; seen.set(k, v); } }
            const vals = [...seen.values()].sort((a, b) => a - b), q = v => Math.round(v * 1e9), c = q(r2.centre.value);
            let below = 0, equal = 0; for (const v of vals) { if (q(v) < c) below++; else if (q(v) === c) equal++; }
            const rank = performance.now() - t;
            return { first, idle, ring1, ring2, list: lst, tiles9, tiles48, ensurePage: ens, rank, pictures: vals.length, distinct: new Set(vals.map(q)).size, below, equal, centreOrbits: r2.centre.orbits.length,
                ringSize: r1.ring.length, total1: r1.total, lighter1: r1.lighter, denser1: r1.denser, total2: r2.total, pages2: L.pageCount, file };
        })()`;
        const out = {};
        for (const [k, [s, o, l]] of Object.entries(NETS)) {
            const rs = [];
            for (let i = 0; i < LAUF; i++) { await load(); await sleep(200); rs.push(await ev(run(s, o, l))); }
            const m = {}; for (const f of ['first', 'idle', 'ring1', 'ring2', 'list', 'tiles9', 'tiles48', 'ensurePage', 'rank']) m[f] = { median: median(rs.map(r => r[f])), all: rs.map(r => r[f] === null ? null : Math.round(r[f] * 10) / 10) };
            out[k] = { median: m, last: rs[rs.length - 1] };
        }
        // 9*2, 6x throttle, local ensure on the page (net built first, unthrottled)
        await load();
        await ev(`(() => { _regBuild(regNetSpec('hex', 9, 2)); return 1; })()`);
        await page.send('Emulation.setCPUThrottlingRate', { rate: 6 });
        const thr = await ev(`(() => { const t = performance.now(); regRingEnsure(regNetSpec('hex', 9, 2)); const a = performance.now() - t; const t2 = performance.now(); const r = regRingPlain({ shape: 'hex', ordnung: 9, lage: 2 }, 'main', regFamilies(regNetSpec('hex', 9, 2))[0].main[0].file, null); return { ensure: a, ring: performance.now() - t2, ok: r.ok }; })()`);
        await page.send('Emulation.setCPUThrottlingRate', { rate: 1 });
        out['9*2 6x page'] = thr;
        const v = await ev(`navigator.userAgent`);
        console.log(JSON.stringify({ ua: v, lauf: LAUF, out }, null, 1));
    } finally { srv.close(); await C.stop(); }
}
main().catch(e => { console.log('FAIL ' + (e && e.stack || e)); process.exit(1); });
