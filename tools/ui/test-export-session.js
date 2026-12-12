/*
 * tools/ui/test-export-session.js - task 266 (P3c): the session inside the PNG of the Download dialog (export-meta.js).
 *   1. the chunk: iTXt "WorldOfForms.session", flag 1 (zlib) and flag 0, both readable with png-chunks.js and giving the same text; CRC; position;
 *   2. the text: serializeSession(buildSessionSnapshot(state, 0)) of the REAL core files, savedAt 0, no exportName, the live state untouched, round trip through parseSession;
 *   3. the browser wrapper: switch off = the old bytes, meta off + session on, the simple mode counts as off, the state is read at the click, too big / failure = PNG without the chunk and a note;
 *   3g (task 286, P3d-3): the view chunk "WorldOfForms.view" ({"v":1,"timelineMs":n}) behind the session chunk, only with a timeline;
 *   4. the dialog: markup, keys in both languages, the cache name.
 *   node tools/ui/test-export-session.js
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
process.on('uncaughtException', e => { console.log('FAIL  the test run itself crashed: ' + (e && e.stack)); process.exit(1); });
const PNGC = require('./png-chunks.js');
const S = require('../session/scenarios.js');
const KEY = 'WorldOfForms.session';

// a small valid PNG (same helper idea as test-export-meta.js)
const chunk = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(PNGC.crc32(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(2, 0); ihdr.writeUInt32BE(2, 4); ihdr[8] = 8; ihdr[9] = 2;
const PNG0 = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.alloc(14))), chunk('IEND', Buffer.alloc(0))]);
const types = buf => PNGC.parsePng(buf).chunks.map(c => c.type);
const sessionOf = buf => { const r = PNGC.parsePng(buf); const cs = r.chunks.filter(c => c.type === 'iTXt').map(c => PNGC.itxtOf(c)).filter(i => i && i.keyword === KEY); return { ok: r.ok && r.chunks.every(c => c.crcOk), n: cs.length, item: cs[0] || null }; };

// ---- a real world: the real core files, a hexagon with lines, a name in the field, one layer ----
function makeWorld() {
    const w = S.world('hex', 3, 3, 'rotation_reflection6');
    w.run("connections = [[1, 5], [2, 9], [3, 12]]; showFaces = true; exportName = 'Mein Muster';");
    return w;
}
function loadMeta(w, opts) {
    const sb = w.sb;
    const downloads = [], calls = [], notes = { text: '' };
    const box = (checked) => ({ checked, listeners: {}, addEventListener(t, f) { this.listeners[t] = f; } });
    const metaBox = box(true), sessBox = box(false);
    const noteEl = { set textContent(v) { notes.text = v; }, get textContent() { return notes.text; } };
    const html = { mode: 'advanced', getAttribute(n) { return n === 'data-mode' ? this.mode : null; } };
    let blobCalls = 0;
    const canvas = { toBlob(cb) { blobCalls++; cb({ arrayBuffer: () => Promise.resolve(PNG0.buffer.slice(PNG0.byteOffset, PNG0.byteOffset + PNG0.length)) }); } };
    Object.assign(sb, {
        window: sb, symmetryUi: { category: () => 'spiegeling', fold: () => 3 },
        document: { documentElement: html, getElementById: id => ({ 'export-meta': metaBox, 'export-session': sessBox, 'export-session-note': noteEl })[id] || null, querySelector: () => null },
        drawingContext: { canvas }, TextEncoder, Uint8Array, Uint32Array, Promise, Error,
        UI: { t: (k, p) => k + (p ? JSON.stringify(p) : '') },
        exportPNG: function () { calls.push('png'); }, exportSVG: function () { calls.push('svg'); },
        downloadBlob: (content, name, type) => downloads.push({ content, name, type }),
    });
    if (!(opts && opts.compression === false)) { sb.CompressionStream = CompressionStream; sb.Response = Response; }
    w.run((opts && opts.src) || read('export-meta.js'));
    return { sb, downloads, calls, notes, metaBox, sessBox, html, blobs: () => blobCalls, setSess(v) { sessBox.checked = v; }, setMeta(v) { metaBox.checked = v; metaBox.listeners.change(); } };
}
const settle = () => new Promise(r => setTimeout(r, 60));

(async () => {
    // ---- 1. the chunk ----
    console.log('== 1. the chunk ==');
    const pure = vm.createContext({ console, Uint8Array, Uint32Array, Error });
    vm.runInContext(read('export-meta.js'), pure, { filename: 'export-meta.js' });
    const TEXT = JSON.stringify({ schema: 2, note: 'äöü ✓ 😀', pad: 'x'.repeat(5000) });
    const raw = Buffer.from(TEXT, 'utf8'), z = zlib.deflateSync(raw);
    const c1 = Buffer.from(pure.exportMetaSessionChunk(new Uint8Array(z), true)), c0 = Buffer.from(pure.exportMetaSessionChunk(new Uint8Array(raw), false));
    const p1 = Buffer.from(pure.exportMetaPngInsert(new Uint8Array(PNG0), new Uint8Array(c1))), p0 = Buffer.from(pure.exportMetaPngInsert(new Uint8Array(PNG0), new Uint8Array(c0)));
    const r1 = sessionOf(p1), r0 = sessionOf(p0);
    check('flag 1: one iTXt with the keyword, every CRC ok, flag 1, method 0, empty language and translated keyword', r1.ok && r1.n === 1 && r1.item.compressed === true && r1.item.method === 0 && r1.item.language === '' && r1.item.translated === '');
    check('flag 0: the same, uncompressed', r0.ok && r0.n === 1 && r0.item.compressed === false && r0.item.method === 0);
    check('both variants give the same text (UTF-8 intact)', r1.item.text === TEXT && r0.item.text === TEXT);
    check('the chunk sits right after IHDR, the rest of the PNG is byte for byte the old one', types(p1).join() === 'IHDR,iTXt,IDAT,IEND' && Buffer.concat([p1.subarray(0, 33), p1.subarray(33 + c1.length)]).equals(PNG0));
    check('the old exportMetaPngItxt (XMP) still gives the bytes it gave before the refactoring (flag 0, empty fields)', (() => { const a = Buffer.from(pure.exportMetaPngItxt('XML:com.adobe.xmp', 'ä<x/>')); const d = a.subarray(8, a.length - 4); return d.toString('latin1', 0, 17) === 'XML:com.adobe.xmp' && d[17] === 0 && d[18] === 0 && d[19] === 0 && d[20] === 0 && d[21] === 0 && d.subarray(22).toString('utf8') === 'ä<x/>'; })());
    check('a buffer that is not a PNG comes back unchanged', (() => { const x = new Uint8Array([1, 2, 3]); return pure.exportMetaPngInsert(x, new Uint8Array(c1)) === x; })());
    check('the keyword must be printable ASCII', (() => { try { pure.exportMetaItxtChunk('Größe', 0, new Uint8Array(1)); return false; } catch (e) { return true; } })());
    {
        const withMeta = Buffer.from(pure.exportMetaPng(new Uint8Array(p1), Object.assign({}, vm.runInContext('EXPORT_META', pure), { xmp: true })));
        check('with the note: IHDR, 3x tEXt, XMP iTXt, then the session iTXt (after the XMP), then the image', types(withMeta).join() === 'IHDR,tEXt,tEXt,tEXt,iTXt,iTXt,IDAT,IEND' && sessionOf(withMeta).n === 1 && PNGC.itxtOf(PNGC.parsePng(withMeta).chunks[5]).keyword === KEY && PNGC.itxtOf(PNGC.parsePng(withMeta).chunks[4]).keyword === 'XML:com.adobe.xmp');
    }

    // ---- 2. the text ----
    console.log('== 2. the text of the session ==');
    const w = makeWorld();
    w.run(read('export-meta.js'));
    const live = w.run('exportName');
    const r = w.sb.exportMetaSessionText({ category: () => 'spiegeling', fold: () => 3 });
    check('the text comes from the real serializer: ok, a string', r.ok === true && typeof r.text === 'string' && r.text.length > 100);
    const snap = JSON.parse(r.text);
    check('savedAt is 0, schema and trailKeys as the session has them (no version change)', snap.savedAt === 0 && snap.schema === w.get('SESSION_SCHEMA_VERSION') && snap.trailKeys === w.get('SESSION_TRAIL_KEY_VERSION'));
    check('no exportName in the session, although the live name is set; the live state is untouched', snap.settings.exportName === undefined && live === 'Mein Muster' && w.run('exportName') === 'Mein Muster');
    {
        const state = Object.assign({}, w.sb.collectSessionState({ category: () => 'spiegeling', fold: () => 3 }, { buildSizes: true }), { exportName: '' });
        const expect = w.sb.serializeSession(w.sb.buildSessionSnapshot(state, 0)).text;
        check('it is byte for byte serializeSession(buildSessionSnapshot(state, 0)) of the real files: no second serializer', r.text === expect);
        const p = w.sb.parseSession(r.text);
        check('parseSession accepts it (savedAt 0 is valid), the connections and the layer survive', p.ok === true && p.snapshot.savedAt === 0 && JSON.stringify(p.snapshot.base.connections) === JSON.stringify([[1, 5], [2, 9], [3, 12]]));
        const autosave = JSON.parse(w.sb.serializeSession(w.sb.buildSessionSnapshot(w.sb.collectSessionState({ category: () => 'spiegeling', fold: () => 3 }, { buildSizes: true }), 1)).text);
        const strip = o => { const c = JSON.parse(JSON.stringify(o)); c.savedAt = 0; if (c.settings) delete c.settings.exportName; return c; };
        check('apart from savedAt and exportName it is the autosave snapshot', JSON.stringify(strip(autosave)) === JSON.stringify(snap));
    }
    const layered = makeWorld();
    S.addLayer(layered, { shape: 'hex', order: 3, size: 2, connections: [[1, 5]], offsetX: 10, offsetY: 5 });
    layered.run(read('export-meta.js'));
    {
        const rl = layered.sb.exportMetaSessionText(undefined);
        const pl = layered.sb.parseSession(rl.text);
        check('with a layer (a locked pattern for the name): the session holds the layer, the call needs no signature function', rl.ok && pl.ok && pl.snapshot.layers.length === 1 && typeof layered.sb.exportSignatureNow === 'undefined');
    }
    check('over SESSION_MAX_CHARS serializeSession says too-large: no text, code too-large', (() => { const x = makeWorld(); x.run(read('export-meta.js')); x.run('const _orig = serializeSession; serializeSession = function () { return { ok: false, code: "too-large", size: 3000000 }; };'); const q = x.sb.exportMetaSessionText(undefined); return q.ok === false && q.code === 'too-large'; })());
    check('a throwing collector gives { ok: false } and no exception', (() => { const x = makeWorld(); x.run(read('export-meta.js')); x.run('collectSessionState = function () { throw new Error("boom"); };'); const q = x.sb.exportMetaSessionText(undefined); return q.ok === false && q.code === 'error'; })());

    // ---- 3. the browser wrapper ----
    console.log('== 3. the wrapper ==');
    const metaNow = (b) => vm.runInContext('exportMetaNow()', b.sb);
    {   // 3a. switch off (the default): the old bytes
        const b = loadMeta(makeWorld());
        check('the switch starts off and the note is empty', b.sessBox.checked === false && b.notes.text === '');
        const expectOld = Buffer.from(pure.exportMetaPng(new Uint8Array(PNG0), JSON.parse(JSON.stringify(metaNow(b)))));
        b.sb.exportPNG(); await settle();
        check('off: the PNG is exportMetaPng(png, note) exactly as before (bytes equal), no session chunk, no note', b.downloads.length === 1 && Buffer.from(b.downloads[0].content).equals(expectOld) && sessionOf(Buffer.from(b.downloads[0].content)).n === 0 && b.notes.text === '' && b.downloads[0].name === 'world_of_forms.png');
        b.setMeta(false); b.sb.exportPNG();
        check('both off: the old exportPNG() of core/export.js runs, nothing else', b.calls.join() === 'png' && b.downloads.length === 1 && b.blobs() === 1);
    }
    {   // 3b. on, compressed
        const b = loadMeta(makeWorld());
        b.setSess(true);
        const expectText = b.sb.exportMetaSessionText(b.sb.symmetryUi).text;
        b.sb.exportPNG();
        // the state changes right after the click, BEFORE the asynchronous part has run: the chunk must still hold the state of the click
        b.sb.connections = []; b.sb.exportName = 'changed';
        await settle();
        const out = Buffer.from(b.downloads[0].content), s = sessionOf(out);
        check('on: IHDR, 3x tEXt, XMP, session, image; every CRC ok; one chunk; compressed', types(out).join() === 'IHDR,tEXt,tEXt,tEXt,iTXt,iTXt,IDAT,IEND' && s.ok && s.n === 1 && s.item.compressed === true, types(out).join() + ' ' + s.ok + ' ' + s.n + ' ' + (s.item && s.item.compressed));
        check('the chunk is the state AT THE CLICK, not the state after the asynchronous part (round trip: the text is identical to the one taken before the click)', s.item.text === expectText && JSON.parse(s.item.text).base.connections.length === 3);
        check('the round trip: the text read from the PNG is a session parseSession accepts, savedAt 0, no exportName', (() => { const p = b.sb.parseSession(s.item.text); return p.ok && p.snapshot.savedAt === 0 && p.snapshot.settings.exportName === undefined; })());
        check('the note says it, with the size in KB', /^export\.session\.done\{"kb":"\d+\.\d"\}$/.test(b.notes.text), b.notes.text);
        check('the image part is untouched: removing the iTXt chunks gives the image of the old export (IHDR + 3 tEXt are the note)', Buffer.concat(PNGC.parsePng(out).chunks.filter(c => c.type === 'IDAT' || c.type === 'IEND').map(c => chunk(c.type, c.data))).equals(PNG0.subarray(33)));
    }
    {   // 3c. on, no CompressionStream: flag 0, same text
        const bz = loadMeta(makeWorld()), bp = loadMeta(makeWorld(), { compression: false });
        bz.setSess(true); bp.setSess(true);
        bz.sb.exportPNG(); bp.sb.exportPNG(); await settle();
        const z1 = sessionOf(Buffer.from(bz.downloads[0].content)), z0 = sessionOf(Buffer.from(bp.downloads[0].content));
        check('without CompressionStream the chunk is written uncompressed (flag 0) and is readable', z0.ok && z0.n === 1 && z0.item.compressed === false);
        check('flag 1 and flag 0 of the same state give the same session text', z1.item.text === z0.item.text);
        check('the compressed chunk is the smaller one', Buffer.from(bz.downloads[0].content).length < Buffer.from(bp.downloads[0].content).length, Buffer.from(bz.downloads[0].content).length + ' vs ' + Buffer.from(bp.downloads[0].content).length);
    }
    {   // 3d. meta off + session on
        const b = loadMeta(makeWorld());
        b.setSess(true); b.setMeta(false);
        b.sb.exportPNG(); await settle();
        const out = Buffer.from(b.downloads[0].content);
        check('meta off + session on: IHDR, session, image only (no tEXt, no XMP)', types(out).join() === 'IHDR,iTXt,IDAT,IEND' && sessionOf(out).n === 1 && b.calls.length === 0);
    }
    {   // 3e. the simple mode counts as off
        const b = loadMeta(makeWorld());
        b.setSess(true); b.html.mode = 'simple';
        b.sb.exportPNG(); await settle();
        const out = Buffer.from(b.downloads[0].content);
        check('simple mode (the switch is hidden): the ticked box does not count, no session chunk, the note chunks as usual', sessionOf(out).n === 0 && types(out).join() === 'IHDR,tEXt,tEXt,tEXt,iTXt,IDAT,IEND' && b.notes.text === '');
        b.html.mode = 'advanced'; b.sb.exportPNG(); await settle();
        check('back in the advanced mode the ticked box counts again', sessionOf(Buffer.from(b.downloads[1].content)).n === 1);
    }
    {   // 3f. too big / failure
        const b = loadMeta(makeWorld());
        b.setSess(true);
        b.sb.serializeSession = function () { return { ok: false, code: 'too-large', size: 3000000 }; };
        b.sb.exportPNG(); await settle();
        const out = Buffer.from(b.downloads[0].content);
        check('too large: the PNG is exported WITHOUT the session (the same bytes as with the switch off), the note says so', sessionOf(out).n === 0 && out.equals(Buffer.from(vm.runInContext('exportMetaPng', b.sb)(new Uint8Array(PNG0), JSON.parse(JSON.stringify(metaNow(b)))))) && b.notes.text === 'export.session.tooBig{"kb":0}', b.notes.text);
        const b2 = loadMeta(makeWorld());
        b2.setSess(true); b2.sb.collectSessionState = function () { throw new Error('boom'); };
        b2.sb.exportPNG(); await settle();
        check('a failing collector: the PNG is still downloaded (without the session) and the note says it could not', b2.downloads.length === 1 && sessionOf(Buffer.from(b2.downloads[0].content)).n === 0 && /^export\.session\.failed/.test(b2.notes.text), b2.notes.text);
        const b3 = loadMeta(makeWorld());
        b3.setSess(true); b3.sb.exportPNG(); await settle();
        check('the note is cleared when the switch changes', b3.notes.text !== '' && (b3.sessBox.listeners.change(), b3.notes.text === ''));
    }

    // ---- 3g. task 286 (P3d-3): the view chunk ----
    console.log('== 3g. the view chunk (task 286) ==');
    const VKEY = 'WorldOfForms.view';
    const viewsOf = buf => PNGC.parsePng(buf).chunks.filter(c => c.type === 'iTXt').map(c => PNGC.itxtOf(c)).filter(i => i && i.keyword === VKEY);
    const tlWorld = (ms) => { const c = S.newCtx(); S.layeredAltNet(c); c.run('timeline.elapsedMs = ' + ms + '; timeline.playing = false;'); return c; };   // segments 2000 + 3500 = 5500
    {   // pure
        check('exportMetaViewText: no timeline, no array, a NaN or a missing position give null', pure.exportMetaViewText(null) === null && pure.exportMetaViewText(undefined) === null && pure.exportMetaViewText({}) === null
            && pure.exportMetaViewText({ segmentDurationsMs: [1], elapsedMs: NaN }) === null && pure.exportMetaViewText({ segmentDurationsMs: [1], elapsedMs: Infinity }) === null && pure.exportMetaViewText({ segmentDurationsMs: [1] }) === null);
        check('exportMetaViewText: the text is exactly {"v":1,"timelineMs":n}, n kept inside 0..total (total = sum of the segments)', pure.exportMetaViewText({ segmentDurationsMs: [2000, 3500], elapsedMs: 2750 }) === '{"v":1,"timelineMs":2750}'
            && pure.exportMetaViewText({ segmentDurationsMs: [2000, 3500], elapsedMs: -5 }) === '{"v":1,"timelineMs":0}' && pure.exportMetaViewText({ segmentDurationsMs: [2000, 3500], elapsedMs: 9999 }) === '{"v":1,"timelineMs":5500}');
        const vc = Buffer.from(pure.exportMetaViewChunk('{"v":1,"timelineMs":12}')), vp = Buffer.from(pure.exportMetaPngInsert(new Uint8Array(PNG0), new Uint8Array(vc))), vi = viewsOf(vp)[0];
        check('exportMetaViewChunk: one iTXt "WorldOfForms.view", flag 0, method 0, CRC ok', PNGC.parsePng(vp).chunks.every(c => c.crcOk) && vi && vi.compressed === false && vi.method === 0 && vi.text === '{"v":1,"timelineMs":12}');
    }
    {   // with a timeline: the chunk, its place, the moment
        const b = loadMeta(tlWorld(2750));
        b.setSess(true);
        b.sb.exportPNG();
        vm.runInContext('timeline.elapsedMs = 100', b.sb);   // after the click, before the asynchronous part: the chunk keeps the moment of the click
        await settle();
        const out = Buffer.from(b.downloads[0].content), ty = types(out).join(), v = viewsOf(out), kinds = PNGC.parsePng(out).chunks.filter(c => c.type === 'iTXt').map(c => PNGC.itxtOf(c).keyword);
        check('timeline + session: IHDR, 3x tEXt, XMP, session, view, image; every CRC ok; one view chunk, uncompressed', ty === 'IHDR,tEXt,tEXt,tEXt,iTXt,iTXt,iTXt,IDAT,IEND' && PNGC.parsePng(out).chunks.every(c => c.crcOk) && v.length === 1 && v[0].compressed === false && kinds.join() === 'XML:com.adobe.xmp,' + KEY + ',' + VKEY, ty + ' | ' + kinds.join());
        check('the text is {"v":1,"timelineMs":2750}, the position of the click (not 100)', v[0].text === '{"v":1,"timelineMs":2750}', v[0].text);
        check('the session chunk is still the same state (timeline stored without clock: the session says nothing of 2750)', sessionOf(out).n === 1 && !/2750/.test(sessionOf(out).item.text));
        // taking the new chunk out gives the old file byte for byte: the export-meta.js of 77ebbc15 on the same world
        let oldSrc = null;
        try { oldSrc = require('child_process').execFileSync('git', ['show', '77ebbc1564be5463130acafd2cbbb37f783d8c37:export-meta.js'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { oldSrc = null; }
        if (oldSrc) {
            const bo = loadMeta(tlWorld(2750), { src: oldSrc });
            bo.setSess(true); bo.sb.exportPNG(); await settle();
            const old = Buffer.from(bo.downloads[0].content), pr = PNGC.parsePng(out), parts = [out.subarray(0, 8)];
            let at = 8; pr.chunks.forEach(c => { const len = 12 + c.length; if (!(c.type === 'iTXt' && PNGC.itxtOf(c).keyword === VKEY)) parts.push(out.subarray(at, at + len)); at += len; });
            check('without the view chunk the file is byte for byte the file of 77ebbc15 (same world, same switch)', Buffer.concat(parts).equals(old), Buffer.concat(parts).length + ' vs ' + old.length);
            check('77ebbc15 itself wrote no view chunk', viewsOf(old).length === 0);
        } else console.log('INFO  git object 77ebbc15 not available: the byte comparison with the old writer is skipped');
    }
    {   // no timeline / switch off / no session: no view chunk, the old bytes
        const b = loadMeta(makeWorld());
        b.setSess(true); b.sb.exportPNG(); await settle();
        const out = Buffer.from(b.downloads[0].content);
        check('no timeline: no view chunk; the chunks are those of task 266 (IHDR, 3x tEXt, XMP, session)', viewsOf(out).length === 0 && types(out).join() === 'IHDR,tEXt,tEXt,tEXt,iTXt,iTXt,IDAT,IEND' && sessionOf(out).n === 1);
        const t = loadMeta(tlWorld(1000));
        t.sb.exportPNG(); await settle();
        const off = Buffer.from(t.downloads[0].content), expectOld = Buffer.from(pure.exportMetaPng(new Uint8Array(PNG0), JSON.parse(JSON.stringify(metaNow(t)))));
        check('timeline but the session switch off: the old bytes (note chunks only), no session, no view', off.equals(expectOld) && viewsOf(off).length === 0 && sessionOf(off).n === 0);
        const t2 = loadMeta(tlWorld(1000));
        t2.setSess(true); t2.html.mode = 'simple'; t2.sb.exportPNG(); await settle();
        check('timeline, the simple mode (the switch counts as off): no view chunk', viewsOf(Buffer.from(t2.downloads[0].content)).length === 0);
        const t3 = loadMeta(tlWorld(1000));
        t3.setSess(true); t3.setMeta(false); t3.sb.exportPNG(); await settle();
        const o3 = Buffer.from(t3.downloads[0].content);
        check('meta off + session on + timeline: IHDR, session, view, image', types(o3).join() === 'IHDR,iTXt,iTXt,IDAT,IEND' && viewsOf(o3).length === 1 && viewsOf(o3)[0].text === '{"v":1,"timelineMs":1000}');
        const t4 = loadMeta(tlWorld(1000));
        t4.setSess(true); t4.sb.serializeSession = function () { return { ok: false, code: 'too-large', size: 3000000 }; };
        t4.sb.exportPNG(); await settle();
        check('the session is too large (no session chunk): no view chunk either', viewsOf(Buffer.from(t4.downloads[0].content)).length === 0 && sessionOf(Buffer.from(t4.downloads[0].content)).n === 0);
        const t5 = loadMeta(tlWorld(1000));
        t5.setSess(true); vm.runInContext('timeline.elapsedMs = NaN', t5.sb); t5.sb.exportPNG(); await settle();
        check('a timeline whose position is not a number: no view chunk, the session is written as before', viewsOf(Buffer.from(t5.downloads[0].content)).length === 0 && sessionOf(Buffer.from(t5.downloads[0].content)).n === 1);
    }

    // ---- 4. the dialog ----
    console.log('== 4. the dialog ==');
    {
        const html = read('index.html'), dict = require('../../ui-i18n.js').DICT;
        check('#export-session: a checkbox WITHOUT checked (default off), named by its label, inside a data-level="advanced" block right below #export-meta', /id="export-meta" checked>[\s\S]*?<\/label><\/p>\s*(?:<!--[^>]*-->\s*)?<div id="export-session-block" class="export-session-block" data-level="advanced">\s*<p class="export-meta-row export-session-row"><label for="export-session"><input type="checkbox" id="export-session"> <span data-i18n="export\.session\.label">/.test(html));
        check('the note line #export-session-note is an aria-live region, empty at the start', /<p id="export-session-note" class="export-session-note" aria-live="polite"><\/p>/.test(html));
        ['label', 'note', 'done', 'tooBig', 'failed'].forEach(k => check('i18n export.session.' + k + ' in de and en', !!dict['export.session.' + k] && !!dict['export.session.' + k].de && !!dict['export.session.' + k].en));
        check('the label texts are the agreed ones', dict['export.session.label'].de === 'Sitzung ins PNG einbetten (wieder ladbar)' && dict['export.session.label'].en === 'Embed session in PNG (reloadable)');
        check('{kb} is in the done text of both languages', /\{kb\}/.test(dict['export.session.done'].de) && /\{kb\}/.test(dict['export.session.done'].en));
        const pages = ['index.html', 'gallery.html', 'color-harmony/ui/index.html'].map(f => read(f));
        const count = pages.map(t => (t.match(/20270204dreh/g) || []).length), old = pages.map(t => (t.match(/20270203form/g) || []).length);
        check('cache name 20270204dreh: 60 + 12 + 21 = 93 places (task 283: two new tags), the old name nowhere', count.join() === '60,12,21' && old.join() === '0,0,0', count.join() + ' / ' + old.join());
        check('the new name is larger than the old one', '20270204dreh' > '20270203form');
    }
    console.log(`\n${checks - failures}/${checks} checks passed`);
    console.log(failures === 0 ? 'PASS' : 'FAIL');
    process.exit(failures === 0 ? 0 : 1);
})();
