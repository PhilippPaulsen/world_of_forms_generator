// Task 320a (P6b, data only): the classes of the same picture in one net (gallery-register.js: _regDupSteps, regDupAnchor, the `dup` of the page DTO), headless: the real core files, core/signature.js and the real
// gallery-register.js in ONE vm world.
//   node tools/gallery/test-register-dup.js
// Nothing of this is visible yet (320b: mark and bar, 320c: filter); the checks are about the data.
//  1. the classes of the fast key are the classes of sigFingerprint (the cut of the whole orbit, core/signature.js) in all 36 nets up to order 6, both groups; _regDupBetween = _sigBetween
//  2. the numbers: 814 classes / 2659 forms / 1845 superfluous (main group), 336 / 933 / 597 (rotation), 4q1: 11 classes (26 forms, 34 pictures), 6*2: 177 / 60 classes, 6*2 shows 4470 pictures
//  3. every class spans at least two families, no class mixes the hands (Drehling h >= 0 / Spiegeling h < 0) or achiral and chiral, the classes are closed under the mirror, the anchor of the mirror class is the mirror of the anchor
//  4. the anchor: the first member in the order of the register, the one shortest line (unique, measured with the table of the test itself), one object per class, the rule is only in regDupAnchor (REG_DUP_ANCHOR)
//  5. the page DTO: `dup` { n, anchor, others } exactly on the members of a class and nowhere else, the rest of the DTO unchanged (keys), a net without a class has no `dup`
//  6. the class step is the last step of _regBuildSteps and gives the browser back (a yield every REG_DUP_CHUNK entries); the underscore fields _pts and _zahl of getLineKeyTable() (a Map id -> {x, y} and a Map id -> number)
// Section 7 runs sabotaged copies of gallery-register.js (marker lines): the hand left out of the key, no pieces cut, the pair of the wrong hand, the anchor the last member, _zahl renamed, the class step in one piece:
// each must turn the named check red.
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
const T = () => Number(process.hrtime.bigint()) / 1e6;

function world(src) {
    const L = loadSignature();
    vm.runInContext(src === undefined ? REG_SRC : src, L.sb, { filename: 'gallery-register.js' });
    return L;
}
const W0 = world();   // the real register: the reference (sigFingerprint and the partition of the old core are never sabotaged)
const g0 = n => W0.get(n);
const part = (list, keyOf) => { const by = new Map(); for (const e of list) { const k = keyOf(e); if (!by.has(k)) by.set(k, []); by.get(k).push(e.file); } return [...by.values()].filter(c => c.length > 1).map(c => c.slice().sort().join(',')).sort().join(';'); };
// the truth: the classes of sigFingerprint, per net and group (computed once; a sabotage changes gallery-register.js only)
const TRUTH = new Map();
function truth(grid) {
    const k = nm(grid);
    if (TRUTH.has(k)) return TRUTH.get(k);
    const fp = g0('sigFingerprint'), fk = g0('sigFormFromKeys'), fr = g0('sigFormFromRotationLines');
    const t = { main: part(g0('regMainForms')(grid), e => fp(fk(grid, [e.key])).fingerprint), rot: part(g0('regRotationForms')(grid), e => fp(fr(grid, [{ key: e.key, h: e.h }])).fingerprint) };
    TRUTH.set(k, t);
    return t;
}
// the classes the register made, as the same string: build in a world (the real one or a sabotaged copy)
function classesOf(w, grid, group) {
    const res = w.get('_regBuild')(grid), map = group === 'rot' ? res.dup.rot : res.dup.main;
    return [...new Set(map.values())].map(c => c.members.map(m => m.file).sort().join(',')).sort().join(';');
}
const fams = (w, grid) => w.get('regFamilies')(grid);
const famKey = e => e.family.z1 + ',' + e.family.z2;

// ---- 1. the same classes as sigFingerprint, all nets ------------------------------------------------------------------------------------------------------------------
function samePartition(w, list, bad) {
    for (const grid of list) {
        const t = truth(grid), N = nm(grid);
        for (const group of ['main', 'rot']) {
            let got;
            try { got = classesOf(w, grid, group); } catch (e) { bad.push(N + ' ' + group + ' build: ' + String(e && e.message).slice(0, 100)); continue; }
            if (got !== t[group]) bad.push(N + ' ' + group + ' classes differ from sigFingerprint');
        }
    }
}
console.log('== 1: classes = sigFingerprint, 36 nets, both groups ==');
{
    const t0 = T(), bad = [];
    samePartition(W0, nets, bad);
    check('(1) the fast key makes the classes of sigFingerprint in all 36 nets up to order 6 (main and rotation)', bad.length === 0, bad.slice(0, 4).join(' | '));
    console.log('   ' + ((T() - t0) / 1000).toFixed(1) + ' s');
}
{   // _regDupBetween = _sigBetween (the ids of the nodes between the ends), on every representative pair of three nets
    let bad = 0, n = 0;
    for (const grid of [{ shape: 'square', ordnung: 4, lage: 1 }, { shape: 'hex', ordnung: 3, lage: 2 }, { shape: 'triangle', ordnung: 5, lage: 1 }]) {
        const table = g0('getLineKeyTable')(grid), P = table._pts, nodes = [...P.entries()], pts = [...P.values()], idOf = new Map([...P.entries()].map(([id, p]) => [p, id]));
        for (const e of table.entries) for (const [a, b] of e.pairs) {
            n++;
            const mine = g0('_regDupBetween')(nodes, P, a, b).join(','), core = g0('_sigBetween')(P.get(a), P.get(b), pts).map(p => idOf.get(p)).join(',');
            if (mine !== core) bad++;
        }
    }
    check('(1) _regDupBetween gives the pieces of _sigBetween (core/signature.js) for ' + n + ' pairs', bad === 0 && n > 500, bad + ' of ' + n);
}

// ---- 2. the numbers ------------------------------------------------------------------------------------------------------------------------------------------------------
console.log('== 2: numbers ==');
function stats(w, grid, group) {
    const res = w.get('_regBuild')(grid), map = group === 'rot' ? res.dup.rot : res.dup.main, cls = new Set(map.values());
    return { classes: cls.size, forms: map.size, extra: [...cls].reduce((n, c) => n + c.n - 1, 0), total: (group === 'rot' ? res.rot : res.main).length };
}
{
    const S = { main: { c: 0, f: 0, x: 0 }, rot: { c: 0, f: 0, x: 0 } }, by = {};
    for (const grid of nets) for (const group of ['main', 'rot']) { const s = stats(W0, grid, group); S[group].c += s.classes; S[group].f += s.forms; S[group].x += s.extra; by[nm(grid) + group] = s; }
    check('(2) main group: 814 classes, 2659 forms in classes, 1845 superfluous', S.main.c === 814 && S.main.f === 2659 && S.main.x === 1845, JSON.stringify(S.main));
    check('(2) rotation group: 336 classes, 933 forms in classes, 597 superfluous', S.rot.c === 336 && S.rot.f === 933 && S.rot.x === 597, JSON.stringify(S.rot));
    const q = by['4q1main'], h = by['6*2main'], hr = by['6*2rot'];
    check('(2) 4q1: 11 classes, 26 forms in classes, 49 forms = 34 pictures', q.classes === 11 && q.forms === 26 && q.total === 49 && q.total - q.extra === 34, JSON.stringify(q));
    check('(2) 6*2: 177 classes (main) and 60 (rotation), 5046 forms = 4470 pictures', h.classes === 177 && hr.classes === 60 && h.total === 5046 && h.total - h.extra === 4470, JSON.stringify({ h, hr }));
    check('(2) a net without a class: 1d1 has none, 1d2 neither', stats(W0, { shape: 'triangle', ordnung: 1, lage: 1 }, 'main').classes === 0 && stats(W0, { shape: 'triangle', ordnung: 1, lage: 2 }, 'rot').classes === 0);
}

// ---- 3. families, hands, mirror ------------------------------------------------------------------------------------------------------------------------------------
console.log('== 3: families, hand, mirror ==');
{
    const bad = [];
    for (const grid of nets) {
        const N = nm(grid), res = g0('_regBuild')(grid);
        for (const group of ['main', 'rot']) {
            const map = group === 'rot' ? res.dup.rot : res.dup.main, cls = [...new Set(map.values())];
            for (const c of cls) {
                if (new Set(c.members.map(famKey)).size < 2) bad.push(N + group + ' a class inside one family ' + c.members[0].file);
                if (c.members.length !== c.n || c.n < 2) bad.push(N + group + ' n');
                if (group === 'rot') {
                    if (new Set(c.members.map(m => m.h >= 0)).size !== 1) bad.push(N + ' class mixes Drehling and Spiegeling ' + c.members[0].file);
                    if (new Set(c.members.map(m => m.achiral)).size !== 1) bad.push(N + ' class mixes achiral and chiral ' + c.members[0].file);
                    if (c.members[0].achiral) continue;
                    const mirror = map.get(c.members[0].partner);   // the class of the mirror image: the partners of all members, nothing else
                    const want = c.members.map(m => m.partner).sort().join(','), have = mirror ? mirror.members.map(m => m.file).sort().join(',') : '';
                    if (want !== have) bad.push(N + ' not closed under the mirror ' + c.members[0].file);
                    else if (mirror.anchor !== res.rot.find(e => e.file === c.anchor).partner) bad.push(N + ' the anchor of the mirror class is not the mirror of the anchor ' + c.anchor);
                }
            }
        }
    }
    check('(3) every class spans two or more families; none mixes Drehling/Spiegeling or achiral/chiral; the classes are closed under the mirror (anchor = mirror of anchor)', bad.length === 0, bad.slice(0, 4).join(' | '));
}

// ---- 4. the anchor ------------------------------------------------------------------------------------------------------------------------------------------------------
console.log('== 4: anchor ==');
function anchorBad(w, list) {
    const bad = [];
    for (const grid of list) {
        const N = nm(grid), res = w.get('_regBuild')(grid), table = w.get('getLineKeyTable')(grid), P = table._pts;
        const len = e => { const [a, b] = table.byToken.get(w.get('formatLineKey')(e.key)).pairs[0]; return Math.hypot(P.get(a).x - P.get(b).x, P.get(a).y - P.get(b).y); };
        const order = { main: [], rot: [] };
        for (const f of fams(w, grid)) { order.main.push(...f.main); }
        for (const f of fams(w, grid)) order.rot.push(...f.drehlinge);
        for (const f of fams(w, grid)) order.rot.push(...f.spiegelinge);
        for (const group of ['main', 'rot']) {
            const map = group === 'rot' ? res.dup.rot : res.dup.main, pos = new Map(order[group].map((e, i) => [e.file, i]));
            for (const c of new Set(map.values())) {
                const first = c.members.reduce((a, b) => pos.get(a.file) < pos.get(b.file) ? a : b), L = c.members.map(len), min = Math.min(...L);
                if (c.members.some((m, i) => i && pos.get(c.members[i - 1].file) > pos.get(m.file))) bad.push(N + group + ' members not in the order of the register ' + c.members[0].file);
                if (L.filter(l => Math.abs(l - min) < 1e-9).length !== 1) bad.push(N + group + ' the shortest line is not unique ' + c.members[0].file);
                if (c.anchor !== first.file) bad.push(N + group + ' anchor ' + c.anchor + ' is not the first member ' + first.file);
                if (c.anchor !== c.members[L.indexOf(min)].file) bad.push(N + group + ' anchor ' + c.anchor + ' is not the shortest line');
                for (const m of c.members) if (map.get(m.file) !== c) bad.push(N + group + ' a member points to another class object ' + m.file);
            }
        }
    }
    return bad;
}
{
    const bad = anchorBad(W0, nets);
    check('(4) in every class of every net up to order 6 the anchor is the first member of the register, the one shortest line (unique), the same object for all members', bad.length === 0, bad.slice(0, 4).join(' | '));
    check('(4) the rule is one constant and one function: REG_DUP_ANCHOR = "shortest", regDupAnchor picks the shortest and the first on a tie', g0('REG_DUP_ANCHOR') === 'shortest' && g0('regDupAnchor')(['a', 'b', 'c'], e => ({ a: 2, b: 1, c: 1 })[e]) === 'b' && g0('regDupAnchor')(['a', 'b'], e => ({ a: 1, b: 2 })[e]) === 'a');
    check('(4) regDupAnchor knows no other rule (it throws, never guesses)', (() => { const w = world(REG_SRC.replace("const REG_DUP_ANCHOR = 'shortest';", "const REG_DUP_ANCHOR = 'decomposed';")); try { w.get('regDupAnchor')(['a'], () => 1); return false; } catch (e) { return /unknown anchor rule/.test(e.message); } })());
}

// ---- 5. the page DTO ----------------------------------------------------------------------------------------------------------------------------------------------------
console.log('== 5: page DTO ==');
{
    const bad = [], KEYS = 'achiral,conns,display,file,h,key,length';
    for (const [spec, group] of [[{ shape: 'square', ordnung: 4, lage: 1 }, 'main'], [{ shape: 'square', ordnung: 4, lage: 1 }, 'rotation'], [{ shape: 'hex', ordnung: 3, lage: 2 }, 'rotation'], [{ shape: 'triangle', ordnung: 1, lage: 1 }, 'main']]) {
        const grid = g0('regNetSpec')(spec.shape, spec.ordnung, spec.lage), res = g0('_regBuild')(grid), map = group === 'rotation' ? res.dup.rot : res.dup.main;
        const view = g0('regViewPage')({ spec: grid, group, size: 100000, page: 0 });
        const dtos = view.families.flatMap(f => f.main || f.dreh.concat(f.spiegel));
        if (dtos.length !== (group === 'rotation' ? res.rot : res.main).length) bad.push('count ' + group);
        for (const d of dtos) {
            const c = map.get(d.file), keys = Object.keys(d).filter(k => k !== 'dup').sort().join(',');
            if (keys !== KEYS) bad.push('DTO keys ' + keys);
            if (!c) { if ('dup' in d) bad.push('dup on a single ' + d.file); continue; }
            const want = JSON.stringify({ n: c.n, anchor: c.anchor, others: c.members.map(m => m.file).filter(f => f !== d.file) });
            if (JSON.stringify(d.dup) !== want) bad.push('dup of ' + d.file + ' ' + JSON.stringify(d.dup));
            if (!d.dup.others.every(f => typeof f === 'string') || d.dup.others.length !== d.dup.n - 1 || d.dup.others.indexOf(d.file) >= 0) bad.push('others of ' + d.file);
        }
        if (dtos.filter(d => d.dup).length !== map.size) bad.push('members with dup ' + group + ' ' + spec.ordnung);
        if (JSON.stringify(JSON.parse(JSON.stringify(view))) !== JSON.stringify(view)) bad.push('the page is not plain data');
    }
    check('(5) the page carries dup { n, anchor, others } for the members of a class and for nobody else; the rest of every DTO has its keys as before; the page is plain data', bad.length === 0, bad.slice(0, 4).join(' | '));
    const g = g0('regNetSpec')('triangle', 1, 1);
    check('(5) 1d1 (no class): no entry has a dup', g0('regViewPage')({ spec: g, group: 'main', size: 100, page: 0 }).families.every(f => f.main.every(d => !('dup' in d))));
}

// ---- 6. the step ---------------------------------------------------------------------------------------------------------------------------------------------------------
console.log('== 6: the step, the fields of the table ==');
function steps(w, grid) {
    const it = w.get('_regBuildSteps')(grid), seq = [];
    let r = it.next();
    while (!r.done) { seq.push(r.value); r = it.next(); }
    return { seq, res: r.value };
}
{
    const grid = { shape: 'hex', ordnung: 6, lage: 2 };
    const s = steps(W0, grid), n = s.res.main.length + s.res.rot.length, dupSteps = s.seq.filter(x => x === 'dup').length;
    check('(6) the class step is the LAST step of _regBuildSteps: the last yields are all "dup", at least one every ' + g0('REG_DUP_CHUNK') + ' entries (6*2: ' + dupSteps + ' of ' + Math.floor(n / g0('REG_DUP_CHUNK')) + ')', s.seq[s.seq.length - 1] === 'dup' && s.seq.slice(s.seq.indexOf('dup')).every(x => x === 'dup') && dupSteps >= Math.floor(n / g0('REG_DUP_CHUNK')) - 1 && dupSteps >= 20, s.seq.slice(-3).join());
    check('(6) the result of the steps = _regBuild (same classes), main/rot/families untouched', Object.keys(s.res).sort().join() === 'dup,families,main,rot' && s.res.dup.main.size > 0);
    const table = g0('getLineKeyTable')({ shape: 'square', ordnung: 3, lage: 1 }), P = table._pts, Z = table._zahl;
    check('(6) getLineKeyTable()._pts is a Map id -> { x, y } and ._zahl a Map id -> number with the same ids (REG_PTS, REG_ZAHL)', P instanceof Map && Z instanceof Map && P.size > 0 && Z.size === P.size && [...Z.entries()].every(([id, z]) => typeof z === 'number' && P.has(id)) && [...P.values()].every(p => typeof p.x === 'number' && typeof p.y === 'number'));
    const evict = world(), gk = { shape: 'square', ordnung: 4, lage: 1 };
    evict.get('_regBuild')(gk); evict.get('_regEvict')(evict.get('_regGridKey')(gk));
    check('(6) the classes leave with the net: nothing of them stays after _regEvict (they hang on the result of _regBuild only)', evict.get('regCacheStats')().reg === 0);
}

// ---- 7. sabotage ----------------------------------------------------------------------------------------------------------------------------------------------------------
console.log('== 7: sabotage ==');
const mutate = (from, to) => { if (REG_SRC.split(from).length !== 2) throw new Error('sabotage anchor missing or not unique: ' + from); return REG_SRC.replace(from, () => to); };
const SUB = nets.filter(g => g.ordnung <= 4);   // the nets of the sabotage run: all of order 1..4 (both hands occur, every shape and position)
const SAB = [
    ['the hand left out of the piece key (rotation)', mutate("if (rotation && !c.table.byToken.get(t).spiegelgleich) h = rotationHandedness(c.shape, c.P.get(u), c.P.get(v), c.Z.get(u), c.Z.get(v));   // REG_DUP_HAND", 'void 0;'), 'partition'],
    ['no piece cut (the key is the token of the representative alone)', mutate('_regDupBetween(c.nodes, c.P, pr[0], pr[1])', '[]'), 'partition'],
    ['the representative pair of no particular hand (pairs[0])', mutate('if (!rotation || e.h === 0) pr = te.pairs[0];', 'if (true) pr = te.pairs[0];'), 'partition'],
    ['the anchor is the last member', mutate('    return best;\n}\n// the pieces of the segment', '    return members[members.length - 1];\n}\n// the pieces of the segment'), 'anchor'],
    ['the anchor is the longest line', mutate('if (l < bl - 1e-9) { best = m; bl = l; } }   // REG_DUP_SHORTEST', 'if (l > bl + 1e-9) { best = m; bl = l; } }'), 'anchor'],
    ['_zahl renamed (a table without the field the hand needs)', mutate('Z = table._zahl;   // REG_PTS', 'Z = table._zahlen;   // REG_PTS'), 'build'],
    ['the class step in one piece (no yield)', mutate("if (++n % REG_DUP_CHUNK === 0) yield 'dup';", ''), 'step'],
    ['the dup of a class in the DTO is missing', mutate('    if (dup) d.dup = dup;', ''), 'dto'],
    ['the classes of the main group in the rotation group', mutate('return { main: m, rot: r };', 'return { main: m, rot: m };'), 'partition'],
];
for (const [name, src, kind] of SAB) {
    quiet = true;
    let red = false, why = '';
    try {
        const w = world(src);
        if (kind === 'partition') { const bad = []; samePartition(w, SUB, bad); red = bad.length > 0; why = bad[0]; }
        else if (kind === 'anchor') { const bad = anchorBad(w, SUB); red = bad.length > 0; why = bad[0]; }
        else if (kind === 'build') { try { w.get('_regBuild')({ shape: 'square', ordnung: 3, lage: 1 }); } catch (e) { red = /_zahl is missing/.test(e.message); why = e.message; } }
        else if (kind === 'step') { const grid = { shape: 'hex', ordnung: 6, lage: 2 }, s = steps(w, grid); red = s.seq.filter(x => x === 'dup').length < 20; why = s.seq.filter(x => x === 'dup').length + ' dup steps'; }
        else if (kind === 'dto') { const grid = w.get('regNetSpec')('square', 4, 1), v = w.get('regViewPage')({ spec: grid, group: 'main', size: 1000, page: 0 }); red = !v.families.some(f => f.main.some(d => d.dup)); why = 'no dup in the page'; }
    } catch (e) { red = true; why = 'threw ' + String(e && e.message).slice(0, 80); }
    quiet = false;
    check('(7) sabotage "' + name + '" turns the ' + kind + ' check red', red, why || 'still green');
}

console.log(`\n${pass}/${pass + fail} checks passed`);
if (fail) { console.log('FAIL'); process.exit(1); }
console.log('PASS');
