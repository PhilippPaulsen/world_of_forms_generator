// C10: Ein Größenwechsel im Truchet-Modus lässt genau eine Truchet-Ebene stehen (syncLayer hängt auf den Klon aus _resizeDo um).
// Bericht: reports/truchet-canvas-groesse.md. node --test tools/truchet/resize-layer.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { read } = require('../session/fixtures.js');
const { world } = require('../session/scenarios.js');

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
function scene(shape, cfg) {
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
  ctx.run('Truchet.configure(' + JSON.stringify(cfg || CONFIG[shape]) + ')');
  assert.equal(ctx.get('Truchet.state.error'), '', shape);
  return ctx;
}
const count = ctx => ctx.run('additionalLayers.filter(l=>l.isTruchet).length');
const inList = ctx => ctx.run('additionalLayers.includes(Truchet.state.layer)');
const round = ctx => ctx.run(`JSON.stringify((()=>{const q=Truchet.state.layer.quarterFaces;return {n:q.nodes.map(p=>[Math.round(p.x*1e4),Math.round(p.y*1e4)]),f:q.faces.map(f=>f.nodeIds.join())}})())`);
const size = ctx => ctx.run('gridSizeX()');
// ein Wechsel wie in der App: resizeBase, dann zeichnet draw() über Truchet.sync()
const resize = (ctx, n, m) => { ctx.run(m === undefined ? `resizeBase(${n})` : `resizeBase(${n},${m})`); ctx.run('Truchet.sync()'); };

for (const shape of ['square', 'hex', 'triangle']) {
  test(`C10 ${shape}: mehrere Größenwechsel, immer genau eine Truchet-Ebene`, () => {
    const ctx = scene(shape);
    const s0 = size(ctx);
    assert.equal(count(ctx), 1);
    const before = round(ctx);
    const seq = [s0 - 1, s0, s0 - 2, s0 - 1, s0];
    for (const n of seq) {
      resize(ctx, n);
      assert.equal(size(ctx), n, shape + ' Größe');
      assert.equal(count(ctx), 1, `${shape} nach ${n}: Truchet-Ebenen`);
      assert.equal(ctx.run('additionalLayers.length'), 1, `${shape} nach ${n}: Ebenen gesamt`);
      assert.equal(inList(ctx), true, `${shape} nach ${n}: state.layer in additionalLayers`);
      assert.equal(ctx.get('Truchet.state.error'), '', `${shape} nach ${n}: Fehler`);
    }
    // Rückweg: dasselbe Motiv wie vorher
    assert.equal(round(ctx), before, shape + ' Rückweg');
  });

  test(`C10 ${shape}: Bild nach dem Wechsel = frisch gelöstes Motiv`, () => {
    const ctx = scene(shape);
    const n = size(ctx) - 1;
    resize(ctx, n);
    const after = round(ctx);
    const cfg = JSON.stringify(CONFIG[shape]);
    ctx.run('Truchet.configure({enabled:false})');
    ctx.run('Truchet.configure(' + cfg + ')');
    assert.equal(count(ctx), 1);
    assert.equal(round(ctx), after, shape + ' frisch');
  });
}

test('C10 Quadrat: nicht quadratisch (4×3) und zurück, eine Ebene', () => {
  const ctx = scene('square');
  const s0 = size(ctx);
  resize(ctx, s0 - 1, s0 - 2);
  assert.equal(count(ctx), 1); assert.equal(inList(ctx), true);
  resize(ctx, s0, s0);
  assert.equal(count(ctx), 1); assert.equal(inList(ctx), true);
});

test('C10: eine Ebene ohne Klon (geparkt, Fehler) bleibt unberührt', () => {
  const ctx = scene('square');
  ctx.run('Truchet.configure({enabled:false})');
  assert.equal(count(ctx), 0);
});

test('C10 Sitzung: Block nach einem Größenwechsel zeigt eine Truchet-Ebene', () => {
  const ctx = scene('square');
  resize(ctx, size(ctx) - 1);
  const v = ctx.run(`(()=>{const r=Truchet.sessionView(additionalLayers,timeline,activeLayer);return {n:r.additionalLayers.length,slot:r.truchet.slot,tr:r.additionalLayers.filter(l=>l.isTruchet).length}})()`);
  assert.equal(JSON.stringify(v), JSON.stringify({ n: 1, slot: 0, tr: 1 }));
});
