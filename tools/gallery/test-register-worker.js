// tools/gallery/test-register-worker.js - task 319d: the register with nets up to order 12 in a real browser (the web worker gallery-register-worker.js).
//   node tools/gallery/test-register-worker.js
// Behaviour only, no time limit as a rule of the test except ONE measured bound (the plan of 319d): with the CPU throttled 4x, no task of the main thread runs 200 ms or more while a
// large net is built (PerformanceObserver "longtask"; a red result is measured once more and both runs are printed).
//  1. the worker answers (mode "worker"), it loaded the core files and gallery-register.js with the cache name of its URL; the tiles of 4q1, 6*2, 3d1 hash as before 319d, with the worker
//     and without it (the same functions answer on the main thread)
//  2. a newer wish drops the older one: 9*2 asked for and at once 4q1: 9*2 is never drawn; the build that nobody waits for is dropped with its core tables
//  3. the cache: at most 4 nets in the worker (_REG_CACHE and the core caches _LK_CACHE, _GN_CACHE, _SIG_ROT) and on the main thread
//  4. "Loading …": announced once (through #reg-live) while a cold large net is built, gone when it is drawn; a cached net says nothing of it
//  5. the order stepper: a held chevron shows every step in the field and builds ONE net, after the release; a click builds once
//  5b. (task 320a) the classes of the same picture: the page of a cold 9*2 carries dup; the class step is part of the build measured in 5; the longtask observer sees the main thread only, so that the step gives the worker back (a yield every REG_DUP_CHUNK entries) is pinned by tools/gallery/test-register-dup.js (6, sabotage 7)
//  6. no worker (Auflage a): a broken worker URL; nets up to order 6 are built on the main thread as before, order 7..12 never: the notice "Large nets need a browser with web workers.",
//     announced through #reg-live, the register stays on its net
// Sabotage: each rule is broken in a copy of gallery-register.js (served in its place) and the run must turn red. Without Chrome: "SKIPPED", exit 3 (never a green result).
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const { launch, crash, sabotageCleanup } = require('../dev/chrome-proc.cjs');
const ROOT = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(f, 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.csv': 'text/csv' };
let checks = 0, failures = 0, quiet = false;
const check = (name, ok, detail) => { if (quiet) return; checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + String(detail).slice(0, 220) + ']' : ''}`); };
function chromePath() { return [process.env.AUFNAHME_CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => p && fs.existsSync(p)); }
const REG_JS = read(path.join(ROOT, 'gallery-register.js')), HTML = read(path.join(ROOT, 'gallery.html'));
const TILES = { '4q1': '115897c3a6625f37', '6*2': '57f791de31175768', '3d1': 'f9d7f3d35a3b3533' };   // the hashes of the tiles before task 319d (Berichte-Truchet/319c-filter-seiten.md)
const H16 = x => crypto.createHash('sha256').update(x).digest('hex').slice(0, 16);

async function main() {
    const exe = chromePath();
    if (!exe || typeof WebSocket !== 'function') { console.log('SKIPPED: no Chrome (set AUFNAHME_CHROME) or no WebSocket in this Node'); return false; }
    let jsOverride = null, htmlOverride = null;
    const served = [];
    const srv = http.createServer((req, res) => {
        const u = decodeURIComponent(req.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        served.push(req.url);
        if (u === '/gallery-register.js' && jsOverride !== null) { res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' }); return res.end(jsOverride); }
        if (u === '/gallery.html' && htmlOverride !== null) { res.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' }); return res.end(htmlOverride); }
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('no'); }
        res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(res);
    });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    const port = srv.address().port;
    const C = await launch(exe, ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--disable-extensions', '--disable-background-networking', '--hide-scrollbars', 'about:blank'], 'regworker-');
    try {
        if (!C.port) throw new Error('Chrome reports no debug port');
        const target = (await (await fetch(`http://127.0.0.1:${C.port}/json/list`)).json()).find(t => t.type === 'page');
        const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
        let id = 0; const pend = new Map(), waiting = [];
        ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { const [ok, no] = pend.get(d.id); pend.delete(d.id); d.error ? no(new Error(d.error.message)) : ok(d.result); } else if (d.method) for (const w of waiting.slice()) if (w.m === d.method) { waiting.splice(waiting.indexOf(w), 1); w.ok(d.params); } };
        const send = (method, params = {}) => new Promise((ok, no) => { pend.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params })); });
        const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + ((r.exceptionDetails.exception || {}).description || '')); return r.result.value; };
        await send('Page.enable'); await send('Runtime.enable'); await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
        const errors = [];
        const onErr = d => { if (d.method === 'Runtime.exceptionThrown') errors.push(JSON.stringify(d.params.exceptionDetails).slice(0, 200)); };
        const prevMsg = ws.onmessage; ws.onmessage = m => { const d = JSON.parse(m.data); if (d.method === 'Runtime.exceptionThrown') onErr(d); prevMsg(m); };
        const ready = async () => { for (let i = 0; i < 1200; i++) { if (await ev(`(() => { const l = document.getElementById('reg-list'); return !!l && l.getAttribute('aria-busy') === 'false' && !!l.querySelector('.reg-tile'); })()`)) return true; await sleep(25); } return false; };
        const load = async () => { const w = new Promise(ok => waiting.push({ m: 'Page.loadEventFired', ok })); await send('Page.navigate', { url: `http://127.0.0.1:${port}/gallery.html` }); await w; await ready(); };
        const watch = () => ev(`(() => { window.__log = []; window.__labels = []; const live = document.getElementById('reg-live'); new MutationObserver(() => { const t = live.textContent; if (t) window.__log.push(t); }).observe(live, { childList: true, characterData: true, subtree: true });
            const lab = document.getElementById('reg-ctl-net'); new MutationObserver(() => window.__labels.push('(' + lab.getAttribute('data-net') + ') ' + lab.getAttribute('aria-label'))).observe(lab, { attributes: true, attributeFilter: ['aria-label'] });   // task 319f: the net code is data-net of the net group (the text line is gone)
            window.__lt = []; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)); }).observe({ type: 'longtask' }); return true; })()`);
        const tileHash = () => ev(`[...document.querySelectorAll('#reg-list button.reg-tile')].map(b => b.innerHTML).join('|')`).then(H16);
        const setNet = async (s, o, l) => { await ev(`regSetNet(${JSON.stringify(s)}, ${o}, ${l})`); await sleep(30); return ready(); };
        const stats = () => ev(`new Promise(r => _regCall('stats', [], null, r))`);
        const center = sel => ev(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
        const mouse = (type, [x, y]) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'mouse' });

        async function scenario() {
            const R = {};
            served.length = 0; errors.length = 0;
            await load(); await watch();
            // 1. the worker
            const mode = await ev('_regBk.mode'), v = /\?v=([0-9a-z]+)/.exec(HTML.match(/data-worker="([^"]+)"/)[1])[1];
            const wantFiles = ['core/forms.js', 'core/symmetry.js', 'core/orbits.js', 'core/catalog.js', 'core/export.js', 'core/signature.js', 'gallery-register.js', 'gallery-register-worker.js'].map(f => '/' + f + '?v=' + v);
            R.worker = mode === 'worker' && wantFiles.every(f => served.indexOf(f) >= 0);
            check('worker: the register runs with the worker; it loaded ' + wantFiles.length + ' files, each with the cache name of its URL (?v=' + v + ')', R.worker, mode + ' ' + wantFiles.filter(f => served.indexOf(f) < 0).join());
            const hashes = {};
            for (const [k, s, o, l] of [['4q1', 'square', 4, 1], ['6*2', 'hex', 6, 2], ['3d1', 'triangle', 3, 1]]) { await setNet(s, o, l); hashes[k] = await tileHash(); }
            R.hashes = Object.keys(TILES).every(k => hashes[k] === TILES[k]);
            check('worker: the tiles of 4q1, 6*2, 3d1 hash as before task 319d', R.hashes, JSON.stringify(hashes));
            // 2. a newer wish drops the older one
            await setNet('square', 4, 1); await ev('window.__labels.length = 0');
            await ev(`regSetNet('hex', 9, 2); regSetNet('square', 4, 1)`); await sleep(50); await ready(); await sleep(1200);
            const labels = await ev('window.__labels.slice()'), st2 = await stats();
            R.stale = !labels.some(t => t.indexOf('(9*2)') >= 0) && (await ev(`'(' + document.getElementById('reg-ctl-net').getAttribute('data-net') + ')'`)).indexOf('(4q1)') >= 0 && st2.lru.indexOf('hex|9|2') < 0 && st2.lk <= 4 && st2.sigRot <= 4;
            check('stale: 9*2 asked for and at once 4q1: 9*2 is never drawn, 4q1 is shown; the dropped build is not in the cache, its core tables neither', R.stale, JSON.stringify(labels) + ' ' + JSON.stringify(st2));
            crash('after the stale check');   // REG_CHROME_CRASH=1: the sabotage of the cleanup
            // 3. the cache
            for (const [s, o, l] of [['square', 12, 1], ['triangle', 12, 2], ['square', 7, 1], ['hex', 5, 2], ['square', 12, 2], ['triangle', 8, 1]]) await setNet(s, o, l);
            const st3 = await stats(), m3 = await ev('JSON.stringify(regCacheStats())').then(JSON.parse);
            R.cache = st3.lru.length === 4 && st3.reg === 4 && st3.lk <= 4 && st3.sigRot <= 4 && st3.gn <= 4 && m3.nets <= 4 && m3.lk === 0 && m3.sigRot === 0;
            check('cache: after 7 nets the worker holds 4 (_REG_CACHE, _LK_CACHE, _SIG_ROT, _GN_CACHE at most 4), the main thread at most 4 grids and no line-key table at all', R.cache, JSON.stringify(st3) + ' main ' + JSON.stringify(m3));
            // 4. loading, 5. the longest task at 4x (one more run when red)
            const lt = [];
            for (let run = 0; run < 2; run++) {
                await load(); await watch(); await send('Emulation.setCPUThrottlingRate', { rate: 4 });
                await ev('window.__log.length = 0; window.__lt.length = 0');
                await ev(`window.__seen = []; window.__seenT = setInterval(() => { const t = [...document.querySelectorAll('#ui-notices .notice')].map(n => n.textContent).join('|'); if (t) window.__seen.push(t); }, 20); regSetNet('hex', 9, 2)`);
                await sleep(60); await ready(); await sleep(300);
                const shown = await ev(`clearInterval(window.__seenT); window.__seen.join('|')`);
                const log = await ev('window.__log.slice()'), after = await ev(`[...document.querySelectorAll('#ui-notices .notice')].map(n => n.textContent).join('|')`), longest = Math.max(0, ...(await ev('window.__lt.slice()')));
                await ev('window.__log.length = 0'); await setNet('square', 4, 1); await setNet('hex', 9, 2); await sleep(300);
                const warm = await ev('window.__log.slice()');
                await send('Emulation.setCPUThrottlingRate', { rate: 1 });
                lt.push(longest);
                if (run === 0) {
                    R.loading = log.filter(t => /^Loading/.test(t)).length === 1 && /Loading/.test(shown) && !/Loading/.test(after) && !warm.some(t => /^Loading/.test(t));
                    check('loading: a cold 9*2 shows "Loading …" while it is built, announces it once (#reg-live), and it is gone when the net is drawn; the cached net says nothing of it', R.loading, JSON.stringify({ shown, after, log, warm }));
                }
                if (longest < 200) break;
                console.log('     (the longest task was ' + longest + ' ms: measured once more)');
            }
            R.longtask = lt[lt.length - 1] < 200;
            check('main thread: with the CPU throttled 4x the build of a cold 9*2 blocks no task for 200 ms or more (longest task, runs: ' + lt.join(' / ') + ' ms)', R.longtask, lt.join(' / '));
            // 5b. task 320a / 320b: the classes of the same picture are NOT part of the first page of a cold net (9*2, a new page: the worker has nothing of it); they come in the answer of op dup afterwards (data only)
            await load(); await watch();
            const dupPage = await ev(`new Promise(r => _regCall('view', [{ spec: regNetSpec('hex', 9, 2), group: 'main', size: 3000, page: 0 }], null, r))`);
            const dupEntries = dupPage && dupPage.families ? dupPage.families.flatMap(f => f.main) : [];
            R.dupFirst = dupEntries.length > 0 && dupEntries.every(e => !('dup' in e) && 'conns' in e) && dupPage.dupReady === false;
            check('classes (task 320b): the FIRST page of a cold 9*2 from the worker carries no dup and says dupReady: false (' + dupEntries.length + ' tiles)', R.dupFirst, JSON.stringify(dupEntries.slice(0, 1)).slice(0, 120));
            const dupAns = await ev(`new Promise(r => _regCall('dup', [regNetSpec('hex', 9, 2), 'main', ${JSON.stringify(dupEntries.map(e => e.file))}], null, r))`);
            const dm = dupAns && dupAns.map ? dupAns.map : {}, withDup = Object.keys(dm);
            R.dup = withDup.length > 0 && withDup.every(f => dm[f].n >= 2 && dm[f].others.length === dm[f].n - 1 && dm[f].othersDisplay.length === dm[f].n - 1 && typeof dm[f].anchor === 'string');
            check('classes (task 320b): the answer of op dup after it carries { n, anchor, others, othersDisplay } for the members of a class (' + withDup.length + ' of ' + dupEntries.length + ' tiles of 9*2)', R.dup, JSON.stringify(dupAns).slice(0, 120));
            // 6. the order stepper: hold and click (real mouse)
            await load(); await watch(); await setNet('square', 4, 1);
            await ev('window.__labels.length = 0; window.__log.length = 0; window.__steps = []; const i = document.getElementById("reg-order-input"); new MutationObserver(() => {}).observe(i, { attributes: true }); window.__poll = setInterval(() => window.__steps.push(i.value), 40)');
            const up = await center('#reg-order-stepper .stepper-btn[data-dir="1"]');
            await mouse('mouseMoved', up); await mouse('mousePressed', up); await sleep(1300);
            const mid = await ev('window.__labels.slice()'), steps = await ev('window.__steps.slice()');
            await mouse('mouseReleased', up); await ready(); await sleep(400);
            await ev('clearInterval(window.__poll)');
            const final = Number(await ev('document.getElementById("reg-order-input").value')), labels6 = await ev('window.__labels.slice()'), log6 = await ev('window.__log.slice()');
            const distinct = [...new Set(steps.map(Number))];
            R.hold = final >= 7 && mid.length === 0 && distinct.length >= 4 && labels6.length === 1 && labels6[0].indexOf('order ' + final + ',') >= 0 && log6.filter(t => /forms?, page/.test(t)).length === 1;
            check('stepper: holding the chevron (1.3 s) shows every step in the field (' + distinct.join(',') + '), builds nothing while held, ONE net after the release (order ' + final + ') and one count', R.hold, JSON.stringify({ mid, labels6, log6 }));
            await setNet('square', 4, 1); await ev('window.__labels.length = 0');
            await mouse('mouseMoved', up); await mouse('mousePressed', up); await mouse('mouseReleased', up); await ready(); await sleep(400);
            const labelsC = await ev('window.__labels.slice()');
            R.click = labelsC.length === 1 && labelsC[0].indexOf('order 5,') >= 0;
            check('stepper: one click builds once (order 5)', R.click, JSON.stringify(labelsC));
            R.errors = errors.length === 0;
            check('no error on the page', R.errors, errors.join(' | '));
            return R;
        }
        async function noWorker() {   // Auflage a: the worker URL is broken on purpose
            const R = {};
            htmlOverride = HTML.replace(/data-worker="gallery-register-worker\.js\?v=/, 'data-worker="gallery-missing-worker.js?v=');
            await load(); await watch();
            const mode = await ev('_regBk.mode'), h = await tileHash();
            await ev('window.__log.length = 0; window.__lt.length = 0');
            await ev(`regSetNet('hex', 9, 2)`); await sleep(400);
            const lab = await ev(`'(' + document.getElementById('reg-ctl-net').getAttribute('data-net') + ')'`), log = await ev('window.__log.slice()'), cache = await ev('JSON.stringify(regCacheStats())').then(JSON.parse), longest = Math.max(0, ...(await ev('window.__lt.slice()')));
            R.refuse = mode === 'local' && h === TILES['4q1'] && lab.indexOf('(4q1)') >= 0 && log.indexOf('Large nets need a browser with web workers.') >= 0 && cache.lk <= 1 && longest < 50 && (await ev('regState.order')) === 4;
            check('no worker (broken URL): 4q1 is built on the main thread as before (same tiles); 9*2 is never built here: the notice "Large nets need a browser with web workers." is announced, the register stays on 4q1', R.refuse, JSON.stringify({ mode, h, lab, log, cache, longest }));
            await setNet('hex', 6, 2);
            R.small = (await tileHash()) === TILES['6*2'];
            check('no worker: 6*2 (order 6) is still built on the main thread, same tiles as before', R.small);
            htmlOverride = null;
            return R;
        }
        jsOverride = null;
        const base = Object.assign(await scenario(), await noWorker());
        void base;
        const mutate = (from, to) => { if (REG_JS.split(from).length !== 2) throw new Error('sabotage anchor missing or not unique: ' + from); return REG_JS.replace(from, () => to); };
        const SAB = [
            ['an old answer is drawn (no drop of stale answers)', mutate("    if (p.chan && d.id !== _regBk.latest[p.chan]) return;   // REG_STALE\n", '').replace('if (_regBk.latest.view !== id) return;', '').replace("for (const [k, p] of _regBk.wait) if (chan && p.chan === chan) _regBk.wait.delete(k);", '').replace("for (let i = queue.length - 1; i >= 0; i--) if (!live(queue[i])) queue.splice(i, 1);   // REG_WORKER_STALE", ''), ['stale'], scenario],
            ['the core caches are not emptied in the worker', mutate('    for (const n in core) core[n].delete(k);   // REG_EVICT_CORE', ''), ['cache', 'stale'], scenario],
            ['every step of a held chevron builds a net', mutate('    if (_regOrderHold > 0) return;   // REG_ORDER_HOLD: built at the release\n', '    _regOrderCommit(); return;\n'), ['hold'], scenario],
            ['no loading notice', mutate("_regNotify('Loading …', { sticky: true, key: 'reg-loading' });", ''), ['loading'], scenario],
            ['the large net built on the main thread (no worker started)', mutate('    _regStartWorker();   // task 319d', '    void 0;   // task 319d').replace('let _regSyncMax = REG_SYNC_MAX;', 'let _regSyncMax = 12;'), ['worker', 'longtask'], scenario],
            ['without a worker the large net is built on the main thread', mutate("    if (_regOrderOfCall(op, args) > _regSyncMax) { cb({ tooBig: true }); return; }   // REG_SYNC_GUARD: never built on the main thread\n", ''), ['refuse'], noWorker],
        ];
        for (const [name, text, expect, run] of SAB) {
            jsOverride = text; let res = null, err = ''; quiet = true;
            try { res = await run(); } catch (e) { err = String(e && e.message).slice(0, 120); }
            quiet = false; jsOverride = null; htmlOverride = null;
            await send('Emulation.setCPUThrottlingRate', { rate: 1 });
            const red = res ? expect.filter(n => res[n] === false) : expect;
            check('sabotage: "' + name + '" turns ' + expect.join(' / ') + ' red', red.length > 0, err || (res ? JSON.stringify(res) : ''));
        }
        return true;
    } catch (e) { if (process.env.REG_CHROME_CRASH === '1') throw e; check('Chrome run', false, String(e && e.stack || e).slice(0, 300)); return true; }
    finally { if (process.env.REG_CHROME_CRASH !== '1') { srv.close(); await C.stop(); } }
}
main().then(async ran => {
    if (ran && !process.env.CHROME_PROC_CHILD) await sabotageCleanup(__filename, check);   // a crash in the middle and a SIGTERM leave no Chrome process and no profile
    console.log(`\n${checks - failures}/${checks} checks passed`);
    if (!ran) { console.log('SKIPPED: not a green result'); process.exit(3); }
    if (failures) { console.log('FAIL'); process.exit(1); }
    console.log('PASS');
});
