// Auftrag 254: Seitenteil der Truchet-Wächter (läuft IM Browser, wird von tools/truchet/waechter.mjs eingespritzt).
// Aus den gesicherten Wächtern (Berichte-Truchet/waechter-quelle: __h.js, __h2.js, k.js) übernommen, Verhalten unverändert:
//   Wächter 1 = K.corpus  (Truchet aus, Hash von toDataURL und SVG)
//   Wächter 3 = K.sess    (Sitzungstext und Exportdaten, Hash und Länge)
// Hash: SHA-256 (voll, 64 Zeichen). Die alten Hashes sind die ersten 16 Zeichen davon.
// Bildvergleich nur über toDataURL, nie getImageData (docs/agent-rules.md, "Image comparison across a reload").
(function () {
  const W = window.WAECHTER = {};
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const sha = async (s) => { const b = new TextEncoder().encode(s); const h = await crypto.subtle.digest('SHA-256', b); return [...new Uint8Array(h)].map((v) => v.toString(16).padStart(2, '0')).join(''); };
  W.sha = sha;

  // --- Hilfsrahmen (aus __h.js / __h2.js) ---
  const H = { _cur: null };
  H.cfg = async function (p) { Truchet.configure(p); for (let i = 0; i < 8000 && Truchet.state && Truchet.state.phase && Truchet.state.phase !== 'cancelled'; i++) await sleep(2); return Truchet.state; };
  H.set = async function (f) {
    Truchet.configure({ enabled: false }); symmetryMode = 'none';
    if (currentShape !== f.meta.shapeType) { document.querySelector('[data-shape="' + f.meta.shapeType + '"]').click(); await sleep(250); }
    symmetryMode = 'none'; projectGridSpec(f.meta.grid); rebuildGrid(f.meta.shapeType); resizeBase(f.meta.shapeSizeFactor);
    symmetryUi.setCategory(f.meta.symmetryMode === 'none' ? 'none' : 'drehling'); symmetryMode = f.meta.symmetryMode;
    connections = f.geometry.edges.map((e) => e.slice());
    const st = faceAssignmentsFor('base'); st.clear();
    for (const a of (f.meta.faceColoring && f.meta.faceColoring.base || [])) setFaceAssignment(st, a.trail, a);
    showFaces = true; showNodes = false; lineStyle.visible = true; baseAutoFill = false; redraw();
  };
  H.loadFrom = async function (url) { const r = await fetch(url); if (!r.ok) throw Error('Fixture nicht ladbar: ' + url); const f = await r.json(); H.fx = f; await H.set(f); return f; };
  H.params = (sh, free, size) => sh === 'square' ? { enabled: true, quarterOnSquare: true, group: 'p1', quarterSize: 2 } : sh === 'hex' ? { enabled: true, quarterOnSquare: true, group: 'p3', hexSize: size || 1, free } : { enabled: true, quarterOnSquare: true, group: 'p2', triangleSize: size || 1, free, seed: 2 };
  const T = 'tools/truchet/fixtures/';
  const bsp = (n) => T + encodeURIComponent('Beispiel_Fläche_' + n + '.json');
  H.S = {
    'tri-an': [bsp('an'), 'triangle', true, false], 'tri-aus': [bsp('aus'), 'triangle', true, false], 'tri-line': [bsp('an'), 'triangle', true, true],
    'hex': [T + 'i-t4-hex-drehling.json', 'hex', false, false], 'sq': [T + 'i-t4-square-drehling.json', 'square', false, false],
  };
  H.go = async function (tag, F, A) {
    const [u, sh, fr, line] = H.S[tag];
    if (H._cur !== tag) { const f = await H.loadFrom(u); if (line) connections = [f.geometry.edges[0].slice()]; H._cur = tag; }
    showFaces = F; baseAutoFill = A; await H.cfg(H.params(sh, fr)); redraw();
    return { tag, err: Truchet.state.error || '' };
  };

  // --- Wächter 1: Korpus, Truchet aus (63 = 9 Dateien x 7 Varianten) ---
  W.variants = [[1, 1, 1], [1, 0, 1], [0, 0, 1], [1, 1, 0], [1, 0, 0], [0, 1, 1], [0, 0, 0]];
  W.w1 = async function (files) {
    const out = {};
    for (let k = 0; k < files.length; k++) {
      Truchet.configure({ enabled: false }); H._cur = null; await H.loadFrom(files[k]);
      for (const [F, A, Ln] of W.variants) {
        showFaces = !!F; baseAutoFill = !!A; lineStyle.visible = !!Ln; redraw();
        const png = await sha(document.querySelector('canvas').toDataURL());
        let svg; try { svg = await sha(generateSVGString()); } catch (e) { svg = 'ERR'; }
        out['s' + k + 'v' + F + A + Ln] = { png, svg };
      }
    }
    lineStyle.visible = true; return out;
  };

  // --- Wächter 3: Sitzung und Export (15 = 5 Szenen x 3) ---
  W.w3 = async function () {
    const out = {};
    for (const tag of ['tri-an', 'tri-aus', 'tri-line', 'hex', 'sq']) {
      Truchet.configure({ enabled: false }); H._cur = null;
      for (const [F, A] of [[1, 1], [1, 0], [0, 1]]) {
        const key = tag + 'F' + F + 'A' + A, g = await H.go(tag, !!F, !!A);
        if (g.err) { out[key] = { fehler: g.err }; continue; }
        redraw();
        let s, e;
        try { const r = serializeSession(buildSessionSnapshot(collectSessionState(window.symmetryUi, { buildSizes: true }), 0)); s = r.ok ? { sha: await sha(r.text), laenge: r.text.length } : { fehler: 'toolarge' }; } catch (x) { s = { fehler: String(x.message).slice(0, 60) }; }
        try { const d = buildExportData(null); delete d.exportedAt; const t = JSON.stringify(d); e = { sha: await sha(t), laenge: t.length }; } catch (x) { e = { fehler: String(x.message).slice(0, 60) }; }
        out[key] = { sitzung: s, export: e };
      }
    }
    Truchet.configure({ enabled: false }); return out;
  };
})();
