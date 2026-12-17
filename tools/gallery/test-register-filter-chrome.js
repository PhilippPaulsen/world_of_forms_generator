// tools/gallery/test-register-filter-chrome.js - task 320c: the switches "One per picture" and "One direction" in the control row (real Chrome, real clicks).
//   node tools/gallery/test-register-filter-chrome.js
// All waits are for the page's own state (data-dup, aria-busy), never for a fixed time. The data (numbers, pairs, focus) are in test-register-filter.js.
//  1. start: both off (aria-pressed false), a click filters (4q1 main: the count at the title 49 -> 34, the family marks count the tiles that are shown, the anchors keep "≡ n"), nothing is stored, a second click brings the list back
//  2. before the classes (a net that is not computed yet): the switch is aria-disabled with its reason, a click does nothing; pressed beforehand it stays pressed and, when the classes arrive, the page is drawn ONCE more
//     (same page, same scroll position, the count falls)
//  3. a link / search / recently entry for a spelling that is not the anchor opens exactly that tile (the hit mark), the filter goes off, the message says "Found … (same picture as …)"; also when the classes come later
//  4. One direction (4q1 rotation): no mirror form, the achiral forms stay, 74 -> 49; with One per picture 39; the pair of One per picture alone is never half shown
//  5. main <-> rotation with One direction pressed: in the main group aria-disabled "Only in rotational forms." and no effect, back in the rotation group it acts again; a mirror form that is looked for resets it ("Found …" without a picture)
//  6. the control row: 1280 one line, 768 and 375 wrap by group (no group split), nothing wider than the window at 375, both switches visible and 36 px
// Sabotage: copies of gallery.html / gallery-register.js are served in place of the real ones; each must turn the named part red. Without Chrome: "SKIPPED", exit 3.
const fs = require('fs'), path = require('path');
const { open } = require('./reg-cdp.cjs');
const ROOT = path.join(__dirname, '..', '..');
const HTML = fs.readFileSync(path.join(ROOT, 'gallery.html'), 'utf8'), JS = fs.readFileSync(path.join(ROOT, 'gallery-register.js'), 'utf8');
let checks = 0, failures = 0, quiet = false;
const check = (name, ok, detail) => { if (quiet) return; checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + String(detail).slice(0, 240) + ']' : ''}`); };

async function scenario(h, parts) {
    const R = {}, ev = h.ev, sleep = h.sleep;
    const want = n => !parts || parts.includes(n);
    const waitFor = async (expr, ms) => { for (let i = 0; i < (ms || 30000) / 25; i++) { if (await ev(expr)) return true; await sleep(25); } return false; };
    const ready = () => waitFor(`document.getElementById('reg-list').getAttribute('data-dup') === 'ready' && document.getElementById('reg-list').getAttribute('aria-busy') === 'false' && !!document.querySelector('#reg-list .reg-tile')`);
    const fresh = async (w, hh, q) => { await h.load(w, hh, q); await ev('localStorage.clear()'); await h.load(w, hh, q); await ready(); };
    const B = id => `document.getElementById('${id}')`;
    const st = id => ev(`(() => { const b = ${B(id)}; return { p: b.getAttribute('aria-pressed'), d: b.getAttribute('aria-disabled'), t: b.title, a: b.getAttribute('aria-label') }; })()`);
    const count = () => ev(`document.getElementById('reg-count').textContent`);
    const tiles = () => ev(`[...document.querySelectorAll('#reg-list .reg-tile')].map(b => b.getAttribute('data-file'))`);
    const keys = () => ev(`JSON.stringify(Object.keys(localStorage).sort())`);
    const classes = () => ev(`new Promise(r => _regCall('dup', [_regShown.spec, _regShown.group, [..._regPageEntries.keys()]], null, m => r(m.map)))`);
    const settle = async () => { await sleep(60); await ready(); };
    // a whole list of a net and group as the register builds it (the unfiltered files, in register order, with their classes), for the picks of the tests
    const whole = (shape, o, l, group) => ev(`(() => { const g = regNetSpec(${JSON.stringify(shape)}, ${o}, ${l}), d = regDupEnsure(g), cm = ${group === 'rotation'} ? d.rot : d.main, all = ${group === 'rotation'} ? regRotationForms(g) : regMainForms(g);
        const non = all.find(e => { const c = cm.get(e.file); return c && c.anchor !== e.file; }), c = cm.get(non.file), a = c.members.find(m => m.file === c.anchor);
        return { non: non.file, nonDisplay: non.display, anchor: a.file, anchorDisplay: a.display, mir: (all.find(e => e.h < 0) || {}).file, total: all.length }; })()`);

    // ---- 1
    if (want(1)) {
        await fresh(1280, 900);
        const k0 = await keys(), s0 = [await st('reg-one-toggle'), await st('reg-dir-toggle')], c0 = await count();
        await h.click('#reg-one-toggle'); await settle();
        const s1 = await st('reg-one-toggle'), c1 = await count(), k1 = await keys();
        const fam = await ev(`[...document.querySelectorAll('#reg-list .reg-family')].every(f => { const n = f.querySelectorAll('.reg-tile').length, m = f.querySelector('.reg-mark'); return n > 0 && m && m.textContent.endsWith('(' + n + ')') && f.getAttribute('aria-label').endsWith(', ' + n + (n === 1 ? ' form' : ' forms')); }) && document.querySelectorAll('#reg-list .reg-family').length`);
        const P = await classes(), marks = await ev(`[...document.querySelectorAll('#reg-list .reg-dup')].map(m => m.textContent)`), files = await tiles();
        const anchorsOnly = Object.keys(P).every(f => P[f].anchor === f) && marks.length === Object.keys(P).length && marks.every(t => /^≡ \d+$/.test(t));
        const live = await ev(`document.getElementById('reg-live').textContent`);
        await h.click('#reg-one-toggle'); await settle();
        const c2 = await count(), s2 = await st('reg-one-toggle');
        R.p1 = s0[0].p === 'false' && s0[1].p === 'false' && s0[0].d === null && c0 === '49 forms' && s1.p === 'true' && c1 === '34 forms' && fam === 17 && files.length === 34 && anchorsOnly && k1 === k0 && c2 === '49 forms' && s2.p === 'false' && /34 forms/.test(live);
        check('(1) 4q1 main: both switches off at the start; One per picture: ' + c0 + ' -> ' + c1 + ', 17 families whose mark and name count the tiles shown, the ' + marks.length + ' anchors keep "≡ n", the count is said, nothing stored (' + k1 + '), a second click: ' + c2, R.p1, JSON.stringify({ s0, s1, fam, files: files.length, anchorsOnly, k0, k1, live }));
    }

    // ---- 2
    if (want(2)) {
        await fresh(1280, 900);
        await ev(`window.__draws = 0; { const o = _regDraw; _regDraw = function (...a) { window.__draws++; return o.apply(this, a); }; }`);
        await ev(`regSetNet('hex', 8, 2)`); await waitFor(`_regShown && _regShown.spec.ordnung === 8 && document.getElementById('reg-list').getAttribute('aria-busy') === 'false' && !!document.querySelector('#reg-list .reg-tile')`);
        const cold = await ev(`document.getElementById('reg-list').getAttribute('data-dup')`), a = await st('reg-one-toggle');
        await h.click('#reg-one-toggle'); await sleep(30);
        const a2 = await st('reg-one-toggle'), pend = await ev(`document.getElementById('reg-list').getAttribute('data-dup')`);
        await ready();
        const b = await st('reg-one-toggle'), plain = await count();   // nothing pressed: the whole list
        // pressed before: switch off the cold net's flag by changing the net, press when ready, then a cold net with the switch pressed
        await h.click('#reg-one-toggle'); await settle();
        const pressedCount = await count();
        await ev(`window.scrollTo(0, 400)`); await sleep(100);
        await ev(`regSetNet('hex', 7, 2)`); await waitFor(`_regShown && _regShown.spec.ordnung === 7 && document.getElementById('reg-list').getAttribute('aria-busy') === 'false' && !!document.querySelector('#reg-list .reg-tile')`);
        const d0 = await ev(`window.__draws`);   // the draws of the new net are counted from here: the late one is the only one that may follow
        const mid = await ev(`({ dup: document.getElementById('reg-list').getAttribute('data-dup'), c: document.getElementById('reg-count').textContent, tot: _regShown.total, applied: _regShown.onePerApplied })`);
        const s7 = await st('reg-one-toggle');
        await ready();
        const draws = (await ev(`window.__draws`)) - d0, after = await ev(`({ c: document.getElementById('reg-count').textContent, tot: _regShown.total, applied: _regShown.onePerApplied, page: _regShown.page })`), s7b = await st('reg-one-toggle');
        const off = await ev(`regViewPage({ spec: _regShown.spec, group: 'main', mirrorEqual: false, onePerPicture: false, oneDirection: false, lengths: [], size: 1e7, page: 0 }).total`);
        R.p2 = cold === 'pending' && a.d === 'true' && /Comparing the pictures/.test(a.t) && a2.p === 'false' && pend === 'pending' && b.d === null && s7.p === 'true' && s7.d === 'true' && mid.dup === 'pending' && mid.applied === false && mid.tot === off && s7b.p === 'true' && s7b.d === null && after.applied === true && after.tot < off && draws === 1 && after.page === 0;
        check('(2) a net without classes (8*2 cold): the switch is aria-disabled "' + a.t + '", a click does nothing; pressed, 7*2 first draws the whole list (' + mid.tot + ', pending, disabled but pressed), then ONCE more with the filter (' + after.tot + ', ' + draws + ' draw), the switch is free again', R.p2, JSON.stringify({ cold, a, a2, mid, s7, after, draws, off }));
    }

    // ---- 3
    if (want(3)) {
        await fresh(1280, 900);
        const W = await whole('square', 4, 1, 'main');
        await h.click('#reg-one-toggle'); await settle();
        const hidden = !(await tiles()).includes(W.non);
        await ev(`regSearch(${JSON.stringify(W.non)})`); await waitFor(`!!document.querySelector('#reg-list .reg-hit')`); await settle();
        const hit = await ev(`(() => { const t = document.querySelector('#reg-list .reg-hit'); return t ? t.getAttribute('data-file') : null; })()`), s = await st('reg-one-toggle');
        const msg = await ev(`document.getElementById('reg-msg').textContent`), cnt = await count(), has = (await tiles()).includes(W.anchor);
        // a link: a new load with the hash (the filter is not stored, so it starts off; the tile is the one of the link, not the anchor)
        await h.load(1280, 900, '?link=1#' + W.non); await ready();
        const hit2 = await ev(`(() => { const t = document.querySelector('#reg-list .reg-hit'); return t ? t.getAttribute('data-file') : null; })()`);
        // the classes come later: pressed, a search into a cold net
        await fresh(1280, 900);
        const W8 = await whole('hex', 8, 2, 'main');
        await h.click('#reg-one-toggle'); await settle();
        await ev(`regSearch(${JSON.stringify(W8.non)})`);
        await waitFor(`!!document.querySelector('#reg-list .reg-hit') && document.getElementById('reg-list').getAttribute('data-dup') === 'ready'`); await settle();
        const hit3 = await ev(`(() => { const t = document.querySelector('#reg-list .reg-hit'); return t ? t.getAttribute('data-file') : null; })()`), s3 = await st('reg-one-toggle');
        await waitFor(`/same picture as/.test(document.getElementById('reg-msg').textContent)`, 8000);
        const msg3 = await ev(`document.getElementById('reg-msg').textContent`);
        R.p3 = hidden && hit === W.non && s.p === 'false' && msg === 'Found ' + W.nonDisplay + ' (same picture as ' + W.anchorDisplay + ')' && cnt === '49 forms' && hit2 === W.non && hit3 === W8.non && s3.p === 'false' && msg3 === 'Found ' + W8.nonDisplay + ' (same picture as ' + W8.anchorDisplay + ')';
        check('(3) 4q1: with One per picture on, the spelling ' + W.non + ' is hidden; a search opens exactly it (hit mark, not its anchor ' + W.anchor + '), the switch goes off, the whole list is back (' + cnt + '), message "' + msg + '"; a link #' + W.non + ' opens it too; a search into a cold 8*2 with the switch on: the classes come, the tile stays, the switch is off, "' + msg3 + '"', R.p3, JSON.stringify({ hidden, hit, s, hit2, hit3, s3, has }));
    }

    // ---- 4
    if (want(4)) {
        await fresh(1280, 900);
        await ev(`regSetState('group', 'rotation')`); await settle();
        const c0 = await count(), n0 = await ev(`document.querySelectorAll('#reg-list .reg-tile-mirror').length`);
        await h.click('#reg-dir-toggle'); await settle();
        const c1 = await count(), n1 = await ev(`document.querySelectorAll('#reg-list .reg-tile-mirror').length`), sd = await st('reg-dir-toggle');
        const achiral = await ev(`(() => { const e = [..._regPageEntries.values()].filter(x => x.h === 0).map(x => x.file); const t = new Set([...document.querySelectorAll('#reg-list .reg-tile')].map(b => b.getAttribute('data-file'))); return e.length > 0 && e.every(f => t.has(f)); })()`);
        await h.click('#reg-one-toggle'); await settle();
        const c2 = await count();
        await h.click('#reg-dir-toggle'); await settle();   // One per picture alone
        const c3 = await count(), pair = await ev(`(() => { const part = new Map(regRotationForms(_regShown.spec).map(e => [e.file, e.partner])); const t = new Set([...document.querySelectorAll('#reg-list .reg-tile')].map(b => b.getAttribute('data-file')));
            let bad = 0, mirrors = document.querySelectorAll('#reg-list .reg-tile-mirror').length; for (const f of t) { const p = part.get(f); if (p && p !== f && !t.has(p)) bad++; } return { bad, mirrors, tiles: t.size }; })()`);
        R.p4 = c0 === '74 forms' && n0 > 0 && c1 === '49 forms' && n1 === 0 && sd.p === 'true' && achiral && c2 === '39 forms' && c3 === '63 forms' && pair.bad === 0 && pair.mirrors > 0;
        check('(4) 4q1 rotation: ' + c0 + ' (' + n0 + ' mirror tiles); One direction ' + c1 + ', no mirror tile, the achiral forms stay; with One per picture ' + c2 + '; One per picture alone ' + c3 + ' with ' + pair.mirrors + ' mirror tiles and no pair half shown', R.p4, JSON.stringify({ c0, n0, c1, n1, achiral, c2, c3, pair }));
    }

    // ---- 5
    if (want(5)) {
        await fresh(1280, 900);
        await ev(`regSetState('group', 'rotation')`); await settle();
        await h.click('#reg-dir-toggle'); await settle();
        const r1 = await count();
        await ev(`regSetState('group', 'main')`); await settle();
        const m = await st('reg-dir-toggle'), cm = await count();
        await h.click('#reg-dir-toggle'); await sleep(80);
        const m2 = await st('reg-dir-toggle'), cm2 = await count();
        await ev(`regSetState('group', 'rotation')`); await settle();
        const r2 = await st('reg-dir-toggle'), cr = await count(), nm = await ev(`document.querySelectorAll('#reg-list .reg-tile-mirror').length`);
        const W = await whole('square', 4, 1, 'rotation');
        await ev(`regSearch(${JSON.stringify(W.mir)})`); await waitFor(`!!document.querySelector('#reg-list .reg-hit')`); await settle();
        const hit = await ev(`(() => { const t = document.querySelector('#reg-list .reg-hit'); return t ? [t.getAttribute('data-file'), t.classList.contains('reg-tile-mirror')] : null; })()`), s = await st('reg-dir-toggle'), msg = await ev(`document.getElementById('reg-msg').textContent`), cf = await count();
        R.p5 = r1 === '49 forms' && m.p === 'true' && m.d === 'true' && /Only in rotational forms/.test(m.t) && cm === '49 forms' && m2.p === 'true' && cm2 === cm && r2.d === null && r2.p === 'true' && cr === '49 forms' && nm === 0
            && hit && hit[0] === W.mir && hit[1] === true && s.p === 'false' && /^Found /.test(msg) && !/same picture/.test(msg) && cf === '74 forms';
        check('(5) One direction pressed in rotation (' + r1 + '): in the main group aria-disabled "' + m.t + '", still pressed, a click changes nothing; back in rotation it acts again (' + cr + ', no mirror tile); a search for the mirror form ' + W.mir + ' opens it, resets the switch (' + cf + '), "' + msg + '"', R.p5, JSON.stringify({ m, m2, cm, cm2, r2, cr, nm, hit, s, msg }));
    }

    // ---- 6
    if (want(6)) {
        const rows = () => ev(`(() => { const g = [...document.querySelectorAll('.reg-ctl, .reg-pagebar')].map(e => { const r = e.getBoundingClientRect(); return { id: e.id, t: Math.round(r.top), h: Math.round(r.height), kids: [...e.querySelectorAll('.icon-btn, input')].filter(k => k.offsetParent).map(k => Math.round(k.getBoundingClientRect().top)) }; });
            const bt = ['reg-one-toggle', 'reg-dir-toggle'].map(i => { const r = document.getElementById(i).getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), in: !!document.getElementById('reg-filters').contains(document.getElementById(i)) }; });
            return { g, bt, sw: document.documentElement.scrollWidth, iw: innerWidth }; })()`);
        const oneLine = g => g.every(x => Math.abs(x.t - g[0].t) <= 1), unbroken = g => g.every(x => x.h >= 30 && Math.max(...x.kids) - Math.min(...x.kids) <= 12);
        const out = {};
        for (const w of [1280, 768, 375]) { await fresh(w, 800); out[w] = await rows(); }
        const ok = w => unbroken(out[w].g) && out[w].sw <= out[w].iw && out[w].bt.every(b => b.w === 36 && b.in && b.l >= 0 && b.r <= out[w].iw);
        R.p6 = ok(1280) && oneLine(out[1280].g) && ok(768) && !oneLine(out[768].g) && ok(375) && !oneLine(out[375].g);
        check('(6) the control row: 1280 one line, 768 and 375 wrap by group (' + [768, 375].map(w => new Set(out[w].g.map(x => x.t)).size + ' lines at ' + w).join(', ') + '), no group split, nothing wider than the window (375: ' + out[375].sw + ' / ' + out[375].iw + '), both switches 36 px wide inside the filter group', R.p6, JSON.stringify([out[768].g.map(x => x.t), out[375].g.map(x => x.t), out[375].bt]));
    }
    return R;
}

const SAB = [
    ['the filter is on at the start', 'js', ["onePerPicture: false, oneDirection: false, lengths: [], page: 0, mesh: false", "onePerPicture: true, oneDirection: false, lengths: [], page: 0, mesh: false"], [1]],
    ['the switch is without effect on the page and the count', 'js', ["onePerPicture: regState.onePerPicture, oneDirection: regState.oneDirection, lengths:", "onePerPicture: false, oneDirection: regState.oneDirection, lengths:"], [1]],
    ['the anchor is hidden too', 'js', ["if (c && c.anchor !== e.file) return true; }", "if (c) return true; }"], [1, 3]],
    ['the link is bent to the anchor', 'js', ["const res = _regBuild(spec), focus = Array.isArray(req.focus) && req.focus.length ? req.focus : null;", "const res = _regBuild(spec), focus0 = Array.isArray(req.focus) && req.focus.length ? req.focus : null, focus = focus0 && st.onePerPicture && res.dup ? focus0.map(f => { const c = (st.group === 'rotation' ? res.dup.rot : res.dup.main).get(f); return c ? c.anchor : f; }) : focus0;"], [3]],
    ['the filter stays on after a search for a hidden spelling', 'js', ["if (v.reset) { regState.mirrorEqual = false; regState.onePerPicture = false; regState.oneDirection = false; regState.lengths = []; }", "if (v.reset) { regState.mirrorEqual = false; regState.oneDirection = false; regState.lengths = []; }"], [3]],
    ['the page is not drawn again when the classes arrive', 'js', ["if (regState.onePerPicture && !v.onePerApplied) {", "if (false) {"], [2]],
    ['the switch is not blocked before the classes (no aria-disabled)', 'js', ["_regBlock(one, _regDupState === 'ready' ? null : _regDupState === 'off' ? REG_ONE_OFF : REG_ONE_WAIT);", "_regBlock(one, null);"], [2]],
    ['One direction acts in the main group too (not blocked there)', 'js', ["_regBlock(dir, regState.group === 'rotation' ? null : REG_DIR_MAIN);", "_regBlock(dir, null);"], [5]],
    ['One direction hides the achiral forms', 'js', ["return dir && e.h < 0; };", "return dir && e.h <= 0; };"], [4]],
    ['one half of a pair is hidden', 'js', ["if (c && c.anchor !== e.file) return true; }", "if (c && c.anchor !== e.file && e.h >= 0) return true; }"], [4]],
    ['a mirror form that was looked for does not reset One direction', 'js', ["regState.onePerPicture = false; regState.oneDirection = false; regState.lengths = []; }", "regState.onePerPicture = false; regState.lengths = []; }"], [5]],
    ['the message without the picture', 'js', ["const t = base + (name ? ' (same picture as ' + name + ')' : '');", "const t = base;"], [3]],
    ['the switches in one group (the row does not wrap by group)', 'html', ['<div id="reg-ctl-view" class="reg-ctl" role="group" aria-label="View">', '<div id="reg-ctl-view" style="display: contents" class="reg-ctl" role="group" aria-label="View">'], [6]],
];

(async () => {
    const h = await open(ROOT);
    if (!h) { console.log('SKIPPED: no Chrome'); process.exit(3); }
    try {
        await scenario(h, process.env.PARTS ? process.env.PARTS.split(',').map(Number) : undefined);
        for (const [name, kind, [from, to], parts] of (process.env.NOSAB ? [] : SAB.filter(x => !process.env.SABN || x[0].includes(process.env.SABN)))) {
            const src = kind === 'js' ? JS : HTML;
            if (src.split(from).length !== 2) { check('sabotage "' + name + '": the anchor is missing or not unique', false, from.slice(0, 60)); continue; }
            h.over.html = kind === 'html' ? HTML.replace(from, () => to) : null; h.over.js = kind === 'js' ? JS.replace(from, () => to) : null;
            quiet = true;
            let r;
            try { r = await scenario(h, parts); } catch (e) { r = null; }
            quiet = false;
            const red = r === null || parts.some(p => !r['p' + p]);
            check('sabotage "' + name + '" turns part ' + parts.join(' / ') + ' red', red, r === null ? 'the run threw' : parts.map(p => p + ':' + r['p' + p]).join(' '));
        }
        h.over.html = null; h.over.js = null;
    } finally { await h.close(); }
    console.log(`\n${checks - failures}/${checks} checks passed`);
    if (failures) { console.log('FAIL'); process.exit(1); }
    console.log('PASS');
})().catch(e => { console.log('FAIL the test run itself crashed: ' + (e && e.stack)); process.exit(1); });
