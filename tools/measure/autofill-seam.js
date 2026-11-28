/**
 * tools/measure/autofill-seam.js - task 184, seam measurement (not part of any test suite; run in the browser).
 * Question: are there visible gaps between the cells' background faces (auto-fill) at pixel density 1, 2 and 3?
 * How: open http://localhost:<port>/index.html?mode=advanced in Chromium, paste this file into the console (or run it with the browser tool).
 * It loads presets/quadrat-drehung-flaeche.session.json without the outline line ([5,25]), paints the paper magenta (--panel-bg-color),
 * and counts magenta and magenta-tinted pixels on the real p5 canvas: "heute" (no auto-fill, the control: the detector must see the background)
 * and "autofill" (the border polygon from the cell corners, installed as a temporary wrapper around computeCellFaces until the real opts.autoFill exists).
 * A seam = pure > 0 or tint > 0 in the "autofill" rows. Faces are drawn with noStroke(), so nothing hides a gap.
 * Result 2026-11-28 (Chromium pane): heute x1/x2/x3 pure 266448 / 1065672 / 2414432 (control sees the background); autofill x1/x2/x3 pure 0, tint 0.
 */
(async () => {
    const txt = await (await fetch('presets/quadrat-drehung-flaeche.session.json')).text();
    const d = JSON.parse(txt); d.base.connections = [[5, 11]]; d.base.faceAssignments = []; d.settings.uiMode = 'advanced';
    const parsed = parseSession(JSON.stringify(d)); if (!parsed.ok) return 'parse ' + parsed.code;
    const plan = planSessionRestore(parsed.snapshot, { canvasW, canvasH }); if (!plan.ok) return 'plan ' + plan.code;
    if (!applySessionSnapshot(parsed.snapshot, plan.plan, window.sessionUi).ok) return 'apply failed';
    if (!window.__origCCF) {
        window.__origCCF = computeCellFaces;
        computeCellFaces = function (connSet, gridNodes, asg, hl, sheet) {
            if (!window.__af) return window.__origCCF(connSet, gridNodes, asg, hl, sheet);
            const corners = sheet ? sheet.outerCorners : outerCorners;
            const ns = corners.map((c, k) => ({ id: -5000 - k, x: c.x, y: c.y, free: true }));
            const cs = ns.map((n, k) => [n.id, ns[(k + 1) % ns.length].id]);
            return window.__origCCF(connSet.concat(cs), gridNodes.concat(ns), asg, hl, sheet);
        };
    }
    document.body.style.setProperty('--panel-bg-color', '#ff00ff');
    const out = {};
    for (const af of [false, true]) for (const dens of [1, 2, 3]) {
        window.__af = af; pixelDensity(dens); redraw(); await new Promise(r => setTimeout(r, 150)); redraw();
        const c = document.querySelector('#canvas-container canvas');
        const im = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let pure = 0, tint = 0;
        for (let i = 0; i < im.length; i += 4) {
            const R = im[i], G = im[i + 1], B = im[i + 2];
            if (R > 250 && G < 5 && B > 250) pure++; else if (R - G > 6 && B - G > 6) tint++;
        }
        out[(af ? 'autofill' : 'heute') + ' x' + dens] = { width: c.width, pure, tint };
    }
    window.__af = true; pixelDensity(2); redraw();
    return out;
})();
