// tools/gallery/test-register-layout.js - task 319f: what only a real browser can show about the fixed block of the register (header + control row), its axis, the messages and the page jump.
//   node tools/gallery/test-register-layout.js
// (a) the left axis: the title box, the first control, the first tile and the family mark start at the same x (24 px, 16 px on the phone), 1280 / 768 / 375, +-0.5 px
// (b) the control row: ONE line at desktop widths, wrapped BY GROUP (never inside a group) at 768 and 375; the tab order is title, search, net, filters, page, tiles
// (c) the fixed block stays on top while scrolling (phone: the header and the page bar, at most a quarter of the window); a focused tile is never behind it; a page change brings the start of the
//     list back under the block, after the release of a held chevron only
// (d) the messages: a confirmation is a window (UI.notify) said ONCE through #reg-live (two equal ones say twice: the 319b key bug), only one live region, nothing moves; the search message
//     is a field under the search field (never over it), Escape closes it and the focus stays in the search field
// (e) the count beside the title: the form count before and after a filter; the title and the count share ONE baseline (+-0.5 px, measured with a zero-size inline-block on the baseline)
// (f) "/N" and the name "Page x of N"; the placeholder is not cut at 375 px and 1280 px
// Sabotage: each rule is broken in a copy of gallery.html / gallery-register.js (served in place of the real one) and the run must turn red. Without Chrome: "SKIPPED", exit 3.
const fs = require('fs');
const path = require('path');
const http = require('http');
const { launch } = require('../dev/chrome-proc.cjs');
const ROOT = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(f, 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.csv': 'text/csv' };
let checks = 0, failures = 0, quiet = false;
const check = (name, ok, detail) => { if (quiet) return; checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); };
const chromePath = () => [process.env.AUFNAHME_CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find(p => fs.existsSync(p));
const HTML = read(path.join(ROOT, 'gallery.html')), JS = read(path.join(ROOT, 'gallery-register.js'));

async function main() {
    const exe = chromePath();
    if (!exe || typeof WebSocket !== 'function') { console.log('SKIPPED: no Chrome (set AUFNAHME_CHROME) or no WebSocket in this Node'); return false; }
    let htmlOverride = null, jsOverride = null;
    const srv = http.createServer((req, res) => {
        const u = decodeURIComponent(req.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (u === '/gallery-register.js' && jsOverride !== null) { res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' }); return res.end(jsOverride); }
        if (u === '/gallery.html' && htmlOverride !== null) { res.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' }); return res.end(htmlOverride); }
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('no'); }
        res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(res);
    });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    const port = srv.address().port;
    const C = await launch(exe, ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--disable-extensions', '--disable-background-networking', '--hide-scrollbars', 'about:blank'], 'reglayout-');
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
        await send('Page.enable'); await send('Emulation.setFocusEmulationEnabled', { enabled: true });
        const size = (w, h) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
        const load = async (w, h, q) => {
            await size(w, h); const wt = new Promise(ok => waiting.push({ m: 'Page.loadEventFired', ok }));
            await send('Page.navigate', { url: `http://127.0.0.1:${port}/gallery.html${q || ''}` }); await wt; await sleep(300);
            for (let i = 0; i < 200 && (await ev(`document.getElementById('reg-list').getAttribute('aria-busy')`)) !== 'false'; i++) await sleep(50);
            await sleep(200);
        };
        const mouse = (type, [x, y]) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'mouse' });
        const center = sel => ev(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
        const KEYS = { Escape: 27 };
        const key = async name => { const c = KEYS[name]; await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: name, code: name, windowsVirtualKeyCode: c, nativeVirtualKeyCode: c }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: name, windowsVirtualKeyCode: c, nativeVirtualKeyCode: c }); };
        const rect = sel => ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; })()`);
        const near = (a, b, t) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= t;
        const R = {};
        async function scenario() {
            // ---- (a) axis
            for (const [w, h, axis] of [[1280, 800, 24], [768, 1024, 24], [375, 667, 16]]) {
                await load(w, h); await ev('localStorage.clear()'); await load(w, h);
                const x = await ev(`(() => { const L = s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().left : null; };
                    return { title: L('#reg-title'), btn: L('#reg-row-shape button'), tile: L('.reg-tile'), head: L('.reg-mark'), note: L('.reg-note'), view: L('.reg-view') }; })()`);
                R['axis' + w] = [x.title, x.btn, x.tile, x.head, x.note].every(v => near(v, axis, 0.5));
                check(`(a) axis at ${w} px: the title box, the first control, the first tile, the family heading and the note start at x = ${axis} (+-0.5)`, R['axis' + w], JSON.stringify(x));
            }
            // ---- (b) the control row
            const rows = async () => ev(`(() => { const g = [...document.querySelectorAll('.reg-ctl, .reg-pagebar')].map(e => { const r = e.getBoundingClientRect(); return { t: Math.round(r.top), h: Math.round(r.height), kids: [...e.querySelectorAll('.icon-btn, input')].filter(k => k.offsetParent).map(k => Math.round(k.getBoundingClientRect().top)) }; }); return g; })()`);
            const oneLine = g => g.every(x => Math.abs(x.t - g[0].t) <= 1);
            const unbroken = g => g.every(x => x.h >= 30 && Math.max(...x.kids) - Math.min(...x.kids) <= 12);   // a group is one line: its controls differ by at most the height of a shape button vs the page field
            for (const w of [1280, 1100]) { await load(w, 800); const g = await rows(); R['one' + w] = oneLine(g) && unbroken(g); check(`(b) at ${w} px (fine pointer) the control row is ONE line (net, filters, view, page; task 320c: the two switches made it 88 px wider, 1000 px no longer holds it, the page group wraps there)`, R['one' + w], JSON.stringify(g.map(x => x.t))); }
            await load(768, 1024); { const g = await rows(); R.wrap768 = !oneLine(g) && unbroken(g); check('(b) at 768 px the row wraps BY GROUP (two lines, no group is split)', R.wrap768, JSON.stringify(g.map(x => [x.t, x.h]))); }
            await load(375, 667); { const g = await rows(); R.wrap375 = !oneLine(g) && unbroken(g); check('(b) at 375 px the row wraps by group, no group is split', R.wrap375, JSON.stringify(g.map(x => [x.t, x.h]))); }
            for (const w of [375, 768, 1280]) { await load(w, 800); R['fit' + w] = await ev('document.documentElement.scrollWidth <= innerWidth'); check(`(b) at ${w} px nothing is wider than the window (no sideways scroll)`, R['fit' + w], await ev('document.documentElement.scrollWidth + " / " + innerWidth')); }
            await load(1280, 800);
            R.order = await ev(`(() => { const q = s => document.querySelector(s), seq = ['#reg-title', '#reg-search-input', '#reg-row-shape button', '#reg-order-input', '#btn-sym-rotation', '#reg-mirror-toggle', '#reg-row-length button', '#reg-size-value', '#reg-mesh-toggle', '#reg-page-input', '.reg-tile'].map(q);
                return seq.every((e, i) => !!e && (i === 0 || !!(seq[i - 1].compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING))); })()`);
            check('(b) tab order in the DOM: title, search, shapes, order, symmetry, filters, page, tiles', R.order);
            // ---- (c) fixed block
            await load(1280, 800); await ev(`window.scrollTo(0, 1500)`); await sleep(300);
            { const t = await rect('#reg-top'); R.sticky1280 = !!t && near(t.y, 0, 0.5) && t.h > 100 && t.h < 130; check('(c) at 1280 px the block (header + row) stays on top after scrolling, about 121 px high', R.sticky1280, JSON.stringify(t)); }
            await ev(`window.scrollTo(0, window.scrollY + document.querySelector('.reg-tile').getBoundingClientRect().top - 40)`); await sleep(200);   // the tile lies in the window but behind the block
            await ev(`document.querySelector('.reg-tile').focus()`); await sleep(400);
            { const t = await rect('#reg-top'), f = await rect('.reg-tile'); R.focusFree = !!t && !!f && f.y >= t.b - 0.5; check('(c) a focused tile is not behind the fixed block (its top >= the bottom of the block)', R.focusFree, `block bottom ${t && t.b}, tile top ${f && f.y}`); }
            await load(375, 667); await ev(`window.scrollTo(0, 1500)`); await sleep(300);
            { const hd = await rect('.app-header'), pb = await rect('#reg-pagebar'), rows = await rect('.reg-rows');
              R.phone = !!hd && !!pb && !!rows && near(hd.y, 0, 0.5) && near(pb.y, hd.b, 1) && rows.b < 0 && pb.b <= 667 / 4 + 0.5;
              check('(c) phone 375x667: the header and the page bar stay (together <= a quarter of the window), the rows of net and filters have scrolled away', R.phone, JSON.stringify({ hd, pb, rowsBottom: rows && rows.b })); }
            await ev(`window.scrollTo(0, window.scrollY + document.querySelector('.reg-tile').getBoundingClientRect().top - 40)`); await sleep(200);
            await ev(`document.querySelector('.reg-tile').focus()`); await sleep(400);
            { const pb = await rect('#reg-pagebar'), f = await rect('.reg-tile'); R.focusPhone = !!pb && !!f && f.y >= pb.b - 0.5; check('(c) phone: a focused tile is not behind the fixed header and page bar', R.focusPhone, `bar bottom ${pb && pb.b}, tile top ${f && f.y}`); }
            // page change: the jump comes after the release of a held chevron
            await load(1280, 800); await ev(`regSetNet('hex', 6, 2)`); await sleep(600);
            await ev(`window.scrollTo(0, 1200)`); await sleep(200);
            const up = await center('#reg-next'); const y0 = await ev('window.scrollY');
            await mouse('mouseMoved', up); await mouse('mousePressed', up); await sleep(900);
            const yHold = await ev('window.scrollY'); const pHold = await ev(`document.getElementById('reg-page-input').value`);
            await mouse('mouseReleased', up); await sleep(900);
            { const y1 = await ev('window.scrollY'), l = await rect('#reg-list'), t = await rect('#reg-top'); R.holdNoScroll = near(yHold, y0, 1) && +pHold > 2; R.releaseScroll = y1 < y0 && !!l && !!t && l.y >= t.b - 0.5 && l.y <= t.b + 24;
              check('(c) a held chevron changes pages without scrolling (page ' + pHold + ')', R.holdNoScroll, `scrollY ${y0} -> ${yHold}`);
              check('(c) after the release the start of the tile list is just under the fixed block', R.releaseScroll, `scrollY ${y0} -> ${y1}, list top ${l && l.y}, block bottom ${t && t.b}`); }
            // ---- (d) messages
            await load(1280, 800); await ev(`window.__log = []; { const live = document.getElementById('reg-live'); new MutationObserver(() => { const t = live.textContent; if (t) window.__log.push(t); }).observe(live, { childList: true, characterData: true, subtree: true }); }`);
            const before = await ev(`({ h: document.documentElement.scrollHeight, tile: document.querySelector('.reg-tile').getBoundingClientRect().top, top: document.getElementById('reg-top').getBoundingClientRect().height })`);
            await ev(`document.getElementById('btn-sym-rotation').click()`); await sleep(120); await ev(`document.getElementById('btn-sym-rotation').click()`); await sleep(300);
            { const l = await ev('window.__log.slice()'), n = await ev(`document.querySelectorAll('#ui-notices .notice').length`), live = await ev(`document.querySelectorAll('[aria-live], [role="status"], [role="alert"]').length`);
              R.twice = l.length === 2 && l[0] === l[1] && l[0] === 'Rotation is always on in the register.' && n === 2; check('(d) the same note twice is said twice (the 319b key bug: the second one was silent), two windows', R.twice, l.join(' | ') + ' / windows ' + n);
              R.oneLive = live === 1; check('(d) one live region only (#reg-live); the windows are not live themselves', R.oneLive, String(live)); }
            await ev('window.__log.length = 0; regConfirm("Recently viewed cleared")'); await sleep(300);
            { const l = await ev('window.__log.slice()'); R.once = l.length === 1 && l[0] === 'Recently viewed cleared'; check('(d) a confirmation is said exactly once through #reg-live (window plus observer, no second path)', R.once, l.join(' | ')); }
            const after = await ev(`({ h: document.documentElement.scrollHeight, tile: document.querySelector('.reg-tile').getBoundingClientRect().top, top: document.getElementById('reg-top').getBoundingClientRect().height })`);
            R.noJump = before.h === after.h && near(before.tile, after.tile, 0.5) && before.top === after.top; check('(d) windows move nothing: page height, first tile and fixed block are the same', R.noJump, JSON.stringify([before, after]));
            await ev(`document.getElementById('reg-search-input').focus(); document.getElementById('reg-search-input').value = 'zz'; regSearch('zz')`); await sleep(400);
            { const m = await rect('#reg-search-msg'), i = await rect('#reg-search-input'), a = await ev('document.documentElement.scrollHeight'), t = await rect('.reg-tile'), v = await ev(`!document.getElementById('reg-search-msg').hidden && document.getElementById('reg-search-input').getAttribute('aria-invalid') === 'true'`);
              R.field = !!m && !!i && v && m.y >= i.b - 0.5 && a === after.h && near(t.y, after.tile, 0.5); check('(d) a search error is a field under the search field (not over it), aria-invalid, nothing moves', R.field, JSON.stringify({ m, i }));
              await key('Escape'); await sleep(200);
              R.esc = await ev(`document.getElementById('reg-search-msg').hidden === true && document.activeElement === document.getElementById('reg-search-input') && document.getElementById('reg-search-input').value === 'zz'`);
              check('(d) Escape closes the field, the focus stays in the search field (the text stays)', R.esc); }
            await ev(`regSearch('4q1_4s_21a')`); await sleep(400);
            R.found = await ev(`(() => { const b = document.getElementById('reg-search-msg'); return !b.hidden && /^Found /.test(document.getElementById('reg-msg').textContent); })()`);
            check('(d) "Found ..." is in the same field (no timer)', R.found);
            await sleep(5200);
            R.stays = await ev(`!document.getElementById('reg-search-msg').hidden`); check('(d) the field is still there after 5 s (until the next search, input, Escape or close)', R.stays);
            await ev(`document.getElementById('reg-search-input').focus()`); await ev(`(() => { const i = document.getElementById('reg-search-input'); i.value = '4'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
            R.typing = await ev(`document.getElementById('reg-search-msg').hidden === true`); check('(d) typing in the search field ends the message', R.typing);
            // ---- (e) count and baseline
            await load(1280, 800);
            { const c0 = await ev(`document.getElementById('reg-count').textContent`), tot0 = await ev(`_regShown.total`); await ev(`document.getElementById('reg-mirror-toggle').click()`); await sleep(600);
              const c1 = await ev(`document.getElementById('reg-count').textContent`), tot1 = await ev(`_regShown.total`);
              R.count = c0 === tot0 + (tot0 === 1 ? ' form' : ' forms') && c1 === tot1 + (tot1 === 1 ? ' form' : ' forms') && tot1 !== tot0; check('(e) the count beside the title is the number of forms, before and after the filter', R.count, `${c0} -> ${c1}`);
              const t = await rect('#reg-title'), c = await rect('#reg-count'); R.beside = !!t && !!c && c.x >= t.r - 0.5 && Math.abs((c.y + c.b) / 2 - (t.y + t.b) / 2) < 30; check('(e) the count stands right of the title', R.beside, JSON.stringify({ t, c })); }
            for (const w of [1280, 768, 375]) {
                await load(w, 800);
                const b = await ev(`(() => { const probe = () => { const i = document.createElement('i'); i.style.cssText = 'display:inline-block;width:0;height:0'; return i; };
                    const wrap = el => { const s = document.createElement('span'); s.textContent = el.textContent; el.textContent = ''; el.appendChild(s); const p = probe(); s.appendChild(p); return p; };
                    const a = wrap(document.getElementById('reg-title')), c = wrap(document.getElementById('reg-count')); return [a.getBoundingClientRect().bottom, c.getBoundingClientRect().bottom]; })()`);
                R['base' + w] = near(b[0], b[1], 0.5); check(`(e) at ${w} px "Form organ" and the count stand on the same baseline (+-0.5 px)`, R['base' + w], b.join(' / '));
            }
            // ---- (f) suffix, name, placeholder
            await load(1280, 800); await ev(`regSetNet('square', 4, 2)`); await sleep(600);
            R.suffix = await ev(`(() => { const s = document.getElementById('reg-page-info').textContent, n = +s.slice(1), i = document.getElementById('reg-page-input'); return /^\\/\\d+$/.test(s) && n > 1 && i.getAttribute('aria-label') === 'Page 1 of ' + n && i.getAttribute('max') === String(n); })()`);
            check('(f) the suffix is "/N" (no word), the field is named "Page 1 of N", max N', R.suffix);
            for (const w of [375, 1280]) {
                await load(w, 800);
                const m = await ev(`(() => { const i = document.getElementById('reg-search-input'), cs = getComputedStyle(i), c = document.createElement('canvas').getContext('2d'); c.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
                    const text = c.measureText(i.placeholder).width, room = i.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); return { text, room, ph: i.placeholder, title: i.title, desc: document.getElementById('reg-search-hint').textContent, d: i.getAttribute('aria-describedby') }; })()`);
                R['ph' + w] = m.text <= m.room && /4q2\/4\* 21a/.test(m.title) && /4q2\/4\* 21a/.test(m.desc) && /reg-search-hint/.test(m.d); check(`(f) at ${w} px the placeholder "${m.ph}" fits (${m.text.toFixed(0)} <= ${m.room.toFixed(0)} px); the other spelling is the title and the description`, R['ph' + w], JSON.stringify(m));
            }
            return Object.assign({}, R);
        }
        htmlOverride = null; jsOverride = null;
        await scenario();
        const hm = (from, to) => { if (!HTML.includes(from)) throw new Error('sabotage anchor missing (gallery.html): ' + from); return HTML.replace(from, to); };
        const jm = (from, to) => { if (!JS.includes(from)) throw new Error('sabotage anchor missing (gallery-register.js): ' + from); return JS.replace(from, to); };
        const SAB = [
            ['the content column is 30 px from the left', { html: hm('padding: 16px max(20px, calc((100% - 1100px) / 2 + 20px)) 28px 24px;', 'padding: 16px max(20px, calc((100% - 1100px) / 2 + 20px)) 28px 30px;') }, ['axis1280', 'axis768']],
            ['a control group may split (display: contents)', { html: hm('.reg-ctl { display: flex; align-items: center; gap: var(--gap); flex: none; }', '.reg-ctl { display: contents; }') }, ['one1280', 'wrap768']],
            ['the block is not fixed', { html: hm('.reg-top { position: sticky; top: 0;', '.reg-top { position: relative; top: 0;') }, ['sticky1280']],
            ['no scroll-padding: the focused tile is behind the block', { html: hm('html { scroll-padding-top: calc(var(--reg-top-h, 0px) + var(--gap)); }', '').replace('.reg-tile, #reg-list { scroll-margin-top: calc(var(--reg-top-h, 0px) + var(--gap)); }', '') }, ['focusFree']],
            ['the filters and the view are ONE group again (task 320c: wider than the window at 375)', { html: hm('      </div>\n      <span class="nav-divider reg-sep" aria-hidden="true"></span>\n      <div id="reg-ctl-view" class="reg-ctl" role="group" aria-label="View">\n', '').replace('.reg-ctl { flex: 0 1 auto; flex-wrap: wrap; }', '') }, ['fit375']],   // task 332: without its wrap on the phone as well, or the one group just wraps
            ['the phone block is the whole top (all fixed)', { html: hm('      .reg-top, #reg-nav { display: contents; }', '') }, ['phone']],
            ['the page jump is at every step of a hold', { js: jm('_regScrollOnCount = true; regRender();\n    if (later)', '_regScrollToList(); _regScrollOnCount = true; regRender();\n    if (later)') }, ['holdNoScroll']],
            ['no jump to the list after a page change', { js: jm('if (_regScrollOnCount) { _regScrollOnCount = false; _regScrollToList(); }', '') }, ['releaseScroll']],
            ['the notes have the key reg-note again (the 319b bug)', { js: jm('UI.notify(text, opts || {});', "UI.notify(text, opts || { key: 'reg-note' });") }, ['twice']],
            ['the observer does not say the windows (a confirmation is silent)', { js: jm("if (t) regAnnounce(String(t).trim());", '') }, ['once', 'twice']],
            ['the windows are a second live region', { html: hm('<div id="ui-notices" class="notices"></div>', '<div id="ui-notices" class="notices" aria-live="polite"></div>') }, ['oneLive']],
            ['the search message is over the search field', { html: hm('.reg-search-msg { position: absolute; top: 100%;', '.reg-search-msg { position: absolute; top: 0;') }, ['field']],
            ['Escape does not close the search message', { js: jm("regMsgClear(); }   // task 319f: Escape closes the message field; the focus stays in the search field", "}") }, ['esc']],
            ['the title and the count are centred, not on one baseline', { html: hm('align-items: baseline; align-content: center;', 'align-items: center; align-content: center;') }, ['base1280', 'base768']],
            ['the placeholder is the long one', { html: hm('placeholder="4q2_4s_21a"', 'placeholder="4q2_4s_21a or 4q2/4* 21a"') }, ['ph375']],
        ];
        for (const [name, o, expect] of SAB) {
            htmlOverride = o.html || null; jsOverride = o.js || null; quiet = true; let res = null, err = '';
            try { res = await scenario(); } catch (e) { err = String(e && e.message).slice(0, 80); }
            quiet = false;
            const red = res ? expect.filter(n => !res[n]) : expect;
            check('sabotage: "' + name + '" turns ' + expect.join(' / ') + ' red', red.length > 0, err || (res ? JSON.stringify(expect.map(n => n + '=' + res[n])) : ''));
        }
        return true;
    } catch (e) { check('Chrome run', false, String(e && e.stack || e).slice(0, 400)); return true; }
    finally { await done(); }
}
main().then(ran => {
    console.log(`\n${checks - failures}/${checks} checks passed`);
    if (!ran) { console.log('SKIPPED: not a green result'); process.exit(3); }
    if (failures) { console.log('FAIL'); process.exit(1); }
    console.log('PASS');
});
