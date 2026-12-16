// tools/dev/measure-dubletten-320.js - Auftrag 320 (Plan P6b): Dublettenklassen je Netz (Register-Einträge = Einzel-Orbit-Formen), nur Messung.
//   node tools/dev/measure-dubletten-320.js [maxOrder=6] [--json]
'use strict';
const path = require('path');
const { loadSignature } = require('../signature/load.js');
const ROOT = path.join(__dirname, '..', '..');
const { sb, get } = loadSignature();
const vm = require('vm'), fs = require('fs');
vm.runInContext(fs.readFileSync(path.join(ROOT, 'gallery-register.js'), 'utf8'), sb, { filename: 'gallery-register.js' });
const maxO = +(process.argv[2] || 6), asJson = process.argv.includes('--json');
const sigFingerprint = get('sigFingerprint'), sigFormFromKeys = get('sigFormFromKeys'), sigFormFromRotationLines = get('sigFormFromRotationLines'), sigParseFile = get('sigParseFile');
const regMainForms = get('regMainForms'), regRotationForms = get('regRotationForms'), gridMaxOrdnung = get('typeof gridMaxOrdnung === "function" ? gridMaxOrdnung : null');
const SH = [['triangle', 'd'], ['square', 'q'], ['hex', '*']];
const rows = [];
function classes(entries, spec, rotation) {
    const by = new Map();
    let tFp = 0;
    for (const e of entries) {
        const t = process.hrtime.bigint();
        const form = rotation ? sigFormFromRotationLines(spec, [{ key: e.key, h: e.h }]) : sigFormFromKeys(spec, [e.key]);
        const fp = sigFingerprint(form).fingerprint;
        tFp += Number(process.hrtime.bigint() - t) / 1e6;
        if (!by.has(fp)) by.set(fp, []);
        by.get(fp).push(e);
    }
    const cls = [...by.values()].filter(c => c.length > 1);
    const sizes = {}; for (const c of cls) sizes[c.length] = (sizes[c.length] || 0) + 1;
    const crossFam = cls.filter(c => new Set(c.map(e => e.family.z1 + ',' + e.family.z2)).size > 1).length;
    const crossHand = rotation ? cls.filter(c => new Set(c.map(e => e.h < 0 ? 'm' : 'd')).size > 1).length : 0;
    const mixedAch = cls.filter(c => new Set(c.map(e => e.achiral)).size > 1).length;
    const crossLen = cls.filter(c => new Set(c.map(e => e.length)).size > 1).length;
    return { forms: entries.length, pictures: by.size, classes: cls.length, inClasses: cls.reduce((n, c) => n + c.length, 0), hidden: entries.length - by.size, maxSize: cls.reduce((m, c) => Math.max(m, c.length), 0), sizes, crossFam, crossHand, mixedAch, crossLen, fpMs: tFp, example: cls[0] ? cls[0].map(e => e.file) : null };
}
for (const [shape, letter] of SH) for (const lage of [1, 2]) for (let o = 1; o <= maxO; o++) {
    const spec = { shape, ordnung: o, lage };
    try { if (!get('validateGridSpec')(spec, { enforceMax: true }).ok) continue; } catch (e) { continue; }
    const t0 = process.hrtime.bigint();
    const main = regMainForms(spec), rot = regRotationForms(spec);
    const tBuild = Number(process.hrtime.bigint() - t0) / 1e6;
    const m = classes(main, spec, false), r = classes(rot, spec, true);
    rows.push({ net: o + letter + lage, buildMs: tBuild, main: m, rot: r });
    if (!asJson) console.log([o + letter + lage, 'build', tBuild.toFixed(0) + 'ms', '| main', m.forms, m.pictures, m.classes, m.inClasses, 'max' + m.maxSize, 'xFam' + m.crossFam, 'xLen' + m.crossLen, m.fpMs.toFixed(0) + 'ms', '| rot', r.forms, r.pictures, r.classes, r.inClasses, 'max' + r.maxSize, 'xHand' + r.crossHand, 'xFam' + r.crossFam, 'mixAch' + r.mixedAch, r.fpMs.toFixed(0) + 'ms'].join(' '));
    // evict like the register (4 nets) to keep memory bounded
    get('_regEvict')(get('_regGridKey')(spec));
}
if (asJson) console.log(JSON.stringify(rows));
