// tools/dev/record-323d.cjs - Auftrag 323d: Aufnahmen der Kriterien-Runde 2 der Formorgel (PNG) in Chrome bei 1100 x 800 und 1440 x 900 (Hilfsdatei, kein Test, nicht in proof.sh).
// Kopfzeile mit acht Schaltern, je ein neuer Schalter mit Treffern, alle vier neuen ohne Treffer, Nahaufnahme der Gruppen (Titel als Textdatei),
// Same turn: je ein Beispiel in 4q1 und 6*2 (Mitte allein, Kandidat mit gleichem Schwung, Kandidat mit dem anderen Schwung; die hinzugefuegte Linie liegt gestrichelt ueber der Mitte, keine Zahlen).
//   WOF_ROOT=<Arbeitsbaum> node tools/dev/record-323d.cjs <Ausgabeordner>
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = process.env.WOF_ROOT || path.join(__dirname, '..', '..');
const { open } = require(path.join(ROOT, 'tools/gallery/reg-cdp.cjs'));
const OUT = process.argv[2];
(async () => {
    const h = await open(ROOT); if (!h) { console.log('SKIPPED: no Chrome'); return; }
    const ev = h.ev, sleep = h.sleep;
    const ready = async () => { for (let i = 0; i < 1200; i++) { if (await ev(`document.getElementById('organ') && _organSt.status === 'ready' && document.getElementById('organ').getAttribute('aria-busy') === 'false'`)) break; await sleep(25); } await sleep(200); };
    const shot = async (name, clip) => { const r = await h.send('Page.captureScreenshot', Object.assign({ format: 'png' }, clip ? { clip: Object.assign({ scale: 1 }, clip) } : {})); fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(r.data, 'base64')); console.log(name); };
    const tips = [], notes = [];
    await h.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });   // the marker of a candidate stands still (full line, dashed) instead of pulsing
    try {
        for (const [w, hh] of [[1100, 800], [1440, 900]]) {
            const tag = w + 'x' + hh;
            await h.load(w, hh);
            for (let i = 0; i < 400 && !(await ev(`document.getElementById('reg-list').getAttribute('aria-busy') === 'false' && !!document.querySelector('#reg-list .reg-tile')`)); i++) await sleep(50);
            await ev(`organOpen({ sel: ['32a'], returnFile: null })`); await ready();   // 4q1 32a: every new criterion has hits (1 / 20 / 5 / 9 candidates)
            await shot(tag + '-1-start-acht-schalter');
            let n = 2;
            for (const id of ['family', 'node', 'parallel', 'turn']) {
                await h.click('#organ-crit-' + id); await ready();
                await h.mouse('mouseMoved', [3, 3]); await sleep(100);
                await shot(tag + '-' + (n++) + '-' + id);
                notes.push(tag + ' ' + id + ': ' + (await ev(`_organSt.total + ' of ' + _organSt.totalAll`)));
                await h.click('#organ-crit-' + id); await ready();
            }
            for (const id of ['family', 'node', 'parallel', 'turn']) { await h.click('#organ-crit-' + id); await ready(); }
            await h.mouse('mouseMoved', [3, 3]); await sleep(100);
            await shot(tag + '-6-alle-vier-ohne-treffer');
            const r = await ev(`(() => { const b = document.querySelector('#organ-crit').getBoundingClientRect(); return { x: b.left - 12, y: b.top - 8, width: b.width + 24, height: b.height + 16, titles: [...document.querySelectorAll('#organ-crit button')].map(e => e.title + ' | aria-label=' + e.getAttribute('aria-label') + ' | aria-pressed=' + e.getAttribute('aria-pressed')) }; })()`);
            tips.push(tag + ':\n  ' + r.titles.join('\n  '));
            await shot(tag + '-7-kopfzeile-nah', { x: r.x, y: r.y, width: r.width, height: r.height });
            for (const id of ['family', 'node', 'parallel', 'turn']) { await h.click('#organ-crit-' + id); await ready(); }
            // Same turn: one example in 4q1 and one in 6*2: the centre alone, a candidate with the same swing (turn on), a candidate with the other swing (turn off)
            for (const [shape, ord, lage, name] of [['square', 4, 1, '4q1'], ['hex', 6, 2, '6x2']]) {
                await ev(`organClose()`); await sleep(100);
                await ev(`regSetNet(${JSON.stringify(shape)}, ${ord}, ${lage})`);
                for (let i = 0; i < 400 && !(await ev(`document.getElementById('reg-list').getAttribute('aria-busy') === 'false' && !!document.querySelector('#reg-list .reg-tile')`)); i++) await sleep(50);
                const pick = await ev(`(() => {
                    const spec = regNetSpec(${JSON.stringify(shape)}, ${ord}, ${lage}), g = spec, table = getLineKeyTable(g);
                    const L = (sel, f) => regRingListPlain({ shape: spec.shape, ordnung: spec.ordnung, lage: spec.lage }, 'main', null, sel, 0, null, { mode: 'add', filter: f });
                    const rd = regRingEnsure(g); L(['${ord === 4 ? '32a' : '21a'}'], { turn: true });
                    const obl = tk => { const e = table.byToken.get(tk), A = table._pts.get(e.pairs[0][0]), B = table._pts.get(e.pairs[0][1]), th = Math.atan2(B.y - A.y, B.x - A.x); return Math.abs(Math.sin((spec.shape === 'square' ? 4 : 6) * th)) > 0.1; };   // a leaning line: not a multiple of 45 (30) degrees
                    const tryTok = tk => { const e = table.byToken.get(tk); if (!e || !rd.lkt[e.index] || !obl(tk)) return null; const w = rd.lkt[e.index], same = L([tk], { turn: true }), all = L([tk], {});
                        const so = same.items.find(x => obl(x.add) && rd.lkt[table.byToken.get(x.add).index] === w); if (!so) return null;
                        const sameNames = new Set(same.items.map(x => x.name)), other = all.items.find(x => !sameNames.has(x.name) && obl(x.add) && rd.lkt[table.byToken.get(x.add).index] === -w);
                        return other ? { centre: tk, same: so.add, other: other.add, w } : null; };
                    const toks = ${ord === 4 ? "table.entries.map(e => e.token)" : "table.entries.slice(150, 900).map(e => e.token)"};
                    for (const tk of toks) { const r = tryTok(tk); if (r) return r; }
                    return null; })()`);
                notes.push(tag + ' ' + name + ' turn example: ' + JSON.stringify(pick));
                if (!pick) continue;
                await ev(`organOpen({ sel: [${JSON.stringify(pick.centre)}], returnFile: null })`); await ready();
                await h.mouse('mouseMoved', [3, 3]); await sleep(100);
                await shot(tag + '-8-drehsinn-' + name + '-a-mitte');
                await h.click('#organ-crit-turn'); await ready();
                const hov = async tok => { const sel = `#organ-grid button[data-add="${tok}"]`; await ev(`document.querySelector('${sel}').scrollIntoView({ block: 'center' })`); await sleep(100); const c = await h.center(sel); await h.mouse('mouseMoved', c); await sleep(500); };
                await hov(pick.same); await shot(tag + '-8-drehsinn-' + name + '-b-gleicher-schwung');
                await h.mouse('mouseMoved', [3, 3]);
                await h.click('#organ-crit-turn'); await ready();
                await hov(pick.other); await shot(tag + '-8-drehsinn-' + name + '-c-anderer-schwung');
                await h.mouse('mouseMoved', [3, 3]);
            }
        }
        fs.writeFileSync(path.join(OUT, 'tooltips.txt'), tips.join('\n') + '\n');
        fs.writeFileSync(path.join(OUT, 'notizen.txt'), notes.join('\n') + '\n');
    } finally { await h.close(); }
})().catch(e => { console.log('ERR', e && e.stack); process.exit(1); });
