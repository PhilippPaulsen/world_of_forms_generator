// Auftrag 221: Pixeltest Truchet-Füllpass unter einem Feld-Netz (Netzart 1). Nicht in L2 (braucht Canvas).
// Lauf: Repo-Wurzel ausliefern, Seite im Browser öffnen, diese Datei einspritzen, dann
//   await feldFuellpassPixel()            -> { triangle: {...}, square: {...}, hex: {...}, ok }
// Je Form: Truchet-Szene aufbauen, Bild ohne Netz gegen Bild unter Sinus 0,001 (Feld) vergleichen, Auto-Fill an und aus.
// Die Truchet-Ansichtsverschiebung wird für die Messung auf 0 gezwungen (seit Auftrag 217 entfällt sie unter einem Netz,
// sonst misst man den Sprung um den Anker statt der Flächen). Schwelle je Pixel: RGB-Summe > 30. Ziel: <= 0,1 % bei Auto-Fill an.
// Messung wie in Auftrag 218 (_Plaene/Netzart1-Artefakt-Analyse.md). Der Seitenzustand wird danach auf "kein Netz" zurückgesetzt.
(function () {
  const LIMIT = 0.1;
  const SCENES = {
    triangle: { ord: 4, sym: 'rotation_reflection6', lines: [[11, 10]], tr: { group: 'p6', triangleSize: 3, seed: 2 } },   // Szene vom 8.12. (Artefakt.json)
    square: { ord: 3, seedL: 777, nL: 4, tr: { group: 'p4', quarterSize: 2, seed: 0 } },
    hex: { ord: 4, seedL: 11, nL: 3, tr: { group: 'p6', hexSize: 1, seed: 0 } },
  };
  const SIN = w => ({ x: { kind: 'trig', w }, y: 'same', repeat: false, domain: 'field' });
  const canvasEl = () => document.querySelector('#canvas-container canvas');
  const snap = () => { const k = canvasEl(); return k.getContext('2d').getImageData(0, 0, k.width, k.height).data; };
  const diffPct = (A, B) => {
    let d = 0;
    for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 30) d++;
    return +(100 * d / (A.length / 4)).toFixed(3);
  };
  const ready = async ms => {
    const t0 = performance.now();
    while (performance.now() - t0 < ms) {
      const s = Truchet.state;
      if (s && s.error) return 'Fehler: ' + s.error;
      if (s && s.layer && s.layer.quarterResult && !s.phase) { redraw(); if (Truchet.fillPass()) return true; }   // erst messen, wenn der Füllpass steht (frische Seite)
      await new Promise(r => setTimeout(r, 100));
    }
    return 'Zeitüberschreitung';
  };
  // Auf frischer Seite ändert sich das Bild nach "fertig" noch (gemessen 4,2 % nach 1,5 s, ohne Netz): warten, bis zwei Bilder im Abstand von 400 ms gleich sind.
  const settle = async ms => {
    const t0 = performance.now(); redraw(); let A = snap();
    while (performance.now() - t0 < ms) {
      await new Promise(r => setTimeout(r, 400)); redraw(); const B = snap();
      if (diffPct(A, B) === 0) return true;
      A = B;
    }
    return false;
  };
  async function scene(shape) {
    const C = SCENES[shape];
    Truchet.configure({ enabled: false }); netArtSet('off');
    const b = document.querySelector('.shape-icon-btn[data-shape=' + shape + ']');
    if (currentShape !== shape) b.click();
    if ((b.getAttribute('aria-label') || '').includes('Lage 2.')) b.click();
    projectGridSpec({ shape, ordnung: C.ord, lage: 1 }); shapeSizeFactor = 5; if (C.sym) symmetryMode = C.sym; rebuildGrid(shape);
    connections.splice(0, connections.length);
    if (C.lines) connections.push(...C.lines);
    else {
      let s = C.seedL; const R = Math.random;
      Math.random = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
      try { const rb = [...document.querySelectorAll('button')].find(x => x.getAttribute('aria-label') === 'Random Connection'); for (let i = 0; i < C.nL; i++) rb.click(); } finally { Math.random = R; }
    }
    showFaces = true; baseAutoFill = true; redraw();
    Truchet.configure({ enabled: true, quarterOnSquare: true, free: true, useWorker: true, ...C.tr });
    return ready(20000);
  }
  async function one(shape) {
    const row = { ready: await scene(shape) };
    if (row.ready !== true) return row;
    row.edges = Truchet.state.layer.connections.length;
    const orig = Truchet.appliedViewShift; Truchet.appliedViewShift = () => null;
    try {
      for (const af of [true, false]) {
        baseAutoFill = af; netArtSet('off'); row[af ? 'stableOn' : 'stableOff'] = await settle(10000); const A = snap();
        baseNetTransform = SIN(-0.001); redraw();
        row[af ? 'pctAutoFillOn' : 'pctAutoFillOff'] = diffPct(A, snap());
        row[af ? 'fillPassOn' : 'fillPassOff'] = !!Truchet.fillPass();
      }
      baseAutoFill = true; netArtSet('3c', shape === 'hex' ? { a: 2, b: 7, format: 'full' } : { a: 2, b: 8, format: 'full' }); redraw();
      row.fillPass3C = !!Truchet.fillPass();
    } finally { Truchet.appliedViewShift = orig; baseAutoFill = true; netArtSet('off'); redraw(); }
    row.ok = row.pctAutoFillOn <= LIMIT && row.fillPassOn === true && row.fillPass3C === false;
    return row;
  }
  window.feldFuellpassPixel = async function () {
    const out = {};
    for (const shape of Object.keys(SCENES)) out[shape] = await one(shape);
    out.limitPct = LIMIT;
    out.ok = Object.keys(SCENES).every(s => out[s].ok === true);
    return out;
  };
})();
