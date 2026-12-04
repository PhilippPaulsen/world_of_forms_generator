/**
 * core/export.js
 * Export/serialization: PNG, JSON (buildExportData - the documented
 * prerequisite for roadmap 1.10's face-detection pass), and SVG. Part
 * of the portable "core" module set (see CLAUDE.md).
 */

// ----------------- EXPORT ----------------------------------------
// Task 144: the name of the files of the Download dialog. `exportName` (core/state.js, typed in the dialog, saved in the session) is cleaned here for the file system; empty or
// nothing usable left = the old stem 'world_of_forms' (so a person who types nothing gets exactly the old file names). Pure, no DOM.
var EXPORT_DEFAULT_STEM = 'world_of_forms';   // var, not const: tests load this file more than once into one context
var EXPORT_RESERVED_NAMES = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i;
function exportFileBase(raw) {
    if (typeof raw !== 'string') return '';
    let t = raw.normalize('NFC').replace(/[\t\n\r\u000b\u000c\u0085\u2028\u2029]/g, ' ').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '')   // control and invisible formatting characters
        .replace(/[\\/:*?"<>|]/g, ' ')                  // path separators and characters that Windows, macOS or Safari refuse or rewrite
        .replace(/\s+/g, '-')                            // one hyphen for any run of white space
        .replace(/-{2,}/g, '-').replace(/^[-.\s]+/, '').replace(/[-.\s]+$/, '');
    t = Array.from(t).slice(0, 60).join('').replace(/[-.\s]+$/, '');   // 60 characters (by code point, never half of a surrogate pair)
    if (!t) return '';
    if (EXPORT_RESERVED_NAMES.test(t.split('.')[0])) t = '_' + t;       // CON, PRN, NUL, COM1 ... are not valid file names on Windows, with or without an extension
    return t;
}
function exportFileStem() {
    const base = typeof exportName === 'string' ? exportFileBase(exportName) : '';
    return base || EXPORT_DEFAULT_STEM;
}
// the default names of the generator ('world_of_forms.json', 'world_of_forms_animation.zip', ...) take the person's stem; any other name is left alone
function exportFileName(filename) {
    return typeof filename === 'string' && filename.indexOf(EXPORT_DEFAULT_STEM) === 0 ? exportFileStem() + filename.slice(EXPORT_DEFAULT_STEM.length) : filename;
}
function exportPNG() {
    saveCanvas(exportFileStem(), 'png');
}

function downloadBlob(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = exportFileName(filename);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// Angle-sorted adjacency list for one connection set, shared by the
// base sheet and every additional layer below - same algorithm
// either way, just fed a different connSet/edges list.
function computeAdjacency(completeConnections, nodeById) {
    const adjacency = {};
    // Roadmap 1.12 stage 1 pass 2 (node-resolution fix, export path):
    // keys initialized from nodeById itself (whichever node set was
    // actually passed in), not always the base's global `nodes` - the
    // latter is byte-identical for the base sheet's own call (nodeById
    // there IS built from `nodes`), but was a real, separate bug for a
    // layer's own call: a layer with MORE nodes than the base would hit
    // adjacency[aId].push(...) below on an id never initialized here
    // (TypeError on undefined), and a layer with FEWER would carry
    // extra, meaningless base-only keys that don't belong to it at all.
    nodeById.forEach((n, id) => { adjacency[id] = []; });

    completeConnections.forEach((conn, edgeIndex) => {
        const [aId, bId] = conn;
        const a = nodeById.get(aId), b = nodeById.get(bId);
        if (!a || !b) return;
        const angleAB = (degrees(atan2(b.y - a.y, b.x - a.x)) + 360) % 360;
        const angleBA = (degrees(atan2(a.y - b.y, a.x - b.x)) + 360) % 360;
        adjacency[aId].push({ neighborId: bId, edgeIndex, angleDeg: angleAB });
        adjacency[bId].push({ neighborId: aId, edgeIndex, angleDeg: angleBA });
    });

    Object.keys(adjacency).forEach(id => {
        adjacency[id].sort((x, y) => x.angleDeg - y.angleDeg);
    });

    return adjacency;
}

// Builds the exportable state as plain data: the un-tessellated,
// un-symmetry-expanded base cell (nodes/connections are never mutated
// by drawConnectionWithSymmetry - that only computes transient copies
// at render time), plus an angle-sorted adjacency list per node so a
// later face-detection pass (see README "Flächenfärbung") can walk the
// minimal enclosed cycles without needing any structural change here.
//
// Roadmap 1.9 (generalizing 1.3(b)'s single geometry.overlay object):
// geometry.layers is additive and only present when at least one
// additional layer is enabled - geometry.nodes/edges/adjacency (the
// base sheet) are unchanged either way, so formatVersion stays 1 and
// existing consumers (e.g. SpaceHarmony's 2D import) that only look
// for formatVersion===1 + geometry.nodes/edges keep working
// unmodified. Renaming/reshaping the singular geometry.overlay object
// from 1.3(b) into a plural geometry.layers array is safe here and
// now, before anything external depends on it - grepped the whole
// project tree in the 1.9 design session and found no reference to
// geometry.overlay outside this file's own previous version. Each
// layer's adjacency is computed independently over its own edges, not
// merged across layers or with the base sheet's - a true cross-sheet
// merge needs the offset-shifted intersection geometry 1.10's line-
// intersection detection is scoped to compute, not this step; this
// just exports enough raw data (every enabled layer's own edges plus
// its offset) for that later pass to use.
//
// Roadmap 1.10a: geometry.faces / geometry.layers[].faces (per-sheet
// symmetry-orbit-colored bounded faces, from core/faces.js's
// findFaces()) are additive the same way, gated only on
// curveType.kind==='straight' (Roadmap 1.4-A: was curveAmount===0 -
// v1 is straight-line-only - see core/faces.js's computeCellFaces())
// rather than on the showFaces display toggle, since export should
// capture the pattern's actual structure independent of what's
// currently visible on screen. geometry.faceNodes / geometry.layers[].
// faceNodes (each face's own real+synthetic node set, with x/y) ride
// alongside so a consumer can resolve every id a face's nodeIds
// references - face detection can introduce synthetic intersection
// nodes (see splitSegments()) that aren't in geometry.nodes at all.
// Re-checked at implementation time (not assumed from the design
// session): grepped SpaceHarmony's whole tree - its only 2D-import
// consumers are importFlatForm() (FormGeneratorCore.js, reads only
// geometry.centroid/outerCorners/nodes/edges, explicitly does NOT
// process geometry.adjacency and computes form.faces itself via its
// own 3D _validateForm(), entirely independent of anything this export
// provides) and _isFlat2DExport() (App.js, checks only formatVersion===1
// + Array.isArray(geometry.nodes)) - neither touches geometry.faces or
// geometry.layers, so this addition is safe and formatVersion stays 1.
// Roadmap 1.10b-ii-c: crossLayerData - {latticeBasis, nodes, faces}
// (computeCrossLayerFaces()'s own result shape, minus its top-level
// `faces` field's implicit sheet attribution already living on each
// face) or null/undefined - is passed in as a PARAMETER rather than
// read from a global, unlike every other piece of state this function
// reads (connections, additionalLayers, nodes, ...). Reason: the
// cross-layer compute result (crossLayerResult) is sketch.js-owned
// state (added in 1.10b-ii-b, a UI-flow concern - the synchronous
// Compute button's own result cache), and CLAUDE.md's module map is
// explicit that core/* must never depend on sketch.js (dependencies
// point one way). The caller (sketch.js's export-JSON button handler)
// is what already knows whether a valid, non-stale result exists -
// see exportJSON() below, which just forwards whatever it's given.
// Task 063 (G6b, export v2): the grid of a sheet as the export states it, its nodes with the node number (zahl) and the lattice coordinates (u, v) where the
// lattice knows the id (free endpoints and ids outside the lattice stay {id, x, y}), and the line keys / grid name of its connections (core/orbits.js).
function _exportGrid(spec) {
    const g = { shape: spec.shape, ordnung: spec.ordnung, lage: spec.lage };
    if (spec.legacyC1 === true) g.legacyC1 = true;
    return g;
}
function _exportNodes(list, spec) {
    const num = gridNodeNumbersFor(spec);
    return list.map(n => {
        const o = { id: n.id, x: n.x, y: n.y }, e = num && !n.free ? num.get(n.id) : undefined;
        if (e) { o.zahl = e.zahl; o.u = e.u; o.v = e.v; }
        return o;
    });
}

function buildExportData(crossLayerData) {
    // Mirror the same completeness filter drawShapeCell() already applies -
    // a connection started by one click and never finished stays [id] (length 1).
    const completeConnections = connections.filter(c => c.length === 2);
    const nodeById = new Map(nodes.map(n => [n.id, n]));
    const adjacency = computeAdjacency(completeConnections, nodeById);
    const baseSpec = baseGridSpecNow();
    const baseKeys = gridLineKeysFor(baseSpec, completeConnections, symmetryMode);

    const data = {
        formatVersion: 2,   // task 063: v2 - meta.grid / nodes with zahl, u, v / lineKeys / name replace nodeCount, patternName and themeLineOrbits
        generator: "World of Forms Generator",
        exportedAt: new Date().toISOString(),
        meta: {
            shapeType: currentShape,
            shapeSizeFactor,
            ...(typeof shapeSizeFactorX !== 'undefined' && shapeSizeFactorX !== null && shapeSizeFactorY !== null && shapeSizeFactorX !== shapeSizeFactorY ? { size: { x: shapeSizeFactorX, y: shapeSizeFactorY } } : {}),   // task 079: only a non-square base (additive; X = Y stays byte-equal)
            grid: _exportGrid(baseSpec),
            symmetryMode,
            // Roadmap 1.5-B: this object-shorthand already captured
            // whatever curveType currently holds since 1.4-A, so no code
            // change was needed to export kind:'free's own seed/
            // roughness/visible fields - re-verified for real at 1.5-B
            // implementation time (not just predicted from the 1.5-A
            // design session): ran a real export with a full 'free'
            // curveType (seed/roughness/visible all set) through
            // SpaceHarmony's actual importFlatForm() and confirmed
            // point/line/face counts and 2D-export detection are
            // unaffected, same as every prior meta.* re-check in this
            // series - meta.* still isn't read by that importer at all,
            // regardless of curveType's shape.
            curveType,
            lineColor,
            // Roadmap 1.2-C: null unless the current net came from
            // rebuildGridFromConstruction() (core/state.js), in which
            // case {p,q,side,n} - the exact inputs that reproduce this
            // net's own geometry. Additive, not required for visual
            // fidelity (geometry.outerCorners/nodes already fully
            // describe the shape) - purely construction-history
            // reproducibility, same object-shorthand pattern as
            // curveType above. Re-verified against SpaceHarmony's real
            // importFlatForm()/_isFlat2DExport() with actual alt-net
            // data, same as every prior meta.* addition in this series -
            // that importer still doesn't read meta.* at all.
            altNetSeed
        },
        geometry: {
            centroid: { x: centroid.x, y: centroid.y },
            outerCorners: outerCorners.map(c => ({ x: c.x, y: c.y })),
            nodes: _exportNodes(nodes, baseSpec),
            edges: completeConnections.map(c => [c[0], c[1]]),
            lineKeys: baseKeys.tokens,
            adjacency
        }
    };
    // task 184: meta.autoFill ("background as area" of the base sheet) - additive, present ONLY when on (formatVersion stays 2; every export without the field is byte-identical to before)
    if (typeof baseAutoFill !== 'undefined' && baseAutoFill === true) data.meta.autoFill = true;

    // Roadmap 1.6 / Group E phase 2: meta.netTransform - present ONLY while a warp is in force, so every
    // regular export is byte-identical to before (formatVersion stays 1). geometry.nodes/edges stay
    // regular; the face lists below are omitted on a warped net (see netTransformExportData()).
    const netWarped = netWarpActive();
    // the DRAWN net (the animation frame while one is live), not the author spec; animationFrame says which progress it is
    if (netWarped) { data.meta.netTransform = netTransformExportData(netTransformNow(), baseGridDivisions(), _netSize(), (function () { const w = netWarpBaseNow(); return w && w.meshes ? w.meshes : undefined; })(), currentShape); const anim = netAnimationExportInfo(); if (anim) Object.assign(data.meta.netTransform, anim); }

    const enabledLayers = additionalLayers.filter(layer => layer.enabled);
    const layerFaceStores = []; // Group D Phase 4: filled per exported layer below, for meta.faceColoring
    if (enabledLayers.length > 0) {
        data.geometry.layers = enabledLayers.map((layer, layerIdx) => {
            const completeLayerConnections = layer.connections.filter(c => c.length === 2);
            // Roadmap 1.12 stage 1 pass 2 (node-resolution fix, export
            // path): this layer's OWN persisted nodes, not the base's -
            // same bug class the prior pass fixed for rendering/
            // interaction/live pattern-name display, found here
            // separately since export.js wasn't touched by that pass.
            // A layer's own connections reference ITS OWN node ids
            // (assigned by _subdivide*Interior() starting at 1 for
            // that layer's own nodeCount), which the base's nodeById
            // either resolves to the wrong (differently-positioned)
            // node of the same id, or - once a layer's own node count
            // exceeds the base's - finds nothing at all.
            const layerNodeById = new Map(layer.nodes.map(n => [n.id, n]));
            const layerSpec = layerGridSpecOf(layer);
            const layerKeys = gridLineKeysFor(layerSpec, completeLayerConnections, layer.symmetryMode);
            const layerGridOverride = { nodes: layer.nodes, centroid: layer.centroid, outerCorners: layer.outerCorners };
            const layerData = {
                // This layer's own real node positions, mirroring the
                // top-level geometry.nodes - without this, a consumer has
                // no way to resolve `edges`' node ids to real coordinates
                // at all once a layer's own grid differs from the base's
                // (same ids, different positions, or ids the base's own
                // node set doesn't even contain).
                nodes: _exportNodes(layer.nodes, layerSpec),
                // Roadmap 1.12 stage 2 (export extension, distinct from
                // the offsetX/offsetY-rendering fix this stage otherwise
                // makes): this layer's own outerCorners/centroid/
                // shapeSizeFactor/nodeCount, mirroring the top-level
                // geometry.outerCorners/centroid/meta.shapeSizeFactor/
                // meta.nodeCount. A pre-existing gap from stage 1, not
                // introduced here: without these, a consumer has no way
                // to derive this layer's own lattice vectors (v1/v2, its
                // actual tiling pitch) at all - `nodes`/`edges` alone
                // only describe its single un-tessellated cell, not how
                // that cell repeats. Harmless/redundant for a same-scale
                // layer (identical to the top-level fields already
                // exported) but necessary for a differently-scaled one.
                outerCorners: layer.outerCorners.map(c => ({ x: c.x, y: c.y })),
                centroid: { x: layer.centroid.x, y: layer.centroid.y },
                // Roadmap 1.12 stage 4 (export gap, flagged during the
                // orbits.js shape-mismatch fix, built separately here):
                // this layer's own shape - every sibling field above/
                // below already describes how this layer's own geometry
                // is placed/scaled, but nothing previously said WHAT
                // shape it actually is once that can differ from the
                // base's own meta.shapeType. No fallback default (unlike
                // rotation's `|| 0`) - unlike rotation, which guards a
                // hypothetical older-layer-object rehydration path, this
                // app has no import/rehydration mechanism of its own
                // (checked directly, not assumed) and addLayer() has set
                // .shape unconditionally on every layer since stage 4,
                // so every real layer object reaching this point already
                // has it.
                shape: layer.shape,
                // Roadmap 1.12 stage 5 (symmetryMode axis) part 2: this
                // layer's own symmetryMode, same precedent/reasoning as
                // shape directly above (added now that a layer has one,
                // Phase 1) - no fallback default needed for the identical
                // reason shape has none: addLayer() has set it
                // unconditionally on every layer since Phase 1, and this
                // app has no import/rehydration mechanism of its own.
                symmetryMode: layer.symmetryMode,
                shapeSizeFactor: layer.shapeSizeFactor,
                grid: _exportGrid(layerSpec),
                offsetX: layer.offsetX,
                offsetY: layer.offsetY,
                // Roadmap 1.12 stage 3: this layer's own rotation
                // (degrees, about the shared centroid) - same status as
                // offsetX/offsetY: a render-time placement parameter,
                // not baked into the exported nodes/outerCorners above
                // (which stay canonical/unrotated, per the stage-3
                // design's own point 1). A consumer wanting this layer's
                // actual rendered position applies rotation about
                // centroid first, then offsetX/offsetY - the same
                // reconstruction responsibility offsetX/offsetY already
                // placed on a consumer. Defaults to 0 for any layer
                // created before this field existed (addLayer() always
                // sets it now, but a layer object built by hand - e.g.
                // an older saved session re-hydrated some other way -
                // may not have it).
                rotation: layer.rotation || 0,
                edges: completeLayerConnections.map(c => [c[0], c[1]]),
                lineKeys: layerKeys.tokens,
                name: layerKeys.name,
                adjacency: computeAdjacency(completeLayerConnections, layerNodeById)
            };
            if (layer.autoFill === true) layerData.autoFill = true;   // task 184: additive, only when on
            if (curveType.kind === 'straight' && !netWarped) {
                // Group D Phase 4: this layer's assignment store (undefined
                // for a layer that never had one) recolors its assigned
                // faces (face.color = resolved hex) and tags them with
                // face.colorSpec; unassigned faces are untouched.
                // Group D follow-up: the layer's OWN shape/symmetryMode/mirror axis
                // (faceSheetOverrideOfLayer) - before this its faces were expanded
                // under the BASE's mode and shape (a defect predating Group D),
                // mismatching the exported edges of any layer with its own.
                const layerFacesResult = computeCellFaces(completeLayerConnections, layer.nodes, layer.faceAssignments || null, null, faceSheetOverrideOfLayer(layer));
                layerData.faceNodes = layerFacesResult.nodes;
                layerData.faces = layerFacesResult.faces;
            }
            // Roadmap 1.11-B: patternName/themeLineOrbits - additive the
            // same way faceNodes/faces above are, but NOT gated on
            // curveType.kind: unlike face detection, theme-line orbit
            // reduction only depends on which NODES a connection joins
            // (core/orbits.js's computeThemeLineOrbits()), not on how the
            // line between them is drawn - a curved connection between
            // the same two nodes belongs to the exact same orbit as a
            // straight one. Omitted entirely (not present as null) when
            // this layer has no complete connections yet, same
            // "nothing to export" convention as the top-level case below.
            // Roadmap [orbits.js free-endpoint fix]: computeThemeLineName()
            // now returns null when this layer's connections include a
            // free-endpoint node (no orbit under the fixed group by
            // construction), not just when nothing's drawn - compute
            // first, then gate BOTH fields together on a non-null name,
            // so an unnameable pattern stays fully omitted rather than
            // exporting an explicit null or a holed themeLineOrbits
            // array, same "additive, present-only-when-valid" convention
            // this file already uses for every other optional field.
            // Roadmap [orbits.js shape-mismatch fix]: layer.shape passed
            // explicitly as the new shapeOverride argument - previously
            // omitted, so this layer's orbit table was silently computed
            // under the BASE's own currentShape (crashing outright for a
            // genuinely shape-mismatched layer, e.g. a triangle layer on
            // a hex base - see core/orbits.js's own comment). layer is
            // already in scope here, so no new plumbing is needed.
            // Roadmap 1.12 stage 5 (symmetryMode axis) part 2: layer.
            // symmetryMode passed explicitly as the mode argument (same
            // "layer is already in scope, no new plumbing" note as
            // shapeOverride above) - previously always `undefined`, so
            // this layer's exported patternName/themeLineOrbits were
            // silently computed under the BASE's own symmetryMode
            // (design session finding, harmless only because every layer
            // shared the one global value before Phase 1).
            // task 063: the legacy patternName / themeLineOrbits (orbit ids) are gone from the v2 export; the line keys and the name above replace them
            layerFaceStores.push({ layerIndex: layerIdx, store: layer.faceAssignments });
            return layerData;
        });
    }

    if (curveType.kind === 'straight' && !netWarpBlocksFaces()) {   // a FIELD warp keeps its base faces (regular cell coordinates)
        const facesResult = computeCellFaces(completeConnections, nodes, baseFaceAssignments);
        data.geometry.faceNodes = facesResult.nodes;
        data.geometry.faces = facesResult.faces;
    }

    // Roadmap 1.10a / Group D Phase 4: meta.faceColoring - additive, present
    // ONLY when at least one sheet has a face-color assignment, so every
    // unassigned pattern exports byte-identically to before (formatVersion
    // stays 1). Assigned faces additionally carry face.colorSpec and export
    // face.color as the resolved #rrggbb (unassigned faces keep orbitColor()'s
    // hsl string, no colorSpec) - see core/facecolor.js. Extra JSON keys under
    // meta/geometry.faces, in the same category as every earlier additive
    // field (SpaceHarmony's importFlatForm()/_isFlat2DExport() read only
    // formatVersion + geometry.centroid/outerCorners/nodes/edges - re-confirmed
    // by grep in the Phase 4 session, not re-run against SpaceHarmony itself,
    // which is out of Group D's scope).
    // NB layerIndex (in meta.faceColoring.layers[]) is the position in the EXPORTED
    // geometry.layers array - enabled layers only, in tab order - NOT the layer's tab
    // index: with layer 2 disabled, tab 3 exports as layerIndex 1. A disabled layer's
    // geometry is not exported, and neither are its color assignments (they stay in
    // the app). Consumers resolve a layer by geometry.layers[layerIndex].
    const faceColoring = faceColoringExportData(baseFaceAssignments, layerFaceStores);
    if (faceColoring) data.meta.faceColoring = faceColoring;

    // Roadmap 1.11-B: base sheet's own patternName (top-level, per the
    // 1.11 design session's proposal - doesn't belong to `geometry`
    // specifically, same rationale as generator/exportedAt living at the
    // top level) + geometry.themeLineOrbits (per-connection orbit ids,
    // connIndex relative to completeConnections - see
    // computeThemeLineOrbitAssignments()'s own comment). Computed
    // directly here via core/orbits.js's live-app glue, unlike
    // crossLayerData below - no external parameter needed, since (unlike
    // the cross-layer compute result) there's no expensive/user-
    // triggered/staleness-tracked state to thread through: nodes/
    // currentShape/symmetryMode/connections are exactly what this
    // function already reads directly. Per-shape/curveType guard not
    // needed here either, for the same reason as the per-layer addition
    // above.
    // Roadmap [orbits.js free-endpoint fix]: same gate-on-non-null-name
    // treatment as the per-layer case above - a free-endpoint-inclusive
    // base sheet omits both fields entirely rather than exporting an
    // explicit null.
    // task 063: v2 - the grid name (null for free ends, a reduced mode or no line) instead of patternName / geometry.themeLineOrbits
    data.name = baseKeys.name;
    // task 144: the name a person typed in the Download dialog (raw, as typed, only while set); `name` above stays the grid name
    if (typeof exportName === 'string' && exportName.trim()) data.title = exportName.trim().slice(0, 80);
    // task 071b: the ids (no texts) of the glossary terms the name uses (core/glossary.js), only while a v2 name exists; the field is optional and additive (formatVersion stays 2)
    if (baseKeys.name && typeof glossaryIdsForName === 'function') {
        const dn = gridDisplayNameFor(baseSpec, completeConnections, symmetryMode);
        if (dn) data.glossary = glossaryIdsForName(dn);
    }

    // Roadmap 1.10b-ii-c: geometry.crossLayer - additive the same way as
    // geometry.faces/geometry.layers before it, present only when the
    // caller actually has a valid (non-stale) result to give (see the
    // crossLayerData param comment above). Doesn't belong to any single
    // sheet (base or one layer), so it rides at the top level of
    // geometry rather than nested under one - {latticeBasis, nodes,
    // faces}, reusing computeCrossLayerFaces()'s own node id scheme
    // (sheetId:anchorIdx:nodeId / synthetic 'sN') as-is, since a
    // consumer resolving a cross-layer face's nodeIds needs exactly
    // this same set. Re-verified at implementation time against
    // SpaceHarmony's actual current importFlatForm()/_isFlat2DExport()
    // (not assumed from 1.10a/1.9's own re-checks): same conclusion -
    // importFlatForm() reads only geometry.centroid/outerCorners/nodes/
    // edges, _isFlat2DExport() checks only formatVersion===1 +
    // Array.isArray(geometry.nodes) - neither touches geometry.faces,
    // geometry.layers, or (now) geometry.crossLayer, so this stays
    // fully additive and formatVersion stays 1.
    if (crossLayerData) {
        data.geometry.crossLayer = crossLayerData;
    }

    return data;
}

// crossLayerData: forwarded as-is to buildExportData() - see its own
// param comment for why this is passed in rather than read from a
// global (sketch.js's export-JSON button handler is the actual caller
// in practice, deciding whether a valid result exists to pass).
function exportJSON(crossLayerData) {
    const data = buildExportData(crossLayerData);
    downloadBlob(JSON.stringify(data, null, 2), 'world_of_forms.json', 'application/json');
}

// Renders the full visible tessellation (same scope as the PNG export -
// see plan discussion) by reusing drawTessellation() unchanged in SVG
// collection mode, so the vector output can never drift from what's
// actually on screen.
// Task 035: CSS colour string (hex / rgb(a) / hsl(a), what face.color and the tilers use) -> {hex, opacity}.
// Anything unparsable is handed through unchanged (opacity 1), so an unexpected value still lands in the SVG.
function _svgColorSpec(c) {
    const h2 = n => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
    if (typeof c !== 'string') return { hex: String(c), opacity: 1 };
    const s = c.trim();
    let m = /^#([0-9a-f]{3,8})$/i.exec(s);
    if (m) {
        let t = m[1];
        if (t.length === 3 || t.length === 4) t = t.split('').map(ch => ch + ch).join('');
        if (t.length === 6) return { hex: '#' + t.toLowerCase(), opacity: 1 };
        if (t.length === 8) return { hex: '#' + t.slice(0, 6).toLowerCase(), opacity: parseInt(t.slice(6), 16) / 255 };
    }
    m = /^rgba?\(([^)]*)\)$/i.exec(s);
    if (m) {
        const v = m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);
        if (v.length >= 3 && v.slice(0, 3).every(isFinite)) return { hex: '#' + h2(v[0]) + h2(v[1]) + h2(v[2]), opacity: v.length > 3 && isFinite(v[3]) ? v[3] : 1 };
    }
    m = /^hsla?\(([^)]*)\)$/i.exec(s);
    if (m) {
        const v = m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);
        if (v.length >= 3 && v.slice(0, 3).every(isFinite)) {
            const hh = ((v[0] % 360) + 360) % 360, ss = v[1] / 100, ll = v[2] / 100;
            const k = n => (n + hh / 30) % 12, a = ss * Math.min(ll, 1 - ll);
            const f = n => ll - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
            return { hex: '#' + h2(f(0) * 255) + h2(f(8) * 255) + h2(f(4) * 255), opacity: v.length > 3 && isFinite(v[3]) ? v[3] : 1 };
        }
    }
    return { hex: s, opacity: 1 };
}

// Task 035: runs drawTessellation() with fill/noFill/beginShape/vertex/endShape swapped for collectors (restored in
// finally, also on an exception), so the face fills are gathered as polygons in draw order and nothing reaches the canvas.
// The highlight outline (noFill + stroke) is not collected: it is hover feedback, not part of the pattern.
function _svgCollectFacePolygons() {
    const polys = [];
    let curFill = null, cur = null;
    const hooks = {
        fill: c => { curFill = c; },
        noFill: () => { curFill = null; },
        beginShape: () => { cur = []; },
        vertex: (x, y) => { if (cur) cur.push([x, y]); },
        endShape: () => { if (cur && curFill !== null && cur.length >= 3) polys.push({ fill: curFill, pts: cur }); cur = null; }
    };
    // Task 036: p5 (global mode) turns a plain assignment to one of its functions into the console warning "You just changed the value of ... which was a p5 function".
    // Object.defineProperty replaces the property without that setter; the original descriptor (accessor or value) is put back in the finally, a missing name is deleted again.
    const g = globalThis, names = Object.keys(hooks);
    const orig = names.map(n => Object.getOwnPropertyDescriptor(g, n));
    const put = (n, d) => { try { Object.defineProperty(g, n, d); } catch (e) { g[n] = d.get ? d.get.call(g) : d.value; } };
    try {
        names.forEach(n => put(n, { value: hooks[n], writable: true, configurable: true, enumerable: true }));
        drawTessellation();
    } finally {
        names.forEach((n, i) => { if (orig[i]) put(n, orig[i]); else delete g[n]; });   // a page without p5 (test world) gets its absence back
    }
    return polys;
}

// Task 063 (G6b): the grid name of the base pattern for the SVG metadata (null: no systematic name). Only a <title> element carries it; the geometry is untouched.
function svgPatternNameNow() {
    try { return gridLineKeysFor(baseGridSpecNow(), connections.filter(c => c.length === 2), symmetryMode).name; } catch (e) { return null; }
}
function _xmlEscape(text) {
    return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function generateSVGString() {
    svgPathCollector = [];
    let polys, paths;
    try {
        polys = _svgCollectFacePolygons();
    } finally {
        paths = svgPathCollector;
        svgPathCollector = null;
    }

    const w = width, h = height;
    const bgColor = getComputedStyle(document.body).getPropertyValue('--panel-bg-color') || '#ffffff';

    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">\n`;
    const svgName = svgPatternNameNow();
    if (svgName) svg += `  <title>${_xmlEscape(svgName)}</title>\n`;   // task 063: the name only, escaped; without a systematic name the SVG is byte-identical to before
    svg += `  <rect x="0" y="0" width="${w}" height="${h}" fill="${bgColor.trim() || '#ffffff'}" />\n`;
    const viewShift = typeof Truchet !== 'undefined' ? Truchet.appliedViewShift() : null;
    if (viewShift) svg += `  <g transform="translate(${viewShift.x.toFixed(2)} ${viewShift.y.toFixed(2)})">\n`;
    // Task 035: face fills between background and lines; no group when no face was drawn (showFaces off: output unchanged).
    if (polys.length) {
        svg += `  <g stroke="none">\n`;
        polys.forEach(pl => {
            const sp = _svgColorSpec(pl.fill);
            const op = sp.opacity < 1 ? ` fill-opacity="${+sp.opacity.toFixed(3)}"` : '';
            svg += `    <polygon points="${pl.pts.map(q => q[0].toFixed(2) + ',' + q[1].toFixed(2)).join(' ')}" fill="${sp.hex}"${op} />\n`;
        });
        svg += `  </g>\n`;
    }
    // Task 024: lines off - no line group at all (paths is empty then); the weight follows lineStyle (2 = unchanged output).
    const lineSt = (typeof lineStyle !== 'undefined') ? lineStyle : { visible: true, weight: 2 };
    if (lineSt.visible) {
        svg += `  <g stroke="${lineColor}" stroke-width="${lineSt.weight}" fill="none">\n`;
        paths.forEach(d => { svg += `    <path d="${d}" />\n`; });
        svg += `  </g>\n`;
    }
    if (showNodes) {
        svg += `  <g fill="#000000">\n`;
        // Roadmap 1.6: node dots sit where the canvas draws them - through the warp when one is in force.
        const nodeWarp = netWarpBaseNow();
        nodes.forEach(nd => { const p = nodeWarp ? applyNetWarp(nodeWarp, nd) : nd; svg += `    <circle cx="${p.x.toFixed(2)}" cy="${p.y.toFixed(2)}" r="3" />\n`; });
        svg += `  </g>\n`;
    }
    if (viewShift) svg += `  </g>\n`;
    // Canvas frame, matching draw()'s rect(0,0,width,height) at strokeWeight(4).
    svg += `  <rect x="0" y="0" width="${w}" height="${h}" fill="none" stroke="${lineColor}" stroke-width="4" />\n`;
    svg += `</svg>\n`;
    return svg;
}

function exportSVG() {
    downloadBlob(generateSVGString(), 'world_of_forms.svg', 'image/svg+xml');
}
