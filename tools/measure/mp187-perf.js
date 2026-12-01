/**
 * tools/measure/mp187-perf.js - task 187 b): redraw time and polygon count with the field (auto-fill) off and on. Browser script, needs mp187-lib.js and the
 * sessions of mp187-make-perf.js. Field on/off through the REAL switches (rail #btn-toggle-autofill for the base; for the layer sheets #btn-layer-autofill with the
 * layer selected by layerApi.select), so a sheet set takes the same code path as a click (the own layer pass of core/tiling.js when any sheet has the field on).
 * Per case and state: 1 warm-up redraw, then N runs; t_redraw = performance.now() around redraw() (the synchronous p5 draw), t_flush = the same plus a 1x1 getImageData
 * on the canvas (forces the 2D canvas to rasterise). Polygons = beginShape() calls during one redraw (every filled face and every shape-drawn line); faces/cell =
 * computeCellFaces(...).faces.length of the base. Returns min / median / max (ms) of both times.
 *   await mp187Perf({ dir: '_mp187-out/', names: [...], runs: 15 })
 */
async function mp187Perf(o) {
    const mp = window.mp187, runs = o.runs || 15, out = { env: mp.env(), runs, cases: {} };
    const stat = a => { const s = a.slice().sort((x, y) => x - y); return { min: +s[0].toFixed(2), median: +((s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2).toFixed(2), max: +s[s.length - 1].toFixed(2) }; };
    const setAll = async on => {   // base switch, then every layer's switch
        if (typeof layerApi !== 'undefined') layerApi.select('base');
        await mp.setField(on);
        for (let i = 0; i < additionalLayers.length; i++) {
            layerApi.select(i); await mp.sleep(50);
            const b = document.getElementById('btn-layer-autofill');
            if ((additionalLayers[i].autoFill === true) !== on) { b.click(); await mp.sleep(80); }
        }
        layerApi.select('base'); redraw(); await mp.sleep(100); redraw();
    };
    for (const name of o.names) {
        await mp.load(o.dir + 'mp187-' + name + '.session.json');
        const c = out.cases[name] = { layers: additionalLayers.length, canvas: [canvasW, canvasH] };
        for (const on of [false, true]) {
            await setAll(on);
            const flags = { base: baseAutoFill === true, layers: additionalLayers.map(l => l.autoFill === true) };
            let polys = 0; const ob = window.beginShape; window.beginShape = function () { polys++; return ob.apply(this, arguments); };
            redraw(); window.beginShape = ob;
            redraw();   // warm-up
            const tr = [], tf = [], cv = mp.canvas(), ctx2 = cv.getContext('2d');
            for (let i = 0; i < runs; i++) {
                let t0 = performance.now(); redraw(); tr.push(performance.now() - t0);
                t0 = performance.now(); redraw(); ctx2.getImageData(0, 0, 1, 1); tf.push(performance.now() - t0);
                await mp.sleep(30);
            }
            c[on ? 'an' : 'aus'] = { flags, polygons: polys, facesPerCell: mp.nFaces(), t_redraw: stat(tr), t_flush: stat(tf) };
        }
        const a = c.aus, b = c.an;
        c.factor_redraw = +(b.t_redraw.median / a.t_redraw.median).toFixed(2); c.factor_flush = +(b.t_flush.median / a.t_flush.median).toFixed(2);
        await setAll(false);
    }
    return out;
}
