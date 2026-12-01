/**
 * tools/measure/mp187-make-sessions.js - task 187 (measurement only). Builds the single-sheet test sessions for the auto-fill pictures and counts (a):
 * square / triangle / hexagon, order 3, size 3, the configuration of tools/presets/test-autofill.js section a (two orbit representatives reps[2], reps[5]),
 * NO outline line, auto-fill off. Two variants per shape: mp187-<shape>.session.json = gray fill only (for the seam count: a gray face never reads as "tinted"
 * against the magenta paper, like the preset of task 184), mp187-<shape>-farbe.session.json = gray fill + harmony colours (for the pictures).
 *   node tools/measure/mp187-make-sessions.js <outdir>
 */
'use strict';
const fs = require('fs'), path = require('path');
const S = require('../session/scenarios.js'), F = require('../session/fixtures.js');
const out = process.argv[2]; if (!out) { console.error('usage: node mp187-make-sessions.js <outdir>'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const CFG = [['square', 3, 'rotation3'], ['triangle', 3, 'rotation_reflection6'], ['hex', 3, 'rotation_reflection6']];
const info = {};
for (const [shape, order, mode] of CFG) for (const variant of ['gray', 'farbe']) {
    const ctx = S.world(shape, order, 3, mode);
    const reps = S.orbitReps(ctx);
    const conns = [reps[Math.min(2, reps.length - 1)], reps[Math.min(5, reps.length - 1)]];
    ctx.run(`connections = ${JSON.stringify(conns)}; showFaces = true; showNodes = false;`);
    if (variant === 'farbe') S.colorBase(ctx, { strategy: 'cyclic', idx: '0, 0', hue: 1, reg: 0, type: 'custom' });
    else ctx.run(`(function () {
        const res = computeCellFaces(connections, nodes, null);
        const group = getGroupElementsCached(nodes, centroid, currentShape, symmetryMode, outerCorners);
        applyHarmonyToPattern(${JSON.stringify(F.GRAY1)}, baseFaceAssignments, computeFaceTrails(res, group), 'cyclic', undefined, { ruleId: 'max-contrast-gray', source: 'maxContrastGray', fillOnly: true });
    })()`);
    const snap = S.snapOf(ctx, S.uiOf(ctx, null, null)); snap.savedAt = 0; snap.settings.uiMode = 'advanced';
    fs.writeFileSync(path.join(out, 'mp187-' + shape + (variant === 'farbe' ? '-farbe' : '') + '.session.json'), JSON.stringify(snap));
    info[shape + '/' + variant] = { order, mode, size: 3, orbits: reps.length, connections: conns, gridNodes: snap.base.nodeCheck.count, faceAssignments: snap.base.faceAssignments.length };
}
console.log(JSON.stringify(info));
