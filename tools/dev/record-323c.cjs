// tools/dev/record-323c.cjs - Auftrag 323c: Aufnahmen der Formorgel als Kombinier-Werkzeug (PNG) in Chrome bei 1100 x 800 und 1440 x 900 (Hilfsdatei, kein Test, nicht in proof.sh).
// Start, mehrere Bausteine, Kriterien mit Treffern, Kriterien ohne Treffer, Hover auf Kandidat, Hover auf Baustein, die vier Kriterien-Schalter (Nahaufnahme, Titel als Textdatei: ein Chrome ohne Fenster
// zeichnet die Tooltips des Betriebssystems nicht), Studio-Tab mit der Kombination.
//   WOF_ROOT=<Arbeitsbaum> node tools/dev/record-323c.cjs <Ausgabeordner>
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = process.env.WOF_ROOT || path.join(__dirname, '..', '..');
const { open } = require(path.join(ROOT, 'tools/gallery/reg-cdp.cjs'));
const OUT = process.argv[2];
(async () => {
    const h = await open(ROOT); if (!h) { console.log('SKIPPED: no Chrome'); return; }
    const ev = h.ev, sleep = h.sleep;
    const ready = async () => { for (let i = 0; i < 600; i++) { if (await ev(`document.getElementById('organ') && _organSt.status === 'ready' && document.getElementById('organ').getAttribute('aria-busy') === 'false'`)) break; await sleep(25); } await sleep(150); };
    const shot = async (name, clip) => { const r = await h.send('Page.captureScreenshot', Object.assign({ format: 'png' }, clip ? { clip: Object.assign({ scale: 1 }, clip) } : {})); fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(r.data, 'base64')); console.log(name); };
    const add = async i => { await h.click(`#organ-grid li:nth-child(${i}) button`); await ready(); };
    const tips = [];
    try {
        for (const [w, hh] of [[1100, 800], [1440, 900]]) {
            const tag = w + 'x' + hh;
            await h.load(w, hh);
            const f = await ev(`document.querySelector('#reg-list .reg-tile').getAttribute('data-file')`);
            await ev(`regSelToggle(${JSON.stringify(f)})`);
            for (let i = 0; i < 200 && !(await ev(`!!document.getElementById('reg-play')`)); i++) await sleep(25);
            await h.click('#reg-play'); await ready();
            await shot(tag + '-1-start');
            for (const i of [3, 2, 5, 1]) await add(i);
            await h.mouse('mouseMoved', [3, 3]); await sleep(150);
            await shot(tag + '-2-mehrere-bausteine');
            // hover on a candidate / on a block
            let c = await h.center('#organ-grid li:nth-child(2) button'); await h.mouse('mouseMoved', c); await sleep(450);
            await shot(tag + '-5-hover-kandidat');
            c = await h.center('#organ-chosen li:nth-child(2) button'); await h.mouse('mouseMoved', c); await sleep(450);
            await shot(tag + '-6-hover-baustein');
            await h.mouse('mouseMoved', [3, 3]);
            // criteria with hits (the first block only: back to one orbit through the history)
            await ev(`organClose()`); await sleep(100);
            await ev(`regSelClear(false); regSelToggle(${JSON.stringify(f)})`);
            for (let i = 0; i < 200 && !(await ev(`!!document.getElementById('reg-play')`)); i++) await sleep(25);
            await h.click('#reg-play'); await ready();
            await h.click('#organ-crit-closed'); await ready(); await h.click('#organ-crit-centreDense'); await ready();
            await h.mouse('mouseMoved', [3, 3]); await sleep(100);
            await shot(tag + '-3-kriterien-mit-treffern');
            await h.click('#organ-crit-centreDense'); await ready(); await h.click('#organ-crit-edge'); await ready(); await h.click('#organ-crit-centreOpen'); await ready();
            await h.mouse('mouseMoved', [3, 3]); await sleep(100);
            await shot(tag + '-4-kriterien-ohne-treffer');
            // the four buttons close up (with the titles in a text file)
            const r = await ev(`(() => { const b = document.querySelector('#organ-crit').getBoundingClientRect(); return { x: b.left - 12, y: b.top - 8, width: b.width + 24, height: b.height + 16, titles: [...document.querySelectorAll('#organ-crit button')].map(e => e.title + ' | aria-label=' + e.getAttribute('aria-label') + ' | aria-pressed=' + e.getAttribute('aria-pressed')) }; })()`);
            tips.push(tag + ': ' + r.titles.join('  //  '));
            for (const [id, n] of [['closed', 7], ['edge', 8], ['centreDense', 9], ['centreOpen', 10]]) {
                await ev(`document.getElementById('organ-crit-${id}').focus()`); await sleep(80);
                const cc = await h.center('#organ-crit-' + id); await h.mouse('mouseMoved', cc); await sleep(150);
                await shot(tag + '-' + n + '-schalter-' + id, { x: r.x, y: r.y, width: r.width, height: r.height });
            }
            // the studio: a combination of 5 orbits
            await h.click('#organ-crit-edge'); await ready(); await h.click('#organ-crit-centreOpen'); await ready(); await h.click('#organ-crit-closed'); await ready();
            for (let i = 0; i < 4; i++) await add(1 + i);
            const href = await ev(`document.getElementById('organ-studio').getAttribute('href')`), port = await ev('location.port');
            await h.send('Page.navigate', { url: `http://127.0.0.1:${port}/${href}` });
            for (let i = 0; i < 200 && !(await ev(`typeof connections !== 'undefined' && connections.length > 0 && !!document.querySelector('canvas')`).catch(() => false)); i++) await sleep(50);
            await sleep(900);
            await shot(tag + '-11-studio');
        }
        fs.writeFileSync(path.join(OUT, 'tooltips.txt'), tips.join('\n') + '\n');
    } finally { await h.close(); }
})().catch(e => { console.log('ERR', e && e.stack); process.exit(1); });
