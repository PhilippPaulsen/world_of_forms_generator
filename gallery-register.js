/**
 * gallery-register.js - Task 303 (P1b): the DATA part of the register view of the gallery. No DOM, no p5, no state: only reads of the public signature core
 * (core/signature.js: sigFormFromKeys, sigFormFromRotationLines, sigMirrorForm, sigParseFile) and of getLineKeyTable (core/orbits.js).
 * Loaded by gallery.html since task 304 (plan: Berichte-Truchet/301-pfad-a-plan.md, sections 2, 3, 5); the view part is at the end of this file. Plain top-level functions like gallery-render.js; the globals of
 * core/ are read when a function runs, so the load order is: core files, core/signature.js, this file.
 *
 *   regMainForms(grid)      main-group forms, one entry per line key
 *   regRotationForms(grid)  forms of the pure rotation: h = 0 for an achiral key, +1 and -1 for a chiral one
 *   regFamilies(grid)       families ordered by (z1, z2); each { z1, z2, main, drehlinge (h >= 0), spiegelinge (h < 0) }
 *   regGate(text)           the gate of ui-open-file.js (formGate): file head + studio limit, WITHOUT parsing
 *   regParse(text)          regGate, then sigParseFile; a text over the limit never reaches the parser
 *
 * An entry: { file, display, key, h, family: { z1, z2 }, achiral, partner, length }
 *   partner  the file name of the mirror image (itself for an achiral or a main form)
 *   length   'short' (<= 0.5) | 'medium' (<= 1.0) | 'long' of the line length / circumradius of the mesh (301-messung/e-len.js)
 * Drehling = h +1 (and the achiral h 0), Spiegeling = h -1 (decided in task 303).
 */
'use strict';

const REG_FORM_HEAD = /^([1-9]\d{0,2})([dqs])([12])_([346])([sr])_/;   // = FORM_HEAD of ui-open-file.js:239
const REG_SHAPE_OF = { d: 'triangle', q: 'square', s: 'hex' };
const REG_LEN_SHORT = 0.5, REG_LEN_MEDIUM = 1.0;
const _REG_CACHE = new Map();   // per grid: { main, rot, families }

function regGate(text) {
    if (typeof text !== 'string' || typeof validateGridSpec !== 'function') return false;
    const m = REG_FORM_HEAD.exec(text);
    if (!m) return false;
    try { return validateGridSpec({ shape: REG_SHAPE_OF[m[2]], ordnung: +m[1], lage: +m[3] }, { enforceMax: true }).ok === true; } catch (e) { return false; }
}
function regParse(text) {
    if (!regGate(text)) return { ok: false, reason: 'gate' };   // REG_GATE
    return sigParseFile(text);
}

function _regGridKey(g) { return g.shape + '|' + g.ordnung + '|' + g.lage; }
function _regLengthClass(l) { return l <= REG_LEN_SHORT ? 'short' : l <= REG_LEN_MEDIUM ? 'medium' : 'long'; }

// token -> length class of every key of the table. Reads table._pts (a Map id -> {x, y}): an underscore field, so its form is checked here and by the test.
function _regLengths(table) {
    const pts = table._pts;   // REG_PTS
    if (!(pts instanceof Map) || pts.size === 0) throw new Error('register: getLineKeyTable()._pts is missing or no longer a non-empty Map (the lengths depend on it)');
    let sx = 0, sy = 0;
    for (const p of pts.values()) {
        if (!p || typeof p.x !== 'number' || typeof p.y !== 'number') throw new Error('register: getLineKeyTable()._pts holds a point without numeric x / y');
        sx += p.x; sy += p.y;
    }
    const cx = sx / pts.size, cy = sy / pts.size;
    let R = 0;
    for (const p of pts.values()) R = Math.max(R, Math.hypot(p.x - cx, p.y - cy));
    const out = new Map();
    for (const e of table.entries) {
        const [a, b] = e.pairs[0], A = pts.get(a), B = pts.get(b);
        if (!A || !B) throw new Error('register: a pair of the table points to a node missing in _pts');
        out.set(e.token, _regLengthClass(Math.hypot(A.x - B.x, A.y - B.y) / R));
    }
    return out;
}

function _regBuild(grid) {
    const ck = _regGridKey(grid);
    if (_REG_CACHE.has(ck)) return _REG_CACHE.get(ck);
    const table = getLineKeyTable(grid), lens = _regLengths(table), main = [], rot = [];
    for (const e of table.entries) {
        const length = lens.get(e.token), family = { z1: e.key.z1, z2: e.key.z2 }, achiral = !!e.spiegelgleich;
        const mf = sigFormFromKeys(grid, [e.key]);
        if (!mf) throw new Error('register: no main form for ' + e.token);
        main.push({ file: mf.file, display: mf.display, key: Object.assign({}, e.key), h: 0, family, achiral, partner: mf.file, length });
        for (const h of (achiral ? [0] : [1, -1])) {
            const rf = sigFormFromRotationLines(grid, [{ key: e.key, h }]);
            if (!rf) throw new Error('register: no rotation form for ' + e.token + ' h=' + h);
            const mirror = sigMirrorForm(rf);
            rot.push({ file: rf.file, display: rf.display, key: Object.assign({}, e.key), h: h, family, achiral, partner: mirror ? mirror.file : null, length });   // REG_H
        }
    }
    const fams = new Map(), regFamKeep = () => true;   // REG_FAM_KEEP
    const fam = (z1, z2) => { const k = z1 + ',' + z2; if (!fams.has(k)) fams.set(k, { z1, z2, main: [], drehlinge: [], spiegelinge: [] }); return fams.get(k); };
    for (const m of main) fam(m.family.z1, m.family.z2).main.push(m);
    for (const r of rot) fam(r.family.z1, r.family.z2)[r.h >= 0 ? 'drehlinge' : 'spiegelinge'].push(r);
    const families = [...fams.values()].sort((a, b) => a.z1 - b.z1 || a.z2 - b.z2).filter(regFamKeep);
    const res = { main, rot, families };
    _REG_CACHE.set(ck, res);
    return res;
}

function regMainForms(grid) { return _regBuild(grid).main; }
function regRotationForms(grid) { return _regBuild(grid).rot; }
function regFamilies(grid) { return _regBuild(grid).families; }


// =====================================================================================================================================================================
// View (task 304, P6a part 1): the register view of gallery.html. Everything above this line is the data part (task 303) and stays as it is.
// DOM + the render shim of gallery-render.js (centroid, nodes, symmetryMode, svgPathCollector ... are the shim's globals) + core/tiling.js drawShapeCell.
// Names: the net code is core/orbits.js gridCodeFor ("4q1"); the shape words are the studio's (ui-i18n.js shape.*, en); "order" / "position" are the terms of core/glossary.js.
// No data-i18n on this page (tools/ui/test-i18n.js): English only.
// =====================================================================================================================================================================

const REG_SHAPES = [['triangle', 'Triangle'], ['square', 'Square'], ['hex', 'Hexagon']];   // the order of the studio's shape buttons
const REG_ORDERS = [1, 2, 3, 4, 5, 6];
const REG_LAGEN = [1, 2];
const REG_TILE_SIZE_FACTOR = 1.3;     // = CATALOG_SHAPE_SIZE_FACTOR of gallery-render.js: the same mesh size as the catalog thumbnails
const REG_TILE_CANVAS = 300;          // = CATALOG_CANVAS_SIZE
const REG_ROT_MODE = 'rotation6';     // what the studio's pasteForm uses for a pure rotation form (every shape)
const REG_PAGE_DESKTOP = 48, REG_PAGE_TABLET = 36, REG_PAGE_PHONE = 24;   // whole families per page, at most this many tiles (a family has at most 24)
const REG_LENGTHS = ['short', 'medium', 'long'];

const regState = { shape: 'square', order: 4, lage: 1, group: 'main', mirrorEqual: false, lengths: [], page: 0, mesh: false };   // start net 4q1; the mesh edge is OFF at the start (it is drawn only while on)
const _REG_NETS = new Map();          // net key -> { spec, grid (buildGrid result), table }
let _regTileSeq = 0;                  // unique ids of the <symbol>s of one page
let _regAnchor = null;                // { z1, z2 } of the first family of the shown page (kept when the page size changes)

function regNetSpec(shape, order, lage) { return { shape: shape, ordnung: order, lage: lage === 2 ? 2 : 1 }; }
function regShapeWord(shape) { for (const s of REG_SHAPES) if (s[0] === shape) return s[1]; return shape; }
function regNetLabel(spec) { return regShapeWord(spec.shape) + ' · order ' + spec.ordnung + ' · position ' + spec.lage; }
function regNetCode(spec) { return gridCodeFor(spec); }
function regNetSpecs() {   // the 36 nets: shape x order 1..6 x position 1/2
    const out = [];
    for (const s of REG_SHAPES) for (const o of REG_ORDERS) for (const l of REG_LAGEN) out.push(regNetSpec(s[0], o, l));
    return out;
}
function regPageSizeForWidth(w) { return w >= 1024 ? REG_PAGE_DESKTOP : w >= 768 ? REG_PAGE_TABLET : REG_PAGE_PHONE; }
function regPageSize() { return regPageSizeForWidth(typeof window !== 'undefined' && typeof window.innerWidth === 'number' ? window.innerWidth : 1280); }

function _regNet(spec) {   // built once per net, on demand
    const k = _regGridKey(spec);
    if (_REG_NETS.has(k)) return _REG_NETS.get(k);
    const v = validateGridSpec(spec, { enforceMax: true });
    if (!v.ok) throw new Error('register: ' + v.error);
    const net = { spec: spec, grid: buildGrid(spec, { sizeFactor: REG_TILE_SIZE_FACTOR, canvasW: REG_TILE_CANVAS, canvasH: REG_TILE_CANVAS }), table: getLineKeyTable(spec) };
    _REG_NETS.set(k, net);
    return net;
}

// ---- tile geometry: the centres of the copies of the mesh (the vectors of tileSquare / tileHex / tileTriangle of core/tiling.js, read from buildGrid().outerCorners) ----------
// -> { cells: [{ x, y, flip }] (flip = turned by 180 degrees, triangle only), mesh: path data of the mesh outlines, box: [x, y, w, h] }
function regTileLayout(shape, grid) {
    const c = grid.centroid, oc = grid.outerCorners, cells = [];
    const add = (x, y, flip) => cells.push({ x: x, y: y, flip: !!flip });
    if (shape === 'square') {            // 3 x 3; v1 = c1 - c0, v2 = c3 - c0 (tileSquare)
        const v1 = { x: oc[1].x - oc[0].x, y: oc[1].y - oc[0].y }, v2 = { x: oc[3].x - oc[0].x, y: oc[3].y - oc[0].y };
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) add(c.x + i * v1.x + j * v2.x, c.y + i * v1.y + j * v2.y, false);
    } else if (shape === 'hex') {        // the middle hexagon and the ring of 6; v1 = c2 - c0, v2 = c4 - c0 (tileHex)
        const v1 = { x: oc[2].x - oc[0].x, y: oc[2].y - oc[0].y }, v2 = { x: oc[4].x - oc[0].x, y: oc[4].y - oc[0].y };
        add(c.x, c.y, false);
        for (const u of [[1, 0], [-1, 0], [0, 1], [0, -1], [-1, 1], [1, -1]]) add(c.x + u[0] * v1.x + u[1] * v2.x, c.y + u[0] * v1.y + u[1] * v2.y, false);
    } else {                             // rhombi in rows of 3, 2, 3 = 8 up + 8 down triangles; v1 = C - B, v2 = C - A, the down triangle at (2/3)v2 - (1/3)v1 (tileTriangle)
        const A = oc[0], B = oc[1], C = oc[2], v1 = { x: C.x - B.x, y: C.y - B.y }, v2 = { x: C.x - A.x, y: C.y - A.y };
        const dx = (2 / 3) * v2.x - (1 / 3) * v1.x, dy = (2 / 3) * v2.y - (1 / 3) * v1.y;
        // rows of 3, 2, 3 rhombi (task 305): a row step is half a base length to the right in x, so a row of n places starts at (3 - n) / 2 - j / 2 base lengths: whole lattice places, all row centres equal (mirror symmetric)
        const rowLen = [3, 2, 3];
        for (let j = 0; j <= 2; j++) for (let i = 0; i < rowLen[j]; i++) {
            const ii = i + Math.round((3 - rowLen[j]) / 2 - j / 2), ux = c.x + ii * v1.x + j * v2.x, uy = c.y + ii * v1.y + j * v2.y;
            add(ux, uy, false);
            add(ux + dx, uy + dy, true);
        }
    }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, mesh = '';
    for (const cell of cells) {
        mesh += 'M';
        oc.forEach((p, n) => {
            const px = cell.flip ? cell.x - (p.x - c.x) : cell.x + (p.x - c.x), py = cell.flip ? cell.y - (p.y - c.y) : cell.y + (p.y - c.y);
            x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py);
            mesh += (n ? ' L' : '') + _regNum(px) + ' ' + _regNum(py);
        });
        mesh += ' Z ';
    }
    const pad = 0.015 * Math.max(x1 - x0, y1 - y0);
    return { cells: cells, mesh: mesh.trim(), box: [x0 - pad, y0 - pad, (x1 - x0) + 2 * pad, (y1 - y0) + 2 * pad] };
}

function _regNum(v) { const r = Math.round(v * 100) / 100; return String(Object.is(r, -0) ? 0 : r); }
function _regRound(d) { return String(d).replace(/-?\d+\.\d+/g, m => _regNum(+m)); }

// the connections (node id pairs) of an entry: a main form = the representative pair of its line key; a rotation form = the pairs of sigParseFile (they carry the hand)
function _regConnections(net, entry, rotation) {
    if (!rotation) return [pairForLineKey(net.table, entry.key)];
    const r = sigParseFile(entry.file);
    if (!r.ok || !Array.isArray(r.connections) || r.connections.length === 0) throw new Error('register: no pairs for ' + entry.file);
    return r.connections;
}

// One tile as an SVG string: ONE mesh as a <symbol> (drawShapeCell, collected as path data), then <use> per copy (9 / 18 / 7). Lines only, no fill.
function regTileSVG(net, entry, rotation, mesh) {
    if (mesh === undefined) mesh = regState.mesh;
    const spec = net.spec, g = net.grid, mode = rotation ? REG_ROT_MODE : CATALOG_MODE;
    centroid = g.centroid; outerCorners = g.outerCorners; currentShape = spec.shape; nodes = g.nodes; symmetryMode = mode;
    width = REG_TILE_CANVAS; height = REG_TILE_CANVAS; additionalLayers = [];
    const conns = _regConnections(net, entry, rotation);
    let d = '';
    svgPathCollector = [];
    try { drawShapeCell(conns, g.centroid, false, g.nodes, 0, undefined, spec.shape, mode); d = svgPathCollector.map(_regRound).join(' '); } finally { svgPathCollector = null; }
    const lay = net.layout || (net.layout = regTileLayout(spec.shape, g)), id = 'rm' + (++_regTileSeq), c = g.centroid;
    let uses = '';
    for (const cell of lay.cells) {
        const tf = cell.flip ? 'translate(' + _regNum(cell.x) + ' ' + _regNum(cell.y) + ') rotate(180) translate(' + _regNum(-c.x) + ' ' + _regNum(-c.y) + ')' : 'translate(' + _regNum(cell.x - c.x) + ' ' + _regNum(cell.y - c.y) + ')';
        uses += '<use href="#' + id + '" transform="' + tf + '"/>';
    }
    return '<svg class="reg-tile-svg" xmlns="http://www.w3.org/2000/svg" viewBox="' + lay.box.map(_regNum).join(' ') + '" aria-hidden="true" focusable="false">' +
        (mesh ? '<path class="reg-mesh" d="' + lay.mesh + '" fill="none" stroke="#d4d4d4" stroke-width="1" vector-effect="non-scaling-stroke"/>' : '') +
        '<symbol id="' + id + '" overflow="visible"><path d="' + d + '" fill="none" stroke="#000" stroke-width="1.5" stroke-linecap="round" vector-effect="non-scaling-stroke"/></symbol>' + uses + '</svg>';
}

// ---- the list: families, filters, pages (pure, no DOM) ------------------------------------------------------------------------------------------------------------
function regFamilyLabel(f) { return 'Family ' + lkFamilyName(f.z1, f.z2); }
function regKeepEntry(e, state) { return (!state.mirrorEqual || e.achiral) && (state.lengths.length === 0 || state.lengths.indexOf(e.length) >= 0); }
// -> [{ z1, z2, main: [..] } | { z1, z2, dreh: [..], spiegel: [..] }] in the order of regFamilies, families without a hit left out
function regViewFamilies(spec, state) {
    const out = [];
    for (const f of regFamilies(spec)) {
        if (state.group === 'main') { const main = f.main.filter(e => regKeepEntry(e, state)); if (main.length) out.push({ z1: f.z1, z2: f.z2, main: main }); }
        else { const dreh = f.drehlinge.filter(e => regKeepEntry(e, state)), spiegel = f.spiegelinge.filter(e => regKeepEntry(e, state)); if (dreh.length || spiegel.length) out.push({ z1: f.z1, z2: f.z2, dreh: dreh, spiegel: spiegel }); }
    }
    return out;
}
function regFamilySize(f) { return f.main ? f.main.length : f.dreh.length + f.spiegel.length; }
function regCountForms(fams) { return fams.reduce((n, f) => n + regFamilySize(f), 0); }
// whole families per page, never more than `size` tiles (a family larger than `size` stands alone)
function regPaginate(fams, size) {
    const pages = [];
    let cur = [], n = 0;
    for (const f of fams) {
        const s = regFamilySize(f);
        if (cur.length && n + s > size) { pages.push(cur); cur = []; n = 0; }
        cur.push(f); n += s;
    }
    if (cur.length) pages.push(cur);
    return pages;
}

// ---- the DOM ------------------------------------------------------------------------------------------------------------------------------------------------------
function _regEl(id) { return document.getElementById(id); }
function _regPressed(btn, on) { btn.setAttribute('aria-pressed', on ? 'true' : 'false'); }

function _regButton(text, attrs) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'reg-btn'; b.textContent = text;
    for (const k in attrs) b.setAttribute(k, attrs[k]);
    return b;
}

function _regBuildControls() {
    const rows = [
        ['reg-row-shape', REG_SHAPES.map(s => ({ text: s[1], key: 'shape', val: s[0] }))],
        ['reg-row-order', REG_ORDERS.map(o => ({ text: String(o), key: 'order', val: o }))],
        ['reg-row-lage', REG_LAGEN.map(l => ({ text: String(l), key: 'lage', val: l }))],
        ['reg-row-group', [{ text: 'Main group', key: 'group', val: 'main' }, { text: 'Rotation only', key: 'group', val: 'rotation' }]],
    ];
    for (const r of rows) {
        const host = _regEl(r[0]);
        if (!host) continue;
        for (const o of r[1]) {
            const b = _regButton(o.text, { 'data-key': o.key, 'data-val': String(o.val) });
            b.addEventListener('click', () => regSetState(o.key, o.val));
            host.appendChild(b);
        }
    }
    const mesh = _regEl('reg-mesh-toggle');
    if (mesh) mesh.addEventListener('click', () => regSetState('mesh', !regState.mesh));
    const mirror = _regEl('reg-mirror-toggle');
    if (mirror) mirror.addEventListener('click', () => regSetState('mirrorEqual', !regState.mirrorEqual));
    const lenHost = _regEl('reg-row-length');
    if (lenHost) for (const l of REG_LENGTHS) {
        const b = _regButton(l, { 'data-length': l });
        b.addEventListener('click', () => regToggleLength(l));
        lenHost.appendChild(b);
    }
}
function regToggleLength(l) {
    const i = regState.lengths.indexOf(l);
    if (i >= 0) regState.lengths.splice(i, 1); else regState.lengths.push(l);
    regState.page = 0; _regAnchor = null;
    regRender();
}

function regSetState(key, val) {
    if (key === 'shape' || key === 'order' || key === 'lage' || key === 'group' || key === 'mirrorEqual') { regState.page = 0; _regAnchor = null; }
    if (key === 'order') val = +val;
    if (key === 'lage') val = +val === 2 ? 2 : 1;
    regState[key] = val;
    regRender();
}
function regSetNet(shape, order, lage) { regState.shape = shape; regState.order = order; regState.lage = lage === 2 ? 2 : 1; regState.page = 0; _regAnchor = null; regRender(); }
function regGoPage(delta) { regState.page = Math.max(0, regState.page + delta); _regAnchor = null; regRender(); }

function _regSyncControls() {
    const host = _regEl('register-view');
    if (!host) return;
    for (const b of host.querySelectorAll('button[data-key]')) {
        const k = b.getAttribute('data-key'), v = b.getAttribute('data-val');
        _regPressed(b, String(regState[k]) === v);
    }
    for (const b of host.querySelectorAll('button[data-length]')) _regPressed(b, regState.lengths.indexOf(b.getAttribute('data-length')) >= 0);
    const mesh = _regEl('reg-mesh-toggle'), mirror = _regEl('reg-mirror-toggle');
    if (mesh) _regPressed(mesh, regState.mesh);
    if (mirror) _regPressed(mirror, regState.mirrorEqual);
}

function _regTileButton(net, entry, rotation) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'reg-tile';
    b.setAttribute('aria-label', entry.display);
    b.setAttribute('data-file', entry.file);
    b.innerHTML = regTileSVG(net, entry, rotation) + '<span class="reg-name">' + entry.display + '</span>';
    return b;
}
function _regBay(title, entries, net, rotation) {
    const bay = document.createElement('div');
    bay.className = 'reg-bay';
    if (title) { const h = document.createElement('div'); h.className = 'reg-bay-title'; h.textContent = title; bay.appendChild(h); }
    const tiles = document.createElement('div');
    tiles.className = 'reg-tiles';
    for (const e of entries) tiles.appendChild(_regTileButton(net, e, rotation));
    bay.appendChild(tiles);
    return bay;
}

function regRender() {
    const list = _regEl('reg-list');
    if (!list) return;
    const spec = regNetSpec(regState.shape, regState.order, regState.lage), t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    const net = _regNet(spec), fams = regViewFamilies(spec, regState), total = regCountForms(fams), size = regPageSize();
    const pages = regPaginate(fams, size);
    if (_regAnchor) { const ix = pages.findIndex(p => p.some(f => f.z1 === _regAnchor.z1 && f.z2 === _regAnchor.z2)); if (ix >= 0) regState.page = ix; }
    regState.page = Math.min(regState.page, Math.max(0, pages.length - 1));
    const page = pages[regState.page] || [];
    _regAnchor = page.length ? { z1: page[0].z1, z2: page[0].z2 } : null;
    list.textContent = '';
    _regTileSeq = 0;
    const rotation = regState.group === 'rotation';
    for (const f of page) {
        const sec = document.createElement('section');
        sec.className = 'reg-family';
        sec.setAttribute('aria-labelledby', 'reg-fam-' + f.z1 + '-' + f.z2);
        const h = document.createElement('h3');
        h.id = 'reg-fam-' + f.z1 + '-' + f.z2; h.className = 'reg-family-head'; h.textContent = regFamilyLabel(f) + ' · ' + regFamilySize(f) + (regFamilySize(f) === 1 ? ' form' : ' forms');
        sec.appendChild(h);
        const body = document.createElement('div');
        body.className = rotation ? 'reg-bays reg-bays-2' : 'reg-bays';
        if (rotation) { body.appendChild(_regBay('Rotational form', f.dreh, net, true)); body.appendChild(_regBay('Mirror form', f.spiegel, net, true)); }
        else body.appendChild(_regBay('', f.main, net, false));
        sec.appendChild(body);
        list.appendChild(sec);
    }
    list.className = 'reg-list';
    const label = _regEl('reg-net-label');
    if (label) label.textContent = regNetLabel(spec) + ' (' + regNetCode(spec) + ')';
    const count = _regEl('reg-count');
    if (count) count.textContent = total + (total === 1 ? ' form' : ' forms');
    const info = 'Page ' + (pages.length ? regState.page + 1 : 0) + ' of ' + pages.length;
    for (const id of ['reg-page-info', 'reg-page-info-bottom']) { const e = _regEl(id); if (e) e.textContent = info; }
    for (const id of ['reg-prev', 'reg-prev-bottom']) { const e = _regEl(id); if (e) e.disabled = regState.page <= 0; }
    for (const id of ['reg-next', 'reg-next-bottom']) { const e = _regEl(id); if (e) e.disabled = regState.page >= pages.length - 1; }
    _regSyncControls();
    regState.lastMs = (typeof performance !== 'undefined' ? performance.now() : 0) - t0;
}

function initRegister() {
    if (!_regEl('register-view')) return;
    _regBuildControls();
    for (const id of ['reg-prev', 'reg-prev-bottom']) { const e = _regEl(id); if (e) e.addEventListener('click', () => regGoPage(-1)); }
    for (const id of ['reg-next', 'reg-next-bottom']) { const e = _regEl(id); if (e) e.addEventListener('click', () => regGoPage(1)); }
    // the filters fold away on a phone (< 768 px): open on a wider screen, closed on a phone at the start and when the width crosses the line
    const det = _regEl('reg-filters');
    const phone = () => typeof window !== 'undefined' && typeof window.innerWidth === 'number' && window.innerWidth < 768;
    if (det) { if (phone()) det.removeAttribute('open'); else det.setAttribute('open', ''); }
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        const pm = window.matchMedia('(max-width: 767px)');
        if (det && pm && pm.addEventListener) pm.addEventListener('change', () => { if (phone()) det.removeAttribute('open'); else det.setAttribute('open', ''); });
        for (const q of ['(min-width: 1024px)', '(min-width: 768px)']) { const m = window.matchMedia(q); if (m && m.addEventListener) m.addEventListener('change', () => regRender()); }
    }
    regRender();   // the start net only (4q1 is not the default of regState: see the start values above), never all 36
}
