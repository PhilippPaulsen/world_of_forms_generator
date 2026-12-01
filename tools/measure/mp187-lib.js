/**
 * tools/measure/mp187-lib.js - task 187 (measurement only, browser script: fetch + eval in a page of the generator, then use window.mp187).
 *   (0, eval)(await (await fetch('tools/measure/mp187-lib.js')).text())
 * Uses the REAL app paths only: parseSession / planSessionRestore / applySessionSnapshot to load a session, the real rail switch #btn-toggle-autofill
 * (click) for the field, the real computeCellFaces call inside draw (no wrapper), the real p5 canvas.
 */
(function () {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const mp = window.mp187 = {};
    mp.env = () => ({ ua: navigator.userAgent, innerWidth, innerHeight, dpr: devicePixelRatio, pointerCoarse: matchMedia('(pointer: coarse)').matches, path: location.href });
    // load a session JSON text (settings.uiMode forced to advanced by the generator script); optional mutate(d) on the parsed object
    mp.load = async function (url, mutate) {
        const d = JSON.parse(await (await fetch(url)).text());
        if (mutate) mutate(d);
        const parsed = parseSession(JSON.stringify(d)); if (!parsed.ok) throw new Error('parse ' + parsed.code);
        const plan = planSessionRestore(parsed.snapshot, { canvasW, canvasH }); if (!plan.ok) throw new Error('plan ' + plan.code);
        if (!applySessionSnapshot(parsed.snapshot, plan.plan, window.sessionUi).ok) throw new Error('apply failed');
        redraw(); await sleep(150); redraw();
    };
    mp.btn = () => document.getElementById('btn-toggle-autofill');
    // the real switch of the base sheet (rail, Mehr); returns the state read back from baseAutoFill AND aria/active
    mp.setField = async function (on) {
        const b = mp.btn(); if (!b) throw new Error('no #btn-toggle-autofill');
        if ((baseAutoFill === true) !== on) { b.click(); await sleep(100); }
        redraw(); await sleep(100); redraw();
        return { baseAutoFill, active: b.classList.contains('active'), disabled: b.disabled || b.getAttribute('aria-disabled') };
    };
    mp.canvas = () => document.querySelector('#canvas-container canvas');
    // count tinted pixels on the real canvas; paper = magenta (--panel-bg-color) so every background pixel is #ff00ff
    mp.count = async function (dens) {
        pixelDensity(dens); redraw(); await sleep(150); redraw();
        const c = mp.canvas(), im = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let pure = 0, tint = 0;
        for (let i = 0; i < im.length; i += 4) { const R = im[i], G = im[i + 1], B = im[i + 2]; if (R > 250 && G < 5 && B > 250) pure++; else if (R - G > 6 && B - G > 6) tint++; }
        return { width: c.width, height: c.height, pure, tint };
    };
    mp.magenta = () => document.body.style.setProperty('--panel-bg-color', '#ff00ff');
    mp.paper = () => document.body.style.removeProperty('--panel-bg-color');
    mp.png = () => mp.canvas().toDataURL('image/png');
    mp.nFaces = () => computeCellFaces(connections, nodes, faceAssignmentsFor('base'), faceHighlightKeyFor('base')).faces.length;
    mp.sleep = sleep;
})();
