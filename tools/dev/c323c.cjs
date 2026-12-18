// Auftrag 323c (Plan, nichts gebaut): Messung in Chrome mit dem Harness des Repos (tools/gallery/reg-cdp.cjs), ohne eine Datei des Repos zu ändern.
//   node c323c.cjs WORKTREE
// A) Zeiten der Kandidaten auf der Seite (Hauptthread, gleiche Rechnung wie im Worker): Zerlegung, Nachbarn, Werte aller "add"-Kandidaten (openEnds, touchesEdge, qMid),
//    Sortierung, erste Seite (48 Kacheln als Daten via _regRingItem, SVG-Markup via regTileSVG). Je Netz eine Wanderung von 1 bis 6 Orbits.
// B) Studio-Übergabe: die Kombination (5 bis 8 Orbits) als v2-Link (catalogLinkV2 wie regStudioHref), im Studio geöffnet; verglichen werden die Tokens, der Name,
//    das Bild der Elementarstücke (sigFingerprint) und das Leinwandbild über toDataURL vor und nach einem Neuladen (MT-1).
'use strict';
const path = require('path'), fs = require('fs'), crypto = require('crypto');
const WT = process.argv[2];
const { open, sleep } = require(path.join(WT, 'tools/gallery/reg-cdp.cjs'));
const OUT = __dirname;
const NETS = [['square', 4, 1, 6], ['hex', 6, 2, 8], ['hex', 9, 2, 6], ['hex', 12, 1, 5], ['triangle', 12, 2, 7]];

const PAGE_HELPERS = `
window.__m = (shape, ordnung, lage, K) => {
  const T = () => performance.now(), grid = regNetSpec(shape, ordnung, lage), out = { net: gridCodeFor(grid), steps: [] };
  let t = T(); _regBuild(grid); out.buildMs = T() - t;
  t = T(); const rd = regRingEnsure(grid); out.ensureMs = T() - t;
  const table = getLineKeyTable(grid), P = table._pts, ids = [...P.keys()], cell = _regRingCell(grid.shape, grid.ordnung);
  let cx = 0, cy = 0; for (const c of cell.poly) { cx += c.x / cell.poly.length; cy += c.y / cell.poly.length; }
  const sc = f => cell.poly.map(c => ({ x: cx + (c.x - cx) * f, y: cy + (c.y - cy) * f })), hi = sc(0.5 - 1e-7), ho = sc(0.5 + 1e-7);
  const clip = (A, B, poly) => { let t0 = 0, t1 = 1; const dx = B.x - A.x, dy = B.y - A.y; for (let i = 0; i < poly.length; i++) { const P0 = poly[i], P1 = poly[(i + 1) % poly.length], nx = -(P1.y - P0.y), ny = P1.x - P0.x, num = nx * (A.x - P0.x) + ny * (A.y - P0.y), den = nx * dx + ny * dy; if (Math.abs(den) < 1e-15) { if (num < 0) return 0; continue; } const tt = -num / den; if (den > 0) t0 = Math.max(t0, tt); else t1 = Math.min(t1, tt); if (t0 > t1) return 0; } return (t1 - t0) * Math.hypot(dx, dy); };
  t = T();
  const n = table.entries.length, inner = new Float64Array(n), tot = new Float64Array(n);
  for (let e = 0; e < n; e++) { const pr = rd.pieces[e]; if (!pr) continue; for (let i = 0; i < pr.length; i += 2) { const A = P.get(ids[pr[i]]), B = P.get(ids[pr[i + 1]]), L = Math.hypot(A.x - B.x, A.y - B.y); inner[e] += (clip(A, B, hi) + clip(A, B, ho)) / 2; tot[e] += (rd.g.mask[pr[i]] & rd.g.mask[pr[i + 1]]) ? L / 2 : L; } }
  out.qMidElemMs = T() - t;
  const qOf = img => { let a = 0, b = 0; for (const e of img) { a += inner[e]; b += tot[e]; } return b > 1e-12 ? (a / b) / 0.25 : 0; };
  let S = [rd.E.length >> 1];
  for (let k = 1; k <= K; k++) {
    const s = { k };
    t = T(); const nb = _regRingNeighbours(rd, S), add = nb.list.filter(h => h.dir > 0); s.nbMs = T() - t; s.cands = add.length;
    t = T(); const vals = add.map(h => { const f = []; for (const id of h.image) for (const x of rd.pieces[id]) f.push(x); const st = _regRingStats(rd.g, f); return { h, C: st.openEnds === 0, E: st.touchesEdge >= 1, D: qOf(h.image) > 1.2, v: Math.round(h.value * 1e9), r: rd.rank[h.rep] }; }); s.statsMs = T() - t;
    t = T(); vals.sort((a, b) => (b.C - a.C) || (b.E - a.E) || (a.v - b.v) || (a.r - b.r)); s.sortMs = T() - t;
    s.closed = vals.filter(x => x.C).length; s.edge = vals.filter(x => x.E).length; s.dense = vals.filter(x => x.D).length; s.all3 = vals.filter(x => x.C && x.E && x.D).length;
    const centre = _regRingPattern(grid, table, rd, S, nb.IS);
    t = T(); const page = vals.slice(0, 48).map(x => _regRingItem(grid, table, rd, S, x.h, centre)); s.pageDataMs = T() - t;
    t = T(); const net = _regNet(regNetSpec(shape, ordnung, lage)); let html = ''; for (const p of page) html += regTileSVG(net, { file: p.file, key: null, multi: true, conns: p.conns }, false, undefined, 'mz'); s.pageSvgMs = T() - t; s.svgKB = Math.round(html.length / 1024);
    s.total = s.nbMs + s.statsMs + s.sortMs + s.pageDataMs;
    out.steps.push(s);
    if (k === K) { out.centre = { orbits: centre.orbits, name: centre.name, file: centre.file, display: centre.display, conns: centre.conns }; break; }
    if (!vals.length) break;
    S = S.concat([vals[0].h.rep]).sort((a, b) => a - b);
  }
  out.link = catalogLinkV2({ grid: { shape, ordnung, lage }, lines: out.centre.orbits });
  out.fp = sigFingerprint(sigFormFromKeys(grid, out.centre.orbits.map(tk => parseLineKey(tk)))).fingerprint; out.fpName = out.centre.name ? sigFingerprint(sigParseFile(out.centre.name).form).fingerprint : null;
  out.svg = regTileSVG(_regNet(regNetSpec(shape, ordnung, lage)), { file: out.centre.file, key: null, multi: true, conns: out.centre.conns }, false, undefined, 'mc');
  for (const s of out.steps) for (const k in s) if (typeof s[k] === 'number' && !Number.isInteger(s[k])) s[k] = +s[k].toFixed(2);
  for (const k of ['buildMs', 'ensureMs', 'qMidElemMs']) out[k] = +out[k].toFixed(1);
  return out;
};`;

(async () => {
    const h = await open(WT);
    if (!h) { console.log('no Chrome'); process.exit(1); }
    const res = { chrome: await h.ev('navigator.userAgent'), nets: [] };
    try {
        for (const [shape, ordnung, lage, K] of NETS) {
            await h.load(1440, 900, '');
            await h.ev(PAGE_HELPERS);
            const r = await h.ev(`__m(${JSON.stringify(shape)}, ${ordnung}, ${lage}, ${K})`);
            // the register picture of the combination as a PNG (SVG -> Image -> helper canvas -> toDataURL; for the eye only)
            fs.writeFileSync(path.join(OUT, 'studio-' + r.net + '-register.svg'), r.svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'));
            delete r.svg;
            // B) the studio
            const url = r.link;
            const studio = async () => {
                await h.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
                const port = (await h.ev('location.port'));
                await h.send('Page.navigate', { url: `http://127.0.0.1:${port}/${url}` });
                for (let i = 0; i < 200; i++) { await sleep(50); const ok = await h.ev(`typeof connections !== 'undefined' && connections.length > 0 && !!document.querySelector('canvas')`).catch(() => false); if (ok) break; }
                await sleep(800);
                return h.ev(`(() => {
                    const spec = baseGridSpecNow(), nm = gridDisplayNameFor(spec, connections, symmetryMode);
                    const keys = nm ? nm.tokens.map(t => t.key) : [];
                    const fp = keys.length ? sigFingerprint(sigFormFromKeys(spec, keys)).fingerprint : null;
                    const cv = document.querySelector('canvas'), aux = document.createElement('canvas'); aux.width = cv.width; aux.height = cv.height; aux.getContext('2d', { willReadFrequently: true }).drawImage(cv, 0, 0);
                    return { spec, conns: connections.length, ascii: nm && nm.ascii, tokens: nm ? nm.tokens.map(t => t.token) : null, fp, status: (document.getElementById('pattern-name-status') || {}).textContent || null, png: aux.toDataURL('image/png'), rejection: typeof catalogTransportRejection !== 'undefined' ? catalogTransportRejection : null, href: location.href.length };
                })()`);
            };
            const a = await studio();
            const shot = await h.send('Page.captureScreenshot', { format: 'png' });
            fs.writeFileSync(path.join(OUT, 'studio-' + r.net + '.png'), Buffer.from(shot.data, 'base64'));
            const b = await studio();   // reload: the same link again (MT-1: toDataURL both times, no getImageData)
            const hash = s => crypto.createHash('sha1').update(s || '').digest('hex').slice(0, 16);
            r.studio = {
                urlLength: url.length, conns: a.conns, orbits: r.centre.orbits.length, tokensEqual: JSON.stringify(a.tokens) === JSON.stringify(r.centre.orbits.slice().sort()) || JSON.stringify((a.tokens || []).slice().sort()) === JSON.stringify(r.centre.orbits.slice().sort()),
                tokens: a.tokens, ascii: a.ascii, status: a.status, fpEqual: a.fp === r.fp && a.fp === r.fpName, fp: a.fp, rejection: a.rejection, png1: hash(a.png), png2: hash(b.png), pngEqual: a.png === b.png, spec: a.spec,
            };
            delete r.centre.conns;
            res.nets.push(r);
            console.log(JSON.stringify({ net: r.net, ensureMs: r.ensureMs, steps: r.steps.map(s => [s.k, s.cands, s.total, s.statsMs]), studio: r.studio }));
        }
    } finally { await h.close(); }
    fs.writeFileSync(path.join(OUT, 'chrome-323c.json'), JSON.stringify(res, null, 1));
})().catch(e => { console.log('ERR', e && e.stack); process.exit(1); });
