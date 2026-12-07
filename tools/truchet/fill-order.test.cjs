// Fläche, Stufe 2: Füllungsdurchgang vor allen Linien (core/tiling.js). Plan: reports/truchet-flaeche-plan.md, Abschnitt 3 und 5.
// node --test tools/truchet/fill-order.test.cjs
// Prüft die Reihenfolge der Zeichenaufrufe (nicht die Pixel: die messen die Bildproben im Prüfstand): tileFor wird durch einen Aufzeichner ersetzt.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { read } = require('../session/fixtures.js');
const { world, addLayer } = require('../session/scenarios.js');

const FIX = path.resolve(__dirname, 'fixtures');
function scene(opts = {}) {
  const f = JSON.parse(fs.readFileSync(path.join(FIX, 'i-t4-triangle-drehling.json'), 'utf8')), m = f.meta;
  const ctx = world(m.shapeType, m.grid.ordnung, m.shapeSizeFactor, m.symmetryMode);
  ctx.sb.performance = performance; ctx.sb.structuredClone = structuredClone; ctx.sb.SESSION_MAX_FREE_NODES = 5000;
  ctx.run(read('core/truchet.js'));
  ctx.run('connections = ' + JSON.stringify(f.geometry.edges) + '; showFaces = true; baseAutoFill = true');
  ctx.run('Truchet.configure(' + JSON.stringify({ quarterOnSquare: true, group: opts.group || 'p2', triangleSize: 1, free: true, seed: 2 }) + ')');
  assert.equal(ctx.get('Truchet.state.error'), '');
  return ctx;
}
// replaces tileFor by a recorder; returns the log of one _drawTessellationCore() run
function record(ctx, { throwOnFill = false } = {}) {
  ctx.run(`globalThis.__log = [];
    tileFor = function (shape) { return function (faces, layerFaces, override) {
      globalThis.__log.push({ shape, faces: faces === null || faces === undefined ? null : (faces.faces ? faces.faces.length : 'map'), layerFaces: layerFaces ? layerFaces.size : null, override: !!override, only: _fillPassOnly, same: !!(faces && Truchet.fillPass && Truchet.fillPass() && faces === Truchet.fillPass().faces) });
      if (${throwOnFill} && _fillPassOnly) throw new Error('boom');
    }; };
    activeNetWarp = null;`);
  try { ctx.run('_drawTessellationCore()'); } catch (e) { return { log: JSON.parse(ctx.run('JSON.stringify(globalThis.__log)')), error: e.message }; }
  return { log: JSON.parse(ctx.run('JSON.stringify(globalThis.__log)')) };
}

test('1. mit gültigem fillPass: erst die Ebenenflächen (nur Flächen), dann der Basisdurchgang ohne Basisflächen', () => {
  const ctx = scene();
  assert.ok(ctx.run('!!Truchet.fillPass()'), 'fillPass gültig');
  const { log } = record(ctx);
  assert.ok(log.length >= 2, JSON.stringify(log));
  assert.equal(log[0].only, true, 'erster Aufruf läuft im Füllungsdurchgang');
  assert.equal(log[0].same, true, 'erster Aufruf bekommt layer.fillFaces.faces');
  assert.equal(log[0].override, true);
  assert.equal(log[0].layerFaces, null);
  assert.equal(log[1].only, false, 'zweiter Aufruf ist der Basisdurchgang');
  assert.equal(log[1].faces, null, 'die Basis zeichnet keine Flächen');
  assert.ok(!log.slice(1).some(e => e.only), 'danach nie mehr im Füllungsdurchgang');
});

test('2. die Ebene zeichnet ihre eigenen Flächen nicht noch einmal (kein Eintrag in der Ebenen-Flächenkarte)', () => {
  const ctx = scene();
  const idx = ctx.run('Truchet.fillPass().index');
  const { log } = record(ctx);
  for (const e of log.slice(1)) assert.ok(e.layerFaces === null || e.layerFaces === 0 || e.faces === null, JSON.stringify(e));
  assert.ok(idx >= 0);
  assert.ok(log.slice(2).every(e => e.faces === null), 'der eigene Durchgang der Ebene bekommt keine Flächen: ' + JSON.stringify(log.slice(2)));
});

test('3. ohne fillPass (Truchet aus): kein zusätzlicher Aufruf, Basis zeichnet Flächen wie bisher', () => {
  const ctx = scene();
  ctx.run('Truchet.configure({ enabled: false })');
  assert.equal(ctx.run('Truchet.fillPass()'), null);
  const { log } = record(ctx);
  assert.ok(log.every(e => !e.only), 'kein Füllungsdurchgang');
  assert.notEqual(log[0].faces, null, 'die Basis hat ihre Flächen');
});

test('4. Fläche aus: fillPass ist null, Pfad wie bisher', () => {
  const ctx = scene();
  ctx.run('showFaces = false');
  assert.equal(ctx.run('Truchet.fillPass()'), null);
  const { log } = record(ctx);
  assert.ok(log.every(e => !e.only));
});

test('5. drawShapeCell zeichnet im Füllungsdurchgang nichts (es fasst die Linien nicht an), sonst wie bisher', () => {
  const ctx = scene();
  ctx.run('_fillPassOnly = true');
  assert.doesNotThrow(() => ctx.run('drawShapeCell([null], {x:0,y:0})'));
  ctx.run('_fillPassOnly = false');
  assert.throws(() => ctx.run('drawShapeCell([null], {x:0,y:0})'), 'ohne den Schalter wird die Verbindung gelesen');
});

test('6. der Schalter ist nach einem Fehler im Füllungsdurchgang wieder aus', () => {
  const ctx = scene();
  const r = record(ctx, { throwOnFill: true });
  assert.equal(r.error, 'boom');
  assert.equal(ctx.run('_fillPassOnly'), false);
});

test('7. fullCell (p3, Raute): derselbe Ablauf ohne Sonderfall', () => {
  const ctx = scene({ group: 'p3' });
  assert.ok(ctx.run('!!(Truchet.state.layer.quarterResult && Truchet.state.layer.quarterResult.fullCell)'));
  assert.ok(ctx.run('!!Truchet.fillPass()'));
  const { log } = record(ctx);
  assert.equal(log[0].only, true);
  assert.equal(log[0].same, true);
  assert.equal(log[1].faces, null);
});

test('8. nach dem Durchgang ist der Schalter aus und die Reihenfolge stabil (zweiter Lauf gleich)', () => {
  const ctx = scene();
  const a = record(ctx).log, b = record(ctx).log;
  assert.deepEqual(a, b);
  assert.equal(ctx.run('_fillPassOnly'), false);
});

test('9. eine zweite eingeschaltete Ebene mit Flächen: kein Füllungsdurchgang, der Pfad wie heute', () => {
  const ctx = scene();
  assert.ok(ctx.run('!!Truchet.fillPass()'));
  addLayer(ctx, { shape: 'triangle', order: JSON.parse(fs.readFileSync(path.join(FIX, 'i-t4-triangle-drehling.json'), 'utf8')).meta.grid.ordnung, size: 1, showFaces: true, connections: [[1, 2]] });
  assert.equal(ctx.run('additionalLayers.length'), 2);
  assert.equal(ctx.run('Truchet.fillPass()'), null, 'zweite Ebene mit Flächen: fillPass null');
  const { log } = record(ctx);
  assert.ok(log.every(e => !e.only), 'kein Füllungsdurchgang');
});
