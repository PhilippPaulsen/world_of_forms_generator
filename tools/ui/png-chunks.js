/*
 * tools/ui/png-chunks.js - task 263: a PNG chunk reader for the tests (pure Node, no dependency) and a dump for the hand check.
 *   node tools/ui/png-chunks.js file.png      one line per chunk: type, length, CRC ok?, and for tEXt / iTXt the keyword and the first characters of the text
 * parsePng(buf) -> { ok, chunks: [{ type, length, data, crcOk }], error }: checks the signature, every length against the file and every CRC (zlib.crc32 where the Node has it, else a table).
 * itxtOf(chunk) -> { keyword, compressed, method, language, translated, text } for an iTXt chunk (UTF-8, uncompressed or zlib).
 */
'use strict';
const zlib = require('zlib');
const SIG = [137, 80, 78, 71, 13, 10, 26, 10];
let TABLE = null;
function crc32(buf) {
    if (typeof zlib.crc32 === 'function') return zlib.crc32(buf) >>> 0;
    if (!TABLE) { TABLE = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1); TABLE[n] = c >>> 0; } }
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
}
function parsePng(input) {
    const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
    if (buf.length < 33 || !SIG.every((b, i) => buf[i] === b)) return { ok: false, chunks: [], error: 'not a PNG' };
    const chunks = [];
    let p = 8;
    while (p < buf.length) {
        if (p + 12 > buf.length) return { ok: false, chunks, error: 'truncated chunk header at ' + p };
        const length = buf.readUInt32BE(p), type = buf.toString('latin1', p + 4, p + 8);
        if (p + 12 + length > buf.length) return { ok: false, chunks, error: 'chunk ' + type + ' runs past the end' };
        const data = buf.subarray(p + 8, p + 8 + length), crc = buf.readUInt32BE(p + 8 + length);
        chunks.push({ type, length, data, crcOk: crc32(buf.subarray(p + 4, p + 8 + length)) === crc });
        p += 12 + length;
        if (type === 'IEND') break;
    }
    return { ok: chunks.length > 0 && chunks[0].type === 'IHDR' && chunks[chunks.length - 1].type === 'IEND', chunks, error: null };
}
function itxtOf(chunk) {
    const d = chunk.data, k = d.indexOf(0);
    if (k < 1 || k + 3 > d.length) return null;
    const compressed = d[k + 1] === 1, method = d[k + 2];
    const l = d.indexOf(0, k + 3);
    if (l < 0) return null;
    const t = d.indexOf(0, l + 1);
    if (t < 0) return null;
    let body = d.subarray(t + 1);
    if (compressed) body = zlib.inflateSync(body);
    return { keyword: d.toString('latin1', 0, k), compressed, method, language: d.toString('utf8', k + 3, l), translated: d.toString('utf8', l + 1, t), text: body.toString('utf8') };
}
function dump(buf) {
    const r = parsePng(buf);
    const lines = r.chunks.map(c => {
        let extra = '';
        if (c.type === 'tEXt') extra = '  ' + c.data.toString('latin1').replace(/\0/g, ' = ').slice(0, 100);
        if (c.type === 'iTXt') { const i = itxtOf(c); extra = i ? '  ' + i.keyword + (i.compressed ? ' (zlib)' : ' (plain)') + '  ' + i.text.replace(/\s+/g, ' ').slice(0, 100) : '  (unreadable)'; }
        return c.type.padEnd(5) + String(c.length).padStart(8) + '  crc ' + (c.crcOk ? 'ok ' : 'BAD') + extra;
    });
    if (r.error) lines.push('error: ' + r.error);
    return lines.join('\n');
}
module.exports = { parsePng, itxtOf, crc32, dump };
if (require.main === module) {
    const f = process.argv[2];
    if (!f) { console.error('usage: node tools/ui/png-chunks.js file.png'); process.exit(2); }
    console.log(dump(require('fs').readFileSync(f)));
}
