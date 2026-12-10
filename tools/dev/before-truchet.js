/*
 * tools/dev/before-truchet.js - I-T4 (Truchet quarter): the five source files as they were BEFORE the approved Truchet hunks, i.e. as in b3651870.
 * The old "unchanged" pins compare these files with a historic tree; the Truchet feature changed them on purpose (approved paths: core/tiling.js, core/export.js, core/session.js,
 * core/session-apply.js, sketch.js), so they compare them through this function, applied FIRST, before the older before-taskNNN.js steps:
 *     beforeTruchet(text, file) returns the text without exactly the Truchet hunks. Files not listed come back unchanged.
 * Exact, no pattern: every hunk is a pair of literal texts derived from `git diff b3651870 feature/truchet-quarter -- <file>` (the changed lines plus the context lines needed to find them once).
 * A hunk that cannot be found exactly once, or two hunks that overlap, THROWS: it is never passed through silently. When someone later changes tiling.js, sketch.js, export.js or session*.js
 * in the same place as a Truchet hunk, this stops loudly (wanted): the pair must then be re-derived from the diff. The rest of every file stays pinned in full.
 * Self-proof: tools/dev/test-before-truchet.js checks beforeTruchet(file) === git show b3651870:file for all five files, and the two failure modes.
 */
const HUNKS = {
    "core/tiling.js": [
        // computeLayerCellFaces: the managed Truchet layer is eligible for the face fills (I-T2)
        { a: "    const fieldOnly = !!(activeNetWarp && activeNetWarp.field);\n    const quarter = l => l.isTruchet === true && l.shape === currentShape && ['square', 'hex', 'triangle'].includes(l.shape) && l.quarterFaces &&\n        typeof Truchet !== 'undefined' && Truchet.state?.layer === l;\n    const active = additionalLayers.filter(l => l.enabled && layerShowsFaces(l) && (quarter(l) || l.shapeSizeFactor === shapeSizeFactor && (l.rotation || 0) === 0 && (!fieldOnly || layerGridMatchesBase(l))));",
          b: "    const fieldOnly = !!(activeNetWarp && activeNetWarp.field);\n    const active = additionalLayers.filter(l => l.enabled && layerShowsFaces(l) && l.shapeSizeFactor === shapeSizeFactor && (l.rotation || 0) === 0 && (!fieldOnly || layerGridMatchesBase(l)));" },
        // computeLayerCellFaces: its quarterFaces are used as they are (I-T2)
        { a: "    additionalLayers.forEach((layer, i) => {\n        if (layer.enabled && layerShowsFaces(layer) && quarter(layer)) {\n            map.set(i, layer.quarterFaces);\n            return;\n        }",
          b: "    additionalLayers.forEach((layer, i) => {" },
        // coveredRectCorners: the view shift (N3)
        { a: "    const m = maxLayerOffset();\n    const shift = typeof Truchet !== 'undefined' ? Truchet.appliedViewShift() : null;\n    const x0 = -m.x - (shift?.x || 0), y0 = -m.y - (shift?.y || 0), x1 = width + m.x - (shift?.x || 0), y1 = height + m.y - (shift?.y || 0);",
          b: "    const m = maxLayerOffset();\n    const x0 = -m.x, y0 = -m.y, x1 = width + m.x, y1 = height + m.y;" },
        // tileHex: only the managed hex layer, the canvas-bounds pass (P1)
        { a: "    const b = latticeIJBounds(v1, v2, ctr, coveredRectCorners(), 3);\n    // Nur der unabhängige Canvas-Pass der aktuell verwalteten Hex-Truchet-Ebene.\n    const managed = override && typeof Truchet !== 'undefined' && Truchet.state?.layer;\n    const outside = managed?.isTruchet === true && managed.shape === 'hex' && override.shape === 'hex' &&\n        managed.connections === connSet && managed.nodes === nodeArr && managed.outerCorners === override.outerCorners &&\n        !additionalLayers.some(l => l !== managed && (l._morphNodes || l.nodes) === nodeArr) &&\n        !rotationDeg && symmetryModeOverride === 'none' && !activeNetWarp && curveType.kind === 'straight' &&\n        !segmentCollector && !svgPathCollector && typeof drawingContext !== 'undefined' &&\n        Truchet.hexCanvasBounds(drawingContext, centroid, nodeArr, cellFaces, lineStyle.weight);",
          b: "    const b = latticeIJBounds(v1, v2, ctr, coveredRectCorners(), 3);" },
        // tileHex: the skip of tiles outside the canvas (P1)
        { a: "            const tileC = { x: ctr.x + i * v1.x + j * v2.x + layerOffsetX, y: ctr.y + i * v1.y + j * v2.y + layerOffsetY };\n            if (outside && outside(tileC)) continue;",
          b: "            const tileC = { x: ctr.x + i * v1.x + j * v2.x + layerOffsetX, y: ctr.y + i * v1.y + j * v2.y + layerOffsetY };" },
        // drawAdditionalLayers: a managed triangle layer holding the whole cell draws no turned down triangle (R)
        { a: "        if (flip180 && layer.isTruchet === true && layer.shape === 'triangle' && layer.quarterResult && layer.quarterResult.fullCell === true) return;   // content = the whole cell: no turned down triangle\n        const layerTileC = layerTileCentroid(tileCentroid, layer);",
          b: "        const layerTileC = layerTileCentroid(tileCentroid, layer);" },
        // tileTriangle: the managed layer with the whole cell as content (R)
        { a: "    // Managed Truchet layer whose content is the whole cell (up and down triangle): no turned down triangle (see the loop below).\n    const managed = override && typeof Truchet !== 'undefined' && Truchet.state?.layer;\n    const fullCell = !!(managed && managed.isTruchet === true && managed.shape === 'triangle' && managed.outerCorners === override.outerCorners &&\n        managed.quarterResult && managed.quarterResult.fullCell === true);\n    const A = oc[0], B = oc[1], C = oc[2];",
          b: "    const A = oc[0], B = oc[1], C = oc[2];" },
        // tileTriangle: its loop skips the down triangle for such a layer (R)
        { a: "            if (fullCell) continue;\n            const centerDown",
          b: "            const centerDown" },
        // Truchet area fill pass (stage 2): the module flag and the layer override helper
        { a: "// Truchet area fill pass (stage 2): while true, drawShapeCell() draws nothing (the independent layer pass then draws only the face fills).\nlet _fillPassOnly = false;\n// The `override` of an additional layer's independent tile pass (one place for the layer pass and the fill pass).\nfunction _layerOverride(layer) {\n    return { outerCorners: layer.outerCorners, centroid: layer.centroid, connections: layer._morphConnections || layer.connections, nodes: layer._morphNodes || layer.nodes, offsetX: layer.offsetX, offsetY: layer.offsetY, rotation: layer.rotation, shape: layer.shape, symmetryMode: layer.symmetryMode };\n}\n\n",
          b: "" },
        // Truchet area fill pass: the fill pass handle, the base draws no face fills while it runs (_drawTessellationCore)
        { a: "    // Truchet area fill pass: with a complete Truchet layer (Truchet.fillPass(), null otherwise = every path below byte for byte as before) the layer's own faces are drawn first,\n    // before ALL lines, and the base draws no face fills (they are in the layer's faces: its background faces and the base colours under them).\n    const fillPass = typeof Truchet !== 'undefined' ? Truchet.fillPass() : null;\n    const cellFaces = (!fillPass && showFaces",
          b: "    const cellFaces = (showFaces" },
        // Truchet area fill pass: the layer's faces are drawn first, before all lines (_drawTessellationCore)
        { a: "    if (fillPass) {\n        if (layerCellFaces) layerCellFaces.delete(fillPass.index);\n        _fillPassOnly = true;\n        try { tileFor(fillPass.layer.shape)(fillPass.faces, null, _layerOverride(fillPass.layer)); } finally { _fillPassOnly = false; }\n    }\n",
          b: "" },
        // Truchet area fill pass: the independent layer pass takes the shared override helper (_drawTessellationCore)
        { a: "        const override = _layerOverride(layer);",
          b: "        const override = { outerCorners: layer.outerCorners, centroid: layer.centroid, connections: layer._morphConnections || layer.connections, nodes: layer._morphNodes || layer.nodes, offsetX: layer.offsetX, offsetY: layer.offsetY, rotation: layer.rotation, shape: layer.shape, symmetryMode: layer.symmetryMode };" },
        // Truchet area fill pass: drawShapeCell draws nothing during the fill pass
        { a: "    if (_fillPassOnly) return;   // Truchet area fill pass: faces only, the lines come later\n",
          b: "" },
        // Task 229 (plan 228): tileTriangle skips the face fills and lines of tiles entirely outside the canvas: the test and the up triangle
        { a: "    const b = latticeIJBounds(v1, v2, B, coveredRectCorners(), 4);\n    // Task 229 (plan 228): a tile whose face fills or lines lie entirely outside the canvas does not draw them (95 % of the tiles of a\n    // Truchet fill pass did). Extent: a disc around the tile centre whose radius is the farthest node from the shared centroid - toTileLocal()\n    // (flip, rotation) and the cell symmetry keep that distance; the nodes of the face set passed in and of the drawn cell count\n    // separately (a layer or the fill pass brings its own, never the base corners). The canvas is moved against the Truchet view shift\n    // (as in coveredRectCorners()). Under a Field the test runs in the warp's frame coordinates: F maps each axis on its own and\n    // monotonically, so the preimage of the canvas box is a box (its corners through invertNetWarp()), and a disc box that misses it\n    // is drawn outside the canvas (an F-image of a box is a parallelogram, so chords stay inside it). Any other warp (3C), a segment\n    // collector and curved lines: no skip. drawAdditionalLayers() is never skipped. Only while the managed Truchet layer exists (as tileHex()'s\n    // skip; without it every drawn call stays as before), and never for an empty layer without faces (the morph's tile recorder needs every tile).\n    const outside = (() => {\n        if (typeof Truchet === 'undefined' || !Truchet.state || !Truchet.state.layer) return null;\n        if (!cellFaces && override && (!override.connections || override.connections.length === 0)) return null;\n        if (typeof segmentCollector !== 'undefined' && segmentCollector) return null;\n        if (typeof activeNetWarp !== 'undefined' && activeNetWarp && !(activeNetWarp.field && !activeNetWarp.projective)) return null;\n        const shift = typeof Truchet !== 'undefined' ? Truchet.appliedViewShift() : null;\n        const m = 2 + (typeof lineStyle !== 'undefined' && lineStyle && lineStyle.weight > 0 ? lineStyle.weight : 2);\n        const x0 = -m - (shift?.x || 0), y0 = -m - (shift?.y || 0), x1 = width + m - (shift?.x || 0), y1 = height + m - (shift?.y || 0);\n        const w = typeof activeNetWarp !== 'undefined' ? activeNetWarp : null;\n        if (!w) return (c, r) => c.x + r < x0 || c.x - r > x1 || c.y + r < y0 || c.y - r > y1;\n        const F = w.frame || w, box = pts => pts.map(p => netWarpTileCoords(w, p)).reduce((a, q) => [Math.min(a[0], q.s), Math.max(a[1], q.s), Math.min(a[2], q.t), Math.max(a[3], q.t)], [Infinity, -Infinity, Infinity, -Infinity]);\n        const C = box([{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]);\n        const at = (s, t) => ({ x: F.c0.x + s * F.v1.x + t * F.v2.x, y: F.c0.y + s * F.v1.y + t * F.v2.y });\n        const P = box([at(C[0], C[2]), at(C[1], C[2]), at(C[1], C[3]), at(C[0], C[3])].map(p => invertNetWarp(w, p)));\n        const ks = Math.hypot(F.v2.x, F.v2.y) / Math.abs(F.det), kt = Math.hypot(F.v1.x, F.v1.y) / Math.abs(F.det);\n        return (c, r) => { const q = netWarpTileCoords(w, c), ds = r * ks, dt = r * kt; return q.s + ds < P[0] || q.s - ds > P[1] || q.t + dt < P[2] || q.t - dt > P[3]; };\n    })();\n    const reach = list => { let r = 0; for (const n of list) { const d = Math.hypot(n.x - centroid.x, n.y - centroid.y); if (d > r) r = d; } return r; };\n    const rFill = outside && cellFaces && cellFaces.nodes ? reach(cellFaces.nodes) : null;\n    const rLine = outside && curveType.kind === 'straight' && !_fillPassOnly ? reach(nodeArr) : null;\n    const fillOut = c => rFill !== null && outside(c, rFill), lineOut = c => rLine !== null && outside(c, rLine);\n\n    for (let j = b.jMin; j <= b.jMax; j++) {\n        for (let i = b.iMin; i <= b.iMax; i++) {\n            const anchor = {\n                x: B.x + i * v1.x + j * v2.x + patternShiftX,\n                y: B.y + i * v1.y + j * v2.y + patternShiftY\n            };\n\n            // Aufrechtes Dreieck\n            const centerUp = { x: anchor.x + upOffset.x + layerOffsetX, y: anchor.y + upOffset.y + layerOffsetY };\n            if (cellFaces && !fillOut(centerUp)) drawFaceFillsAtTile(cellFaces, centerUp, false);\n            if (!lineOut(centerUp)) drawShapeCell(connSet, centerUp, false, nodeArr, rotationDeg, mirrorAxisOverride, shapeOverride, symmetryModeOverride);",
          b: "    const b = latticeIJBounds(v1, v2, B, coveredRectCorners(), 4);\n\n    for (let j = b.jMin; j <= b.jMax; j++) {\n        for (let i = b.iMin; i <= b.iMax; i++) {\n            const anchor = {\n                x: B.x + i * v1.x + j * v2.x + patternShiftX,\n                y: B.y + i * v1.y + j * v2.y + patternShiftY\n            };\n\n            // Aufrechtes Dreieck\n            const centerUp = { x: anchor.x + upOffset.x + layerOffsetX, y: anchor.y + upOffset.y + layerOffsetY };\n            if (cellFaces) drawFaceFillsAtTile(cellFaces, centerUp, false);\n            drawShapeCell(connSet, centerUp, false, nodeArr, rotationDeg, mirrorAxisOverride, shapeOverride, symmetryModeOverride);" },
        // Task 229: the same skip for the down triangle
        { a: "            if (cellFaces && !fillOut(centerDown)) drawFaceFillsAtTile(cellFaces, centerDown, true);\n            if (!lineOut(centerDown)) drawShapeCell(connSet, centerDown, true, nodeArr, rotationDeg, mirrorAxisOverride, shapeOverride, symmetryModeOverride);",
          b: "            if (cellFaces) drawFaceFillsAtTile(cellFaces, centerDown, true);\n            drawShapeCell(connSet, centerDown, true, nodeArr, rotationDeg, mirrorAxisOverride, shapeOverride, symmetryModeOverride);" },
    ],
    "core/export.js": [
        // generateSVGString: the view shift group opens (N3)
        { a: "    svg += `  <rect x=\"0\" y=\"0\" width=\"${w}\" height=\"${h}\" fill=\"${bgColor.trim() || '#ffffff'}\" />\\n`;\n    const viewShift = typeof Truchet !== 'undefined' ? Truchet.appliedViewShift() : null;\n    if (viewShift) svg += `  <g transform=\"translate(${viewShift.x.toFixed(2)} ${viewShift.y.toFixed(2)})\">\\n`;",
          b: "    svg += `  <rect x=\"0\" y=\"0\" width=\"${w}\" height=\"${h}\" fill=\"${bgColor.trim() || '#ffffff'}\" />\\n`;" },
        // generateSVGString: the view shift group closes (N3)
        { a: "    }\n    if (viewShift) svg += `  </g>\\n`;",
          b: "    }" },
    ],
    "core/session.js": [
        // buildSessionSnapshot: the optional settings.truchet block (K-1)
        { a: "            grayTones: _grayTonesNormalize(s.grayTones),\n        }, s.truchet ? {truchet:s.truchet} : {}, _snapMorph(s.spatialMorph), _snapLines(s.lineStyle), _snapExportName(s.exportName), s.baseAutoFill === true ? { autoFill: true } : {}),   // task 184: settings.autoFill, only when true",
          b: "            grayTones: _grayTonesNormalize(s.grayTones),\n        }, _snapMorph(s.spatialMorph), _snapLines(s.lineStyle), _snapExportName(s.exportName), s.baseAutoFill === true ? { autoFill: true } : {}),   // task 184: settings.autoFill, only when true" },
        // validateSession: Truchet.validate of settings.truchet (K-1)
        { a: "        }\n        if (st.truchet !== undefined && typeof Truchet !== 'undefined') settings.truchet = Truchet.validate(st.truchet, st.shape, layers, activeLayer, timeline);",
          b: "        }" },
    ],
    "core/session-apply.js": [
        // captureSessionGlobals: truchet state (K-1)
        { a: "    return {\n        ...(typeof Truchet === 'undefined' ? {} : { truchet: Truchet.state }),",
          b: "    return {" },
        // _restoreSessionGlobals: Truchet.rollback (K-1)
        { a: "function _restoreSessionGlobals(c) {\n    if (typeof Truchet !== 'undefined') Truchet.rollback(c.truchet);",
          b: "function _restoreSessionGlobals(c) {" },
        // collectSessionState: Truchet.sessionView (K-1)
        { a: "        connections, redoStack, nodes, baseFaceAssignments, baseFacePalette, baseFaceAnchor, baseLastHarmonyType, baseLastSelection, baseDistributionStrategy,\n        ...(typeof Truchet === 'undefined' ? { additionalLayers: layers, timeline, activeLayer } : Truchet.sessionView(layers, timeline, activeLayer)),",
          b: "        connections, redoStack, nodes, baseFaceAssignments, baseFacePalette, baseFaceAnchor, baseLastHarmonyType, baseLastSelection, baseDistributionStrategy,\n        additionalLayers: layers, timeline, activeLayer," },
        // applySessionSnapshot: Truchet.restore (K-1)
        { a: "        baseNetTransform = built.netTransform; baseNetAnimation = null; faceHover = null; spatialMorph = built.spatialMorph; lineStyle = built.lineStyle; uiMode = built.uiMode; exportName = built.exportName; grayTones = built.grayTones; baseAutoFill = st.autoFill === true;   // task 184\n        if (typeof Truchet !== 'undefined') Truchet.restore(st.truchet);",
          b: "        baseNetTransform = built.netTransform; baseNetAnimation = null; faceHover = null; spatialMorph = built.spatialMorph; lineStyle = built.lineStyle; uiMode = built.uiMode; exportName = built.exportName; grayTones = built.grayTones; baseAutoFill = st.autoFill === true;   // task 184" },
    ],
    "sketch.js": [
        // draw: view shift translate and try (N3)
        { a: "\n    const viewShift = typeof Truchet !== 'undefined' ? Truchet.appliedViewShift() : null;\n    if (viewShift) translate(viewShift.x, viewShift.y);\n    try {",
          b: "" },
        // draw: finally, translate back (N3)
        { a: "\n    } finally {\n        if (viewShift) translate(-viewShift.x, -viewShift.y);\n    }\n",
          b: "" },
        // mouseMoved: pointer to model units (N3)
        { a: "    if (altNetActive && altNetPending && altNetPending.q !== undefined) {\n        const pointer = typeof Truchet !== 'undefined' ? Truchet.viewToModel({ x: mouseX, y: mouseY }) : { x: mouseX, y: mouseY };\n        altNetPending.previewSide = sideOfLine(altNetPending.p, altNetPending.q, pointer);",
          b: "    if (altNetActive && altNetPending && altNetPending.q !== undefined) {\n        altNetPending.previewSide = sideOfLine(altNetPending.p, altNetPending.q, { x: mouseX, y: mouseY });" },
        // pressAt: x, y to model units (N3)
        { a: "    if (x < 0 || x > width || y < 0 || y > height) return;\n    // Truchet view shift: hit and bounds are in canvas (screen) units; everything below works in model units (one conversion point).\n    if (typeof Truchet !== 'undefined') { const m = Truchet.viewToModel({ x, y }); x = m.x; y = m.y; }",
          b: "    if (x < 0 || x > width || y < 0 || y > height) return;" },
        // tapPress: the tap point to model units (N3)
        { a: "    const p = clientToSketch(tap.x, tap.y);\n    if (altNetActive && altNetPending && altNetPending.q !== undefined) altNetPending.previewSide = sideOfLine(altNetPending.p, altNetPending.q, typeof Truchet !== 'undefined' ? Truchet.viewToModel(p) : p);",
          b: "    const p = clientToSketch(tap.x, tap.y);\n    if (altNetActive && altNetPending && altNetPending.q !== undefined) altNetPending.previewSide = sideOfLine(altNetPending.p, altNetPending.q, p);" },
        // drawnHitNodes: hit nodes in canvas units (N3)
        { a: "    const arr = activeNodes(), netWarp = netWarpBaseNow(), hitLayer = activeLayer === 'base' ? null : additionalLayers[activeLayer];\n    const shift = typeof Truchet !== 'undefined' ? Truchet.appliedViewShift() : null;\n    return arr.map(nd => { const q = hitLayer ? layerNodeDrawnPosition(hitLayer, nd) : nd; const p = netWarp ? applyNetWarp(netWarp, q) : q; return { id: nd.id, x: p.x + (shift?.x || 0), y: p.y + (shift?.y || 0) }; });",
          b: "    const arr = activeNodes(), netWarp = netWarpBaseNow(), hitLayer = activeLayer === 'base' ? null : additionalLayers[activeLayer];\n    return arr.map(nd => { const q = hitLayer ? layerNodeDrawnPosition(hitLayer, nd) : nd; const p = netWarp ? applyNetWarp(netWarp, q) : q; return { id: nd.id, x: p.x, y: p.y }; });" },
    ],
};

function beforeTruchet(text, file) {
    const hunks = HUNKS[file];
    if (!hunks) return text;
    const found = hunks.map((h, i) => {
        const at = text.indexOf(h.a);
        if (at < 0) throw new Error('before-truchet: hunk ' + (i + 1) + ' of ' + file + ' not found (the file changed in the place of a Truchet hunk, or the Truchet hunk is missing)');
        if (text.indexOf(h.a, at + 1) >= 0) throw new Error('before-truchet: hunk ' + (i + 1) + ' of ' + file + ' is not unique');
        return { at, h };
    }).sort((x, y) => y.at - x.at);
    let t = text;
    for (let i = 0; i < found.length; i++) {
        const { at, h } = found[i];
        if (i > 0 && at + h.a.length > found[i - 1].at) throw new Error('before-truchet: two hunks of ' + file + ' overlap');
        t = t.slice(0, at) + h.b + t.slice(at + h.a.length);
    }
    return t;
}
module.exports = beforeTruchet;
module.exports.HUNKS = HUNKS;
