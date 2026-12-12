/*
 * tools/ui/test-export-meta.js - task 240: the origin note in the PNG and SVG files of the Download dialog (export-meta.js).
 *   1. the note: content, ASCII, no time stamp;  2. SVG: the block, where it goes, nothing else changes;  3. PNG: tEXt chunks after IHDR, CRC, the rest byte-equal;
 *   4. the switch: off = the old functions of core/export.js, on = the note;  5. the dialog: markup, i18n, load order.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const zlib = require('zlib');
const ROOT = path.join(__dirname, '..', '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
let failures = 0, checks = 0;
const check = (name, ok, detail) => { checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); };
process.on('uncaughtException', e => { console.log('FAIL  the test run itself crashed: ' + (e && e.message)); process.exit(1); });

const pure = vm.createContext({ console, Uint8Array, Uint32Array, Error });
vm.runInContext(read('export-meta.js'), pure, { filename: 'export-meta.js' });
const M = vm.runInContext('EXPORT_META', pure);

console.log('== 1. the note ==');
check('source, link and note as approved', M.source === 'Die Welt der Formen / world_of_forms_generator' && M.url === 'https://www.die-welt-der-formen.de'
    && M.note === 'Frei verwendbar, auch kommerziell. Namensnennung willkommen. / Free to use, also commercially. Credit welcome.');
check('every field is one line of printable ASCII', Object.values(M).every(v => /^[\x20-\x7e]+$/.test(v)));
check('no digits of a date or time in the note', !/\d{4}-\d{2}|\d{1,2}:\d{2}/.test(Object.values(M).join(' ')));

console.log('== 2. SVG ==');
const SVG0 = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">\n  <rect x="0" y="0" width="600" height="600" fill="#ffffff" />\n  <g stroke="#000000" stroke-width="2" fill="none">\n    <path d="M 1 2 L 3 4" />\n  </g>\n</svg>\n';
const SVGT = SVG0.replace('\n', '\n  <title>Q 3 &amp; 4</title>\n');
const block = vm.runInContext('exportMetaSvgBlock()', pure);
const s0 = pure.exportMetaSvg(SVG0), sT = pure.exportMetaSvg(SVGT);
check('without a <title>: the block follows the <svg> line', s0 === SVG0.replace('\n', '\n' + block));
check('with a <title>: the block follows the <title> line', sT === SVGT.replace('</title>\n', '</title>\n' + block));
check('removing the block gives the old SVG byte for byte (both cases)', s0.replace(block, '') === SVG0 && sT.replace(block, '') === SVGT);
check('the <svg> line (its attributes) is unchanged', s0.split('\n')[0] === SVG0.split('\n')[0]);
check('the namespaces are declared inside <metadata>, not on <svg>', /<metadata>\n\s*<rdf:RDF xmlns:rdf="[^"]+" xmlns:dc="[^"]+">/.test(block) && !/xmlns:(rdf|dc)/.test(s0.split('\n')[0]));
check('the block carries the three fields, escaped', block.includes('<dc:source>Die Welt der Formen / world_of_forms_generator</dc:source>') && block.includes('<dc:relation>https://www.die-welt-der-formen.de</dc:relation>') && block.includes('<dc:description>Frei verwendbar'));
check('the block is balanced (every element closed)', ['metadata', 'rdf:RDF', 'rdf:Description', 'dc:source', 'dc:relation', 'dc:description'].every(t => block.split('<' + t).length === block.split('</' + t + '>').length));
check('a string that is not an SVG comes back unchanged', pure.exportMetaSvg('hello') === 'hello' && pure.exportMetaSvg(null) === null);

console.log('== 3. PNG ==');
function chunk(type, data) {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, 'latin1'), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td));
    return Buffer.concat([len, td, crc]);
}
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(3, 0); ihdr.writeUInt32BE(2, 4); ihdr[8] = 8; ihdr[9] = 2;
const raw = Buffer.alloc(2 * (1 + 3 * 3), 0x7f); raw[0] = 0; raw[10] = 0;
const PNG0 = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
const out = Buffer.from(pure.exportMetaPng(new Uint8Array(PNG0)));
function chunks(buf) {
    const list = []; let p = 8;
    while (p < buf.length) { const len = buf.readUInt32BE(p), type = buf.toString('latin1', p + 4, p + 8), data = buf.subarray(p + 8, p + 8 + len);
        list.push({ type, data, at: p, end: p + 12 + len, crcOk: buf.readUInt32BE(p + 8 + len) === zlib.crc32(buf.subarray(p + 4, p + 8 + len)) }); p += 12 + len; }
    return list;
}
const cs = chunks(out);
check('the chunk order: IHDR, three tEXt, then the old chunks', cs.map(c => c.type).join(',') === 'IHDR,tEXt,tEXt,tEXt,IDAT,IEND', cs.map(c => c.type).join(','));
check('every CRC is valid (checked against zlib.crc32)', cs.every(c => c.crcOk));
check('own CRC32 equals zlib.crc32 on 200 random buffers', (() => { let seed = 3; for (let n = 0; n < 200; n++) { const b = Buffer.alloc(n * 7); for (let i = 0; i < b.length; i++) b[i] = (seed = (seed * 1103515245 + 12345) & 0x7fffffff) & 0xff; if (pure.exportMetaCrc32(new Uint8Array(b)) !== zlib.crc32(b)) return false; } return true; })());
const texts = cs.filter(c => c.type === 'tEXt').map(c => c.data.toString('latin1'));
check('keywords and texts: Software, URL, Comment', texts[0] === 'Software\u0000' + M.source && texts[1] === 'URL\u0000' + M.url && texts[2] === 'Comment\u0000' + M.note);
check('removing the tEXt chunks gives the old PNG byte for byte', Buffer.concat(cs.filter(c => c.type !== 'tEXt').map(c => out.subarray(c.at, c.end))).equals(PNG0.subarray(8)) && out.subarray(0, 8).equals(PNG0.subarray(0, 8)));
check('the inflated image data is unchanged', zlib.inflateSync(cs.find(c => c.type === 'IDAT').data).equals(raw));
check('a buffer that is not a PNG comes back unchanged', (() => { const x = new Uint8Array([1, 2, 3]); return pure.exportMetaPng(x) === x; })());
check('a non-ASCII text is refused', (() => { try { pure.exportMetaPngChunk('Comment', 'Größe'); return false; } catch (e) { return true; } })());

console.log('== 4. the switch ==');
function browser(embed) {
    const calls = [], downloads = [];
    const box = { checked: null, listeners: {}, addEventListener(t, f) { this.listeners[t] = f; } };
    const ctx = vm.createContext({ console, Uint8Array, Uint32Array, Error, Promise,
        document: { getElementById: id => (id === 'export-meta' ? box : null), querySelector: () => null },
        exportPNG: function () { calls.push('png'); }, exportSVG: function () { calls.push('svg'); },
        generateSVGString: () => SVG0, downloadBlob: (content, name, type) => downloads.push({ content, name, type }) });
    ctx.window = ctx;
    vm.runInContext(read('export-meta.js'), ctx, { filename: 'export-meta.js' });
    if (embed === false) { box.checked = false; box.listeners.change(); }
    return { ctx, calls, downloads, box };
}
{
    const on = browser(true);
    check('the switch starts on', on.box.checked === true && vm.runInContext('exportEmbedMeta', on.ctx) === true);
    vm.runInContext('exportSVG()', on.ctx);
    check('on: the SVG is downloaded with the note (task 263: as XMP; no name without exportSignatureNow), under the default name', on.downloads.length === 1 && on.downloads[0].content === pure.exportMetaSvg(SVG0, Object.assign({}, M, { xmp: true })) && on.downloads[0].name === 'world_of_forms.svg' && on.calls.length === 0);
    vm.runInContext('exportPNG()', on.ctx);
    check('on, without a canvas: the PNG falls back to the old export', on.calls.join() === 'png');
    const off = browser(false);
    vm.runInContext('exportSVG(); exportPNG();', off.ctx);
    check('off: both buttons run the old functions of core/export.js, nothing else', off.calls.join() === 'svg,png' && off.downloads.length === 0);
    vm.runInContext(read('export-meta.js'), off.ctx, { filename: 'export-meta.js' });
    vm.runInContext('exportSVG()', off.ctx);
    check('loading the file twice does not wrap twice', off.calls.join() === 'svg,png,svg');
}

console.log('== 5. the dialog ==');
{
    const html = read('index.html'), dict = require('../../ui-i18n.js').DICT;
    check('the checkbox #export-meta (checked, named by its label: for="export-meta") sits right below the name row, before the format buttons', /<p class="export-name-row">[\s\S]*?<\/p>\s*(?:<!--[^>]*-->\s*)?(?:<div id="export-tabs"[\s\S]*?<\/div>\s*<div id="export-panel-image"[^>]*>\s*(?:<!--[^>]*-->\s*)?)?<p class="export-meta-row"><label for="export-meta"><input type="checkbox" id="export-meta" checked>\s*<span data-i18n="export\.meta\.label">[^<]+<\/span><\/label><\/p>\s*(?:<!--[^>]*-->\s*)?(?:<div id="export-session-block" class="export-session-block"[\s\S]*?<\/div>\s*)?<div class="format-options">/.test(html));   // task 266: the session block may sit between
    check('the key exists in both languages', dict['export.meta.label'] && dict['export.meta.label'].de === 'Metadaten einbetten' && !!dict['export.meta.label'].en);
    check('export-meta.js is loaded after core/export.js and ui-export.js, with the page version', /core\/export\.js\?v=(\w+)"><\/script>[\s\S]*?ui-export\.js\?v=\1"><\/script>\s*<script src="export-meta\.js\?v=\1"><\/script>/.test(html));
}
console.log(`\n${checks - failures}/${checks} checks passed`);
console.log(failures === 0 ? 'PASS' : 'FAIL');
process.exit(failures === 0 ? 0 : 1);
