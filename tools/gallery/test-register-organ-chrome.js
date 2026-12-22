// tools/gallery/test-register-organ-chrome.js - task 323b / 323c: the Form organ (gallery-organ.js) as a tool to combine, in real Chrome, real clicks and keys.
//   node tools/gallery/test-register-organ-chrome.js
// All waits are for the page's own state (aria-busy of the dialog), never for a fixed time.
//  1. Play: in the bar of a main form; in the rotation forms the button stays, locked (aria-disabled) with the note "Only in main forms.", the bar keeps its height, no dialog opens
//  2. open: a modal dialog, the eight criteria icon buttons (two groups, a hairline between; task 323d) in a group "Criteria" (title + aria-label, aria-pressed false), only the headings "Chosen" and "Add", the Chosen block, candidates in the grid, "Open in Studio", no Messwert / rank / density word, #reg-live inside, nothing stored
//  3. Add and Remove: a click on a candidate adds its orbit (a block more, the name follows, the history grows, "Added ..." said), a click on a block removes it ("Removed ..."), the last block stays ("The last orbit stays."); a late answer never shows
//  4. criteria: AND, Centre dense and Centre open exclude each other (aria-pressed), "No form matches." in a note of fixed place, not stored (closing resets), the dice throws a visible candidate
//  5. hover and focus: a candidate shows its line dashed over the centre, a block its line solid; reduced motion stands still
//  6. keys: ← / → move the cursor over the candidates (nothing is added), Enter adds, one tab stop in the grid, Tab never leaves the dialog, history (Esc closes the list first)
//  7. close: button and Esc, NOT the backdrop; the focus returns to the tile; #reg-live goes back
//  8. the error state
//  9. layout at 1100 x 800 and 1440 x 800: one row head, three columns that do not overlap, the grid scrolls while the centre and the blocks stay, tooltips on all icon buttons
// 10. Open in Studio: a combination of 5+ orbits opens in the studio with the same orbits and picture (sigFingerprint), the canvas the same after a reload (MT-1: toDataURL)
// 13. the tops of Chosen, the drawing and Add are level (+-1 px) at 1100 and 1440, with "No form matches." and with the hint (323d)
// 12. the criteria about the added line (323d): aria-pressed, filtered list, the tile is the spelling that is added, keys, the head keeps its height, one hairline
// 14. a tablet (touch, 768 x 1024, 820 x 1180, 1024 x 768, 1180 x 820; 323g): the head wraps below 1100 px (title row, then criteria + tools), every button of the head and every candidate lies inside the dialog, nothing scrolls sideways, the criteria are 44 px or more;
//     a TAP on the backdrop closes (an open history first), a tap inside does not, the Close button closes by touch; with a mouse the backdrop still does not close (part 7)
// 15. the note of a criterion (323g): a toggle writes "<name> (on)" / "(off)" into #organ-note (nothing said in #reg-live), the next Add or Remove clears it, the note takes no height above the picture (the tops stay level)
// 17. the dialog starts at the top when the visible viewport is smaller than 100vh (iPad Safari with the bars shown; 323g): dvh with vh before it, no vertical auto margin; top, title and Close stay on the screen
// 16. a combination opened in the studio is a "Recently viewed" entry (323g): "Open in Studio" of the dialog stores the file name of the combination (the key wof-register-recent, newest first), after a reload the list offers it and a tap finds it again ("Found ..."); a combination of one orbit too; nothing is stored without the click
// 11. many candidates: more pages load on scrolling, at most 10 pages, then "Narrow with the criteria."; cold 9*2: Play answers
// 18. the phone with touch, upright and across (332): no sideways overflow, Add 64 px or wider, register and dialog usable, at 375 "Open in Studio" really tapped
// Sabotage: copies of gallery.html / gallery-register.js / gallery-organ.js are served in place of the real ones; each must turn the named part red. Without Chrome: "SKIPPED", exit 3.
const fs = require('fs'), path = require('path');
const { open } = require('./reg-cdp.cjs');
const ROOT = path.join(__dirname, '..', '..');
const HTML = fs.readFileSync(path.join(ROOT, 'gallery.html'), 'utf8'), JS = fs.readFileSync(path.join(ROOT, 'gallery-register.js'), 'utf8'), ORG = fs.readFileSync(path.join(ROOT, 'gallery-organ.js'), 'utf8');
let checks = 0, failures = 0, quiet = false;
const check = (name, ok, detail) => { if (quiet) return; checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + String(detail).slice(0, 300) + ']' : ''}`); };

const ORG_TIPS = { closed: 'Closed: no loose ends', centreDense: 'Centre dense: lines gather towards the centre', centreOpen: 'Centre open: the centre stays empty', edge: 'Touches edge: the added line reaches the cell edge', family: 'Same family: the added line joins the same node numbers as a chosen orbit', node: 'Shares a node: the added line shares a node number with a chosen orbit', parallel: 'Parallel: the added line runs beside a chosen line, half or two thirds as long', turn: 'Same turn: the added line swings the same way as the chosen lines' };
async function scenario(h, parts, big) {
    const R = {}, ev = h.ev, sleep = h.sleep, want = n => !parts || parts.includes(n);
    const waitFor = async (expr, ms) => { for (let i = 0; i < (ms || 20000) / 20; i++) { if (await ev(expr)) return true; await sleep(20); } return false; };
    const idle = () => waitFor(`document.getElementById('reg-list').getAttribute('aria-busy') === 'false' && !!document.querySelector('#reg-list .reg-tile')`);
    const ready = async () => { await waitFor(`document.getElementById('organ') && document.getElementById('organ').getAttribute('aria-busy') === 'false' && _organSt.status === 'ready'`); await sleep(30); };
    const info = () => ev(`(() => { const s = _organSt, d = document.getElementById('organ'); return JSON.stringify({ status: s.status, name: s.centre && s.centre.display, orbits: s.orbits, hist: s.history.length, note: document.getElementById('organ-note').textContent, empty: document.getElementById('organ-empty').textContent,
        cands: d.querySelectorAll('.organ-cand').length, blocks: d.querySelectorAll('.organ-block').length, total: s.total, totalAll: s.totalAll, pressed: [...d.querySelectorAll('#organ-crit button')].map(b => b.getAttribute('aria-pressed')).join(), live: document.getElementById('reg-live').textContent,
        ae: document.activeElement.id || document.activeElement.className, aeAdd: document.activeElement.getAttribute && document.activeElement.getAttribute('data-add'), cursor: s.cursor, pages: s.pagesLoaded, open: d.open }); })()`).then(JSON.parse);
    const key = async (k, code, shift) => { const m = shift ? 8 : 0; await h.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: k, code: k, modifiers: m, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code }); await h.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k, modifiers: m, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code }); };
    const arrow = async k => { await key(k, k === 'ArrowLeft' ? 37 : 39); await sleep(40); };
    const enter = async () => { await h.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13, text: '\r' }); await h.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 }); await ready(); };
    const keyWait = async (name, shift) => { await h.key(name, shift); await sleep(40); };
    const fresh = async (w, hh) => { await h.load(w, hh); await ev('localStorage.clear()'); await h.load(w, hh); };
    const select = async f => { await ev(`window.scrollTo(0, 0); regSelClear(false); regSelToggle(${JSON.stringify(f)})`); await waitFor(`!!document.getElementById('reg-play')`); await sleep(30); };
    const firstFile = () => ev(`document.querySelector('#reg-list .reg-tile').getAttribute('data-file')`);
    const play = async f => { await select(f); await h.click('#reg-play'); await ready(); };
    const add = async i => { await h.click(`#organ-grid li:nth-child(${i}) button`); await ready(); };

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


    let f0;
    if (parts === null || parts.some(n => [2, 3, 4, 5, 6, 7, 9, 10, 11].includes(n))) {
        await fresh(1280, 900);
        f0 = await firstFile();
        await select(f0);
        const keys0 = await ev(`JSON.stringify(Object.keys(localStorage).sort().map(k => localStorage.getItem(k)))`);
        await h.click('#reg-play'); await ready();
        const o = await info();
        // ---- 2: open
        if (want(2)) {
            const g = await ev(`(() => { const d = document.getElementById('organ'), txt = d.innerText, cr = [...d.querySelectorAll('#organ-crit button')]; return { modal: d.matches(':modal'), title: document.getElementById('organ-title').textContent, role: document.getElementById('organ-crit').getAttribute('role'), grp: document.getElementById('organ-crit').getAttribute('aria-label'),
                sep: d.querySelectorAll('.organ-crit-sep[aria-hidden="true"]').length, crit: cr.map(b => [b.title, b.getAttribute('aria-label'), b.getAttribute('aria-pressed'), !!b.querySelector('svg'), b.textContent.trim()]), heads: [...d.querySelectorAll('.organ-h')].map(e => e.textContent), txt, studio: (() => { const a = document.getElementById('organ-studio'); return { href: a.getAttribute('href'), target: a.target, hidden: a.hidden, text: a.textContent }; })(),
                inertLive: document.querySelectorAll('[aria-live]').length, live: document.getElementById('reg-live').parentNode.id, skel: [...d.querySelectorAll('.organ-skel')].filter(e => getComputedStyle(e).visibility !== 'hidden').length, keys: JSON.stringify(Object.keys(localStorage).sort().map(k => localStorage.getItem(k))) }; })()`);
            const tips = ['Closed: no loose ends', 'Centre dense: lines gather towards the centre', 'Centre open: the centre stays empty', 'Touches edge: the added line reaches the cell edge', 'Same family: the added line joins the same node numbers as a chosen orbit', 'Shares a node: the added line shares a node number with a chosen orbit', 'Parallel: the added line runs beside a chosen line, half or two thirds as long', 'Same turn: the added line swings the same way as the chosen lines'];
            R.p2 = g.modal && /^Form organ · Square · order 4 · position 1$/.test(g.title) && g.role === 'group' && g.grp === 'Criteria' && g.crit.length === tips.length && g.sep === 1 && g.crit.every((c, i) => c[0] === tips[i] && c[1] === tips[i] && c[2] === 'false' && c[3] && c[4] === '')
                && g.heads.join() === 'Chosen,Add' && o.status === 'ready' && o.blocks === 1 && o.cands === 32 && o.total === 32 && g.studio.target === '_blank' && !g.studio.hidden && /^index\.html\?v=2&shape=square&ordnung=4&lage=1&group=4\*&lines=/.test(g.studio.href) && g.studio.text === 'Open in Studio'
                && !/\d\.\d\d|lighter|denser|line length|area|rank|further/i.test(g.txt.replace(/4q1\/4\* \S+/, '')) && g.live === 'organ' && g.inertLive === 1 && g.skel === 0 && g.keys === keys0;
            check('(2) Play opens a modal dialog: the icon buttons (two groups, a hairline between) in the group "Criteria" with their tooltips (title = aria-label, aria-pressed false, no text), only the headings "Chosen" and "Add", one block, 32 candidates, "Open in Studio" (a link in a new tab), no Messwert, rank or density word, #reg-live inside, nothing stored', R.p2, JSON.stringify([o, g]).slice(0, 700));
        }
        // ---- 3: add and remove
        if (want(3)) {
            const a0 = await ev(`document.querySelector('#organ-grid .organ-cand').getAttribute('data-add')`);
            await h.click('#organ-grid li:nth-child(1) button'); await ready();
            const o1 = await info(), live1 = await ev(`document.getElementById('reg-live').textContent`);
            await add(1);
            const o2 = await info();
            const t = o2.orbits[0];
            await h.click(`#organ-chosen li:nth-child(1) button`); await ready();
            const o3 = await info(), live3 = await ev(`document.getElementById('reg-live').textContent`);
            while ((await info()).blocks > 1) { await h.click(`#organ-chosen li:nth-child(1) button`); await ready(); }
            const o4 = await info();
            await h.click(`#organ-chosen li:nth-child(1) button`); await sleep(120);
            const o5 = await info(), live5 = await ev(`document.getElementById('reg-live').textContent`), dis = await ev(`document.querySelector('#organ-chosen button').getAttribute('aria-disabled')`);
            R.p3a = o1.blocks === 2 && o1.orbits.includes(a0) && o1.hist === 2 && o1.cands > 0 && /^Added /.test(live1) && o2.blocks === 3 && o2.hist === 3 && o3.blocks === 2 && /^Removed /.test(live3) && o4.blocks === 1 && o5.blocks === 1 && o5.note === 'The last orbit stays.' && /last orbit stays/.test(live5) && dis === 'true' && o3.hist >= 3;
            check('(3) a click on a candidate adds its orbit (a block more, the history grows, "Added ..." in the live region); a click on a block removes it ("Removed ..."); the last block stays (aria-disabled, "The last orbit stays." in the note and said)', R.p3a, JSON.stringify([a0, o1.orbits, o2.blocks, o3.blocks, o4.blocks, o5.note, live1, live3, live5]));
            // a late answer never shows
            const r = await ev(`(async () => {
                const orig = _regCall; let n = 0;
                window._regCall = function (op, args, chan, cb) { if (op === 'ringList' && chan === 'organ') { n++; if (n === 1) return orig(op, args, chan, res => setTimeout(() => cb(res), 500)); } return orig(op, args, chan, cb); };
                const s = _organSt, a = s.items[0], b = s.items[1];
                organAdd(a); await new Promise(ok => setTimeout(ok, 140)); const wait = document.getElementById('organ').dataset.wait || '';
                s.status = 'ready'; organAdd(b);
                await new Promise(ok => setTimeout(ok, 900)); window._regCall = orig;
                return { wait, want: b.orbits.join(), got: _organSt.orbits.join(), status: _organSt.status };
            })()`);
            await ready();
            R.p3b = r.got === r.want && r.status === 'ready' && r.wait === '1';
            check('(3) the skeleton shows after 100 ms; two quick adds, the answer of the first comes late: the centre is the second, the late one never shows', R.p3b, JSON.stringify(r));
        }
        // ---- 4: criteria
        if (want(4)) {
            await ev(`organClose()`); await sleep(60); await play(f0);
            const n0 = (await info()).total;
            await h.click('#organ-crit-closed'); await ready();
            const c1 = await info();
            await h.click('#organ-crit-edge'); await ready();
            const c2 = await info();
            await h.click('#organ-crit-centreDense'); await ready();
            const c3 = await info();
            await h.click('#organ-crit-centreOpen'); await ready();
            const c4 = await info(), cls = await ev(`document.getElementById('organ-crit-centreOpen').classList.contains('active') && !document.getElementById('organ-crit-centreDense').classList.contains('active')`);
            const ne = await ev(`(() => { const e = document.getElementById('organ-empty'); return { t: e.textContent, h: e.getBoundingClientRect().height, grid: document.querySelectorAll('.organ-cand').length }; })()`);
            const truth = await ev(`(() => { const g = regNetSpec('square', 4, 1), f = { closed: true, edge: true, centreOpen: true }; return regRingListPlain({ shape: 'square', ordnung: 4, lage: 1 }, 'main', null, _organSt.orbits, 0, null, { mode: 'add', filter: f }).total; })()`);
            await h.click('#organ-dice'); await sleep(120);
            const diceNote = await info();
            await h.click('#organ-crit-centreDense'); await ready();
            const c5 = await info();
            await h.click('#organ-crit-centreDense'); await ready();
            await ev(`organClose()`); await sleep(60); await play(f0);
            const re = await info(), keys = await ev(`JSON.stringify(Object.keys(localStorage).sort().map(k => localStorage.getItem(k)))`);
            R.p4 = n0 === 32 && c1.pressed === 'true,false,false,false,false,false,false,false' && c1.total < n0 && c2.pressed === 'true,false,false,true,false,false,false,false' && c2.total <= c1.total && c3.pressed === 'true,true,false,true,false,false,false,false' && c4.pressed === 'true,false,true,true,false,false,false,false' && c5.pressed === 'true,true,false,true,false,false,false,false' && cls && ne.t === 'No form matches.' && ne.grid === 0 && c4.total === truth && truth === 0
                && /No form matches/.test(diceNote.live + diceNote.note) && re.pressed === 'false,false,false,false,false,false,false,false' && re.total === 32 && !/crit|filter/i.test(keys);
            check('(4) the criteria are AND (32 -> ' + c1.total + ' -> ' + c2.total + '); Centre dense and Centre open release each other (aria-pressed, .active); with Closed + Touches edge + Centre open nothing matches: "No form matches." in its note, an empty grid, said; the dice has nothing; closing resets all, nothing stored', R.p4, JSON.stringify([c1.total, c2.total, c3.total, c4.pressed, ne, diceNote.note, re.pressed, keys]).slice(0, 500));
        }
        // ---- 5: hover and focus
        if (want(5)) {
            await ev(`organClose()`); await sleep(60); await play(f0);
            const sel = '#organ-grid li:nth-child(2) button', c = await h.center(sel);
            await h.mouse('mouseMoved', c); await sleep(120);
            const m1 = await ev(`(() => { const m = document.querySelector('.organ-mark'); if (!m) return null; const p = m.querySelector('path'); return { kind: m.className, anim: getComputedStyle(m).animationName, sw: getComputedStyle(p).strokeWidth, dash: getComputedStyle(p).strokeDasharray, box: m.getBoundingClientRect().width, art: document.getElementById('organ-centre-art').getBoundingClientRect().width, hidden: m.getAttribute('aria-hidden'), pe: getComputedStyle(m).pointerEvents }; })()`);
            await h.mouse('mouseMoved', [3, 3]); await sleep(80);
            const gone = await ev(`document.querySelectorAll('.organ-mark').length`);
            await ev(`document.querySelector(${JSON.stringify(sel)}).focus()`); await sleep(100);
            const viaFocus = await ev(`document.querySelectorAll('.organ-mark').length`);
            await ev(`document.querySelector(${JSON.stringify(sel)}).blur()`); await sleep(60);
            const afterBlur = await ev(`document.querySelectorAll('.organ-mark').length`);
            // a block (after one add, so that there are two): its line solid
            await add(1);
            const bs = '#organ-chosen li:nth-child(1) button', bc = await h.center(bs);
            await h.mouse('mouseMoved', bc); await sleep(120);
            const m2 = await ev(`(() => { const m = document.querySelector('.organ-mark'); if (!m) return null; const p = m.querySelector('path'); return { kind: m.className, sw: getComputedStyle(p).strokeWidth, dash: getComputedStyle(p).strokeDasharray }; })()`);
            await h.mouse('mouseMoved', [3, 3]); await sleep(60);
            await h.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
            await h.mouse('mouseMoved', c); await sleep(120);
            const rm = await ev(`(() => { const m = document.querySelector('.organ-mark'); return m ? { anim: getComputedStyle(m).animationName, op: getComputedStyle(m).opacity, sw: getComputedStyle(m.querySelector('path')).strokeWidth } : null; })()`);
            await h.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
            R.p5 = !!m1 && /add/.test(m1.kind) && m1.anim !== 'none' && parseFloat(m1.sw) >= 3 && m1.dash !== 'none' && Math.abs(m1.box - m1.art) < 1 && m1.hidden === 'true' && m1.pe === 'none' && gone === 0 && viaFocus === 1 && afterBlur === 0
                && !!m2 && /remove/.test(m2.kind) && parseFloat(m2.sw) >= 3 && m2.dash === 'none' && !!rm && rm.anim === 'none' && rm.op === '1' && parseFloat(rm.sw) >= 3;
            check('(5) hover and focus of a candidate show its line over the centre (same box, thick, dashed, pulsing), of a building block its line solid; leaving removes it; under prefers-reduced-motion it stands still (no animation, full opacity)', R.p5, JSON.stringify([m1, m2, gone, viaFocus, afterBlur, rm]));
        }
        // ---- 6: keys, history
        if (want(6)) {
            await ev(`organClose()`); await sleep(60); await play(f0);
            const ts = await ev(`[...document.querySelectorAll('.organ-cand')].filter(b => b.tabIndex === 0).length`);
            await arrow('ArrowLeft'); const k0 = await info();
            await arrow('ArrowRight'); const k1 = await info();
            await arrow('ArrowRight'); const k2 = await info();
            const mk = await ev(`document.querySelectorAll('.organ-mark').length`);
            await arrow('ArrowLeft'); const k3 = await info();
            await enter(); const k4 = await info();
            let steps = 0; for (; steps < 60; steps++) { await arrow('ArrowRight'); if ((await info()).cursor >= (await info()).cands - 1) break; }
            const kEnd = await info(); await arrow('ArrowRight'); const kEnd2 = await info();
            R.p6a = ts === 1 && k0.cursor === 0 && k0.blocks === 1 && k1.cursor === 1 && k2.cursor === 2 && k2.blocks === 1 && mk === 1 && k3.cursor === 1 && !!k3.aeAdd && k4.blocks === 2 && k4.orbits.includes(k3.aeAdd) && kEnd2.cursor === kEnd.cursor && kEnd2.blocks === 2;
            check('(6) the grid has ONE tab stop; ← / → move the cursor and the focus over the candidates (the line shows in the centre), stop at both ends, add nothing; Enter adds the candidate under the cursor', R.p6a, JSON.stringify([ts, k0.cursor, k1.cursor, k2.cursor, k3.cursor, k4.blocks, kEnd.cursor, kEnd2.cursor, kEnd2.blocks]));
            let outside = 0;
            for (let i = 0; i < 70; i++) { await keyWait('Tab', i % 3 === 0); if (!(await ev(`document.getElementById('organ').contains(document.activeElement)`))) outside++; }
            R.p6b = outside === 0;
            check('(6) 70 x Tab / Shift+Tab: the focus never leaves the dialog', R.p6b, outside);
            await ev(`organClose()`); await sleep(60); await play(f0);
            await add(1); await add(1);
            await h.click('#organ-hist'); await sleep(60);
            const hist = await ev(`(() => { const hl = document.getElementById('organ-hist-list'); return { open: !hl.hidden, exp: document.getElementById('organ-hist').getAttribute('aria-expanded'), items: [...hl.querySelectorAll('button')].map(b => b.textContent), cur: hl.querySelector('[aria-current]') && hl.querySelector('[aria-current]').textContent }; })()`);
            await h.key('Escape'); await sleep(80);
            const afterEsc = await ev(`({ dlg: document.getElementById('organ').open, hist: document.getElementById('organ-hist-list').hidden, ae: document.activeElement.id })`);
            await h.click('#organ-hist'); await sleep(40);
            const oldest = await ev(`(() => { const b = [...document.querySelectorAll('#organ-hist-list button')]; return b[b.length - 1].textContent; })()`);
            await h.click('#organ-hist-list li:last-child button'); await ready();
            const j = await info();
            R.p6c = hist.open && hist.exp === 'true' && hist.items.length === 3 && afterEsc.dlg && afterEsc.hist && afterEsc.ae === 'organ-hist' && j.name === oldest && j.blocks === 1 && j.hist === 3;
            check('(6) the history lists the combinations visited (names, no numbers), Esc closes the list first (the dialog stays), a click on the oldest jumps back to it, no repeat', R.p6c, JSON.stringify([hist, afterEsc, oldest, j.name, j.hist]));
        }
        // ---- 10: the studio
        if (want(10)) {
            await ev(`organClose()`); await sleep(60); await play(f0);
            for (let i = 0; i < 5; i++) await add(1 + (i % 3));
            const o5 = await info();
            const href = await ev(`document.getElementById('organ-studio').getAttribute('href')`);
            const want = await ev(`(() => { const g = regNetSpec('square', 4, 1), keys = _organSt.orbits.map(t => parseLineKey(t)); return JSON.stringify({ fp: sigFingerprint(sigFormFromKeys(g, keys)).fingerprint, name: sigFingerprint(sigParseFile(_organSt.centre.name).form).fingerprint, tokens: _organSt.orbits.slice().sort() }); })()`).then(JSON.parse);
            const port = await ev('location.port');
            const studio = async () => {
                await h.send('Page.navigate', { url: `http://127.0.0.1:${port}/${href}` });
                await waitFor(`typeof connections !== 'undefined' && connections.length > 0 && !!document.querySelector('canvas')`, 20000); await sleep(800);
                return ev(`(() => { const spec = baseGridSpecNow(), nm = gridDisplayNameFor(spec, connections, symmetryMode), keys = nm.tokens.map(t => t.key), cv = document.querySelector('canvas'), aux = document.createElement('canvas'); aux.width = cv.width; aux.height = cv.height; aux.getContext('2d', { willReadFrequently: true }).drawImage(cv, 0, 0);
                    return JSON.stringify({ conns: connections.length, tokens: nm.tokens.map(t => t.token).sort(), fp: sigFingerprint(sigFormFromKeys(spec, keys)).fingerprint, png: aux.toDataURL('image/png') }); })()`).then(JSON.parse);
            };
            const a = await studio(), b = await studio();
            R.p10 = o5.blocks >= 5 && a.conns === o5.blocks && JSON.stringify(a.tokens) === JSON.stringify(want.tokens) && a.fp === want.fp && a.fp === want.name && a.png === b.png && a.png.length > 2000;
            check('(10) the whole combination (' + o5.blocks + ' orbits) opens in the studio: the same orbits, the same picture (sigFingerprint of the studio = of the register), the canvas the same after a reload (toDataURL, MT-1)', R.p10, JSON.stringify([o5.blocks, a.conns, a.fp === want.fp, a.png === b.png, href.length]));
            await h.load(1280, 900);
        }
        // ---- 7: close
        if (want(7)) {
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
            R.p7 = stay && !a.open && a.ae === tile && Math.abs(a.y - y0) <= 1 && a.live === 'register-view' && a.bar && a.pressed === tile && !b.open && b.ae === tile && Math.abs(b.y - y0) <= 1 && b.live === 'register-view' && !c.open && !c.st && c.ae === tile;
            check('(7) a click on the dimmed backdrop does not close; the Close button, Esc and a double Esc close: the focus is on the tile again, scrollY is the same (' + y0 + '), #reg-live is back in the register, the bar and the selection stay', R.p7, JSON.stringify([stay, a, b, c, y0]));
        }
    }


    // ---- 8: the error state
    if (want(8)) {
        await fresh(1280, 900);
        const f = await firstFile(); await select(f);
        await ev(`window.__orig = _regCall; window._regCall = function (op, args, chan, cb) { if (op === 'ringList' && chan === 'organ') { setTimeout(() => cb(null), 10); return 0; } return window.__orig(op, args, chan, cb); }`);
        await h.click('#reg-play');
        await waitFor(`_organSt.status === 'error'`); await sleep(60);
        const e = await ev(`({ text: document.getElementById('organ-error-text').textContent, vis: !document.getElementById('organ-error').hidden, body: document.getElementById('organ-body').hidden, ae: document.activeElement.id, live: document.getElementById('reg-live').textContent })`);
        await h.click('#organ-error-back'); await sleep(100);
        const b = await ev(`({ open: document.getElementById('organ').open, ae: document.activeElement.getAttribute('data-file'), live: document.getElementById('reg-live').parentNode.id })`);
        await ev(`window._regCall = window.__orig`);
        R.p8 = e.text === 'Could not compute neighbours.' && e.vis && e.body && e.ae === 'organ-error-back' && /Could not compute neighbours\./.test(e.live) && !b.open && b.ae === f && b.live === 'register-view';
        check('(8) no answer: "Could not compute neighbours." and "Back to register" (focus on it, said in the live region); the button closes, the focus returns to the tile', R.p8, JSON.stringify([e, b]));
    }

    // ---- 9: layout
    if (want(9)) {
        const L = [];
        for (const [w, hh] of [[1100, 800], [1440, 800]]) {
            await fresh(w, hh); await ev(`regSetNet('hex', 6, 2)`); await sleep(100); await waitFor(`document.getElementById('reg-list').getAttribute('aria-busy') === 'false'`, 60000); const f = await firstFile(); await play(f);
            for (let i = 0; i < 6; i++) await add(1 + i);   // a longer combination, the Chosen column fills
            const m = await ev(`(() => { const d = document.getElementById('organ'), r = e => e.getBoundingClientRect(), dr = r(d), q = s => document.querySelector(s), box = x => { const b = r(x); return [b.left, b.top, b.right, b.bottom]; };
                const ch = box(q('#organ-chosen').parentNode), mid = box(q('.organ-mid')), ad = box(q('#organ-grid').parentNode), grid = q('#organ-grid'), cen = box(q('#organ-centre-art'));
                const ov = (a, b) => a[0] < b[2] - 0.5 && b[0] < a[2] - 0.5 && a[1] < b[3] - 0.5 && b[1] < a[3] - 0.5;
                const g0 = box(grid), c0 = box(q('#organ-centre-art')), b0 = box(q('#organ-chosen'));
                const tips = [...d.querySelectorAll('.organ-head button')].every(b => b.title && b.getAttribute('aria-label') === b.title);
                return { dlg: [dr.left, dr.top, dr.right, dr.bottom].map(Math.round), vw: innerWidth, vh: innerHeight, sw: d.scrollWidth, cw: d.clientWidth, sh: d.scrollHeight, ch: d.clientHeight, cols: !ov(ch, mid) && !ov(mid, ad) && !ov(ch, ad), headH: r(q('.organ-head')).height, headTop: [...d.querySelectorAll('.organ-head > *')].every(e => Math.abs(r(e).top - r(q('.organ-title')).top) < 40),
                    gridScroll: grid.scrollHeight > grid.clientHeight, cands: grid.querySelectorAll('.organ-cand').length, firstCol: Math.round(box(grid.querySelector('.organ-cand'))[0] - ad[0]), tips, mid: box(q('.organ-mid')), cen: c0, gridBox: g0, blockCol: b0 }; })()`);
            await ev(`document.getElementById('organ-grid').scrollTop = 400`); await sleep(100);
            const m2 = await ev(`(() => { const r = e => e.getBoundingClientRect(), b = x => { const t = r(x); return [t.left, t.top, t.right, t.bottom].map(Math.round); }; return { cen: b(document.getElementById('organ-centre-art')), blk: b(document.getElementById('organ-chosen')), top: document.getElementById('organ-grid').scrollTop }; })()`);
            L.push([m, m2]);
            const okw = m.dlg[0] >= 0 && m.dlg[2] <= m.vw && m.dlg[1] >= 0 && m.dlg[3] <= m.vh && m.sw <= m.cw && m.sh <= m.ch + 1 && m.cols && m.headH < 60 && m.headTop && m.gridScroll && m.cands >= 48 && m.firstCol >= 0 && m.firstCol < 4 && m.tips && m2.top > 0 && JSON.stringify(m2.cen) === JSON.stringify(m.cen.map(Math.round)) && JSON.stringify(m2.blk) === JSON.stringify(m.blockCol.map(Math.round));
            if (!okw) R.p9bad = (R.p9bad || '') + w + ':' + JSON.stringify([m, m2]).slice(0, 700);
        }
        R.p9 = !R.p9bad;
        check('(9) at 1100 x 800 and 1440 x 800: the dialog inside the window and not scrolling itself, a head of one row, Chosen | Workspace | Add side by side without overlap, the grid starts at the left edge of its column and scrolls while the centre and the blocks stay, all icon buttons have tooltip and label', R.p9, R.p9bad || JSON.stringify(L.map(x => [x[0].dlg, x[0].cands, x[0].headH])));
    }

    // ---- 11: many candidates and the cold worker
    if (want(11)) {
        await fresh(1440, 900);
        await ev(`regSetNet('hex', 6, 2)`); await sleep(100); await waitFor(`document.getElementById('reg-list').getAttribute('aria-busy') === 'false'`, 60000);
        const f = await firstFile(); await play(f);
        const o1 = await info();
        for (let i = 0; i < 60 && (await info()).pages < 10; i++) { await ev(`(() => { const g = document.getElementById('organ-grid'); g.scrollTop = g.scrollHeight; })()`); await sleep(120); }
        const o2 = await info();
        await ev(`(() => { const g = document.getElementById('organ-grid'); g.scrollTop = g.scrollHeight; })()`); await sleep(300);
        const o3 = await info(), nar = await ev(`document.getElementById('organ-narrow').textContent`), none = await ev(`new Set([...document.querySelectorAll('.organ-cand')].map(b => b.getAttribute('data-add'))).size`);
        R.p11a = o1.pages >= 1 && o1.totalAll > 4000 && o2.pages === 10 && o3.pages === 10 && o3.cands === 480 && none === 480 && nar === 'Narrow with the criteria.';
        check('(11) 6*2: ' + o1.totalAll + ' candidates; scrolling to the end loads more pages, 10 at most (480 tiles, none twice), then the quiet hint "Narrow with the criteria."', R.p11a, JSON.stringify([o1.pages, o2.pages, o3.pages, o3.cands, none, nar]));
        if (big) {
            await ev(`organClose()`); await sleep(60);
            await ev(`regSetNet('hex', 9, 2)`); await sleep(100); await waitFor(`document.getElementById('reg-list').getAttribute('aria-busy') === 'false' && document.getElementById('reg-list').getAttribute('data-dup') === 'ready'`, 60000);
            const f2 = await firstFile();
            await ev(`window.scrollTo(0, 0); regSelClear(false); regSelToggle(${JSON.stringify(f2)})`); await waitFor(`!!document.getElementById('reg-play')`);
            const t0 = await ev(`performance.now()`);
            await ev(`document.getElementById('reg-play').click()`);
            await waitFor(`_organSt.status === 'ready'`, 30000);
            const cold = (await ev(`performance.now()`)) - t0, o = await info();
            R.p11b = o.status === 'ready' && o.totalAll > 20000 && o.cands === 48 && cold < 3000;
            check('(11) 9*2: Play at a cold worker answers in ' + Math.round(cold) + ' ms (< 3000), 48 candidates of ' + o.totalAll, R.p11b, JSON.stringify([o.cands, o.totalAll]));
        }
    }

    // ---- 12: the criteria about the added line (323d)
    if (want(12)) {
        await fresh(1280, 900);
        const f = await firstFile(); await play(f);
        const ids = await ev(`ORGAN_CRITS.filter(c => c.group === 'line' && c.id !== 'edge').map(c => c.id)`), n0 = (await info()).total, bad = [];
        const headH = () => ev(`document.querySelector('.organ-head').getBoundingClientRect().height`);
        const h0 = await headH();
        for (const id of ids) {
            await h.click('#organ-crit-' + id); await ready();
            const a = await info(), want_ = await ev(`regRingListPlain(_organSt.spec, 'main', null, _organSt.orbits, 0, null, { mode: 'add', filter: { ${id}: true } }).total`);
            const adds = await ev(`[...document.querySelectorAll('.organ-cand')].map(b => b.getAttribute('data-add'))`);
            if (!(a.pressed.split(',')[await ev(`ORGAN_CRITS.findIndex(c => c.id === '${id}')`)] === 'true' && a.total === want_ && a.total < a.totalAll && a.totalAll === n0 && a.cands === Math.min(a.total, 48) && new Set(adds).size === adds.length && !a.orbits.some(t => adds.includes(t)))) bad.push(id + ' on ' + JSON.stringify([a.pressed, a.total, want_, a.totalAll]));
            if (a.total > 0) {
                const add = adds[0];
                await h.click('#organ-grid li:nth-child(1) button'); await ready();
                const b = await info(), href = await ev(`document.getElementById('organ-studio').getAttribute('href')`);
                if (!(b.orbits.includes(add) && b.blocks === 2 && href.includes(add))) bad.push(id + ' add ' + add + ' ' + JSON.stringify(b.orbits));
                await h.click('#organ-chosen li:nth-child(2) button'); await ready();
            }
            await h.click('#organ-crit-' + id); await ready();
            const z = await info();
            if (!(z.total === n0 && z.pressed.indexOf('true') < 0)) bad.push(id + ' off ' + z.total);
        }
        // the keyboard: focus, Space, Enter
        const kbd = await (async () => { const id = ids[0]; await ev(`document.getElementById('organ-crit-' + ${JSON.stringify(id)}).focus()`); await h.send('Input.dispatchKeyEvent', { type: 'keyDown', key: ' ', code: 'Space', windowsVirtualKeyCode: 32, nativeVirtualKeyCode: 32, text: ' ' }); await h.send('Input.dispatchKeyEvent', { type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32, nativeVirtualKeyCode: 32 }); await ready(); const a = await ev(`document.getElementById('organ-crit-' + ${JSON.stringify(id)}).getAttribute('aria-pressed')`); await h.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13, text: '\r' }); await h.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 }); await ready(); return [a, await ev(`document.getElementById('organ-crit-' + ${JSON.stringify(id)}).getAttribute('aria-pressed')`)]; })();
        for (const id of ids) { await h.click('#organ-crit-' + id); await ready(); }
        const hAll = await headH(), allOn = await info();
        const sep = await ev(`(() => { const s = [...document.querySelectorAll('.organ-crit-sep')]; return { n: s.length, hidden: s.every(e => e.getAttribute('aria-hidden') === 'true' && e.tabIndex < 0), between: s.every(e => e.previousElementSibling && e.nextElementSibling && e.previousElementSibling.tagName === 'BUTTON' && e.nextElementSibling.tagName === 'BUTTON'), btnAfter: [...document.querySelectorAll('#organ-crit > *')].map(e => e.tagName === 'SPAN' ? '|' : e.id.replace('organ-crit-', '')).join() }; })()`);
        R.p12 = bad.length === 0 && kbd[0] === 'true' && kbd[1] === 'false' && Math.abs(h0 - hAll) < 0.5 && sep.n === 1 && sep.hidden && sep.between && /^closed,centreDense,centreOpen,\|,edge,/.test(sep.btnAfter) && allOn.pressed.split(',').slice(4).every(v => v === 'true');
        check('(12) each criterion of the added line: aria-pressed, the list is the filtered list (never longer than all), the tiles are orbits that are not blocks, a click adds THAT orbit (the block, the studio link), off again = all; Space and Enter toggle; with all on the head keeps its height (' + h0 + ' / ' + hAll + '); one hidden hairline between the two groups', R.p12, JSON.stringify([bad, kbd, h0, hAll, sep, allOn.pressed, allOn.total]));
    }
    // ---- 13: the tops are level (323d): the first tile of Chosen, the drawing and the first tile of Add (or the grid, when it is empty) start at the same height (+-1 px), also with "No form matches." and with a hint
    if (want(13)) {
        const tops = () => ev(`(() => { const t = e => e ? Math.round(e.getBoundingClientRect().top * 10) / 10 : null, q = s => document.querySelector(s), n = q('#organ-empty'), rg = document.createRange(); let tr = null; if (n.firstChild) { rg.selectNodeContents(n); const r = rg.getBoundingClientRect(); tr = { h: r.height, top: r.top, inside: r.top + r.height / 2 >= q('#organ-grid').getBoundingClientRect().top }; }
            return { chosen: t(q('.organ-block')), art: t(q('#organ-centre-art')), add: t(q('.organ-cand')) !== null ? t(q('.organ-cand')) : t(q('#organ-grid')), cands: document.querySelectorAll('.organ-cand').length, emptyH: n.getBoundingClientRect().height, text: n.textContent, tr, narrow: q('#organ-narrow').textContent, dlgScroll: q('#organ').scrollHeight - q('#organ').clientHeight }; })()`);
        const lvl = t => Math.abs(t.chosen - t.art) <= 1 && Math.abs(t.add - t.art) <= 1;
        const bad = [], seen = [];
        for (const w of [1100, 1440]) {
            await fresh(w, 800);
            const f = await firstFile(); await play(f);
            const a = await tops();
            await h.click('#organ-crit-closed'); await ready(); await h.click('#organ-crit-edge'); await ready(); await h.click('#organ-crit-centreOpen'); await ready();
            const b = await tops();
            await ev(`organClose()`); await sleep(60);
            await ev(`regSetNet('hex', 6, 2)`); await sleep(100); await waitFor(`document.getElementById('reg-list').getAttribute('aria-busy') === 'false'`, 60000);
            await play(await firstFile());
            for (let i = 0; i < 60 && (await info()).pages < 10; i++) { await ev(`(() => { const g = document.getElementById('organ-grid'); g.scrollTop = g.scrollHeight; })()`); await sleep(120); }
            await ev(`(() => { const g = document.getElementById('organ-grid'); g.scrollTop = g.scrollHeight; })()`); await sleep(300);
            const c = await tops();
            await ev(`document.getElementById('organ-grid').scrollTop = 0`); await sleep(100);
            const d = await tops();
            seen.push([w, a.chosen, a.art, a.add, b.add, c.add, d.add]);
            if (!(lvl(a) && a.cands > 0 && a.emptyH === 0)) bad.push(w + ' normal ' + JSON.stringify(a));
            if (!(lvl(b) && b.cands === 0 && b.text === 'No form matches.' && b.emptyH === 0 && b.tr && b.tr.h > 10 && b.tr.inside && b.dlgScroll <= 1)) bad.push(w + ' empty ' + JSON.stringify(b));
            if (!(lvl(d) && c.narrow === 'Narrow with the criteria.' && d.narrow === 'Narrow with the criteria.' && d.dlgScroll <= 1)) bad.push(w + ' hint ' + JSON.stringify([c, d]));
        }
        R.p13 = bad.length === 0;
        check('(13) at 1100 and 1440: the first tile of Chosen, the drawing and the first tile of Add start at the same height (+-1 px); also with "No form matches." (its note takes no height above the grid and stays visible inside it) and with the hint "Narrow with the criteria." at the end of the grid', R.p13, bad.join(' ; ') || JSON.stringify(seen));
    }
    // ---- 14: a tablet with touch (323g): the head wraps, everything lies in the dialog, a tap on the backdrop closes
    if (want(14)) {
        const bad = [], seen = [];
        const tap = async ([x, y]) => { await h.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await sleep(50); await h.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(250); };
        const isOpen = () => ev(`document.getElementById('organ').open`);
        try {
            for (const [w, hh] of [[768, 1024], [820, 1180], [1024, 768], [1180, 820]]) {
                await fresh(w, hh);
                await h.send('Emulation.setDeviceMetricsOverride', { width: w, height: hh, deviceScaleFactor: 1, mobile: true });
                await h.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
                await ev('location.reload()'); await sleep(900); await idle();
                const coarse = await ev(`matchMedia('(pointer: coarse)').matches`);
                const f = await firstFile(); await select(f);
                await tap(await h.center('#reg-play')); await ready();
                const m = await ev(`(() => { const d = document.getElementById('organ'), dr = d.getBoundingClientRect(), r = e => e.getBoundingClientRect(), q = s => document.querySelector(s), head = q('.organ-head');
                    const inside = e => { const b = r(e); return b.left >= dr.left - 0.5 && b.right <= dr.right + 0.5; };
                    const btns = [...d.querySelectorAll('.organ-head button')], cands = [...d.querySelectorAll('.organ-cand')];
                    return { open: d.open, outside: btns.filter(b => !inside(b)).map(b => b.id), candOut: cands.filter(b => !inside(b)).length, cands: cands.length, closeIn: inside(q('#organ-close')),
                        sw: d.scrollWidth - d.clientWidth, hsw: head.scrollWidth - head.clientWidth, small: [...d.querySelectorAll('#organ-crit button')].filter(b => r(b).width < 44 || r(b).height < 44).length,
                        wrapped: r(q('.organ-crit')).top > r(q('.organ-title')).bottom - 1, tools: r(q('.organ-tools')).top >= r(q('.organ-title')).bottom - 1, headH: Math.round(r(head).height), dlg: [dr.left, dr.top, dr.right, dr.bottom].map(Math.round) }; })()`);
                const back = () => [4, Math.round(hh / 2)];   // the dimmed margin of the dialog (16 px wide)
                // a tap inside does not close
                await tap(await h.center('#organ-title')); const inStay = await isOpen();
                // history open: a tap on the backdrop closes the list first, the next one the dialog
                await tap(await h.center('#organ-hist')); const histOpen = await ev(`!document.getElementById('organ-hist-list').hidden`);
                await tap(back()); const afterOne = { dlg: await isOpen(), hist: await ev(`!document.getElementById('organ-hist-list').hidden`) };
                await tap(back()); const closed = !(await isOpen());
                const focusBack = await ev(`document.activeElement.getAttribute('data-file')`);
                // the Close button by touch
                await tap(await h.center('#reg-play')); await ready(); await tap(await h.center('#organ-close')); const closeBtn = !(await isOpen());
                seen.push([w, hh, m.headH, m.wrapped]);
                const wantWrap = w < 1100;
                if (!coarse) bad.push(w + ' the emulation is not coarse');
                if (!(m.open && m.outside.length === 0 && m.closeIn && m.candOut === 0 && m.cands > 0 && m.sw <= 1 && m.hsw <= 1 && m.small === 0 && m.wrapped === wantWrap && (!wantWrap || m.tools))) bad.push(w + ' layout ' + JSON.stringify(m));
                if (!(inStay && histOpen && afterOne.dlg && !afterOne.hist && closed && focusBack === f && closeBtn)) bad.push(w + ' taps ' + JSON.stringify({ inStay, histOpen, afterOne, closed, focusBack, closeBtn }));
            }
        } finally { await h.send('Emulation.setTouchEmulationEnabled', { enabled: false }); }
        R.p14 = bad.length === 0;
        check('(14) tablet with touch at 768 x 1024, 820 x 1180, 1024 x 768, 1180 x 820: the head wraps below 1100 px (the criteria and the tools under the title), the buttons of the head and the candidates lie inside the dialog, nothing scrolls sideways, the criteria are 44 px or more; a tap inside stays, a tap on the backdrop closes the open history first and then the dialog (focus on the tile), the Close button closes by touch', R.p14, bad.join(' ; ') || JSON.stringify(seen));
    }
    // ---- 17: the dialog starts at the top when the visible viewport is smaller than 100vh (iPad Safari with the bars shown; 323g)
    if (want(17)) {
        const bad = [], seen = [];
        let html = '';
        const rule0 = () => (html.match(/\.organ \{[^}]*\}/) || [''])[0];
        let rule = '', staticOk = false;
        const check17 = () => { rule = rule0(); staticOk = /height: calc\(100vh - 32px\); height: calc\(100dvh - 32px\)/.test(rule) && /max-height: calc\(100vh - 32px\); max-height: calc\(100dvh - 32px\)/.test(rule) && /margin: 16px auto 0;/.test(rule) && !/margin: auto/.test(rule); };
        try {
            // layout viewport 1180 / 1024 (what 100vh would be), visible 1000 / 900: the dialog is forced to the height 100vh would give
            for (const [w, full, vis] of [[820, 1180, 1000], [768, 1024, 900]]) {
                await fresh(w, vis);
                await h.send('Emulation.setDeviceMetricsOverride', { width: w, height: vis, deviceScaleFactor: 1, mobile: true });
                await h.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
                await ev('location.reload()'); await sleep(900); await idle();
                const f = await firstFile(); await select(f);
                await ev(`document.getElementById('reg-play').click()`); await ready();
                html = await ev(`fetch('gallery.html').then(r => r.text())`); check17();
                await ev(`(() => { const s = document.createElement('style'); s.id = 'sim-tall'; s.textContent = '#organ { height: ${full - 32}px !important; max-height: none !important; }'; document.head.appendChild(s); })()`); await sleep(200);
                const m = await ev(`(() => { const r = s => document.querySelector(s).getBoundingClientRect(), d = r('#organ'); return { top: Math.round(d.top), titleTop: Math.round(r('#organ-title').top), closeTop: Math.round(r('#organ-close').top), vis: innerHeight }; })()`);
                seen.push([w, vis, m.top, m.titleTop]);
                if (!(m.top >= 0 && m.titleTop >= 0 && m.closeTop >= 0)) bad.push(w + ' ' + JSON.stringify(m));
            }
        } finally { await h.send('Emulation.setTouchEmulationEnabled', { enabled: false }); }
        R.p17 = bad.length === 0 && staticOk;
        check('(17) the dialog is 100dvh (100vh before it) high and starts 16 px from the top without a vertical auto margin (static), and a dialog taller than the visible viewport (820 x 1000 and 768 x 900 with the height of 1180 / 1024) keeps its top, its title and Close on the screen (top >= 0)', R.p17, JSON.stringify([staticOk, seen, bad]));
    }
    // ---- 15: the note of a criterion (323g)
    if (want(15)) {
        await fresh(1280, 900);
        const f = await firstFile(); await play(f);
        const note = () => ev(`document.getElementById('organ-note').textContent`);
        const live = () => ev(`document.getElementById('reg-live').textContent`);
        const tops = () => ev(`[document.querySelector('.organ-block'), document.getElementById('organ-centre-art'), document.getElementById('organ-grid')].map(e => Math.round(e.getBoundingClientRect().top))`);
        const t0 = await tops(), l0 = await live();
        await h.click('#organ-crit-closed'); await ready(); const a = await note(), la = await live();
        await h.click('#organ-crit-closed'); await ready(); const b = await note();
        await h.click('#organ-crit-turn'); await ready(); const c = await note(), tc = await tops();
        await h.click('#organ-crit-centreDense'); await ready(); const d = await note();
        await h.click('#organ-crit-centreOpen'); await ready(); const e = await note(), pe = await ev(`document.getElementById('organ-crit-centreDense').getAttribute('aria-pressed')`);
        await ev(`document.querySelectorAll('#organ-crit button.active, #organ-crit button[aria-pressed="true"]').forEach(x => x.click())`); await ready();
        await add(1); const g = await note();
        R.p15 = a === ORG_TIPS.closed + ' (on)' && b === ORG_TIPS.closed + ' (off)' && c === ORG_TIPS.turn + ' (on)' && d === ORG_TIPS.centreDense + ' (on)' && e === ORG_TIPS.centreOpen + ' (on)' && pe === 'false' && g === '' && la === l0 && JSON.stringify(t0.map(x => x)) === JSON.stringify(tc.map(x => x));
        check('(15) a criterion writes "<name> (on)" or "(off)" into the note under the picture (the last one wins, also when Centre open releases Centre dense), says nothing in #reg-live, leaves the tops level, and the next Add clears the note', R.p15, JSON.stringify([a, b, c, d, e, pe, g, la === l0, t0, tc]));
    }
    // ---- 16: a combination opened in the studio goes into "Recently viewed" (323g)
    if (want(16)) {
        await fresh(1280, 900);
        const f = await firstFile(); await play(f); await add(1); await add(1);
        await ev(`document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#organ-studio')) e.preventDefault(); }, true)`);   // no new tab in the test; the handler of the link itself still runs
        const c = await ev(`JSON.stringify({ file: _organSt.centre.file, display: _organSt.centre.display, n: _organSt.centre.orbits.length })`).then(JSON.parse);
        const before = JSON.parse(await ev(`localStorage.getItem('wof-register-recent')`) || '{"forms":[]}').forms;   // the form selected in the bar is in it (305), the combination is not
        await h.click('#organ-studio'); await sleep(150);
        const stored = JSON.parse(await ev(`localStorage.getItem('wof-register-recent')`) || 'null');
        await ev(`organClose()`); await sleep(100);
        await h.load(1280, 900);
        await h.click('#reg-search-input'); await sleep(200);
        const sug = await ev(`[...document.querySelectorAll('#reg-suggest [role="option"]')].map(o => o.getAttribute('data-recent'))`);
        await h.click('#reg-suggest-0'); await sleep(900);
        const msg = await ev(`(document.getElementById('reg-msg') || {}).textContent || ''`);
        R.p16 = c.n === 3 && before.length === 1 && !before.includes(c.file) && !!stored && stored.v === 1 && stored.forms[0] === c.file && sug[0] === c.file && msg === 'Found ' + c.display;
        check('(16) "Open in Studio" of the dialog stores the combination (' + c.file + ') as the newest entry of wof-register-recent (not before the click), after a reload the list offers it and a tap finds it again (' + msg + ')', R.p16, JSON.stringify([c, before, stored, sug, msg]));
    }
    // ---- 18: the phone, upright and across, with touch (332): no sideways overflow, Add has a width, everything is reachable
    if (want(18)) {
        const bad = [], seen = [];
        const tap = async ([x, y]) => { await h.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await sleep(50); await h.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(250); };
        const tapOn = async sel => { await ev(`document.querySelector(${JSON.stringify(sel)}).scrollIntoView({ block: 'center', inline: 'nearest' })`); await sleep(80); await tap(await h.center(sel)); };
        const pages = async () => (await h.send('Target.getTargets')).targetInfos.filter(t => t.type === 'page');
        try {
            for (const [w, hh] of [[320, 640], [360, 740], [375, 667], [600, 900], [667, 375], [812, 375], [320, 454], [375, 553]]) {
                const size = w + 'x' + hh, emulate = () => h.send('Emulation.setDeviceMetricsOverride', { width: w, height: hh, deviceScaleFactor: 1, mobile: true });
                await fresh(w, hh); await emulate();
                await h.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
                await ev('location.reload()'); await sleep(900); await idle();
                const coarse = await ev(`matchMedia('(pointer: coarse)').matches`);
                const pageSW = await ev('document.documentElement.scrollWidth');
                if (!(coarse && pageSW <= w)) { bad.push(size + ' register ' + JSON.stringify({ coarse, pageSW })); continue; }
                // the register: a tap on a tile opens its bar, the search finds a form
                const f = await firstFile();
                await tapOn('#reg-list .reg-tile'); const bar = await ev(`!!document.getElementById('reg-play')`);
                await ev(`window.scrollTo(0, 0)`); await sleep(80);
                await tap(await h.center('#reg-search-input')); await h.send('Input.insertText', { text: f }); await tap(await h.center('#reg-search-go')); await sleep(900); await idle();
                const found = await ev(`/^Found /.test(document.getElementById('reg-msg').textContent)`);
                const swAfter = await ev('document.documentElement.scrollWidth');
                await ev(`document.getElementById('reg-msg-close').click(); window.scrollTo(0, 0); regSelClear(false)`); await sleep(80);
                // the Form organ
                await ev(`regSelToggle(${JSON.stringify(f)})`); await waitFor(`!!document.getElementById('reg-play')`);
                await tapOn('#reg-play'); await ready();
                const m = await ev(`(() => { const d = document.getElementById('organ'), dr = d.getBoundingClientRect(), r = e => e.getBoundingClientRect(), q = s => document.querySelector(s);
                    const inside = e => { const b = r(e); return b.left >= dr.left - 0.5 && b.right <= dr.right + 0.5; };
                    const over = e => e.scrollWidth - e.clientWidth;
                    const range = document.createRange(), a = q('#organ-studio'); range.selectNodeContents(a);
                    const skew = Math.max(...[...range.getClientRects()].map(x => Math.abs((x.left - r(a).left) - (r(a).right - x.right))));
                    return { skew, sw: over(d), head: over(q('.organ-head')), body: over(q('#organ-body')), mid: over(q('.organ-mid')), addW: r(q('#organ-grid')).width, candOut: [...d.querySelectorAll('.organ-cand')].filter(b => !inside(b)).length,
                        outside: [...d.querySelectorAll('.organ-head button, .organ-nav button, #organ-studio')].filter(b => !inside(b)).map(b => b.id) }; })()`);
                await tapOn('#organ-grid .organ-cand'); await ready(); const blocks = await ev(`document.querySelectorAll('.organ-block').length`);
                // "Open in Studio", then the head is still on the screen
                await ev(`document.getElementById('organ-studio').scrollIntoView({ block: 'nearest' })`); await sleep(120);
                const st = await ev(`(() => { const r = s => document.querySelector(s).getBoundingClientRect(), a = document.getElementById('organ-studio'), b = r('#organ-studio'), c = r('#organ-close');
                    const hit = (e, q) => !!e && !!e.closest(q);
                    return { studio: hit(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2), '#organ-studio') && b.bottom <= innerHeight, close: hit(document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2), '#organ-close'),
                        top: Math.round(r('#organ').top), titleTop: Math.round(r('#organ-title').top), href: a.getAttribute('href') }; })()`);
                let opened = null;
                if (w === 375) {   // really tapped: a new tab with the studio and the address of the link
                    const before = (await pages()).map(t => t.targetId);
                    await tap(await h.center('#organ-studio')); await sleep(600);
                    const fresh1 = (await pages()).filter(t => !before.includes(t.targetId));
                    opened = fresh1.length === 1 && fresh1[0].url.endsWith('/' + st.href);
                    for (const t of fresh1) await h.send('Target.closeTarget', { targetId: t.targetId });
                    await h.send('Page.bringToFront'); await sleep(200);
                }
                await tapOn('#organ-close'); const closed = !(await ev(`document.getElementById('organ').open`));
                seen.push([size, Math.round(m.addW)]);
                if (!(swAfter <= w && bar && found)) bad.push(size + ' register ' + JSON.stringify({ coarse, pageSW, swAfter, bar, found }));
                if (!(m.sw <= 0 && m.head <= 0 && m.body <= 0 && m.mid <= 0 && m.addW >= 64 && m.skew <= 2 && m.candOut === 0 && m.outside.length === 0)) bad.push(size + ' layout ' + JSON.stringify(m));
                if (!(blocks === 2 && st.studio && st.close && st.top >= 0 && st.titleTop >= 0 && opened !== false && closed)) bad.push(size + ' use ' + JSON.stringify({ blocks, st, opened, closed }));
            }
        } finally { await h.send('Emulation.setTouchEmulationEnabled', { enabled: false }); }
        R.p18 = bad.length === 0;
        check('(18) phone with touch, upright (320, 360, 375, 600; low 320 x 454 and 375 x 553) and across (667 x 375, 812 x 375): neither the page nor the dialog scrolls sideways, Add is 64 px or wider, the label of "Open in Studio" is centred, a tap on a tile and the search work, a tap on a candidate adds it, "Open in Studio" and Close are reachable with the title on the screen, at 375 a tap on "Open in Studio" opens the studio in a new tab', R.p18, bad.join(' ; ') || JSON.stringify(seen));
    }
    return R;
}

(async () => {
    const h = await open(ROOT);
    if (!h) { console.log('SKIPPED: no Chrome'); process.exit(3); }
    try {
        console.log('-- the real files');
        const only = process.env.ORGAN_PARTS ? process.env.ORGAN_PARTS.split(',').map(Number) : null;   // ORGAN_PARTS=5,6 runs some parts
        // part 11 (the time of a cold worker) runs FIRST: after a key press through the DevTools protocol (Esc) this headless Chrome runs the worker's setTimeout(0) slices about 15 times slower (323b: 133 ms -> 2.0 s), which would measure the harness
        if (!only || only.includes(11)) await scenario(h, [11], true);
        await scenario(h, only ? only.filter(n => n !== 11) : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18], false);
        // ---- sabotage
        const sab = [
            ['Play is active in the rotation forms', 'JS', "if (form.kind === 'rotation') { play.setAttribute('aria-disabled', 'true');", "if (false) { play.setAttribute('aria-disabled', 'true');", [1]],
            ['Play: the locked button has no note', 'JS', "play.addEventListener('click', () => regBarNote('Only in main forms.'));", "play.addEventListener('click', () => {});", [1]],
            ['a criterion has no tooltip', 'ORG', "b.setAttribute('title', name); b.setAttribute('aria-label', name);", "b.setAttribute('aria-label', name);", [2]],
            ['a second live region', 'HTML', '<div id="reg-live" class="reg-sr" role="status" aria-live="polite" aria-atomic="true"></div>', '<div id="reg-live" class="reg-sr" role="status" aria-live="polite" aria-atomic="true"></div><div id="reg-live2" aria-live="polite"></div>', [2]],
            ['the studio link opens in the same tab', 'ORG', "studio.setAttribute('target', '_blank');", "", [2]],
            ['a Messwert is shown', 'ORG', "n.textContent = st.centre.display || '';", "n.textContent = (st.centre.display || '') + ' ' + st.centre.value.toFixed(2);", [2]],
            ['a stale answer is taken', 'ORG', "if (st.gen !== gen || !st.open) return;\n        if (!res || res.tooBig || !res.ok) { _organFail(res); return; }", "if (!st.open) return;\n        if (!res || res.tooBig || !res.ok) { _organFail(res); return; }", [3]],
            ['the last orbit can be removed', 'ORG', "orbits.length <= 1", "orbits.length < 1", [3]],
            ['an add is not said', 'ORG', "_organSay(organAddText(x));", "", [3]],
            ['Centre dense does not release Centre open', 'ORG', "if (g[id] && id === 'centreDense') g.centreOpen = false;", "", [4]],
            ['the criteria are OR', 'REG', "return list.filter(x => (!f.closed || x.closed) && (!f.edge || x.edge) && (!f.centreDense || x.q > REG_ORGAN_DENSE) && (!f.centreOpen || x.q < REG_ORGAN_OPEN));", "return list.filter(x => (f.closed && x.closed) || (f.edge && x.edge) || (f.centreDense && x.q > REG_ORGAN_DENSE) || (f.centreOpen && x.q < REG_ORGAN_OPEN));", [4]],
            ['no note when nothing matches', 'ORG', "_organEl('organ-empty').textContent = empty ? ORGAN_MSG.noMatch : '';", "", [4]],
            ['the line that changes is not dashed for add', 'HTML', '.organ-mark-add path { stroke-dasharray: 7 5; }', '', [5]],
            ['the line of a block is dashed too', 'HTML', '.organ-mark-add path { stroke-dasharray: 7 5; }', '.organ-mark path { stroke-dasharray: 7 5; }', [5]],
            ['the pulse runs under reduced motion', 'HTML', '@media (prefers-reduced-motion: reduce) { .organ-mark { animation: none; opacity: 1; } }', '', [5]],
            ['the arrows add the candidate', 'ORG', "    st.cursor = i;\n    const b = _organCandAt(i);", "    st.cursor = i; organAdd(st.items[i]);\n    const b = _organCandAt(i);", [6]],
            ['the cursor wraps', 'ORG', "Math.min(n - 1, Math.max(0, st.cursor + dir))", "(st.cursor + dir + n) % n", [6]],
            ['every candidate is a tab stop', 'ORG', "tiles.forEach((b, i) => b.tabIndex = i === at ? 0 : -1);", "tiles.forEach((b, i) => b.tabIndex = 0);", [6]],
            ['Esc closes the whole dialog with the history open', 'ORG', "d.addEventListener('cancel', ev => { if (!hl.hidden) { ev.preventDefault(); _organHistClose(true); } });", "", [6]],
            ['the focus does not return to the tile', 'ORG', "if (t && typeof t.focus === 'function') t.focus({ preventScroll: true });", "", [7]],
            ['a click on the backdrop closes', 'ORG', "d.addEventListener('keydown', _organKey);", "d.addEventListener('keydown', _organKey); d.addEventListener('click', ev => { if (ev.target === d) organClose(); });", [7]],
            ['the backdrop closes for a mouse too (the touch test is gone)', 'ORG', "_downOnBackdrop = ev.target === d && _organTouchScreen();", "_downOnBackdrop = ev.target === d;", [7]],
            ['the dialog is centred again (margin: auto)', 'HTML', 'margin: 16px auto 0; padding: 0; overflow: hidden;', 'margin: auto; padding: 0; overflow: hidden;', [17]],
            ['the dialog height is vh only (no dvh)', 'HTML', 'height: calc(100dvh - 32px); max-height: calc(100vh - 32px); max-height: calc(100dvh - 32px);', 'max-height: calc(100vh - 32px);', [17]],
            ['the head does not wrap on a tablet', 'HTML', '.organ-head { flex-wrap: wrap; row-gap: 2px; padding-top: 8px; }', '', [14]],
            ['a tap on the backdrop does not close', 'ORG', "if (!hit) return; if (!hl.hidden)", "return; if (!hl.hidden)", [14]],
            ['a tap on the backdrop closes the dialog with the history open', 'ORG', "if (!hl.hidden) _organHistClose(true); else organClose(); });", "organClose(); });", [14]],
            ['the criteria are small on touch', 'HTML', '.organ-crit { margin-left: 0; flex-wrap: wrap; }', '.organ-crit { margin-left: 0; flex-wrap: wrap; } .organ-crit button { width: 30px; min-width: 30px; height: 30px; min-height: 30px; }', [14]],
            ['a criterion writes no note', 'ORG', "st.note = organCritNote(id, !!st.filter[id]); _organRenderNote();", "", [15]],
            ['the note does not say on / off', 'ORG', "return c ? c.name + (on ? ' (on)' : ' (off)') : '';", "return c ? c.name : '';", [15]],
            ['a criterion says its note aloud', 'ORG', "st.note = organCritNote(id, !!st.filter[id]); _organRenderNote();", "_organSetNote(organCritNote(id, !!st.filter[id]));", [15]],
            ['"Open in Studio" does not remember the combination', 'ORG', "if (c && c.file && c.display && typeof regRecentAdd === 'function') regRecentAdd(c.file, c.display);", "", [16]],
            ['the combination is remembered when it is shown (without a click)', 'ORG', "organRemember(st, res.centre);", "organRemember(st, res.centre); regRecentAdd(res.centre.file, res.centre.display);", [16]],
            ['the live region does not move back', 'ORG', "if (_organLive && _organLive.parent) {", "if (false) {", [7]],
            ['no scroll restore', 'ORG', "window.scrollTo(window.scrollX || 0, st.scroll || 0);", "", [7]],
            ['the error state has no way back', 'ORG', "eb.addEventListener('click', () => organClose());", "", [8]],
            ['the error text is another', 'ORG', "error: 'Could not compute neighbours.',", "error: 'Something went wrong.',", [8]],
            ['the grid does not scroll (the whole dialog does)', 'HTML', 'overflow-y: auto; overflow-x: hidden; min-height: 0; flex: 1 1 auto; overscroll-behavior: contain;', 'overflow: visible; flex: 1 1 auto;', [9]],
            ['the columns overlap', 'HTML', 'column-gap: 32px; padding: 12px 16px 16px;', 'column-gap: 0; margin: 0 -200px; padding: 12px 16px 16px;', [9]],
            ['the dialog is taller than the window', 'HTML', 'height: calc(100dvh - 32px); max-height: calc(100vh - 32px); max-height: calc(100dvh - 32px);', 'height: 1400px; max-height: none;', [9]],
            ['the criteria wrap onto a second row', 'HTML', '.organ-gap { flex: 1 1 auto; }', '.organ-head { flex-wrap: wrap; } .organ-crit { flex: 0 0 100%; order: 5; } .organ-gap { flex: 1 1 auto; }', [9]],
            ['the net group of the register does not wrap on the phone', 'HTML', '.reg-ctl { flex: 0 1 auto; flex-wrap: wrap; }', '', [18]],
            ['the criteria do not take their own rows', 'HTML', '.organ-crit { flex: 1 1 100%; }', '', [18]],
            ['the wide columns on the phone', 'HTML', '.organ-body { --organ-tile: 64px; grid-template-columns: var(--organ-tile) minmax(0, 1fr) var(--organ-tile); column-gap: 8px; padding: 8px; }', '', [18]],
            ['the two lines of "Open in Studio" are not centred', 'HTML', '.organ-studio { justify-content: center; text-align: center; }', '', [18]],
            ['the studio link loses an orbit', 'ORG', "tokens: st.centre.orbits })", "tokens: st.centre.orbits.slice(0, 2) })", [10]],
            ['Add starts 80 px lower than the drawing', 'HTML', '.organ-spacer { margin: 0;', '.organ-grid { margin-top: 80px; } .organ-spacer { margin: 0;', [13]],
            ['the drawing starts above the tiles of Chosen (no spacer)', 'ORG', "c2.appendChild(spacer); c2.appendChild(fig);", "c2.appendChild(fig);", [13]],
            ['the note "No form matches." takes its line above the grid again', 'HTML', 'height: 0; min-height: 0; margin: 0 0 -8px; overflow: visible; }', 'overflow: visible; }', [13]],
            ['a line criterion does not filter', 'REG', "if (!on.length) return { list, pick: null };", "return { list, pick: null };", [12]],
            ['the hairline between the groups can be focused', 'ORG', "sep.setAttribute('aria-hidden', 'true');", "sep.tabIndex = 0;", [12]],
            ['more pages without a limit', 'ORG', "st.pagesLoaded < ORGAN_PAGES_MAX; }\nfunction organNarrow", "true; }\nfunction organNarrow", [11]],
        ];
        console.log('-- sabotage');
        for (const [name, which, from, to, parts] of sab) {
            const real = { JS, REG: JS, HTML, ORG }[which], src = real;
            if (src.split(from).length !== 2) { check('sabotage "' + name + '": the anchor is missing or not unique', false, from.slice(0, 60)); continue; }
            const mut = src.replace(from, () => to);
            h.over.html = which === 'HTML' ? mut : null; h.over.js = which === 'JS' || which === 'REG' ? mut : null; h.over.files = which === 'ORG' ? { '/gallery-organ.js': mut } : {};
            quiet = true; let r = null;
            try { r = await scenario(h, parts, false); } catch (e) { r = null; }
            quiet = false; h.over.html = null; h.over.js = null; h.over.files = {};
            const red = r === null || Object.keys(r).some(k => parts.some(p => k.startsWith('p' + p) && !/bad$/.test(k)) && r[k] === false) || parts.some(p => !Object.keys(r).some(k => k === 'p' + p || k.startsWith('p' + p) && k.length === 3));
            check('sabotage "' + name + '" turns part ' + parts.join(' / ') + ' red', red, r === null ? 'the run threw' : JSON.stringify(r).slice(0, 160));
        }
    } finally { await h.close(); }
    console.log(failures ? 'FAIL' : 'PASS', checks + ' checks');
    process.exit(failures ? 1 : 0);
})().catch(e => { console.log('FAIL the test run itself crashed: ' + (e && e.stack)); process.exit(1); });
