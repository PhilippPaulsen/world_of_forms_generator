// tools/dev/measure-323d-erste-seite.cjs - Auftrag 323d: Zeit der ersten Seite der Kandidaten (Hauptthread in Chrome, gleiche Rechnung wie im Worker), ohne und mit den neuen Schaltern (Hilfsdatei, kein Test).
//   WOF_ROOT=<Arbeitsbaum> node tools/dev/measure-323d-erste-seite.cjs   (je Netz: Median aus 5, den Speicher der Liste vorher geleert; "kalt" = die erste Messung mit leerem rd.lk / lkp / lkt)
'use strict';
const path = require('path');
const ROOT = process.env.WOF_ROOT || path.join(__dirname, '..', '..');
const { open } = require(path.join(ROOT, 'tools/gallery/reg-cdp.cjs'));
const NETS = [['square', 4, 1], ['hex', 6, 2], ['hex', 12, 1], ['hex', 9, 2]];
const SW = [['keine', {}], ['family', { family: true }], ['node', { node: true }], ['parallel', { parallel: true }], ['turn', { turn: true }], ['vier', { family: true, node: true, parallel: true, turn: true }]];
(async () => {
    const h = await open(ROOT); if (!h) { console.log('SKIPPED'); return; }
    const out = [];
    try {
        for (const [shape, ordnung, lage] of NETS) {
            await h.load(1440, 900, '');
            const r = await h.ev(`(() => {
                const T = () => performance.now(), spec = { shape: ${JSON.stringify(shape)}, ordnung: ${ordnung}, lage: ${lage} }, grid = regNetSpec(spec.shape, spec.ordnung, spec.lage), res = { net: gridCodeFor(grid) };
                _regBuild(grid); const rd = regRingEnsure(grid), table = getLineKeyTable(grid), tok = table.entries[rd.E.length >> 1].token, sw = ${JSON.stringify(SW)};
                regRingListPlain(spec, 'main', null, [tok], 0, null, { mode: 'add', filter: {} });   // warms qm (made by 323c on its first list)
                for (const [name, f] of sw) {
                    const ts = [];
                    for (let i = 0; i < 5; i++) { rd.addMemo = null; const t = T(); regRingListPlain(spec, 'main', null, [tok], 0, null, { mode: 'add', filter: f }); ts.push(T() - t); }
                    res[name] = { med: +ts.slice().sort((a, b) => a - b)[2].toFixed(1), first: +ts[0].toFixed(1) };
                }
                const cold = []; for (const [name, f] of sw.slice(1, 5)) { rd.lk = rd.lkp = rd.lkt = undefined; rd.addMemo = null; const t = T(); regRingListPlain(spec, 'main', null, [tok], 0, null, { mode: 'add', filter: f }); cold.push(name + ' ' + (T() - t).toFixed(1)); }
                res.coldLK = cold.join(', ');
                return res; })()`);
            out.push(r); console.log(JSON.stringify(r));
        }
    } finally { await h.close(); }
})().catch(e => { console.log('ERR', e && e.stack); process.exit(1); });
