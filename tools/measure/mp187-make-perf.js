/**
 * tools/measure/mp187-make-perf.js - task 187 b): single-sheet and two-sheet sessions of increasing density for the redraw timing (field off / on).
 * Each case: shape, order, size, symmetry mode, K connections = orbit representatives spread evenly over all orbits (the same rule for every case), gray fill, auto-fill off.
 * Optional second sheet (layer 1, same shape and size, rotation 0, offset) with its own K2 connections.
 *   node tools/measure/mp187-make-perf.js <outdir> [name ...]
 */
'use strict';
const fs = require('fs'), path = require('path');
const S = require('../session/scenarios.js'), F = require('../session/fixtures.js');
const out = process.argv[2]; if (!out) { console.error('usage'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const CASES = {
    'perf-quadrat':  { shape: 'square',   order: 5, size: 3, mode: 'rotation3', K: 8 },
    'perf-dreieck':  { shape: 'triangle', order: 5, size: 3, mode: 'rotation_reflection6', K: 6 },
    'perf-4800a':   { shape: 'square',   order: 4, size: 3, mode: 'rotation3', K: 6 },
    'perf-4800b':   { shape: 'square',   order: 4, size: 3, mode: 'rotation3', K: 5 },
    'perf-hex-mid':  { shape: 'hex',      order: 3, size: 3, mode: 'rotation_reflection6', K: 4 },
    'perf-hex-dicht': { shape: 'hex',     order: 4, size: 3, mode: 'rotation_reflection6', K: 10 },
    'perf-zwei-ebenen': { shape: 'square', order: 5, size: 3, mode: 'rotation3', K: 6, layer: { K: 5, dx: 37, dy: 23 } },
};
const only = process.argv.slice(3), info = {};
const spread = (reps, k) => { const r = []; for (let i = 0; i < k && i < reps.length; i++) r.push(reps[Math.floor(i * reps.length / Math.min(k, reps.length))]); return r; };
for (const [name, c] of Object.entries(CASES)) {
    if (only.length && !only.includes(name)) continue;
    const ctx = S.world(c.shape, c.order, c.size, c.mode);
    const reps = S.orbitReps(ctx);
    const conns = spread(reps, c.K);
    ctx.run(`connections = ${JSON.stringify(conns)}; showFaces = true; showNodes = false;`);
    ctx.run(`(function () {
        const res = computeCellFaces(connections, nodes, null);
        const group = getGroupElementsCached(nodes, centroid, currentShape, symmetryMode, outerCorners);
        applyHarmonyToPattern(${JSON.stringify(F.GRAY1)}, baseFaceAssignments, computeFaceTrails(res, group), 'cyclic', undefined, { ruleId: 'max-contrast-gray', source: 'maxContrastGray', fillOnly: true });
    })()`);
    if (c.layer) {
        const lc = spread(reps, c.layer.K).reverse();
        S.addLayer(ctx, { connections: lc, offsetX: c.layer.dx, offsetY: c.layer.dy, rotation: 0, shape: c.shape, mode: c.mode, size: c.size, order: c.order, showFaces: true });
    }
    const faces = ctx.run('computeCellFaces(connections, nodes, null).faces.length');
    const snap = S.snapOf(ctx, S.uiOf(ctx, null, null)); snap.savedAt = 0; snap.settings.uiMode = 'advanced';
    fs.writeFileSync(path.join(out, 'mp187-' + name + '.session.json'), JSON.stringify(snap));
    info[name] = { ...c, orbits: reps.length, connections: conns, gridNodes: snap.base.nodeCheck.count, facesPerCellOff: faces, layers: (snap.layers || []).length };
}
console.log(JSON.stringify(info, null, 1));
