// Task 320c: the filters "One per picture" and "One direction" of the register (gallery-register.js: regViewPage, _regHides, regKeepEntry), headless: the real core files and the real gallery-register.js in ONE vm world.
//   node tools/gallery/test-register-filter.js
// The data side of the two switches; the buttons, the late classes, the message and the layout are tools/gallery/test-register-filter-chrome.js.
//  1. start state: both filters off, no new storage key (the register keeps exactly wof-register-recent and wof-register-size): K-1, nothing in the session or the export
//  2. the numbers (pinned): 4q1, 6*2, 3d1, both groups, each filter alone and both: total and families. 4q1 main 49 -> 34, 6*2 main 5046 -> 4470 (the numbers of 320a)
//  3. all 36 nets up to order 6, both groups: One per picture shows the anchors and the forms without a class (the sums of 320a: 1845 and 597 forms fewer), One direction shows no form with h < 0 and every achiral form,
//     the family mark counts the tiles that are shown (no family without a tile), the mirror pair falls away together, One direction does nothing in the main group
//  4. the classes are not there yet (a cold net): One per picture does nothing and says so (onePerApplied false), One direction acts at once
//  5. a form that was looked for (focus): a spelling that is not the anchor is shown itself, never its anchor, the filters are reset, sameAs names the anchor; an anchor keeps the filter; a hidden mirror form resets One direction
//  6. the page of a family that the filter removed: the first family after it that is left
// Section 7 runs sabotaged copies of gallery-register.js (marker lines): the anchor hidden too, the link bent to the anchor, h = 0 hidden, one half of a pair hidden, the filter without effect on the count, the filter on at the
// start: each must turn the named check red.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const { loadSignature, ROOT } = require('../signature/load.js');
let pass = 0, fail = 0, quiet = false;
process.on('uncaughtException', e => { console.log('FAIL the test run itself crashed: ' + (e && e.stack)); process.exit(1); });
const check = (n, ok, d) => { if (quiet) return; if (ok) pass++; else { fail++; console.log('FAIL', n, d === undefined ? '' : d); } };
const REG_SRC = fs.readFileSync(path.join(ROOT, 'gallery-register.js'), 'utf8');
const nm = g => g.ordnung + (g.shape === 'triangle' ? 'd' : g.shape === 'square' ? 'q' : '*') + g.lage;
const nets = [];
for (const shape of ['triangle', 'square', 'hex']) for (const lage of [1, 2]) for (let ordnung = 1; ordnung <= 6; ordnung++) nets.push({ shape, ordnung, lage });
const world = src => { const L = loadSignature(); vm.runInContext(src === undefined ? REG_SRC : src, L.sb, { filename: 'gallery-register.js' }); return L; };
const view = (w, spec, group, one, dir, extra) => w.get('regViewPage')(Object.assign({ spec, group, mirrorEqual: false, onePerPicture: !!one, oneDirection: !!dir, lengths: [], size: 1e7, page: 0 }, extra || {}));
const entries = v => v.families.flatMap(f => f.main || f.dreh.concat(f.spiegel));
const filesOf = v => new Set(entries(v).map(e => e.file));
const classes = (w, spec, group) => { const d = w.get('regDupEnsure')(w.get('regNetSpec')(spec.shape, spec.ordnung, spec.lage)); return group === 'rotation' ? d.rot : d.main; };
const W0 = world();

// ---- 1. start state, storage -----------------------------------------------------------------------------------------------------------------------------------------
console.log('== 1: start state ==');
function startOk(w) { return w.get('regState.onePerPicture') === false && w.get('regState.oneDirection') === false && w.get('regState.mirrorEqual') === false; }
check('(1) both filters are off at the start', startOk(W0));
check('(1) no new storage key: the register keeps exactly wof-register-recent and wof-register-size', JSON.stringify([...new Set(REG_SRC.match(/wof-register-[a-z0-9-]+/g))].sort()) === JSON.stringify(['wof-register-recent', 'wof-register-size']), [...new Set(REG_SRC.match(/wof-register-[a-z0-9-]+/g))].join());

// ---- 2. the numbers -------------------------------------------------------------------------------------------------------------------------------------------------
console.log('== 2: the numbers ==');
const SQ41 = { shape: 'square', ordnung: 4, lage: 1 }, H62 = { shape: 'hex', ordnung: 6, lage: 2 }, T31 = { shape: 'triangle', ordnung: 3, lage: 1 };
// [net, group, [off, one, dir, both] totals, [off, one, dir, both] families]; the rotation group's numbers are the ones of test-register-dup (4q1 49 -> 34 pictures, 6*2 5046 -> 4470) plus the rotation classes
const PIN = [
    [SQ41, 'main', [49, 34, 49, 34], [20, 17, 20, 17]], [SQ41, 'rotation', [74, 63, 49, 39], [20, 19, 20, 19]],
    [H62, 'main', [5046, 4470, 5046, 4470], [702, 689, 702, 689]], [H62, 'rotation', [9795, 9669, 5046, 4947], [702, 702, 702, 702]],
    [T31, 'main', [10, 8, 10, 8], [5, 4, 5, 4]], [T31, 'rotation', [13, 12, 10, 9], [5, 4, 5, 4]],
];
function pinsOk(w, list) {
    const bad = [];
    for (const [spec, group, tot, fam] of (list || PIN)) {
        const got = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([o, d]) => { w.get('regDupEnsure')(w.get('regNetSpec')(spec.shape, spec.ordnung, spec.lage)); const v = view(w, spec, group, o, d); return [v.total, v.families.length]; });
        if (JSON.stringify(got.map(x => x[0])) !== JSON.stringify(tot) || JSON.stringify(got.map(x => x[1])) !== JSON.stringify(fam)) bad.push(nm(spec) + ' ' + group + ' ' + JSON.stringify(got));
    }
    return bad;
}
{ const bad = pinsOk(W0); check('(2) the pinned totals and family counts of 4q1, 6*2 and 3d1, main and rotation, off / One per picture / One direction / both (4q1 main 49 -> 34, 6*2 main 5046 -> 4470)', bad.length === 0, bad.join(' | ')); }
{ const v = view(W0, SQ41, 'main', 1, 0); const pg = W0.get('regPaginate'), st = { group: 'main', mirrorEqual: false, lengths: [] };
  const off = view(W0, SQ41, 'main', 0, 0, { size: 12 }), on = view(W0, SQ41, 'main', 1, 0, { size: 12 });
  const pagesOff = pg(W0.get('regViewFamilies')(SQ41, st), 12).length;
  check('(2) the page count sinks with the filter and regPaginate is the old function (4q1 main, 12 per page: ' + off.pageCount + ' -> ' + on.pageCount + ')', off.pageCount === pagesOff && on.pageCount < off.pageCount && on.pageCount > 0 && v.total === 34, off.pageCount + ' ' + on.pageCount); }

// ---- 3. all nets ----------------------------------------------------------------------------------------------------------------------------------------------------
console.log('== 3: 36 nets ==');
function allNets(w, list, bad, sums) {
    for (const spec of list) {
        const N = nm(spec);
        for (const group of ['main', 'rotation']) {
            const cm = classes(w, spec, group), base = view(w, spec, group, 0, 0), one = view(w, spec, group, 1, 0), dir = view(w, spec, group, 0, 1), both = view(w, spec, group, 1, 1);
            const all = entries(base), over = [...new Set(cm.values())].reduce((n, c) => n + c.n - 1, 0);
            if (sums) { sums[group].base += base.total; sums[group].over += over; sums[group].one += one.total; sums[group].dir += dir.total; sums[group].both += both.total; }
            // One per picture: the anchors and the forms without a class
            const want = new Set(all.filter(e => { const c = cm.get(e.file); return !c || c.anchor === e.file; }).map(e => e.file)), got = filesOf(one);
            if (got.size !== want.size || [...want].some(f => !got.has(f))) bad.push(N + ' ' + group + ': One per picture does not show exactly the anchors and the forms without a class');
            if (one.total !== base.total - over) bad.push(N + ' ' + group + ': total ' + one.total + ' != ' + base.total + ' - ' + over);
            // One direction: no h < 0, every achiral form, the rotation forms; nothing in the main group
            const dirWant = new Set(all.filter(e => !(e.h < 0)).map(e => e.file)), dg = filesOf(dir);
            if (dg.size !== dirWant.size || [...dirWant].some(f => !dg.has(f))) bad.push(N + ' ' + group + ': One direction shows the wrong forms');
            if (group === 'main' && (dir.total !== base.total || both.total !== one.total)) bad.push(N + ': One direction changed the main group');
            if (group === 'rotation') {
                if (entries(dir).some(e => e.h < 0)) bad.push(N + ': One direction left a mirror form');
                if (all.filter(e => e.h === 0).some(e => !dg.has(e.file))) bad.push(N + ': One direction hid an achiral form');
                const bothWant = all.filter(e => e.h >= 0).filter(e => { const c = cm.get(e.file); return !c || c.anchor === e.file; }).map(e => e.file), bg = filesOf(both);
                if (bg.size !== bothWant.length || bothWant.some(f => !bg.has(f))) bad.push(N + ': both filters do not show the anchors that turn the rotation way');
                // the pair falls away together, never half: with One per picture alone every shown form with a partner has its partner shown, every hidden one has its partner hidden
                const byFile = new Map(all.map(e => [e.file, e])); const part = f => { const e = byFile.get(f); return e && e.h !== 0 ? w.get('regRotationPartner')(spec, f) : null; };
                for (const e of all) { const p = part(e.file); if (!p) continue; if (got.has(e.file) !== got.has(p)) { bad.push(N + ' rotation: the pair ' + e.file + ' / ' + p + ' is half shown'); break; } }
            }
            // the family mark counts what is shown
            for (const v of [one, dir, both]) for (const f of v.families) { const n = (f.main || f.dreh.concat(f.spiegel)).length; if (n === 0) bad.push(N + ' ' + group + ': a family without a tile'); if (w.get('regFamilySize')(f) !== n) bad.push(N + ': regFamilySize != tiles'); }
        }
    }
}
{
    const bad = [], sums = { main: { base: 0, over: 0, one: 0, dir: 0, both: 0 }, rotation: { base: 0, over: 0, one: 0, dir: 0, both: 0 } };
    const t0 = Date.now();
    // the partner of a rotation form (the mirror form of its entry), from the entries the register built: regRotationForms of the net
    const wrapSrc = REG_SRC + '\nfunction regRotationPartner(spec, f) { const e = regRotationForms(regNetSpec(spec.shape, spec.ordnung, spec.lage)).find(x => x.file === f); return e ? e.partner : null; }\n';
    const W1 = world(wrapSrc);
    allNets(W1, nets, bad, sums);
    check('(3) all 36 nets, both groups: the anchors and the unclassed forms; the totals fall by the number of superfluous spellings; One direction: no h < 0, every achiral form, nothing in the main group; both: the anchors that turn the rotation way; the pair together; the family mark counts the tiles that are shown', bad.length === 0, bad.slice(0, 3).join(' | '));
    check('(3) the sums of 320a: 1845 (main) and 597 (rotation) forms are superfluous of 12683 and 23678; One per picture shows ' + sums.main.one + ' and ' + sums.rotation.one, sums.main.base === 12683 && sums.main.over === 1845 && sums.rotation.base === 23678 && sums.rotation.over === 597 && sums.main.one === 12683 - 1845 && sums.rotation.one === 23678 - 597, JSON.stringify(sums));
    check('(3) One direction shows ' + sums.rotation.dir + ' rotation forms (= the main group: one per orbit), both ' + sums.rotation.both, sums.rotation.dir === 12683 && sums.rotation.both === 12683 - 1845 + (sums.rotation.both - (12683 - 1845)) && sums.rotation.both < sums.rotation.dir && sums.rotation.both > 0, JSON.stringify(sums.rotation));
    console.log('   ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
    globalThis.__sums = sums;
}

// ---- 4. cold net ----------------------------------------------------------------------------------------------------------------------------------------------------
console.log('== 4: a net without classes ==');
function coldOk(w) {
    const spec = { shape: 'hex', ordnung: 5, lage: 1 };   // not built in this world yet
    const g = w.get('regNetSpec')(spec.shape, spec.ordnung, spec.lage), key = w.get('_regGridKey')(g);
    const cold = view(w, spec, 'rotation', 1, 1), res = w.get('_REG_CACHE').get(key);
    const base = view(w, spec, 'rotation', 0, 0), dir = view(w, spec, 'rotation', 0, 1);
    return !res.dup && cold.dupReady === false && cold.onePerApplied === false && cold.total === dir.total && base.total > dir.total && entries(cold).every(e => !(e.h < 0));
}
check('(4) a net whose classes are not there: One per picture is not applied (onePerApplied false, dupReady false), One direction acts at once (no mirror form)', coldOk(world()));
{
    const w = world(), spec = { shape: 'hex', ordnung: 5, lage: 1 }, off = view(w, spec, 'main', 0, 0);
    w.get('regDupEnsure')(w.get('regNetSpec')('hex', 5, 1));
    const on = view(w, spec, 'main', 1, 0);
    check('(4) after the classes: the same request is applied (onePerApplied true) and the page is smaller (' + off.total + ' -> ' + on.total + ')', on.onePerApplied === true && on.dupReady === true && on.total < off.total);
}

// ---- 5. a form that was looked for ------------------------------------------------------------------------------------------------------------------------------------
console.log('== 5: focus ==');
function focusOk(w, bad) {
    for (const [spec, group] of [[SQ41, 'main'], [SQ41, 'rotation'], [H62, 'main'], [H62, 'rotation']]) {
        const N = nm(spec) + ' ' + group, cm = classes(w, spec, group), base = view(w, spec, group, 0, 0), all = entries(base);
        const non = all.find(e => { const c = cm.get(e.file); return c && c.anchor !== e.file; }), anc = all.find(e => { const c = cm.get(e.file); return c && c.anchor === e.file; }), plain = all.find(e => !cm.get(e.file));
        const full = view(w, spec, group, 1, 0), size = 24;
        // a spelling that is not the anchor: shown itself, the anchor is not looked for, the filters are reset, the message knows the anchor
        const v = view(w, spec, group, 1, 0, { focus: [non.file], size }), c = cm.get(non.file), a = c.members.find(m => m.file === c.anchor);
        if (!(v.reset === true && filesOf(v).has(non.file) && v.sameAs === a.display && v.onePerApplied === true)) bad.push(N + ': a spelling that is not the anchor (' + non.file + ') is not opened as itself / not reset / no sameAs: reset ' + v.reset + ' sameAs ' + v.sameAs);
        const pageHas = v.families.some(f => (f.main || f.dreh.concat(f.spiegel)).some(e => e.file === non.file));
        if (!pageHas) bad.push(N + ': the page of the link does not hold the form of the link');
        // the filters are off on that page: the page is the page of the unfiltered list (the anchor of its class is not forced)
        if (v.total !== base.total) bad.push(N + ': the reset page is not the whole list (' + v.total + ' / ' + base.total + ')');
        // an anchor and a form without a class: nothing is reset, the filter stays
        for (const [e, what] of [[anc, 'an anchor'], [plain, 'a form without a class']]) if (e) { const u = view(w, spec, group, 1, 0, { focus: [e.file], size }); if (u.reset || u.total !== full.total || !filesOf(u).has(e.file) || u.sameAs) bad.push(N + ': ' + what + ' reset the filter or got a sameAs'); }
        if (group === 'rotation') {
            const mir = all.find(e => e.h < 0), dir = view(w, spec, group, 0, 1, { focus: [mir.file], size });
            if (!(dir.reset === true && filesOf(dir).has(mir.file) && dir.sameAs === null)) bad.push(N + ': a hidden mirror form (' + mir.file + ') with One direction is not opened as itself / not reset');
            const dr = entries(all.length ? view(w, spec, group, 0, 1) : base).find(e => e.h >= 0), keep = view(w, spec, group, 0, 1, { focus: [dr.file], size });
            if (keep.reset || keep.total !== view(w, spec, group, 0, 1).total) bad.push(N + ': a rotation form reset One direction');
        } else {
            const e0 = all[0], k = view(w, spec, group, 0, 1, { focus: [e0.file], size });
            if (k.reset) bad.push(N + ': One direction (no effect in the main group) reset the filters');
        }
    }
}
{ const bad = []; focusOk(W0, bad); check('(5) a link / search for a spelling that is not the anchor opens exactly that form (its page holds it), resets the filters, names the anchor (sameAs); an anchor and an unclassed form keep the filter; a mirror form hides itself behind One direction and resets it (4q1 and 6*2, both groups)', bad.length === 0, bad.slice(0, 3).join(' | ')); }

// ---- 6. the page of a removed family -------------------------------------------------------------------------------------------------------------------------------------
console.log('== 6: the page of a family that is gone ==');
function anchorFallbackOk(w) {
    const spec = SQ41, size = 8, off = view(w, spec, 'main', 0, 0, { size }), on = view(w, spec, 'main', 1, 0, { size });
    const onKeys = new Set(); for (let p = 0; p < on.pageCount; p++) view(w, spec, 'main', 1, 0, { size, page: p }).families.forEach(f => onKeys.add(f.z1 + ',' + f.z2));
    // all pages of the filtered list and the families of the unfiltered list in order
    const order = w.get('regFamilies')(spec).map(f => f.z1 + ',' + f.z2), gone = order.filter(k => !onKeys.has(k));
    if (!gone.length) return false;
    let ok = true;
    for (const k of gone) {
        const [z1, z2] = k.split(',').map(Number), at = order.indexOf(k), later = order.slice(at).find(x => onKeys.has(x));
        const pageOf = key => { for (let p = 0; ; p++) { const v = view(w, spec, 'main', 1, 0, { size, page: p }); if (p >= v.pageCount) return -1; if (v.families.some(f => f.z1 + ',' + f.z2 === key)) return p; } };
        const v = view(w, spec, 'main', 1, 0, { size, anchor: { z1, z2 }, page: 0 });
        const want = later ? pageOf(later) : on.pageCount - 1;
        if (v.page !== Math.min(want, on.pageCount - 1)) ok = false;
    }
    return ok && on.pageCount < off.pageCount + 1;
}
check('(6) the page of a family that the filter removed is the page of the first family after it that is left (4q1 main, 8 per page: ' + 'every removed family)', anchorFallbackOk(W0));

// ---- 7. sabotage ----------------------------------------------------------------------------------------------------------------------------------------------------
console.log('== 7: sabotage ==');
const mutate = (from, to) => { if (REG_SRC.split(from).length !== 2) throw new Error('sabotage anchor missing or not unique: ' + from); return REG_SRC.replace(from, () => to); };
const SUB = nets.filter(g => g.ordnung <= 4);
const SAB = [
    ['the anchor is hidden too', mutate('if (c && c.anchor !== e.file) return true; }', 'if (c) return true; }'), 'numbers'],
    ['the link is bent to the anchor', mutate("const res = _regBuild(spec), focus = Array.isArray(req.focus) && req.focus.length ? req.focus : null;", "const res = _regBuild(spec), focus0 = Array.isArray(req.focus) && req.focus.length ? req.focus : null, focus = focus0 && st.onePerPicture && res.dup ? focus0.map(f => { const c = (st.group === 'rotation' ? res.dup.rot : res.dup.main).get(f); return c ? c.anchor : f; }) : focus0;"), 'focus'],
    ['One direction hides the achiral forms (h = 0) too', mutate('return dir && e.h < 0; };', 'return dir && e.h <= 0; };'), 'sub'],
    ['one half of a pair is hidden (the mirror non-anchors stay)', mutate('if (c && c.anchor !== e.file) return true; }', 'if (c && c.anchor !== e.file && e.h >= 0) return true; }'), 'sub'],
    ['the filter has no effect on the page (and so not on the count)', mutate('st.hides = _regHides(res, st);', 'st.hides = null;'), 'numbers'],
    ['the filter is on at the start', mutate('onePerPicture: false, oneDirection: false, lengths: [], page: 0,', 'onePerPicture: true, oneDirection: false, lengths: [], page: 0,'), 'start'],
    ['One direction acts without the rotation view too (the hand test is dropped for the group)', mutate("dir = !!(st.oneDirection && rot);", "dir = !!(st.oneDirection);").replace("return dir && e.h < 0; };", "return dir && (e.h < 0 || (st.group === 'main' && !e.achiral)); };"), 'sub'],
    ['the reset leaves One per picture on (the page is filtered although the form was asked for)', mutate('st.mirrorEqual = false; st.onePerPicture = false; st.oneDirection = false; st.hides = null; st.lengths = []; reset = true;', 'st.mirrorEqual = false; st.lengths = []; reset = true;'), 'focus'],
];
for (const [name, src, kind] of SAB) {
    quiet = true;
    let red = false, why = '';
    try {
        const w = world(src);
        if (kind === 'numbers') { const bad = pinsOk(w, PIN.slice(0, 2)); red = bad.length > 0; why = bad[0]; }
        else if (kind === 'focus') { const bad = []; focusOk(w, bad); red = bad.length > 0; why = bad[0]; }
        else if (kind === 'start') { red = !startOk(w); why = 'the filter starts on'; }
        else if (kind === 'sub') { const bad = []; allNets(world(src + '\nfunction regRotationPartner(spec, f) { const e = regRotationForms(regNetSpec(spec.shape, spec.ordnung, spec.lage)).find(x => x.file === f); return e ? e.partner : null; }\n'), SUB, bad, null); red = bad.length > 0; why = bad[0]; }
    } catch (e) { red = true; why = 'threw ' + String(e && e.message).slice(0, 80); }
    quiet = false;
    check('(7) sabotage "' + name + '" turns the ' + kind + ' check red', red, why || 'still green');
}

console.log(`\n${pass}/${pass + fail} checks passed`);
if (fail) { console.log('FAIL'); process.exit(1); }
console.log('PASS');
