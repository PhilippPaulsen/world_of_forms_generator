// tools/dev/measure-dubletten-320-fast.js - Auftrag 320: schneller Klassenschlüssel (nur das Vertreterpaar zerlegen, Stücke -> Linienschlüssel [+ Hand]) gegen sigFingerprint.
//   node tools/dev/measure-dubletten-320-fast.js SHAPE LAGE ORDER [--check]   (--check: dieselbe Zerlegung in Klassen wie sigFingerprint?)
'use strict';
const path = require('path'), vm = require('vm'), fs = require('fs');
const { loadSignature } = require('../signature/load.js');
const ROOT = path.join(__dirname, '..', '..');
const { sb, get } = loadSignature();
vm.runInContext(fs.readFileSync(path.join(ROOT, 'gallery-register.js'), 'utf8'), sb, { filename: 'gallery-register.js' });
const [shape, lage, o] = [process.argv[2], +process.argv[3], +process.argv[4]], check = process.argv.includes('--check');
const spec = { shape, ordnung: o, lage };
if (!get('validateGridSpec')(spec, { enforceMax: true }).ok) { console.log(shape, lage, o, 'over limit'); process.exit(0); }
const T = () => Number(process.hrtime.bigint()) / 1e6;
const main = get('regMainForms')(spec), rot = get('regRotationForms')(spec);
const table = get('getLineKeyTable')(spec), P = table._pts, Z = table._zahl, nodes = [...P.entries()];
const lk = get('lineKeyForPair'), fmt = get('formatLineKey'), hand = get('rotationHandedness'), pair = get('pairForLineKey');
function between(a, b) {   // = _sigBetween, ids
    const A = P.get(a), B = P.get(b), dx = B.x - A.x, dy = B.y - A.y, l2 = dx * dx + dy * dy, len = Math.sqrt(l2), out = [];
    for (const [id, p] of nodes) { const t = ((p.x - A.x) * dx + (p.y - A.y) * dy) / l2; if (t <= 1e-9 || t >= 1 - 1e-9) continue; if (Math.abs((p.x - A.x) * dy - (p.y - A.y) * dx) / len < 1e-6) out.push({ t, id }); }
    return out.sort((u, v) => u.t - v.t).map(x => x.id);
}
function fastKey(e, rotation) {
    let pr;
    if (!rotation || e.h === 0) pr = table.byToken.get(fmt(e.key)).pairs[0];
    else pr = table.byToken.get(fmt(e.key)).pairs.find(p => hand(shape, P.get(p[0]), P.get(p[1]), Z.get(p[0]), Z.get(p[1])) === e.h);
    const chain = [pr[0]].concat(between(pr[0], pr[1]), [pr[1]]), toks = new Set();
    for (let i = 0; i + 1 < chain.length; i++) {
        const k = lk(table, chain[i], chain[i + 1]), t = fmt(k);
        let h = 0;
        if (rotation && !table.byToken.get(t).spiegelgleich) h = hand(shape, P.get(chain[i]), P.get(chain[i + 1]), Z.get(chain[i]), Z.get(chain[i + 1]));
        toks.add(t + '|' + h);
    }
    return [...toks].sort().join('+');
}
const part = (list, keyOf) => { const by = new Map(); list.forEach((e, i) => { const k = keyOf(e); if (!by.has(k)) by.set(k, []); by.get(k).push(i); }); return by; };
const sig = m => [...m.values()].map(c => c.join(',')).sort().join(';');
let t = T(); const fm = part(main, e => fastKey(e, false)); const tm = T() - t;
t = T(); const fr = part(rot, e => fastKey(e, true)); const tr = T() - t;
let ok = '';
if (check) {
    const fp = get('sigFingerprint'), fk = get('sigFormFromKeys'), frl = get('sigFormFromRotationLines');
    const sm = part(main, e => fp(fk(spec, [e.key])).fingerprint), sr = part(rot, e => fp(frl(spec, [{ key: e.key, h: e.h }])).fingerprint);
    ok = ' check main ' + (sig(sm) === sig(fm) ? 'SAME' : 'DIFF') + ' rot ' + (sig(sr) === sig(fr) ? 'SAME' : 'DIFF');
}
console.log([shape, lage, o, 'main', main.length, fm.size, tm.toFixed(0) + 'ms', 'rot', rot.length, fr.size, tr.toFixed(0) + 'ms'].join(' ') + ok);
