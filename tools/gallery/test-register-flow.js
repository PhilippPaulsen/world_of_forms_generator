// tools/gallery/test-register-flow.js - task 319g: the register in ONE flowing grid, the family mark, the mirror partner and the selection bar behind the selected tile (real Chrome, real clicks).
//   node tools/gallery/test-register-flow.js
// (b) the mark "75.54 (4)": the text, the number = the tiles in the group (rotation + mirror forms together), the group is named "Family 75.54, 4 forms" (accessibility tree), a single form's mark is
//     not wider than its tile; with subgrid the row is higher only where a family begins; the fallback (class reg-nosub forced): a chip inside the tile, every row the same height, the same names
// (c) rotation view: the mirror form stands right behind its rotation form (DOM and grid), with the icon and "mirror form" in the name
// (d) the bar stands in the DOM right behind the selected tile and in the grid in the row below the row of that tile (first, middle, last row); the rest of the row stays above it
// (e) no jump: the selected tile, the tiles above it stay, the tiles below move by the height of the bar; also when the bar wanders from one row to another
// (f) the focus stays on the selected tile; Tab goes to the bar; Escape closes the bar and the focus is on the selected tile
// (g) the bar is never behind the fixed block and, on the last row, completely in the window (1280 and 375)
// (h) the note "At most 4 orbits" has a fixed place: the bar does not change its height
// Sabotage: each rule is broken in a copy of gallery.html / gallery-register.js (served in place of the real one) and the run must turn red. Without Chrome: "SKIPPED", exit 3.
const fs = require('fs'), path = require('path');
const { open } = require('./reg-cdp.cjs');
const ROOT = path.join(__dirname, '..', '..');
const HTML = fs.readFileSync(path.join(ROOT, 'gallery.html'), 'utf8'), JS = fs.readFileSync(path.join(ROOT, 'gallery-register.js'), 'utf8');
let checks = 0, failures = 0, quiet = false;
const check = (name, ok, detail) => { if (quiet) return; checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); };
const near = (a, b, t) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= t;
const PAGE_HELPERS = `window.__rows = () => { const rows = []; for (const t of document.querySelectorAll('#reg-list .reg-tile')) { const r = t.getBoundingClientRect(), y = Math.round(r.top + scrollY); let row = rows.find(x => Math.abs(x.y - y) < 3); if (!row) rows.push(row = { y, tiles: [] }); row.tiles.push(t); } return rows; };
 window.__top = t => t.getBoundingClientRect().top; window.__mark = t => { document.querySelectorAll('.reg-tile').forEach((b, i) => b.setAttribute('data-t', i)); };`;

async function scenario(h) {
    const R = {}, ev = h.ev;
    const prep = async () => { await ev(PAGE_HELPERS); await ev('__mark()'); };
    const pick = async (i, where) => { await ev(`(() => { const t = document.querySelectorAll('#reg-list .reg-tile')[${i}]; if (${JSON.stringify(where || 'center')} === 'start') scrollTo(0, t.getBoundingClientRect().top + scrollY - 150); else t.scrollIntoView({ block: 'center' }); })()`); await h.sleep(150); };
    const clickTile = async i => { await pick(i); await h.click(`#reg-list .reg-tile[data-t="${i}"]`); await h.sleep(500); };
    const tileTop = i => ev(`document.querySelectorAll('#reg-list .reg-tile')[${i}].getBoundingClientRect().top`);
    // ---- (b) the mark, 1280 / 768 / 375, 4q1
    for (const [w, hh] of [[1280, 800], [768, 1024], [375, 667]]) {
        await h.load(w, hh); await ev('localStorage.clear()'); await h.load(w, hh); await prep();
        const g = await ev(`[...document.querySelectorAll('#reg-list .reg-family')].map(f => ({ role: f.getAttribute('role'), name: f.getAttribute('aria-label'), mark: (f.querySelector('.reg-mark') || {}).textContent, marks: f.querySelectorAll('.reg-mark').length, tiles: f.querySelectorAll('.reg-tile').length, hidden: (f.querySelector('.reg-mark') || { getAttribute: () => null }).getAttribute('aria-hidden'), display: getComputedStyle(f).display }))`);
        const fam = x => (x.mark || '').split(' ')[0];
        R['mark' + w] = g.length > 3 && g.every(x => /^\S+ \(\d+\)$/.test(x.mark || '') && x.marks === 1 && +x.mark.match(/\((\d+)\)/)[1] === x.tiles && x.role === 'group' && x.name === `Family ${fam(x)}, ${x.tiles} ${x.tiles === 1 ? 'form' : 'forms'}` && x.hidden === 'true' && x.display === 'contents');
        check(`(b) at ${w} px every family: a mark "75.54 (4)" (aria-hidden) whose number is the count of its tiles, a group named "Family 75.54, 4 forms", no box of its own (display: contents)`, R['mark' + w], JSON.stringify(g.slice(0, 2)));
        const sc = await ev(`(() => { const o = []; for (const f of document.querySelectorAll('#reg-list .reg-family')) { const m = f.querySelector('.reg-mark'), t = f.querySelector('.reg-tile'); if (f.querySelectorAll('.reg-tile').length === 1) o.push([m.getBoundingClientRect().width, t.getBoundingClientRect().width, m.scrollWidth <= m.clientWidth]); } return o; })()`);
        R['single' + w] = sc.length > 0 && sc.every(x => x[0] <= x[1] + 0.5 && x[2]);
        check(`(b) at ${w} px the mark of a single form is not wider than its tile and not cut`, R['single' + w], JSON.stringify(sc.slice(0, 3)));
    }
    // the accessibility tree: a group with its name
    await h.load(1280, 800); await h.send('Accessibility.enable');
    { const t = await h.send('Accessibility.getFullAXTree'); const gs = t.nodes.filter(n => n.role && n.role.value === 'group' && n.name && /^Family \S+, \d+ forms?$/.test(n.name.value));
      R.ax = gs.length > 3; check('(b) the accessibility tree keeps the groups with their names although they have no box (display: contents)', R.ax, gs.length + ' groups, e.g. ' + (gs[0] && gs[0].name.value)); }
    // rows: with subgrid a row is higher only where a family begins
    await h.load(1280, 800); await ev(`regSetState('group', 'rotation'); regSetNet('square', 5, 1)`); await h.idle(); await h.sleep(300); await prep();
    const rowsInfo = async () => ev(`(() => { const rows = __rows(); return rows.map((r, i) => ({ y: r.y, h: r.tiles[0].getBoundingClientRect().height, mark: r.tiles.some(t => t.parentNode.querySelector('.reg-mark')), markH: Math.max(0, ...r.tiles.map(t => { const m = t.parentNode.querySelector('.reg-mark'); return m ? m.getBoundingClientRect().height : 0; })) })); })()`);
    { const r = await rowsInfo(); let ok = r.length > 4, gapNoMark = [], gapMark = [];
      for (let i = 1; i < r.length; i++) { const gap = r[i].y - (r[i - 1].y + r[i - 1].h); (r[i].mark ? gapMark : gapNoMark).push(Math.round(gap * 10) / 10); }
      R.rowsA = ok && gapNoMark.length > 0 && gapMark.length > 0 && gapNoMark.every(g => near(g, 8, 1)) && gapMark.every(g => g > 8 + 10);
      check('(b) subgrid: the gap between two rows is 8 px, and 8 px plus the line of the mark where a family begins in the row', R.rowsA, 'no mark ' + gapNoMark + ' | mark ' + gapMark); }
    // the fallback: the class forced (the CSS follows the class only)
    await ev(`_regNoSub = true; regRender()`); await h.idle(); await h.sleep(200); await prep();
    { const x = await ev(`(() => { const l = document.getElementById('reg-list'); const rows = __rows(); const gaps = []; for (let i = 1; i < rows.length; i++) gaps.push(Math.round((rows[i].y - (rows[i - 1].y + rows[i - 1].tiles[0].getBoundingClientRect().height)) * 10) / 10);
        const chips = [...l.querySelectorAll('.reg-mark')].map(m => { const t = m.parentNode.querySelector('.reg-tile').getBoundingClientRect(), r = m.getBoundingClientRect(); return r.left >= t.left && r.top >= t.top && r.right <= t.right && r.bottom <= t.bottom; });
        return { cls: l.classList.contains('reg-nosub'), gaps, chips, names: [...l.querySelectorAll('.reg-family')].map(f => f.getAttribute('aria-label')).slice(0, 3), marks: [...l.querySelectorAll('.reg-mark')].map(m => m.textContent).slice(0, 3) }; })()`);
      R.nosub = x.cls && x.gaps.length > 3 && x.gaps.every(g => near(g, 8, 1)) && x.chips.length > 3 && x.chips.every(Boolean) && x.names.every(n => /^Family \S+, \d+ forms?$/.test(n)) && x.marks.every(m => /^\S+ \(\d+\)$/.test(m));
      check('(b) fallback (reg-nosub forced): the mark is a chip inside its tile, every row gap is 8 px, groups and marks keep their text', R.nosub, JSON.stringify(x).slice(0, 300)); }
    // ---- (c) the mirror partner: 9*2 rotation forms
    await h.load(1280, 800); await ev(`regSetState('group', 'rotation'); regSetNet('hex', 9, 2)`); await h.idle(); await h.sleep(300);
    { const x = await ev(`(() => { const ts = [...document.querySelectorAll('#reg-list .reg-tile')]; const E = t => _regPageEntries.get(t.getAttribute('data-file')); let pairs = 0, bad = 0, noicon = 0, noname = 0, sameRow = 0, cross = 0;
        ts.forEach((t, i) => { const e = E(t); if (e.h < 0) { const p = ts[i - 1]; const pe = p && E(p); pairs++; if (!pe || pe.h <= 0 || JSON.stringify(pe.key) !== JSON.stringify(e.key)) bad++; if (!t.querySelector('.reg-mirror svg')) noicon++; if (!/, mirror form$/.test(t.getAttribute('aria-label'))) noname++; if (p) { const a = p.getBoundingClientRect(), b = t.getBoundingClientRect(); if (Math.abs(a.top - b.top) < 3 && b.left > a.left) sameRow++; else cross++; } } else if (t.querySelector('.reg-mirror')) bad++; });
        return { n: ts.length, pairs, bad, noicon, noname, sameRow, cross, bays: document.querySelectorAll('.reg-bay, .reg-bay-title').length }; })()`);
      R.mirror = x.pairs > 5 && x.bad === 0 && x.noicon === 0 && x.noname === 0 && x.sameRow > x.cross && x.bays === 0;
      check('(c) 9*2 rotation forms: every mirror form stands right behind its rotation form (same orbit key, DOM and grid; a break of the row is the only exception), has the mirror icon and "mirror form" in its name; no bay titles', R.mirror, JSON.stringify(x)); }
    // ---- (d) (e) (f) (g) (h): 4q1 at 1280
    await h.load(1280, 800); await h.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false }); await prep();
    const rowOf = i => ev(`(() => { const rows = __rows(), t = document.querySelectorAll('#reg-list .reg-tile')[${i}]; const r = rows.findIndex(x => x.tiles.includes(t)); return { r, n: rows.length, idx: rows[r].tiles.indexOf(t), first: [...document.querySelectorAll('#reg-list .reg-tile')].indexOf(rows[r].tiles[0]), len: rows[r].tiles.length }; })()`);
    const barInfo = i => ev(`(() => { const t = document.querySelectorAll('#reg-list .reg-tile')[${i}], bar = document.querySelector('#reg-list .reg-bar'); if (!bar) return null; const rows = __rows(), row = rows.find(x => x.tiles.includes(t)), br = bar.getBoundingClientRect(), tr = t.getBoundingClientRect();
        const rowBottom = Math.max(...row.tiles.map(x => x.getBoundingClientRect().bottom)), next = rows[rows.indexOf(row) + 1], nextTop = next ? next.tiles[0].getBoundingClientRect().top : null;
        return { prev: bar.previousElementSibling === t.parentNode, below: br.top >= rowBottom - 0.5, restAbove: row.tiles.every(x => x.getBoundingClientRect().top < br.top), full: near2(br.width, (() => { const c = getComputedStyle(document.getElementById('reg-list')).gridTemplateColumns.trim().split(/\\s+/).map(parseFloat); return c.reduce((a, b) => a + b, 0) + (c.length - 1) * 8; })()), nextOk: nextTop === null || nextTop >= br.bottom - 0.5, h: br.height, bottom: br.bottom, top: br.top }; function near2(a, b) { return Math.abs(a - b) < 1; } })()`);
    const total = await ev('document.querySelectorAll("#reg-list .reg-tile").length');
    const picks = []; { const rows = await ev(`__rows().map(r => [document.querySelectorAll('#reg-list .reg-tile').length, r.tiles.length])`); let first = 0; const lens = rows.map(x => x[1]); const starts = []; let acc = 0; for (const l of lens) { starts.push(acc); acc += l; } const mid = Math.floor(lens.length / 2); picks.push(['first', starts[0] + 2], ['middle', starts[mid] + 2], ['last', starts[lens.length - 1] + 2]); }
    for (const [label, i] of picks) {
        await h.ev('regSelClear(false)'); await h.sleep(300); await prep();
        await clickTile(i); const b = await barInfo(i);
        R['bar' + label] = !!b && b.prev && b.below && b.restAbove && b.full && b.nextOk;
        check(`(d) the ${label} row: the bar stands in the DOM right behind the selected tile, in the grid below its row (the rest of the row above it), over the full width, the next row after it`, R['bar' + label], JSON.stringify(b));
        const act = await ev(`document.activeElement === document.querySelectorAll('#reg-list .reg-tile')[${i}] || document.activeElement.getAttribute('data-t') === '${i}'`);
        R['focus' + label] = act; check(`(f) the ${label} row: the focus stays on the selected tile (the bar does not take it)`, act);
    }
    // (e) no jump: middle row, a tile above, the tile, a tile below
    { const rows = await ev(`__rows().map(r => r.tiles.length)`); const starts = []; let acc = 0; for (const l of rows) { starts.push(acc); acc += l; } const mid = Math.floor(rows.length / 2), i = starts[mid] + 2, above = starts[mid - 1] + 1, below = starts[mid + 1] + 1;
      const trials = [];
      for (let k = 0; k < 3; k++) {
          await h.ev('regSelClear(false)'); await h.sleep(300); await prep(); await pick(i, 'start'); await h.sleep(200);
          const y0 = await ev('scrollY'), t0 = [await tileTop(above), await tileTop(i), await tileTop(below)];
          await h.click(`#reg-list .reg-tile[data-t="${i}"]`); await h.sleep(600);
          const t1 = [await tileTop(above), await tileTop(i), await tileTop(below)], bh = (await barInfo(i) || {}).h;
          trials.push({ above: t1[0] - t0[0], tile: t1[1] - t0[1], below: t1[2] - t0[2], bh, y: (await ev('scrollY')) - y0 });
      }
      R.nojump = trials.every(x => near(x.above, 0, 1) && near(x.tile, 0, 1) && x.bh > 40 && near(x.below, x.bh + 8, 2));
      check('(e) opening the bar: the tile above and the selected tile stay (+-1 px), the tile below moves by the height of the bar plus 8 px; three trials', R.nojump, JSON.stringify(trials));
      // wandering: select in row 1 of the window, then a tile of a row further down (the bar leaves the old place above the new tile)
      const wtr = []; await h.load(1280, 1400); await prep();   // a tall window: both bars fit, so only the correction (not the reveal) can be seen
      for (let k = 0; k < 3; k++) {
          await h.ev('regSelClear(false)'); await h.sleep(300); await prep();
          const a = starts[3] + 1, c = starts[4] + 3;
          await ev(`{ const t = document.querySelectorAll('#reg-list .reg-tile')[${a}]; scrollTo(0, t.getBoundingClientRect().top + scrollY - 150); }`); await h.sleep(200);
          await h.click(`#reg-list .reg-tile[data-t="${a}"]`); await h.sleep(500);
          const before = await tileTop(c); const yb = await ev('scrollY');
          await h.click(`#reg-list .reg-tile[data-t="${c}"]`); await h.sleep(600);
          const after = await tileTop(c), bi = await barInfo(c);
          wtr.push({ tile: Math.round((after - before) * 10) / 10, dy: (await ev('scrollY')) - yb, prev: bi && bi.prev, below: bi && bi.below });
      }
      R.wander = wtr.every(x => near(x.tile, 0, 1) && x.prev && x.below);
      check('(e) the bar wanders from the row of the first tile to the row of the second: the tile just clicked does not move (+-1 px), the bar stands behind it; three trials', R.wander, JSON.stringify(wtr)); }
    // (f) Tab and Escape
    { await h.ev('regSelClear(false)'); await h.sleep(300); await prep(); const rows = await ev(`__rows().map(r => r.tiles.length)`); const starts = []; let acc = 0; for (const l of rows) { starts.push(acc); acc += l; } const i = starts[2] + 2;
      await clickTile(i); await h.key('Tab'); await h.sleep(150);
      const inBar = await ev(`(() => { const a = document.activeElement; return !!a.closest && !!a.closest('.reg-bar') && a.textContent.trim() === 'Open in Studio'; })()`);
      R.tab = inBar; check('(f) Tab from the selected tile goes to the first control of the bar (Open in Studio)', inBar);
      await h.key('Escape'); await h.sleep(400);
      const esc = await ev(`({ bar: !!document.querySelector('#reg-list .reg-bar'), focus: document.activeElement === document.querySelectorAll('#reg-list .reg-tile')[${i}], pressed: document.querySelectorAll('#reg-list .reg-tile[aria-pressed="true"]').length })`);
      R.esc = !esc.bar && esc.focus && esc.pressed === 0; check('(f) Escape closes the bar, nothing stays selected, the focus is on the tile that was selected', R.esc, JSON.stringify(esc)); }
    // (g) the last row: the bar completely in the window and not under the fixed block (1280 and 375)
    for (const [w, hh] of [[1280, 800], [375, 667]]) {
        await h.load(w, hh); await prep(); const rows = await ev(`__rows().map(r => r.tiles.length)`); const starts = []; let acc = 0; for (const l of rows) { starts.push(acc); acc += l; }
        const i = starts[rows.length - 1]; await ev(`document.querySelectorAll('#reg-list .reg-tile')[${i}].scrollIntoView({ block: 'end' })`); await h.sleep(200);
        await h.click(`#reg-list .reg-tile[data-t="${i}"]`); await h.sleep(700);
        const x = await ev(`(() => { const bar = document.querySelector('#reg-list .reg-bar'), r = bar && bar.getBoundingClientRect(), top = document.getElementById('reg-top'), tb = top.getBoundingClientRect(); const phone = matchMedia('(max-width: 767px)').matches, hd = document.querySelector('.app-header').getBoundingClientRect(), pb = document.getElementById('reg-pagebar').getBoundingClientRect(); const fixedBottom = phone ? pb.bottom : tb.bottom; return { top: r && r.top, bottom: r && r.bottom, inner: innerHeight, fixedBottom }; })()`);
        R['last' + w] = x.top !== null && x.top >= x.fixedBottom - 0.5 && x.bottom <= x.inner + 0.5;
        check(`(g) at ${w} px the bar of the last row is completely in the window and not behind the fixed block`, R['last' + w], JSON.stringify(x));
    }
    // (h) the note has a fixed place
    await h.load(1280, 800); await prep(); await ev(`regSelClear(false)`); await h.sleep(300); await prep();
    { for (const i of [0, 3, 8, 12]) { await clickTile(i); }
      const h1 = (await barInfo(12)).h; await clickTile(15); const bi = await barInfo(12), note = await ev(`document.querySelector('#reg-list .reg-bar-note').textContent`);
      R.note = note === 'At most 4 orbits' && near(bi.h, h1, 0.5); check('(h) the note "At most 4 orbits" appears in the bar without changing its height', R.note, `${h1} -> ${bi && bi.h} "${note}"`); }
    // (h2) task 320b: the line "Same picture in this net:" has a fixed place too: it is in the bar of one orbit and of four, and the bar has the same height
    { const info = () => ev(`(() => { const b = document.querySelector('#reg-list .reg-bar'), d = b && b.querySelector('.reg-bar-dup'); return b ? { h: b.getBoundingClientRect().height, row: !!d, lab: d ? d.querySelector('.reg-bar-dup-label').textContent : null } : null; })()`);
      await ev(`regSelClear(false)`); await h.sleep(300); await prep(); await clickTile(0); const one = await info();
      await clickTile(3); await clickTile(8); await clickTile(12); const four = await info();
      R.dupRow = !!one && !!four && one.row && four.row && one.lab === 'Same picture in this net:' && near(one.h, four.h, 0.5); check('(h2) the line "Same picture in this net:" has a fixed place: it is in the bar of one and of four orbits, the bar does not change its height', R.dupRow, JSON.stringify([one, four])); }
    return R;
}

(async () => {
    const h = await open(ROOT);
    if (!h) { console.log('SKIPPED: no Chrome (set AUFNAHME_CHROME) or no WebSocket in this Node'); process.exit(3); }
    try {
        const R = await scenario(h);
        // ---- sabotage: each rule broken, the matching result must turn false
        const sab = [
            ['the mark of the family removed', 'js', "es.forEach((e, i) => sec.appendChild(_regCell(net, e, rotation, i === 0 ? mark : '')));", "es.forEach((e, i) => sec.appendChild(_regCell(net, e, rotation, '')));", ['mark1280']],
            ['the group without its name', 'js', "sec.setAttribute('aria-label', regFamilyLabel(f) + ', ' + n + (n === 1 ? ' form' : ' forms'));", "", ['mark1280', 'ax']],
            ['the mirror form not behind its rotation form', 'js', "for (const d of f.dreh) { out.push(d); const m = d.h > 0 ? mirror.get(kk(d)) : null;", "for (const d of f.dreh) { out.push(d); const m = null;", ['mirror']],
            ['the bar at the end of the list', 'js', "cell.parentNode.insertBefore(bar, cell.nextSibling || null);", "list.appendChild(bar);", ['barfirst', 'barmiddle']],
            ['no correction of the scroll position', 'js', "if (Math.abs(d) >= 0.5 && typeof window !== 'undefined' && typeof window.scrollTo === 'function') window.scrollTo(window.scrollX || 0, window.scrollY + d);", "", ['wander']],
            ['no scroll into view of the bar', 'js', "if (typeof bar.scrollIntoView === 'function') bar.scrollIntoView({ block: 'nearest' });", "", ['last1280', 'last375']],
            ['the line of the same picture only when there is a class (320b)', 'js', "bar.appendChild(info); bar.appendChild(acts); bar.appendChild(dup); bar.appendChild(note);", "bar.appendChild(info); bar.appendChild(acts); bar.appendChild(note);", ['dupRow']],
            ['the note without a place of its own (no minimum height)', 'html', "min-height: calc(var(--size-base) * var(--lh-caption)); font-size: var(--size-base);", "font-size: var(--size-base);", ['note']],
            ['the bar steals the focus', 'js', "_regKeepTile(() => { dropBar(); _regPlaceBar(bar); });", "_regKeepTile(() => { dropBar(); _regPlaceBar(bar); }); { const a = bar.querySelector('a, button'); if (a) a.focus(); }", ['focusfirst', 'tab']],
            ['no subgrid track (the row has no mark line)', 'html', ".reg-cell { min-width: 0; display: grid; grid-row: span 2; grid-template-rows: subgrid;", ".reg-cell { min-width: 0; display: grid; grid-row: span 2; grid-template-rows: auto auto;", ['rowsA']],
            ['the fallback class is never set', 'js', "list.className = 'reg-list' + (_regNoSub ? ' reg-nosub' : '');", "list.className = 'reg-list';", ['nosub']],
            ['the chip not inside the tile (fallback)', 'html', ".reg-nosub .reg-mark { position: absolute; left: 6px; top: 6px;", ".reg-nosub .reg-mark { position: absolute; left: 6px; top: -20px;", ['nosub']],
        ];
        quiet = true;
        for (const [name, kind, from, to, keys] of sab) {
            const src = kind === 'js' ? JS : HTML;
            const cnt = src.split(from).length - 1;
            if (cnt !== 1) { quiet = false; check(`sabotage "${name}": the marker occurs ${cnt} times (must be exactly 1)`, false); quiet = true; continue; }
            if (kind === 'js') h.over.js = JS.replace(from, to); else h.over.html = HTML.replace(from, to);
            let S; try { S = await scenario(h); } catch (e) { S = { error: String(e) }; }
            h.over.js = null; h.over.html = null;
            const red = keys.some(k => S[k] === false || S[k] === undefined);
            quiet = false; check(`sabotage "${name}" turns the suite red`, red, keys.map(k => k + '=' + S[k]).join(' ')); quiet = true;
        }
        quiet = false;
        // a browser that anchors the scroll position by itself (overflow-anchor left on): the correction must leave nothing to do, so nothing moves twice
        h.over.html = HTML.split('overflow-anchor: none;').join('');
        quiet = true; { const S = await scenario(h); h.over.html = null; quiet = false;
          check('(e) with the browser anchoring by itself (overflow-anchor on): opening and wandering still keep the tile in place (the correction does only the difference, never back and forth)', S.nojump === true && S.wander === true, 'nojump=' + S.nojump + ' wander=' + S.wander); }
        console.log(`\n${checks} checks, ${failures} failed`);
    } finally { await h.close(); }
    process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
