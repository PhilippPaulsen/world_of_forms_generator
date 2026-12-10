// Auftrag 229: Pixeltest für das Aussortieren beim Dreieck (core/tiling.js, tileTriangle). Nicht in L2 (braucht Canvas).
// Lauf: Repo-Wurzel ausliefern, index.html im Browser öffnen, diese Datei einspritzen, dann
//   await dreieckAussortieren()                 -> Matrix: je Szene und Zustand die Pixel, die sich gegen das Bild OHNE Aussortieren unterscheiden (Ziel 0)
//   await dreieckGegenprobe()                   -> dieselbe Messung gegen zwei absichtlich falsche Prüfungen (Basis-Ecken; ohne Ansichtsverschiebung): muss > 0 melden
//   await dreieckZeitSvg()                      -> Median aus 7 redraw() mit und ohne Aussortieren, SVG-Polygone im Canvas und SVG-Größe
//   dreieckVorNeuladen(i); Seite neu laden; Datei neu einspritzen; await dreieckNachNeuladen()   -> Zustand "Neuladen" für Szene i (zweiphasig über sessionStorage)
// Die Vergleichsbilder entstehen im selben Tab: tileTriangle wird für ein Bild durch eine Fassung ersetzt, die aus dem Quelltext der geladenen
// Funktion gebaut ist (Referenz: der Aussortier-Test ist abgeschaltet; falsche Varianten: Radius aus den Basis-Ecken bzw. Canvas ohne Ansichtsverschiebung),
// und danach zurückgesetzt. Gezählt wird jedes Pixel, in dem sich irgendein Kanal unterscheidet (Schwelle 0).
(function () {
  const CUR = tileTriangle;   // die geladene Fassung (mit Aussortieren)
  const SRC = CUR.toString();
  const edit = (pairs) => { let t = SRC; for (const [a, b] of pairs) { if (t.split(a).length !== 2) throw Error('Variante: Text nicht genau einmal gefunden: ' + a.slice(0, 60)); t = t.replace(a, b); } return (0, eval)('(' + t + ')'); };
  const VAR = {
    ref: () => edit([['const outside = (() => {', 'const outside = null && (() => {']]),
    basisEcken: () => edit([['reach(cellFaces.nodes)', 'reach(outerCorners)'], ['reach(nodeArr)', 'reach(outerCorners)']]),
    ohneVerschiebung: () => edit([["const shift = typeof Truchet !== 'undefined' ? Truchet.appliedViewShift() : null;", 'const shift = null;']]),
  };
  const canvasEl = () => document.querySelector('#canvas-container canvas');
  const snap = () => { const k = canvasEl(); return k.getContext('2d').getImageData(0, 0, k.width, k.height).data; };
  const diffPx = (A, B) => { let d = 0; for (let i = 0; i < A.length; i += 4) if (A[i] !== B[i] || A[i + 1] !== B[i + 1] || A[i + 2] !== B[i + 2] || A[i + 3] !== B[i + 3]) d++; return d; };
  const pct = (d) => +(100 * d / (canvasEl().width * canvasEl().height)).toFixed(3);
  const withTile = (f, fn) => { window.tileTriangle = f; try { return fn(); } finally { window.tileTriangle = CUR; } };
  // Bild mit Aussortieren gegen Bild mit Fassung `v` (Standard: Referenz ohne Aussortieren), beide frisch gezeichnet.
  const compare = (v) => { const f = (v || VAR.ref)(); redraw(); const A = snap(); const B = withTile(f, () => { redraw(); return snap(); }); redraw(); const d = diffPx(A, B); return { px: d, pct: pct(d) }; };
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const SIN = w => ({ x: { kind: 'trig', w }, y: 'same', repeat: false, domain: 'field' });
  const NETS = {
    ohne: () => { netArtSet('off'); baseNetTransform = null; },
    sinus05: () => { netArtSet('off'); baseNetTransform = SIN(-0.5); },
    sinus099: () => { netArtSet('off'); baseNetTransform = SIN(-0.99); },
    tangens05: () => { netArtSet('off'); baseNetTransform = SIN(0.5); },
    geometrisch05: () => { netArtSet('off'); baseNetTransform = { x: { kind: 'geometric', w: 0.5 * Math.log(8), alternate: false }, y: 'same', repeat: false, domain: 'field' }; },
    '3C a1b8': () => { baseNetTransform = null; netArtSet('3c', { a: 1, b: 8, format: 'full' }); },
    '3C a2b8': () => { baseNetTransform = null; netArtSet('3c', { a: 2, b: 8, format: 'full' }); },
  };
  // Szene vom 8.12. (Masche 3 wie 221/228) und dieselbe Szene mit Masche 1.
  const SCENES = [];
  for (const mesh of [1, 3]) for (const net of Object.keys(NETS)) SCENES.push({ name: 'M' + mesh + ' ' + net, mesh, net, lage: 1 });
  SCENES.push({ name: 'M3 ohne Lage 2', mesh: 3, net: 'ohne', lage: 2 });
  SCENES.push({ name: 'M3 sinus05 Lage 2', mesh: 3, net: 'sinus05', lage: 2 });
  SCENES.push({ name: 'M3 ohne + Ebene Versatz', mesh: 3, net: 'ohne', lage: 1, layer: { offsetX: 37, offsetY: -23 } });
  SCENES.push({ name: 'M3 ohne + Ebene Drehung', mesh: 3, net: 'ohne', lage: 1, layer: { rotation: 30 } });
  SCENES.push({ name: 'M3 sinus05 + Ebene Versatz', mesh: 3, net: 'sinus05', lage: 1, layer: { offsetX: 37, offsetY: -23 } });

  const ready = async (ms) => {
    const t0 = performance.now();
    while (performance.now() - t0 < ms) {
      const s = Truchet.state;
      if (s && s.error) return 'Fehler: ' + s.error;
      if (s && s.layer && s.layer.quarterResult && !s.phase) { redraw(); return true; }
      await sleep(100);
    }
    return 'Zeitüberschreitung';
  };
  // Nach "fertig" ändert sich das Bild auf frischer Seite noch (221): warten, bis zwei Bilder im Abstand von 400 ms gleich sind.
  const settle = async (ms) => { const t0 = performance.now(); redraw(); let A = snap(); while (performance.now() - t0 < ms) { await sleep(400); redraw(); const B = snap(); if (diffPx(A, B) === 0) return true; A = B; } return false; };
  async function build(S) {
    Truchet.configure({ enabled: false }); netArtSet('off'); baseNetTransform = null;
    additionalLayers.length = 0; timeline = null; activeLayer = 'base';
    const b = document.querySelector('.shape-icon-btn[data-shape=triangle]');
    if (currentShape !== 'triangle') b.click();
    const isL2 = () => (b.getAttribute('aria-label') || '').includes(', Lage 2.');   // aktiver Knopf: "Dreieck, Lage 2. Erneut klicken: Lage 1"
    if ((S.lage === 2) !== isL2()) b.click();
    projectGridSpec({ shape: 'triangle', ordnung: 4, lage: S.lage }); shapeSizeFactor = 5; symmetryMode = 'rotation_reflection6'; rebuildGrid('triangle');
    connections.splice(0, connections.length); connections.push([11, 10]);
    showFaces = true; baseAutoFill = true; redraw();
    if (S.layer) {
      addLayer(); const L = additionalLayers[additionalLayers.length - 1];
      L.connections = [[3, 7], [7, 12]].filter(c => L.nodes.some(n => n.id === c[0]) && L.nodes.some(n => n.id === c[1]));
      Object.assign(L, S.layer); L.showFaces = true; activeLayer = 'base';
    }
    Truchet.configure({ enabled: true, quarterOnSquare: true, free: true, useWorker: true, group: 'p6', triangleSize: S.mesh, seed: 2 });
    const r = await ready(30000);
    if (r !== true) return r;
    NETS[S.net](); Truchet.sync(); await settle(10000);
    return true;
  }
  const recomputeAutoFill = () => { baseAutoFill = false; Truchet.sync(); baseAutoFill = true; Truchet.sync(); };
  async function states(S) {
    const row = { szene: S.name, ready: await build(S) };
    if (row.ready !== true) return row;
    row.lage = gridSpec.lage; row.ebene = S.layer ? JSON.stringify(additionalLayers.filter(l => !l.isTruchet).map(l => [l.connections.length, l.offsetX, l.offsetY, l.rotation || 0])) : null;
    row.frisch = compare();
    const saved = [...baseFaceAssignments].map(([k, a]) => [k, a]);
    for (const [k, a] of saved) { const d = a.displayColor || [200, 100, 50]; setFaceAssignment(baseFaceAssignments, k, { ...a, displayColor: [d[2], d[0], d[1]] }); }
    Truchet.sync(); await settle(5000);
    row.farbe = compare();
    for (const [k, a] of saved) setFaceAssignment(baseFaceAssignments, k, a);
    Truchet.sync(); await settle(5000);
    showFaces = false; Truchet.sync(); await settle(5000);
    row.flaechenAus = compare();
    showFaces = true; recomputeAutoFill(); await settle(5000);
    row.flaechenAn = compare();
    NETS.ohne(); Truchet.sync(); await settle(5000);
    row.netzAus = compare();
    row.viewShift = JSON.stringify(Truchet.appliedViewShift());
    row.ok = ['frisch', 'farbe', 'flaechenAus', 'flaechenAn', 'netzAus'].every(k => row[k].px === 0);
    return row;
  }
  // Zeitleiste: zwei Schlüsselbilder (Ebenen), mit gekoppeltem Netz (Sinus 0,3 und 0,7 je Schlüsselbild) und ohne Netz; Bild bei 0,5.
  async function timelineRow(withNet) {
    const S = { name: 'Zeitleiste ' + (withNet ? 'mit Netz' : 'ohne Netz'), mesh: 3, net: 'ohne', lage: 1 };
    const row = { szene: S.name, ready: await build(S) };
    if (row.ready !== true) return row;
    for (const [k, conns] of [[0, [[11, 10], [3, 7]]], [1, [[11, 10], [7, 12]]]]) {   // gleiche Linienzahl je Schlüsselbild (addLayerToTimeline prüft sie)
      addLayer(); const L = additionalLayers[additionalLayers.length - 1];
      L.connections = conns.filter(c => L.nodes.some(n => n.id === c[0]) && L.nodes.some(n => n.id === c[1])); L.showFaces = true;
      activeLayer = additionalLayers.length - 1; addLayerToTimeline();
      if (withNet) { baseNetTransform = SIN(k === 0 ? -0.3 : -0.7); recaptureTimelineKeyframeNet(k); }
    }
    activeLayer = 'base'; baseNetTransform = null;
    setTimelineProgress(0.5); Truchet.sync(); await settle(10000);
    row.keyframes = timeline ? timeline.keyframeLayerIds.length : 0; row.netCoupled = typeof timelineNetCoupled === 'function' ? timelineNetCoupled() : null;
    row.frame = compare();
    row.ok = row.frame.px === 0 && row.keyframes === 2 && row.netCoupled === withNet;
    return row;
  }
  window.dreieckZeitleiste = async function () { const out = [await timelineRow(true), await timelineRow(false)]; additionalLayers.length = 0; timeline = null; NETS.ohne(); redraw(); return out; };
  window.dreieckAussortieren = async function (only) {
    const out = [];
    for (const S of SCENES) if (!only || only.includes(S.name)) out.push(await states(S));
    if (!only) { out.push(await timelineRow(true)); out.push(await timelineRow(false)); }
    additionalLayers.length = 0; timeline = null; NETS.ohne(); redraw();
    return { rows: out, ok: out.every(r => r.ok === true) };
  };
  // Gegenprobe: dieselben Szenen gegen absichtlich falsche Prüfungen. Erwartet: > 0 Pixel (rot) gegen die falsche, 0 (grün) gegen die richtige Fassung.
  window.dreieckGegenprobe = async function () {
    const out = [];
    for (const name of ['M3 ohne', 'M3 sinus05']) {
      const S = SCENES.find(s => s.name === name); const r = { szene: name, ready: await build(S) };
      if (r.ready !== true) { out.push(r); continue; }
      r.richtig = compare();
      r.basisEcken = compare(VAR.basisEcken);
      r.ohneVerschiebung = compare(VAR.ohneVerschiebung);
      r.viewShift = JSON.stringify(Truchet.appliedViewShift());
      out.push(r);
    }
    NETS.ohne(); redraw();
    return out;
  };
  const median = (fn) => { const ts = []; for (let i = 0; i < 7; i++) { const t0 = performance.now(); fn(); ts.push(performance.now() - t0); } ts.sort((a, b) => a - b); return +ts[3].toFixed(1); };
  const svgStats = () => {
    const s = generateSVGString(), W = width, H = height; let all = 0, inC = 0;
    for (const m of s.matchAll(/<polygon points="([^"]+)"/g)) { all++; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const q of m[1].split(' ')) { const [x, y] = q.split(',').map(Number); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (x1 > 0 && x0 < W && y1 > 0 && y0 < H) inC++; }
    return { polygone: all, imCanvas: inC, pfade: (s.match(/<path /g) || []).length, kB: +(s.length / 1024).toFixed(0) };
  };
  // svgStats zählt "im Canvas" ohne Ansichtsverschiebung; mit Verschiebung wird das Polygon um sie versetzt geprüft.
  const svgStatsShift = () => { const v = Truchet.appliedViewShift(); if (!v) return svgStats(); const s = generateSVGString(); const W = width, H = height; let all = 0, inC = 0;
    for (const m of s.matchAll(/<polygon points="([^"]+)"/g)) { all++; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const q of m[1].split(' ')) { const [x, y] = q.split(',').map(Number); x0 = Math.min(x0, x + v.x); x1 = Math.max(x1, x + v.x); y0 = Math.min(y0, y + v.y); y1 = Math.max(y1, y + v.y); } if (x1 > 0 && x0 < W && y1 > 0 && y0 < H) inC++; }
    return { polygone: all, imCanvas: inC, pfade: (s.match(/<path /g) || []).length, kB: +(s.length / 1024).toFixed(0) }; };
  window.dreieckZeitSvg = async function () {
    const out = [];
    for (const name of ['M3 ohne', 'M3 sinus05', 'M3 3C a1b8', 'M3 3C a2b8']) {
      const S = SCENES.find(s => s.name === name); const r = { szene: name, ready: await build(S) };
      if (r.ready !== true) { out.push(r); continue; }
      const ref = VAR.ref();
      r.msNachher = median(() => redraw()); r.msVorher = withTile(ref, () => median(() => redraw()));
      r.svgNachher = svgStatsShift(); r.svgVorher = withTile(ref, () => svgStatsShift());
      out.push(r);
    }
    NETS.ohne(); redraw();
    return out;
  };
  window.dreieckVorNeuladen = async function (i) {
    const S = SCENES[i]; const r = await build(S); if (r !== true) return { ready: r };
    const t0 = performance.now(); let saved = false;
    while (performance.now() - t0 < 15000 && !saved) { await sleep(500); redraw(); saved = (sessionStorage.getItem('wof:session') || '').length > 0 && (S.net === 'ohne' || (sessionStorage.getItem('wof:session') || '').includes(S.net.startsWith('3C') ? 'projective' : 'domain')); }
    sessionStorage.setItem('dreieck229', String(i));
    return { szene: S.name, sessionSaved: saved };
  };
  window.dreieckNachNeuladen = async function () {
    const i = +sessionStorage.getItem('dreieck229'); sessionStorage.removeItem('dreieck229'); const S = SCENES[i];
    const t0 = performance.now();
    while (performance.now() - t0 < 30000) { const s = Truchet.state; if (s && s.layer && s.layer.quarterResult && !s.phase) break; await sleep(200); }
    await settle(10000); await sleep(2000); await settle(5000);
    const w = typeof netWarpBaseNow === 'function' ? netWarpBaseNow() : null;
    const row = { szene: S.name, shape: currentShape, netz: w ? (w.projective ? '3C' : 'Feld') : 'ohne', truchetKanten: Truchet.state?.layer?.connections.length || 0, fuellpass: !!Truchet.fillPass(), viewShift: JSON.stringify(Truchet.appliedViewShift()), neuladen: compare() };
    row.ok = row.neuladen.px === 0 && row.truchetKanten > 0;
    return row;
  };
  window.dreieckSzenen = SCENES.map((s, i) => i + ': ' + s.name);
})();
