/**
 * tools/measure/mp187-autofill.js - task 187 a): auto-fill on a single sheet of square / triangle / hexagon, field off and on with the REAL rail switch,
 * the real computeCellFaces call (no wrapper). Browser script: needs tools/measure/mp187-lib.js, the sessions of mp187-make-sessions.js under <dir>/ and a
 * receiver for the pictures (POST <post>/<name>). Returns the table of the seam count (density 1, 2, 3; magenta paper; pure = exactly magenta, tint = magenta-tinted).
 *   await mp187Autofill({ dir: '_mp187-out/', post: 'http://127.0.0.1:8993/' })
 */
async function mp187Autofill(o) {
    const mp = window.mp187, res = { env: mp.env(), cfg: {}, seam: {}, files: [] };
    const post = (n, b) => fetch(o.post + n, { method: 'POST', body: b });
    for (const s of ['square', 'triangle', 'hex']) {
        for (const variant of ['farbe', 'gray']) {
            await mp.load(o.dir + 'mp187-' + s + (variant === 'farbe' ? '-farbe' : '') + '.session.json');
            if (variant === 'gray') res.cfg[s] = { shape: currentShape, mode: symmetryMode, size: shapeSizeFactor, grid: baseGridSpecNow(), gridNodes: nodes.length, connections, curve: curveType, canvas: [canvasW, canvasH], outline: 'none (the sheet has no outline line)' };
            for (const on of [false, true]) {
                const key = s + '-' + (on ? 'an' : 'aus'), st = await mp.setField(on);
                if (variant === 'farbe') {   // pictures: normal paper, density 2 (PNG of the real canvas) and the real SVG export
                    pixelDensity(2); redraw(); await mp.sleep(150); redraw();
                    await post('mp187-' + key + '.png', Uint8Array.from(atob(mp.png().split(',')[1]), c => c.charCodeAt(0)));
                    await post('mp187-' + key + '.svg', generateSVGString()); res.files.push(key);
                    pixelDensity(1); redraw();
                } else {
                    res.seam[key] = { faces: mp.nFaces(), switch: st }; mp.magenta();
                    for (const d of [1, 2, 3]) res.seam[key]['x' + d] = await mp.count(d);
                    mp.paper(); pixelDensity(1); redraw();
                }
            }
        }
    }
    return res;
}
