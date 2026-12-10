// Fläche, Stufe 1: layer.fillFaces (vollständige Ebenenflächen, nur Daten). Plan: reports/truchet-flaeche-plan.md, Abschnitt 2 und 4.1.
// node --test tools/truchet/fill-faces.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { read } = require('../session/fixtures.js');
const { world, snapOf, uiOf } = require('../session/scenarios.js');

const FIX = path.resolve(__dirname, 'fixtures');
const CONFIG = {
  triangle: { quarterOnSquare: true, group: 'p2', triangleSize: 1, free: true, seed: 2 },
  hex: { quarterOnSquare: true, group: 'p3', hexSize: 1, free: true },
  square: { quarterOnSquare: true, group: 'p1', quarterSize: 2 },
};
function load(ctx) {
  ctx.sb.performance = performance; ctx.sb.structuredClone = structuredClone; ctx.sb.SESSION_MAX_FREE_NODES = 5000;
  ctx.run(read('core/truchet.js'));
  return ctx;
}
// Dreieck und Sechseck: die Drehlings-Fixtures des Repos; Quadrat: das Kreuz der Sitzungstests (die Quadrat-Fixture lässt sich hier nicht belegen).
function scene(shape) {
  let ctx;
  if (shape === 'square') {
    ctx = load(world('square', 3, 4, 'none'));
    ctx.run('connections = [[2,5],[4,5],[5,6],[5,8]]');
  } else {
    const f = JSON.parse(fs.readFileSync(path.join(FIX, 'i-t4-' + shape + '-drehling.json'), 'utf8')), m = f.meta;
    ctx = load(world(m.shapeType, m.grid.ordnung, m.shapeSizeFactor, m.symmetryMode));
    ctx.run('connections = ' + JSON.stringify(f.geometry.edges));
  }
  ctx.run('showFaces = true; baseAutoFill = true');
  ctx.run('Truchet.configure(' + JSON.stringify(CONFIG[shape]) + ')');
  assert.equal(ctx.get('Truchet.state.error'), '', shape);
  return ctx;
}
function triScene(group, size) {
  const f = JSON.parse(fs.readFileSync(path.join(FIX, 'i-t4-triangle-drehling.json'), 'utf8')), m = f.meta;
  const ctx = load(world(m.shapeType, m.grid.ordnung, m.shapeSizeFactor, m.symmetryMode));
  ctx.run('connections = ' + JSON.stringify(f.geometry.edges) + '; showFaces = true; baseAutoFill = true');
  ctx.run('Truchet.configure(' + JSON.stringify({ quarterOnSquare: true, group, triangleSize: size, free: true, seed: 2 }) + ')');
  assert.equal(ctx.get('Truchet.state.error'), '', group + ' ' + size);
  return ctx;
}
const ff = ctx => ctx.run('(()=>{const L=Truchet.state.layer;return L&&L.fillFaces?{faces:L.fillFaces.faces?L.fillFaces.faces.faces.length:null,ref:L.fillFaces.ref===L.quarterFaces}:null})()');
const fp = ctx => ctx.run('!!Truchet.fillPass()');
const SHAPES = ['triangle', 'hex', 'square'];

test('pointInPolygon und innerPoint: Quadrat, L-Form, Sonderfälle', () => {
  const ctx = scene('square');
  assert.equal(ctx.run('Truchet.pointInPolygon({x:1,y:1},[{x:0,y:0},{x:2,y:0},{x:2,y:2},{x:0,y:2}])'), true);
  assert.equal(ctx.run('Truchet.pointInPolygon({x:3,y:1},[{x:0,y:0},{x:2,y:0},{x:2,y:2},{x:0,y:2}])'), false);
  const p = ctx.run('Truchet.innerPoint([{x:0,y:0},{x:2,y:0},{x:2,y:2},{x:0,y:2}])');
  assert.ok(Math.abs(p.x - 1) < 0.2 && Math.abs(p.y - 1) < 0.2, JSON.stringify(p));
  const L = '[{x:0,y:0},{x:10,y:0},{x:10,y:1},{x:1,y:1},{x:1,y:10},{x:0,y:10}]';
  const q = ctx.run(`(()=>{const P=${L};const c=Truchet.innerPoint(P);return {c,inside:Truchet.pointInPolygon(c,P)}})()`);
  assert.equal(q.inside, true, JSON.stringify(q));
  assert.equal(ctx.run('Truchet.innerPoint([{x:0,y:0},{x:1,y:0},{x:2,y:0}])'), null);
});

for (const shape of SHAPES) {
  test(`${shape}: Flächenfüllung und Auto-Fill an: fillFaces vorhanden, nicht aufzählbar, nur Quellfarben oder Hintergrund`, () => {
    const ctx = scene(shape);
    const info = ff(ctx);
    assert.ok(info && info.faces > 0 && info.ref, JSON.stringify(info));
    assert.equal(fp(ctx), true);
    const r = ctx.run(`(()=>{const L=Truchet.state.layer,F=L.fillFaces.faces,src=new Set(L.quarterFaces.faces.map(f=>f.color));
      const bg=Truchet.backgroundColorOfBase(),cols=[...new Set(F.faces.map(f=>f.color))],pc=new Set((L.paintFaces?L.paintFaces.faces:[]).map(f=>f.color));
      const m=new Map(F.nodes.map(n=>[n.id,n])),ar=P=>{let a=0;for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length];a+=p.x*q.y-q.x*p.y}return Math.abs(a/2)};
      const oc=L.outerCorners,cell=ar(oc),sum=F.faces.reduce((s,f)=>s+ar(f.nodeIds.map(i=>m.get(i))),0);
      const pass=Truchet.fillPass();
      return {allKnown:cols.every(c=>src.has(c)||pc.has(c)||c===bg),hasPaint:!!L.paintFaces,paintHidden:!Object.keys(L).includes('paintFaces')&&!JSON.stringify(L).includes('paintFaces')&&!('paintFaces' in structuredClone(L))&&!('paintFaces' in {...L}),keys:Object.keys(L).includes('fillFaces'),json:JSON.stringify(L).includes('fillFaces'),
        clone:'fillFaces' in structuredClone(L),spread:'fillFaces' in {...L},cover:sum/cell,qfCount:L.quarterFaces.faces.length,
        passIdx:pass.index,passLayer:pass.layer===L,passFaces:pass.faces===F}})()`);
    assert.equal(r.allKnown, true);
    assert.equal(r.hasPaint, true, 'paintFaces (rahmengeschlossene Teilkacheln) vorhanden');
    assert.equal(r.paintHidden, true, 'paintFaces darf in keiner Kopie auftauchen');
    assert.equal(r.keys || r.json || r.clone || r.spread, false, 'fillFaces darf in keiner Kopie auftauchen');
    assert.ok(r.cover > 0.97, 'lückenlos: ' + r.cover);
    assert.equal(r.passLayer && r.passFaces, true);
    assert.equal(ctx.run('additionalLayers[Truchet.fillPass().index] === Truchet.state.layer'), true);
  });

  test(`${shape}: Sitzung und Export kennen fillFaces nicht`, () => {
    const ctx = scene(shape);
    assert.ok(ff(ctx).faces > 0);
    const snap = snapOf(ctx, uiOf(ctx, 'none', 6));
    assert.equal(JSON.stringify(snap).includes('fillFaces'), false);
    const before = JSON.stringify(snap);
    ctx.run('delete Truchet.state.layer.fillFaces');
    assert.equal(JSON.stringify(snapOf(ctx, uiOf(ctx, 'none', 6))), before, 'Sitzungsbytes ohne fillFaces gleich');
  });
}

test('keine Vervollständigung: Flächenfüllung aus, Auto-Fill aus, Kurve, Netz (Einzel/Kachel; Feld und 3C behalten den Füllpass), Raum-Morph, andere Ebene mit Flächen; danach wieder da', () => {
  for (const shape of SHAPES) {
    const ctx = scene(shape);
    assert.equal(fp(ctx), true, shape);
    const off = (setup, undo, what) => {
      ctx.run(setup + '; Truchet.sync()');
      assert.equal(fp(ctx), false, shape + ': ' + what);
      assert.equal(ctx.run('Truchet.state.layer && !!Truchet.state.layer.fillFaces'), false, shape + ': ' + what + ' (Feld entfernt)');
      ctx.run(undo + '; Truchet.sync()');
      assert.equal(fp(ctx), true, shape + ': wieder an nach ' + what);
    };
    off('showFaces = false', 'showFaces = true', 'Flächenfüllung aus');
    off('baseAutoFill = false', 'baseAutoFill = true', 'Auto-Fill aus');
    off('activeNetWarp = { field: false }', 'activeNetWarp = null', 'Netz aktiv');   // Einzel/Kachel (field null): gesperrt
    // Auftrag 224b: 3C (field und projective) behält den Füllpass wie das Feld (Pin aus 221 von aus auf an)
    ctx.run('activeNetWarp = { field: { Rt: 1, h: 0 }, projective: {} }; Truchet.sync()');
    assert.equal(fp(ctx), true, shape + ': Netz 3C');
    assert.equal(ctx.run('Truchet.state.layer && !!Truchet.state.layer.fillFaces'), true, shape + ': Netz 3C (Feld erhalten)');
    ctx.run('activeNetWarp = null; Truchet.sync()');
    assert.equal(fp(ctx), true, shape + ': nach dem Netz 3C');
    // Auftrag 221: Feld (Netzart 1) behält den Füllpass, die Flächen bleiben erhalten
    ctx.run('activeNetWarp = { field: { Rt: 1, h: 0 } }; Truchet.sync()');
    assert.equal(fp(ctx), true, shape + ': Feld-Netz');
    assert.equal(ctx.run('Truchet.state.layer && !!Truchet.state.layer.fillFaces'), true, shape + ': Feld-Netz (Feld erhalten)');
    ctx.run('activeNetWarp = null; Truchet.sync()');
    assert.equal(fp(ctx), true, shape + ': nach dem Feld-Netz');
    off('Truchet.state.layer.rotation = 30', 'Truchet.state.layer.rotation = 0', 'gedrehte Ebene');
    ctx.run("additionalLayers.push({ connections: [], redoStack: [], offsetX: 0, offsetY: 0, rotation: 0, shape: currentShape, symmetryMode: 'none', enabled: true, showFaces: true, shapeSizeFactor, nodes: [], centroid, outerCorners })");
    ctx.run('Truchet.sync()');
    assert.equal(fp(ctx), false, shape + ': andere Ebene mit Flächen');
    ctx.run('additionalLayers.pop(); Truchet.sync()');
    assert.equal(fp(ctx), true, shape + ': andere Ebene wieder weg');
    // Raum-Morph: die Ebene ist geparkt, nichts wird angeboten; danach wieder
    ctx.run('spatialMorph.enabled = true; Truchet.sync()');
    assert.equal(fp(ctx), false, shape + ': Raum-Morph');
    assert.equal(ctx.run('additionalLayers.includes(Truchet.state.layer)'), false);
    ctx.run('spatialMorph.enabled = false; Truchet.sync(); Truchet.sync()');
    assert.equal(fp(ctx), true, shape + ': nach dem Raum-Morph');
  }
});

test('Signatur: ohne Änderung keine Neuberechnung; Farbwechsel und Auto-Fill-Wechsel werden nachgeführt', () => {
  for (const shape of SHAPES) {
    const ctx = scene(shape);
    // die erste Zuordnung der grauen Standardfüllung entsteht erst beim ersten Rechnen (heute schon so: der Versuchsschlüssel enthält die Zuordnungen): erst einschwingen lassen
    ctx.run('Truchet.sync(); Truchet.sync()');
    ctx.run('globalThis.__f0 = Truchet.state.layer.fillFaces');
    ctx.run('Truchet.sync(); Truchet.sync()');
    assert.equal(ctx.run('Truchet.state.layer.fillFaces === globalThis.__f0'), true, shape + ': keine Neuberechnung ohne Änderung');
    // Farbe der Basis ändern (wie die Palette: über die Zuordnungen)
    const had = ctx.run('baseFaceAssignments.size');
    ctx.run('for (const [k, a] of [...baseFaceAssignments]) { const d = a.displayColor || [200, 100, 50]; setFaceAssignment(baseFaceAssignments, k, { ...a, displayColor: [d[2], d[0], d[1]] }); }');
    assert.equal(fp(ctx), false, shape + ': veraltet, bis sync lief');
    ctx.run('Truchet.sync()');
    assert.equal(fp(ctx), true, shape + ': nach sync frisch');
    const after = ctx.run('[...new Set(Truchet.state.layer.fillFaces.faces.faces.map(f => f.color))]');
    const base = ctx.run('[...new Set(computeCellFaces(connections, nodes, faceAssignmentsFor("base"), null, null, { autoFill: true }).faces.map(f => f.color))]');
    assert.ok(had >= 0 && after.every(c => base.includes(c)), shape + ': Farben folgen der Basis ' + JSON.stringify({ after, base }));
    // Auto-Fill aus und wieder an: wieder vollständig
    ctx.run('baseAutoFill = false; Truchet.sync(); baseAutoFill = true; Truchet.sync()');
    assert.equal(fp(ctx), true);
  }
});

test('Hintergrundfarbe (Entscheidung 2, O1): größte Gesamtfläche unter allen Basisflächen', () => {
  const ctx = scene('square');
  // Basisflächen: #aaaaaa 100 (Rahmenknoten), #bbbbbb 2 × 12 = 24 (Rahmenknoten), #cccccc 10 000 (kein Rahmenknoten); mit `inner` false fehlt #cccccc.
  const bgOf = inner => ctx.run(`(() => {
    const orig = computeCellFaces;
    const sq = (ids, color) => ({ nodeIds: ids, color });
    computeCellFaces = function (c, n, a, h, s, o) {
      if (o && o.autoFill && c === connections) return { nodes: [
        { id: -2000001, x: 0, y: 0 }, { id: -2000002, x: 10, y: 0 }, { id: -2000003, x: 10, y: 10 }, { id: -2000004, x: 0, y: 10 },
        { id: -2000005, x: 20, y: 0 }, { id: -2000006, x: 24, y: 0 }, { id: -2000007, x: 24, y: 3 }, { id: -2000008, x: 20, y: 3 },
        { id: 1, x: 50, y: 0 }, { id: 2, x: 150, y: 0 }, { id: 3, x: 150, y: 100 }, { id: 4, x: 50, y: 100 } ],
        faces: [ sq([-2000001, -2000002, -2000003, -2000004], '#aaaaaa'), sq([-2000005, -2000006, -2000007, -2000008], '#bbbbbb'),
                 sq([-2000005, -2000006, -2000007, -2000008], '#bbbbbb') ].concat(${inner} ? [sq([1, 2, 3, 4], '#cccccc')] : []) };
      return orig.apply(this, arguments);
    };
    try { return Truchet.backgroundColorOfBase(); } finally { computeCellFaces = orig; }
  })()`);
  assert.equal(bgOf(true), '#cccccc', 'eine große Fläche ohne Rahmenknoten zählt mit');
  assert.equal(bgOf(false), '#aaaaaa', 'nur Rahmenflächen: die größte Gesamtfläche');
});

// C8: Deckt die Quellflächen-Menge die Ebene schon voll (jede Ebenenfläche hat eine gleiche Quellfläche), bleibt der Füllpass trotzdem aktiv.
// Vor C8 kehrte completeFillFaces dann mit null zurück: fillPass() war null und der alte Zeichenweg zeichnete die Flächen über die Linien (Linienverlust).
for (const shape of ['triangle', 'hex']) {   // das Kreuz der Quadrat-Szene hat keine gefärbte Quellfläche: dort ist nichts abzudecken
  test(`C8 ${shape}: volle Abdeckung durch die Quellflächen: fillPass aktiv, fillFaces nicht null`, () => {
    const ctx = scene(shape);
    ctx.run(`(() => {
      const L = Truchet.state.layer, orig = computeCellFaces;
      computeCellFaces = function (c, n, a, h, s, o) {
        if (o && o.autoFill && s && s.outerCorners) return structuredClone({ nodes: L.quarterFaces.nodes, faces: L.quarterFaces.faces });
        return orig.apply(this, arguments);
      };
      try { delete L.fillFaces; Truchet.completeFillFaces(); } finally { computeCellFaces = orig; }
    })()`);
    const info = ff(ctx);
    assert.ok(info && info.faces > 0 && info.ref, shape + ': fillFaces ohne Abkürzung ' + JSON.stringify(info));
    assert.equal(fp(ctx), true, shape + ': fillPass aktiv');
  });
}

// C9: Die rahmengeschlossenen Teilkacheln (paintFaces) decken den Füllrahmen der Ebene, und der Füllpass ist aktiv.
for (const [name, mk] of [['square', () => scene('square')], ['hex', () => scene('hex')], ['triangle p2', () => scene('triangle')], ['triangle fullCell p3', () => triScene('p3', 1)], ['triangle fullCell p1_u', () => triScene('p1_u', 1)]]) {
  test(`C9 ${name}: paintFaces decken den Füllrahmen, fillPass aktiv`, () => {
    const ctx = mk();
    const r = ctx.run(`(() => {
      const L = Truchet.state.layer, PF = L.paintFaces, m = PF && new Map(PF.nodes.map(n => [n.id, n]));
      const ar = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p.x * q.y - q.x * p.y } return Math.abs(a / 2); };
      const cell = ar(Truchet.fillFrame(L)), polys = PF ? PF.faces.map(f => f.nodeIds.map(i => m.get(i))) : [];
      const sum = polys.reduce((s, P) => s + ar(P), 0), cols = PF ? [...new Set(PF.faces.map(f => f.color))] : [];
      const F = L.fillFaces && L.fillFaces.faces, inFill = F ? F.faces.filter(f => f.nodeIds.every(id => id >= 20000000)).length : 0;
      return { n: polys.length, inFill, ratio: sum / cell, colors: cols.length, pass: !!Truchet.fillPass(), known: polys.every(P => P.every(p => p)) };
    })()`);
    assert.ok(r.n > 0 && r.known, JSON.stringify(r));
    assert.ok(r.ratio > 1 - 1e-6, 'Teilkacheln decken den Rahmen lückenlos (nach oben nicht begrenzt: geschachtelte Flächen zählen doppelt): ' + r.ratio);
    assert.ok(r.colors >= 1);
    assert.equal(r.inFill, r.n, 'alle Teilkacheln liegen im Füllpfad (fillFaces)');
    assert.equal(r.pass, true);
  });
}

// Stufe 1b: Dreieck mit fullCell (Inhalt = Doppelzelle, Raute aus aufrechtem und umgedrehtem Dreieck)
const rhombus = ctx => ctx.run(`(() => {
  const L = Truchet.state.layer, [A, B, C] = L.outerCorners, ar = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p.x * q.y - q.x * p.y } return Math.abs(a / 2) };
  const F = L.fillFaces && L.fillFaces.faces, m = F && new Map(F.nodes.map(n => [n.id, n]));
  const frame = Truchet.fillFrame(L), cell = ar(frame);
  const onOrIn = p => Truchet.pointInPolygon(p, frame) || frame.some((q, i) => { const r = frame[(i + 1) % frame.length], dx = r.x - q.x, dy = r.y - q.y, t = Math.max(0, Math.min(1, ((p.x - q.x) * dx + (p.y - q.y) * dy) / (dx * dx + dy * dy))); return Math.hypot(p.x - q.x - t * dx, p.y - q.y - t * dy) < 1e-6 });
  const nodesIn = L.quarterFaces.nodes.every(onOrIn) && L.outerCorners.every(onOrIn);
  return { full: !!(L.quarterResult && L.quarterResult.fullCell), corners: frame.length, frameArea: ar(frame), tri: ar(L.outerCorners), cell,
    off: [Math.round(L.offsetX || 0), Math.round(L.offsetY || 0)], faces: F ? F.faces.length : null, cover: F ? F.faces.reduce((s, f) => s + ar(f.nodeIds.map(i => m.get(i))), 0) / cell : null,
    nodesIn, colorsOk: F ? F.faces.every(f => L.quarterFaces.faces.some(q => q.color === f.color) || (L.paintFaces ? L.paintFaces.faces : []).some(q => q.color === f.color) || f.color === Truchet.backgroundColorOfBase()) : null, pass: !!Truchet.fillPass() } })()`);
for (const [group, size] of [['p3', 1], ['p3', 2], ['p1_u', 1]]) {
  test(`Dreieck fullCell ${group} Größe ${size}: Rahmen = Raute, lückenlos, nur Quell- oder Hintergrundfarben`, () => {
    const r = rhombus(triScene(group, size));
    assert.equal(r.full, true);
    assert.equal(r.corners, 4);
    assert.ok(Math.abs(r.frameArea / r.tri - 2) < 1e-6, 'Rahmenfläche = 2 × Dreieck: ' + r.frameArea / r.tri);
    assert.equal(r.nodesIn, true, 'alle Quellknoten und das Dreieck liegen in der Raute');
    assert.ok(r.faces > 0 && r.cover > 0.97, JSON.stringify(r));   // nach oben nicht begrenzt: geschachtelte Flächen zählen doppelt
    assert.equal(r.colorsOk, true);
    assert.equal(r.pass, true);
    if (size === 2) assert.ok(r.off[0] || r.off[1], 'Versatz der Ebene ≠ 0');
  });
}
test('Dreieck ohne fullCell (p2): Rahmen bleibt das Dreieck, Ergebnis wie Stufe 1', () => {
  const ctx = triScene('p2', 1);
  const r = rhombus(ctx);
  assert.equal(r.full, false);
  assert.equal(r.corners, 3);
  assert.equal(ctx.run('Truchet.fillFrame(Truchet.state.layer) === Truchet.state.layer.outerCorners'), true);
  assert.ok(r.cover > 0.97, 'Dreieck lückenlos: ' + r.cover);
  assert.equal(r.pass, true);
});
test('fullCell: fillFaces gehört zur Ebene mit Flächen/Auto-Fill/Morph wie sonst (Ausschlüsse gelten weiter)', () => {
  const ctx = triScene('p3', 1);
  assert.equal(fp(ctx), true);
  ctx.run('baseAutoFill = false; Truchet.sync()');
  assert.equal(fp(ctx), false);
  ctx.run('baseAutoFill = true; spatialMorph.enabled = true; Truchet.sync()');
  assert.equal(fp(ctx), false);
  ctx.run('spatialMorph.enabled = false; Truchet.sync(); Truchet.sync()');
  assert.equal(fp(ctx), true);
});

// E2-a (U2): fillFaces = zuerst die Ebenenflächen in der Hintergrundfarbe, darüber (C9) die rahmengeschlossenen Teilkacheln paintFaces, darüber die Quellflächen in ihren eigenen Farben (keine Punktabtastung).
for (const [name, mk] of [['square', () => scene('square')], ['hex', () => scene('hex')], ['triangle p2', () => scene('triangle')], ['triangle fullCell p3', () => triScene('p3', 1)]]) {
  test(`E2-a ${name}: Hintergrundflächen, dann Teilkacheln, dann Quellflächen in eigenen Farben, auch in der Zeichenreihenfolge`, () => {
    const ctx = mk();
    const r = ctx.run(`(()=>{const L=Truchet.state.layer,F=L.fillFaces&&L.fillFaces.faces;if(!F)return null;
      const q=L.quarterFaces,bg=Truchet.backgroundColorOfBase(),SH=10000000,nq=q.faces.length,PF=L.paintFaces?L.paintFaces.faces:[],np=PF.length,nb=F.faces.length-nq-np;
      const mq=new Map(q.nodes.map(n=>[n.id,n])),mf=new Map(F.nodes.map(n=>[n.id,n]));
      const bgFaces=F.faces.slice(0,nb),paintF=F.faces.slice(nb,nb+np),srcFaces=F.faces.slice(nb+np);
      const samePoly=srcFaces.every((f,i)=>f.nodeIds.length===q.faces[i].nodeIds.length&&f.nodeIds.every((id,k)=>{const a=mf.get(id),b=mq.get(q.faces[i].nodeIds[k]);return id>=SH&&a&&b&&a.x===b.x&&a.y===b.y;}));
      const seq=(typeof _faceDrawOrderResult==='function'&&_faceDrawOrderResult(F))||F,pos=new Map(seq.faces.map((f,i)=>[f,i]));
      const lastBg=Math.max(...bgFaces.map(f=>pos.get(f))),firstSrc=Math.min(...srcFaces.map(f=>pos.get(f))),firstPaint=Math.min(...paintF.map(f=>pos.get(f))),lastPaint=Math.max(...paintF.map(f=>pos.get(f)));
      return {nb,nq,bgAll:bgFaces.every(f=>f.color===bg),srcColors:srcFaces.every((f,i)=>f.color===q.faces[i].color),samePoly,
        bgIdsLow:bgFaces.every(f=>f.nodeIds.every(id=>id<SH)),np,paintIds:paintF.every(f=>f.nodeIds.every(id=>id>=2*SH)),paintColors:paintF.every((f,i)=>f.color===(PF[i].color||bg)),
        bgFirstInDraw:lastBg<firstSrc,paintBetween:lastBg<firstPaint&&lastPaint<firstSrc,sorted:seq!==F}})()`);
    assert.ok(r, 'fillFaces vorhanden');
    assert.ok(r.nb > 0 && (name === 'square' || r.nq > 0), JSON.stringify(r));   // das Kreuz der Quadrat-Szene hat im Test keine gefärbte Quellfläche (nq 0)
    assert.equal(r.bgAll, true, 'Ebenenflächen tragen die Hintergrundfarbe');
    assert.equal(r.srcColors, true, 'Quellflächen tragen ihre eigenen Farben in Quellreihenfolge');
    assert.equal(r.samePoly, true, 'Quellflächen haben die Punkte der Quellflächen');
    assert.equal(r.bgIdsLow, true);
    assert.ok(r.np > 0, 'paintFaces vorhanden: ' + r.np);
    assert.equal(r.paintIds, true, 'Teilkacheln haben eigene Ids (ab 20000000)');
    assert.equal(r.paintColors, true, 'Teilkacheln tragen ihre Farben aus paintFaces in dessen Reihenfolge');
    assert.equal(r.paintBetween, true, 'in der Zeichenreihenfolge: Grund, dann Teilkacheln, dann Quellflächen');
    assert.equal(r.bgFirstInDraw, true, 'in der tatsächlichen Zeichenreihenfolge (Task 098) kommen alle Hintergrundflächen vor allen Quellflächen');
  });
}

// U1: Die Lösung (Linien, Variante) hängt weder von der Flächenfüllung noch von der Linien-Anzeige ab. Plan: reports/truchet-u1-plan.md.
// Vier Zustände je Szene: Fläche an/aus × Linien an/aus. Vor U1 unterschieden sich Dreieck p3 (Fläche) und Quadrat p1 (Linien).
function solutionIn(shape, F, L, cfg) {
  let ctx;
  if (shape === 'square') {
    ctx = load(world('square', 3, 4, 'none'));
    ctx.run('connections = [[2,5],[4,5],[5,6],[5,8]]');
  } else {
    const f = JSON.parse(fs.readFileSync(path.join(FIX, 'i-t4-' + shape + '-drehling.json'), 'utf8')), m = f.meta;
    ctx = load(world(m.shapeType, m.grid.ordnung, m.shapeSizeFactor, m.symmetryMode));
    ctx.run('connections = ' + JSON.stringify(f.geometry.edges));
  }
  ctx.run(`showFaces = ${F}; baseAutoFill = true; lineStyle.visible = ${L}`);
  ctx.run('Truchet.configure(' + JSON.stringify({ quarterOnSquare: true, ...cfg }) + ')');
  assert.equal(ctx.get('Truchet.state.error'), '', shape + JSON.stringify(cfg));
  return ctx.run(`(()=>{const L=Truchet.state.layer,m=new Map(L.nodes.map(n=>[n.id,n]));
    return JSON.stringify([L.quarterResult&&L.quarterResult.variant,L.connections.map(e=>e.map(i=>Math.round(m.get(i).x*100)+','+Math.round(m.get(i).y*100)).sort()).sort()])})()`);
}
const U1_CASES = [
  ['triangle', { group: 'p3', triangleSize: 1, free: true, seed: 2 }],   // fullCell: heute hing die Lösung an der Fläche
  ['triangle', { group: 'p2', triangleSize: 1, free: true, seed: 2 }],
  ['hex', { group: 'p3', hexSize: 1, free: true }],
  ['square', { group: 'p1', quarterSize: 2 }],                          // heute hing die Variante an den Linien
];
for (const [shape, cfg] of U1_CASES) {
  test(`U1 ${shape} ${cfg.group}: Lösung gleich bei Fläche an/aus und Linien an/aus`, () => {
    const ref = solutionIn(shape, false, true, cfg);
    for (const [F, L] of [[true, true], [true, false], [false, false]]) {
      assert.equal(solutionIn(shape, F, L, cfg), ref, `Fläche ${F ? 'an' : 'aus'}, Linien ${L ? 'an' : 'aus'}`);
    }
  });
}

// Auftrag 224 (Regression aus 221): Ebene außerhalb des Basisgitters (Masche 3; Quadrat Masche 3, nicht 2). Unter einem Feld-Netz sperrte netWarpBlocksFaces
// die eigene Flächensuche der Ebene, null blieb im Cache (fillSig ohne Netz): Füllpass weg nach jeder Neuberechnung unter dem Netz, auch nach dem Abschalten.
const OFFGRID = {
  triangle: { quarterOnSquare: true, group: 'p2', triangleSize: 3, free: true, seed: 2 },
  hex: { quarterOnSquare: true, group: 'p3', hexSize: 3, free: true },
  square: { quarterOnSquare: true, group: 'p1', quarterSize: 3 },
};
const SINUS = "{ x: { kind: 'trig', w: -0.5 }, y: 'same', repeat: false, domain: 'field' }";
function offGridScene(shape, netFirst, net) {
  let ctx;
  if (shape === 'square') {
    ctx = load(world('square', 3, 4, 'none'));
    ctx.run('connections = [[2,5],[4,5],[5,6],[5,8]]');
  } else {
    const f = JSON.parse(fs.readFileSync(path.join(FIX, 'i-t4-' + shape + '-drehling.json'), 'utf8')), m = f.meta;
    ctx = load(world(m.shapeType, m.grid.ordnung, m.shapeSizeFactor, m.symmetryMode));
    ctx.run('connections = ' + JSON.stringify(f.geometry.edges));
  }
  ctx.run('showFaces = true; baseAutoFill = true');
  if (netFirst) ctx.run('baseNetTransform = ' + (net || SINUS));   // wie Neuladen einer Sitzung mit Netz: das Netz steht vor dem Aufbau
  ctx.run('Truchet.configure(' + JSON.stringify(OFFGRID[shape]) + ')');
  assert.equal(ctx.get('Truchet.state.error'), '', shape);
  assert.equal(ctx.run('layerGridMatchesBase(Truchet.state.layer)'), false, shape + ': Ebene liegt nicht auf dem Basisgitter');
  return ctx;
}
const ffCount = ctx => ctx.run('(()=>{const F=Truchet.state.layer.fillFaces;return F&&F.faces?F.faces.faces.length:null})()');
test('Auftrag 224: Füllpass unter Feld-Netz übersteht Neuberechnung (Auto-Fill, Farbe, Aufbau mit Netz) und Netz aus', () => {
  for (const shape of SHAPES) {
    const ctx = offGridScene(shape, false);
    ctx.run('Truchet.sync(); Truchet.sync()');
    assert.equal(fp(ctx), true, shape + ': ohne Netz');
    const ref = ffCount(ctx);
    assert.ok(ref > 0, shape + ': Flächen ohne Netz');
    ctx.run('baseNetTransform = ' + SINUS + '; Truchet.sync()');
    assert.equal(ctx.run('!!netWarpBaseNow() && !!netWarpBaseNow().field'), true, shape + ': Feld-Netz aktiv');
    assert.equal(fp(ctx), true, shape + ': frisch, Netz danach an');
    ctx.run('baseAutoFill = false; Truchet.sync(); baseAutoFill = true; Truchet.sync()');
    assert.equal(fp(ctx), true, shape + ': Auto-Fill aus/an unter Netz');
    assert.equal(ffCount(ctx), ref, shape + ': Auto-Fill aus/an unter Netz, gleiche Flächen');
    ctx.run('for (const [k, a] of [...baseFaceAssignments]) { const d = a.displayColor || [200, 100, 50]; setFaceAssignment(baseFaceAssignments, k, { ...a, displayColor: [d[2], d[0], d[1]] }); }');
    ctx.run('Truchet.sync()');
    assert.equal(fp(ctx), true, shape + ': Farbe geändert unter Netz');
    assert.equal(ffCount(ctx), ref, shape + ': Farbe geändert unter Netz, gleiche Flächen');
    ctx.run('baseNetTransform = null; Truchet.sync()');
    assert.equal(fp(ctx), true, shape + ': Netz aus');
    assert.equal(ffCount(ctx), ref, shape + ': Netz aus, gleiche Flächen');
    // Aufbau mit schon gesetztem Netz (Neuladen)
    const c2 = offGridScene(shape, true);
    c2.run('Truchet.sync()');
    assert.equal(fp(c2), true, shape + ': Aufbau unter Netz');
    assert.equal(ffCount(c2), ref, shape + ': Aufbau unter Netz, gleiche Flächen');
    c2.run('baseNetTransform = null; Truchet.sync()');
    assert.equal(fp(c2), true, shape + ': Aufbau unter Netz, dann Netz aus');
    assert.equal(ffCount(c2), ref, shape + ': Aufbau unter Netz, dann Netz aus, gleiche Flächen');
  }
});

// Auftrag 224b: dieselben Fälle unter 3C a2 b8 (Möbius-Netz der Form; field und projective gesetzt).
const C3 = shape => JSON.stringify({ kind: 'projective', a: 2, b: 8, format: 'full', family: { triangle: '\u25b3N', hex: '*N', square: '\u25a1N' }[shape] });
test('Auftrag 224b: Füllpass unter 3C a2 b8: an, übersteht Neuberechnung (Auto-Fill, Farbe, Aufbau mit Netz) und Netz aus', () => {
  for (const shape of SHAPES) {
    const ctx = offGridScene(shape, false);
    ctx.run('Truchet.sync(); Truchet.sync()');
    const ref = ffCount(ctx);
    assert.ok(ref > 0, shape + ': Flächen ohne Netz');
    ctx.run('baseNetTransform = ' + C3(shape) + '; Truchet.sync()');
    assert.equal(ctx.run('!!netWarpBaseNow() && !!netWarpBaseNow().projective && !!netWarpBaseNow().field'), true, shape + ': 3C aktiv');
    assert.equal(fp(ctx), true, shape + ': 3C an');
    assert.equal(ffCount(ctx), ref, shape + ': 3C an, gleiche Flächen');
    ctx.run('baseAutoFill = false; Truchet.sync(); baseAutoFill = true; Truchet.sync()');
    assert.equal(fp(ctx), true, shape + ': Auto-Fill aus/an unter 3C');
    assert.equal(ffCount(ctx), ref, shape + ': Auto-Fill aus/an unter 3C, gleiche Flächen');
    ctx.run('for (const [k, a] of [...baseFaceAssignments]) { const d = a.displayColor || [200, 100, 50]; setFaceAssignment(baseFaceAssignments, k, { ...a, displayColor: [d[2], d[0], d[1]] }); }');
    ctx.run('Truchet.sync()');
    assert.equal(fp(ctx), true, shape + ': Farbe geändert unter 3C');
    ctx.run('baseNetTransform = null; Truchet.sync()');
    assert.equal(fp(ctx), true, shape + ': 3C aus');
    assert.equal(ffCount(ctx), ref, shape + ': 3C aus, gleiche Flächen');
    const c2 = offGridScene(shape, true, C3(shape));
    c2.run('Truchet.sync()');
    assert.equal(fp(c2), true, shape + ': Aufbau unter 3C');
    assert.equal(ffCount(c2), ref, shape + ': Aufbau unter 3C, gleiche Flächen');
    c2.run('baseNetTransform = null; Truchet.sync()');
    assert.equal(fp(c2), true, shape + ': Aufbau unter 3C, dann Netz aus');
  }
});
