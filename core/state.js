/**
 * core/state.js
 * Shared mutable state for World of Forms Generator, plus the two
 * functions most tightly coupled to it (rebuildGrid, toTileLocal). Part
 * of the portable "core" module set (see CLAUDE.md) - read/written by
 * every other core/ module and by sketch.js, but doesn't itself know
 * about any UI control; sketch.js is what wires DOM inputs to these
 * variables.
 */

// ----------------- GLOBAL STATE ---------------------------------
let canvasW = 600;
let canvasH = 600; // keep square

let shapeSizeFactor = 5; // 1..9, adjustable via #shape-size-input. Task 078: the EDGE factor e = 600 / shapeSizeFactor = min(X, Y) (every older reader - tiling, layers, net, export - means this); X = Y while shapeSizeFactorX / Y are null
// Task 077/078: the mesh counts X (width) and Y (height) of a NON-square area, both null = square (X = Y = shapeSizeFactor, every pre-077 path). Written only by setGridSize() and resizeBase().
let shapeSizeFactorX = null;
let shapeSizeFactorY = null;
function gridIsSquare() { return shapeSizeFactorX === null && shapeSizeFactorY === null; }
function gridSizeX() { return shapeSizeFactorX === null ? shapeSizeFactor : shapeSizeFactorX; }
function gridSizeY() { return shapeSizeFactorY === null ? shapeSizeFactor : shapeSizeFactorY; }
// The factor the cell edge divides (e = 600 / min(X, Y)) = shapeSizeFactor.
function gridEdgeFactor() { return shapeSizeFactor; }
// The explicit short side for the builders: only a non-square area passes it (a square one keeps the old canvasW / factor expression).
function gridShortSideArg() { return gridIsSquare() ? undefined : GRID_SHORT_SIDE; }
// Task 086: the tile counts the net reads (ONE source for every net reader): {x: X, y: Y} (width and height mesh count; X = Y for a square area).
// netDomainEffective() reads a Field when both are 3..9 on the square, the triangle and the hexagon (any parity; task 106 / 108 / 109; the triangle and the hexagon span a covering Rx x Ry mesh field), else Single with a hint.
function netSizeFactors() { return { x: gridSizeX(), y: gridSizeY() }; }
// Task 078: the p5 canvas follows canvasW / canvasH (sketch.js sets the hook in setup: resizeCanvas, the fill buffer, the CSS size). Nothing without the hook (Node tests).
const _resizeFlag = { busy: false };   // resizeBase() runs rebuildGrid() inside a (possibly dry) run: the canvas follows once, after it
function _canvasSizeChanged() { if (!_resizeFlag.busy && typeof canvasSizeSync === 'function') canvasSizeSync(); }
// Task 078: a non-square base takes the canvas of its CURRENT shape (the area depends on the shape); a square base never touches canvasW / canvasH here.
function _syncNonSquareCanvas(shape) {
    if (gridIsSquare()) return;
    canvasW = gridWidth(shape, gridSizeX(), gridSizeY()); canvasH = gridHeight(shape, gridSizeX(), gridSizeY());
}
// Task 060 (G5a): gridSpec is the ONE writable truth of the base grid (core/forms.js GridSpec). nodeCount is its DERIVED legacy projection
// (core/tiling.js and the legacy fassade read it); projectGridSpec() below is the only place that writes it.
let gridSpec = { shape: 'triangle', ordnung: 2, lage: 1 };
let nodeCount = 3;       // DERIVED from gridSpec (projectGridSpec), never written elsewhere
// Roadmap 1.4-A: curveType replaces the old bare curveAmount number
// (core/curves.js's curveType struct - kind/fold/symmetric/leaning/
// strength). Still a single global shared by every sheet, same
// rationale as symmetryMode below (a plate-wide stylistic choice, not
// a per-connection property - see core/curves.js's own module
// docblock). The toggle button (#btn-toggle-curve) still just flips
// between straight and one fixed curve style for now - 1.4-B is what
// exposes fold/symmetric/leaning/strength as real UI controls.
let curveType = { kind: 'straight' };

let symmetryMode = "rotation_reflection6"; // Roadmap 1.11: initial default, now driven by sketch.js's Spiegeling/Drehling + fold button group (index.html) - matches this same value, so reactivating the control changed nothing about the default starting pattern. Was a raw <select id="symmetry-dropdown"> removed from the UI in an earlier flattening pass (commit 33411895); that markup is gone for good, not reintroduced - see sketch.js's own button-group wiring for the real control.
let lineColor = "#000000"; // fixed default - #line-color-picker removed from UI, logic below stays wired for later reuse
let showNodes = true;
// Task 024: the line style. visible=false: drawCurvedBezier() (core/curves.js, the single drawing sink) emits nothing to the canvas or the SVG
// collector (the segment collector stays untouched, so face detection never sees the switch); weight = strokeWeight of a line, LINE_WEIGHT.def (2) is
// what drawConnectionWithSymmetry() and the morph render always set. Session: settings.lineStyle, written only when it differs from the default.
const LINE_WEIGHT = Object.freeze({ min: 0.5, max: 8, step: 0.5, def: 2 });
let lineStyle = { visible: true, weight: LINE_WEIGHT.def };
// Task 133: the interface mode. 'advanced' = every control (the interface as it was before the modes), 'simple' = the few self-explanatory ones
// (index.html data-level="advanced" marks the rest, style.css hides them under html[data-mode="simple"]). A VIEW setting: it never changes what is drawn.
// Session: settings.uiMode, always written (no schema bump; a snapshot without it, or with a bad value, restores 'advanced'). UI_MODE_NEW_VISITOR is the mode
// of a page load without a saved session and without ?mode= (ui-mode.js); UI_MODE_LEGACY is the mode of a saved session that has no (valid) field.
const UI_MODES = Object.freeze(['simple', 'advanced']);
const UI_MODE_NEW_VISITOR = 'simple';
const UI_MODE_LEGACY = 'advanced';
let uiMode = UI_MODE_NEW_VISITOR;
// Task 144: the name a person gave the pattern in the Download dialog (raw text, at most 80 characters, '' = none). It names the files of the Download dialog (core/export.js
// exportFileStem(): cleaned for the file system, '' = the old names world_of_forms.*) and goes into the export JSON as `title` (the field `name` stays the grid name).
// Session: settings.exportName, written only when it is not empty (additive, no schema bump).
let exportName = '';
// Task 149: how many grays the DEFAULT gray fill (rule max-contrast-gray) spreads: 2, 3, 4 or 8, the ends being true white (#ffffff) and true black (#000000), the steps between them the
// Ostwald letters of the reference system. 0 = the legacy ladder a..p (#f2f2f2..#353535), what every saved session from before task 149 has. A page load without a saved session starts at
// GRAY_TONES_DEFAULT (8). Session: settings.grayTones, always written (core/session.js), absent or bad = 0. Stored fills keep their own w/s; this only decides what a NEW gray fill looks like.
const GRAY_TONES_DEFAULT = 8;
let grayTones = GRAY_TONES_DEFAULT;
let currentShape = 'triangle';
let freeEndpointsEnabled = false; // toggled via #btn-toggle-free-endpoints

// Center tile geometry (absolute coordinates)
let outerCorners = [];
let centroid = { x: 0, y: 0 };
let nodes = [];
let connections = [];
let redoStack = [];

// Roadmap 1.9 (generalizing 1.3(b)'s single overlay sheet): zero or
// more additional connection sets ("sheets") sharing the same grid/
// nodes as the base sheet, each rendered as its own tessellation pass
// offset by its own (offsetX, offsetY) relative to the base grid -
// see core/tiling.js. The base sheet (connections/redoStack above)
// stays structurally special - always present, always enabled, offset
// (0,0) - rather than being layers[0] in a unified array; see the 1.9
// design session for why (mainly: the export schema has to keep the
// base sheet's edges/adjacency at the top level for backward
// compatibility regardless of internal representation, so a unified
// model would need to unwrap it right back out anyway).
//
// Each entry: { connections, redoStack, offsetX, offsetY, enabled }.
// No cap enforced here - see the 1.9 design session for why (a plain
// array costs nothing to leave uncapped; the UI is what practically
// targets 4 total sheets = base + 3 additional). offsetX/offsetY are
// independent per layer relative to the base grid, not chained.
let additionalLayers = [];
// Roadmap 1.10a / Group D Phase 2: the BASE sheet's face-color assignments
// (core/facecolor.js) - trail key -> {hue, w, s, rule, params}. Keyed by
// grid geometry, so reset whenever the grid itself is rebuilt (below). An
// additional layer's own store lives on the layer object (layer.faceAssignments,
// created lazily by faceAssignmentsFor()), so it follows the layer.
let baseFaceAssignments = new Map();
// Group D Phase 3: the base sheet's palette state (rule, axis indices, per-
// trail slot overrides - see core/facecolor.js newFacePalette()); null =
// fresh, created lazily by facePaletteFor(). Reset with the grid, like the
// store. faceHover = {sheet, key} while a Face Colors swatch row is hovered
// (drives the on-canvas outline), else null.
let baseFacePalette = null;
// Group D Phase B2: the base sheet's Farborgel anchor (core/facecolor.js
// anchorFor()/newFaceAnchor()) - {hueIndex: 1-24, registerIndex: 0-27 |
// null}, Farborgel's own 1-based hue convention (converted to core/color.js's
// 0-based index only at the point of consumption, not here). null = fresh,
// created lazily by anchorFor(), exactly like baseFacePalette above. Reset
// with the grid, like the palette and the store.
let baseFaceAnchor = null;
// Group D Phase B4 follow-up: which of the 7 harmony types (2/3/4/W/B/S/V) was last applied to the
// base sheet via ui-farbe.js's applyHarmony() - null until one has been (or after resetFaceColors()/
// switching to the old rule system - core/facecolor.js). Read by ui-farbe.js's anchor-change handlers
// (Kreis/Dreieck/Register, the hue/register steppers) to decide whether an anchor change should
// automatically re-paint with this type, matching the old rule engine's always-live feel. Same
// lazy/reset-with-the-grid lifecycle as baseFaceAnchor above; a layer's own lives on the layer object
// (core/facecolor.js's lastHarmonyTypeFor()/setLastHarmonyTypeFor()).
let baseLastHarmonyType = null;
// Farborgel sub-page P3: the HarmonySelection a Farborgel-COMPOSED harmony was applied from (manual edits,
// compounds - nothing that buildHarmonySelection(anchor, type) could regenerate), kept so a later strategy
// change can reapply it. Only meaningful while baseLastHarmonyType === 'custom'
// (core/facecolor.js's CUSTOM_HARMONY_TYPE); same lazy/reset-with-the-grid lifecycle as baseLastHarmonyType,
// and a layer's own lives on the layer object (core/facecolor.js's lastSelectionFor()/setLastSelectionFor()).
let baseLastSelection = null;
// Phase B-Farbstrategien: which distribution strategy (core/farborgel-bridge.js's
// DISTRIBUTION_STRATEGIES - 'cyclic'/'area'/'symmetry'/'rings') the base sheet's last harmony
// application used - null (falls back to 'cyclic', today's default) until one has been chosen
// via ui-farbe.js's strategy stepper. Same lazy/reset-with-the-grid lifecycle as
// baseLastHarmonyType above; a layer's own lives on the layer object
// (core/facecolor.js's distributionStrategyFor()/setDistributionStrategyFor()).
let baseDistributionStrategy = null;
let faceHover = null;
// The trail the chip view has SELECTED (ui-phone-chips.js, through window.setFaceSelected in sketch.js): {sheet, key} or null. Its own slot, never written by the hover handlers; the hover wins on its own
// sheet while both are set (core/facecolor.js faceHighlightKeyFor()).
let faceSelected = null;
let activeLayer = 'base'; // 'base' | integer index into additionalLayers - which sheet mousePressed()/addRandomConnection()/undo/redo/clear target

// Roadmap 1.8 Stage C (persistent-layer timeline, superseding the
// ephemeral per-layer capture design's earlier keyframe model for this
// exact use case): null unless at least one of additionalLayers[] has
// been designated a keyframe via sketch.js's addLayerToTimeline().
// Deliberately a TOP-LEVEL concept, not nested inside any one layer's
// own `animation` field the way Stage A/B's per-layer transform/
// connections animation is - a transition spanning multiple independent,
// persistent, still-editable layers has no single layer to belong to.
//
// Shape: { keyframeLayerIds, playbackLayerIndex, segmentDurationsMs,
// elapsedMs, startTime, playing }.
//
// Roadmap 1.8 Stage C phase (ii): generalized from phase (i)'s fixed
// two named keyframes (keyframeLayerIds: [idA, idB]) to an ORDERED
// ARRAY of any length >= 1 - keyframeLayerIds: [id0, id1, ..., idN-1].
// A single entry (just-started, not yet playable) is a valid, real
// state, not an edge case to special-case away - see addLayerToTimeline()
// (sketch.js) for why the playback layer is created LAZILY, only once a
// second keyframe makes a real segment possible.
//
// segmentDurationsMs is a PARALLEL array, one entry per SEGMENT (length
// = keyframeLayerIds.length - 1, i.e. segmentDurationsMs[i] is the
// duration of the transition from keyframeLayerIds[i] to
// keyframeLayerIds[i+1]) - each segment's own FIXED duration, captured
// once when that segment is created, not derived by dividing one total
// duration evenly (design session point 2) - see
// totalTimelineDurationMs()/resolveTimelineSegment() (sketch.js) for how
// play/pause/scrub and the per-frame interpolation both consume this.
//
// playbackLayerIndex is null until the SECOND keyframe is added (no
// segment exists yet with only one keyframe, so there is nothing to
// interpolate and no reason to have created the render-substitute
// layer) - see addLayerToTimeline()'s own comment for the lazy-creation
// reasoning, and spliceKeyframeOutOfTimeline()'s own comment for the
// symmetric lazy-removal case (dropping back to a single keyframe
// removes the now-unusable playback layer again).
//
// A keyframe layer's own pre-timeline `enabled` value is saved directly
// on that layer object itself (layer._timelineSavedEnabled), not in a
// field here - deliberately NOT indexed by layer array position (unlike
// keyframeLayerIds itself), since a plain {index: value} map would need
// re-keying on every single removeLayer() splice once more than two
// keyframes can exist; a property living on the layer object travels
// with it regardless of its current array position, sidestepping that
// entirely.
//
// Cleared (not just left dangling) by rebuildGrid()/
// rebuildGridFromConstruction() below, same as additionalLayers itself -
// a base-level shape/order change already unconditionally discards every
// layer, so any timeline referencing them by index is equally moot.
let timeline = null;

// When set to an array, drawCurvedBezier() appends SVG path data to it
// instead of drawing to the canvas (see exportSVG()). This lets the SVG
// export reuse drawTessellation()/drawConnectionWithSymmetry() exactly
// as-is - same geometry, same symmetry rules, no separate/duplicated
// implementation that could drift out of sync with the on-screen render.
let svgPathCollector = null;

// Roadmap 1.10a: when set to an array, drawCurvedBezier() appends a raw
// {x1,y1,x2,y2} straight-chord segment to it instead of drawing (see
// core/faces.js's collectCellSegments()) - a third collector mode next
// to svgPathCollector, same precedented pattern, so face-detection's
// input can never drift from what drawConnectionWithSymmetry() actually
// produces. Always the straight p1->p2 chord regardless of curveType
// - face-detection is explicitly straight-line-only for v1 (curved
// intersection math is real extra work, deferred; the UI toggle that
// triggers this collector is mutually exclusive with the curve toggle,
// so this simplification is never reached with curveType.kind!=='straight'
// in practice, but the collector itself doesn't rely on that to be correct).
let segmentCollector = null;

// Roadmap 1.10a: whether to render symmetry-orbit-colored face fills
// for the BASE sheet, computed by core/faces.js's computeCellFaces()
// and drawn behind the line/node drawing by core/tiling.js's tile*()
// functions (see drawFaceFillsAtTile()). Each additional layer gets its
// own independent showFaces field instead (see addLayer() in
// sketch.js) - "pro Blatt/Sheet unabhängig", no cross-layer fill, per
// the 1.10 design session's point 7 - toggled via sketch.js's
// #btn-toggle-faces button, contextual to whichever sheet tab is
// active (activeShowFaces()/setActiveShowFaces()). Kept mutually
// exclusive with curveType.kind!=='straight' by that same button's
// handler; computeCellFaces() also defends against that combination directly.
let showFaces = false;
// task 184: auto-fill ("background as area") of the base sheet. false here ON PURPOSE (the state default must not change the start state of every test and fixture); sketch.js writes true when a NEW sheet is made.
// A layer has `autoFill` (absent = false). Session: settings.autoFill / layers[].autoFill, written only when true. Used by core/faces.js computeCellFaces(..., opts) through autoFillOptsFor() (core/facecolor.js).
let baseAutoFill = false;

// Roadmap 1.6 / Group E (core/netwarp.js): the base sheet's net transform spec
// ({x: {kind, w, alternate}, y: same-shape | 'same'}), null = regular net. Phase 1 has no UI;
// set from code/tests. activeNetWarp is the READY warp drawTessellation() installs for the
// duration of one redraw (null otherwise) and drawCurvedBezier() - the single drawing sink -
// applies to every segment endpoint. Never persisted: derived from the spec per redraw.
let baseNetTransform = null;
// NO UI ENTRY POINT (as of the removal of its controls): the standalone net animation below is functional and tested but unreachable from the UI - superseded
// by the Timeline-coupled net animation (timeline.netStates); kept on purpose, see sketch.js "NET ANIMATION". It stays null unless something sets it.
// Net-warp animation (Group E x 1.8 Stage A pattern): {from, to, durationMs, elapsedMs, playing, startTime, live, t}. STRUCTURALLY SEPARATE
// from baseNetTransform (the AUTHOR spec the controls read and write): the frame being shown is computed from it by netTransformNow()
// (core/netwarp.js) and never written back. `live` = the animation frame, not the author net, is what is drawn (while playing, or
// paused/scrubbed until the next author edit); `t` = progress 0..1 (set by sketch.js's applyNetAnimationFrame(), core/* has no clock).
let baseNetAnimation = null;
let activeNetWarp = null;

// Roadmap 1.2-C: null unless the CURRENT net came from
// rebuildGridFromConstruction() (below), in which case {p, q, side, n} -
// the exact inputs that reproduce this net's geometry, exported as
// meta.altNetSeed (core/export.js) for construction-history
// reproducibility. Reset to null by rebuildGrid() (an ordinary shape/
// order change means the current net is no longer an alternative-net
// construction), so switching shapes away from one via the existing
// shape buttons correctly clears this too - no separate reset path
// needed (see rebuildGrid() below).
let altNetSeed = null;

// Spatial morph (morph stage b): the PARAMETERS of the static, lines-only spatial morph, one project-level object (not per layer, not per segment):
// { enabled: false, mode: 'linear' | 'radial' | 'bilinear', angleDeg: any finite number (used by linear only) }. Defaults off / linear / 0
// (core/spatial-morph.js spatialMorphDefaults() is the same value; tools/session pins them equal). Saved by core/session.js only when it differs from the
// defaults and restored by core/session-apply.js; nothing draws from it yet (the render hook is a later stage). Replaced as a whole, never edited in place.
let spatialMorph = { enabled: false, mode: 'linear', angleDeg: 0 };

// ----------------- STATE HELPERS ---------------------------------
// Roadmap 1.12 stage 3: rotationDeg (default 0, byte-identical to
// before this stage for every pre-existing call site) rotates the
// node's centroid-relative delta vector by this layer's own rotation,
// BEFORE flip180's sign-flip and before placing it at tileC - reads the
// GLOBAL centroid always, still correct per stage 1's own "shared
// centroid" invariant (a layer's rotation is a rotation about that same
// shared point, never moving it). Composed with core/tiling.js's own
// rotation of that layer's v1/v2 (see each tile*() function's own
// comment), this reconstructs a true rigid rotation of the whole
// tessellation: both the TILE POSITIONS and the CONTENT within each
// tile rotate by the same angle about the same center.
function toTileLocal(n, tileC, flip180, rotationDeg = 0) {
    // shift node by removing center centroid, place at tile centroid; optional 180° flip
    let x = n.x - centroid.x;
    let y = n.y - centroid.y;
    if (flip180) { x = -x; y = -y; }
    if (rotationDeg) {
        const rad = radians(rotationDeg);
        const rx = x * cos(rad) - y * sin(rad);
        const ry = x * sin(rad) + y * cos(rad);
        x = rx; y = ry;
    }
    return { x: tileC.x + x, y: tileC.y + y };
}

// Task 057 (G2): bumped by every rebuild of the base grid (rebuildGrid, setGrid, rebuildGridFromConstruction) so later consumers
// can tell a stale derived value from a current one. Nothing reads it yet.
let gridRevision = 0;

// Task 060 (G5a): the ONLY write of nodeCount. Validates first (throws before any state is touched), then sets gridSpec and its derived
// legacy projection together. Does not rebuild and does not touch gridRevision (session-apply and setup use it without a rebuild).
function projectGridSpec(spec) {
    const c = toLegacy(spec);
    gridSpec = spec;
    nodeCount = c;
}

// Legacy signature kept: the grid of `shape` at the order held by gridSpec (a different shape keeps the legacy count, as nodeCount did).
function rebuildGrid(shape) {
    // built first: an invalid shape throws before any state is touched
    const spec = gridSpec.shape === shape ? gridSpec : gridSpecOnShape(gridSpec, shape);   // task 068b: lage 2 keeps its lage (ordnung taken over, clamped); lage 1 as before
    _syncNonSquareCanvas(shape);   // task 078: a non-square area is another size per shape (a no-op for a square base)
    const grid = buildGrid(spec, { sizeFactor: gridEdgeFactor(), canvasW, canvasH, shortSide: gridShortSideArg() });
    projectGridSpec(spec);
    connections = [];
    additionalLayers = [];
    baseFaceAssignments = new Map(); // keys are geometry of the OLD grid
    baseFacePalette = null; baseFaceAnchor = null; baseLastHarmonyType = null; baseLastSelection = null; baseDistributionStrategy = null; faceHover = null;
    activeLayer = 'base'; // an active additional-layer index would otherwise dangle once the array is cleared
    timeline = null; // Roadmap 1.8 Stage C: its keyframeLayerIds/playbackLayerIndex would dangle the same way activeLayer would
    baseNetAnimation = null; // the captured Start/End nets belong to the old grid setup (Shape Size decides what a Field is)
    altNetSeed = null; // Roadmap 1.2-C: an ordinary shape/order rebuild is never an alt-net construction

    nodes = grid.nodes; centroid = grid.centroid; outerCorners = grid.outerCorners;
    gridRevision++;
    _canvasSizeChanged();   // task 078: another shape is another area for a non-square base (the canvas hook; none in Node)
}

// Task 077 (B1): the ONE write of a non-square size. Validates first (throws before any state is touched: ratio above 1 : 3 or a size outside 1..9 is
// rejected, never clamped), then sets X, Y, the canvas size (core/forms.js gridWidth / gridHeight of the current shape) and rebuilds the grid like
// setGrid(). It asks the canvas hook to follow (task 078); there is no UI path to it yet (task B4); tests and measurements call it. Task 078: shapeSizeFactor is then min(X, Y).
function setGridSize(X, Y) {
    const v = validateGridSize(X, Y);
    if (!v.ok) throw new Error('setGridSize: ' + v.error);
    shapeSizeFactor = Math.min(X, Y);
    shapeSizeFactorX = X === Y ? null : X;
    shapeSizeFactorY = X === Y ? null : Y;
    canvasW = gridWidth(currentShape, X, Y);
    canvasH = gridHeight(currentShape, X, Y);
    rebuildGrid(currentShape);
}

// Task 057 (G2): the GridSpec entry point. Validates, sets currentShape and the derived nodeCount, rebuilds like rebuildGrid().
function setGrid(spec) {
    const v = validateGridSpec(spec);
    if (!v.ok) throw new Error('setGrid: ' + v.error);
    currentShape = spec.shape;
    projectGridSpec(spec);
    rebuildGrid(spec.shape);
    if (typeof gridControlsSync === 'function') gridControlsSync();   // task 068b: the page's inputs/buttons follow (set by sketch.js setup)
}

// Task 074/075 (size steps 1-3): the ONLY write of a size change of the BASE (the #shape-size-input handler calls it, nothing else does). The grid of the same spec (shape, ordnung, lage)
// is rebuilt at the new size and everything that is a statement about IDs or about the canvas keeps its meaning (all of it scaled about the canvas centre by old / new, exactly the scaling of
// the nodes, tasks 073/074):
//  - the base: connections and the redo stack (ID pairs), the free endpoints (absolute px), the alt-net seed (p, q; the net is rebuilt from it), and the face colours;
//  - every layer (task 075): its own size L' = L * new / old (a fraction, kept internally; the stepper shows it rounded), its offset X / Y * old / new, its rotation unchanged, its gridSpec,
//    connections, redo stack and free endpoints, and its face colours; the timeline (keyframe ids, pairings, flips, members, net specs: ids, indices and specs, no px) is the same object;
//  - colours: the store of a sheet is keyed by faceTrailKey (absolute px, 0.01 px), so its REAL assignments (rule other than the default gray) are re-keyed: every face of the old picture is
//    carried to the face of the new picture that contains its scaled interior point (core/facecolor.js faceTrailSnapshot / pointInPolygon / faceSamplePoints, read only), the palette overrides
//    follow, palette / anchor / harmony type / selection / strategy carry no coordinates and stay. The default gray (ensureDefaultGrayFill) is not an assignment and never counted; its entries move with their trail, a trail without a counterpart gets a fresh gray.
//    A trail whose faces merge or vanish at the new size (core/faces.js snaps nodes within FACE_EPSILON = 0.5 px, so tiny faces of a small shape merge) loses its colour: counted in lost.colorsCount.
// Still cleared as by rebuildGrid(): the net animation. The net spec (baseNetTransform) stays; a Field of an even new size is read as Single by netDomainEffective, as before (hints.fieldNet).
// opts.dryRun: computes everything, restores every global and returns the same report (the handler asks first when something is lost).
// Never throws after a change: an invalid size (not an integer 1..9) throws first.
// -> { changed, from, to, factor, kept: { lines, free, altNet, layers, timeline, colors }, lost: { layers, timeline, colors, colorsCount, colorsTotal }, hints: { fieldNet } }
const DEFAULT_GRAY_RULE = 'max-contrast-gray';
// the face snapshot of ONE sheet (sheet = null: the base, read from the globals as they are NOW; a layer: its own override), null when it has no faces
function _sheetFaceSnapshot(conns, gridNodes, sheet) {
    const res = computeCellFaces(conns, gridNodes, null, null, sheet);
    const group = sheetGroupElements(gridNodes, sheet);
    return group && res.faces.length ? faceTrailSnapshot(res, group) : null;
}
// Task 083: the map of a size change, old trail key -> new trail key(s). get(ok) is the PRIMARY new key (the one with most votes); `all` holds every new key of ok (1:N); entries() / iteration list every
// (old, new) pair, so a reader of the pairs sees the whole relation. A new key belongs to ONE old key only.
class _TrailMap extends Map {
    constructor() { super(); this.all = new Map(); }
    * entries() { for (const [ok, nks] of this.all) for (const nk of nks) yield [ok, nk]; }
    [Symbol.iterator]() { return this.entries(); }
}
// old trail key -> new trail key(s): every sample point of every old face, scaled, is looked up in the new faces - the SMALLEST new face that contains it (a face nested in a bigger one is hit first, not the
// enclosing one; task 083 class c). Two steps, so nothing that was carried before is taken away: (1) as before, every old key takes its best new key (most votes; the old keys in the order of their votes, a tie
// to the smaller key) and a new key is taken once; (2) every new key that is still free goes to the old key with the most votes in it (the largest overlap wins, a tie to the smaller old key) as one MORE key of
// that trail (task 083 class b: a trail that the 0.01 px key rounding splits in two keys in the new picture keeps its colour on both). So no new key belongs to two old keys.
function _mapTrailKeys(oldSnap, newSnap, scale) {
    const map = new _TrailMap();
    if (!oldSnap || !newSnap) return map;
    const boxes = newSnap.faces.map(f => ({ f, x0: Math.min(...f.poly.map(p => p.x)), x1: Math.max(...f.poly.map(p => p.x)), y0: Math.min(...f.poly.map(p => p.y)), y1: Math.max(...f.poly.map(p => p.y)), area: Math.abs(f.area) }));
    boxes.sort((a, b) => a.area - b.area);   // smallest first (a stable sort: equal areas keep the order of the picture)
    const votes = new Map();   // old key -> (new key -> votes)
    oldSnap.faces.forEach(of => of.samples.forEach(sp => {
        const p = scale(sp);
        const hit = boxes.find(b => p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1 && pointInPolygon(p, b.f.poly));
        if (!hit) return;
        if (!votes.has(of.key)) votes.set(of.key, new Map());
        const m = votes.get(of.key); m.set(hit.f.key, (m.get(hit.f.key) || 0) + 1);
    }));
    const best = [];
    votes.forEach((m, ok) => { let bk = null, bv = 0; m.forEach((v, nk) => { if (v > bv || (v === bv && nk < bk)) { bk = nk; bv = v; } }); best.push([ok, bk, bv]); });
    best.sort((a, b) => b[2] - a[2] || (a[0] < b[0] ? -1 : 1));
    const taken = new Set(), owned = new Map();   // owned: old key -> [new key, ...] (the primary first)
    best.forEach(([ok, nk]) => { if (!taken.has(nk)) { taken.add(nk); owned.set(ok, [nk]); } });
    const free = new Map();   // a free new key -> [old key, votes] with the most votes
    votes.forEach((m, ok) => m.forEach((v, nk) => {
        if (taken.has(nk)) return;
        const cur = free.get(nk);
        if (!cur || v > cur[1] || (v === cur[1] && ok < cur[0])) free.set(nk, [ok, v]);
    }));
    [...free.entries()].sort((a, b) => b[1][1] - a[1][1] || (a[0] < b[0] ? -1 : 1)).forEach(([nk, [ok]]) => { if (!owned.has(ok)) owned.set(ok, []); owned.get(ok).push(nk); });
    owned.forEach((list, ok) => { map.set(ok, list[0]); map.all.set(ok, list); });
    return map;
}
// the re-keyed store and palette: every entry of a trail that is in the old picture and has a counterpart in the new one moves to its new key (the default grays too: the picture stays as it was).
// An entry whose key names no face of the old picture (an orphan: reconciliation leaves those behind after an edit) shows nothing, is dropped and never counted. A live entry without a counterpart is dropped;
// only a REAL assignment (rule other than the default gray) counts as lost - a gray that finds no face is simply filled in again by ensureDefaultGrayFill. total = the real, live entries.
function _rekeyColors(store, palette, map, liveKeys) {
    const out = new Map(); let lost = 0, kept = 0, total = 0;
    if (store instanceof Map) store.forEach((a, k) => {
        if (!liveKeys || !liveKeys.has(k)) return;
        const real = a && a.rule !== DEFAULT_GRAY_RULE, nks = map.all ? (map.all.get(k) || []) : (map.get(k) !== undefined ? [map.get(k)] : []);
        if (real) total++;
        let placed = false;
        nks.forEach(nk => { if (!out.has(nk)) { out.set(nk, a); placed = true; } });   // task 083: every new key of the trail (1:N)
        if (placed) { if (real) kept++; } else if (real) lost++;
    });
    let pal = palette;
    if (palette) { const ov = new Map(); if (palette.overrides instanceof Map) palette.overrides.forEach((slot, k) => { (map.all ? (map.all.get(k) || []) : (map.get(k) !== undefined ? [map.get(k)] : [])).forEach(nk => ov.set(nk, slot)); }); pal = Object.assign({}, palette, { overrides: ov }); }
    return { store: out, palette: pal, kept, lost, total };
}
function _resizeSaved() {
    return { shapeSizeFactor, shapeSizeFactorX, shapeSizeFactorY, canvasW, canvasH, nodes, centroid, outerCorners, connections, redoStack, altNetSeed, additionalLayers, timeline, activeLayer, baseFaceAssignments, baseFacePalette, baseFaceAnchor, baseLastHarmonyType,
        baseLastSelection, baseDistributionStrategy, baseNetAnimation, faceHover, gridRevision, gridSpec };
}
function _resizeRestore(S) {
    shapeSizeFactor = S.shapeSizeFactor; shapeSizeFactorX = S.shapeSizeFactorX; shapeSizeFactorY = S.shapeSizeFactorY; canvasW = S.canvasW; canvasH = S.canvasH; nodes = S.nodes; centroid = S.centroid; outerCorners = S.outerCorners; connections = S.connections; redoStack = S.redoStack; altNetSeed = S.altNetSeed;
    additionalLayers = S.additionalLayers; timeline = S.timeline; activeLayer = S.activeLayer; baseFaceAssignments = S.baseFaceAssignments; baseFacePalette = S.baseFacePalette; baseFaceAnchor = S.baseFaceAnchor;
    baseLastHarmonyType = S.baseLastHarmonyType; baseLastSelection = S.baseLastSelection; baseDistributionStrategy = S.baseDistributionStrategy; baseNetAnimation = S.baseNetAnimation; faceHover = S.faceHover;
    gridRevision = S.gridRevision; projectGridSpec(S.gridSpec);   // the one write of nodeCount (task 060)
}
// Task 078 (B2): resizeBase(X, Y?, opts?) - a size OR format change (X, Y) -> (X', Y'); Y' omitted = X' (a square, the old call resizeBase(n, opts) unchanged). e = 600 / min(X, Y), f = e1 / e2 = old / new
// minimum, the centre moves from C1 = (W1/2, H1/2) to C2 = (W2/2, H2/2) and every point p becomes C2 + (p - C1) * f (the scaling of 074/075, about the canvas centre, with a centre that moves).
// Invalid (not integers 1..9, ratio above 1 : 3): throws before anything is touched. The same size: nothing.
function resizeBase(neuX, a, b) {
    let neuY = neuX, opts = a;
    if (typeof a === 'number' || (a !== undefined && a !== null && typeof a !== 'object')) { neuY = a; opts = b; }
    if (!Number.isInteger(neuX) || neuX < 1 || neuX > 9 || !Number.isInteger(neuY) || neuY < 1 || neuY > 9) throw new Error('resizeBase: size must be an integer 1..9');
    const vs = validateGridSize(neuX, neuY);
    if (!vs.ok) throw new Error('resizeBase: ' + vs.error);
    const X1 = gridSizeX(), Y1 = gridSizeY();
    const lab = (x, y) => (x === y ? x : x + '/' + y);
    if (neuX === X1 && neuY === Y1) return { changed: false, from: lab(X1, Y1), to: lab(neuX, neuY), factor: 1, kept: { lines: connections.length, free: 0, altNet: false, layers: 0, timeline: false, colors: 0 }, lost: { layers: 0, timeline: false, colors: false, colorsCount: 0, colorsTotal: 0 }, hints: { fieldNet: false } };
    const saved = _resizeSaved();
    let r;
    _resizeFlag.busy = true;
    try { r = _resizeDo(neuX, neuY, X1, Y1); } catch (e) { _resizeRestore(saved); throw e; } finally { _resizeFlag.busy = false; }
    r.from = lab(X1, Y1); r.to = lab(neuX, neuY);
    if (opts && opts.dryRun) _resizeRestore(saved); else _canvasSizeChanged();
    return r;
}
function _resizeDo(X2, Y2, X1, Y1) {
    const old = shapeSizeFactor, neu = Math.min(X2, Y2);   // the edge factors (min of X, Y): f = e2 / e1 = old / neu
    const factor = old / neu, c1x = canvasW / 2, c1y = canvasH / 2, wasSquare = gridIsSquare();
    // the new size: a square target keeps a square base's canvas as it is (600 x 600 in the app), every other target takes the area of its shape
    shapeSizeFactor = neu;
    shapeSizeFactorX = X2 === Y2 ? null : X2; shapeSizeFactorY = X2 === Y2 ? null : Y2;
    if (X2 !== Y2) { canvasW = gridWidth(currentShape, X2, Y2); canvasH = gridHeight(currentShape, X2, Y2); }
    else if (!wasSquare) { canvasW = GRID_SHORT_SIDE; canvasH = GRID_SHORT_SIDE; }
    const cx = canvasW / 2, cy = canvasH / 2;   // C2
    const scale = (p) => ({ x: cx + (p.x - c1x) * factor, y: cy + (p.y - c1y) * factor });
    const keep = { conns: connections, redo: redoStack, seed: altNetSeed, layers: additionalLayers, tl: timeline, active: activeLayer, store: baseFaceAssignments, palette: baseFacePalette, anchor: baseFaceAnchor,
        harmony: baseLastHarmonyType, selection: baseLastSelection, strategy: baseDistributionStrategy, netT: baseNetTransform };
    const free = nodes.filter(n => n.free).map(n => Object.assign({}, n, scale(n)));
    // the faces of the OLD picture, of every sheet that holds a real colour (before anything is rebuilt)
    const hasStore = (st) => st instanceof Map && st.size > 0;
    const baseHas = hasStore(keep.store);
    const oldBase = baseHas ? _sheetFaceSnapshot(keep.conns, nodes, null) : null;
    const oldLayer = keep.layers.map(l => (hasStore(l.faceAssignments) ? _sheetFaceSnapshot(l.connections, l.nodes, faceSheetOverrideOfLayer(l)) : null));
    // the base
    rebuildGrid(currentShape);
    if (keep.seed) rebuildGridFromConstruction(scale(keep.seed.p), scale(keep.seed.q), keep.seed.n, keep.seed.side);   // sets altNetSeed to the scaled one
    connections = keep.conns; redoStack = keep.redo;
    free.forEach(n => nodes.push(n));
    let colorsTotal = 0, colorsKept = 0, colorsLost = 0;
    {
        const map = baseHas ? _mapTrailKeys(oldBase, _sheetFaceSnapshot(connections, nodes, null), scale) : new Map();
        const k = _rekeyColors(keep.store, keep.palette, map, oldBase ? oldBase.keys : null);
        baseFaceAssignments = k.store; baseFacePalette = k.palette;
        colorsTotal += k.total; colorsKept += k.kept; colorsLost += k.lost;
    }
    baseFaceAnchor = keep.anchor; baseLastHarmonyType = keep.harmony; baseLastSelection = keep.selection; baseDistributionStrategy = keep.strategy;
    // the layers (new objects: a dry run restores the old ones untouched)
    additionalLayers = keep.layers.map((l, i) => {
        const Ls = (l.shapeSizeFactor * neu) / old;
        const g = layerGridForSpec(outerCorners, centroid, currentShape, neu, Ls, layerGridSpecOf(l), l.shape, canvasW, canvasH, gridShortSideArg());
        const freeL = (l.nodes || []).filter(n => n.free).map(n => Object.assign({}, n, scale(n)));
        const nl = Object.assign({}, l, { shapeSizeFactor: Ls, nodes: g.nodes.concat(freeL), centroid: g.centroid, outerCorners: g.outerCorners });
        if (l.offsetX !== undefined) nl.offsetX = l.offsetX * factor;
        if (l.offsetY !== undefined) nl.offsetY = l.offsetY * factor;
        if (l.isTimelinePlayback) { nl._morphNodes = null; nl._morphConnections = null; }   // read afresh by the next applyTimelineFrame()
        if (l.faceAssignments !== undefined || l.facePalette !== undefined) {
            const map = hasStore(l.faceAssignments) ? _mapTrailKeys(oldLayer[i], _sheetFaceSnapshot(nl.connections, nl.nodes, faceSheetOverrideOfLayer(nl)), scale) : new Map();
            const k = _rekeyColors(l.faceAssignments, l.facePalette, map, oldLayer[i] ? oldLayer[i].keys : null);
            if (l.faceAssignments !== undefined) nl.faceAssignments = k.store;
            if (l.facePalette !== undefined) nl.facePalette = k.palette;
            colorsTotal += k.total; colorsKept += k.kept; colorsLost += k.lost;
        }
        return nl;
    });
    timeline = keep.tl; activeLayer = keep.active;
    // a Field spec of the base or of a timeline net snapshot that was a field at the old size and is read as Single at the new one: said, not removed
    const specs = [keep.netT].concat(keep.tl && keep.tl.netStates ? keep.tl.netStates : []).filter(sp => sp && sp.domain === 'field');
    const fieldNet = specs.some(sp => netDomainEffective(sp, { x: X1, y: Y1 }, currentShape).ignored === null && netDomainEffective(sp, netSizeFactors(), currentShape).ignored !== null);
    return { changed: true, from: old, to: neu, fromX: X1, fromY: Y1, toX: X2, toY: Y2, factor, kept: { lines: connections.length, free: free.length, altNet: !!keep.seed, layers: additionalLayers.length, timeline: !!keep.tl, colors: colorsKept },
        lost: { layers: 0, timeline: false, colors: colorsLost > 0, colorsCount: colorsLost, colorsTotal }, hints: { fieldNet } };
}

// Task 068b: the lage of the BASE grid (no UI yet: 068c). Like a shape change it clears connections, layers and the timeline (rebuildGrid) and the redo stack, and bumps gridRevision.
// -> { ok: true, changed } | { ok: false, reason: 'invalid-lage' | 'ordnung-limit', limit? }; never throws, nothing is touched on a refusal.
function setBaseLage(lage) {
    if (lage !== 1 && lage !== 2) return { ok: false, reason: 'invalid-lage' };
    if (gridSpec.lage === lage) return { ok: true, changed: false };
    if (lage === 2) {
        if (gridSpec.ordnung > maxOrdnungFor(gridSpec.shape, 2)) return { ok: false, reason: 'ordnung-limit', limit: maxOrdnungFor(gridSpec.shape, 2) };
    }
    setGrid({ shape: gridSpec.shape, ordnung: gridSpec.ordnung, lage });
    redoStack = [];
    return { ok: true, changed: true };
}
// Task 068b: the lage of ONE layer (no UI yet). Clears that layer's lines and redo stack like a shape change and rebuilds its grid; refused for a timeline keyframe / playback layer.
// -> { ok: true, changed } | { ok: false, reason: 'unknown-layer' | 'invalid-lage' | 'in-timeline' | 'ordnung-limit', limit? }
function setLayerLage(layer, lage) {
    const idx = additionalLayers.indexOf(layer);
    if (idx < 0) return { ok: false, reason: 'unknown-layer' };
    if (lage !== 1 && lage !== 2) return { ok: false, reason: 'invalid-lage' };
    const spec = layerGridSpecOf(layer);
    if (spec.lage === lage) return { ok: true, changed: false };
    if (timeline && (timeline.keyframeLayerIds.indexOf(idx) >= 0 || timeline.playbackLayerIndex === idx)) return { ok: false, reason: 'in-timeline' };
    if (lage === 2) {
        if (spec.ordnung > maxOrdnungFor(layer.shape, 2)) return { ok: false, reason: 'ordnung-limit', limit: maxOrdnungFor(layer.shape, 2) };
    }
    projectLayerGridSpec(layer, { shape: spec.shape, ordnung: spec.ordnung, lage });
    layer.connections = [];
    layer.redoStack = [];
    const g = layerGridForSpec(outerCorners, centroid, currentShape, gridEdgeFactor(), layer.shapeSizeFactor, layer.gridSpec, layer.shape, canvasW, canvasH, gridShortSideArg());
    layer.nodes = g.nodes; layer.centroid = g.centroid; layer.outerCorners = g.outerCorners;
    if (typeof gridControlsSync === 'function') gridControlsSync();
    return { ok: true, changed: true };
}

// Roadmap 1.2-C: the "combiner" 1.2-A's own design deliberately held
// off building (per explicit instruction at the time - "not part of the
// task, stays for a later phase, if needed at all") - this is that later
// phase. Ties completeEdgeToRegularPolygon() (1.2-A) to the matching
// _subdivide*Interior() helper (also 1.2-A) by n, producing the same
// {nodes, centroid, outerCorners} shape the three default builders
// return, so every downstream consumer (tiling, symmetry, faces,
// orbits, export) works unchanged - none of them care HOW outerCorners/
// centroid/nodes were produced, only that they describe a real regular-
// polygon net consistently (verified true throughout 1.2-B/1.2-C).
//
// completeEdgeToRegularPolygon()'s own vertices[0..n-1] are already in
// correct cyclic (each-adjacent-to-the-next) order - rotating a regular
// n-gon's own vertex by 360/n around its center always lands exactly on
// the next vertex around the polygon - so they can be used directly as
// outerCorners without reordering, matching each _subdivide*Interior()
// helper's own adjacency convention (verified against each helper's own
// docblock: triangle's A/B/C role assignment doesn't matter as long as
// it's consistent; square's c0-c1/c0-c3 edge-sharing convention is
// exactly consecutive vertices; hex's ring-building only needs
// consistent cyclic order, not a specific starting corner).
//
// Does NOT set currentShape - the caller (sketch.js) derives `n` from
// the ALREADY-selected shape button (no new picker, per the 1.2-A/1.2-C
// design), so currentShape is already correct by the time this runs.
function rebuildGridFromConstruction(p, q, n, side) {
    connections = [];
    additionalLayers = [];
    baseFaceAssignments = new Map();
    baseFacePalette = null; baseFaceAnchor = null; baseLastHarmonyType = null; baseLastSelection = null; baseDistributionStrategy = null; faceHover = null;
    activeLayer = 'base';
    timeline = null; // Roadmap 1.8 Stage C: see rebuildGrid()'s own comment
    baseNetAnimation = null;

    const { center, vertices } = completeEdgeToRegularPolygon(p, q, n, side);
    let subdivided;
    if (n === 3) subdivided = _subdivideTriangleInterior(vertices[0], vertices[1], vertices[2], nodeCount);
    else if (n === 4) subdivided = _subdivideSquareInterior(vertices, nodeCount);
    else subdivided = _subdivideHexInterior(vertices, center, nodeCount);

    nodes = subdivided;
    centroid = center;
    outerCorners = vertices;
    altNetSeed = { p, q, side, n };
    gridRevision++;
}
