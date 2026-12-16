// tools/dev/measure-dubletten-320a-anker.js - Auftrag 320a: Klassen und Anker der Register-Daten fuer Ordnung 7..12 (Hilfsdatei, kein Test)
//   node tools/dev/measure-dubletten-320a-anker.js [ORDNUNG_VON ORDNUNG_BIS]     (Standard 7 12; je Netz geraeumt)
// Je Netz und Gruppe: Klassen, Formen in Klassen, ueberzaehlige Formen, Bauzeit mit Klassen; dazu je Klasse: kuerzeste Linie eindeutig? erste Form der Klasse im Register? Anker = beides?
'use strict';
const path = require('path'), vm = require('vm'), fs = require('fs');
const { loadSignature } = require('../signature/load.js');
const ROOT = path.join(__dirname, '..', '..');
const [from, to] = [+(process.argv[2] || 7), +(process.argv[3] || 12)];
const { sb, get } = loadSignature();
vm.runInContext(fs.readFileSync(path.join(ROOT, 'gallery-register.js'), 'utf8'), sb, { filename: 'gallery-register.js' });
const T = () => Number(process.hrtime.bigint()) / 1e6;
const tot = { classes: 0, bad: 0 };
for (let o = from; o <= to; o++) for (const shape of ['triangle', 'square', 'hex']) for (const lage of [1, 2]) {
    const spec = { shape, ordnung: o, lage };
    if (!get('validateGridSpec')(spec, { enforceMax: true }).ok) continue;
    const t0 = T(), res = get('_regBuild')(spec), ms = T() - t0;
    const table = get('getLineKeyTable')(spec), P = table._pts, fmt = get('formatLineKey');
    const len = e => { const [a, b] = table.byToken.get(fmt(e.key)).pairs[0]; return Math.hypot(P.get(a).x - P.get(b).x, P.get(a).y - P.get(b).y); };
    const fams = get('regFamilies')(spec), order = { main: [], rot: [] };
    for (const f of fams) order.main.push(...f.main);
    for (const f of fams) order.rot.push(...f.drehlinge);
    for (const f of fams) order.rot.push(...f.spiegelinge);
    const cols = [];
    for (const group of ['main', 'rot']) {
        const map = group === 'rot' ? res.dup.rot : res.dup.main, pos = new Map(order[group].map((e, i) => [e.file, i]));
        let cl = 0, uniq = 0, first = 0, both = 0, extra = 0, maxn = 0;
        for (const c of new Set(map.values())) {
            cl++; extra += c.n - 1; maxn = Math.max(maxn, c.n);
            const L = c.members.map(len), min = Math.min(...L), u = L.filter(l => Math.abs(l - min) < 1e-9).length === 1;
            const f = c.members.reduce((a, b) => pos.get(a.file) < pos.get(b.file) ? a : b).file === c.anchor, s = c.members[L.indexOf(min)].file === c.anchor;
            if (u) uniq++; if (f) first++; if (u && f && s) both++;
        }
        tot.classes += cl; tot.bad += cl - both;
        cols.push([group, (group === 'rot' ? res.rot : res.main).length, 'klassen', cl, 'ueberz', extra, 'max', maxn, 'eindeutig', uniq + '/' + cl, 'erste', first + '/' + cl, 'Anker ok', both + '/' + cl].join(' '));
    }
    console.log(o + (shape === 'triangle' ? 'd' : shape === 'square' ? 'q' : '*') + lage, 'bau', ms.toFixed(0) + 'ms', '|', cols.join(' | '));
    get('_regEvict')(get('_regGridKey')(spec));
}
console.log('SUMME Klassen', tot.classes, 'Anker nicht (eindeutig kuerzeste = erste)', tot.bad);
