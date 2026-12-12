/*
 * export-meta.js - task 240: a short note on the origin of the PNG and SVG files of the Download dialog. It has no legal effect and can be switched off.
 *   - The note: the source, the link to the website and "free to use", in German and English, one line per field. No personal data, no time stamp.
 *   - SVG: one <metadata> block (Dublin Core in RDF; the namespaces are declared inside it, so the attributes of <svg> stay as they are), right after the <svg> line or,
 *     when there is one, after the <title> line. Nothing else of the file changes.
 *   - PNG: three tEXt chunks (Software, URL, Comment; pure ASCII) right after IHDR, CRC32 computed here. No new dependency.
 *   - The switch #export-meta in the Download dialog (default on, not saved in the session). Off = exportPNG() / exportSVG() of core/export.js exactly as before.
 * core/export.js and sketch.js stay untouched (both are pinned by tests): this file wraps the two globals exportPNG / exportSVG, which the dialog buttons call by name.
 * Task 263 (P3a, P3b): with meta.xmp the note is ALSO written as XMP (what Illustrator and Photoshop show under File Info): SVG: <x:xmpmeta> around the same rdf:RDF; PNG: one iTXt chunk
 *   "XML:com.adobe.xmp" (uncompressed, in an xpacket) after the tEXt chunks. dc:title (display form) and dc:identifier (file form) of the signature (ui-export.js exportSignatureNow) are added when the
 *   pattern has a name. WITHOUT meta.xmp exportMetaSvgBlock() and exportMetaPng() give the same bytes as before. The JSON export is wrapped like the two others: meta.signature, meta.truchet and
 *   meta.provenance are ADDED to buildExportData() (core/export.js stays untouched; buildExportData(null) and output-pins.json do not change); same switch, same default.
 * Task 266 (P3c): the PNG can ALSO carry the whole session: one iTXt chunk "WorldOfForms.session" (zlib, flag 1; flag 0 when CompressionStream is missing) after the XMP chunk. The text is
 *   serializeSession(buildSessionSnapshot(state, 0)) of core/session.js (savedAt 0, no exportName; no second serializer), read from the state AT THE CLICK, before the asynchronous part. The switch
 *   #export-session (default off, not saved, only counted while the interface mode is not 'simple') is independent of #export-meta; both off = the old exportPNG(). Over SESSION_MAX_CHARS or on
 *   any error the PNG is written without it and #export-session-note says so. SVG and JSON are not touched.
 * Task 286 (P3d-3): with the session chunk AND a timeline the PNG carries a second, tiny iTXt chunk "WorldOfForms.view" (flag 0): {"v":1,"timelineMs":n}, n = timeline.elapsedMs read at the click (the picture
 *   shows that frame, the session itself stores the timeline stopped at 0). It sits right behind the session chunk. No timeline, switch off or no session chunk = the bytes of before. The reader is ui-session-open.js.
 * The animation export (PNG / SVG sequences) is not covered. Loaded after core/export.js and ui-export.js; the pure part also loads in Node (tools/ui/test-export-meta.js).
 */
var exportEmbedMeta = typeof exportEmbedMeta === 'boolean' ? exportEmbedMeta : true;   // var, not let: tests load this file more than once into one context (a second load keeps the switch)
var EXPORT_META = {
    source: 'Die Welt der Formen / world_of_forms_generator',
    url: 'https://www.die-welt-der-formen.de',
    note: 'Frei verwendbar, auch kommerziell. Namensnennung willkommen. / Free to use, also commercially. Credit welcome.',
};

function _exportMetaXml(text) {
    return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}
// the rdf:RDF element, lines indented by `ind` (the old block: four spaces). title / identifier (XMP variant only) come first.
function _exportMetaRdf(m, ind, xmp) {
    const x = xmp && m.xmp;
    return ind + '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:dc="http://purl.org/dc/elements/1.1/">\n'
        + ind + '  <rdf:Description rdf:about="">\n'
        + (x && typeof m.title === 'string' && m.title ? ind + '    <dc:title><rdf:Alt><rdf:li xml:lang="x-default">' + _exportMetaXml(m.title) + '</rdf:li></rdf:Alt></dc:title>\n' : '')
        + (x && typeof m.identifier === 'string' && m.identifier ? ind + '    <dc:identifier>' + _exportMetaXml(m.identifier) + '</dc:identifier>\n' : '')
        + ind + '    <dc:source>' + _exportMetaXml(m.source) + '</dc:source>\n'
        + ind + '    <dc:relation>' + _exportMetaXml(m.url) + '</dc:relation>\n'
        + ind + '    <dc:description>' + _exportMetaXml(m.note) + '</dc:description>\n'
        + ind + '  </rdf:Description>\n'
        + ind + '</rdf:RDF>\n';
}
// the <metadata> block as it is inserted (two spaces of indent, like the other children of <svg>). With meta.xmp the RDF sits inside <x:xmpmeta> (task 263).
function exportMetaSvgBlock(meta) {
    const m = meta || EXPORT_META;
    if (m.xmp) return '  <metadata>\n    <x:xmpmeta xmlns:x="adobe:ns:meta/">\n' + _exportMetaRdf(m, '      ', true) + '    </x:xmpmeta>\n  </metadata>\n';
    return '  <metadata>\n' + _exportMetaRdf(m, '    ', false) + '  </metadata>\n';
}
// svg: the string of generateSVGString(). Returns it with the block inserted; a string that does not start with an <svg ...> line comes back unchanged.
function exportMetaSvg(svg, meta) {
    if (typeof svg !== 'string') return svg;
    const m = /^<svg [^\n]*>\n(  <title>[^\n]*<\/title>\n)?/.exec(svg);
    if (!m) return svg;
    return svg.slice(0, m[0].length) + exportMetaSvgBlock(meta) + svg.slice(m[0].length);
}

var _EXPORT_META_CRC = null;
function exportMetaCrc32(bytes) {
    if (!_EXPORT_META_CRC) {
        _EXPORT_META_CRC = new Uint32Array(256);
        for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1); _EXPORT_META_CRC[n] = c >>> 0; }
    }
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) crc = _EXPORT_META_CRC[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
}
// one tEXt chunk: keyword NUL text, both printable ASCII (a subset of the Latin-1 the PNG spec asks for)
function exportMetaPngChunk(keyword, text) {
    if (!/^[\x20-\x7e]{1,79}$/.test(keyword) || !/^[\x20-\x7e]*$/.test(text)) throw new Error('export-meta: tEXt needs printable ASCII');
    const data = keyword + '\u0000' + text, len = data.length, out = new Uint8Array(12 + len);
    const put32 = (at, v) => { out[at] = v >>> 24; out[at + 1] = (v >>> 16) & 0xff; out[at + 2] = (v >>> 8) & 0xff; out[at + 3] = v & 0xff; };
    put32(0, len);
    const tail = 'tEXt' + data;
    for (let i = 0; i < tail.length; i++) out[4 + i] = tail.charCodeAt(i);
    put32(8 + len, exportMetaCrc32(out.subarray(4, 8 + len)));
    return out;
}
// UTF-8 bytes of a string (no TextEncoder: the tests load this file into a bare vm context)
function exportMetaUtf8(str) {
    const out = [];
    for (const ch of String(str)) {
        const c = ch.codePointAt(0);
        if (c < 0x80) out.push(c);
        else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
        else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
        else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
}
// the XMP packet of a PNG: the xpacket wrapper (Adobe's fixed id) around <x:xmpmeta>
function exportMetaXmpPacket(meta) {
    const m = meta || EXPORT_META;
    return '<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>\n<x:xmpmeta xmlns:x="adobe:ns:meta/">\n' + _exportMetaRdf(m, '  ', true) + '</x:xmpmeta>\n<?xpacket end="w"?>';
}
// one iTXt chunk around `payload` (an array of bytes): keyword NUL, compression flag (0 plain, 1 zlib), method 0, empty language tag NUL, empty translated keyword NUL, payload
function exportMetaItxtChunk(keyword, flag, payload) {
    if (!/^[\x20-\x7e]{1,79}$/.test(keyword)) throw new Error('export-meta: iTXt keyword must be printable ASCII');
    const head = keyword.length + 5, len = head + payload.length, out = new Uint8Array(12 + len);
    const put32 = (at, v) => { out[at] = v >>> 24; out[at + 1] = (v >>> 16) & 0xff; out[at + 2] = (v >>> 8) & 0xff; out[at + 3] = v & 0xff; };
    put32(0, len);
    out[4] = 0x69; out[5] = 0x54; out[6] = 0x58; out[7] = 0x74;   // iTXt
    for (let i = 0; i < keyword.length; i++) out[8 + i] = keyword.charCodeAt(i);
    out[8 + keyword.length + 1] = flag;   // after the keyword's NUL; method, both NULs stay 0
    out.set(payload, 8 + head);
    put32(8 + len, exportMetaCrc32(out.subarray(4, 8 + len)));
    return out;
}
// one iTXt chunk, uncompressed: UTF-8 text
function exportMetaPngItxt(keyword, text) {
    return exportMetaItxtChunk(keyword, 0, exportMetaUtf8(text));
}
var PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
// bytes: a PNG as a Uint8Array. Returns a new array with the chunks right after IHDR; anything that is not a PNG starting with IHDR comes back unchanged.
function exportMetaPng(bytes, meta) {
    const m = meta || EXPORT_META;
    if (!bytes || bytes.length < 33 || !PNG_SIGNATURE.every((b, i) => bytes[i] === b)) return bytes;
    const ihdrLen = ((bytes[8] << 24) | (bytes[9] << 16) | (bytes[10] << 8) | bytes[11]) >>> 0;
    if (String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]) !== 'IHDR' || ihdrLen !== 13) return bytes;
    const at = 8 + 12 + ihdrLen;   // signature + IHDR (length, type, 13 data bytes, CRC)
    const chunks = [exportMetaPngChunk('Software', m.source), exportMetaPngChunk('URL', m.url), exportMetaPngChunk('Comment', m.note)];
    if (m.xmp) chunks.push(exportMetaPngItxt('XML:com.adobe.xmp', exportMetaXmpPacket(m)));   // task 263: the same note as XMP, after the tEXt chunks
    const add = chunks.reduce((s, c) => s + c.length, 0), out = new Uint8Array(bytes.length + add);
    out.set(bytes.subarray(0, at), 0);
    let p = at;
    chunks.forEach(c => { out.set(c, p); p += c.length; });
    out.set(bytes.subarray(at), p);
    return out;
}

// task 266: the session chunk. payload = the UTF-8 bytes of the session text (flag 0) or their zlib stream (flag 1).
var EXPORT_SESSION_KEY = 'WorldOfForms.session';
function exportMetaSessionChunk(payload, compressed) {
    return exportMetaItxtChunk(EXPORT_SESSION_KEY, compressed ? 1 : 0, payload);
}
// the chunk right after IHDR (before the chunks exportMetaPng() adds afterwards, which then sit in front of it); anything that is not a PNG starting with IHDR comes back unchanged
function exportMetaPngInsert(bytes, chunk) {
    if (!bytes || bytes.length < 33 || !PNG_SIGNATURE.every((b, i) => bytes[i] === b)) return bytes;
    const ihdrLen = ((bytes[8] << 24) | (bytes[9] << 16) | (bytes[10] << 8) | bytes[11]) >>> 0;
    if (String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]) !== 'IHDR' || ihdrLen !== 13) return bytes;
    const at = 8 + 12 + ihdrLen, out = new Uint8Array(bytes.length + chunk.length);
    out.set(bytes.subarray(0, at), 0);
    out.set(chunk, at);
    out.set(bytes.subarray(at), at + chunk.length);
    return out;
}
// The session text of the live state, taken NOW: { ok: true, text } | { ok: false, code }. savedAt 0 and no exportName (a shallow copy of the state; the live one is not touched).
function exportMetaSessionText(symmetryUi) {
    try {
        if (typeof collectSessionState !== 'function' || typeof buildSessionSnapshot !== 'function' || typeof serializeSession !== 'function') return { ok: false, code: 'unavailable' };
        const state = Object.assign({}, collectSessionState(symmetryUi, { buildSizes: true }), { exportName: '' });
        const r = serializeSession(buildSessionSnapshot(state, 0));
        return r && r.ok ? { ok: true, text: r.text } : { ok: false, code: r && r.code ? r.code : 'error' };
    } catch (e) { return { ok: false, code: 'error' }; }
}

// task 286: the view chunk. The text of the position: '{"v":1,"timelineMs":n}', or null when there is no timeline or no finite position. n is kept inside 0..total (total = the sum of the segment durations).
var EXPORT_VIEW_KEY = 'WorldOfForms.view';
function exportMetaViewText(tl) {
    try {
        if (!tl || typeof tl !== 'object' || !Array.isArray(tl.segmentDurationsMs) || typeof tl.elapsedMs !== 'number' || !isFinite(tl.elapsedMs)) return null;
        const total = tl.segmentDurationsMs.reduce((a, b) => a + b, 0);
        if (!isFinite(total)) return null;
        return '{"v":1,"timelineMs":' + Math.max(0, Math.min(total, tl.elapsedMs)) + '}';
    } catch (e) { return null; }
}
function exportMetaViewChunk(text) { return exportMetaPngItxt(EXPORT_VIEW_KEY, text); }

// The note as the browser wrapper writes it: the XMP variant, plus the name of the pattern when it has one (exportSignatureNow, ui-export.js; none for a locked pattern)
function exportMetaNow() {
    let sig = null;
    try { sig = typeof exportSignatureNow === 'function' ? exportSignatureNow() : null; } catch (e) { sig = null; }
    return Object.assign({}, EXPORT_META, { xmp: true }, sig && sig.stem ? { title: sig.form.display, identifier: sig.stem } : {});
}
// task 263: what is ADDED to the JSON of buildExportData(): meta.signature (file form with its tail, display form; absent for a locked pattern), meta.truchet (the block of the session, only while Truchet is
// on) and meta.provenance (the note). Pure given its three inputs; never touches the data it is given (returns a copy of the meta part).
function exportMetaJsonExtra(sig, truchet, note) {
    const m = note || EXPORT_META;
    return Object.assign({},
        sig && sig.stem ? { signature: { file: sig.stem, display: sig.form.display } } : {},
        truchet && typeof truchet === 'object' ? { truchet: JSON.parse(JSON.stringify(truchet)) } : {},
        { provenance: { source: m.source, url: m.url, note: m.note } });
}

// ----------------- browser: wrap the exports, wire the switch -----------------
(function () {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (typeof exportPNG !== 'function' || typeof exportSVG !== 'function' || exportPNG.__exportMeta) return;
    const plainPNG = exportPNG, plainSVG = exportSVG;
    const tr = (key, params) => (typeof UI !== 'undefined' && UI.t ? UI.t(key, params) : key);
    const sessionBox = document.getElementById('export-session'), sessionNote = document.getElementById('export-session-note');
    const say = (key, params) => { try { if (sessionNote) sessionNote.textContent = key ? tr(key, params) : ''; } catch (e) { /* the note never stops an export */ } };
    // the switch counts only while it can be seen: the simple interface mode hides it (data-level="advanced") and then it is off
    const sessionWanted = () => !!(sessionBox && sessionBox.checked && document.documentElement && document.documentElement.getAttribute('data-mode') !== 'simple');
    // zlib stream of the bytes (CompressionStream 'deflate' is zlib), or null when the browser has none or it fails
    const deflate = async (bytes) => {
        try {
            if (typeof CompressionStream === 'undefined' || typeof Response === 'undefined') return null;
            const cs = new CompressionStream('deflate'), w = cs.writable.getWriter();
            w.write(bytes); w.close();
            return new Uint8Array(await new Response(cs.readable).arrayBuffer());
        } catch (e) { return null; }
    };
    const sessionChunk = async (text) => {
        const raw = typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(text) : Uint8Array.from(exportMetaUtf8(text));
        const z = await deflate(raw);
        return z ? exportMetaSessionChunk(z, true) : exportMetaSessionChunk(raw, false);
    };
    const metaPNG = function () {
        const wantSession = sessionWanted();
        if (!exportEmbedMeta && !wantSession) { say(''); return plainPNG(); }
        const c = (typeof drawingContext !== 'undefined' && drawingContext && drawingContext.canvas) || document.querySelector('#canvas-container canvas');
        if (!c || !c.toBlob) return plainPNG();
        // the picture, the note text and the session are all taken NOW, at the click (toBlob is synchronous like saveCanvas: the caller's marker hiding, task 182, still holds);
        // nothing below reads the state again
        const meta = exportEmbedMeta ? exportMetaNow() : null;
        const sess = wantSession ? exportMetaSessionText(window.symmetryUi) : null;
        let view = null;   // task 286: the timeline position of the same moment (only with the session, only with a timeline)
        if (sess) { try { view = exportMetaViewText(typeof timeline === 'undefined' ? null : timeline); } catch (e) { view = null; } }
        say('');
        c.toBlob((blob) => {
            if (!blob) return;
            blob.arrayBuffer().then(async (buf) => {
                let bytes = new Uint8Array(buf), msg = null, kb = 0;
                if (sess) {
                    try {
                        if (!sess.ok) msg = sess.code === 'too-large' ? 'export.session.tooBig' : 'export.session.failed';
                        else {
                            if (view) bytes = exportMetaPngInsert(bytes, exportMetaViewChunk(view));   // first: the session chunk then lands in front of it
                            const chunk = await sessionChunk(sess.text); bytes = exportMetaPngInsert(bytes, chunk); kb = Math.max(0.1, chunk.length / 1024).toFixed(1); msg = 'export.session.done'; }
                    } catch (e) { msg = 'export.session.failed'; bytes = new Uint8Array(buf); }
                }
                if (meta) bytes = exportMetaPng(bytes, meta);
                downloadBlob(bytes, 'world_of_forms.png', 'image/png');
                if (msg) say(msg, { kb });
            });
        }, 'image/png');
    };
    const metaSVG = function () {
        if (!exportEmbedMeta) return plainSVG();
        downloadBlob(exportMetaSvg(generateSVGString(), exportMetaNow()), 'world_of_forms.svg', 'image/svg+xml');
    };
    metaPNG.__exportMeta = metaSVG.__exportMeta = true;
    window.exportPNG = exportPNG = metaPNG;
    window.exportSVG = exportSVG = metaSVG;
    // the JSON export: the sketch calls exportJSON(crossLayerData) by name; the original builds the data and downloads it, this one adds the three fields in between
    if (typeof exportJSON === 'function' && typeof buildExportData === 'function' && !exportJSON.__exportMeta) {
        const plainJSON = exportJSON;
        const metaJSON = function (crossLayerData) {
            if (!exportEmbedMeta) return plainJSON(crossLayerData);
            const data = buildExportData(crossLayerData);
            let sig = null, truchet = null;
            try { sig = typeof exportSignatureNow === 'function' ? exportSignatureNow() : null; } catch (e) { sig = null; }
            try { truchet = typeof Truchet !== 'undefined' && Truchet.sessionView ? Truchet.sessionView(additionalLayers, typeof timeline === 'undefined' ? null : timeline, typeof activeLayer === 'undefined' ? 'base' : activeLayer).truchet || null : null; } catch (e) { truchet = null; }
            data.meta = Object.assign({}, data.meta, exportMetaJsonExtra(sig, truchet));
            downloadBlob(JSON.stringify(data, null, 2), 'world_of_forms.json', 'application/json');
        };
        metaJSON.__exportMeta = true;
        window.exportJSON = exportJSON = metaJSON;
    }

    if (sessionBox) { sessionBox.checked = false; sessionBox.addEventListener('change', function () { say(''); }); }   // default off, not saved
    const box = document.getElementById('export-meta');
    if (!box) return;
    box.checked = exportEmbedMeta;
    box.addEventListener('change', function () { exportEmbedMeta = box.checked; });
})();
