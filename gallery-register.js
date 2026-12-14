/**
 * gallery-register.js - Task 303 (P1b): the DATA part of the register view of the gallery. No DOM, no p5, no state: only reads of the public signature core
 * (core/signature.js: sigFormFromKeys, sigFormFromRotationLines, sigMirrorForm, sigParseFile) and of getLineKeyTable (core/orbits.js).
 * NOT loaded by gallery.html yet (plan: Berichte-Truchet/301-pfad-a-plan.md, sections 2, 3, 5). Plain top-level functions like gallery-render.js; the globals of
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
