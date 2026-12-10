/*
 * export-meta.js - task 240: a short note on the origin of the PNG and SVG files of the Download dialog. It has no legal effect and can be switched off.
 *   - The note: the source, the link to the website and "free to use", in German and English, one line per field. No personal data, no time stamp.
 *   - SVG: one <metadata> block (Dublin Core in RDF; the namespaces are declared inside it, so the attributes of <svg> stay as they are), right after the <svg> line or,
 *     when there is one, after the <title> line. Nothing else of the file changes.
 *   - PNG: three tEXt chunks (Software, URL, Comment; pure ASCII) right after IHDR, CRC32 computed here. No new dependency.
 *   - The switch #export-meta in the Download dialog (default on, not saved in the session). Off = exportPNG() / exportSVG() of core/export.js exactly as before.
 * core/export.js and sketch.js stay untouched (both are pinned by tests): this file wraps the two globals exportPNG / exportSVG, which the dialog buttons call by name.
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
// the <metadata> block as it is inserted (two spaces of indent, like the other children of <svg>)
function exportMetaSvgBlock(meta) {
    const m = meta || EXPORT_META;
    return '  <metadata>\n'
        + '    <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:dc="http://purl.org/dc/elements/1.1/">\n'
        + '      <rdf:Description rdf:about="">\n'
        + '        <dc:source>' + _exportMetaXml(m.source) + '</dc:source>\n'
        + '        <dc:relation>' + _exportMetaXml(m.url) + '</dc:relation>\n'
        + '        <dc:description>' + _exportMetaXml(m.note) + '</dc:description>\n'
        + '      </rdf:Description>\n'
        + '    </rdf:RDF>\n'
        + '  </metadata>\n';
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
var PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
// bytes: a PNG as a Uint8Array. Returns a new array with the chunks right after IHDR; anything that is not a PNG starting with IHDR comes back unchanged.
function exportMetaPng(bytes, meta) {
    const m = meta || EXPORT_META;
    if (!bytes || bytes.length < 33 || !PNG_SIGNATURE.every((b, i) => bytes[i] === b)) return bytes;
    const ihdrLen = ((bytes[8] << 24) | (bytes[9] << 16) | (bytes[10] << 8) | bytes[11]) >>> 0;
    if (String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]) !== 'IHDR' || ihdrLen !== 13) return bytes;
    const at = 8 + 12 + ihdrLen;   // signature + IHDR (length, type, 13 data bytes, CRC)
    const chunks = [exportMetaPngChunk('Software', m.source), exportMetaPngChunk('URL', m.url), exportMetaPngChunk('Comment', m.note)];
    const add = chunks.reduce((s, c) => s + c.length, 0), out = new Uint8Array(bytes.length + add);
    out.set(bytes.subarray(0, at), 0);
    let p = at;
    chunks.forEach(c => { out.set(c, p); p += c.length; });
    out.set(bytes.subarray(at), p);
    return out;
}

// ----------------- browser: wrap the two exports, wire the switch -----------------
(function () {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (typeof exportPNG !== 'function' || typeof exportSVG !== 'function' || exportPNG.__exportMeta) return;
    const plainPNG = exportPNG, plainSVG = exportSVG;
    const metaPNG = function () {
        if (!exportEmbedMeta) return plainPNG();
        const c = (typeof drawingContext !== 'undefined' && drawingContext && drawingContext.canvas) || document.querySelector('#canvas-container canvas');
        if (!c || !c.toBlob) return plainPNG();
        // toBlob takes the picture now (synchronously), like saveCanvas: the caller's marker hiding (task 182) still holds
        c.toBlob((blob) => {
            if (!blob) return;
            blob.arrayBuffer().then((buf) => downloadBlob(exportMetaPng(new Uint8Array(buf)), 'world_of_forms.png', 'image/png'));
        }, 'image/png');
    };
    const metaSVG = function () {
        if (!exportEmbedMeta) return plainSVG();
        downloadBlob(exportMetaSvg(generateSVGString()), 'world_of_forms.svg', 'image/svg+xml');
    };
    metaPNG.__exportMeta = metaSVG.__exportMeta = true;
    window.exportPNG = exportPNG = metaPNG;
    window.exportSVG = exportSVG = metaSVG;

    const box = document.getElementById('export-meta');
    if (!box) return;
    box.checked = exportEmbedMeta;
    box.addEventListener('change', function () { exportEmbedMeta = box.checked; });
})();
