const test = require('node:test');
const assert = require('node:assert/strict');
const { read, clone } = require('../session/fixtures.js');
const { world, addLayer, snapOf, applyInto, uiOf } = require('../session/scenarios.js');

function fixture() {
    const ctx = world('square', 3, 4, 'none');
    ctx.run(read('core/truchet.js'));
    ctx.run('connections = [[2,5],[4,5],[5,6],[5,8]]');
    return ctx;
}
const userLayer = { shape: 'square', order: 3, size: 4, mode: 'none', connections: [[1,5]] };
const snapshot = ctx => clone(snapOf(ctx, uiOf(ctx, 'none', 6)));

test('Morph-Pause behält Ergebnis, Ebenenposition, Auswahl und ausstehende Einstellungen', () => {
    const src = fixture();
    addLayer(src, userLayer);
    src.run("Truchet.configure({group:'p4',seed:17})");
    addLayer(src, userLayer);
    src.run('activeLayer = 2');
    const result = src.get('additionalLayers[1]');
    assert.equal(result.isTruchet, true);
    src.run("spatialMorph.enabled = true; Truchet.configure({group:'p4g',seed:19})");
    assert.equal(src.get('additionalLayers.length'), 2);
    assert.equal(src.get('activeLayer'), 1);
    assert.equal(src.get('Truchet.state.layer'), result);
    const saved = snapshot(src);
    assert.deepEqual(saved.settings.truchet, { group:'p4g', seed:19, slot:1, applied:{group:'p4',seed:17} });
    assert.equal(saved.activeLayer, 2);
    const dst = fixture();
    const restore = applyInto(dst, saved, {});
    assert.equal(restore.ok, true, JSON.stringify(restore));
    assert.deepEqual(snapshot(dst), saved);
    assert.equal(dst.get('activeLayer'), 1);
    assert.equal(dst.get('additionalLayers.length'), 2);
    dst.run('spatialMorph.enabled = false; Truchet.sync(); Truchet.sync()');
    assert.equal(dst.get('additionalLayers.length'), 3);
    assert.equal(dst.get('additionalLayers[1].isTruchet'), true);
    assert.equal(dst.get('activeLayer'), 2);
    assert.deepEqual(clone(dst.get('Truchet.state.applied')), {group:'p4g',seed:19});
});

test('Alte Session schaltet Truchet aus und ein fehlgeschlagener Restore bleibt atomar', () => {
    const dst = fixture();
    const old = snapshot(dst);
    dst.run("Truchet.configure({group:'p4m',seed:3})");
    const before = snapshot(dst), state = dst.get('Truchet.state');
    const failed = applyInto(dst, old, {}, {beforeStep(step) {
        if (step === 'C:finish') throw Error('Testunterbrechung');
    }});
    assert.equal(failed.rolledBack, true);
    assert.equal(dst.get('Truchet.state'), state);
    assert.deepEqual(snapshot(dst), before);
    const restored = applyInto(dst, old, {});
    assert.equal(restored.ok, true, JSON.stringify(restored));
    assert.equal(dst.get('Truchet.state'), null);
    assert.deepEqual(snapshot(dst), old);
});
