// tools/dev/measure-dubletten-320-anchor.js - Auftrag 320: Ankerkandidaten je Dublettenklasse (Ordnung 1..6)
'use strict';
const path = require('path'), vm = require('vm'), fs = require('fs');
const { loadSignature } = require('../signature/load.js');
const ROOT = path.join(__dirname, '..', '..');
const { sb, get } = loadSignature();
vm.runInContext(fs.readFileSync(path.join(ROOT, 'gallery-register.js'), 'utf8'), sb, { filename: 'gallery-register.js' });
const fp = get('sigFingerprint'), fk = get('sigFormFromKeys'), fr = get('sigFormFromRotationLines'), dec = get('sigDecomposedForm'), elem = get('sigElementaryPairs'), tbl = get('getLineKeyTable');
const st = { cls: 0, decOne: 0, decZero: 0, decMany: 0, decIsFirst: 0, decIsShortest: 0, shortestUnique: 0, firstIsShortest: 0, decSameFam: 0, decIsMinZ: 0 };
const ex = [];
for (const shape of ['triangle', 'square', 'hex']) for (const lage of [1, 2]) for (let o = 1; o <= 6; o++) for (const rot of [false, true]) {
    const spec = { shape, ordnung: o, lage };
    if (!get('validateGridSpec')(spec, { enforceMax: true }).ok) continue;
    const list = rot ? get('regRotationForms')(spec) : get('regMainForms')(spec);
    const table = tbl(spec), P = table._pts;
    const len = e => { const p = (rot ? fr(spec, [{ key: e.key, h: e.h }]) : fk(spec, [e.key])); const [a, b] = table.byToken.get(get('formatLineKey')(e.key)).pairs[0]; return Math.hypot(P.get(a).x - P.get(b).x, P.get(a).y - P.get(b).y); };
    const by = new Map();
    list.forEach((e, i) => { const f = rot ? fr(spec, [{ key: e.key, h: e.h }]) : fk(spec, [e.key]); const k = fp(f).fingerprint; if (!by.has(k)) by.set(k, []); by.get(k).push({ e, i, f, L: len(e), segs: elem(f).length }); });
    for (const c of by.values()) if (c.length > 1) {
        st.cls++;
        const isDec = c.filter(x => { const d = dec(x.f); return d && d.file === x.f.file; });
        if (isDec.length === 1) st.decOne++; else if (isDec.length === 0) st.decZero++; else st.decMany++;
        const first = c.reduce((a, b) => a.i < b.i ? a : b), minL = Math.min(...c.map(x => x.L)), shortest = c.filter(x => Math.abs(x.L - minL) < 1e-9);
        if (shortest.length === 1) st.shortestUnique++;
        if (isDec.length === 1 && isDec[0] === first) st.decIsFirst++;
        if (isDec.length === 1 && shortest.length === 1 && isDec[0] === shortest[0]) st.decIsShortest++;
        if (shortest.length === 1 && shortest[0] === first) st.firstIsShortest++;
        if (ex.length < 6 && c.length >= 3) ex.push(spec.ordnung + shape[0] + lage + (rot ? 'r' : 'm') + ': ' + c.map(x => x.e.display + ' L=' + x.L.toFixed(2) + (isDec.includes(x) ? ' [zerlegt]' : '')).join(' | '));
        if (isDec.length === 0 && ex.length < 12) { const d = dec(c[0].f); ex.push('KEIN EINZEL-ZERLEGT ' + spec.ordnung + shape[0] + lage + (rot ? 'r' : 'm') + ': ' + c.map(x => x.e.display).join(' | ') + ' -> zerlegt ' + (d ? d.display : null)); }
    }
    get('_regEvict')(get('_regGridKey')(spec));
}
console.log(JSON.stringify(st, null, 1)); console.log(ex.join('\n'));
