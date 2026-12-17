// tools/gallery/test-register-dup-chrome.js - task 320b: the mark "≡ n" of the same picture on the tile and the line "Same picture in this net:" in the bar (real Chrome, real clicks).
//   node tools/gallery/test-register-dup-chrome.js
// All waits are for the page's own state (#reg-list[data-dup="ready"], aria-busy), never for a fixed time.
//  1. the mark is a child of the cell, never inside the button, aria-hidden, once per member of a class (also after the classes are applied twice)
//  2. the name: the aria-label of a member says "same picture as n other spellings in this net", the anchor adds "shown first", a tile without a class keeps its name; the accessibility tree has the name, not the mark
//  3. before / after (cold 9*2, the classes come later): the first page has data-dup="pending", no mark, the old names; after them every box (tiles, family marks, bar), scrollY and every button's innerHTML are the same
//  4. the first page does not run the class step (local mode, 6*2: no call of _regDupSteps before the page is drawn, one after it)
//  5. a click on the mark selects the tile (pointer-events: none)
//  6. the bar line: always there; the bar has the same height for a tile without a class, with 2 and with the largest class, for 2 orbits, at 375 / 768 / 1280; no wrap; the chosen one carries aria-current
//  7. the button opens the spelling like the search (net and group stay, the page follows, the new tile has the focus and the hit mark, message "Found …", hash unchanged, the bar closes), also in the rotation group and when a filter hides the target
//  8. layout: 375 / 768 / 1280 x S / M / L x subgrid / reg-nosub x 4q1 main, 4q1 rotation, 6*2: the mark lies in its button, touches no family mark, mirror sign or name, is not cut, 12 px; the character has a glyph (no tofu)
//  9. a late answer of an old page / net marks nothing
// 10. a link #<spelling that is not the anchor> opens exactly that tile
// Sabotage: copies of gallery.html / gallery-register.js are served in place of the real ones; each must turn the named part red. Without Chrome: "SKIPPED", exit 3.
const fs = require('fs'), path = require('path');
const { open } = require('./reg-cdp.cjs');
const ROOT = path.join(__dirname, '..', '..');
const HTML = fs.readFileSync(path.join(ROOT, 'gallery.html'), 'utf8'), JS = fs.readFileSync(path.join(ROOT, 'gallery-register.js'), 'utf8');
let checks = 0, failures = 0, quiet = false;
const check = (name, ok, detail) => { if (quiet) return; checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + String(detail).slice(0, 220) + ']' : ''}`); };
const near = (a, b, t) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= t;

async function scenario(h, parts) {
    const R = {}, ev = h.ev, sleep = h.sleep;
    const want = n => !parts || parts.includes(n);
    const waitFor = async (expr, ms) => { for (let i = 0; i < (ms || 30000) / 25; i++) { if (await ev(expr)) return true; await sleep(25); } return false; };
    const dupReady = () => waitFor(`document.getElementById('reg-list').getAttribute('data-dup') === 'ready' && document.getElementById('reg-list').getAttribute('aria-busy') === 'false'`);
    const idle = () => waitFor(`document.getElementById('reg-list').getAttribute('aria-busy') === 'false' && !!document.querySelector('#reg-list .reg-tile')`);
    const setNet = async (s, o, l) => { await ev(`regSetNet(${JSON.stringify(s)}, ${o}, ${l})`); await sleep(30); await dupReady(); };
    const fresh = async (w, hh, q) => { await h.load(w, hh, q); await ev('localStorage.clear()'); await h.load(w, hh, q); await dupReady(); };
    // what the page knows of its classes (from the worker, by its own question): file -> { n, anchor, all }
    const classes = () => ev(`new Promise(r => _regCall('dup', [_regShown.spec, _regShown.group, [..._regPageEntries.keys()]], null, m => r(m.map)))`);
    const pick = async () => {
        const m = await classes(), files = Object.keys(m), all = await ev(`[..._regPageEntries.keys()]`);
        const by = n => files.find(f => m[f].n === n), maxN = Math.max(0, ...files.map(f => m[f].n));
        return { m, two: files.find(f => m[f].n === 2) || files[0], big: files.find(f => m[f].n === maxN), maxN, non: files.find(f => m[f].anchor !== f), none: all.find(f => !m[f]), by };
    };
    const snap = () => ev(`(() => { const o = { y: scrollY, boxes: [], html: [] }; const r = e => { const b = e.getBoundingClientRect(); return [Math.round(b.left * 2) / 2, Math.round(b.top * 2) / 2, Math.round(b.width * 2) / 2, Math.round(b.height * 2) / 2]; };
        for (const e of document.querySelectorAll('#reg-list .reg-tile, #reg-list .reg-mark, #reg-list .reg-bar')) o.boxes.push(r(e));
        for (const b of document.querySelectorAll('#reg-list .reg-tile')) o.html.push(b.innerHTML); o.marks = document.querySelectorAll('#reg-list .reg-dup').length; o.same = [...document.querySelectorAll('#reg-list .reg-tile')].filter(b => /same picture/.test(b.getAttribute('aria-label'))).length;
        o.state = document.getElementById('reg-list').getAttribute('data-dup'); return o; })()`);
    const barOf = () => ev(`(() => { const b = document.querySelector('#reg-list .reg-bar'), d = b && b.querySelector('.reg-bar-dup'); if (!b) return null; const l = d && d.querySelector('.reg-bar-dup-list'), br = b.getBoundingClientRect(), dr = d ? d.getBoundingClientRect() : null;
        const kids = l ? [...l.children] : []; return { h: Math.round(br.height * 2) / 2, hasRow: !!d, rowH: dr ? Math.round(dr.height * 2) / 2 : null, hidden: d ? d.getAttribute('aria-hidden') : null, vis: d ? getComputedStyle(d).visibility : null, cur: l ? l.querySelectorAll('[aria-current]').length : 0, kids: kids.length, tops: [...new Set(kids.map(k => { const r = k.getBoundingClientRect(); return Math.round(r.top + r.height / 2); }))].length, roll: l ? l.scrollWidth > l.clientWidth : false,
          label: (d && d.querySelector('.reg-bar-dup-label') || {}).textContent, names: kids.map(k => k.getAttribute('aria-label') || k.textContent) }; })()`);
    const select = async f => { await ev(`regSelClear(false); regSelToggle(${JSON.stringify(f)})`); await waitFor(`!!document.querySelector('#reg-list .reg-bar')`); await sleep(30); };
    const barDup = async (f, expectRow) => { await select(f); if (expectRow) await waitFor(`(() => { const d = document.querySelector('#reg-list .reg-bar-dup'); return !!d && d.getAttribute('data-state') === 'full'; })()`); return barOf(); };

    // ---- 1 / 2 / 5: 4q1, 1280
    if (want(1) || want(2) || want(5) || want(10)) {
        await fresh(1280, 900);
        const P = await pick();
        if (want(1)) {
            const g = await ev(`(() => { const ms = [...document.querySelectorAll('#reg-list .reg-dup')]; return { n: ms.length, parents: ms.every(m => m.parentNode.classList.contains('reg-cell') && !m.closest('button')), hidden: ms.every(m => m.getAttribute('aria-hidden') === 'true'), once: [...document.querySelectorAll('#reg-list .reg-cell')].every(c => c.querySelectorAll('.reg-dup').length <= 1), text: ms.every(m => /^\\u2261 \\d+$/.test(m.textContent)), last: ms.every(m => m === m.parentNode.lastElementChild) }; })()`);
            const m0 = Object.keys(P.m).length;
            await ev(`_regDupApply(_regShown, { key: _regShown.key, group: _regShown.group, map: ${JSON.stringify(P.m)} })`);   // the classes arrive a second time: no second mark
            const again = await ev(`document.querySelectorAll('#reg-list .reg-dup').length`);
            R.p1 = g.n > 0 && g.n === m0 && g.parents && g.hidden && g.once && g.text && g.last && again === g.n;
            check('(1) the mark is the last child of the cell, never inside a button, aria-hidden, "≡ n", once per member of a class (' + g.n + ' of ' + m0 + '), and not twice when the classes arrive again', R.p1, JSON.stringify(g) + ' again ' + again);
        }
        if (want(2)) {
            const L = await ev(`[...document.querySelectorAll('#reg-list .reg-tile')].map(b => ({ f: b.getAttribute('data-file'), l: b.getAttribute('aria-label'), d: b.querySelector('.reg-name').textContent }))`);
            const bad = [];
            for (const t of L) {
                const c = P.m[t.f];
                if (!c) { if (t.l !== t.d && t.l !== t.d + ', mirror form') bad.push('plain ' + t.f + ' ' + t.l); continue; }
                const k = c.n - 1, want = new RegExp('^' + t.d.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(, mirror form)?, same picture as ' + k + ' other ' + (k === 1 ? 'spelling' : 'spellings') + ' in this net' + (c.anchor === t.f ? ', shown first' : '') + '$');
                if (!want.test(t.l)) bad.push(t.f + ' ' + t.l);
            }
            const ax = await h.send('Accessibility.getFullAXTree'), named = ax.nodes.filter(n => n.role && n.role.value === 'button' && n.name && /same picture as/.test(n.name.value)), mark = ax.nodes.filter(n => !n.ignored && n.name && /\u2261/.test(n.name.value));
            R.p2 = bad.length === 0 && named.length === Object.keys(P.m).length && mark.length === 0 && L.filter(t => /shown first/.test(t.l)).length === new Set(Object.values(P.m).map(c => c.anchor)).size;
            check('(2) a member says "same picture as n other spelling(s) in this net", exactly the anchors add "shown first", a tile without a class keeps its name; the accessibility tree has ' + named.length + ' such names and no "≡"', R.p2, bad.slice(0, 2).join(' | ') + ' named ' + named.length + ' mark ' + mark.length);
        }
        if (want(5)) {
            await ev(`regSelClear(false)`);
            const c = await ev(`(() => { const m = document.querySelector('#reg-list .reg-dup'); m.parentNode.querySelector('button').scrollIntoView({ block: 'center' }); const r = m.getBoundingClientRect(); return { p: [r.left + r.width / 2, r.top + r.height / 2], f: m.parentNode.querySelector('button').getAttribute('data-file') }; })()`);
            await h.mouse('mouseMoved', c.p); await h.mouse('mousePressed', c.p); await h.mouse('mouseReleased', c.p);
            await sleep(100);
            const pr = await ev(`document.querySelector('#reg-list .reg-tile[data-file="${c.f}"]').getAttribute('aria-pressed')`);
            R.p5 = pr === 'true';
            check('(5) a click on the mark selects the tile under it (the mark does not take the pointer)', R.p5, pr);
            await ev(`regSelClear(false)`);
        }
        if (want(10)) {
            const x = P.non;
            await h.load(1280, 900, '?link=1#' + x); await dupReady();   // a new query: a hash change alone is no page load
            const hit = await ev(`(() => { const t = document.querySelector('#reg-list .reg-hit'); return t ? t.getAttribute('data-file') : null; })()`);
            R.p10 = !!x && hit === x;
            check('(10) a link #' + x + ' (a spelling that is not the anchor) opens exactly that tile, not the anchor', R.p10, hit);
        }
    }

    // ---- 3: cold 9*2, before / after
    if (want(3)) {
        await fresh(1280, 900);
        const first = await ev(`(async () => { regSetNet('hex', 9, 2); const l = document.getElementById('reg-list'); while (!(_regShown && _regShown.spec.ordnung === 9 && l.getAttribute('aria-busy') === 'false' && l.querySelector('.reg-tile'))) await new Promise(r => setTimeout(r, 0)); return true; })()`);
        // the bar is opened on the first tile while the classes are still being computed; the page is not scrolled
        await ev(`regSelToggle(document.querySelector('#reg-list .reg-tile').getAttribute('data-file'))`);
        await waitFor(`!!document.querySelector('#reg-list .reg-bar')`);
        const a = await snap();
        const ok = await dupReady();
        const b = await snap();
        const same = JSON.stringify(a.boxes) === JSON.stringify(b.boxes) && a.y === b.y && JSON.stringify(a.html) === JSON.stringify(b.html);
        R.p3 = first && ok && a.state === 'pending' && a.marks === 0 && a.same === 0 && b.state === 'ready' && b.marks > 0 && b.same === b.marks && same;
        check('(3) cold 9*2: the first page is there with data-dup="pending", no mark, the old names; after the classes (' + b.marks + ' marks) every box (' + b.boxes.length + ': tiles, family marks, bar), scrollY and the innerHTML of every button are the same', R.p3, JSON.stringify({ pa: a.state, ma: a.marks, sa: a.same, pb: b.state, mb: b.marks, sb: b.same, same, y: [a.y, b.y] }));
        await ev(`regSelClear(false)`);
    }

    // ---- 4: local mode, the first page does not run the class step
    if (want(4)) {
        await fresh(1280, 900);
        const r = await ev(`(async () => { _regWorkerDown(); _regSyncMax = 12; let calls = 0; const orig = _regDupSteps; _regDupSteps = function (...a) { calls++; return orig.apply(this, a); };
            regSetNet('hex', 6, 2); const l = document.getElementById('reg-list'); const before = calls, state = l.getAttribute('data-dup'), tiles = l.querySelectorAll('.reg-tile').length;
            for (let i = 0; i < 4000 && l.getAttribute('data-dup') !== 'ready'; i++) await new Promise(r => setTimeout(r, 5));
            return { before, state, tiles, after: calls, ready: l.getAttribute('data-dup'), marks: l.querySelectorAll('.reg-dup').length }; })()`);
        R.p4 = r.before === 0 && r.state === 'pending' && r.tiles > 0 && r.after === 1 && r.ready === 'ready' && r.marks > 0;
        check('(4) local mode, 6*2: no call of the class step before the first page is drawn (pending, ' + r.tiles + ' tiles), one after it, then the marks (' + r.marks + ')', R.p4, JSON.stringify(r));
    }

    // ---- 6: the bar line at three widths
    if (want(6)) {
        const res = [];
        for (const w of [1280, 768, 375]) {
            await fresh(w, 900);
            await setNet('hex', 9, 2);
            const P = await pick(), two = P.by(2) || P.two;
            const none = await barDup(P.none, false), c2 = await barDup(two, true);
            await ev(`regSelClear(false)`);
            // the largest class of the net (9*2: 14 spellings): its member is opened like a search would do, then selected
            const bigF = await ev(`(() => { const d = regDupEnsure(regNetSpec('hex', 9, 2)); let best = null; for (const c of d.main.values()) if (!best || c.n > best.n) best = c; return { f: best.members[best.members.length - 1].file, n: best.n }; })()`);
            await ev(`regSearch(${JSON.stringify(bigF.f)})`); await waitFor(`!!document.querySelector('#reg-list .reg-hit')`); await dupReady();
            const cb = await barDup(bigF.f, true); P.maxN = bigF.n;
            await ev(`regSelClear(false); regSelToggle(${JSON.stringify(bigF.f)}); regSelToggle(document.querySelector('#reg-list .reg-tile:not([aria-pressed=true])').getAttribute('data-file'))`); await waitFor(`!!document.querySelector('#reg-list .reg-bar')`); await sleep(100);
            const two2 = await barOf();
            res.push({ w, none, c2, cb, two2, maxN: P.maxN, n2: P.m[two].n });
        }
        const bad = [];
        for (const r of res) {
            if (!r.none || !r.c2 || !r.cb || !r.two2) { bad.push(r.w + ' no bar'); continue; }
            if (!(r.none.hasRow && r.c2.hasRow && r.cb.hasRow && r.two2.hasRow)) bad.push(r.w + ' the line is missing in a bar');
            if (!(near(r.none.h, r.c2.h, 0.5) && near(r.none.h, r.cb.h, 0.5) && near(r.none.h, r.two2.h, 0.5))) bad.push(r.w + ' heights ' + [r.none.h, r.c2.h, r.cb.h, r.two2.h].join('/'));
            if (!(r.none.hidden === 'true' && r.none.vis === 'hidden' && r.two2.hidden === 'true' && r.two2.kids === 0)) bad.push(r.w + ' the empty line is not hidden');
            if (!(r.c2.hidden === null && r.c2.kids === r.n2 && r.c2.cur === 1 && r.cb.kids === r.maxN && r.cb.cur === 1 && r.cb.hidden === null)) bad.push(r.w + ' content ' + JSON.stringify([r.c2.kids, r.n2, r.c2.cur, r.cb.kids, r.cb.cur, r.maxN]));
            if (r.cb.tops !== 1 || r.c2.tops !== 1) bad.push(r.w + ' the list wraps (' + r.cb.tops + ' rows)');
            if (r.w === 375 && !(r.cb.rowH > 0)) bad.push('375 row');
        }
        const r0 = res[0];
        R.p6 = bad.length === 0 && res.every(r => r.cb && r.cb.label === 'Same picture in this net:');
        check('(6) the bar has the same height with no class, 2 spellings, the largest class (' + (r0 && r0.maxN) + ') and 2 orbits at 1280 / 768 / 375; the line is always there, hidden when empty, never wraps, one spelling has aria-current', R.p6, bad.join(' | ') + ' ' + JSON.stringify(res.map(r => [r.w, r.none && r.none.h, r.cb && r.cb.roll])));
    }

    // ---- 7: the button opens the spelling like the search
    if (want(7)) {
        await fresh(1280, 900);
        const run = async (group, filter) => {
            await ev(`regSetState('group', ${JSON.stringify(group)})`); await setNet('square', 4, 1);
            let P = await pick(), a = P.non || P.two, cls = P.m[a], target = cls.all.find(f => f !== a && f !== cls.anchor) || cls.all.find(f => f !== a);
            let lenL = null;
            if (group === 'rotation' && !filter) {   // the target is a spelling whose display name reads as a form of the MAIN group too (a display name is not a file name): the button must hand over the file name
                const pr = await ev(`(() => { const m = ${JSON.stringify(P.m)}; for (const f of Object.keys(m)) { const c = m[f]; for (let i = 0; i < c.all.length; i++) { const t = c.all[i]; if (t === f) continue; const r = regFindPlain(c.allDisplay[i]); if (r.ok && r.form.file !== t) return [f, t]; } } return null; })()`);
                if (!pr) return { skip: 'no spelling with an ambiguous display name in a class' };
                a = pr[0]; target = pr[1]; cls = P.m[a];
            }
            if (filter) {   // a length filter that keeps the chosen tile and hides the target: a pair of one class on this page with two different length groups
                const pr = await ev(`(() => { const m = ${JSON.stringify(P.m)}; for (const f of Object.keys(m)) for (const t of m[f].all) { const x = _regPageEntries.get(f), y = _regPageEntries.get(t); if (t !== f && x && y && x.length !== y.length) return [f, t, x.length]; } return null; })()`);
                if (!pr) return { skip: 'no pair of one class has two length groups on the page' };
                a = pr[0]; target = pr[1]; lenL = pr[2];
                await ev(`regState.lengths = [${JSON.stringify(lenL)}]; regRender()`); await idle(); await dupReady();
                P = await pick(); cls = P.m[a];
                if (!cls || (await ev(`_regPageEntries.has(${JSON.stringify(target)})`))) return { skip: 'the filter does not hide the target' };
            }
            await select(a); await waitFor(`!!document.querySelector('#reg-list .reg-bar-dup-btn')`);
            const hash0 = await ev('location.hash'), net0 = await ev(`[regState.shape, regState.order, regState.lage, regState.group].join()`);
            const sel = `#reg-list .reg-bar-dup-btn[aria-label^="Open "]`;
            const names = await ev(`[...document.querySelectorAll('${sel}')].map(b => b.getAttribute('aria-label'))`);
            const idx = cls.all.filter(f => f !== a).indexOf(target);
            const c = await ev(`(() => { const b = document.querySelectorAll('${sel}')[${idx}]; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
            await h.mouse('mouseMoved', c); await h.mouse('mousePressed', c); await h.mouse('mouseReleased', c);
            await waitFor(`!!document.querySelector('#reg-list .reg-hit') && document.getElementById('reg-list').getAttribute('aria-busy') === 'false'`); await sleep(50);
            return await ev(`(() => ({ hit: (document.querySelector('#reg-list .reg-hit') || {}).dataset ? document.querySelector('#reg-list .reg-hit').dataset.file : null, focus: document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.file : null, bar: !!document.querySelector('#reg-list .reg-bar'),
                net: [regState.shape, regState.order, regState.lage, regState.group].join(), hash: location.hash, msg: (document.querySelector('#reg-search-msg') || {}).textContent || '', target: ${JSON.stringify(target)}, net0: ${JSON.stringify(net0)}, hash0: ${JSON.stringify(hash0)}, names: ${JSON.stringify(names)}, lengths: regState.lengths.length }))()`);
        };
        const out = [];
        for (const [g, f] of [['main', false], ['rotation', false], ['main', true]]) out.push([g + (f ? '+filter' : ''), await run(g, f)]);
        const bad = [];
        for (const [n, r] of out) {
            if (r.skip) { bad.push(n + ' ' + r.skip); continue; }
            if (!(r.hit === r.target && r.focus === r.target && !r.bar && r.net === r.net0 && r.hash === r.hash0 && /Found /.test(r.msg) && r.names.length > 0 && r.names.every(x => /^Open \S+\/\d\* /.test(x)))) bad.push(n + ' ' + JSON.stringify(r).slice(0, 260));
            if (n.endsWith('+filter') && r.lengths !== 0) bad.push(n + ' the filter stayed');
        }
        R.p7 = bad.length === 0;
        check('(7) the button of a spelling opens it like the search (main, rotation, with a length filter that hid it): net and group stay, the new tile has the hit mark and the focus, "Found …", the hash is unchanged, the bar closes, the filter is reset', R.p7, bad.join(' | '));
    }

    // ---- 8: layout
    if (want(8)) {
        const bad = [];
        let marks = 0;
        for (const w of [1280, 768, 375]) {
            await fresh(w, 900);
            for (const size of ['s', 'm', 'l']) {
                await ev(`regSetState('size', ${JSON.stringify(size)})`); await idle();
                for (const nosub of [false, true]) {
                    for (const [net, group] of [[['square', 4, 1], 'main'], [['square', 4, 1], 'rotation'], [['hex', 6, 2], 'main']]) {
                        await ev(`_regNoSub = ${nosub}; regSetState('group', ${JSON.stringify(group)})`); await setNet(...net);
                        const r = await ev(`(() => { const bad = [], out = []; const inter = (a, b) => a.left < b.right - 0.01 && b.left < a.right - 0.01 && a.top < b.bottom - 0.01 && b.top < a.bottom - 0.01; let n = 0;
                            for (const m of document.querySelectorAll('#reg-list .reg-dup')) { n++; const c = m.parentNode, b = c.querySelector('button'), mr = m.getBoundingClientRect(), br = b.getBoundingClientRect();
                                if (!(mr.left >= br.left - 0.5 && mr.right <= br.right + 0.5 && mr.top >= br.top - 0.5 && mr.bottom <= br.bottom + 0.5)) bad.push('outside ' + b.dataset.file);
                                for (const s of ['.reg-mark', '.reg-mirror', '.reg-name']) { const e = s === '.reg-mark' ? c.querySelector(s) : b.querySelector(s); if (e && inter(mr, e.getBoundingClientRect())) bad.push(s + ' ' + b.dataset.file); }
                                if (m.scrollWidth > m.clientWidth + 0.5) bad.push('cut ' + b.dataset.file); if (getComputedStyle(m).fontSize !== '12px') bad.push('size ' + getComputedStyle(m).fontSize); }
                            return { n, bad, nosub: document.getElementById('reg-list').classList.contains('reg-nosub') }; })()`);
                        marks += r.n;
                        if (r.nosub !== nosub) bad.push('nosub not applied'); if (r.n === 0) bad.push(`${w}/${size}/${nosub}/${net.join('')}${group} no mark`);
                        for (const x of r.bad.slice(0, 2)) bad.push(`${w}/${size}/${nosub ? 'nosub' : 'subgrid'}/${net.join('')}/${group}: ${x}`);
                    }
                }
            }
        }
        const glyph = await ev(`(() => { const m = document.querySelector('#reg-list .reg-dup'); const c = document.createElement('canvas').getContext('2d'); c.font = getComputedStyle(m).font; const w = ch => c.measureText(ch).width; return [w('\\u2261'), w('\\uFFFF'), w('\\u2261 ')]; })()`);
        R.p8 = bad.length === 0 && glyph[0] > 0 && glyph[0] !== glyph[1];
        check('(8) 375 / 768 / 1280 x S / M / L x subgrid / reg-nosub x 4q1 main, 4q1 rotation, 6*2 (' + marks + ' marks): each lies inside its button, touches no family mark, mirror sign or name, is not cut, 12 px; "≡" is drawn with a glyph (width ' + glyph[0].toFixed(1) + ' px, not the width of a missing character ' + glyph[1].toFixed(1) + ')', R.p8, bad.slice(0, 3).join(' | '));
        await ev(`_regNoSub = false`);
    }

    // ---- 9: a late answer
    if (want(9)) {
        await fresh(1280, 900);
        await ev(`regSetNet('hex', 9, 2)`); await waitFor(`_regShown && _regShown.spec.ordnung === 9 && document.getElementById('reg-list').getAttribute('aria-busy') === 'false'`);
        const old = await ev(`window.__old = _regShown; true`);
        await setNet('square', 4, 1);
        const r = await ev(`(() => { const n0 = document.querySelectorAll('#reg-list .reg-dup').length; const fake = {}; for (const f of _regPageEntries.keys()) fake[f] = { n: 2, anchor: f, others: [], othersDisplay: [], all: [f], allDisplay: [f] };
            _regDupApply(window.__old, { key: window.__old.key, group: 'main', map: fake }); _regDupApply(_regShown, { key: window.__old.key, group: 'main', map: fake });
            return { n0, n1: document.querySelectorAll('#reg-list .reg-dup').length, other: _regShown.spec.ordnung }; })()`);
        R.p9 = old && r.n0 > 0 && r.n1 === r.n0 && r.other === 4;
        check('(9) the late answer of an old page and an answer with the key of another net mark nothing on the page of 4q1 (' + r.n0 + ' marks before and after)', R.p9, JSON.stringify(r));
    }
    return R;
}

const SAB = [
    ['the class step is back in _regBuildSteps', 'js', ["    return { main, rot, families, dup: null };", "    const dup = yield* _regDupSteps(grid, table, families);\n    return { main, rot, families, dup };"], [4]],
    ['the mark is put into the button', 'js', ["cell.appendChild(sp);   // the last child", "b.appendChild(sp);   // the last child"], [1, 3]],
    ['the mark without aria-hidden', 'js', ["sp.setAttribute('aria-hidden', 'true'); sp.textContent", "sp.textContent"], [1, 2]],
    ['the name without the addition', 'js', ["b.setAttribute('aria-label', _regDupName(b.getAttribute('aria-label'), c, f));", ""], [2]],
    ['"shown first" on every member', 'js', ["(c.anchor === file ? ', shown first' : '')", "', shown first'"], [2]],
    ['the mark in the flow of the grid (grid-row: auto)', 'html', [".reg-dup { grid-row: 2; grid-column: 1;", ".reg-dup { grid-row: auto; grid-column: 1;"], [3, 8]],
    ['the mark in the flow without subgrid (position: static)', 'html', [".reg-nosub .reg-dup { position: absolute; left: 6px; top: 6px; margin: 0; }", ".reg-nosub .reg-dup { position: static; margin: 0; }"], [8]],
    ['the mark takes the pointer', 'html', ["white-space: nowrap; pointer-events: none; padding: 0 3px; background: var(--color-bg); border: 1px solid var(--color-hairline); border-radius: 2px; font-size: var(--size-secondary); line-height: var(--lh-caption); font-weight: var(--weight-regular); color: var(--color-text);", "white-space: nowrap; padding: 0 3px; background: var(--color-bg); border: 1px solid var(--color-hairline); border-radius: 2px; font-size: var(--size-secondary); line-height: var(--lh-caption); font-weight: var(--weight-regular); color: var(--color-text);"], [5]],
    ['the line is not in the bar', 'js', ["bar.appendChild(info); bar.appendChild(acts); bar.appendChild(dup); bar.appendChild(note);", "bar.appendChild(info); bar.appendChild(acts); bar.appendChild(note);"], [6]],
    ['the list of the line wraps', 'html', [".reg-bar-dup-list { display: flex; flex: 1 1 auto; flex-wrap: nowrap;", ".reg-bar-dup-list { display: flex; flex: 1 1 auto; flex-wrap: wrap;"], [6]],
    ['the button searches the display name', 'js', ["b.addEventListener('click', () => regSearch(f));", "b.addEventListener('click', () => regSearch(c.allDisplay[i]));"], [7]],
    ['the answer is applied without the check of the page', 'js', ["if (_regShown !== v || !m || m.key !== v.key || m.group !== v.group) return;", "if (!m) return;"], [9]],
    ['the marks are added twice', 'js', ["if (!c || cell.querySelector('span.reg-dup')) continue;", "if (!c) continue;"], [1]],
    ['the mark under the family chip is not moved (reg-nosub)', 'html', [".reg-nosub .reg-mark ~ .reg-dup { top: calc(6px + var(--size-secondary) * var(--lh-caption) + 2px + 4px); }", ""], [8]],
];

(async () => {
    const h = await open(ROOT);
    if (!h) { console.log('SKIPPED: no Chrome'); process.exit(3); }
    try {
        const R = await scenario(h, process.env.PARTS ? process.env.PARTS.split(',').map(Number) : undefined);   // PARTS=3,6: only these parts (while working)
        void R;
        for (const [name, kind, [from, to], parts] of (process.env.NOSAB ? [] : SAB.filter(x => !process.env.SABN || x[0].includes(process.env.SABN)))) {
            const src = kind === 'js' ? JS : HTML;
            if (src.split(from).length !== 2) { check('sabotage "' + name + '": the anchor is missing or not unique', false, from.slice(0, 60)); continue; }
            h.over.html = kind === 'html' ? HTML.replace(from, () => to) : null; h.over.js = kind === 'js' ? JS.replace(from, () => to) : null;
            quiet = true;
            let r;
            try { r = await scenario(h, parts); } catch (e) { r = null; }
            quiet = false;
            const red = r === null || parts.some(p => r['p' + p] === false || r['p' + p] === undefined || !r['p' + p]);
            check('sabotage "' + name + '" turns part ' + parts.join(' / ') + ' red', red, r === null ? 'the run threw' : parts.map(p => p + ':' + r['p' + p]).join(' '));
        }
        h.over.html = null; h.over.js = null;
    } finally { await h.close(); }
    console.log(`\n${checks - failures}/${checks} checks passed`);
    if (failures) { console.log('FAIL'); process.exit(1); }
    console.log('PASS');
})().catch(e => { console.log('FAIL the test run itself crashed: ' + (e && e.stack)); process.exit(1); });
