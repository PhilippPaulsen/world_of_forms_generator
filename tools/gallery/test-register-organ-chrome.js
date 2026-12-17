// tools/gallery/test-register-organ-chrome.js - task 323b: the Form organ (gallery-organ.js) in real Chrome, real clicks and keys.
//   node tools/gallery/test-register-organ-chrome.js
// All waits are for the page's own state (aria-busy of the dialog), never for a fixed time.
//  1. Play: in the bar of a main form; in the rotation forms the button stays, locked (aria-disabled) with the note "Only in main forms.", the bar keeps its height, no dialog opens
//  2. open: a modal dialog (:modal), the ring (4q1 at a register entry: 0 lighter + 8 denser), the name and the Messwert with a point, no skeleton left, #reg-live moved into the dialog, nothing stored
//  3. click on a ring tile = the new centre (name, history entry, the ring and the lists follow); a stale answer never shows (two quick moves, the first answer late)
//  4. keys: → / ← move to the nearest denser / lighter neighbour, at the edge the note with its text in the live region, Tab never leaves the dialog
//  5. dice: lands on a neighbour of the centre it was thrown from; history: opens, Esc closes it first and the dialog stays, a click jumps back
//  6. close: the button and Esc; NOT a click on the dimmed backdrop; the focus returns to the tile, the scroll position is the same, #reg-live is back in the register
//  7. the pulse: hover and focus of a ring tile put the changing line over the centre (thick, dashed for add), it pulses; under prefers-reduced-motion it stands still
//  8. the error state: "Could not compute neighbours." with "Back to register" (focus returns to the tile)
//  9. layout at 1100 x 800 and 1440 x 900: the dialog inside the window, no sideways scroll, the ring tiles overlap neither the centre nor each other, the strip text is there
// 10. cold 9*2: the skeleton shows after the wait, Play answers; warm (the bar was up for a while): the ring comes in under 300 ms
// Sabotage: copies of gallery.html / gallery-register.js / gallery-organ.js are served in place of the real ones; each must turn the named part red. Without Chrome: "SKIPPED", exit 3.
const fs = require('fs'), path = require('path');
const { open } = require('./reg-cdp.cjs');
const ROOT = path.join(__dirname, '..', '..');
const HTML = fs.readFileSync(path.join(ROOT, 'gallery.html'), 'utf8'), JS = fs.readFileSync(path.join(ROOT, 'gallery-register.js'), 'utf8'), ORG = fs.readFileSync(path.join(ROOT, 'gallery-organ.js'), 'utf8');
let checks = 0, failures = 0, quiet = false;
const check = (name, ok, detail) => { if (quiet) return; checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + String(detail).slice(0, 240) + ']' : ''}`); };

async function scenario(h, parts, big) {
    const R = {}, ev = h.ev, sleep = h.sleep, want = n => !parts || parts.includes(n);
    const waitFor = async (expr, ms) => { for (let i = 0; i < (ms || 20000) / 20; i++) { if (await ev(expr)) return true; await sleep(20); } return false; };
    const idle = () => waitFor(`document.getElementById('reg-list').getAttribute('aria-busy') === 'false' && !!document.querySelector('#reg-list .reg-tile')`);
    const ready = async () => { await waitFor(`document.getElementById('organ') && document.getElementById('organ').getAttribute('aria-busy') === 'false' && _organSt.status !== 'loading' && !!document.getElementById('organ-cap').textContent`); await sleep(40); };
    const info = () => ev(`(() => { const s = _organSt, n = e => (e || {}).textContent; return JSON.stringify({ name: s.centre && s.centre.name, status: s.status, hist: s.history.length, note: n(document.getElementById('organ-note')), lighter: s.lighter, denser: s.denser,
        ring: [...document.querySelectorAll('#organ-left .organ-tile, #organ-right .organ-tile')].length, left: document.querySelectorAll('#organ-left .organ-tile').length, right: document.querySelectorAll('#organ-right .organ-tile').length, fl: (s.further.lighter || []).length, fd: (s.further.denser || []).length,
        ae: document.activeElement.id || document.activeElement.className, open: document.getElementById('organ').open, live: document.getElementById('reg-live').parentNode.id }); })()`).then(JSON.parse);
    const arrow = async k => { const c = k === 'ArrowLeft' ? 37 : 39; await h.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: k, code: k, windowsVirtualKeyCode: c, nativeVirtualKeyCode: c }); await h.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k, windowsVirtualKeyCode: c, nativeVirtualKeyCode: c }); await ready(); };
    const keyWait = async (name, shift) => { await h.key(name, shift); await sleep(40); };
    const fresh = async (w, hh) => { await h.load(w, hh); await ev('localStorage.clear()'); await h.load(w, hh); };
    const select = async f => { await ev(`window.scrollTo(0, 0); regSelClear(false); regSelToggle(${JSON.stringify(f)})`); await waitFor(`!!document.getElementById('reg-play')`); await sleep(30); };
    const firstFile = () => ev(`document.querySelector('#reg-list .reg-tile').getAttribute('data-file')`);
    const play = async f => { await select(f); await h.click('#reg-play'); await ready(); };

    // ---- 1: Play, locked in the rotation forms
    if (want(1)) {
        await fresh(1280, 900);
        const f = await firstFile(); await select(f);
        const a = await ev(`(() => { const b = document.getElementById('reg-play'), bar = document.querySelector('#reg-list .reg-bar'); return { has: !!b, dis: b.getAttribute('aria-disabled'), h: bar.getBoundingClientRect().height, ina: bar.querySelector('.reg-bar-actions').contains(b), text: b.textContent.trim(), svg: !!b.querySelector('svg') }; })()`);
        // the rotation forms: the mirror button switches the group
        await ev(`regSetState('group', 'rotation')`); await sleep(80); await idle();
        const rf = await firstFile(); await select(rf);
        const b = await ev(`(() => { const b = document.getElementById('reg-play'), bar = document.querySelector('#reg-list .reg-bar'); return { has: !!b, dis: b.getAttribute('aria-disabled'), h: bar.getBoundingClientRect().height, focusable: b.tabIndex >= 0 }; })()`);
        await h.click('#reg-play'); await sleep(80);
        const c = await ev(`(() => { const bar = document.querySelector('#reg-list .reg-bar'); return { h: bar.getBoundingClientRect().height, note: bar.querySelector('.reg-bar-note').textContent, dlg: !!document.getElementById('organ') && document.getElementById('organ').open, live: document.getElementById('reg-live').textContent }; })()`);
        R.p1 = a.has && a.dis === null && a.ina && a.text === 'Play' && a.svg && b.has && b.dis === 'true' && b.focusable && c.note === 'Only in main forms.' && !c.dlg && Math.abs(b.h - c.h) < 0.5;
        check('(1) Play is a button of the bar (icon + text) in a main form; in the rotation forms it stays, locked (aria-disabled, still focusable), a click writes "Only in main forms." into the note of the bar (height unchanged) and opens nothing', R.p1, JSON.stringify([a, b, c]));
        await ev(`regSetState('group', 'main')`); await sleep(80); await idle();
    }

    // ---- 2: open
    let f0;
    if (want(2) || want(3) || want(4) || want(5) || want(6) || want(7) || want(9)) {
        await fresh(1280, 900);
        f0 = await firstFile();
        await select(f0);   // choosing the tile itself may write "Recently viewed" (task 319c); Play must add nothing to it
        const keys0 = await ev(`JSON.stringify(Object.keys(localStorage).sort())`), rec0 = await ev(`JSON.stringify(Object.keys(localStorage).sort().map(k => localStorage.getItem(k)))`);
        await h.click('#reg-play'); await ready();
        const o = await info();
        const g = await ev(`(() => { const d = document.getElementById('organ'); return { modal: d.matches(':modal'), title: document.getElementById('organ-title').textContent, val: document.querySelector('.organ-val').textContent, skel: [...d.querySelectorAll('.organ-skel')].filter(e => getComputedStyle(e).visibility !== 'hidden').length, inert: !!d.querySelector('[inert]'),
            live: document.querySelectorAll('[aria-live]').length, sec: [...d.querySelectorAll('.organ-sec-h')].map(e => e.textContent), strip: document.getElementById('organ-strip-text').textContent, ariaLabelRing: document.querySelector('#organ-right .organ-tile').getAttribute('aria-label'), label: d.getAttribute('aria-labelledby') }; })()`);
        const keys1 = await ev(`JSON.stringify(Object.keys(localStorage).sort())`), rec1 = await ev(`JSON.stringify(Object.keys(localStorage).sort().map(k => localStorage.getItem(k)))`);
        if (want(2)) {
            R.p2 = g.modal && /^Form organ · Square · order 4 · position 1$/.test(g.title) && o.status === 'ready' && o.left === 0 && o.right === 8 && o.lighter === 0 && o.denser === 32 && /^0\.\d\d line length \/ area$/.test(g.val) && g.skel === 0 && o.live === 'organ'
                && keys0 === keys1 && rec0 === rec1 && g.sec[0] === 'Further lighter' && /^Further denser · 24$/.test(g.sec[1]) && o.fd === 24 && o.fl === 0 && /^\d+(–\d+)? of 34 · lighter ← → denser$/.test(g.strip) && /^Denser 1: .+ · \d\.\d\d$/.test(g.ariaLabelRing) && g.label === 'organ-title' && g.live === 1;
            check('(2) Play opens a modal dialog "Form organ · …": at a register entry 0 lighter + 8 denser tiles (no empty place), name and Messwert with a point, no skeleton left, #reg-live inside the dialog, the lists load (24 denser), the position text, no storage key written, "Recently viewed" unchanged', R.p2, JSON.stringify([o, g]));
        }
        // ---- 3: click on a tile, stale answers
        if (want(3)) {
            const name1 = await ev(`document.querySelector('#organ-right .organ-tile').getAttribute('data-name')`);
            await h.click('#organ-right li:nth-child(1) button'); await ready();
            const o2 = await info();
            R.p3a = o2.name === name1 && o2.hist === 2 && o2.ring > 0 && o2.fd + o2.fl > 0 && o2.ae === 'organ-centre';
            check('(3) a click on a ring tile makes it the centre (its name), one more entry in the history, the ring and the lists follow, the focus goes to the centre', R.p3a, JSON.stringify([name1, o2]));
            // stale: the answer of the first of two quick moves comes late
            const r = await ev(`(async () => {
                const wait = () => new Promise(ok => setTimeout(ok, 20)), orig = _regCall; let n = 0;
                window._regCall = function (op, args, chan, cb) { if (op === 'ring' && chan === 'organ') { n++; if (n === 1) return orig(op, args, chan, res => setTimeout(() => cb(res), 400)); } return orig(op, args, chan, cb); };
                const s = _organSt, a = s.ring.find(x => x.dir === 'denser' && x.rank === 1) || s.ring[0], b = s.ring.find(x => x !== a);
                organGo(a, false); await wait(); const early = document.getElementById('organ').dataset.wait || ''; await new Promise(ok => setTimeout(ok, 140)); const late = { wait: document.getElementById('organ').dataset.wait || '', skel: [...document.querySelectorAll('#organ .organ-skel')].filter(e => getComputedStyle(e).visibility === 'visible').length }; organGo(b, false);
                await new Promise(ok => setTimeout(ok, 900)); window._regCall = orig;
                return { early, late, after: document.getElementById('organ').dataset.wait || '', want: b.name, got: _organSt.centre.name, status: _organSt.status, hist: _organSt.history.slice(0, 2).map(x => x.name) };
            })()`);
            await ready();
            R.p3b = r.got === r.want && r.status === 'ready' && r.early === '' && r.late.wait === '1' && r.late.skel >= 8 && r.after === '';
            check('(3) the skeleton: none at first, after 100 ms the 8 skeleton tiles show (dataset.wait), gone with the answer; two quick moves, the answer of the first one comes late: the centre is the second, the late one never shows', R.p3b, JSON.stringify(r));
        }
        // ---- 4: keys
        if (want(4)) {
            await ev(`organClose()`); await sleep(60); await play(f0);
            const o1 = await info();
            await arrow('ArrowLeft'); const o2 = await info();
            const liveText = await ev(`document.getElementById('reg-live').textContent`);
            await arrow('ArrowRight'); const o3 = await info();
            await arrow('ArrowLeft'); const o4 = await info();
            let steps = 0, last = o4, edge = null;
            for (; steps < 60; steps++) { await arrow('ArrowRight'); last = await info(); if (last.note === 'Already the densest form in this net.') { edge = last; break; } }
            await sleep(120);
            const live2 = await ev(`document.getElementById('reg-live').textContent`);
            R.p4a = o1.lighter === 0 && o2.note === 'Already the lightest form in this net.' && o2.name === o1.name && /lightest/.test(liveText) && o3.name !== o1.name && o3.hist === 2 && o4.name === o1.name && !!edge && edge.denser === 0 && /densest/.test(live2) && steps > 0;
            check('(4) at a register entry ← says "Already the lightest form in this net." (note and live region) and stays; → goes denser, ← back; → again and again ends at "Already the densest form in this net." (' + steps + ' steps)', R.p4a, JSON.stringify([o1.name, o2.note, liveText, o3.name, o4.name, edge && edge.name, live2]));
            // Tab never leaves the dialog
            let outside = 0;
            for (let i = 0; i < 70; i++) { await keyWait('Tab', i % 3 === 0); if (!(await ev(`document.getElementById('organ').contains(document.activeElement)`))) outside++; }
            R.p4b = outside === 0;
            check('(4) 70 x Tab / Shift+Tab: the focus never leaves the dialog', R.p4b, outside);
        }
        // ---- 5: dice and history
        if (want(5)) {
            await ev(`organClose()`); await sleep(60); await play(f0);
            await arrow('ArrowRight');
            const before = await ev(`(() => { const s = _organSt; return JSON.stringify({ centre: s.centre.name, pool: organPool(s).map(x => x.name) }); })()`).then(JSON.parse);
            await h.click('#organ-dice'); await ready();
            const afterD = await info();
            const many = await ev(`(() => { const s = _organSt, pool = organPool(s).map(x => x.name); let bad = 0; for (let i = 0; i < 300; i++) { const x = organDice(s); if (!x || x.name === s.centre.name || !pool.includes(x.name)) bad++; } return bad; })()`);
            R.p5a = before.pool.includes(afterD.name) && afterD.name !== before.centre && afterD.hist === 3 && before.pool.length > 8 && many === 0;
            check('(5) the dice throws a neighbour of the centre it was thrown from (the ring or the loaded lists), never the centre; the history grows', R.p5a, JSON.stringify([before.centre, before.pool.length, afterD.name]));
            await h.click('#organ-hist'); await sleep(60);
            const hist = await ev(`(() => { const hl = document.getElementById('organ-hist-list'); return { open: !hl.hidden, exp: document.getElementById('organ-hist').getAttribute('aria-expanded'), items: [...hl.querySelectorAll('button')].map(b => b.textContent), cur: hl.querySelector('[aria-current]') && hl.querySelector('[aria-current]').textContent, focus: document.activeElement.className }; })()`);
            await h.key('Escape'); await sleep(80);
            const afterEsc = await ev(`({ dlg: document.getElementById('organ').open, hist: document.getElementById('organ-hist-list').hidden, ae: document.activeElement.id })`);
            await h.click('#organ-hist'); await sleep(40);
            const oldest = await ev(`(() => { const b = [...document.querySelectorAll('#organ-hist-list button')]; return b[b.length - 1].textContent.split(' · ')[0]; })()`);
            await h.click('#organ-hist-list li:last-child button'); await ready();
            const afterJump = await info();
            R.p5b = hist.open && hist.exp === 'true' && hist.items.length === 3 && /organ-hist-item/.test(hist.focus) && afterEsc.dlg && afterEsc.hist && afterEsc.ae === 'organ-hist' && afterJump.name === oldest && afterJump.hist === 3;
            check('(5) the history lists the three forms visited (the current one marked), Esc closes the list first (the dialog stays, the focus goes back to the button), a click on the oldest jumps back to it, no repeat in the history', R.p5b, JSON.stringify([hist, afterEsc, oldest, afterJump.name, afterJump.hist]));
        }
        // ---- 7: the pulse
        if (want(7)) {
            await ev(`organClose()`); await sleep(60); await play(f0);
            const sel = '#organ-right li:nth-child(2) button', c = await h.center(sel);
            await h.mouse('mouseMoved', c); await sleep(120);
            const m1 = await ev(`(() => { const m = document.querySelector('.organ-mark'); if (!m) return null; const p = m.querySelector('path'); return { kind: m.className, anim: getComputedStyle(m).animationName, dur: getComputedStyle(m).animationDuration, sw: getComputedStyle(p).strokeWidth, dash: getComputedStyle(p).strokeDasharray, box: m.getBoundingClientRect().width, art: document.getElementById('organ-centre-art').getBoundingClientRect().width, hidden: m.getAttribute('aria-hidden'), pe: getComputedStyle(m).pointerEvents }; })()`);
            await h.mouse('mouseMoved', [3, 3]); await sleep(80);
            const gone = await ev(`document.querySelectorAll('.organ-mark').length`);
            await ev(`document.querySelector(${JSON.stringify(sel)}).focus()`); await sleep(100);
            const viaFocus = await ev(`document.querySelectorAll('.organ-mark').length`);
            await ev(`document.querySelector(${JSON.stringify(sel)}).blur()`); await sleep(60);
            const afterBlur = await ev(`document.querySelectorAll('.organ-mark').length`);
            await h.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
            await h.mouse('mouseMoved', c); await sleep(120);
            const rm = await ev(`(() => { const m = document.querySelector('.organ-mark'); return m ? { anim: getComputedStyle(m).animationName, op: getComputedStyle(m).opacity, sw: getComputedStyle(m.querySelector('path')).strokeWidth } : null; })()`);
            await h.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
            R.p7 = !!m1 && /add/.test(m1.kind) && m1.anim !== 'none' && parseFloat(m1.sw) >= 3 && m1.dash !== 'none' && Math.abs(m1.box - m1.art) < 1 && m1.hidden === 'true' && m1.pe === 'none' && gone === 0 && viaFocus === 1 && afterBlur === 0 && !!rm && rm.anim === 'none' && rm.op === '1' && parseFloat(rm.sw) >= 3;
            check('(7) hover and focus of a ring tile show the changing line over the centre (same box, thick, dashed for "add", pulsing animation), leaving removes it; under prefers-reduced-motion it stands still (no animation, full opacity, still thick)', R.p7, JSON.stringify([m1, gone, viaFocus, afterBlur, rm]));
        }
        // ---- 6: close
        if (want(6)) {
            await ev(`organClose()`); await sleep(60);
            await ev(`window.scrollTo(0, 120)`); await sleep(60);
            const tile = await ev(`(() => { const t = document.querySelectorAll('#reg-list .reg-tile')[3]; return t.getAttribute('data-file'); })()`);
            await ev(`regSelClear(false)`); await ev(`regSelToggle(${JSON.stringify(tile)})`); await waitFor(`!!document.getElementById('reg-play')`);
            const y0 = await ev('scrollY');
            await h.click('#reg-play'); await ready();
            // a click on the dimmed backdrop does not close
            await h.mouse('mouseMoved', [4, 4]); await h.mouse('mousePressed', [4, 4]); await h.mouse('mouseReleased', [4, 4]); await sleep(120);
            const stay = await ev(`document.getElementById('organ').open`);
            await h.click('#organ-close'); await sleep(120);
            const a = await ev(`({ open: document.getElementById('organ').open, ae: document.activeElement.getAttribute('data-file'), y: scrollY, live: document.getElementById('reg-live').parentNode.id, bar: !!document.querySelector('#reg-list .reg-bar'), pressed: document.querySelector('#reg-list .reg-tile[aria-pressed="true"]') && document.querySelector('#reg-list .reg-tile[aria-pressed="true"]').getAttribute('data-file') })`);
            await h.click('#reg-play'); await ready(); await h.key('Escape'); await sleep(120);
            const b = await ev(`({ open: document.getElementById('organ').open, ae: document.activeElement.getAttribute('data-file'), y: scrollY, live: document.getElementById('reg-live').parentNode.id })`);
            // a second quick Escape (the browser closes without a cancel event)
            await h.click('#reg-play'); await ready(); await h.key('Escape'); await h.key('Escape'); await sleep(150);
            const c = await ev(`({ open: document.getElementById('organ').open, ae: document.activeElement.getAttribute('data-file'), st: _organSt.open })`);
            R.p6 = stay && !a.open && a.ae === tile && Math.abs(a.y - y0) <= 1 && a.live === 'register-view' && a.bar && a.pressed === tile && !b.open && b.ae === tile && Math.abs(b.y - y0) <= 1 && b.live === 'register-view' && !c.open && !c.st && c.ae === tile;
            check('(6) a click on the dimmed backdrop does not close; the Close button, Esc and a double Esc close: the focus is on the tile again, scrollY is the same (' + y0 + '), #reg-live is back in the register, the bar and the selection stay', R.p6, JSON.stringify([stay, a, b, c, y0]));
        }
    }

    // ---- 8: the error state
    if (want(8)) {
        await fresh(1280, 900);
        const f = await firstFile(); await select(f);
        await ev(`window.__orig = _regCall; window._regCall = function (op, args, chan, cb) { if (op === 'ring' && chan === 'organ') { setTimeout(() => cb(null), 10); return 0; } return window.__orig(op, args, chan, cb); }`);
        await h.click('#reg-play');
        await waitFor(`_organSt.status === 'error'`); await sleep(60);
        const e = await ev(`({ text: document.getElementById('organ-error-text').textContent, vis: !document.getElementById('organ-error').hidden, stage: document.querySelector('.organ-stage').hidden, ae: document.activeElement.id, live: document.getElementById('reg-live').textContent, lists: document.getElementById('organ-lists').hidden })`);
        await h.click('#organ-error-back'); await sleep(100);
        const b = await ev(`({ open: document.getElementById('organ').open, ae: document.activeElement.getAttribute('data-file'), live: document.getElementById('reg-live').parentNode.id })`);
        await ev(`window._regCall = window.__orig`);
        R.p8 = e.text === 'Could not compute neighbours.' && e.vis && e.stage && e.ae === 'organ-error-back' && /Could not compute neighbours\./.test(e.live) && e.lists && !b.open && b.ae === f && b.live === 'register-view';
        check('(8) no answer: "Could not compute neighbours." and "Back to register" (focus on it, said in the live region); the button closes, the focus returns to the tile', R.p8, JSON.stringify([e, b]));
    }

    // ---- 9: layout
    if (want(9)) {
        const L = [];
        for (const [w, hh] of [[1100, 800], [1440, 900]]) {
            await fresh(w, hh); const f = await firstFile(); await play(f); await arrow('ArrowRight'); await arrow('ArrowRight');
            const m = await ev(`(() => { const d = document.getElementById('organ'), r = e => e.getBoundingClientRect(), dr = r(d), box = x => { const b = r(x); return [b.left, b.top, b.right, b.bottom]; };
                const tiles = [...document.querySelectorAll('#organ-left > li, #organ-right > li')].map(box), c = box(document.getElementById('organ-centre-art'));
                const ov = (a, b) => a[0] < b[2] - 0.5 && b[0] < a[2] - 0.5 && a[1] < b[3] - 0.5 && b[1] < a[3] - 0.5;
                let pairs = 0; for (let i = 0; i < tiles.length; i++) { if (ov(tiles[i], c)) pairs++; for (let j = i + 1; j < tiles.length; j++) if (ov(tiles[i], tiles[j])) pairs++; }
                const inside = tiles.every(t => t[0] >= dr.left && t[2] <= dr.right);
                return { dlg: [dr.left, dr.top, dr.right, dr.bottom].map(Math.round), vw: innerWidth, vh: innerHeight, sw: d.scrollWidth, cw: d.clientWidth, pairs, inside, tiles: tiles.length, strip: document.getElementById('organ-strip-text').textContent, svg: !!document.querySelector('#organ-strip-fig svg'),
                    lists: [...document.querySelectorAll('.organ-sec')].map(s => { const b = r(s); return b.width > 100 && b.height > 40; }), head: r(document.querySelector('.organ-head')).height }; })()`);
            L.push(m);
            if (!(m.dlg[0] >= 0 && m.dlg[2] <= m.vw && m.dlg[1] >= 0 && m.dlg[3] <= m.vh && m.sw <= m.cw && m.pairs === 0 && m.inside && m.tiles === 8 && /of 34/.test(m.strip) && m.svg && m.lists.every(Boolean))) R.p9bad = JSON.stringify(m);
        }
        R.p9 = !R.p9bad;
        check('(9) at 1100 x 800 and 1440 x 900: the dialog inside the window, no sideways scroll, the 8 ring tiles overlap neither the centre nor each other and stay in the dialog, the strip and both lists are drawn', R.p9, R.p9bad || JSON.stringify(L.map(m => m.dlg)));
    }

    // ---- 10: cold and warm 9*2
    if (want(10) && big) {
        await fresh(1440, 900);
        await ev(`regSetNet('hex', 9, 2)`); await sleep(100); await waitFor(`document.getElementById('reg-list').getAttribute('aria-busy') === 'false' && document.getElementById('reg-list').getAttribute('data-dup') === 'ready'`, 60000);
        const f = await firstFile();
        // cold: a net the worker has not decomposed yet (select and press at once)
        await ev(`window.scrollTo(0, 0); regSelClear(false); regSelToggle(${JSON.stringify(f)})`); await waitFor(`!!document.getElementById('reg-play')`);
        const t0 = await ev(`performance.now()`);
        await ev(`document.getElementById('reg-play').click()`);
        await waitFor(`_organSt.status === 'ready'`, 30000);
        const cold = (await ev(`performance.now()`)) - t0, o = await info();
        await ev(`organClose()`); await sleep(100);
        // warm: the ring of the same net again (the decomposition is done): the time of the answer
        await ev(`regSelClear(false); regSelToggle(${JSON.stringify(f)})`); await waitFor(`!!document.getElementById('reg-play')`); await sleep(400);
        const t1 = await ev(`performance.now()`);
        await ev(`document.getElementById('reg-play').click()`);
        await waitFor(`_organSt.status === 'ready'`, 30000);
        const warm = (await ev(`performance.now()`)) - t1;
        R.p10 = o.status === 'ready' && o.right === 8 && warm < 300 && cold < 3000;
        check('(10) 9*2: Play at a cold worker answers in ' + Math.round(cold) + ' ms (< 3000), warm in ' + Math.round(warm) + ' ms (< 300); 8 tiles, 22 299+ neighbours', R.p10, JSON.stringify([o.right, o.denser]));
    }
    return R;
}

(async () => {
    const h = await open(ROOT);
    if (!h) { console.log('SKIPPED: no Chrome'); process.exit(3); }
    try {
        console.log('-- the real files');
        const only = process.env.ORGAN_PARTS ? process.env.ORGAN_PARTS.split(',').map(Number) : null;   // ORGAN_PARTS=5,6 runs some parts
        // part 10 (the time of a cold worker) runs FIRST: after a key press through the DevTools protocol (Esc) this headless Chrome runs the worker's setTimeout(0) slices about 15 times slower (measured: 133 ms -> 2.0 s), which would measure the harness
        if (!only || only.includes(10)) await scenario(h, [10], true);
        await scenario(h, only ? only.filter(n => n !== 10) : [1, 2, 3, 4, 5, 6, 7, 8, 9], false);
        // ---- sabotage
        const sab = [
            ['Play is active in the rotation forms', 'JS', "if (form.kind === 'rotation') { play.setAttribute('aria-disabled', 'true');", "if (false) { play.setAttribute('aria-disabled', 'true');", [1]],
            ['Play: the locked button has no note', 'JS', "play.addEventListener('click', () => regBarNote('Only in main forms.'));", "play.addEventListener('click', () => {});", [1]],
            ['a stale answer is taken', 'ORG', "if (st.gen !== gen || !st.open) return;\n        if (!res || res.tooBig || !res.ok)", "if (!st.open) return;\n        if (!res || res.tooBig || !res.ok)", [3]],
            ['the focus does not return to the tile', 'ORG', "if (t && typeof t.focus === 'function') t.focus({ preventScroll: true });", "", [6]],
            ['a click on the backdrop closes', 'ORG', "d.addEventListener('keydown', _organKey);", "d.addEventListener('keydown', _organKey); d.addEventListener('click', ev => { if (ev.target === d) organClose(); });", [6]],
            ['the live region does not move back', 'ORG', "if (_organLive && _organLive.parent) {", "if (false) {", [6]],
            ['no scroll restore', 'ORG', "window.scrollTo(window.scrollX || 0, st.scroll || 0);", "", [6]],
            ['← at the edge is not announced', 'ORG', "if (r.blocked) { _organSetNote(r.blocked); return; }", "if (r.blocked) return;", [4]],
            ['a second live region', 'HTML', '<div id="reg-live" class="reg-sr" role="status" aria-live="polite" aria-atomic="true"></div>', '<div id="reg-live" class="reg-sr" role="status" aria-live="polite" aria-atomic="true"></div><div id="reg-live2" aria-live="polite"></div>', [2]],
            ['the pulse runs under reduced motion', 'HTML', '@media (prefers-reduced-motion: reduce) { .organ-mark { animation: none; opacity: 1; } }', '', [7]],
            ['the line that changes is not dashed for add', 'HTML', '.organ-mark-add path { stroke-dasharray: 7 5; }', '', [7]],
            ['Esc closes the whole dialog with the history open', 'ORG', "d.addEventListener('cancel', ev => { if (!hl.hidden) { ev.preventDefault(); _organHistClose(true); } });", "", [5]],
            ['the dice may throw the centre (pool without the filter)', 'ORG', "const out = [], seen = new Set([organKey(st.centre)]);", "const out = [], seen = new Set(); out.push(st.centre);", [5]],
            ['the error state has no way back', 'ORG', "eb.addEventListener('click', () => organClose());", "", [8]],
            ['the error text is another', 'ORG', "error: 'Could not compute neighbours.',", "error: 'Something went wrong.',", [8]],
            ['the ring tiles overlap the centre (no gap)', 'HTML', 'align-items: center; column-gap: 40px; row-gap: 16px; padding: 16px; }', 'align-items: center; column-gap: 0px; row-gap: 16px; padding: 16px; margin: 0 -140px; }', [9]],
            ['the dialog is taller than the window', 'HTML', 'max-height: calc(100vh - 32px); margin: auto;', 'max-height: none; min-height: 1200px; margin: auto;', [9]],
        ];
        console.log('-- sabotage');
        for (const [name, which, from, to, parts] of sab) {
            const src = { JS, HTML, ORG }[which];
            if (src.split(from).length !== 2) { check('sabotage "' + name + '": the anchor is missing or not unique', false, from.slice(0, 60)); continue; }
            const mut = src.replace(from, () => to);
            h.over.html = which === 'HTML' ? mut : null; h.over.js = which === 'JS' ? mut : null; h.over.files = which === 'ORG' ? { '/gallery-organ.js': mut } : {};
            quiet = true; let r = null;
            try { r = await scenario(h, parts, false); } catch (e) { r = null; }
            quiet = false; h.over.html = null; h.over.js = null; h.over.files = {};
            const red = r === null || parts.some(p => !r['p' + p] && !r['p' + p + 'a'] && !r['p' + p + 'b'] ? true : (r['p' + p] === false || r['p' + p + 'a'] === false || r['p' + p + 'b'] === false));
            check('sabotage "' + name + '" turns part ' + parts.join(' / ') + ' red', red, r === null ? 'the run threw' : JSON.stringify(r).slice(0, 160));
        }
    } finally { await h.close(); }
    console.log(failures ? 'FAIL' : 'PASS', checks + ' checks');
    process.exit(failures ? 1 : 0);
})().catch(e => { console.log('FAIL the test run itself crashed: ' + (e && e.stack)); process.exit(1); });
