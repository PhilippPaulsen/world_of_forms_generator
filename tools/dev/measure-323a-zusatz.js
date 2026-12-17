// Auftrag 323a (Hilfsdatei, kein Test, nicht in proof.sh): openEnds und touchesEdge je Netz, Hauptgruppe.
//   node tools/dev/measure-323a-zusatz.js [--von 1] [--bis 12] [--probe 200] > zusatz.jsonl
// Netze bis Ordnung 6: alle Einträge (Einzel-Orbit-Formen) der Hauptgruppe; ab Ordnung 7: Stichprobe von --probe Einträgen (gleichmäßig über das Register). Eine JSON-Zeile je Netz:
// Formen, Bilder (verschiedene Bilder in der Stichprobe), je Zählung: openEnds = 0, touchesEdge >= 1, beides, außerdem Zeit der Zerlegung (ensure) und je Muster.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const { loadSignature, ROOT } = require('../signature/load.js');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? +process.argv[i + 1] : d; };
const VON = arg('--von', 1), BIS = arg('--bis', 12), PROBE = arg('--probe', 200);
const { sb, get } = loadSignature();
vm.runInContext(fs.readFileSync(path.join(ROOT, 'gallery-register.js'), 'utf8'), sb, { filename: 'gallery-register.js' });
const T = () => Number(process.hrtime.bigint()) / 1e6;
const code = g => g.ordnung + (g.shape === 'triangle' ? 'd' : g.shape === 'square' ? 'q' : '*') + g.lage;
for (const shape of ['triangle', 'square', 'hex']) for (const lage of [1, 2]) for (let ordnung = VON; ordnung <= BIS; ordnung++) {
    const grid = { shape, ordnung, lage };
    if (!get('validateGridSpec')(grid, { enforceMax: true }).ok) continue;
    let t0 = T();
    const main = get('regMainForms')(grid), msBuild = T() - t0;
    t0 = T();
    const rd = get('regRingEnsure')(grid), msEnsure = T() - t0;
    const N = main.length, idx = ordnung > 6 && PROBE < N ? Array.from({ length: PROBE }, (_, k) => Math.floor(k * N / PROBE)) : [...Array(N).keys()];
    let closed = 0, edge = 0, both = 0, open = 0;
    const pics = new Set();
    t0 = T();
    for (const i of idx) {
        const fl = [];
        for (const id of rd.E[i]) for (const x of rd.pieces[id]) fl.push(x);
        const st = get('_regRingStats')(rd.g, fl), c = st.openEnds === 0, e = st.touchesEdge >= 1;
        if (c) closed++;
        if (e) edge++;
        if (c && e) both++;
        pics.add(rd.E[i].join(','));
    }
    const ms = T() - t0;
    console.log(JSON.stringify({ net: code(grid), shape, lage, ordnung, forms: N, sampled: idx.length, pictures: pics.size, closed, touchesEdge: edge, both, neither: idx.length - closed - edge + both, msBuild: +msBuild.toFixed(0), msEnsure: +msEnsure.toFixed(0), usPerPattern: +(1000 * ms / idx.length).toFixed(1) }));
    get('_regEvict')(get('_regGridKey')(grid));
}
