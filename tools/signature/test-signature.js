// Task 256 (P1): the signature core (core/signature.js), headless. SIGNATURE_JS = mutated copy of core/signature.js (sabotage runs).
//   node tools/signature/test-signature.js
// Numbers named "Quelle Bild NN" are the counts printed in the source (numbers only, no wording).
'use strict';
const crypto = require('crypto');
const { loadSignature } = require('./load.js');
const T0 = Date.now();
let pass = 0, fail = 0;
process.on('uncaughtException', e => { console.log('FAIL the test run itself crashed: ' + (e && e.stack)); process.exit(1); });
const check = (n, ok, d) => { if (ok) pass++; else { fail++; console.log('FAIL', n, d === undefined ? '' : d); } };
const L = loadSignature(), G = L.get;
const S = {}; ['sigSha256Hex', 'sigCheckValue', 'sigFormCounts', 'sigFormFromKeys', 'sigFormFromRotationLines', 'sigFormFromConnections', 'sigParseFile', 'sigMirrorForm', 'sigMirrorFile', 'sigIsMirrorPair', 'sigIsSelfMirror', 'sigFingerprint', 'sigPairValue', 'sigDecomposedForm', 'sigElementarySegments', 'getLineKeyTable', 'validateGridSpec', 'parseGridName', 'lineKeyForPair', 'formatLineKey', 'formatGridName', 'transportConnectionsV2', 'gridRotationNameFor', 'exportFileBase'].forEach(n => { S[n] = G(n); });
const shapes = ['triangle', 'square', 'hex'];
const grids = (maxN) => { const out = []; for (const shape of shapes) for (const lage of [1, 2]) for (let n = 1; n <= maxN; n++) { const g = { shape, ordnung: n, lage }; if (S.validateGridSpec(g, { beyondCeiling: true }).ok) out.push(g); } return out; };
const gname = g => g.ordnung + (g.shape === 'triangle' ? 'd' : g.shape === 'square' ? 'q' : '*') + g.lage;
const FILE_CHARS = /^[0-9a-z._-]+$/;
const stats = { nets: 0, keys: 0, pairs: 0, mirrorPairs: 0, selfMirror: 0, rotationForms: 0, collisionsMain: 0, collisionsRot: 0, maxLen: 0 };

// (1) round trip, all keys of all nets up to ordnung 6 (3 shapes x 2 lagen), main form and pure rotation form
{
    let bad = '', n = 0;
    for (const grid of grids(6)) {
        n++;
        const table = S.getLineKeyTable(grid);
        for (const e of table.entries) {
            stats.keys++;
            const f = S.sigFormFromKeys(grid, [e.key]);
            if (!f) { bad += ' form ' + gname(grid) + e.token; continue; }
            const p = S.sigParseFile(f.file), pd = S.parseGridName(f.display);
            if (!p.ok || p.form.file !== f.file || p.form.display !== f.display || JSON.stringify(p.keys) !== JSON.stringify([e.key]) || !pd || JSON.stringify(pd.keys) !== JSON.stringify([e.key])) { bad += ' main ' + f.file; continue; }
            const pr = S.transportConnectionsV2({ spec: grid, shape: grid.shape, keys: [e.key] })[0], k2 = S.lineKeyForPair(table, p.connections[0][0], p.connections[0][1]);
            if (JSON.stringify(p.connections[0]) !== JSON.stringify(pr) || JSON.stringify(k2) !== JSON.stringify(e.key)) bad += ' conn ' + f.file;
        }
        const ct = S.sigFormCounts(grid), rt = G('_sigRotTable')(grid);
        if (rt.collisions.length || rt.anomalies.length) bad += ' rot-table ' + gname(grid) + ' ' + rt.collisions.length + '/' + rt.anomalies.length;
        for (const [file, rec] of rt.byFile) {
            stats.rotationForms++;
            const f = S.sigFormFromRotationLines(grid, [{ key: rec.key, h: rec.h }]), p = S.sigParseFile(f ? f.file : '');
            if (!f || f.file.indexOf('_' + (grid.shape === 'square' ? 4 : grid.shape === 'triangle' ? 3 : 6) + 'r_') < 0 || !p.ok || p.form.file !== f.file || p.keys.length !== 1 || p.form.lines[0].h !== rec.h || f.tokens[0] !== rec.ascii) { bad += ' rot ' + file; continue; }
            const cpair = S.lineKeyForPair(rt.table, p.connections[0][0], p.connections[0][1]);
            if (JSON.stringify(cpair) !== JSON.stringify(rec.key)) bad += ' rotconn ' + file;
        }
        if (rt.byFile.size !== ct.rotationForms || ct.rotationForms !== 2 * ct.chiral + ct.achiral) bad += ' count ' + gname(grid);
    }
    stats.nets = n;
    check('(1) round trip: every key of every net up to ordnung 6 (' + n + ' nets, ' + stats.keys + ' keys): form -> display -> parseGridName and file -> parse -> same key, same pair as transportConnectionsV2, same key back from the pair; every pure-rotation form too (' + stats.rotationForms + ')', bad === '' && n === 36, n + ' ' + bad.slice(0, 300));
}

// (2) file form: characters, length, a long multi-line form
{
    let bad = '', maxLen = 0;
    for (const grid of grids(8)) {
        const table = S.getLineKeyTable(grid), rt = G('_sigRotTable')(grid);
        const files = table.entries.map(e => S.sigFormFromKeys(grid, [e.key]).file).concat([...rt.byFile.values()].map(r => S.sigFormFromRotationLines(grid, [{ key: r.key, h: r.h }]).file));
        for (const f of files) { if (!FILE_CHARS.test(f)) bad += ' char:' + f; if (Buffer.byteLength(f) > maxLen) maxLen = Buffer.byteLength(f); }
        const keys = table.entries.slice(0, 20).map(e => e.key), many = S.sigFormFromKeys(grid, keys);
        if (!FILE_CHARS.test(many.file) || Buffer.byteLength(many.file) > 255) bad += ' long:' + gname(grid) + '(' + Buffer.byteLength(many.file) + ')';
        const rl = [...rt.byFile.values()].slice(0, 20).map(r => ({ key: r.key, h: r.h })), rmany = S.sigFormFromRotationLines(grid, rl);
        if (!rmany || !FILE_CHARS.test(rmany.file) || Buffer.byteLength(rmany.file) > 255 || !S.sigParseFile(rmany.file).ok) bad += ' rotlong:' + gname(grid);
        const display = many.display;
        if (display.indexOf('/') < 0) bad += ' display';
    }
    stats.maxLen = maxLen;
    check('(2) every file name (single keys and 20-line forms, main and rotation, 48 nets to ordnung 8) uses only [0-9a-z._-] and is at most 255 bytes (longest single: ' + maxLen + ')', bad === '', bad.slice(0, 300));
}

// (3) no name collisions in the 42 nets (3 shapes x 2 lagen x ordnung 1..7)
{
    let bad = '', n = 0;
    for (const grid of grids(7)) {
        n++;
        const table = S.getLineKeyTable(grid), rt = G('_sigRotTable')(grid);
        const files = new Set(table.entries.map(e => S.sigFormFromKeys(grid, [e.key]).file));
        const rfiles = new Set([...rt.byFile.values()].map(r => S.sigFormFromRotationLines(grid, [{ key: r.key, h: r.h }]).file));
        if (table.collisions.length || files.size !== table.entries.length) { bad += ' main ' + gname(grid); stats.collisionsMain++; }
        if (rt.collisions.length || rfiles.size !== rt.byFile.size) { bad += ' rot ' + gname(grid); stats.collisionsRot++; }
        const all = new Set([...files, ...rfiles]);
        if (all.size !== files.size + rfiles.size) bad += ' main/rot overlap ' + gname(grid);
    }
    check('(3) 0 name collisions in ' + n + ' nets: line keys, file names (main and rotation), and no file name is both', bad === '' && n === 42, n + ' ' + bad.slice(0, 200));
}

// (4) the 13 counts of the source (Quelle Bild NN): keys / achiral. 5q2 is the known deviation (documented in tools/gitter/test-name-rule.js), not an error.
{
    const rows = [['triangle', 3, 2, 37, 19, 37, 19, '07'], ['triangle', 4, 2, 94, 37, 94, 37, '08'], ['triangle', 5, 2, 196, 53, 196, 53, '13'], ['triangle', 6, 1, 72, 27, 72, 27, '13'], ['triangle', 7, 1, 116, 34, 116, 34, '14'],
        ['triangle', 8, 1, 180, 46, 180, 46, '16'], ['square', 4, 2, 125, 44, 125, 44, '34'], ['square', 5, 2, 262, 65, 261, 64, '34'], ['square', 6, 1, 171, 51, 171, 51, '35'], ['hex', 3, 1, 71, 30, 71, 30, '54'],
        ['hex', 4, 1, 180, 54, 180, 54, '54'], ['hex', 2, 2, 94, 35, 94, 35, '55_2'], ['hex', 3, 2, 380, 72, 380, null, '55']];
    let bad = '', same = 0, known = 0;
    for (const [shape, n, lage, keys, achiral, qk, qa, bild] of rows) {
        const c = S.sigFormCounts({ shape, ordnung: n, lage });
        if (c.keys !== keys || c.achiral !== achiral) bad += ' code ' + gname({ shape, ordnung: n, lage }) + ':' + c.keys + '/' + c.achiral;
        if (qk === c.keys && (qa === null || qa === c.achiral)) same++;
        else if (shape === 'square' && n === 5 && lage === 2 && qk === 261 && qa === 64 && c.keys === 262 && c.achiral === 65) known++;
        else bad += ' deviation ' + gname({ shape, ordnung: n, lage }) + ' (Quelle Bild ' + bild + ')';
    }
    check('(4) 13 counts as fixed numbers: 12 equal to the source, 5q2 = 262/65 against 261/64 as the known documented deviation (3*2: source "about 380", the achiral count not given there)', bad === '' && rows.length === 13 && same === 12 && known === 1, same + '/' + known + bad);
}

// (5) duplicates: a long line and its short lines have the same picture, different pictures have different fingerprints
{
    const composite = { '3d1': 3, '4d2': 37, '3q1': 7, '4q1': 21, '4q2': 54, '3*1': 30, '4*1': 76 };   // measured in plan 255, section B2
    const nets = { '3d1': { shape: 'triangle', ordnung: 3, lage: 1 }, '4d2': { shape: 'triangle', ordnung: 4, lage: 2 }, '3q1': { shape: 'square', ordnung: 3, lage: 1 }, '4q1': { shape: 'square', ordnung: 4, lage: 1 }, '4q2': { shape: 'square', ordnung: 4, lage: 2 }, '3*1': { shape: 'hex', ordnung: 3, lage: 1 }, '4*1': { shape: 'hex', ordnung: 4, lage: 1 } };
    let bad = '', counts = {}, dupGroups = 0;
    for (const [nm, grid] of Object.entries(nets)) {
        const table = S.getLineKeyTable(grid), prints = new Map();
        let comp = 0;
        for (const e of table.entries) {
            const f = S.sigFormFromKeys(grid, [e.key]), d = S.sigDecomposedForm(f), fp = S.sigFingerprint(f).fingerprint;
            if (!d) { bad += ' nodecomp ' + f.file; continue; }
            if (S.sigFingerprint(d).fingerprint !== fp) bad += ' fp ' + f.file;
            if (d.file !== f.file) comp++;
            if (d.lines.length < 1) bad += ' empty';
            if (S.sigDecomposedForm(d).file !== d.file) bad += ' notidempotent ' + f.file;
            if (!prints.has(fp)) prints.set(fp, []);
            prints.get(fp).push([f.file, d.file]);
        }
        counts[nm] = comp;
        const groups = [...prints.values()], dups = groups.filter(v => v.length > 1);
        dupGroups += dups.length;
        for (const v of groups) if (new Set(v.map(x => x[1])).size !== 1) bad += ' one print, two cut spellings in ' + nm + ': ' + v.map(x => x[0]).join('=');
        if (new Set(groups.map(v => v[0][1])).size !== groups.length) bad += ' one cut spelling, two prints in ' + nm;
        if (comp !== composite[nm]) bad += ' composite ' + nm + ':' + comp + '/' + composite[nm];
    }
    check('(5) long line = its short lines: every composite key (7 nets: 3, 37, 7, 21, 54, 30, 76) has the fingerprint of its cut spelling; the cut spelling is stable; the fingerprint is equal exactly when the cut spelling is equal (different single keys with one picture exist: ' + dupGroups + ' groups in the 7 nets), different pictures have different fingerprints', bad === '', bad.slice(0, 400));
    const g = { shape: 'square', ordnung: 3, lage: 1 }, table = S.getLineKeyTable(g);
    const long = table.entries.find(e => { const f = S.sigFormFromKeys(g, [e.key]); return S.sigDecomposedForm(f).lines.length === 2 && S.sigDecomposedForm(f).file !== f.file; });
    const fl = S.sigFormFromKeys(g, [long.key]), fs2 = S.sigDecomposedForm(fl), fOther = S.sigFormFromKeys(g, [table.entries[table.entries.length - 1].key, long.key]);
    check('(5) concrete case ' + fl.file + ' = ' + fs2.file + ' (same fingerprint), a different picture differs, the same set of lines spelled twice does not change it', S.sigFingerprint(fl).fingerprint === S.sigFingerprint(fs2).fingerprint && S.sigFingerprint(fOther).fingerprint !== S.sigFingerprint(fl).fingerprint
        && S.sigFingerprint(S.sigFormFromKeys(g, [long.key, long.key])).fingerprint === S.sigFingerprint(fl).fingerprint);
    const curve = { kind: 'curve', leaning: 'left', amount: 0.3 }, c1 = S.sigFingerprint(fl, { curve }), c2 = S.sigFingerprint(fs2, { curve });
    check('(5) a curved line is named, not cut: mode "named", the long and the cut spelling differ, another curve gives another print, the straight kind stays cut', c1.mode === 'named' && c1.fingerprint !== c2.fingerprint && c1.fingerprint !== S.sigFingerprint(fl, { curve: { kind: 'curve', leaning: 'right', amount: 0.3 } }).fingerprint && S.sigFingerprint(fl, { curve: { kind: 'straight' } }).mode === 'cut');
}

// (6) mirror pairs (pure rotation): partner of the partner is the form itself, all single-line forms up to ordnung 4
function mirrorChecks(api, label) {
    let bad = '', forms = 0, pairs = 0, self = 0, fpSame = 0;
    for (const shape of shapes) for (const lage of [1, 2]) for (let n = 1; n <= 4; n++) {
        const grid = { shape, ordnung: n, lage }, rt = api.G('_sigRotTable')(grid);
        for (const rec of rt.byFile.values()) {
            forms++;
            const f = api.S.sigFormFromRotationLines(grid, [{ key: rec.key, h: rec.h }]), m = api.S.sigMirrorForm(f), mm = api.S.sigMirrorForm(m);
            if (!m || !mm || mm.file !== f.file) { bad += ' involution ' + f.file; continue; }
            if (rec.h === 0) { self++; if (m.file !== f.file || !api.S.sigIsSelfMirror(f.file) || api.S.sigIsMirrorPair(f.file, m.file)) bad += ' self ' + f.file; continue; }
            pairs++;
            if (m.file === f.file || !api.S.sigIsMirrorPair(f.file, m.file) || !api.S.sigIsMirrorPair(m.file, f.file) || api.S.sigIsSelfMirror(f.file)) bad += ' pair ' + f.file;
            const swapped = f.tokens[0].replace(/^(\d+\.?)(_?)(\d+)/, (x, a, u, b) => x);   // the digits of the partner: 52a <-> 25a, 5_5i <-> 55i
            const a = api.S.sigFingerprint(f).fingerprint, b = api.S.sigFingerprint(m).fingerprint;
            if (a === b) fpSame++;
            const pv = api.S.sigPairValue(f), pw = api.S.sigPairValue(m);
            if (pv.value !== pw.value || pv.value !== (a < b ? a : b) || pv.self || pv.partner !== m.file) bad += ' pairvalue ' + f.file;
        }
    }
    return { bad, forms, pairs: pairs / 2, self, fpSame };
}
{
    const r = mirrorChecks({ G, S }, 'real');
    stats.mirrorPairs = r.pairs; stats.selfMirror = r.self;
    check('(6) mirror pairs, all ' + r.forms + ' single-line pure-rotation forms of 24 nets (ordnung 1..4): partner of the partner is the form; achiral forms are their own partner (' + r.self + '); chiral forms are linked in ' + r.pairs + ' pairs; the pair value is the smaller fingerprint and equal for both', r.bad === '' && r.pairs > 0 && r.self > 0, r.bad.slice(0, 300));
    check('(6) the fingerprints of a form and its mirror image differ for every chiral single line (' + r.fpSame + ' exceptions)', r.fpSame === 0, r.fpSame);
    // digits swapped as the name says
    const g = { shape: 'square', ordnung: 3, lage: 1 }, f = S.sigParseFile('3q1_4r_32g').form, m = S.sigMirrorForm(f);
    check('(6) 32g <-> 23g (digits swapped) and 55i <-> 5u5i, a two-line form with both handednesses is its own partner', m.file === '3q1_4r_23g' && S.sigMirrorFile('3q1_4r_32g') === '3q1_4r_23g' && S.sigIsMirrorPair('3q1_4r_32g', '3q1_4r_23g'));
    const g4 = { shape: 'square', ordnung: 4, lage: 1 }, rt4 = G('_sigRotTable')(g4), eq = [...rt4.byFile.entries()].filter(([k, v]) => v.h !== 0 && v.key.z1 === v.key.z2);
    check('(6) equal numbers: the two handednesses of one key are a pair (z1 = z2: 55i / 5u5i style), ' + eq.length + ' such forms in 4q1', eq.length > 0 && eq.length % 2 === 0 && eq.every(([k, v]) => S.sigMirrorFile(S.sigFormFromRotationLines(g4, [{ key: v.key, h: v.h }]).file) === S.sigFormFromRotationLines(g4, [{ key: v.key, h: -v.h }]).file));
    const both = S.sigFormFromRotationLines(g, [{ key: { z1: 3, z2: 2, buchstabe: 'g', gegen: false }, h: 1 }, { key: { z1: 3, z2: 2, buchstabe: 'g', gegen: false }, h: -1 }]);
    check('(6) both handednesses together: own mirror image, own partner', both && S.sigIsSelfMirror(both) && S.sigPairValue(both).self);
    // main forms are their own mirror image; two different chiral forms are not linked
    const mf = S.sigFormFromKeys(g, [{ z1: 3, z2: 2, buchstabe: 'g', gegen: false }]);
    check('(6) a main form is its own mirror image; two different forms (not mirror images) are not linked; a rotation form is no partner of a main form', S.sigIsSelfMirror(mf) && S.sigMirrorFile(mf.file) === mf.file && !S.sigIsMirrorPair('3q1_4r_32g', '3q1_4r_32k') && !S.sigIsMirrorPair('3q1_4r_32g', '3q1_4r_32g') && !S.sigIsMirrorPair('3q1_4r_32g', '3q1_4s_32g') && !S.sigIsMirrorPair('3q1_4r_23g', '3q1_4r_32k') && !S.sigIsMirrorPair('3q1_4r_32g', 'nonsense'));
    // the same 36-net count as the formula
    let sumPairs = 0, sumSelf = 0;
    for (const grid of grids(4)) { const c = S.sigFormCounts(grid); sumPairs += c.mirrorPairs; sumSelf += c.selfMirror; }
    check('(6) the pairs and self-mirrors found equal the formula (chiral keys / achiral keys of the table) over the same nets', sumPairs === r.pairs && sumSelf === r.self, sumPairs + '/' + r.pairs + ' ' + sumSelf + '/' + r.self);
}

// (7) counter test: a falsified name is refused; a falsified mirror step turns the checks red
{
    const good = '3q1_4s_21a_32g', bads = ['3q1_4s_32g_21a' /* order */, '3q1_4s_21a_32x', '3q1_3s_21a_32g' /* group */, '3q1_4s_21a_99g', '3q1_4s_21A_32g', '3q1_4s_21a_32g_', '3q1_4s', '3q3_4s_21a_32g', '3x1_4s_21a_32g', '3q1_4s_21a-_32g' /* bar where none exists */,
        '3q1_4r_32g_21a' /* rotation form, unsorted */, '3q1_4r_21g_', '3Q1_4s_21a_32g', ' 3q1_4s_21a_32g', '3q1_4s_021a', '3q1*4s_21a', '0q1_4s_21a', '3q1_4s_21a__32g', '3q1_4s_21a_32g.svg', null, 42];
    const results = bads.map(b => (S.sigParseFile(b) || {}).ok);
    check('(7) the good name is accepted; every falsified name is refused (' + bads.length + ' variants)', S.sigParseFile(good).ok === true && results.every(r => r === false || (r === undefined)), JSON.stringify(bads.filter((b, i) => results[i])));
    const form = S.sigParseFile(good).form, tampered = Object.assign({}, form, { file: form.file.replace('32g', '32k') });
    check('(7) the file and the display name of the same form match (a changed token no longer round trips)', S.sigParseFile(tampered.file).form.display !== form.display);
    const real = mirrorChecks({ G, S }, 'real');
    const fs = require('fs'), path = require('path');
    const src = fs.readFileSync(process.env.SIGNATURE_JS || path.join(L.ROOT, 'core/signature.js'), 'utf8');
    check('(7) the sabotage marker exists once', src.split('const _sigFlipHandedness = h => (h === 0 ? 0 : -h);').length === 2);
    const sab = loadSignature({ source: src.replace('const _sigFlipHandedness = h => (h === 0 ? 0 : -h);', 'const _sigFlipHandedness = h => h;') });
    const sabApi = { G: sab.get, S: new Proxy({}, { get: (t, k) => sab.get(k) }) };
    const r = mirrorChecks(sabApi, 'sabotaged');
    check('(7) real mirror step: green; mirror step that does not swap (sabotaged copy): red', real.bad === '' && r.bad !== '', real.bad.slice(0, 100) + ' | ' + r.bad.slice(0, 100));
    const cutless = loadSignature({ source: src.replace('chain = [a].concat(_sigBetween(a, b, nodes), [b])', 'chain = [a, b]') }), gq = { shape: 'square', ordnung: 3, lage: 1 };
    const kk = { z1: 2, z2: 1, buchstabe: 'g', gegen: false }, fr = S.sigFingerprint(S.sigFormFromKeys(gq, [kk])).fingerprint, fc = cutless.get('sigFingerprint')(cutless.get('sigFormFromKeys')(gq, [kk])).fingerprint;
    check('(7) a sabotaged copy that does not cut gives another fingerprint for the composite line 21g than the real one (the cut step is under test)', fr !== fc);
}

// (8) check value and hash
{
    check('(8) SHA-256 equals node:crypto (empty, short, long, non-ASCII)', ['', 'abc', 'x'.repeat(1000), 'äö€𝄞', 'S1|3q1s|' + 'a'.repeat(55)].every(s => S.sigSha256Hex(s) === crypto.createHash('sha256').update(s, 'utf8').digest('hex')));
    const c = S.sigCheckValue('4q2_4s_52a_66d|n1|x'), c2 = S.sigCheckValue('4q2_4s_52a_66d|n1|y');
    check('(8) check value: 6 hex characters, deterministic, changes with the string; not a string gives null', /^[0-9a-f]{6}$/.test(c) && c === S.sigCheckValue('4q2_4s_52a_66d|n1|x') && c !== c2 && S.sigCheckValue(5) === null && c === crypto.createHash('sha256').update('4q2_4s_52a_66d|n1|x').digest('hex').slice(0, 6));
    const f = S.sigParseFile('3q1_4s_21a_32g').form;
    check('(8) fingerprint: 20 hex, deterministic, differs between the main form and the rotation form of the same lines', /^[0-9a-f]{20}$/.test(S.sigFingerprint(f).fingerprint) && S.sigFingerprint(f).fingerprint === S.sigFingerprint(S.sigParseFile('3q1_4s_21a_32g').form).fingerprint && S.sigFingerprint(f).fingerprint !== S.sigFingerprint(S.sigParseFile('3q1_4r_32g').form).fingerprint);
}

// (9) from a sheet: connections + mode
{
    const g = { shape: 'square', ordnung: 3, lage: 1 }, t = S.getLineKeyTable(g), k = { z1: 3, z2: 2, buchstabe: 'g', gegen: false };
    const pr = G('pairForLineKey')(t, k), main = S.sigFormFromConnections(g, [pr], 'rotation_reflection6'), rot = S.sigFormFromConnections(g, [pr], 'rotation6');
    check('(9) from a sheet: the whole main group -> main form, the pure rotation -> rotation form, a reduced mode / a free end / an empty list -> null', main && main.file === '3q1_4s_32g' && rot && /^3q1_4r_(32|23)g$/.test(rot.file) && S.sigFormFromConnections(g, [pr], 'mirror') === null && S.sigFormFromConnections(g, [[1, 99999]], 'rotation6') === null && S.sigFormFromConnections(g, [], 'rotation6') === null);
}

// (11) task 259 (P2): the stem. A file name that ends in "-" gets the check tail "_x<6 hex>"; every other form is its own stem; the tail round trips and a wrong one is refused
{
    const g = { shape: 'square', ordnung: 3, lage: 1 }, t = S.getLineKeyTable(g);
    const bar = t.entries.find(e => e.key.gegen), fb = S.sigFormFromKeys(g, [bar.key]), plain = S.sigFormFromKeys(g, [t.entries[3].key]);
    const stem = G('sigStemOf')(fb), tail = /^(.*-)_x([0-9a-f]{6})$/.exec(stem);
    check('(11) bar last: the stem is the file name + "_x" + the check value of the file name; no bar last: the stem is the file name', fb.file.endsWith('-') && tail && tail[1] === fb.file && tail[2] === S.sigCheckValue(fb.file) && G('sigStemOf')(plain) === plain.file && G('sigStemOf')(null) === null, stem);
    const p = S.sigParseFile(stem);
    check('(11) the stem parses back to the same form (also for the plain file name), and says what stem it is', p.ok && p.form.file === fb.file && p.stem === stem && S.sigParseFile(fb.file).ok);
    const wrong = stem.slice(0, -1) + (stem.slice(-1) === '0' ? '1' : '0');
    check('(11) a wrong check value, a tail on a name that does not end in a bar, a tail without "x", a short tail are refused', !S.sigParseFile(wrong).ok && !S.sigParseFile(plain.file + '_x' + S.sigCheckValue(plain.file)).ok && !S.sigParseFile(fb.file + '_y' + S.sigCheckValue(fb.file)).ok && !S.sigParseFile(fb.file + '_x12345').ok);
    let bad = '', n = 0, tails = 0, base = G('exportFileBase');
    for (const grid of grids(6)) for (const e of S.getLineKeyTable(grid).entries) {
        const f = S.sigFormFromKeys(grid, [e.key]), st = G('sigStemOf')(f), r = S.sigParseFile(st);
        n++; if (st !== f.file) tails++;
        if (base(st) !== st || !r.ok || r.form.file !== f.file) bad += ' ' + st;
    }
    check('(11) every single-key main form of the 36 nets (' + n + ', ' + tails + ' with a tail): exportFileBase(stem) = stem and the stem parses back', bad === '' && tails > 2000, bad.slice(0, 200));
    let bad2 = '';
    for (const grid of grids(4)) { const rt = G('_sigRotTable')(grid); for (const r of rt.byFile.values()) { const f = S.sigFormFromRotationLines(grid, [{ key: r.key, h: r.h }]), st = G('sigStemOf')(f); if (base(st) !== st || !S.sigParseFile(st).ok) bad2 += ' ' + st; } }
    check('(11) the same for every pure-rotation single-line form up to ordnung 4', bad2 === '', bad2.slice(0, 200));
}

// (10) the command line tool on a session and on a hand-made export
{
    const cp = require('child_process'), fs = require('fs'), path = require('path'), os = require('os');
    const run = f => cp.spawnSync(process.execPath, [path.join(__dirname, 'name.js'), f], { encoding: 'utf8' });
    const a = run(path.join(L.ROOT, 'presets/quadrat-linien.session.json'));
    check('(10) name.js on a preset session: display name, file name, fingerprint, mirror partner, duplicate note', a.status === 0 && /Anzeigename\s+4q1\/4\* 64g\+66d/.test(a.stdout) && /Dateiname\s+4q1_4s_64g_66d/.test(a.stdout) && /Fingerabdruck [0-9a-f]{20}/.test(a.stdout) && /Spiegelpartner die Form selbst/.test(a.stdout) && /Dubletten\s+gleiches Bild.*4q1_4s_42d_54a_62a_65a/.test(a.stdout), a.stdout + a.stderr);
    const sess = JSON.parse(fs.readFileSync(path.join(L.ROOT, 'presets/quadrat-linien.session.json'), 'utf8')), tmp = path.join(os.tmpdir(), 'sig256-export.json');
    fs.writeFileSync(tmp, JSON.stringify({ formatVersion: 2, meta: { grid: sess.settings.grid, symmetryMode: sess.settings.symmetryMode, curveType: { kind: 'straight' } }, geometry: { edges: sess.base.connections } }));
    const b = run(tmp);
    fs.unlinkSync(tmp);
    check('(10) name.js on an export gives the same file name as on the session', b.status === 0 && /Dateiname\s+4q1_4s_64g_66d/.test(b.stdout) && /Quelle\s+export/.test(b.stdout), b.stdout + b.stderr);
    check('(10) name.js refuses a file that is neither', run(path.join(L.ROOT, 'package.json')).status === 2);
}

console.log('nets ' + stats.nets + ', keys ' + stats.keys + ', rotation forms ' + stats.rotationForms + ', mirror pairs ' + stats.mirrorPairs + ', self-mirror ' + stats.selfMirror + ', collisions ' + (stats.collisionsMain + stats.collisionsRot) + ', longest name ' + stats.maxLen + ' bytes, ' + (Date.now() - T0) + ' ms');
console.log(pass + '/' + (pass + fail) + ' checks passed' + (fail ? ' - ' + fail + ' FAILED' : ''));
process.exit(fail ? 1 : 0);
