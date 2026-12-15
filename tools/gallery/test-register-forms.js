// Task 303 (P1b): the data part of the register view (gallery-register.js), headless: the real core files, core/signature.js and the real gallery-register.js in ONE vm world.
//   node tools/gallery/test-register-forms.js
// Round trips for all 36 nets (shape x order 1..6 x lage 1/2), counts = sigFormCounts, mirror pairs, families as a partition, the length classes (2 804 / 5 227 / 4 652),
// the numbers of 4q2, the gate (a spy on sigParseFile: nothing over the studio limit reaches it) and the form of getLineKeyTable()._pts (an underscore field the lengths read).
// Section 8 runs sabotaged copies of gallery-register.js (marker lines): h turned over, one family left out, the gate cut out, _pts renamed, the old thresholds, a form in two groups, equal lengths in two groups: each must turn the checks red.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const { loadSignature, ROOT } = require('../signature/load.js');
let pass = 0, fail = 0;
process.on('uncaughtException', e => { console.log('FAIL the test run itself crashed: ' + (e && e.stack)); process.exit(1); });
const check = (n, ok, d) => { if (ok) pass++; else { fail++; console.log('FAIL', n, d === undefined ? '' : d); } };
const REG_SRC = fs.readFileSync(path.join(ROOT, 'gallery-register.js'), 'utf8');

const BIG = ['99q1_4s_21a', '399q1_4s_21a', '20s2_6s_2', '16s2_6s_2'];
// one world: core + signature (tools/signature/load.js) + the register source (the real one or a mutated copy)
function world(src) {
    const L = loadSignature(), calls = [];
    vm.runInContext(src === undefined ? REG_SRC : src, L.sb, { filename: 'gallery-register.js' });
    const real = L.sb.sigParseFile;
    L.sb.sigParseFile = name => { calls.push(name); return BIG.some(b => String(name).indexOf(b) === 0) ? { ok: false, reason: 'spy' } : real(name); };   // the spy: a text over the limit is answered by the spy itself (a missing gate shows as a counted call, never as a frozen test)
    return { L, calls, g: n => L.get(n), api: { main: g => L.get('regMainForms')(g), rot: g => L.get('regRotationForms')(g), fam: g => L.get('regFamilies')(g), gate: t => L.get('regGate')(t), parse: t => L.get('regParse')(t) }, real };
}
const nets = [];
for (const shape of ['triangle', 'square', 'hex']) for (const lage of [1, 2]) for (let ordnung = 1; ordnung <= 6; ordnung++) nets.push({ shape, ordnung, lage });
const nm = g => g.ordnung + (g.shape === 'triangle' ? 'd' : g.shape === 'square' ? 'q' : '*') + g.lage;

// the checks of ONE net; returns a string of problems ('' = green) and adds to tally
function netChecks(w, grid, tally) {
    const bad = [], sig = n => w.g(n);
    const counts = sig('sigFormCounts')(grid), main = w.api.main(grid), rot = w.api.rot(grid), fams = w.api.fam(grid), N = nm(grid);
    const parse = w.real;   // the real parser: the spy counts only what regParse sends
    if (main.length !== counts.keys) bad.push(N + ' main count ' + main.length + ' != ' + counts.keys);
    if (rot.length !== counts.rotationForms) bad.push(N + ' rotation count ' + rot.length + ' != ' + counts.rotationForms);
    if (main.filter(e => e.achiral).length !== counts.achiral) bad.push(N + ' achiral count');
    if (new Set(main.map(e => e.file)).size !== main.length || new Set(rot.map(e => e.file)).size !== rot.length) bad.push(N + ' duplicate file name');
    for (const e of main.concat(rot)) if (e.file.split('_').slice(2).some(t => t.length > w.g('REG_TOKEN_MAX'))) bad.push(N + ' a token of ' + e.file + ' is longer than REG_TOKEN_MAX');
    for (const e of main) {
        const p = parse(e.file);
        if (!p.ok || p.form.file !== e.file || p.kind !== 'main' || p.form.display !== e.display) bad.push(N + ' main round trip ' + e.file);
        if (e.partner !== e.file || e.h !== 0) bad.push(N + ' main partner/h ' + e.file);
        tally.len[e.length] = (tally.len[e.length] || 0) + 1;
    }
    bad.push(...thirdsChecks(w, grid, main, rot, tally));
    const byFile = new Map(rot.map(e => [e.file, e]));
    for (const e of rot) {
        const p = parse(e.file);
        if (!p.ok || p.form.file !== e.file || p.kind !== 'rotation') { bad.push(N + ' rotation round trip ' + e.file); continue; }
        if (p.form.lines.length !== 1 || p.form.lines[0].h !== e.h) bad.push(N + ' h of ' + e.file + ' is ' + e.h + ', the form says ' + p.form.lines[0].h);
        if (e.achiral !== (e.h === 0)) bad.push(N + ' achiral/h ' + e.file);
        const q = byFile.get(e.partner);
        if (!q) { bad.push(N + ' partner missing ' + e.file); continue; }
        if (q.partner !== e.file) bad.push(N + ' partner of partner ' + e.file);
        if (e.achiral ? e.partner !== e.file : (e.partner === e.file || q.h !== -e.h || !w.g('sigIsMirrorPair')(e.file, e.partner))) bad.push(N + ' mirror pair ' + e.file);
        if (q.family.z1 !== e.family.z1 || q.family.z2 !== e.family.z2 || q.length !== e.length) bad.push(N + ' pair differs in family/length ' + e.file);
    }
    // families: a partition of both sets, ordered by (z1, z2), the compartments by hand
    const seenM = new Set(), seenR = new Set();
    let prev = null;
    for (const f of fams) {
        if (prev && !(prev.z1 < f.z1 || (prev.z1 === f.z1 && prev.z2 < f.z2))) bad.push(N + ' families not strictly ordered at ' + f.z1 + ',' + f.z2);
        prev = f;
        for (const e of f.main) { if (seenM.has(e.file)) bad.push(N + ' main twice ' + e.file); seenM.add(e.file); if (e.family.z1 !== f.z1 || e.family.z2 !== f.z2) bad.push(N + ' main in the wrong family ' + e.file); }
        for (const e of f.drehlinge.concat(f.spiegelinge)) { if (seenR.has(e.file)) bad.push(N + ' rotation twice ' + e.file); seenR.add(e.file); if (e.family.z1 !== f.z1 || e.family.z2 !== f.z2) bad.push(N + ' rotation in the wrong family ' + e.file); }
        if (f.drehlinge.some(e => e.h < 0) || f.spiegelinge.some(e => e.h >= 0)) bad.push(N + ' compartment: Drehling is h >= 0, Spiegeling h < 0 (' + f.z1 + ',' + f.z2 + ')');
        if (f.drehlinge.filter(e => !e.achiral).length !== f.spiegelinge.length) bad.push(N + ' chiral Drehlinge and Spiegelinge differ in number (' + f.z1 + ',' + f.z2 + ')');
    }
    if (seenM.size !== main.length || main.some(e => !seenM.has(e.file))) bad.push(N + ' families miss a main form (' + seenM.size + '/' + main.length + ')');
    if (seenR.size !== rot.length || rot.some(e => !seenR.has(e.file))) bad.push(N + ' families miss a rotation form (' + seenR.size + '/' + rot.length + ')');
    tally.main += main.length; tally.rot += rot.length; tally.fams += fams.length;
    return bad.join('; ');
}
const tallyNew = () => ({ main: 0, rot: 0, fams: 0, len: {}, share: [] });

// task 313a: the thirds of ONE net. The lengths are recomputed here from getLineKeyTable()._pts (own code, not the register's), rounded to 1e-9.
// Rule: equal lengths = one block, a block is never split; every form is in exactly one group (read through the filter regViewFamilies, as the buttons do);
// the groups follow the order of the lengths; a group differs from n/3 at most by the sizes of the blocks the cuts lie in.
function thirdsChecks(w, grid, main, rot, tally) {
    const bad = [], N = nm(grid), C = ['short', 'medium', 'long'], n = main.length;
    const t = w.g('getLineKeyTable')(grid), pts = t._pts;
    let sx = 0, sy = 0;
    for (const p of pts.values()) { sx += p.x; sy += p.y; }
    const cx = sx / pts.size, cy = sy / pts.size;
    let R = 0;
    for (const p of pts.values()) R = Math.max(R, Math.hypot(p.x - cx, p.y - cy));
    const len = t.entries.map(e => { const [a, b] = e.pairs[0], A = pts.get(a), B = pts.get(b); return Math.round(Math.hypot(A.x - B.x, A.y - B.y) / R * 1e9); });
    if (len.length !== n) return [N + ' thirds: table and main forms differ in number'];
    const files = {}, size = {};
    for (const c of C) {   // the filter, as the buttons call it
        const fams = w.g('regViewFamilies')(grid, { group: 'main', mirrorEqual: false, lengths: [c] });
        files[c] = fams.reduce((a, f) => a.concat(f.main.map(e => e.file)), []);
        size[c] = files[c].length;
    }
    const all = [].concat(files.short, files.medium, files.long);
    if (all.length !== n || new Set(all).size !== n || main.some(e => all.indexOf(e.file) < 0)) bad.push(N + ' thirds: a form is in no group or in more than one group (' + size.short + '+' + size.medium + '+' + size.long + ' of ' + n + ')');
    const cls = new Map();
    for (const c of C) for (const f of files[c]) cls.set(f, c);
    const byLen = new Map();
    main.forEach((e, i) => { const k = len[i]; if (!byLen.has(k)) byLen.set(k, new Set()); byLen.get(k).add(cls.get(e.file)); });
    for (const [k, set] of byLen) if (set.size > 1) bad.push(N + ' thirds: equal length ' + k + ' is in different groups (' + [...set].join('/') + ')');
    const rank = c => C.indexOf(c);
    const sorted = main.map((e, i) => ({ l: len[i], c: rank(cls.get(e.file)) })).sort((a, b) => a.l - b.l);
    for (let i = 1; i < n; i++) if (sorted[i].c < sorted[i - 1].c) { bad.push(N + ' thirds: the groups do not follow the order of the lengths'); break; }
    // the block the cut k * n / 3 lies in
    const blockSize = pos => { const l = sorted[Math.min(n - 1, Math.floor(pos))].l; return sorted.filter(x => x.l === l).length; };
    const b1 = blockSize(n / 3), b2 = blockSize(2 * n / 3), third = n / 3, eps = 1e-9;
    const lim = { short: b1, medium: b1 + b2, long: b2 };
    for (const c of C) if (Math.abs(size[c] - third) > lim[c] + eps) bad.push(N + ' thirds: group ' + c + ' has ' + size[c] + ' of ' + n + ' forms, more than the block size ' + lim[c] + ' away from a third');
    // the rotation forms take the group of their main form
    const ofKey = new Map(main.map(e => [JSON.stringify(e.key), e.length]));
    for (const e of rot) if (ofKey.get(JSON.stringify(e.key)) !== e.length) { bad.push(N + ' thirds: the rotation form ' + e.file + ' has not the group of its main form'); break; }
    for (const c of C) tally.share.push({ net: N, n: n, c: c, share: size[c] / n });
    return bad;
}

// the form of the underscore field: a clear message when it is gone or changed
function ptsCheck(w) {
    try {
        const t = w.g('getLineKeyTable')({ shape: 'square', ordnung: 2, lage: 1 }), p = t._pts;
        if (!(p instanceof Map)) return 'getLineKeyTable(grid)._pts is missing or no longer a Map: the register lengths (gallery-register.js, _regLengths) have to follow';
        if (p.size === 0) return 'getLineKeyTable(grid)._pts is empty';
        for (const v of p.values()) if (!v || typeof v.x !== 'number' || typeof v.y !== 'number') return 'getLineKeyTable(grid)._pts holds a point without numeric x / y: the register lengths have to follow';
        const e = t.entries[0], pr = e.pairs[0];
        if (!p.has(pr[0]) || !p.has(pr[1])) return 'a pair of getLineKeyTable(grid).entries names a node that is not in _pts';
        w.api.main({ shape: 'square', ordnung: 2, lage: 1 });   // the register itself must run on it
        return '';
    } catch (e) { return 'the register lengths fail on _pts: ' + e.message; }
}
// the gate and the spy
function gateChecks(w) {
    const bad = [], GOOD = '3q1_4s_21a_32g';
    for (const t of BIG) {
        w.calls.length = 0;
        const r = w.api.parse(t);
        if (w.calls.length !== 0) bad.push('sigParseFile was called for ' + t);
        if (!r || r.ok !== false) bad.push('regParse(' + t + ') is not refused');
        if (w.api.gate(t) !== false) bad.push('regGate(' + t + ') is open');
    }
    w.calls.length = 0;
    const g = w.api.parse(GOOD);
    if (!g.ok || w.calls.length !== 1 || w.calls[0] !== GOOD) bad.push('a good name does not reach the parser exactly once');
    if (w.api.gate(GOOD) !== true) bad.push('gate refuses a good name');
    for (const t of ['7q1_4s_21a', '9s2_6s_21a', '12s1_6s_21a', '12q2_4s_21a', '10d1_3s_21a', '7*2_6s_21a']) {   // REG_ORDER: over order 6 the lookup refuses before the parser
        w.calls.length = 0;
        const t0 = process.hrtime.bigint(), r = w.g('regLookup')(t.replace('*', 's')), ms = Number(process.hrtime.bigint() - t0) / 1e6;
        if (r.ok !== false || r.msg !== 'Order too large') bad.push('order limit: regLookup(' + t + ') says ' + JSON.stringify(r.msg));
        if (w.calls.length !== 0) bad.push('order limit: sigParseFile was called for ' + t);
        if (ms >= 5) bad.push('order limit: regLookup(' + t + ') took ' + ms.toFixed(1) + ' ms');
    }
    {
        const r = w.g('regLookup')('4q1_4s_21a_21a');
        if (r.ok !== false || r.msg !== 'Orbit listed twice') bad.push('duplicates: 4q1_4s_21a_21a says ' + JSON.stringify(r.msg));
        const k = w.g('regLookup')('4q1_4s_' + 'a'.repeat(505));
        if (k.ok !== false || k.msg !== 'Not a form name') bad.push('token: 505 x a says ' + JSON.stringify(k.msg));
    }
    for (const t of [null, undefined, 42, '', 'hello', '3q1', '3q1_5s_21a', '0q1_4s_21a', '3q3_4s_21a']) if (w.api.gate(t) !== false) bad.push('gate lets ' + JSON.stringify(t) + ' through');
    return bad.join('; ');
}

// (1) the whole real run: 36 nets
console.log('== 1-4: all 36 nets ==');
const W = world(), T = tallyNew(), t0 = Date.now();
check('36 nets in the test', nets.length === 36);
let netBad = '';
for (const g of nets) netBad += netChecks(W, g, T);
check('(1) every net: counts = sigFormCounts, round trips, partners, mirror pairs, families a partition (no gap, no twin), compartments', netBad.replace(/;\s*$/g, '') === '', netBad.slice(0, 400));
check('(2) totals: 12 683 main forms, 23 678 rotation forms', T.main === 12683 && T.rot === 23678, T.main + ' / ' + T.rot);
check('(3) length thirds of the main forms over all 36 nets: ' + JSON.stringify(T.len) + ' (task 313a; before: short 2 804, medium 5 227, long 4 652)', T.len.short + T.len.medium + T.len.long === 12683 && T.len.short > 0 && T.len.medium > 0 && T.len.long > 0, JSON.stringify(T.len));
{   // report only: the smallest and the largest share of a group over the 36 nets (all nets, and the nets with at least 30 forms)
    const rep = (list) => ['short', 'medium', 'long'].map(c => { const v = list.filter(x => x.c === c).map(x => x.share); return c + ' ' + (Math.min(...v) * 100).toFixed(1) + '..' + (Math.max(...v) * 100).toFixed(1) + ' %'; }).join(', ');
    console.log('   shares of a group, all 36 nets: ' + rep(T.share));
    console.log('   shares of a group, nets with >= 30 forms: ' + rep(T.share.filter(x => x.n >= 30)));
}
{   // 4q2
    const g = { shape: 'square', ordnung: 4, lage: 2 }, m = W.api.main(g), r = W.api.rot(g);
    check('(4) 4q2: 125 main forms, 206 rotation forms, 44 mirror-equal (achiral)', m.length === 125 && r.length === 206 && m.filter(e => e.achiral).length === 44, m.length + '/' + r.length + '/' + m.filter(e => e.achiral).length);
}
check('(4) the cache: the same array again, also for another object of the same net', W.api.main(nets[0]) === W.api.main({ shape: nets[0].shape, ordnung: nets[0].ordnung, lage: nets[0].lage }));
{   // K9: no absolute time limit; the cached repeat of all 36 nets must be far cheaper than the first build (a ratio, independent of the machine)
    const first = Date.now() - t0, c0 = process.hrtime.bigint();
    for (const g of nets) W.api.main(g), W.api.rot(g), W.api.fam(g);
    const again = Number(process.hrtime.bigint() - c0) / 1e6;
    check('(4) the cached repeat of all 36 nets (' + again.toFixed(1) + ' ms) takes less than 1/20 of the first run (' + first + ' ms)', again * 20 < first, again + ' vs ' + first);
}

console.log('== 5: _pts ==');
check('(5) getLineKeyTable()._pts has the form the lengths need', ptsCheck(W) === '', ptsCheck(W));

console.log('== 6: the gate and the spy ==');
check('(6) regGate / regParse: 99q1_4s_21a, 399q1_4s_21a, 20s2_6s_2, 16s2_6s_2 never reach sigParseFile; a good name does, once', gateChecks(world()) === '', gateChecks(world()));

console.log('== 7: real run is green on the subset used for the sabotage ==');
const SUB = [{ shape: 'square', ordnung: 3, lage: 1 }, { shape: 'square', ordnung: 4, lage: 2 }, { shape: 'triangle', ordnung: 3, lage: 1 }, { shape: 'hex', ordnung: 2, lage: 1 }];
function subRun(src) {
    const w = world(src), t = tallyNew();
    let bad = '';
    try { for (const g of SUB) bad += netChecks(w, g, t) + ';'; bad += gateChecks(w) + ';' + ptsCheck(w); } catch (e) { bad += 'threw: ' + e.message; }
    return bad.replace(/;+/g, ';').replace(/^;|;$/g, '');
}
const realSub = subRun();
check('(7) the unmutated register: no problem on the subset', realSub === '', realSub.slice(0, 200));

console.log('== 8: sabotage ==');
const marks = [
    ['h turned over', 'h: h, ', 'h: -h, ', /the form says/],
    ['a family left out', 'regFamKeep = () => true;', 'regFamKeep = (f, i) => i !== 1;', /families miss a main form/],
    ['the gate cut out', "if (!regGate(text)) return { ok: false, reason: 'gate' };", '', /sigParseFile was called for 99q1_4s_21a/],
    ['_pts renamed (the field is gone)', 'const pts = table._pts;', 'const pts = table._points;', /_pts is missing/],
    ['the old thresholds back', 'const cls = _regThirds(vals);', "const cls = vals.map(l => l <= 0.5 ? 'short' : l <= 1.0 ? 'medium' : 'long');", /thirds: group \w+ has \d+ of \d+ forms, more than the block size/],
    ['a form in two groups', 'state.lengths.indexOf(e.length) >= 0);', "state.lengths.indexOf(e.length) >= 0 || (e.length === 'long' && state.lengths.indexOf('medium') >= 0));", /thirds: a form is in no group or in more than one group/],
    ['equal lengths in two groups', 'for (let k = i; k <= j; k++) out[order[k]] = cls;', 'for (let k = i; k <= j; k++) out[order[k]] = REG_LEN_CLASSES[Math.min(2, Math.floor(3 * (k + 0.5) / n))];', /thirds: equal length \d+ is in different groups/],
    ['the order limit removed', 'if (hm && +hm[1] > REG_ORDER_MAX) return { ok: false, msg: REG_MSG.tooLarge };', '', /order limit: regLookup\(9s2_6s_21a\) says/],
    ['the duplicate check removed', 'if (seen.has(k)) return { ok: false, msg: REG_MSG.twice };', '', /duplicates: 4q1_4s_21a_21a says undefined/],
    ['the token check removed', "if (text.split('_').some(t => t.length > REG_TOKEN_MAX)) return { ok: false, msg: REG_MSG.notForm };", '', /token: 505 x a says "No such form in this net"/]
];
for (const [name, from, to, expected] of marks) {
    check('(8) the sabotage marker "' + name + '" exists exactly once', REG_SRC.split(from).length === 2);
    const bad = subRun(REG_SRC.replace(from, () => to));
    check('(8) sabotage "' + name + '": red, with the expected message ' + expected, bad !== '' && expected.test(bad), bad === '' ? 'still green' : bad.slice(0, 200));
}
{
    const bad = subRun(REG_SRC.replace('const pts = table._pts;', 'const pts = table._points;'));
    check('(8) with _pts gone the message names the field', /_pts/.test(bad), bad.slice(0, 200));
}

console.log(`${pass}/${pass + fail} checks passed`);
process.exit(fail ? 1 : 0);
