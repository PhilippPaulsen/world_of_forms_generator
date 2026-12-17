// tools/dev/record-323b.cjs - Auftrag 323b: Aufnahmen der Formorgel (PNG) in Chrome: Mitte mit 8 Nachbarn, Rand, Fehlerzustand, Reduced Motion bei 1100 x 800 und 1440 x 900 (Hilfsdatei, kein Test, nicht in proof.sh).
//   WOF_ROOT=<Arbeitsbaum> node tools/dev/record-323b.cjs <Ausgabeordner>
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = process.env.WOF_ROOT || path.join(__dirname, '..', '..');
const { open } = require(path.join(ROOT, 'tools/gallery/reg-cdp.cjs'));
const OUT = process.argv[2];
(async () => {
    const h = await open(ROOT); if (!h) { console.log('SKIPPED: no Chrome'); return; }
    const ev = h.ev, sleep = h.sleep;
    const ready = async () => { for (let i = 0; i < 600; i++) { if (await ev(`document.getElementById('organ') && _organSt.status !== 'loading' && document.getElementById('organ').getAttribute('aria-busy') === 'false'`)) break; await sleep(20); } await sleep(350); };
    const shot = async name => { const r = await h.send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(r.data, 'base64')); console.log(name); };
    const arrow = async k => { const c = k === 'ArrowLeft' ? 37 : 39; await h.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: k, code: k, windowsVirtualKeyCode: c, nativeVirtualKeyCode: c }); await h.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k, windowsVirtualKeyCode: c, nativeVirtualKeyCode: c }); await ready(); };
    try {
        for (const [w, hh] of [[1100, 800], [1440, 900]]) {
            const tag = w + 'x' + hh;
            await h.load(w, hh);
            const f = await ev(`document.querySelector('#reg-list .reg-tile').getAttribute('data-file')`);
            await ev(`regSelToggle(${JSON.stringify(f)})`);
            for (let i = 0; i < 200 && !(await ev(`!!document.getElementById('reg-play')`)); i++) await sleep(25);
            await h.click('#reg-play'); await ready();
            await shot(tag + '-1-start-am-eintrag');   // at a register entry: no lighter neighbour
            await arrow('ArrowLeft'); await shot(tag + '-2-rand-lichtest');
            for (let i = 0; i < 3; i++) await arrow('ArrowRight');   // a few steps: lighter and denser neighbours on both sides
            await shot(tag + '-3-mitte-mit-8-nachbarn');
            const c = await h.center('#organ-right li:nth-child(2) button'); await h.mouse('mouseMoved', c); await sleep(450);
            await shot(tag + '-4-hover-differenzlinie');
            await h.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); await sleep(300);
            await shot(tag + '-5-reduced-motion');
            await h.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
            await h.mouse('mouseMoved', [3, 3]);
            for (let i = 0; i < 40; i++) { await arrow('ArrowRight'); if (await ev(`_organSt.denser === 0`)) break; }
            await arrow('ArrowRight'); await shot(tag + '-6-rand-dichtest');
            await ev(`organClose()`); await sleep(100);
            await ev(`window.__orig = _regCall; window._regCall = function (op, args, chan, cb) { if (op === 'ring' && chan === 'organ') { setTimeout(() => cb(null), 10); return 0; } return window.__orig(op, args, chan, cb); }`);
            await h.click('#reg-play'); await sleep(500);
            await shot(tag + '-7-fehlerzustand');
            await ev(`window._regCall = window.__orig`);
        }
    } finally { await h.close(); }
})().catch(e => { console.log('FAIL ' + (e && e.stack || e)); process.exit(1); });
