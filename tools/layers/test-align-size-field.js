// Guard for the layer size field after "Align to base" (item 3, task 200): the REAL ui.js, the REAL ui-layer.js and the REAL layerSizeDisplay() of sketch.js in a vm with fake DOM pieces. No browser.
//   node tools/layers/test-align-size-field.js
//   UI_JS=... UI_LAYER_JS=... SKETCH_JS=... node tools/layers/test-align-size-field.js        (sabotage runs)
//
// What. An aligned hexagon layer on a triangle base of size 3 has the size 2 * 3 / sqrt(3) = 3.4641... (core/forms.js alignLayerToBaseShape, pinned in test-align-shape.js). sketch.js writes
// layerSizeDisplay(size) into #layer-shape-size-input ("3.46", updateOffsetControls). Before task 200 the stepper's normalise wrote the whole number on change / blur ("3"), and the down chevron
// then stepped from 3 (ceil(3) - 1 = 2) instead of 3.46 (ceil(3.46) - 1 = 3). Now ui-layer.js passes shown() (the stored size as sketch.js shows it): a blur keeps "3.46", down is 3, up is 4.
// The sketch's reaction to a step is copied here from sketch.js (layerShapeSizeInput.input: parseInt, clamp 1..9, updateActiveLayerGrid) and pinned against its source text.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..', '..');
const read = (env, rel) => fs.readFileSync(process.env[env] || path.join(ROOT, rel), 'utf8');
const UI_SRC = read('UI_JS', 'ui.js'), LAYER_SRC = read('UI_LAYER_JS', 'ui-layer.js'), SKETCH = read('SKETCH_JS', 'sketch.js');

let failures = 0, checks = 0;
const check = (name, ok, detail) => { checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); };
const T = (name, fn) => { try { fn(); } catch (e) { check(name, false, 'threw: ' + String(e && e.message).slice(0, 160)); } };

const ALIGNED = 3.464101615137755;   // 2 * 3 / Math.sqrt(3), the pin of test-align-shape.js (triangle base size 3 <- hexagon layer)

function makeEl(extra) {
    const attrs = {}, handlers = {}, cls = new Set();
    const el = Object.assign({
        dataset: {}, style: {}, handlers, hidden: false,
        getAttribute: k => (k in attrs ? attrs[k] : null), setAttribute: (k, v) => { attrs[k] = String(v); }, removeAttribute: k => { delete attrs[k]; },
        addEventListener: (type, fn) => { (handlers[type] = handlers[type] || []).push(fn); },
        classList: { contains: c => cls.has(c), add: c => { cls.add(c); }, remove: c => { cls.delete(c); } },
        dispatch(type, ev) { const e = Object.assign({ type, target: el, stopImmediatePropagation() { this._stop = true; } }, ev || {}); for (const h of (handlers[type] || [])) { h(e); if (e._stop) break; } return e; },
    }, extra || {});
    return el;
}

function build(size) {
    const nodeInput = Object.assign(makeEl(), { value: '1', dispatchEvent(ev) { return nodeInput.dispatch(ev.type, ev), true; } });
    const sizeInput = Object.assign(makeEl(), { value: '3', dispatchEvent(ev) { return sizeInput.dispatch(ev.type, ev), true; } });
    const mkRoot = input => { const up = makeEl({ dataset: { dir: '1' } }), down = makeEl({ dataset: { dir: '-1' } }); const root = { up, down, querySelectorAll: () => [up, down], getAttribute: () => null, dataset: {} }; input.closest = () => root; return root; };
    const nodeRoot = mkRoot(nodeInput), sizeRoot = mkRoot(sizeInput);
    const byId = { '#layer-node-count-input': nodeInput, '#layer-shape-size-input': sizeInput };
    const document = { visibilityState: 'visible', activeElement: null, getElementById: () => null, querySelector: s => byId[s] || null, querySelectorAll: () => [], addEventListener() { } };
    const layer = { shape: 'hex', nodeCount: 1, shapeSizeFactor: size };
    const ctx = vm.createContext({ document, console, Event: class { constructor(type, init) { this.type = type; Object.assign(this, init); } }, MutationObserver: class { observe() { } },
        setTimeout: () => 0, clearTimeout() { }, setInterval: () => 0, clearInterval() { }, performance: { now: () => 0 },
        activeLayer: 0, additionalLayers: [layer], maxNodeCountFor: () => 7, gridMaxOrdnung: () => 7 });
    ctx.window = ctx;
    const lsd = (/^function layerSizeDisplay\(f\) \{[^\n]*\}$/m.exec(SKETCH) || [null])[0];
    if (lsd) vm.runInContext(lsd, ctx, { filename: 'sketch.js layerSizeDisplay' });
    vm.runInContext(UI_SRC, ctx, { filename: 'ui.js' });
    vm.runInContext(LAYER_SRC, ctx, { filename: 'ui-layer.js' });
    // sketch.js (registered after ui-layer.js, as setup() runs after it): the size field's input handler
    const grids = [];
    sizeInput.addEventListener('input', () => { let v = parseInt(sizeInput.value); if (v < 1) v = 1; if (v > 9) v = 9; layer.shapeSizeFactor = v; grids.push(v); });
    // updateOffsetControls(): the field shows the stored size
    const show = () => { sizeInput.value = String(ctx.layerSizeDisplay(layer.shapeSizeFactor)); };
    return { ctx, layer, sizeInput, sizeRoot, grids, show, hasLsd: !!lsd, sync: () => ctx.window.uiSync() };
}

console.log('== the sketch reaction copied here is the one of sketch.js ==');
T('source', () => {
    check('sketch.js: the size field\'s input handler is parseInt, clamp 1..9, updateActiveLayerGrid({ shapeSizeFactor: v })', /layerShapeSizeInput\.input\(\(\) => \{\n\s+if \(activeLayer === 'base'\) return;\n\s+let v = parseInt\(layerShapeSizeInput\.value\(\)\);\n\s+if \(v < 1\) v = 1; if \(v > 9\) v = 9;\n\s+updateActiveLayerGrid\(\{ shapeSizeFactor: v \}\);/.test(SKETCH));
    check('sketch.js: updateOffsetControls writes layerSizeDisplay(layer.shapeSizeFactor) into the size field', /layerShapeSizeInput\.value\(layerSizeDisplay\(layer\.shapeSizeFactor\)\)/.test(SKETCH));
});

console.log('\n== an aligned size keeps its decimals on blur and change, and the chevrons step from it ==');
T('flow', () => {
    const e = build(ALIGNED);
    check('layerSizeDisplay is read from sketch.js', e.hasLsd);
    e.show(); e.sync();
    check('after aligning the field shows 3.46 and carries data-frac (the desktop rule widens it to 3.4ch)', e.sizeInput.value === '3.46' && e.sizeInput.getAttribute('data-frac') === '', e.sizeInput.value + ' / ' + e.sizeInput.getAttribute('data-frac'));
    e.sizeInput.dispatch('blur');
    check('a blur keeps 3.46 (before task 200: "3"); the stored size is untouched', e.sizeInput.value === '3.46' && e.layer.shapeSizeFactor === ALIGNED, e.sizeInput.value);
    e.sizeInput.dispatch('change');
    check('a change event keeps 3.46 too', e.sizeInput.value === '3.46', e.sizeInput.value);
    e.sizeRoot.down.dispatch('click', { detail: 0 });
    check('the down chevron after the blur steps to 3 (ceil(3.46) - 1), not 2', e.layer.shapeSizeFactor === 3 && e.sizeInput.value === '3' && e.grids.join() === '3', e.layer.shapeSizeFactor + ' / ' + e.sizeInput.value);
    e.sync();
    check('a whole size drops data-frac again (the field is 2.4ch as before)', e.sizeInput.getAttribute('data-frac') === null);
    const u = build(ALIGNED); u.show(); u.sizeInput.dispatch('blur'); u.sizeRoot.up.dispatch('click', { detail: 0 });
    check('the up chevron after the blur steps to 4 (floor(3.46) + 1)', u.layer.shapeSizeFactor === 4 && u.sizeInput.value === '4', u.layer.shapeSizeFactor + ' / ' + u.sizeInput.value);
    const big = build(2 * 9 / Math.sqrt(3)); big.show(); big.sync(); big.sizeInput.dispatch('blur');
    check('a size above 9 (triangle base 9 <- hexagon, 10.39) shows 10.4 and keeps it on blur; down goes to 9', big.sizeInput.value === '10.4' && (big.sizeRoot.down.dispatch('click', { detail: 0 }), big.layer.shapeSizeFactor === 9), big.sizeInput.value + ' / ' + big.layer.shapeSizeFactor);
    const w = build(5); w.show(); w.sizeInput.value = '5.7'; w.sizeInput.dispatch('blur');
    check('a typed fraction the sketch did not store (5.7 typed, 5 stored) shows the stored 5 after the blur, as before', w.sizeInput.value === '5' && w.layer.shapeSizeFactor === 5, w.sizeInput.value);
});

console.log(`\n${checks - failures}/${checks} checks passed`);
console.log(failures ? 'FAIL' : 'PASS');
process.exit(failures ? 1 : 0);
