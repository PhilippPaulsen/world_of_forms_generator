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
// one iTXt chunk, uncompressed: keyword NUL, compression flag 0, method 0, empty language tag NUL, empty translated keyword NUL, UTF-8 text
function exportMetaPngItxt(keyword, text) {
    if (!/^[\x20-\x7e]{1,79}$/.test(keyword)) throw new Error('export-meta: iTXt keyword must be printable ASCII');
    const body = [];
    for (let i = 0; i < keyword.length; i++) body.push(keyword.charCodeAt(i));
    body.push(0, 0, 0, 0, 0);
    exportMetaUtf8(text).forEach(b => body.push(b));
    const len = body.length, out = new Uint8Array(12 + len);
    const put32 = (at, v) => { out[at] = v >>> 24; out[at + 1] = (v >>> 16) & 0xff; out[at + 2] = (v >>> 8) & 0xff; out[at + 3] = v & 0xff; };
    put32(0, len);
    out[4] = 0x69; out[5] = 0x54; out[6] = 0x58; out[7] = 0x74;   // iTXt
    for (let i = 0; i < len; i++) out[8 + i] = body[i];
    put32(8 + len, exportMetaCrc32(out.subarray(4, 8 + len)));
    return out;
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
    const metaPNG = function () {
        if (!exportEmbedMeta) return plainPNG();
        const c = (typeof drawingContext !== 'undefined' && drawingContext && drawingContext.canvas) || document.querySelector('#canvas-container canvas');
        if (!c || !c.toBlob) return plainPNG();
        // toBlob takes the picture now (synchronously), like saveCanvas: the caller's marker hiding (task 182) still holds
        const meta = exportMetaNow();
        c.toBlob((blob) => {
            if (!blob) return;
            blob.arrayBuffer().then((buf) => downloadBlob(exportMetaPng(new Uint8Array(buf), meta), 'world_of_forms.png', 'image/png'));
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

    const box = document.getElementById('export-meta');
    if (!box) return;
    box.checked = exportEmbedMeta;
    box.addEventListener('change', function () { exportEmbedMeta = box.checked; });
})();
