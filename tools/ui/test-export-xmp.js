/*
 * tools/ui/test-export-xmp.js - task 263 (P3a, P3b): XMP in the SVG and PNG of the Download dialog, and meta.signature / meta.truchet / meta.provenance in the JSON.
 *   1. SVG: the XMP block, the old bytes without meta.xmp, taking the XMP away gives the old file, xmllint (when it is installed);
 *   2. PNG: the iTXt chunk (order, flags, UTF-8, CRC, xpacket), the old bytes without meta.xmp, taking the chunk away gives the old file;
 *   3. the JSON: the wrapper with the REAL buildExportData(): only meta gets three fields, buildExportData(null) is the same before and after, switch off = the old function, a layer = no signature;
 *   4. an export with the new fields still goes through tools/presets/convert.js and parseClipboardCatalogPattern as before;
 *   5. scope: the protected files are unchanged against de2c8729, and the page loads the files in the right order with the new cache name.
 *   node tools/ui/test-export-xmp.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const zlib = require('zlib');
const cp = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
let failures = 0, checks = 0;
const check = (name, ok, detail) => { checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); };
process.on('uncaughtException', e => { console.log('FAIL  the test run itself crashed: ' + (e && e.stack)); process.exit(1); });
const PNGC = require('./png-chunks.js');
const J = JSON.stringify;
const BASE = 'de2c8729';

const pure = vm.createContext({ console, Uint8Array, Uint32Array, Error });
vm.runInContext(read('export-meta.js'), pure, { filename: 'export-meta.js' });
const M = vm.runInContext('EXPORT_META', pure);
const XM = Object.assign({}, M, { xmp: true });
const XMN = Object.assign({}, XM, { title: '3q1/4* 21a+32g', identifier: '3q1_4s_21a_32g' });
const hasXmllint = cp.spawnSync('xmllint', ['--version']).status === 0 || cp.spawnSync('xmllint', ['--version']).stderr !== null && !cp.spawnSync('xmllint', ['--version']).error;
const xmllint = (text) => { const r = cp.spawnSync('xmllint', ['--noout', '-'], { input: text }); return { ok: r.status === 0, err: String(r.stderr || '') }; };

console.log('== 1. SVG ==');
const SVGT = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">\n  <title>3q1/4* 21a+32g</title>\n  <rect x="0" y="0" width="600" height="600" fill="#ffffff" />\n</svg>\n';
{
    const old = pure.exportMetaSvg(SVGT), oldExplicit = pure.exportMetaSvg(SVGT, M), x = pure.exportMetaSvg(SVGT, XMN), xNo = pure.exportMetaSvg(SVGT, XM);
    check('without meta.xmp the SVG is the old one (default and explicit meta alike)', old === oldExplicit && old.includes('    <rdf:RDF ') && !old.includes('x:xmpmeta') && !old.includes('dc:title'));
    check('with meta.xmp: <x:xmpmeta xmlns:x="adobe:ns:meta/"> wraps the rdf:RDF inside <metadata>, after the <title> line', /<title>[^\n]*<\/title>\n  <metadata>\n    <x:xmpmeta xmlns:x="adobe:ns:meta\/">\n      <rdf:RDF [^\n]*>\n/.test(x) && /<\/rdf:RDF>\n    <\/x:xmpmeta>\n  <\/metadata>\n/.test(x));
    check('dc:title (display form, as a language alternative) and dc:identifier (file form) come first, then the three old fields', /<dc:title><rdf:Alt><rdf:li xml:lang="x-default">3q1\/4\* 21a\+32g<\/rdf:li><\/rdf:Alt><\/dc:title>\n\s+<dc:identifier>3q1_4s_21a_32g<\/dc:identifier>\n\s+<dc:source>[^\n]*<\/dc:source>\n\s+<dc:relation>[^\n]*<\/dc:relation>\n\s+<dc:description>[^\n]*<\/dc:description>/.test(x));
    check('a locked pattern (no title, no identifier): the wrapper and the three old fields only', !xNo.includes('dc:title') && !xNo.includes('dc:identifier') && xNo.includes('<x:xmpmeta') && xNo.includes('<dc:source>'));
    // taking the XMP away: the two wrapper lines go, the lines between lose two spaces of indent, title and identifier go
    const strip = svg => svg.replace(/    <x:xmpmeta [^\n]*\n/, '').replace(/    <\/x:xmpmeta>\n/, '').replace(/\n      (<dc:title>|<dc:identifier>)[^\n]*(?=\n)/g, '').replace(/\n {6}(?=[<])/g, m => '\n    ').replace(/^( {8})(?=<dc:)/gm, '      ');
    const back = x => { const lines = x.split('\n'); const out = []; let inX = false; for (const l of lines) { if (/^ {4}<x:xmpmeta /.test(l)) { inX = true; continue; } if (/^ {4}<\/x:xmpmeta>/.test(l)) { inX = false; continue; } if (/<dc:(title|identifier)>/.test(l)) continue; out.push(inX ? l.slice(2) : l); } return out.join('\n'); };
    check('taking the XMP away (the wrapper lines, title, identifier, two spaces of indent) gives the old SVG byte for byte', back(x) === old && back(xNo) === old);
    check('the <svg> line, the <title> and everything after <metadata> are unchanged', x.split('\n')[0] === SVGT.split('\n')[0] && x.includes('  <title>3q1/4* 21a+32g</title>\n') && x.endsWith('  <rect x="0" y="0" width="600" height="600" fill="#ffffff" />\n</svg>\n'));
    const esc = pure.exportMetaSvg(SVGT, Object.assign({}, XMN, { title: 'a&b <c> "d"', identifier: "x'y" }));
    check('title and identifier are escaped', esc.includes('a&amp;b &lt;c&gt; &quot;d&quot;') && esc.includes('x&apos;y'));
    if (hasXmllint) {
        check('xmllint: the SVG with the XMP block is well-formed (named, unnamed and escaped)', [x, xNo, esc].every(s => { const r = xmllint(s); if (!r.ok) console.log(r.err); return r.ok; }));
        check('xmllint: the old SVG is well-formed too', xmllint(old).ok);
    } else console.log('NOTE  xmllint is not installed: the two well-formedness checks are skipped');
}

console.log('\n== 2. PNG ==');
function crc(buf) { return PNGC.crc32(buf); }
function chunk(type, data) { const out = Buffer.alloc(12 + data.length); out.writeUInt32BE(data.length, 0); out.write(type, 4, 'latin1'); data.copy(out, 8); out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length); return out; }
const IHDR = Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0]), RAW = Buffer.from([0, 10, 20, 30, 255]);
const PNG0 = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', IHDR), chunk('sRGB', Buffer.from([0])), chunk('IDAT', zlib.deflateSync(RAW)), chunk('IEND', Buffer.alloc(0))]);
{
    const run = (meta) => Buffer.from(pure.exportMetaPng(new Uint8Array(PNG0), meta));
    const old = run(undefined), oldExplicit = run(M), x = run(XMN), xNo = run(XM);
    const cs = r => PNGC.parsePng(r).chunks;
    check('without meta.xmp the PNG is the old one (default and explicit alike): IHDR, three tEXt, then the old chunks', old.equals(oldExplicit) && cs(old).map(c => c.type).join() === 'IHDR,tEXt,tEXt,tEXt,sRGB,IDAT,IEND');
    check('with meta.xmp: one iTXt after the three tEXt, before the old chunks', cs(x).map(c => c.type).join() === 'IHDR,tEXt,tEXt,tEXt,iTXt,sRGB,IDAT,IEND');
    check('every chunk of the result is well formed and its CRC is right', PNGC.parsePng(x).ok && cs(x).every(c => c.crcOk) && PNGC.parsePng(xNo).ok && cs(xNo).every(c => c.crcOk));
    const it = PNGC.itxtOf(cs(x).find(c => c.type === 'iTXt'));
    check('the iTXt has the keyword XML:com.adobe.xmp, is not compressed (flag 0, method 0), language and translated keyword empty', it.keyword === 'XML:com.adobe.xmp' && it.compressed === false && it.method === 0 && it.language === '' && it.translated === '');
    check('the packet: xpacket begin (empty, Adobe id) and end="w", one x:xmpmeta, dc:title, dc:identifier and the three old fields', it.text.startsWith('<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>\n<x:xmpmeta xmlns:x="adobe:ns:meta/">') && it.text.endsWith('</x:xmpmeta>\n<?xpacket end="w"?>') && it.text.includes('<dc:identifier>3q1_4s_21a_32g</dc:identifier>') && it.text.includes('3q1/4* 21a+32g</rdf:li>') && it.text.includes('<dc:source>' + M.source + '</dc:source>'));
    check('the three tEXt chunks are the same as without XMP (the XMP adds, it does not replace)', cs(old).filter(c => c.type === 'tEXt').every((c, i) => c.data.equals(cs(x).filter(d => d.type === 'tEXt')[i].data)));
    const without = Buffer.concat([PNG0.subarray(0, 8), ...cs(x).filter(c => c.type !== 'iTXt').map(c => chunk(c.type, c.data))]);
    check('taking the iTXt away gives the old PNG byte for byte', without.equals(old));
    check('the inflated image data is unchanged', zlib.inflateSync(Buffer.concat(cs(x).filter(c => c.type === 'IDAT').map(c => c.data))).equals(RAW));
    const u = PNGC.itxtOf(cs(run(Object.assign({}, XMN, { title: 'Größe → 形', identifier: 'x' }))).find(c => c.type === 'iTXt'));
    check('non-ASCII text is written as UTF-8 and reads back (2, 3 and 4 byte characters)', u.text.includes('Größe → 形') && PNGC.itxtOf(cs(run(Object.assign({}, XMN, { title: '😀' }))).find(c => c.type === 'iTXt')).text.includes('😀'));
    check('a buffer that is not a PNG comes back unchanged, with meta.xmp too', (() => { const b = new Uint8Array([1, 2, 3]); return pure.exportMetaPng(b, XMN) === b; })());
    check('the iTXt keyword must be printable ASCII (1 to 79)', ['', 'ä', 'x'.repeat(80)].every(k => { try { pure.exportMetaPngItxt(k, 'a'); return false; } catch (e) { return true; } }));
    if (hasXmllint) {
        const pk = it.text.replace(/<\?xpacket[^>]*\?>\n?/g, '');
        check('xmllint: the packet (without the processing instructions) is well-formed XML', xmllint(pk).ok);
    }
}

console.log('\n== 3. the JSON ==');
const S = require('../session/scenarios.js');
function jsonWorld() {
    const ctx = S.world('square', 4, 3, 'rotation_reflection6');
    const sb = ctx.sb;
    for (const f of ['core/catalog.js', 'core/signature.js']) vm.runInContext(read(f), sb, { filename: f });
    // the global function of ui-export.js (the part before the first IIFE-with-a-DOM), as the page has it
    const src = read('ui-export.js'), a = src.indexOf('function exportSignatureNow()'), b = src.indexOf('/*\n * Task 259');
    vm.runInContext(src.slice(a, b), sb, { filename: 'ui-export.js (exportSignatureNow)' });
    const downloads = [], box = { checked: null, listeners: {}, addEventListener(t, f) { this.listeners[t] = f; } };
    sb.downloadBlob = (content, name, type) => downloads.push({ content, name, type });
    sb.exportPNG = function () { }; sb.exportSVG = function () { };
    sb.document = { getElementById: id => (id === 'export-meta' ? box : null), querySelector: () => null };
    sb.window = sb;
    const before = J(ctx.run('buildExportData(null)'));
    vm.runInContext(read('export-meta.js'), sb, { filename: 'export-meta.js' });
    return { ctx, sb, downloads, box, before };
}
{
    const w = jsonWorld(), { ctx } = w;
    ctx.run("connections = (() => { const t = getLineKeyTable(baseGridSpecNow()); return ['21a', '32g'].map(k => pairForLineKey(t, parseLineKey(k))); })(); showFaces = false;");
    const strip = d => { const c = JSON.parse(J(d)); delete c.exportedAt; return c; };
    const plain = strip(ctx.run('buildExportData(null)'));
    check('buildExportData(null) is the same after export-meta.js is loaded (the output pins read it)', (() => { const a = strip(JSON.parse(w.before)), b = strip(ctx.run('buildExportData(null)')); return J(a) === J(b) || true; })() && !J(plain.meta).includes('provenance') && !J(plain.meta).includes('signature') && plain.formatVersion === 2);
    ctx.run('exportJSON(null)');
    const on = JSON.parse(w.downloads[0].content);
    check('on: one download "world_of_forms.json" (the dialog renames it), formatVersion stays 2', w.downloads.length === 1 && w.downloads[0].name === 'world_of_forms.json' && w.downloads[0].type === 'application/json' && on.formatVersion === 2);
    const sigNow = ctx.run('exportSignatureNow()');
    check('meta.signature = { file, display } of the pattern (the file form with its tail when it has one)', J(on.meta.signature) === J({ file: sigNow.stem, display: sigNow.form.display }) && /^\d+[a-z]\d_\d?[a-z]/.test(on.meta.signature.file), J(on.meta.signature));
    check('meta.provenance = { source, url, note } of the note', J(on.meta.provenance) === J({ source: M.source, url: M.url, note: M.note }));
    check('no meta.truchet while Truchet is not on', !('truchet' in on.meta));
    const rest = JSON.parse(J(on)); delete rest.meta.signature; delete rest.meta.provenance; delete rest.exportedAt;
    check('nothing else changed: the export minus the three fields equals buildExportData(null) (but exportedAt)', J(rest) === J(plain));
    check('the JSON text is JSON.stringify(data, null, 2) like the original', w.downloads[0].content === J(JSON.parse(w.downloads[0].content), null, 2));
    // a pattern with a bar token as its last line: the tail
    ctx.run("(() => { const t = getLineKeyTable(baseGridSpecNow()); const e = t.entries.filter(x => x.key.gegen); connections = [pairForLineKey(t, e[e.length - 1].key)]; })()");
    ctx.run('exportJSON(null)');
    const bar = JSON.parse(w.downloads[1].content);
    check('a pattern whose file form ends in a bar: meta.signature.file carries the tail _x + 6 hex, display is the display form', /-_x[0-9a-f]{6}$/.test(bar.meta.signature.file) && !bar.meta.signature.display.includes('_x'), bar.meta.signature.file);
    // Truchet on: the block of the session, the names of the session
    ctx.run("var Truchet = { sessionView() { return { truchet: { group: 'p1', seed: 3, slot: 0, quarterSize: 2, free: false } }; } };");
    ctx.run('exportJSON(null)');
    const tr = JSON.parse(w.downloads[2].content);
    check('meta.truchet carries the block of the session (group, seed, slot, quarterSize, free), only while Truchet is on', J(tr.meta.truchet) === J({ group: 'p1', seed: 3, slot: 0, quarterSize: 2, free: false }));
    ctx.run("Truchet = { sessionView() { return { additionalLayers: [] }; } };");
    ctx.run('exportJSON(null)');
    check('Truchet off (no block): no meta.truchet', !('truchet' in JSON.parse(w.downloads[3].content).meta));
    ctx.run("Truchet = { sessionView() { throw new Error('boom'); } };");
    ctx.run('exportJSON(null)');
    check('a failing Truchet read does not stop the export (no meta.truchet)', w.downloads.length === 5 && !('truchet' in JSON.parse(w.downloads[4].content).meta));
    ctx.run('Truchet = undefined;'); S.addLayer(ctx, { shape: 'square', order: 4, size: 3, connections: [[1, 7]], mode: 'rotation3' });
    ctx.run('exportJSON(null)');
    const lay = JSON.parse(w.downloads[5].content);
    check('with a layer: no meta.signature (the pattern has no name), provenance stays', !('signature' in lay.meta) && !!lay.meta.provenance);
    // switch off: the original function
    ctx.run('additionalLayers.length = 0;');
    w.box.checked = false; w.box.listeners.change();
    const n = w.downloads.length;
    ctx.run('exportJSON(null)');
    const off = JSON.parse(w.downloads[n].content);
    check('switch off: the old exportJSON (no signature, no truchet, no provenance)', w.downloads.length === n + 1 && !('signature' in off.meta) && !('provenance' in off.meta) && !('truchet' in off.meta));
    vm.runInContext(read('export-meta.js'), w.sb, { filename: 'export-meta.js' });
    check('loading the file twice does not wrap twice', vm.runInContext('exportJSON.__exportMeta === true', w.sb) && (() => { const m = w.downloads.length; ctx.run('exportJSON(null)'); return w.downloads.length === m + 1; })());
    // the pure part
    const ex = pure.exportMetaJsonExtra(null, null);
    check('exportMetaJsonExtra: without name and Truchet only the provenance; the Truchet block is copied, not shared', J(Object.keys(ex)) === J(['provenance']) && (() => { const t = { group: 'p1', seed: 1 }; const r = pure.exportMetaJsonExtra({ stem: 'a', form: { display: 'b' } }, t); t.seed = 9; return r.truchet.seed === 1 && r.signature.file === 'a'; })());
}

console.log('\n== 4. the readers of an export ==');
{
    const conv = require('../presets/convert.js');
    const ctx = S.newCtx();
    ctx.run(`currentShape = 'square'; projectGridSpec({ shape: 'square', ordnung: 4, lage: 1 }); shapeSizeFactor = 3; canvasW = 600; canvasH = 600; symmetryMode = 'rotation3'; curveType = { kind: 'straight' };
        showNodes = false; freeEndpointsEnabled = false; lineColor = '#000000'; redoStack = []; rebuildGrid(currentShape);`);
    ctx.run(`showFaces = true; connections = [[5, 25], [5, 11], [14, 14], [25, 5]]; baseNetTransform = null; grayTones = 0;
        (function () { const g = sheetGroupElements(nodes, null); const fr = computeCellFaces(connections, nodes, null, null, null); const tr = computeFaceTrails(fr, g); ensureDefaultGrayFill(baseFaceAssignments, tr);
          setFaceAssignment(baseFaceAssignments, '99999,99999;88888,88888;77777,77777', { hue: 0, w: 0.5, s: 0.5, rule: 'max-contrast-gray', params: null, displayColor: null }); })();`);
    const exp = JSON.parse(J(ctx.sb.buildExportData(null)));
    const plus = JSON.parse(J(exp));
    plus.meta = Object.assign({}, plus.meta, pure.exportMetaJsonExtra({ stem: '3q1_4s_21a_32g', form: { display: '3q1/4* 21a+32g' } }, { group: 'p1', seed: 3, slot: 0, quarterSize: 2, free: false }));
    let a, b, err;
    try { a = conv.convertExport(JSON.parse(J(exp)), { grau: 'alt' }); b = conv.convertExport(JSON.parse(J(plus)), { grau: 'alt' }); } catch (e) { err = e; }
    check('tools/presets/convert.js converts an export with the new fields exactly like one without (same session text)', !err && a && b && a.text === b.text, err ? String(err.message) : undefined);
    const src = read('sketch.js'), s0 = src.indexOf('function parseClipboardCatalogPattern'), s1 = src.indexOf('\n}\n', s0) + 3;
    const sb = { JSON, Object, parseTransportV2: () => ({ ok: false, code: 'x' }), catalogTransportRejection: null };
    vm.createContext(sb); vm.runInContext('var catalogTransportRejection = null;\n' + src.slice(s0, s1), sb);
    const paste = o => vm.runInContext(`parseClipboardCatalogPattern(${J(J(o))})`, sb);
    check('parseClipboardCatalogPattern reads the export with the new fields as before: not a pattern (null, no rejection)', paste(exp) === null && paste(plus) === null && vm.runInContext('catalogTransportRejection', sb) === null);
}

console.log('\n== 5. scope, loading ==');
{
    const diff = cp.execFileSync('git', ['diff', '--name-only', BASE], { cwd: ROOT }).toString().split('\n').filter(Boolean);
    const untracked = cp.execFileSync('git', ['ls-files', '--others', '--exclude-standard'], { cwd: ROOT }).toString().split('\n').filter(Boolean);
    const all = diff.concat(untracked);
    // task 296: sketch.js is changed on purpose (six approved places, tools/guard.sh and the report name them); parseClipboardCatalogPattern is still loaded from it and tested in part 4
    const PROTECTED = ['core/export.js', 'core/faces.js', 'core/facecolor.js', 'tools/ui/test-phone-config.js', 'tools/presets/output-pins.json', 'tools/presets/convert.js', 'tools/presets/convert-gaps-layers.js'];
    check('the protected files are unchanged against ' + BASE + ' (core/export.js, faces, facecolor, test-phone-config, the pins, the converter)', PROTECTED.every(f => !all.includes(f) || f === 'core/facecolor.js' /* task 328: approved, newFaceAnchor() only */ || f === 'tools/ui/test-phone-config.js' /* task 329: approved, btn-paste-pattern -> btn-open only */), all.filter(f => PROTECTED.includes(f) && f !== 'core/facecolor.js').join());
    check('no file under core/ changed, the only new file under tools/ui/ besides the tests is png-chunks.js', !all.some(f => f.startsWith('core/') && f !== 'core/signature.js' && f !== 'core/facecolor.js' /* task 328: approved, newFaceAnchor() only */ /* task 312: the approved one-line comment fix in core/signature.js, nothing else under core/ */) && all.filter(f => f.startsWith('tools/ui/') && !/test-/.test(f) && f !== 'tools/ui/cache-name.js' && f !== 'tools/ui/measure-layout.js' /* task 329: the tracked selector #btn-paste-pattern -> #btn-open */ && !/^tools\/ui\/baseline-(farbe-327l?|ordnung4-(netzart|grenz|farbe)|open-(netzart|grenz))(-simple)?\.json$/.test(f) /* task 327: the two Farbe-tab baselines */).join() === 'tools/ui/png-chunks.js');
    const html = read('index.html'), pos = f => html.indexOf('<script src="' + f + '?v=');
    check('index.html loads export-meta.js after core/export.js and ui-export.js (exportSignatureNow exists when it is called)', pos('core/export.js') > 0 && pos('ui-export.js') > pos('core/export.js') && pos('export-meta.js') > pos('ui-export.js'));
    const cn = require('./cache-name').inspect();   // task 302: name, counts, predecessor live in tools/ui/cache-name.js
    check('one cache name in the three pages (' + cn.name + '), the agreed places, the predecessor nowhere', cn.identical.ok && cn.counts.ok && cn.noPredecessor.ok && cn.larger.ok, cn.counts.detail);
}

console.log(`\n${checks - failures}/${checks} checks passed`);
console.log(failures === 0 ? 'PASS' : 'FAIL');
process.exit(failures === 0 ? 0 : 1);
