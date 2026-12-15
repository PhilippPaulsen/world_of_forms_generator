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
 *   length   'short' | 'medium' | 'long': the thirds of the line length / circumradius of the mesh, per net (task 313a, _regThirds; was fixed thresholds 0.5 / 1.0)
 * Drehling = h +1 (and the achiral h 0), Spiegeling = h -1 (decided in task 303).
 */
'use strict';

const REG_FORM_HEAD = /^([1-9]\d{0,2})([dqs])([12])_([346])([sr])_/;   // = FORM_HEAD of ui-open-file.js:239
const REG_SHAPE_OF = { d: 'triangle', q: 'square', s: 'hex' };
const REG_LEN_CLASSES = ['short', 'medium', 'long'];   // task 313a: thirds per net (see _regThirds), no fixed thresholds any more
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
// Task 313a: the three length groups of ONE net are thirds of its main forms. The lengths are rounded to 1e-9 and sorted; equal lengths form a block and a block
// is never split. The block sits at the middle of its ranks, m = (first + last + 1) / 2 (0-based ranks), and goes to group min(2, floor(3 m / n)).
// A single length (n = 1, or all equal) is 'medium'. Deterministic: no tie-break by order, the result depends on the values only.
function _regThirds(vals) {
    const n = vals.length, key = vals.map(v => Math.round(v * 1e9)), order = key.map((k, i) => i).sort((a, b) => key[a] - key[b] || a - b), out = new Array(n);
    for (let i = 0; i < n;) {
        let j = i;
        while (j + 1 < n && key[order[j + 1]] === key[order[i]]) j++;
        const cls = REG_LEN_CLASSES[Math.min(2, Math.floor(3 * ((i + j + 1) / 2) / n))];   // REG_THIRDS
        for (let k = i; k <= j; k++) out[order[k]] = cls;
        i = j + 1;
    }
    return out;
}

// token -> length class (thirds of this net) of every key of the table. Reads table._pts (a Map id -> {x, y}): an underscore field, so its form is checked here and by the test.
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
    const out = new Map(), vals = [];
    for (const e of table.entries) {
        const [a, b] = e.pairs[0], A = pts.get(a), B = pts.get(b);
        if (!A || !B) throw new Error('register: a pair of the table points to a node missing in _pts');
        vals.push(Math.hypot(A.x - B.x, A.y - B.y) / R);
    }
    const cls = _regThirds(vals);
    table.entries.forEach((e, i) => out.set(e.token, cls[i]));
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
// task 313a: the tile size (small / medium / large). The page length is columns x rows of the device: the rows stay as they were (desktop 7, tablet 9, phone 12), the columns follow the size
// (gallery.html: minimum widths 104 / 144 / 176 px; phone 3 / 2 / 1 columns). 'm' is the page size of every task before 313a.
const REG_SIZES = ['s', 'm', 'l'];
const REG_SIZE_WORDS = { s: 'Small', m: 'Medium', l: 'Large' };
const REG_PAGE_BY_SIZE = { desktop: { s: 63, m: REG_PAGE_DESKTOP, l: 35 }, tablet: { s: 48, m: REG_PAGE_TABLET, l: 27 }, phone: { s: 36, m: REG_PAGE_PHONE, l: 12 } };
const REG_SIZE_KEY = 'wof-register-size', REG_SIZE_RAW_MAX = 64;   // localStorage: { v: 1, size: 's' | 'm' | 'l' } and nothing else; a longer text is not parsed

const regState = { shape: 'square', order: 4, lage: 1, group: 'main', mirrorEqual: false, lengths: [], page: 0, mesh: false, size: 'm' };   // start net 4q1; the mesh edge is OFF at the start (it is drawn only while on)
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
function regPageSizeForWidth(w, size) {
    const t = REG_PAGE_BY_SIZE[w >= 1024 ? 'desktop' : w >= 768 ? 'tablet' : 'phone'], z = REG_SIZES.indexOf(size) >= 0 ? size : regState.size;
    return t[REG_SIZES.indexOf(z) >= 0 ? z : 'm'];
}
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
    if (!rotation && !entry.multi) return [pairForLineKey(net.table, entry.key)];
    const r = sigParseFile(entry.file);
    if (!r.ok || !Array.isArray(r.connections) || r.connections.length === 0) throw new Error('register: no pairs for ' + entry.file);
    return r.connections;
}

// One tile as an SVG string: ONE mesh as a <symbol> (drawShapeCell, collected as path data), then <use> per copy (9 / 18 / 7). Lines only, no fill.
function regTileSVG(net, entry, rotation, mesh, idPrefix) {
    if (mesh === undefined) mesh = regState.mesh;
    const spec = net.spec, g = net.grid, mode = rotation ? REG_ROT_MODE : CATALOG_MODE;
    centroid = g.centroid; outerCorners = g.outerCorners; currentShape = spec.shape; nodes = g.nodes; symmetryMode = mode;
    width = REG_TILE_CANVAS; height = REG_TILE_CANVAS; additionalLayers = [];
    const conns = _regConnections(net, entry, rotation);
    let d = '';
    svgPathCollector = [];
    try { drawShapeCell(conns, g.centroid, false, g.nodes, 0, undefined, spec.shape, mode); d = svgPathCollector.map(_regRound).join(' '); } finally { svgPathCollector = null; }
    const lay = net.layout || (net.layout = regTileLayout(spec.shape, g)), id = (idPrefix || 'rm') + (++_regTileSeq), c = g.centroid;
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
// task 311: the ONE live region of the register (#reg-live, visually hidden). Count and page, messages and the bar all speak through it;
// the visible texts (reg-msg, reg-count, reg-page-info) are not live. Cleared first, the text set in the next tick, so the same text is read again.
let _regLiveSeq = 0;
function regAnnounce(text) {
    const el = _regEl('reg-live');
    if (!el) return;
    const n = ++_regLiveSeq;
    el.textContent = '';
    const put = () => { if (n === _regLiveSeq) el.textContent = text || ''; };
    if (typeof setTimeout === 'function') setTimeout(put, 0); else put();
}
let _regAnnTimer = null;
const REG_ANN_REST_MS = 250;
// task 319c: a held page chevron steps many times; the count is spoken ONCE, after the last step (250 ms of rest). A click, a typed number, a filter: at once (regAnnounceCount).
let _regHolding = 0, _regAnnPending = false;   // a chevron is pressed: nothing is spoken until it is released
function regAnnounceCountLater() {
    if (_regAnnTimer !== null) clearTimeout(_regAnnTimer);
    _regAnnTimer = setTimeout(() => { _regAnnTimer = null; if (_regHolding > 0) { _regAnnPending = true; return; } regAnnounceCount(); }, REG_ANN_REST_MS);
}
function _regHoldEnd() { if (_regHolding > 0) _regHolding--; if (_regHolding === 0 && _regAnnPending) { _regAnnPending = false; regAnnounceCountLater(); } }
function regAnnounceCount() {   // after a filter click or a page change only (not at the start, not after a search)
    if (_regAnnTimer !== null) { clearTimeout(_regAnnTimer); _regAnnTimer = null; }
    _regAnnPending = false;
    const spec = regNetSpec(regState.shape, regState.order, regState.lage);
    const fams = regViewFamilies(spec, regState), total = regCountForms(fams), pages = regPaginate(fams, regPageSize());
    regAnnounce(total + (total === 1 ? ' form' : ' forms') + ', page ' + (pages.length ? regState.page + 1 : 0) + ' of ' + pages.length);
}
function _regPressed(btn, on) {   // aria-pressed, and the class .active of the studio's .icon-btn (task 319c: the filter toggles are filled when pressed, as the studio's toggles)
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (btn.classList && typeof btn.classList === 'object' && typeof btn.classList.contains === 'function' && btn.classList.contains('icon-btn')) btn.classList.toggle('active', !!on);
}

function _regButton(text, attrs) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'reg-btn'; b.textContent = text;
    for (const k in attrs) b.setAttribute(k, attrs[k]);
    return b;
}

// ---- task 319b: the net choice in the studio's form row (shape buttons, order stepper, symmetry pair) and the search icon -------------------------------------------
// Built from UI_ICONS (ui-icons.js) with the classes of style.css: .shape-icon-btn.icon-btn (+ .active, .lage-2), .stepper, .nav-cluster. State stays in regState; every control calls regSetState.
function regMaxOrder(shape, lage) {   // the limit of the order stepper: the register's own cap, and the studio's ceiling of the lage (core/forms.js gridMaxOrdnung: lage 2 of the hexagon: 9)
    const core = typeof gridMaxOrdnung === 'function' ? gridMaxOrdnung(shape, lage === 2 ? 2 : 1) : REG_ORDER_MAX;
    return Math.max(1, Math.min(REG_ORDER_MAX, core || REG_ORDER_MAX));
}
const REG_ORDER_MIN_MSG = 'The smallest order is 1.';
function _regIcon(name) { return typeof UI_ICONS === 'object' && UI_ICONS && UI_ICONS[name] ? UI_ICONS[name] : ''; }
function _regName(el, text) { el.setAttribute('title', text); el.setAttribute('aria-label', text); }
function _regNavButton(cls, icon, name) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = cls; b.innerHTML = _regIcon(icon); _regName(b, name);
    return b;
}
// a message that is shown as a notice and, from there, read out by #reg-live (see _regWatchNotices); without ui.js it is announced directly
function _regNotify(text) {
    if (typeof UI === 'object' && UI && typeof UI.notify === 'function' && _regEl('ui-notices')) UI.notify(text, { key: 'reg-note' });
    else regAnnounce(text);
}
// ONE live region (task 311): the notices of ui.js (stepper limits, the rotation note) have no aria-live of their own; each new notice is spoken through #reg-live.
function _regWatchNotices() {
    const host = _regEl('ui-notices');
    if (!host || typeof MutationObserver !== 'function') return;
    new MutationObserver(list => { for (const r of list) for (const n of r.addedNodes || []) { const t = n && n.textContent; if (t) regAnnounce(String(t).trim()); } }).observe(host, { childList: true });
}
let _regNavRefs = null;   // { shapes: { shape: button }, input, api (UI.stepper), rot, mir }
function regShapeClick(shape) {
    if (regState.shape !== shape) { regSetState('shape', shape); return; }
    const to = regState.lage === 2 ? 1 : 2;   // the second click on the active shape: position 1 <-> 2, as in the studio (sketch.js toggleBaseLage)
    if (to === 2 && regState.order > regMaxOrder(shape, 2)) { _regNotify('Position 2 of the ' + regShapeWord(shape).toLowerCase() + ' goes up to order ' + regMaxOrder(shape, 2) + '.'); return; }
    regSetState('lage', to);
}
function _regBuildNav() {
    const shapesHost = _regEl('reg-row-shape'), stepHost = _regEl('reg-order-stepper'), symHost = _regEl('reg-row-group');
    const go = _regEl('reg-search-go'); if (go) go.innerHTML = _regIcon('search');
    if (!shapesHost || !stepHost || !symHost) return;
    const refs = _regNavRefs = { shapes: {}, input: null, api: null, rot: null, mir: null };
    for (const s of REG_SHAPES) {
        const b = _regNavButton('shape-icon-btn icon-btn', s[0] === 'hex' ? 'hex' : s[0], s[1]);
        b.setAttribute('data-key', 'shape'); b.setAttribute('data-val', s[0]); b.setAttribute('data-shape', s[0]); b.setAttribute('aria-pressed', 'false');
        b.addEventListener('click', () => regShapeClick(s[0]));
        shapesHost.appendChild(b); refs.shapes[s[0]] = b;
    }
    // the order stepper: the structure of #nav-node-stepper (icon, number field, two chevrons); UI.stepper (ui.js) drives it when the page has it
    const ico = document.createElement('span'); ico.className = 'reg-ico-wrap'; ico.innerHTML = _regIcon('order'); stepHost.appendChild(ico);
    const input = document.createElement('input');
    input.type = 'number'; input.id = 'reg-order-input'; input.setAttribute('id', 'reg-order-input'); input.setAttribute('min', '1'); input.setAttribute('max', String(REG_ORDER_MAX)); input.setAttribute('inputmode', 'none');
    input.value = String(regState.order); _regName(input, 'Order'); input.removeAttribute && input.removeAttribute('title');
    stepHost.appendChild(input); refs.input = input;
    const chev = document.createElement('div'); chev.className = 'stepper-chevrons';
    const up = _regNavButton('stepper-btn', 'chevronUp', 'Order higher'), down = _regNavButton('stepper-btn', 'chevronDown', 'Order lower');
    up.setAttribute('data-dir', '1'); down.setAttribute('data-dir', '-1');
    chev.appendChild(up); chev.appendChild(down); stepHost.appendChild(chev);
    input.addEventListener('change', () => {
        const v = parseInt(input.value, 10), max = regMaxOrder(regState.shape, regState.lage);
        if (isNaN(v) || v < 1 || v > max) { input.value = String(regState.order); return; }
        if (v !== regState.order) regSetState('order', v);
    });
    if (typeof UI === 'object' && UI && typeof UI.stepper === 'function') {
        refs.api = UI.stepper(stepHost, {
            input: input,
            compute: dir => { const cur = parseInt(input.value, 10) || 1, max = regMaxOrder(regState.shape, regState.lage), to = cur + dir; return to < 1 ? { to: null, reason: REG_ORDER_MIN_MSG } : to > max ? { to: null, reason: 'The largest order here is ' + max + '.' } : { to: to }; },
            range: () => { const max = regMaxOrder(regState.shape, regState.lage); return { min: 1, max: max, minMsg: REG_ORDER_MIN_MSG, maxMsg: 'The largest order here is ' + max + '.' }; },
        });
    }
    // the symmetry pair: rotation is always on (every form of the register has it); the mirror button switches between the main group (rotation + mirror) and the rotation forms
    const rot = _regNavButton('icon-btn sym-toggle active', 'symRotation', 'Rotation'), mir = _regNavButton('icon-btn sym-toggle active', 'symMirror', 'Mirror');
    rot.id = 'btn-sym-rotation'; mir.id = 'btn-sym-mirror'; rot.setAttribute('id', 'btn-sym-rotation'); mir.setAttribute('id', 'btn-sym-mirror');
    rot.setAttribute('aria-pressed', 'true'); mir.setAttribute('aria-pressed', 'true');
    rot.addEventListener('click', () => _regNotify('Rotation is always on in the register.'));
    mir.addEventListener('click', () => regSetState('group', regState.group === 'main' ? 'rotation' : 'main'));
    symHost.appendChild(rot); symHost.appendChild(mir); refs.rot = rot; refs.mir = mir;
    _regWatchNotices();
}
function _regSyncNav() {
    const r = _regNavRefs; if (!r) return;
    const maxLage2 = typeof maxOrdnungFor === 'function' ? maxOrdnungFor : null;
    for (const s of REG_SHAPES) {
        const b = r.shapes[s[0]], on = regState.shape === s[0];
        b.className = 'shape-icon-btn icon-btn' + (on ? ' active' : '') + (on && regState.lage === 2 ? ' lage-2' : '');
        _regPressed(b, on);
        let text = s[1];
        if (on) {
            if (regState.lage === 2) text += ', position 2. Click again: position 1';
            else { text += ', position 1'; if (!maxLage2 || regState.order <= maxLage2(s[0], 2)) text += '. Click again: position 2'; }
        }
        _regName(b, text);
    }
    const max = regMaxOrder(regState.shape, regState.lage);
    if (r.input) { r.input.setAttribute('max', String(max)); if (String(r.input.value) !== String(regState.order)) r.input.value = String(regState.order); }
    if (r.api) r.api.refresh();
    _regPressed(r.rot, true);
    const main = regState.group === 'main';
    r.mir.className = 'icon-btn sym-toggle' + (main ? ' active' : ''); _regPressed(r.mir, main);
}

// task 319c: the filters in the studio's look. Mirror-equal and mesh edge are .icon-btn toggles (aria-pressed), the three lengths are three toggles (several at once, none = all),
// the tile size is a .stepper with a display (S / M / L, a spinbutton like the net art stepper of the studio) driven by UI.stepper. The state stays in regState.
const REG_SIZE_SHORT = { s: 'S', m: 'M', l: 'L' };
let _regSizeRefs = null;   // { display, input, api }
function _regToggle(id, icon, name, fn) {
    const b = _regEl(id); if (!b) return null;
    b.innerHTML = _regIcon(icon); _regName(b, name); b.addEventListener('click', fn);
    return b;
}
function _regBuildControls() {
    _regToggle('reg-mirror-toggle', 'mirrorEqual', 'Mirror-equal forms only', () => regSetState('mirrorEqual', !regState.mirrorEqual));
    _regToggle('reg-mesh-toggle', 'mesh', 'Mesh edge', () => regSetState('mesh', !regState.mesh));
    const lenHost = _regEl('reg-row-length');
    if (lenHost) for (const l of REG_LENGTHS) {
        const b = _regNavButton('icon-btn', 'length' + (REG_LENGTHS.indexOf(l) + 1), l.charAt(0).toUpperCase() + l.slice(1));
        b.setAttribute('data-length', l); b.setAttribute('aria-pressed', 'false');
        b.addEventListener('click', () => regToggleLength(l));
        lenHost.appendChild(b);
    }
    const host = _regEl('reg-size-stepper');
    if (host) {
        const ico = document.createElement('span'); ico.className = 'reg-ico-wrap'; ico.innerHTML = _regIcon('size'); host.appendChild(ico);
        const display = document.createElement('span');
        display.className = 'stepper-display'; display.id = 'reg-size-value'; display.setAttribute('role', 'spinbutton'); display.setAttribute('tabindex', '0');
        display.setAttribute('aria-label', 'Tile size'); display.setAttribute('aria-valuemin', '0'); display.setAttribute('aria-valuemax', String(REG_SIZES.length - 1));
        host.appendChild(display);
        const input = document.createElement('input');   // the state carrier of UI.stepper: the index of the size, never shown
        input.type = 'range'; input.id = 'reg-size-input'; input.setAttribute('min', '0'); input.setAttribute('max', String(REG_SIZES.length - 1)); input.setAttribute('step', '1');
        input.setAttribute('tabindex', '-1'); input.setAttribute('aria-hidden', 'true'); input.hidden = true; input.value = String(Math.max(0, REG_SIZES.indexOf(regState.size)));
        host.appendChild(input);
        const chev = document.createElement('div'); chev.className = 'stepper-chevrons';
        const up = _regNavButton('stepper-btn', 'chevronUp', 'Larger tiles'), down = _regNavButton('stepper-btn', 'chevronDown', 'Smaller tiles');
        up.setAttribute('data-dir', '1'); down.setAttribute('data-dir', '-1'); chev.appendChild(up); chev.appendChild(down); host.appendChild(chev);
        const refs = _regSizeRefs = { display: display, input: input, api: null };
        input.addEventListener('change', () => { const z = REG_SIZES[parseInt(input.value, 10)]; if (z && z !== regState.size) regSetState('size', z); });
        if (typeof UI === 'object' && UI && typeof UI.stepper === 'function') {
            refs.api = UI.stepper(host, {
                input: input, noTyping: true, keyEl: display,
                compute: dir => { const i = REG_SIZES.indexOf(regState.size), to = i + dir; return to < 0 ? { to: null, reason: 'The smallest tile size.' } : to >= REG_SIZES.length ? { to: null, reason: 'The largest tile size.' } : { to: to }; },
            });
        }
    }
}
function _regSyncSize() {
    const r = _regSizeRefs; if (!r) return;
    const i = Math.max(0, REG_SIZES.indexOf(regState.size));
    r.display.textContent = REG_SIZE_SHORT[REG_SIZES[i]];
    r.display.setAttribute('aria-valuenow', String(i)); r.display.setAttribute('aria-valuetext', REG_SIZE_WORDS[REG_SIZES[i]]);
    if (String(r.input.value) !== String(i)) r.input.value = String(i);
    if (r.api) r.api.refresh();
}
function regToggleLength(l) {
    const i = regState.lengths.indexOf(l);
    if (i >= 0) regState.lengths.splice(i, 1); else regState.lengths.push(l);
    regState.page = 0; _regAnchor = null;
    regRender(); regAnnounceCount();
}

// task 313a: the tile size. Read: a text over 64 characters is not parsed; anything but exactly { v: 1, size: 's' | 'm' | 'l' } gives 'm'.
function regSizeLoad() {
    try {
        const raw = localStorage.getItem(REG_SIZE_KEY);
        if (typeof raw !== 'string' || raw.length > REG_SIZE_RAW_MAX) return 'm';   // REG_SIZE_RAW
        const o = JSON.parse(raw);
        if (o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).sort().join() === 'size,v' && o.v === 1 && REG_SIZES.indexOf(o.size) >= 0) return o.size;
    } catch (e) { /* no storage or damaged: medium */ }
    return 'm';
}
function regSizeSave(size) { try { localStorage.setItem(REG_SIZE_KEY, JSON.stringify({ v: 1, size: size })); } catch (e) { /* memory only */ } }

function regSetState(key, val) {
    if (key === 'size') { if (REG_SIZES.indexOf(val) < 0) val = 'm'; regSizeSave(val); }   // the page keeps its family (_regAnchor), only the page length changes
    if (key === 'shape' || key === 'order' || key === 'lage' || key === 'group' || key === 'mirrorEqual') { regState.page = 0; _regAnchor = null; }
    if (key === 'order') val = +val;
    if (key === 'lage') val = +val === 2 ? 2 : 1;
    regState[key] = val;
    if (key === 'shape' || key === 'lage') regState.order = Math.min(regState.order, regMaxOrder(regState.shape, regState.lage));   // the order stays inside the ceiling of the new net (never reached while the cap is 6)
    regRender(); regAnnounceCount();
}
function regSetNet(shape, order, lage) { regState.shape = shape; regState.order = order; regState.lage = lage === 2 ? 2 : 1; regState.page = 0; _regAnchor = null; regRender(); regAnnounceCount(); }
// task 315: the page field. Enter or leaving the field jumps; a number is rounded DOWN and held to 1..N; empty or not a number goes back to the current page.
// Nothing happens (no render, no announcement) when the page does not change, so Enter followed by the change event speaks once.
function regCommitPage(raw, later) {   // later: the step of a chevron (held or clicked): the page changes at once, the announcement waits for 250 ms of rest
    const spec = regNetSpec(regState.shape, regState.order, regState.lage);
    const n = regPaginate(regViewFamilies(spec, regState), regPageSize()).length;
    const t = String(raw === undefined || raw === null ? '' : raw).trim(), v = t === '' ? NaN : Math.floor(Number(t));
    const target = Number.isFinite(v) && n > 0 ? Math.min(n, Math.max(1, v)) - 1 : regState.page;
    if (target === regState.page) { for (const id of ['reg-page-input', 'reg-page-input-bottom']) { const e = _regEl(id); if (e) e.value = String(n ? regState.page + 1 : 0); } return; }
    regState.page = target; _regAnchor = null; regRender();
    if (later) regAnnounceCountLater(); else regAnnounceCount();
}
function regGoPage(delta) { regState.page = Math.max(0, regState.page + delta); _regAnchor = null; regRender(); regAnnounceCount(); }

// task 319c: the page stepper (top and bottom): the .stepper of the studio with a number field of four digits, "of N" as text and two chevrons (up = next page, down = previous, as the arrows of the
// studio's steppers). UI.stepper drives the chevrons and the hold; without ui.js (the test DOM) a click goes one page. The field commits itself (regCommitPage), the stepper only writes into it.
let _regPageCount = 1;
const _regPagers = [];   // { up, down, input, api }
function _regBuildPager() {
    for (const sfx of ['', '-bottom']) {
        const root = _regEl('reg-pager' + sfx), up = _regEl('reg-next' + sfx), down = _regEl('reg-prev' + sfx), input = _regEl('reg-page-input' + sfx);
        if (!root || !up || !down || !input) continue;
        up.innerHTML = _regIcon('chevronUp'); down.innerHTML = _regIcon('chevronDown');
        for (const b of [up, down]) {   // a pressed chevron (a hold) keeps the count unspoken until it is released; every way UI.stepper ends a hold ends this one
            let down1 = false;
            b.addEventListener('pointerdown', () => { if (!down1) { down1 = true; _regHolding++; } });
            for (const t of ['pointerup', 'pointercancel', 'pointerleave', 'blur', 'contextmenu']) b.addEventListener(t, () => { if (down1) { down1 = false; _regHoldEnd(); } });
        }
        const p = { up: up, down: down, input: input, api: null };
        input.addEventListener('change', ev => regCommitPage(input.value, !!ev && ev.isTrusted === false));
        input.addEventListener('keydown', ev => { if (ev.key === 'Enter') { if (typeof ev.preventDefault === 'function') ev.preventDefault(); regCommitPage(input.value, false); } });
        if (typeof UI === 'object' && UI && typeof UI.stepper === 'function') {
            p.api = UI.stepper(root, { input: input, noTyping: true, compute: dir => {
                const to = regState.page + 1 + dir;
                return to < 1 ? { to: null, reason: 'This is the first page.' } : to > _regPageCount ? { to: null, reason: 'This is the last page.' } : { to: to };
            } });
        } else {
            for (const b of [up, down]) b.addEventListener('click', () => { if (b.getAttribute('aria-disabled') !== 'true') regGoPage(parseInt(b.getAttribute('data-dir'), 10)); });
        }
        _regPagers.push(p);
    }
}
// aria-disabled with the reason (UI.setDisabled: the title shows it, a tap says it); without ui.js only the attribute
function _regBlock(el, reason) {
    if (typeof UI === 'object' && UI && typeof UI.setDisabled === 'function') UI.setDisabled(el, reason, 'stepper');
    else if (reason) el.setAttribute('aria-disabled', 'true'); else el.removeAttribute('aria-disabled');
}
function _regSyncPager(n) {
    _regPageCount = n;
    for (const p of _regPagers) {
        p.input.value = String(n ? regState.page + 1 : 0); p.input.setAttribute('max', String(Math.max(1, n)));
        p.input.readOnly = n <= 1; if (n <= 1) p.input.setAttribute('aria-disabled', 'true'); else p.input.removeAttribute('aria-disabled');
        _regBlock(p.down, regState.page <= 0 ? 'This is the first page.' : null); _regBlock(p.up, regState.page >= n - 1 ? 'This is the last page.' : null);
        if (p.api) p.api.refresh();
    }
}

function _regSyncControls() {
    _regSyncNav();
    _regSyncSize();
    for (const b of (_regEl('reg-row-length') ? _regEl('reg-row-length').querySelectorAll('button[data-length]') : [])) _regPressed(b, regState.lengths.indexOf(b.getAttribute('data-length')) >= 0);
    const mesh = _regEl('reg-mesh-toggle'), mirror = _regEl('reg-mirror-toggle');
    if (mesh) _regPressed(mesh, regState.mesh);
    if (mirror) _regPressed(mirror, regState.mirrorEqual);
}

function _regTileButton(net, entry, rotation) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'reg-tile';
    b.setAttribute('aria-label', entry.display);
    b.setAttribute('data-file', entry.file);
    b.setAttribute('aria-pressed', 'false');
    b.innerHTML = regTileSVG(net, entry, rotation) + '<span class="reg-name">' + entry.display + '</span>';
    b.addEventListener('click', () => regSelToggle(entry.file));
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
    const focusFile = _regFocusedTileFile();
    if (_regSelNet !== regSelNetKey()) { _regSel = []; _regSelNet = regSelNetKey(); }   // a selection belongs to ONE view (net and group)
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
        sec.setAttribute('role', 'group'); sec.setAttribute('aria-labelledby', 'reg-fam-' + f.z1 + '-' + f.z2);   // task 319c: a group named by its heading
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
    const host = _regEl('register-view');
    if (host) host.setAttribute('data-size', regState.size);
    const label = _regEl('reg-net-label');
    if (label) label.textContent = regNetLabel(spec) + ' (' + regNetCode(spec) + ')';
    const count = _regEl('reg-count');
    if (count) count.textContent = total + (total === 1 ? ' form' : ' forms');
    // task 315 / 319c: the page number is a field in a stepper (both), "of N" stays plain text; a single page (or none) makes the field read-only (aria-disabled), the chevrons are blocked with a reason
    for (const id of ['reg-page-info', 'reg-page-info-bottom']) { const e = _regEl(id); if (e) e.textContent = 'of ' + pages.length; }
    _regSyncPager(pages.length);
    _regSyncControls();
    regSelRefresh(false);
    if (focusFile) { const t = _regTileOf(focusFile); if (t && typeof t.focus === 'function') t.focus(); }
    regState.lastMs = (typeof performance !== 'undefined' ? performance.now() : 0) - t0;
}

// ---- Operation (task 305): find a form, recently viewed, open by hash ------------------------------------------------------------------------------------------
// Every text from outside passes regGate BEFORE regParse (sigParseFile) and never reaches the parser otherwise (REG_GATE).
const REG_INPUT_MAX = 512;                                // = the limit of pasteFormCandidate in ui-open-file.js
const REG_ORDER_MAX = 6;                                  // the register shows the 36 nets (order 1..6); the studio keeps its own limit (12) in regGate
const REG_TOKEN_MAX = 16;                                 // the longest token of any listed form has 7 characters (checked by the test)
const REG_RAW_MAX = 16384;                                // a stored text over 16 KB is not parsed at all
const REG_RECENT_KEY = 'wof-register-recent', REG_RECENT_MAX = 12;   // localStorage: { v: 1, forms: [file names, newest first] }
const REG_MSG = { notForm: 'Not a form name', tooLarge: 'Order too large', noSuch: 'No such form in this net', check: 'Check value does not match', twice: 'Orbit listed twice' };
const REG_DISPLAY = /^([1-9]\d{0,2})(q|d|\*)([12])\/([346])\*\s+(\S.*)$/;   // 4q2/4* 52a+66d, hexagon 4*1/6* 32a
let _regRecent = [];                                      // file names, newest first
const _regRecentDisplay = new Map();                      // file -> display form (for the buttons)
let _regAltFile = null;                                   // the rotation reading of an ambiguous display form

// the text of a search / a hash / a file name -> the text to look up, or null (empty, over the limit)
function regNormalizeInput(raw) {
    if (typeof raw !== 'string') return null;
    let t = raw.trim();
    if (t.length === 0 || t.length > REG_INPUT_MAX) return null;
    if (!/\s/.test(t)) t = t.replace(/^.*[\\/]/, '');     // a path in front of a file name (a display form has a space and keeps its slash)
    t = /\.session\.json$/i.test(t) ? t.replace(/\.session\.json$/i, '') : t.replace(/\.(png|svg|json)$/i, '');
    return t.length ? t : null;
}
// a display form (4q2/4* 52a+66d) -> the two file names it can mean [main, rotation]; null when the text is no display form. Text only: no parser is called.
function regDisplayToFiles(text) {
    const m = REG_DISPLAY.exec(text);
    if (!m) return null;
    const toks = m[5].split(/\s*\+\s*/), head = m[1] + (m[2] === '*' ? 's' : m[2]) + m[3] + '_' + m[4];
    const rot = toks.map(t => t.replace(/[A-N]/g, '').replace(/_/g, 'u'));
    return [head + 's_' + catalogSegmentV2(toks), head + 'r_' + catalogSegmentV2(rot)];
}
// one file name -> { ok, form } | { ok: false, msg }; the gate first
function regLookup(text) {
    const hm = typeof text === 'string' ? REG_FORM_HEAD.exec(text) : null;
    if (hm && +hm[1] > REG_ORDER_MAX) return { ok: false, msg: REG_MSG.tooLarge };   // REG_ORDER: before the gate and the parser
    if (!regGate(text)) return { ok: false, msg: hm ? REG_MSG.tooLarge : REG_MSG.notForm };
    if (text.split('_').some(t => t.length > REG_TOKEN_MAX)) return { ok: false, msg: REG_MSG.notForm };   // a run of characters is no token
    const r = regParse(text);
    if (r.ok) {
        const seen = new Set();
        for (const l of r.form.lines) {   // REG_TWICE: the same orbit twice (same key and h), also written in two ways
            const k = l.key.z1 + '|' + l.key.z2 + '|' + l.key.buchstabe + '|' + (l.key.gegen ? 1 : 0) + '|' + l.h;
            if (seen.has(k)) return { ok: false, msg: REG_MSG.twice };
            seen.add(k);
        }
        return { ok: true, form: r.form };
    }
    const why = String(r.reason || '');
    return { ok: false, msg: /^check value/.test(why) ? REG_MSG.check : /^(characters|head|not a string)/.test(why) ? REG_MSG.notForm : REG_MSG.noSuch };
}
// raw text -> { ok, form, alt } | { ok: false, msg }. alt = the rotation form when a display form reads as both (the main form wins)
function regFindForm(raw) {
    const text = regNormalizeInput(raw);
    if (text === null) return { ok: false, msg: REG_MSG.notForm };
    const cands = regDisplayToFiles(text) || [text];
    const found = [];
    let failure = null;
    for (const c of cands) { const r = regLookup(c); if (r.ok) found.push(r.form); else if (!failure) failure = r; }
    if (!found.length) return failure;
    return { ok: true, form: found[0], alt: found.length > 1 ? found[1] : null };
}
// the single-orbit file names of a form, in the order of its lines
function regOrbitFiles(form) {
    const out = [];
    for (const l of form.lines) {
        const one = form.kind === 'rotation' ? sigFormFromRotationLines(form.grid, [{ key: l.key, h: l.h }]) : sigFormFromKeys(form.grid, [l.key]);
        if (one) out.push(one.file);
    }
    return out;
}

function regSetMessage(text, action) {
    const m = _regEl('reg-msg'), a = _regEl('reg-msg-action');
    if (m) m.textContent = text || '';
    if (text) regAnnounce(text);
    if (a) { if (action) { a.textContent = action.label; a.hidden = false; _regAltFile = action.file; } else { a.hidden = true; _regAltFile = null; } }
}

// show a form: net, group, page, the tile highlighted and focused (the filters that would hide it are reset)
function regOpenForm(form) {
    const g = form.grid, spec = regNetSpec(g.shape, g.ordnung, g.lage), files = regOrbitFiles(form), file = files[0];
    regState.shape = g.shape; regState.order = g.ordnung; regState.lage = g.lage; regState.group = form.kind === 'rotation' ? 'rotation' : 'main';
    const has = (fams, f) => fams.some(x => (x.main || x.dreh.concat(x.spiegel)).some(e => e.file === f));
    if (!files.every(f => has(regViewFamilies(spec, regState), f))) { regState.mirrorEqual = false; regState.lengths = []; }
    const pages = regPaginate(regViewFamilies(spec, regState), regPageSize());
    const ix = pages.findIndex(p => has(p, file));
    regState.page = Math.max(0, ix); _regAnchor = null;
    _regSel = []; _regSelNet = regSelNetKey();
    const fill = files.length >= 2 && files.length <= REG_SEL_MAX;   // a form of 2..4 orbits fills the Combine selection
    if (fill) _regSel = form.lines.map((l, i) => ({ file: files[i], key: l.key, h: l.h }));
    regRender();
    regHighlight(file);
    return { orbits: files.length, over: files.length > REG_SEL_MAX };
}
function regHighlight(file) {
    const list = _regEl('reg-list');
    if (!list) return null;
    for (const b of list.querySelectorAll('.reg-hit')) b.classList.remove('reg-hit');
    const tile = [...list.querySelectorAll('button.reg-tile')].find(b => b.getAttribute('data-file') === file);
    if (tile) { tile.classList.add('reg-hit'); if (typeof tile.focus === 'function') tile.focus(); }
    return tile || null;
}

// the one entry of the search, a recently-viewed button and the hash
function regSearch(raw) {
    const r = regFindForm(raw);
    if (!r.ok) { regSetMessage(r.msg); return r; }
    const o = regOpenForm(r.form);
    regSetMessage('Found ' + r.form.display + (o.over ? '. This form has ' + o.orbits + ' orbits; Combine builds up to ' + REG_SEL_MAX : ''), r.alt ? { label: 'Show as rotation form', file: r.alt.file } : null);
    regRecentAdd(r.form.file, r.form.display);
    return r;
}
function regOpenHash() {
    if (typeof location === 'undefined') return;
    let h = String(location.hash || '').replace(/^#/, '');
    if (!h) return;
    try { h = decodeURIComponent(h); } catch (e) { regSetMessage(REG_MSG.notForm); return; }
    const input = _regEl('reg-search-input');
    if (input) input.value = h;
    regSearch(h);
}

// ---- recently viewed: at most 12 file names of forms that passed the gate, localStorage in try/catch, memory only without storage ------------------------------
function regRecentLoad() {
    const out = [];
    try {
        const raw = localStorage.getItem(REG_RECENT_KEY);
        if (typeof raw !== 'string' || raw.length > REG_RAW_MAX) return out;   // REG_RAW: not parsed
        const o = JSON.parse(raw);
        if (o && o.v === 1 && Array.isArray(o.forms)) for (const f of o.forms) {
            if (typeof f !== 'string' || f.length > REG_INPUT_MAX || out.length >= REG_RECENT_MAX || out.indexOf(f) >= 0) continue;   // REG_LEN
            const r = regLookup(f);
            if (r.ok && r.form.file === f) { out.push(f); _regRecentDisplay.set(f, r.form.display); }
        }
    } catch (e) { /* no storage or damaged: start empty */ }
    for (const k of [..._regRecentDisplay.keys()]) if (out.indexOf(k) < 0) _regRecentDisplay.delete(k);
    return out;
}
function regRecentSave() { try { localStorage.setItem(REG_RECENT_KEY, JSON.stringify({ v: 1, forms: _regRecent })); } catch (e) { /* memory only */ } }
function regRecentAdd(file, display) {
    if (typeof file !== 'string' || !regLookup(file).ok) return;
    _regRecentDisplay.set(file, display);
    _regRecent = [file].concat(_regRecent.filter(f => f !== file)).slice(0, REG_RECENT_MAX);
    for (const k of [..._regRecentDisplay.keys()]) if (_regRecent.indexOf(k) < 0) _regRecentDisplay.delete(k);   // REG_DISPLAY_TRIM
    regRecentSave(); regRecentRender();
}
function regRecentClear() { _regRecent = []; try { localStorage.removeItem(REG_RECENT_KEY); } catch (e) { /* memory only */ } regRecentRender(); regSetMessage('Recently viewed cleared'); }
// task 319c: recently viewed as the suggestions of the search field: an editable combobox (role=combobox on the input, role=listbox / option below). The list opens while the field has focus
// and is empty; Escape closes only the list (never clears the field or the selection); Down opens it again; the last option "Clear list" runs regRecentClear and leaves the focus in the field.
let _regSuggestActive = -1;
function _regSuggestList() { return _regEl('reg-suggest'); }
function _regSuggestOptions() { const l = _regSuggestList(); return l ? [...l.querySelectorAll('[role="option"]')] : []; }
function regSuggestIsOpen() { const l = _regSuggestList(); return !!l && !l.hidden; }
function regSuggestClose() {
    const l = _regSuggestList(), inp = _regEl('reg-search-input');
    _regSuggestActive = -1;
    if (l) { l.hidden = true; for (const o of _regSuggestOptions()) { o.classList.remove('is-active'); o.setAttribute('aria-selected', 'false'); } }
    if (inp) { inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); }
}
function regSuggestOpen() {
    const l = _regSuggestList(), inp = _regEl('reg-search-input');
    if (!l || !inp || !_regRecent.length || inp.value !== '') return;
    l.hidden = false; inp.setAttribute('aria-expanded', 'true');
}
function _regSuggestSet(i) {
    const opts = _regSuggestOptions(), inp = _regEl('reg-search-input');
    _regSuggestActive = i;
    opts.forEach((o, k) => { o.classList.toggle('is-active', k === i); o.setAttribute('aria-selected', k === i ? 'true' : 'false'); });
    if (inp) { if (opts[i]) inp.setAttribute('aria-activedescendant', opts[i].id); else inp.removeAttribute('aria-activedescendant'); }
    if (opts[i] && typeof opts[i].scrollIntoView === 'function') opts[i].scrollIntoView({ block: 'nearest' });
}
function regSuggestChoose(opt) {
    if (!opt) return;
    if (opt.getAttribute('data-clear') !== null) { regRecentClear(); return; }
    const f = opt.getAttribute('data-recent'), inp = _regEl('reg-search-input');
    regSuggestClose();
    if (inp) inp.value = f;
    regSearch(f);
}
function _regSuggestKey(e) {
    const opts = _regSuggestOptions(), open = regSuggestIsOpen(), inp = _regEl('reg-search-input');
    const stop = () => { if (typeof e.preventDefault === 'function') e.preventDefault(); };
    if (e.key === 'Escape') { if (open) { stop(); if (typeof e.stopPropagation === 'function') e.stopPropagation(); regSuggestClose(); } return; }
    if (e.key === 'ArrowDown') {
        if (!open) { if (inp && inp.value === '' && _regRecent.length) { stop(); regSuggestOpen(); } return; }
        stop(); _regSuggestSet((_regSuggestActive + 1) % opts.length); return;
    }
    if (e.key === 'ArrowUp' && open) { stop(); _regSuggestSet(_regSuggestActive <= 0 ? opts.length - 1 : _regSuggestActive - 1); return; }
    if (e.key === 'Enter' && open && _regSuggestActive >= 0) { stop(); regSuggestChoose(opts[_regSuggestActive]); }
}
function _regBuildSuggest() {
    const inp = _regEl('reg-search-input'), l = _regSuggestList();
    if (!inp || !l) return;
    inp.setAttribute('role', 'combobox'); inp.setAttribute('aria-haspopup', 'listbox'); inp.setAttribute('aria-controls', 'reg-suggest'); inp.setAttribute('aria-expanded', 'false'); inp.setAttribute('aria-autocomplete', 'none');
    inp.addEventListener('focus', regSuggestOpen);
    inp.addEventListener('blur', regSuggestClose);
    inp.addEventListener('input', () => { if (inp.value === '') regSuggestOpen(); else regSuggestClose(); });
    inp.addEventListener('keydown', _regSuggestKey);
}
function regRecentRender() {
    const list = _regSuggestList();
    if (!list) return;
    list.textContent = '';
    _regRecent.forEach((f, i) => {
        const o = document.createElement('li');
        o.id = 'reg-suggest-' + i; o.setAttribute('role', 'option'); o.setAttribute('aria-selected', 'false'); o.setAttribute('data-recent', f); o.textContent = _regRecentDisplay.get(f) || f;
        list.appendChild(o);
    });
    if (_regRecent.length) {
        const c = document.createElement('li');
        c.id = 'reg-suggest-clear'; c.setAttribute('role', 'option'); c.setAttribute('aria-selected', 'false'); c.setAttribute('data-clear', '1'); c.textContent = 'Clear list';
        list.appendChild(c);
    }
    for (const o of _regSuggestOptions()) {   // a press must not take the focus from the field (the list would close before the click)
        o.addEventListener('pointerdown', ev => { if (typeof ev.preventDefault === 'function') ev.preventDefault(); });
        o.addEventListener('mousedown', ev => { if (typeof ev.preventDefault === 'function') ev.preventDefault(); });
        o.addEventListener('click', () => regSuggestChoose(o));
    }
    _regSuggestActive = -1;
    if (!_regRecent.length) regSuggestClose();
}

// ---- selection, the bar under the row of the tile, the actions (task 305) ---------------------------------------------------------------------------------------------
const REG_SEL_MAX = 4;   // orbits in one selection (Combine: up to 4)
let _regSel = [];        // [{ file (one orbit), key, h }] of one view
let _regSelNet = null;
let _regLastTile = null; // the file of the tile last operated, for the focus after Esc

function regSelNetKey() { return regState.shape + '|' + regState.order + '|' + regState.lage + '|' + regState.group; }
function _regTileOf(file) { const list = _regEl('reg-list'); return list ? [...list.querySelectorAll('button.reg-tile')].find(b => b.getAttribute('data-file') === file) || null : null; }
function _regFocusedTileFile() {
    const a = typeof document !== 'undefined' ? document.activeElement : null;
    return a && typeof a.getAttribute === 'function' && a.getAttribute('data-file') && (!a.classList || a.classList.contains('reg-tile')) ? a.getAttribute('data-file') : null;
}
// the form of the selection (null when empty); the name only from the public functions, and it must read back to itself
function regSelForm() {
    if (!_regSel.length) return null;
    const g = regNetSpec(regState.shape, regState.order, regState.lage);
    const form = regState.group === 'rotation' ? sigFormFromRotationLines(g, _regSel.map(o => ({ key: o.key, h: o.h }))) : sigFormFromKeys(g, _regSel.map(o => o.key));
    if (!form) return null;
    const back = sigParseFile(form.file);
    return back.ok && back.form.file === form.file ? form : null;
}
function regSelToggle(file) {
    _regLastTile = file;
    const wasEmpty = !_regSel.length;
    const i = _regSel.findIndex(o => o.file === file);
    if (i >= 0) _regSel.splice(i, 1);
    else {
        const r = regLookup(file);
        if (!r.ok) return;
        const l = r.form.lines[0];
        if (_regSel.length >= REG_SEL_MAX) { regBarNote('At most ' + REG_SEL_MAX + ' orbits'); return; }   // task 315: in the bar, not in the message line above the list
        _regSel.push({ file: file, key: l.key, h: l.h });
    }
    regSelRefresh(true);
    if (wasEmpty && _regSel.length) { const f = regSelForm(); if (f) regAnnounce('Selected ' + f.display + ' · Open in Studio, Copy name, Copy link'); }   // task 311: the bar opens (once, not at close, not at a rename)
}
function regSelClear(refocus) {
    _regSel = [];
    regSelRefresh(false);
    if (refocus && _regLastTile) { const t = _regTileOf(_regLastTile); if (t && typeof t.focus === 'function') t.focus(); }
}

function _regCopyField(text) {   // last resort: the name in a read-only field, selected
    const list = _regEl('reg-list'), f = list ? list.querySelector('input.reg-bar-copy') : null;
    if (!f) return;
    f.hidden = false; f.value = text;
    if (typeof f.focus === 'function') f.focus();
    if (typeof f.select === 'function') f.select();
}
async function regCopy(text, what) {
    try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') { await navigator.clipboard.writeText(text); regSetMessage('Copied ' + what); return true; }
    } catch (e) { /* denied: the fallback */ }
    try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta);
        if (typeof ta.select === 'function') ta.select();
        const ok = typeof document.execCommand === 'function' && document.execCommand('copy') === true;
        if (typeof ta.remove === 'function') ta.remove();
        if (ok) { regSetMessage('Copied ' + what); return true; }
    } catch (e) { /* no copy at all */ }
    _regCopyField(text);
    regSetMessage('Copy failed. The ' + what + ' is selected: press Ctrl/Cmd+C');
    return false;
}
// The link of the Studio for a form: the v2 link of the catalog for a main-group form; ?form=<file name> for a rotation form (task 306; the studio reads it through the gate of ui-open-file.js)
function regStudioHref(form) {
    if (!form) return null;
    if (form.kind === 'rotation') return 'index.html?form=' + encodeURIComponent(form.file);
    return catalogLinkV2({ grid: form.grid, lines: form.tokens });
}
function regShareLink(form) {
    const base = typeof location !== 'undefined' ? String(location.href || '').replace(/#.*$/, '') : 'gallery.html';
    return base + '#' + form.file;
}

// task 315: a text line in the selection bar (visible where the click was), announced once through #reg-live. It lives in the bar element: every rebuild of the bar
// (select, deselect, page or filter change, close) removes it. regSetMessage is NOT used, so the message line above stays as it was and nothing is announced twice.
function regBarNote(text) {
    const list = _regEl('reg-list'), bar = list && list.querySelector ? list.querySelector('div.reg-bar') : null, note = bar && bar.querySelector ? bar.querySelector('p.reg-bar-note') : null;
    if (!note) { regSetMessage(text); return; }
    note.textContent = text; note.hidden = false;
    if (typeof note.scrollIntoView === 'function') note.scrollIntoView({ block: 'nearest' });   // the bar can lie above or below the tile that was clicked: scroll only if the note is out of view
    regAnnounce(text);
}
function _regBarButton(text, fn) { const b = _regButton(text, {}); b.addEventListener('click', fn); return b; }
function regBuildBar(form) {
    const bar = document.createElement('div');
    bar.id = 'reg-bar'; bar.className = 'reg-bar';
    bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Selected form');
    const g = form.grid, net = _regNet(regNetSpec(g.shape, g.ordnung, g.lage));
    const fig = document.createElement('div');
    fig.className = 'reg-bar-tile';
    fig.innerHTML = regTileSVG(net, { file: form.file, key: form.lines[0].key, multi: true }, form.kind === 'rotation', undefined, 'rb');
    const info = document.createElement('div');
    info.className = 'reg-bar-info';
    const disp = document.createElement('div'); disp.className = 'reg-bar-display'; disp.textContent = form.display;
    const file = document.createElement('code'); file.className = 'reg-bar-file'; file.textContent = form.file;
    const cnt = document.createElement('div'); cnt.className = 'reg-bar-count'; cnt.textContent = form.lines.length + (form.lines.length === 1 ? ' orbit' : ' orbits');
    info.appendChild(disp); info.appendChild(file); info.appendChild(cnt);
    const acts = document.createElement('div');
    acts.className = 'reg-bar-actions';
    const href = regStudioHref(form);
    const a = document.createElement('a');
    a.className = 'reg-btn reg-link'; a.setAttribute('href', href); a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); a.textContent = 'Open in Studio';   // task 315: a new tab; a real link clicked by the user, so no popup blocker
    a.addEventListener('click', () => regRecentAdd(form.file, form.display));
    acts.appendChild(a);
    acts.appendChild(_regBarButton('Copy name', () => { regRecentAdd(form.file, form.display); regCopy(form.file, 'name'); }));
    acts.appendChild(_regBarButton('Copy link', () => { regRecentAdd(form.file, form.display); regCopy(regShareLink(form), 'link'); }));
    acts.appendChild(_regBarButton('Close', () => regSelClear(true)));
    const note = document.createElement('p'); note.className = 'reg-bar-note'; note.hidden = true;
    bar.appendChild(fig); bar.appendChild(info); bar.appendChild(acts); bar.appendChild(note);
    const cf = document.createElement('input'); cf.id = 'reg-bar-copy'; cf.className = 'reg-input reg-bar-copy'; cf.setAttribute('readonly', ''); cf.setAttribute('aria-label', 'Name to copy'); cf.hidden = true;
    bar.appendChild(cf);
    return bar;
}
// the bar sits in the grid of the last selected tile, right after the end of its row (the whole width)
function _regPlaceBar(bar) {
    const list = _regEl('reg-list');
    let tile = null;   // the last selected tile that is on this page (a selection can reach over pages)
    for (let i = _regSel.length - 1; i >= 0 && !tile; i--) tile = _regTileOf(_regSel[i].file);
    if (!tile || !tile.parentNode) { list.insertBefore(bar, list.firstChild || null); return; }
    const row = tile.parentNode, kids = Array.from(row.children).filter(c => c !== bar), ix = kids.indexOf(tile);
    let cols = kids.length;
    try { const t = getComputedStyle(row).gridTemplateColumns; if (t && t !== 'none') cols = Math.max(1, t.split(/\s+/).length); } catch (e) { /* no layout: the bar goes to the end of the bay */ }
    const end = Math.min(kids.length - 1, (Math.floor(ix / cols) + 1) * cols - 1);
    row.insertBefore(bar, kids[end + 1] || null);
}
function regSelRefresh(opened) {
    const list = _regEl('reg-list');
    if (!list) return;
    const old = list.querySelector('div.reg-bar'); if (old && typeof old.remove === 'function') old.remove();
    const sel = new Set(_regSel.map(o => o.file));
    for (const b of list.querySelectorAll('button.reg-tile')) _regPressed(b, sel.has(b.getAttribute('data-file')));
    const form = regSelForm();
    if (!form) { if (_regSel.length) regSetMessage('Could not build a name'); return; }
    _regPlaceBar(regBuildBar(form));
    if (opened && _regSel.length === 1) regRecentAdd(form.file, form.display);
}

function _regOnKey(e) {
    if (e.key === 'Escape' && _regSel.length) { if (typeof e.preventDefault === 'function') e.preventDefault(); regSelClear(true); }
}

function initRegister() {
    if (!_regEl('register-view')) return;
    _regBuildNav();
    _regBuildControls();
    _regBuildPager();
    _regBuildSuggest();
    regState.size = regSizeLoad();   // before the first render
    _regSyncSize();
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        for (const q of ['(min-width: 1024px)', '(min-width: 768px)']) { const m = window.matchMedia(q); if (m && m.addEventListener) m.addEventListener('change', () => regRender()); }
    }
    regRender();   // the start net only (4q1 is not the default of regState: see the start values above), never all 36
    const lst = _regEl('reg-list');
    if (lst) lst.addEventListener('keydown', _regOnKey);
    const sf = _regEl('reg-search');
    if (sf) sf.addEventListener('submit', ev => { ev.preventDefault(); const inp = _regEl('reg-search-input'); regSearch(inp ? inp.value : ''); });
    const act = _regEl('reg-msg-action');
    if (act) act.addEventListener('click', () => { if (_regAltFile) { const r = regLookup(_regAltFile); if (r.ok) { const o = regOpenForm(r.form); regSetMessage('Found ' + r.form.display + (o.over ? '. This form has ' + o.orbits + ' orbits; Combine builds up to ' + REG_SEL_MAX : '')); regRecentAdd(r.form.file, r.form.display); } } });
    _regRecent = regRecentLoad(); regRecentRender();
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('hashchange', () => { if (typeof showView === 'function') showView('register'); regOpenHash(); });
    regOpenHash();
}
