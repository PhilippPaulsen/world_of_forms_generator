/*
 * ui-session-open.js - task 269 (P3d-1): the READER for a session inside a PNG (the writer is export-meta.js, task 266). Pure: no DOM, no p5, no storage, no file name in any text.
 * It loads in the browser (classic script, AFTER core/session.js) and in Node (the tests load it into a vm context with the real core files).
 *
 *   sessionOpenRead(bytes, opts) -> Promise of
 *     { ok: true,  text, snapshot, flag }          text = the session JSON, snapshot = validateSession()'s normalised copy, flag = 0 (plain) or 1 (zlib)
 *   | { ok: false, code, detail [, parseCode, foundSchema] }
 *   bytes: a Uint8Array with the whole file. opts.name (optional): the file name, used ONLY to recognise a ".json" ending; it is never copied into a result.
 *   Never throws, never runs anything from the file: the text goes through JSON.parse only (inside parseSession of core/session.js).
 *
 * THE CALLER'S NEXT STEP (P3d-2, not here): planSessionRestore(result.snapshot, { canvasW, canvasH }) -> { ok, plan } | { ok: false, code: 'canvas-mismatch' | 'grid-mismatch' | 'plan-error', detail },
 *   then applySessionSnapshot(result.snapshot, plan.plan, window.sessionUi, opts). This file stops at the validated snapshot.
 *
 * ORDER OF THE CHECKS (each one stops with its own code; nothing is decoded before the one above it passed):
 *   1 size <= 64 MiB (also sessionOpenSizeOk(file.size) BEFORE the file is read)        'file-too-large'
 *   2 a JSON file (ending ".json", or the first character after a BOM / blanks is "{")  'json-file'
 *   3 the PNG signature                                                                  'not-png'
 *   4 every chunk head: length against the file, IHDR first, IEND last, no truncation   'chunk-corrupt'   (IDAT is never decoded; only the chosen chunk's CRC is checked)
 *   5 the FIRST iTXt "WorldOfForms.session" counts (also behind IDAT); none = 'no-session'
 *   6 the chosen chunk: CRC, layout (keyword NUL flag method language NUL translated NUL text), flag 0 or 1, method 0   'chunk-corrupt'
 *   7 flag 0: UTF-8 with fatal decoding. flag 1: DecompressionStream('deflate') (that is zlib), read piece by piece, cancelled as soon as more than
 *     SESSION_OPEN_MAX_BYTES_OUT (3 x SESSION_MAX_CHARS) bytes came out - a decompression bomb costs a few MiB, not the bomb's size   'session-too-large' / 'chunk-corrupt' / 'no-inflate'
 *   8 parseSession(text): too long, not JSON, invalid, foreign schema                    'session-too-large' / 'invalid' / 'foreign-schema'
 * Task 286 (P3d-3): a successful result also carries `view` and `warnings`. view = { timelineMs } from the FIRST iTXt "WorldOfForms.view" (flag 0, {"v":1,"timelineMs":n}), or null. A missing chunk is no
 *   failure (view null, no warning). An invalid one (CRC, layout, flag, not UTF-8, not JSON, v !== 1, timelineMs not finite, or outside 0..the sum of the loaded timeline's segment durations, or no timeline
 *   in the session) gives view null and the warning 'view-invalid' in `warnings`; it never stops the load and never changes the session result.
 * 'error' = anything unexpected (the detail is a short English reason, for the console, not for the person).
 * The codes are the rows of the error table of plan 268 (section 2); the texts (i18n) come with P3d-2.
 */
var SESSION_OPEN_KEY = 'WorldOfForms.session';
var SESSION_OPEN_VIEW_KEY = 'WorldOfForms.view';                                 // task 286 (P3d-3): the timeline position, an optional second chunk
var SESSION_OPEN_VIEW_MAX = 256;                                                 // a view chunk longer than this is not ours
var SESSION_OPEN_MAX_BYTES = 64 * 1024 * 1024;                                   // the largest file that is read at all
var SESSION_OPEN_MAX_BYTES_OUT = 3 * (typeof SESSION_MAX_CHARS === 'number' ? SESSION_MAX_CHARS : 2 * 1024 * 1024);   // UTF-8 needs up to 3 bytes per UTF-16 unit; parseSession checks the characters afterwards

function sessionOpenSizeOk(size) { return typeof size === 'number' && size >= 0 && size <= SESSION_OPEN_MAX_BYTES; }

function _soFail(code, detail, extra) { return Object.assign({ ok: false, code: code, detail: detail }, extra || {}); }
function _soU32(b, at) { return ((b[at] << 24) | (b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3]) >>> 0; }
function _soType(b, at) { return String.fromCharCode(b[at], b[at + 1], b[at + 2], b[at + 3]); }
var _SO_CRC = null;
function _soCrc32(b, from, to) {
    if (!_SO_CRC) {
        _SO_CRC = new Uint32Array(256);
        for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1); _SO_CRC[n] = c >>> 0; }
    }
    let crc = 0xffffffff;
    for (let i = from; i < to; i++) crc = _SO_CRC[(crc ^ b[i]) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
}
var _SO_SIG = [137, 80, 78, 71, 13, 10, 26, 10];

// The chunk heads of the whole file -> { ok: true, chunk: { at, length } | null } | the failure. `chunk` = the first iTXt with our keyword (at = the offset of its length field).
function _soScan(b) {
    let p = 8, first = true, sawEnd = false, chosen = null, view = null;
    const key = SESSION_OPEN_KEY, vkey = SESSION_OPEN_VIEW_KEY;
    while (p < b.length) {
        if (p + 12 > b.length) return _soFail('chunk-corrupt', 'truncated chunk head at ' + p);
        const length = _soU32(b, p), type = _soType(b, p + 4);
        if (p + 12 + length > b.length) return _soFail('chunk-corrupt', 'chunk ' + type + ' runs past the end of the file');
        if (first && type !== 'IHDR') return _soFail('chunk-corrupt', 'IHDR is not the first chunk');
        first = false;
        if (type === 'iTXt' && chosen === null && length > key.length) {
            let same = b[p + 8 + key.length] === 0;
            for (let i = 0; same && i < key.length; i++) if (b[p + 8 + i] !== key.charCodeAt(i)) same = false;
            if (same) chosen = { at: p, length: length };
        }
        if (type === 'iTXt' && view === null && length > vkey.length) {
            let sameV = b[p + 8 + vkey.length] === 0;
            for (let i = 0; sameV && i < vkey.length; i++) if (b[p + 8 + i] !== vkey.charCodeAt(i)) sameV = false;
            if (sameV) view = { at: p, length: length };
        }
        p += 12 + length;
        if (type === 'IEND') { sawEnd = true; break; }   // bytes behind IEND are ignored
    }
    if (!sawEnd) return _soFail('chunk-corrupt', 'no IEND (the file is cut off)');
    return { ok: true, chunk: chosen, view: view };
}

// task 286: the view chunk -> { timelineMs } or null (invalid). `view` = { at, length } from _soScan, `timeline` = the loaded snapshot's timeline (or null). Never throws.
function _soReadView(b, view, timeline) {
    try {
        const at = view.at, len = view.length, data = at + 8, end = data + len;
        if (len > SESSION_OPEN_VIEW_MAX) return null;
        if (_soCrc32(b, at + 4, end) !== _soU32(b, end)) return null;
        let p = data + SESSION_OPEN_VIEW_KEY.length + 1;
        if (p + 2 > end) return null;
        const flag = b[p], method = b[p + 1];
        p += 2;
        if (flag !== 0 || method !== 0) return null;
        for (let k = 0; k < 2; k++) {
            while (p < end && b[p] !== 0) p++;
            if (p >= end) return null;
            p++;
        }
        const o = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(b.subarray(p, end)));
        if (!o || typeof o !== 'object' || Array.isArray(o) || o.v !== 1 || typeof o.timelineMs !== 'number' || !isFinite(o.timelineMs)) return null;
        if (!timeline || !Array.isArray(timeline.segmentDurationsMs)) return null;
        const total = timeline.segmentDurationsMs.reduce(function (x, y) { return x + y; }, 0);
        if (!(o.timelineMs >= 0 && o.timelineMs <= total)) return null;
        return { timelineMs: o.timelineMs };
    } catch (e) { return null; }
}

// zlib stream -> Uint8Array, or a failure; stops reading when more than `cap` bytes came out
async function _soInflate(payload, cap) {
    const ds = new DecompressionStream('deflate');
    const writer = ds.writable.getWriter(), reader = ds.readable.getReader();
    const feed = (async function () { try { await writer.write(payload); await writer.close(); } catch (e) { /* the reader sees the failure */ } })();
    const pieces = [];
    let total = 0;
    try {
        for (;;) {
            const r = await reader.read();
            if (r.done) break;
            total += r.value.length;
            if (total > cap) {
                try { await reader.cancel(); } catch (e) { /* already going away */ }
                return _soFail('session-too-large', 'more than ' + cap + ' bytes after inflating');
            }
            pieces.push(r.value);
        }
    } catch (e) {
        return _soFail('chunk-corrupt', 'the zlib data cannot be inflated');
    }
    await feed;
    const out = new Uint8Array(total);
    let at = 0;
    for (const piece of pieces) { out.set(piece, at); at += piece.length; }
    return { ok: true, bytes: out };
}

async function sessionOpenRead(bytes, opts) {
    try {
        if (!bytes || typeof bytes.length !== 'number' || typeof bytes.subarray !== 'function') return _soFail('error', 'the bytes are not a Uint8Array');   // no instanceof: a vm context has its own Uint8Array
        const o = opts || {};
        if (bytes.length > SESSION_OPEN_MAX_BYTES || (typeof o.size === 'number' && o.size > SESSION_OPEN_MAX_BYTES)) return _soFail('file-too-large', 'larger than ' + SESSION_OPEN_MAX_BYTES + ' bytes');
        // a JSON file: the ending says so, or the first character that is not a BOM or a blank is "{"
        let lead = 0;
        if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) lead = 3;
        while (lead < bytes.length && (bytes[lead] === 0x20 || bytes[lead] === 0x09 || bytes[lead] === 0x0a || bytes[lead] === 0x0d)) lead++;
        if ((typeof o.name === 'string' && /\.json$/i.test(o.name)) || bytes[lead] === 0x7b) return _soFail('json-file', 'a JSON file, not a PNG');
        if (bytes.length < 33 || !_SO_SIG.every(function (v, i) { return bytes[i] === v; })) return _soFail('not-png', 'no PNG signature');
        const scan = _soScan(bytes);
        if (!scan.ok) return scan;
        if (!scan.chunk) return _soFail('no-session', 'the PNG has no ' + SESSION_OPEN_KEY + ' chunk');

        // the chosen chunk: CRC over type + data, then the iTXt layout
        const at = scan.chunk.at, len = scan.chunk.length, data = at + 8, end = data + len;
        if (_soCrc32(bytes, at + 4, end) !== _soU32(bytes, end)) return _soFail('chunk-corrupt', 'CRC of the session chunk does not match');
        let p = data + SESSION_OPEN_KEY.length + 1;                      // behind the keyword and its NUL
        if (p + 2 > end) return _soFail('chunk-corrupt', 'the iTXt head is cut off');
        const flag = bytes[p], method = bytes[p + 1];
        p += 2;
        if (flag !== 0 && flag !== 1) return _soFail('chunk-corrupt', 'compression flag ' + flag + ' is neither 0 nor 1');
        if (method !== 0) return _soFail('chunk-corrupt', 'compression method ' + method + ' is not 0');
        for (let k = 0; k < 2; k++) {                                    // language tag, translated keyword: each ends with a NUL
            while (p < end && bytes[p] !== 0) p++;
            if (p >= end) return _soFail('chunk-corrupt', 'the iTXt head has no end');
            p++;
        }
        const payload = bytes.subarray(p, end);
        if (payload.length > SESSION_OPEN_MAX_BYTES_OUT) return _soFail('session-too-large', 'the chunk holds more than ' + SESSION_OPEN_MAX_BYTES_OUT + ' bytes');

        let raw = payload;
        if (flag === 1) {
            if (typeof DecompressionStream === 'undefined') return _soFail('no-inflate', 'this browser has no DecompressionStream');
            const z = await _soInflate(payload, SESSION_OPEN_MAX_BYTES_OUT);
            if (!z.ok) return z;
            raw = z.bytes;
        }
        let text;
        try { text = new TextDecoder('utf-8', { fatal: true }).decode(raw); } catch (e) { return _soFail('chunk-corrupt', 'the session text is not valid UTF-8'); }

        if (typeof parseSession !== 'function') return _soFail('error', 'core/session.js is not loaded');
        const parsed = parseSession(text);
        if (parsed.ok) {
            let view = null;
            const warnings = [];
            if (scan.view) { view = _soReadView(bytes, scan.view, parsed.snapshot.timeline); if (!view) warnings.push('view-invalid'); }
            return { ok: true, text: text, snapshot: parsed.snapshot, flag: flag, view: view, warnings: warnings };
        }
        if (parsed.code === 'too-large') return _soFail('session-too-large', parsed.detail, { parseCode: parsed.code });
        if (parsed.code === 'schema-version' || parsed.code === 'trail-key-version') {
            let found = null;   // only on this path: the number the file carries, so the caller can say "newer" or "older"
            try { const s = JSON.parse(text); found = parsed.code === 'schema-version' ? s.schema : s.trailKeys; } catch (e) { found = null; }
            return _soFail('foreign-schema', parsed.detail, { parseCode: parsed.code, foundSchema: typeof found === 'number' ? found : null });
        }
        return _soFail('invalid', parsed.detail, { parseCode: parsed.code });   // empty, not-json, not-an-object, invalid
    } catch (e) {
        return _soFail('error', e && e.message ? String(e.message).slice(0, 200) : 'unexpected failure');
    }
}
