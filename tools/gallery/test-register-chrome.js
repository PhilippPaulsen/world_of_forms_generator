// tools/gallery/test-register-chrome.js - task 319c: what only a real browser can show about the page stepper and the recently combobox of the register.
//   node tools/gallery/test-register-chrome.js
// 1. The page stepper (task 319c, the one change of behaviour): a held chevron says "N forms, page x of y" ONCE, after the release (or after 250 ms of rest); one click says it once; a typed number
//    with Enter says it once, at once (leaving the field is the same handler; headless Chrome does not fire `change` for CDP-typed text, so that path is covered in test-register-actions.js). Mouse and keys are real (CDP Input.dispatch*, trusted events), the announcements are read from #reg-live.
// 2. The recently combobox: the list opens with focus in the empty field; Escape closes only the list (never clears the field or the selection); Down opens it again; Down + Enter takes an entry;
//    "Clear list" runs regRecentClear and leaves the focus in the field.
// Sabotage: each rule is broken in a copy of gallery-register.js (served in place of the real one) and the run must turn red. Without Chrome: "SKIPPED", exit 3 (never a green result).
const fs = require('fs');
const path = require('path');
const http = require('http');
const os = require('os');
const { launch, crash, sabotageCleanup } = require('../dev/chrome-proc.cjs');
const ROOT = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(f, 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.csv': 'text/csv' };
let checks = 0, failures = 0, quiet = false;
const check = (name, ok, detail) => { if (quiet) return; checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); };
function chromePath() { return [process.env.AUFNAHME_CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find(p => fs.existsSync(p)); }

const REG_JS = read(path.join(ROOT, 'gallery-register.js'));
const KEYS = { ArrowDown: 40, ArrowUp: 38, Enter: 13, Escape: 27, Tab: 9 };

async function main() {
    const exe = chromePath();
    if (!exe || typeof WebSocket !== 'function') { console.log('SKIPPED: no Chrome (set AUFNAHME_CHROME) or no WebSocket in this Node'); return false; }
    let jsOverride = null;
    const srv = http.createServer((req, res) => {
        const u = decodeURIComponent(req.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (u === '/gallery-register.js' && jsOverride !== null) { res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' }); return res.end(jsOverride); }
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('no'); }
        res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(res);
    });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    const port = srv.address().port;
    // task 319d: Chrome as a process group (tools/dev/chrome-proc.cjs): ended in `finally`, on a signal and on a crash, the profile removed
    const C = await launch(exe, ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--disable-extensions', '--disable-background-networking', '--hide-scrollbars', 'about:blank'], 'regchrome-');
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
        const load = async () => { const w = new Promise(ok => waiting.push({ m: 'Page.loadEventFired', ok })); await send('Page.navigate', { url: `http://127.0.0.1:${port}/gallery.html` }); await w; await sleep(300); for (let i = 0; i < 200 && (await ev(`document.getElementById('reg-list').getAttribute('aria-busy')`)) !== 'false'; i++) await sleep(25); };   // task 319d: the start page comes from the worker
        const key = async (name) => { const c = KEYS[name]; await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: name, code: name, windowsVirtualKeyCode: c, nativeVirtualKeyCode: c }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: name, windowsVirtualKeyCode: c, nativeVirtualKeyCode: c }); };
        const center = sel => ev(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
        const mouse = (type, [x, y]) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'mouse' });
        const FORMS = ['4q2_4s_21a', '4q2_4s_22d'];
        const resetStorage = () => ev(`localStorage.clear(); localStorage.setItem('wof-register-recent', JSON.stringify({ v: 1, forms: ${JSON.stringify(FORMS)} }))`);
        const watch = () => ev(`(() => { window.__log = []; const live = document.getElementById('reg-live'); new MutationObserver(() => { const t = live.textContent; if (t) window.__log.push(t); }).observe(live, { childList: true, characterData: true, subtree: true }); return true; })()`);
        const log = () => ev('window.__log.slice()');
        const clear = () => ev('window.__log.length = 0');
        const field = id => ev(`document.getElementById(${JSON.stringify(id)}).value`);
        const R = {};   // name -> boolean, one run
        async function scenario() {
            await load(); await resetStorage(); await load(); await watch();
            // ---- the page stepper: a net with many pages (hex, order 6, position 2: about 110 pages)
            await ev(`regSetNet('hex', 6, 2)`); await sleep(500); await clear();
            crash('the page stepper');   // REG_CHROME_CRASH=1: the sabotage of the cleanup
            const up = await center('#reg-next');
            await mouse('mouseMoved', up); await mouse('mousePressed', up); await mouse('mouseReleased', up); await sleep(700);
            let l = await log();
            R.clickOnce = l.length === 1 && /, page 2 of \d+$/.test(l[0]) && (await field('reg-page-input')) === '2';
            check('pager: one click on the chevron: the page is 2 and the count is spoken once ("N forms, page 2 of M")', R.clickOnce, l.join(' | '));
            await clear();
            await mouse('mouseMoved', up); await mouse('mousePressed', up); await sleep(1300);
            const mid = await log(), page = Number(await field('reg-page-input'));
            await mouse('mouseReleased', up); await sleep(800);
            l = await log();
            R.holdOnce = page >= 5 && mid.length === 0 && l.length === 1 && /, page \d+ of \d+$/.test(l[0]) && Number(/page (\d+) of/.exec(l[0])[1]) === Number(await field('reg-page-input'));
            check('pager: holding the chevron (about 1.3 s, several steps): the page runs on, nothing is spoken while it is held, ONE announcement after the release with the page that is shown', R.holdOnce, `page ${page} while held; spoken while held ${mid.length}; after ${l.join(' | ')}; shown ${await field('reg-page-input')}`);
            await clear();
            await ev(`document.getElementById('reg-page-input').focus(); document.getElementById('reg-page-input').select()`);
            await send('Input.insertText', { text: '40' }); await key('Enter'); await sleep(120);
            l = await log();
            R.typedEnter = l.length === 1 && /, page 40 of \d+$/.test(l[0]) && (await field('reg-page-input-bottom')) === '40';
            check('pager: typing 40 and Enter: page 40 at once, spoken once, at once (within 120 ms), the bottom field follows', R.typedEnter, l.join(' | '));
            // ---- the combobox
            await ev(`regSetNet('square', 4, 1)`); await sleep(300); await clear();
            await ev(`document.getElementById('reg-search-input').value = ''; document.getElementById('reg-search-input').focus()`); await sleep(150);
            const st = () => ev(`(() => { const i = document.getElementById('reg-search-input'), l = document.getElementById('reg-suggest'); return { open: !l.hidden, expanded: i.getAttribute('aria-expanded'), value: i.value, active: i.getAttribute('aria-activedescendant'), focus: document.activeElement === i, n: l.querySelectorAll('[role=option]').length, sel: _regSel.length, recent: _regRecent.length }; })()`);
            let s = await st();
            R.opens = s.open && s.expanded === 'true' && s.n === FORMS.length + 1 && s.focus;
            check('combobox: focus in the empty field opens the list (the entries and "Clear list")', R.opens, JSON.stringify(s));
            await ev(`regSelToggle(regMainForms(regNetSpec('square', 4, 1))[0].file)`); await ev(`document.getElementById('reg-search-input').focus()`); await sleep(100);
            s = await st(); const selBefore = s.sel;
            await key('Escape'); await sleep(80); s = await st();
            R.escList = !s.open && s.expanded === 'false' && s.value === '' && s.sel === selBefore && selBefore > 0 && s.focus;
            check('combobox: Escape closes only the list: the field stays empty and focused, the selection stays (' + selBefore + ' tile)', R.escList, JSON.stringify(s));
            await key('Escape'); await sleep(80); s = await st();
            R.escTwice = s.sel === selBefore;
            check('combobox: Escape with the list closed does not clear the selection either (the selection of the tiles is Escape in the list of tiles)', R.escTwice, JSON.stringify(s));
            await key('ArrowDown'); await sleep(80); s = await st();
            R.downReopens = s.open && s.expanded === 'true' && s.focus;
            check('combobox: Down in the empty field with the list closed opens it again', R.downReopens, JSON.stringify(s));
            await ev(`document.getElementById('reg-search-input').value = 'abc'; document.getElementById('reg-search-input').dispatchEvent(new Event('input', { bubbles: true }))`); await sleep(60);
            await key('Escape'); await sleep(60); s = await st();
            R.keepsText = s.value === 'abc' && !s.open;
            check('combobox: typed text closes the list, Escape never clears the text', R.keepsText, JSON.stringify(s));
            await ev(`document.getElementById('reg-search-input').value = ''; document.getElementById('reg-search-input').dispatchEvent(new Event('input', { bubbles: true }))`); await sleep(60);
            await key('ArrowDown'); s = await st();
            R.activeOpt = s.active === 'reg-suggest-0';
            check('combobox: Down in the open list moves to the first entry (aria-activedescendant)', R.activeOpt, JSON.stringify(s));
            const firstRecent = await ev('_regRecent[0]');
            await key('Enter'); await sleep(300); s = await st();
            const hit = await ev(`document.querySelectorAll('.reg-tile.reg-hit').length`);
            R.takesEntry = s.value === firstRecent && !s.open && hit === 1;
            check('combobox: Enter on an entry puts the form in the field, closes the list and opens the form (one tile highlighted)', R.takesEntry, JSON.stringify(s) + ' hit ' + hit);
            await ev(`document.getElementById('reg-search-input').value = ''; document.getElementById('reg-search-input').focus(); document.getElementById('reg-search-input').dispatchEvent(new Event('input', { bubbles: true }))`); await sleep(80);
            s = await st();
            for (let i = 0; i < s.n; i++) await key('ArrowDown');
            await key('Enter'); await sleep(200); s = await st();
            R.clearList = s.recent === 0 && s.focus && !s.open && (await ev(`localStorage.getItem('wof-register-recent')`)) === null;
            check('combobox: "Clear list" (the last entry) runs regRecentClear, the focus stays in the field, the list closes', R.clearList, JSON.stringify(s));
            return Object.assign({}, R);
        }
        jsOverride = null;
        const base = await scenario();
        const names = Object.keys(base);
        // sabotage: each rule broken in a copy; at least one result of the run must turn false
        const mutate = (from, to) => { if (!REG_JS.includes(from)) throw new Error('sabotage anchor missing: ' + from); return REG_JS.replace(from, to); };
        const SAB = [
            ['the announcement of a step is not deferred (always at once)', mutate('if (later) regAnnounceCountLater(); else regAnnounceCount();', 'regAnnounceCount();'), ['holdOnce']],
            ['the hold does not keep the count unspoken', mutate("if (_regHolding > 0) { _regAnnPending = true; return; }", ''), ['holdOnce']],
            ['a click is not announced', mutate('if (later) regAnnounceCountLater(); else regAnnounceCount();', 'if (later) { /* silent */ } else regAnnounceCount();'), ['clickOnce', 'holdOnce']],
            ['Enter in the page field speaks late', mutate("if (ev.key === 'Enter') { if (typeof ev.preventDefault === 'function') ev.preventDefault(); regCommitPage(input.value, false); }", "if (ev.key === 'Enter') { if (typeof ev.preventDefault === 'function') ev.preventDefault(); regCommitPage(input.value, true); }"), ['typedEnter']],
            ['Escape with the list closed clears the field', mutate('regSuggestClose(); } return; }', "regSuggestClose(); } else if (inp) inp.value = ''; return; }"), ['keepsText']],
            ['Escape clears the selection', mutate('regSuggestClose(); } return; }', 'regSuggestClose(); regSelClear(true); } return; }'), ['escList']],
            ['Down does not reopen the list', mutate("if (inp && inp.value === '' && _regRecent.length) { stop(); regSuggestOpen(); } return; }", 'return; }'), ['downReopens']],
            ['"Clear list" takes the focus out of the field', mutate("if (opt.getAttribute('data-clear') !== null) { regRecentClear(); return; }", "if (opt.getAttribute('data-clear') !== null) { regRecentClear(); const i0 = _regEl('reg-search-input'); if (i0) i0.blur(); return; }"), ['clearList']],
            ['the list does not open with focus', mutate("inp.addEventListener('focus', regSuggestOpen);", ''), ['opens']],
        ];
        for (const [name, text, expect] of SAB) {
            jsOverride = text; let res = null, err = ''; quiet = true;
            try { res = await scenario(); } catch (e) { err = String(e && e.message).slice(0, 80); }
            quiet = false;
            const red = res ? expect.filter(n => !res[n]) : expect;
            check('sabotage: "' + name + '" turns ' + expect.join(' / ') + ' red', red.length > 0, err || (res ? JSON.stringify(res) : ''));
        }
        void names; return true;
    } catch (e) { if (process.env.REG_CHROME_CRASH === '1') throw e; check('Chrome run', false, String(e && e.stack || e).slice(0, 300)); return true; }
    finally { if (process.env.REG_CHROME_CRASH !== '1') await done(); }   // the crash sabotage skips the finally on purpose: the hooks of chrome-proc.cjs must clean up
}
main().then(async ran => {
    if (ran && !process.env.CHROME_PROC_CHILD) {   // task 319d: a crash in the middle of the test and a SIGTERM from outside leave no Chrome process and no profile; with the old way (sabotage) something is left
        await sabotageCleanup(__filename, check);
        await sabotageCleanup(__filename, check, true);
    }
    console.log(`\n${checks - failures}/${checks} checks passed`);
    if (!ran) { console.log('SKIPPED: not a green result'); process.exit(3); }
    if (failures) { console.log('FAIL'); process.exit(1); }
    console.log('PASS');
});
