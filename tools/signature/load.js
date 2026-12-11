// Task 256: test/tool helper, NOT a test. Loads the real core files into a vm (the signature core is not loaded by any page).
// SIGNATURE_JS = path of a mutated copy of core/signature.js (sabotage runs).
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..', '..');
function loadSignature(opts) {
    opts = opts || {};
    const sb = { Math, console, Number, Object, Error, Set, Map, WeakMap, JSON, String, Array, Infinity, NaN, parseInt, radians: d => d * Math.PI / 180, degrees: r => r * 180 / Math.PI, cos: Math.cos, sin: Math.sin, sqrt: Math.sqrt, atan2: Math.atan2, PI: Math.PI, abs: Math.abs, dist: (a, b, c, d) => Math.hypot(c - a, d - b) };
    vm.createContext(sb);
    const sigSrc = opts.source !== undefined ? opts.source : fs.readFileSync(process.env.SIGNATURE_JS || path.join(ROOT, 'core/signature.js'), 'utf8');
    for (const f of ['core/forms.js', 'core/symmetry.js', 'core/orbits.js', 'core/catalog.js', 'core/export.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), sb, { filename: f });
    vm.runInContext(sigSrc, sb, { filename: 'core/signature.js' });
    const get = n => vm.runInContext(n, sb);
    return { sb, get, ROOT };
}
module.exports = { loadSignature, ROOT };
