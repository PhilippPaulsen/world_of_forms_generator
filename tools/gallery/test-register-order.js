// tools/gallery/test-register-order.js - task 319g: the tiles of every page of the register (set and order) against the state before the rebuild (b4bdcd3a).
//   node tools/gallery/test-register-order.js                      the check against tools/gallery/register-order-b4bdcd3a.json
//   node tools/gallery/test-register-order.js --record ROOT OUT    write the reference from the page in ROOT (the state before the rebuild)
// Main group: the whole sequence of file names of a page is the same. Rotation forms: the SET of a page is the same, the sequence of the rotation forms (h >= 0) for itself and of the mirror forms
// (h < 0) for itself are the same (the mirror form now stands behind its rotation form, so the mixed sequence differs on purpose).
// Nets 4q1, 6*2, 3d1, 12q1, 9*2; tile sizes s / m / l at 1280, 768 and 375 px; per net and size the pages 1, 2, the middle and the last. Without Chrome: "SKIPPED", exit 3.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { open } = require('./reg-cdp.cjs');
const ROOT = path.join(__dirname, '..', '..'), REF = path.join(__dirname, 'register-order-b4bdcd3a.json');
const NETS = [['square', 4, 1], ['hex', 6, 2], ['triangle', 3, 1], ['square', 12, 1], ['hex', 9, 2]];
const WIDTHS = [[1280, 800], [768, 1024], [375, 667]], SIZES = ['s', 'm', 'l'], GROUPS = ['main', 'rotation'];
const sha = a => crypto.createHash('sha1').update(a.join('|')).digest('hex').slice(0, 12);
async function dump(h, only) {
    const out = {};
    for (const [w, hh] of WIDTHS) {
        await h.load(w, hh); await h.ev('localStorage.clear()');
        for (const net of NETS) for (const grp of GROUPS) for (const size of SIZES) {
            if (only && !only(w, net, grp, size)) continue;
            await h.ev(`regSetState('size', ${JSON.stringify(size)}); regSetState('group', ${JSON.stringify(grp)}); regSetNet(${JSON.stringify(net[0])}, ${net[1]}, ${net[2]})`); await h.idle();
            const n = await h.ev('_regPageCount'), pages = [...new Set([0, 1, Math.floor((n - 1) / 2), n - 1].filter(p => p >= 0 && p < n))];
            const rec = { pages: n, p: {} };
            for (const p of pages) {
                await h.ev(`regState.page = ${p}; _regAnchor = null; regRender()`); await h.idle();
                const t = await h.ev(`[...document.querySelectorAll('#reg-list button.reg-tile')].map(b => [b.getAttribute('data-file'), _regPageEntries.get(b.getAttribute('data-file')).h < 0 ? 1 : 0])`);
                const all = t.map(x => x[0]), dreh = t.filter(x => !x[1]).map(x => x[0]), spie = t.filter(x => x[1]).map(x => x[0]);
                rec.p[p] = grp === 'main' ? { n: all.length, seq: sha(all) } : { n: all.length, set: sha(all.slice().sort()), dreh: sha(dreh), spiegel: sha(spie) };
            }
            out[`${w}|${net.join('')}|${grp}|${size}`] = rec;
        }
    }
    return out;
}
(async () => {
    const rec = process.argv[2] === '--record';
    const h = await open(rec ? path.resolve(process.argv[3]) : ROOT);
    if (!h) { console.log('SKIPPED: no Chrome (set AUFNAHME_CHROME) or no WebSocket in this Node'); process.exit(3); }
    let failures = 0, checks = 0;
    try {
        const got = await dump(h);
        if (rec) { fs.writeFileSync(path.resolve(process.argv[4]), JSON.stringify(got)); console.log('recorded', Object.keys(got).length, 'configurations'); return; }
        const ref = JSON.parse(fs.readFileSync(REF, 'utf8'));
        const bad = [];
        const sabotage = [['rotation page in reverse order', 'es = rotation ? _regRotationOrder(f) : f.main', 'es = rotation ? _regRotationOrder(f).reverse() : f.main', 'rotation'], ['main page in reverse order', 'es = rotation ? _regRotationOrder(f) : f.main', 'es = rotation ? _regRotationOrder(f) : f.main.slice().reverse()', 'main'], ['a mirror form dropped', 'placed.add(m.file); out.push(m); }', 'placed.add(m.file); }', 'rotation'], ['a family dropped from the page', 'for (const f of v.families) {', 'for (const f of v.families.slice(0, -1)) {', 'main']];
        for (const k of Object.keys(ref)) { checks++; if (JSON.stringify(ref[k]) !== JSON.stringify(got[k])) { failures++; bad.push(k); } }
        console.log(`${failures ? 'FAIL' : 'PASS'}  (a) ${checks} configurations (net x group x size x width) show the same tiles on the same pages` + (bad.length ? '  [' + bad.slice(0, 6).join(', ') + ']' : ''));
        // sabotage: a broken order (reverse, a dropped form or family) must turn the comparison red (a reduced set: 4q1 and 9*2 at 1280, size m)
        const JS = fs.readFileSync(path.join(ROOT, 'gallery-register.js'), 'utf8');
        const only = grp => (w, net, g, size) => w === 1280 && size === 'm' && g === grp && (net[1] === 4 || net[1] === 9);
        for (const [name, from, to, grp] of sabotage) {
            checks++;
            if (JS.split(from).length !== 2) { failures++; console.log(`FAIL  sabotage "${name}": the marker occurs ${JS.split(from).length - 1} times (must be exactly 1)`); continue; }
            h.over.js = JS.replace(from, to);
            const g2 = await dump(h, only(grp)); h.over.js = null;
            const red = Object.keys(g2).length > 0 && Object.keys(g2).some(k => JSON.stringify(ref[k]) !== JSON.stringify(g2[k]));
            if (!red) failures++;
            console.log(`${red ? 'PASS' : 'FAIL'}  sabotage "${name}" turns the comparison red`);
        }
        console.log(`${checks} checks, ${failures} failed`);
    } finally { await h.close(); }
    process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
