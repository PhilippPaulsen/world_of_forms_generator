/**
 * core/signature.js
 * Task 256 (P1 of plan 255): the signature core. Pure and p5-free; loaded by index.html and gallery.html (after core/catalog.js); tools and tests load it into a vm or require it.
 * It reads the globals of core/forms.js, core/symmetry.js, core/orbits.js and core/catalog.js (load them first), like core/catalog.js does.
 *
 * Form part of a name (net, group, line keys):
 *   display  "3q1/4* 21a+32g"   = formatGridName of core/orbits.js (the pure rotation: gridRotationNameFor, digits in the direction of travel)
 *   file     "3q1_4s_21a_32g"   = head, group, tokens; only [0-9a-z._-]; the token rule of the catalog paths (catalogSegmentV2: "~" written "-", joined by "_")
 *            "*" of the net letter and of the group becomes "s" (the star), the pure rotation group is "r" (3r, 4r, 6r)
 *            rotation tokens: the capital partner is dropped (an achiral orbit is written 32a), the underscore of 5_5i is written "u" (5u5i)
 * Two kinds of form: "main" (the whole main group: a key names the orbit of a line under rotations AND reflections) and "rotation" (a pure rotation form: a chiral
 * line and its mirror image are TWO forms, 52a and 25a; an achiral one is its own mirror image).
 * Fingerprint: for straight lines every line is cut at every node it passes, the set of elementary segments is normalised, sorted and hashed (SHA-256, own
 * implementation, no crypto dependency); for curved lines the key names stand in for the cut. Check value: 6 hex characters over a canonical string handed in.
 * Nothing here writes into a session or an export (K-1).
 */

const SIG_FP_HEX = 20, SIG_CHECK_HEX = 6;
const SIG_FILE_NET = Object.freeze({ triangle: 'd', square: 'q', hex: 's' });
const SIG_FILE_RE = /^[0-9a-z._-]+$/;

// ---------------------------------------------------------------- SHA-256 (hex of the UTF-8 bytes of a string)
function sigSha256Hex(str) {
    const bytes = [];
    for (const ch of String(str)) {
        let c = ch.codePointAt(0);
        if (c < 0x80) bytes.push(c);
        else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 63));
        else if (c < 0x10000) bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
        else bytes.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    const K = [], H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    for (let n = 2, found = 0; found < 64; n++) {
        let prime = true;
        for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }
        if (prime) { K.push(Math.floor((Math.cbrt(n) % 1) * 4294967296) >>> 0); found++; }
    }
    const len = bytes.length;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    const hi = Math.floor(len / 536870912), lo = (len << 3) >>> 0;
    bytes.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255, (lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n)), w = new Array(64);
    for (let off = 0; off < bytes.length; off += 64) {
        for (let i = 0; i < 16; i++) w[i] = ((bytes[off + 4 * i] << 24) | (bytes[off + 4 * i + 1] << 16) | (bytes[off + 4 * i + 2] << 8) | bytes[off + 4 * i + 3]) >>> 0;
        for (let i = 16; i < 64; i++) {
            const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
            w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
        }
        let [a, b, c, d, e, f, g, h] = H;
        for (let i = 0; i < 64; i++) {
            const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25), ch = (e & f) ^ (~e & g), t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
            const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22), mj = (a & b) ^ (a & c) ^ (b & c), t2 = (S0 + mj) >>> 0;
            h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
        }
        H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
        H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    return H.map(x => x.toString(16).padStart(8, '0')).join('');
}

// check value: SIG_CHECK_HEX hex characters over a canonical string that the caller hands in (design marks and the whole state follow in P5)
function sigCheckValue(canonical) {
    if (typeof canonical !== 'string') return null;
    return sigSha256Hex(canonical).slice(0, SIG_CHECK_HEX);
}

// ---------------------------------------------------------------- the pure rotation: tokens of both handednesses of every orbit (cached per grid)
// byFile: file token -> { key, h, pair, ascii }; byKeyH: "token|h" -> the same record. h: 0 achiral (its own mirror image), +1 / -1 the two handednesses of a chiral orbit.
const _SIG_ROT = new Map();
function _sigRotFileToken(ascii) { return ascii.replace(/[A-N]/g, '').replace(/_/g, 'u'); }
function _sigGridKey(g) { return g.shape + '|' + g.ordnung + '|' + g.lage; }
function _sigRotTable(grid) {
    const ck = _sigGridKey(grid);
    if (_SIG_ROT.has(ck)) return _SIG_ROT.get(ck);
    const table = getLineKeyTable(grid), byFile = new Map(), byKeyH = new Map(), collisions = [], anomalies = [];
    const add = (e, h, pair) => {
        const r = gridRotationNameFor(grid, [pair], 'rotation6');
        if (!r || r.tokens.length !== 1 || r.tokens[0].h !== h) { anomalies.push(e.token + '|' + h); return; }
        const rec = { key: e.key, h, pair, ascii: r.tokens[0].token, entry: e }, file = _sigRotFileToken(rec.ascii);
        if (byFile.has(file)) collisions.push(file); else byFile.set(file, rec);
        byKeyH.set(e.token + '|' + h, rec);
    };
    for (const e of table.entries) {
        if (e.spiegelgleich) { add(e, 0, e.pairs[0]); continue; }
        let pos = null, neg = null;
        for (const p of e.pairs) {
            const h = rotationHandedness(grid.shape, table._pts.get(p[0]), table._pts.get(p[1]), table._zahl.get(p[0]), table._zahl.get(p[1]));
            if (h > 0 && !pos) pos = p; else if (h < 0 && !neg) neg = p;
            if (pos && neg) break;
        }
        if (!pos || !neg) { anomalies.push(e.token + '|chiral'); continue; }
        add(e, 1, pos); add(e, -1, neg);
    }
    const rt = { table, byFile, byKeyH, collisions, anomalies };
    _SIG_ROT.set(ck, rt);
    return rt;
}
// the numbers of a grid: keys (orbits under the main group), achiral ones, chiral ones, the single-line forms of the pure rotation (2 per chiral key, 1 per achiral key), the mirror pairs among them
function sigFormCounts(grid) {
    const rt = _sigRotTable(grid), n = rt.table.entries.length, a = rt.table.entries.filter(e => e.spiegelgleich).length;
    return { keys: n, achiral: a, chiral: n - a, rotationForms: rt.byFile.size, mirrorPairs: n - a, selfMirror: a };
}

// ---------------------------------------------------------------- forms
function _sigGridOk(grid) {
    return !!grid && Object.prototype.hasOwnProperty.call(SIG_FILE_NET, grid.shape) && gridCodeFor(grid) !== null && validateGridSpec(grid, { beyondCeiling: true }).ok;
}
function _sigGroupFile(grid, rotation) { return mainGroupSpec(grid.shape).name.replace('*', rotation ? 'r' : 's'); }
function _sigHeadFile(grid) { return grid.ordnung + SIG_FILE_NET[grid.shape] + grid.lage; }
function _sigFileOf(grid, rotation, fileTokens) { return [_sigHeadFile(grid), _sigGroupFile(grid, rotation)].concat(catalogSegmentV2(fileTokens).split('_')).join('_'); }
function _sigMakeForm(rotation, grid, lines, display) {
    const g = { shape: grid.shape, ordnung: grid.ordnung, lage: grid.lage };
    const tokens = lines.map(l => l.token), fileTokens = rotation ? lines.map(l => _sigRotFileToken(l.token)) : tokens;
    return { kind: rotation ? 'rotation' : 'main', grid: g, group: _sigGroupFile(g, rotation), lines, tokens, display, file: _sigFileOf(g, rotation, fileTokens) };
}

// the main-group form of a grid and its line keys (any order, duplicates kept); null for an invalid grid or key
function sigFormFromKeys(grid, keys) {
    if (!_sigGridOk(grid)) return null;
    const display = formatGridName(grid, keys);
    if (!display) return null;
    const sorted = keys.slice().sort(compareLineKeys);
    return _sigMakeForm(false, grid, sorted.map(k => ({ key: Object.assign({}, k), h: 0, token: formatLineKey(k) })), display);
}
// a pure rotation form: lines [{ key, h }] (h = +1 / -1 for a chiral key, 0 or absent for an achiral one); null when a key does not exist or h is wrong for it
function sigFormFromRotationLines(grid, lines) {
    if (!_sigGridOk(grid) || !Array.isArray(lines) || lines.length === 0) return null;
    try {
        const rt = _sigRotTable(grid), conns = [];
        for (const l of lines) {
            const e = _sigValidKeyEntry(rt.table, l && l.key);
            if (!e) return null;
            const rec = rt.byKeyH.get(e.token + '|' + (e.spiegelgleich ? 0 : l.h));
            if (!rec) return null;
            conns.push(rec.pair);
        }
        const r = gridRotationNameFor(grid, conns, 'rotation6');
        if (!r) return null;
        return _sigMakeForm(true, grid, r.tokens.map(t => ({ key: Object.assign({}, t.key), h: t.h, token: t.token })), r.ascii);
    } catch (e) { return null; }
}
function _sigValidKeyEntry(table, key) {
    const tok = key ? formatLineKey(key) : null;
    return tok ? table.byToken.get(tok) || null : null;
}
// from a sheet: spec, connections ([idA, idB] pairs of the lattice), symmetryMode. The whole main group gives a main form, the pure rotation a rotation form,
// every other mode (reduced symmetry, P4), a free end or a pair that is no lattice pair gives null.
function sigFormFromConnections(spec, connections, symmetryMode) {
    try {
        if (!_sigGridOk(spec) || !Array.isArray(connections) || connections.length === 0) return null;
        if (isMainGroupMode(spec.shape, symmetryMode)) {
            const table = getLineKeyTable(spec), keys = connections.map(c => (Array.isArray(c) && c.length === 2 ? lineKeyForPair(table, c[0], c[1]) : null));
            return keys.every(k => k) ? sigFormFromKeys(spec, keys) : null;
        }
        if (isRotationMode(spec.shape, symmetryMode)) {
            const r = gridRotationNameFor(spec, connections, symmetryMode);
            return r ? sigFormFromRotationLines(spec, r.tokens.map(t => ({ key: t.key, h: t.h }))) : null;
        }
        return null;
    } catch (e) { return null; }
}

// the file name (without an extension) of a form
function sigFileName(form) { return form ? form.file : null; }

// file name -> { ok: true, form, grid, kind, keys, connections } | { ok: false, reason }. Strict: only the canonical spelling is accepted (tokens exist in the grid's table, sorted
// numerically, nothing else), so a hand-changed name is refused rather than repaired. connections: one representative pair per token, the same as the transport v2 gives.
function _sigParseCore(name) {
    const bad = reason => ({ ok: false, reason });
    try {
        if (typeof name !== 'string' || name.length === 0) return bad('not a string');
        if (!SIG_FILE_RE.test(name)) return bad('characters outside [0-9a-z._-]');
        const parts = name.split('_');
        if (parts.length < 3) return bad('head, group and at least one token expected');
        const hm = /^([1-9]\d*)([dqs])([12])$/.exec(parts[0]);
        if (!hm) return bad('head');
        const shape = hm[2] === 'd' ? 'triangle' : hm[2] === 'q' ? 'square' : 'hex', grid = { shape, ordnung: +hm[1], lage: +hm[3] };
        if (!_sigGridOk(grid)) return bad('grid');
        const gm = /^([346])([sr])$/.exec(parts[1]);
        if (!gm || mainGroupSpec(shape).name !== gm[1] + '*') return bad('group');
        const rotation = gm[2] === 'r', fileTokens = catalogTokensOfSegmentV2(parts.slice(2).join('_'));
        let form, connections;
        if (!rotation) {
            const display = grid.ordnung + (shape === 'hex' ? '*' : SIG_FILE_NET[shape]) + grid.lage + '/' + gm[1] + '* ' + fileTokens.join('+');
            const p = parseGridName(display);
            if (!p) return bad('a token does not exist in this grid or the order is not canonical');
            form = sigFormFromKeys(p.grid, p.keys);
            connections = transportConnectionsV2({ spec: p.grid, shape, keys: p.keys });
        } else {
            const rt = _sigRotTable(grid), lines = [];
            for (const ft of fileTokens) { const rec = rt.byFile.get(ft); if (!rec) return bad('rotation token ' + ft + ' does not exist in this grid'); lines.push({ key: rec.key, h: rec.h }); }
            form = sigFormFromRotationLines(grid, lines);
            connections = form ? form.lines.map(l => rt.byKeyH.get(l.token ? rt.table.byToken.get(formatLineKey(l.key)).token + '|' + l.h : '').pair) : null;
        }
        if (!form || form.file !== name) return bad('not the canonical spelling');
        return { ok: true, form, grid: form.grid, kind: form.kind, keys: form.lines.map(l => l.key), connections };
    } catch (e) { return bad('unexpected failure (' + (e && e.message) + ')'); }
}

// Task 259 (P2): the stem for a file name. A form whose file name ends in "-" (a bar token last) would lose that bar in exportFileBase (trailing "-" is stripped), so it gets the
// tail "_x" + the check value (6 hex) of the file name; every other form is its own stem. The tail is a check over the FORM only (P2); P5 defines the one over the whole state.
const SIG_STEM_MAX = 60;   // exportFileBase keeps 60 characters
function sigStemOf(form) {
    if (!form) return null;
    return form.file.endsWith('-') ? form.file + '_x' + sigCheckValue(form.file) : form.file;
}
// file name or stem -> as _sigParseCore, plus the optional check tail: { ok, form, grid, kind, keys, connections, stem }
function sigParseFile(name) {
    const m = typeof name === 'string' ? /^(.*-)_x([0-9a-f]{6})$/.exec(name) : null;
    if (m) {
        if (sigCheckValue(m[1]) !== m[2]) return { ok: false, reason: 'check value does not match' };
        const r = _sigParseCore(m[1]);
        return r.ok ? Object.assign(r, { stem: name }) : r;
    }
    const r = _sigParseCore(name);
    return r.ok ? Object.assign(r, { stem: sigStemOf(r.form) === name ? name : null }) : r;
}

// ---------------------------------------------------------------- mirror image
// the handedness of the mirror image: a chiral line becomes its mirror line, an achiral one stays (SIG_MIRROR_STEP: the step the tests sabotage)
const _sigFlipHandedness = h => (h === 0 ? 0 : -h);   // SIG_MIRROR_STEP
// The mirror image of a form. The main group already contains the reflections, so a main form is its own mirror image. A rotation form swaps the digits of every chiral
// token (gridRotationNameFor: 52a <-> 25a, 5_5i <-> 55i); an achiral token stays. null for null.
function sigMirrorForm(form) {
    if (!form) return null;
    if (form.kind !== 'rotation') return form;
    return sigFormFromRotationLines(form.grid, form.lines.map(l => ({ key: l.key, h: _sigFlipHandedness(l.h) })));
}
function _sigAsForm(x) { return typeof x === 'string' ? ((r) => (r.ok ? r.form : null))(sigParseFile(x)) : x || null; }
// the file name of the mirror image of a file name (null when the name does not parse)
function sigMirrorFile(file) { const m = sigMirrorForm(_sigAsForm(file)); return m ? m.file : null; }
// true when the two names (file names or forms) are the two members of a mirror pair: different forms, each the mirror image of the other
function sigIsMirrorPair(a, b) {
    const fa = _sigAsForm(a), fb = _sigAsForm(b);
    if (!fa || !fb || fa.file === fb.file) return false;
    const ma = sigMirrorForm(fa), mb = sigMirrorForm(fb);
    return !!ma && !!mb && ma.file === fb.file && mb.file === fa.file;
}
// a form that is its own mirror image has itself as its partner
function sigIsSelfMirror(a) { const f = _sigAsForm(a), m = sigMirrorForm(f); return !!f && !!m && m.file === f.file; }

// ---------------------------------------------------------------- fingerprint
const _SIG_PT = v => Math.round(v * 1e6) + '';
function _sigPtStr(p) { return _SIG_PT(p.x) + ',' + _SIG_PT(p.y); }
// the nodes strictly between a and b on the straight line a-b, ordered from a to b
function _sigBetween(a, b, nodes) {
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy, len = Math.sqrt(l2), out = [];
    for (const p of nodes) {
        const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2;
        if (t <= 1e-9 || t >= 1 - 1e-9) continue;
        if (Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / len < 1e-6) out.push({ t, p });
    }
    return out.sort((u, v) => u.t - v.t).map(o => o.p);
}
// the pairs of node ids a line of the form draws: the whole orbit of the key (main) or only the orbit of its handedness (rotation)
function _sigLinePairs(form, line) {
    const table = form.kind === 'rotation' ? _sigRotTable(form.grid).table : getLineKeyTable(form.grid), e = table.byToken.get(formatLineKey(line.key));
    if (!e) return [];
    if (form.kind !== 'rotation' || line.h === 0) return e.pairs;
    return e.pairs.filter(p => rotationHandedness(form.grid.shape, table._pts.get(p[0]), table._pts.get(p[1]), table._zahl.get(p[0]), table._zahl.get(p[1])) === line.h);
}
// the elementary segments of a straight form as node-id pairs, each once: every line cut at every lattice node it passes. -> [[idA, idB], ...] (idA < idB)
function sigElementaryPairs(form) {
    const table = getLineKeyTable(form.grid), nodes = [...table._pts.values()], ids = new Map([...table._pts.entries()].map(([id, p]) => [p, id]));
    const seen = new Map(), done = new Set();
    for (const line of form.lines) {
        const tk = line.token + '|' + line.h;
        if (done.has(tk)) continue;
        done.add(tk);
        for (const [ia, ib] of _sigLinePairs(form, line)) {
            const a = table._pts.get(ia), b = table._pts.get(ib), chain = [a].concat(_sigBetween(a, b, nodes), [b]);
            for (let i = 0; i + 1 < chain.length; i++) {
                const u = ids.get(chain[i]), v = ids.get(chain[i + 1]), lo = Math.min(u, v), hi = Math.max(u, v);
                seen.set(lo + ',' + hi, [lo, hi]);
            }
        }
    }
    return [...seen.values()];
}
// the elementary segments of a straight form as sorted strings "x1,y1>x2,y2" (coordinates in mesh edges times 1e6, rounded, the lesser end first)
function sigElementarySegments(form) {
    const table = getLineKeyTable(form.grid), out = [];
    for (const [u, v] of sigElementaryPairs(form)) {
        const a = _sigPtStr(table._pts.get(u)), b = _sigPtStr(table._pts.get(v));
        out.push(a < b ? a + '>' + b : b + '>' + a);
    }
    return out.sort();
}
function _sigStable(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(_sigStable).join(',') + ']';
    return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + _sigStable(v[k])).join(',') + '}';
}
// opts.curve: the curveType of the sheet ({ kind: 'straight' } or absent = straight lines; any other kind is curved and is named by its keys, not cut)
// -> { fingerprint (SIG_FP_HEX hex), mode: 'cut' | 'named', canonical }
function sigFingerprint(form, opts) {
    if (!form) return null;
    const curve = opts && opts.curve, curved = !!curve && curve.kind !== undefined && curve.kind !== 'straight';
    const code = gridCodeFor(form.grid) + (form.kind === 'rotation' ? 'r' : 's');
    let canonical, mode;
    if (!curved) { canonical = 'S1|' + code + '|' + sigElementarySegments(form).join(';'); mode = 'cut'; }
    else {
        const names = [...new Set(form.lines.map(l => l.token))].sort();
        canonical = 'C1|' + _sigStable(curve) + '|' + code + '|' + names.join('+'); mode = 'named';
    }
    return { fingerprint: sigSha256Hex(canonical).slice(0, SIG_FP_HEX), mode, canonical };
}
// the pair value of a form and its mirror image: the smaller of the two fingerprints (strings), the same for both members; self: the form is its own partner
function sigPairValue(form, opts) {
    const m = sigMirrorForm(form), f = sigFingerprint(form, opts), g = sigFingerprint(m, opts);
    if (!f || !g) return null;
    return { value: f.fingerprint < g.fingerprint ? f.fingerprint : g.fingerprint, self: m.file === form.file, partner: m.file, own: f.fingerprint, partnerFingerprint: g.fingerprint };
}
// the same picture in its fully cut spelling: every elementary segment as its own line (duplicates gone). Same fingerprint as the form; null for a form that cannot be cut.
function sigDecomposedForm(form) {
    if (!form) return null;
    const table = getLineKeyTable(form.grid), keys = [], rot = form.kind === 'rotation', lines = [], seen = new Set();
    for (const [u, v] of sigElementaryPairs(form)) {
        const k = lineKeyForPair(table, u, v);
        if (!k) return null;
        let h = 0;
        if (rot) {
            const e = table.byToken.get(formatLineKey(k));
            h = e.spiegelgleich ? 0 : rotationHandedness(form.grid.shape, table._pts.get(u), table._pts.get(v), table._zahl.get(u), table._zahl.get(v));
        }
        const id = formatLineKey(k) + '|' + h;
        if (seen.has(id)) continue;
        seen.add(id);
        keys.push(k); lines.push({ key: k, h });
    }
    return rot ? sigFormFromRotationLines(form.grid, lines) : sigFormFromKeys(form.grid, keys);
}

if (typeof module !== 'undefined') module.exports = { sigSha256Hex, sigCheckValue, sigFormCounts, sigFormFromKeys, sigFormFromRotationLines, sigFormFromConnections, sigFileName, sigStemOf, sigParseFile, sigMirrorForm, sigMirrorFile, sigIsMirrorPair, sigIsSelfMirror, sigElementaryPairs, sigElementarySegments, sigFingerprint, sigPairValue, sigDecomposedForm };
