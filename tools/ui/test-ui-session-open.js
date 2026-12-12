/*
 * tools/ui/test-ui-session-open.js - task 269 (P3d-1): the reader of ui-session-open.js (a session inside a PNG; the writer is export-meta.js, task 266).
 *   1. real chunks (exportMetaSessionChunk of export-meta.js, a real session text of the real core files): flag 0 and flag 1 give the same text, the snapshot is what parseSession gives;
 *   2. the failures of plan 268 section 2, one code each: size, JSON file, no PNG, cut off, wrong length, wrong CRC, no chunk, wrong flag / method, bad UTF-8, bad zlib, too large, foreign schema, no DecompressionStream;
 *   3. the order of chunks: behind IDAT, two of the same name (the first counts), a damaged IDAT does not matter (only the chosen chunk's CRC is checked);
 *   4. a decompression bomb: a small chunk that inflates far past the limit - stopped, memory and time measured;
 *   5. what parseSession does with foreign fields, __proto__ and the limits (64 layers, 20 000 connections, largest order);
 *   6. the round trip in Node with the real core files: state -> snapshot -> chunk -> PNG -> reader -> parseSession -> planSessionRestore -> applySessionSnapshot -> collect -> serialize;
 *   7. a measurement of planSessionRestore on hostile but valid sessions (reported, no limit set);
 *   9. task 286 (P3d-3): the view chunk "WorldOfForms.view": read, missing, invalid, out of range, order, round trip with the real writer;
 *   8. the file itself: pure, no DOM, no eval, not loaded by any page yet (P3d-2 adds the tag).
 *   node tools/ui/test-ui-session-open.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const ROOT = path.join(__dirname, '..', '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
let failures = 0, checks = 0;
const check = (name, ok, detail) => { checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); };
const info = line => console.log('INFO  ' + line);
process.on('uncaughtException', e => { console.log('FAIL  the test run itself crashed: ' + (e && e.stack)); process.exit(1); });
const PNGC = require('./png-chunks.js');
const S = require('../session/scenarios.js');
const KEY = 'WorldOfForms.session';
const MAX_CHARS = 2 * 1024 * 1024, CAP = 3 * MAX_CHARS;

// ---- PNG building: raw, so a test can break any byte ----
const SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const chunk = (type, data, o) => {
    const b = Buffer.alloc(12 + data.length);
    b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); Buffer.from(data).copy(b, 8);
    b.writeUInt32BE((o && o.crc !== undefined) ? o.crc : PNGC.crc32(b.subarray(4, 8 + data.length)), 8 + data.length);
    return b;
};
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(2, 0); ihdr.writeUInt32BE(2, 4); ihdr[8] = 8; ihdr[9] = 2;
const IHDR = chunk('IHDR', ihdr), IDAT = chunk('IDAT', zlib.deflateSync(Buffer.alloc(14))), IEND = chunk('IEND', Buffer.alloc(0));
const png = (...cs) => Buffer.concat([SIG, ...cs]);
const itxt = (keyword, flag, method, payload, o) => chunk('iTXt', Buffer.concat([Buffer.from(keyword, 'latin1'), Buffer.from([0, flag, method]), Buffer.from((o && o.lang) || '', 'utf8'), Buffer.from([0]), Buffer.from((o && o.trans) || '', 'utf8'), Buffer.from([0]), Buffer.from(payload)]), o);
const sess = (text, flag) => itxt(KEY, flag || 0, 0, flag === 1 ? zlib.deflateSync(Buffer.from(text, 'utf8')) : Buffer.from(text, 'utf8'));
const PLAIN = png(IHDR, IDAT, IEND);

// ---- the reader in a context of the real core files (it needs parseSession and SESSION_MAX_CHARS) ----
function readerWorld(o) {
    const w = S.world('hex', 3, 3, 'rotation_reflection6');
    Object.assign(w.sb, { TextDecoder, Uint8Array });
    if (!(o && o.noInflate)) w.sb.DecompressionStream = DecompressionStream;
    if (o && o.truchet) w.run(read('core/truchet.js'));   // validateSession reads settings.truchet only when Truchet is loaded: the page loads core/truchet.js before this file
    w.run(read('ui-session-open.js'));
    w.open = (bytes, opts) => w.sb.sessionOpenRead(bytes, opts);
    return w;
}
// the real writer side: export-meta.js loaded into a world (its browser wrapper stays off: no window, no document)
function writerWorld(setup) {
    const w = S.world('hex', 3, 3, 'rotation_reflection6');
    Object.assign(w.sb, { TextEncoder, Uint8Array, Uint32Array });
    w.run(read('export-meta.js'));
    if (setup) setup(w);
    return w;
}
async function zlibOf(bytes) {   // what the browser wrapper does: CompressionStream('deflate') is zlib
    const cs = new CompressionStream('deflate'), wr = cs.writable.getWriter();
    wr.write(bytes); wr.close();
    return new Uint8Array(await new Response(cs.readable).arrayBuffer());
}
async function pngOfSession(w, text, flag) {
    const raw = new TextEncoder().encode(text);
    const c = w.sb.exportMetaSessionChunk(flag === 1 ? await zlibOf(raw) : raw, flag === 1);
    return Buffer.from(w.sb.exportMetaPngInsert(new Uint8Array(PLAIN), c));
}
const diffAt = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i + ': ' + a.slice(Math.max(0, i - 60), i + 80) + ' <> ' + b.slice(Math.max(0, i - 60), i + 80); };
const brief = r => r.ok ? 'ok' : r.code;

(async () => {
    const R = readerWorld();
    const WR = writerWorld(w => w.run("connections = [[1, 5], [2, 9], [3, 12]]; showFaces = true; exportName = 'Mein Muster';"));
    const st = WR.sb.exportMetaSessionText(undefined);
    const TEXT = st.text;

    // ---- 1. real chunks ----
    console.log('== 1. real chunks of export-meta.js ==');
    {
        check('the writer gives a session text (savedAt 0, no exportName)', st.ok && JSON.parse(TEXT).savedAt === 0 && JSON.parse(TEXT).settings.exportName === undefined, TEXT.length + ' chars');
        const p1 = await pngOfSession(WR, TEXT, 1), p0 = await pngOfSession(WR, TEXT, 0);
        const r1 = await R.open(p1), r0 = await R.open(p0);
        check('flag 1 (zlib): ok, flag 1, the text is the writer\'s text', r1.ok && r1.flag === 1 && r1.text === TEXT, brief(r1));
        check('flag 0 (plain): ok, flag 0, the same text', r0.ok && r0.flag === 0 && r0.text === TEXT, brief(r0));
        check('the snapshot is the one parseSession gives for that text', JSON.stringify(r1.snapshot) === JSON.stringify(R.sb.parseSession(TEXT).snapshot) && JSON.stringify(r0.snapshot) === JSON.stringify(r1.snapshot));
        check('the file of the real writer is a PNG the test chunk reader accepts too (every CRC ok, keyword found)', (() => { const pr = PNGC.parsePng(p1); return pr.ok && pr.chunks.every(c => c.crcOk) && pr.chunks.some(c => c.type === 'iTXt' && PNGC.itxtOf(c).keyword === KEY); })());
        check('a Buffer and a plain Uint8Array of another realm are both fine', (await R.open(new Uint8Array(p1))).ok && (await R.open(p1)).ok);
        check('UTF-8 outside ASCII survives (flag 0 and 1)', await (async () => { const t = JSON.stringify(Object.assign(JSON.parse(TEXT), { settings: Object.assign(JSON.parse(TEXT).settings, { exportName: 'Ä ö ✓ 😀' }) })); const a = await R.open(png(IHDR, sess(t, 0), IDAT, IEND)), b = await R.open(png(IHDR, sess(t, 1), IDAT, IEND)); return a.ok && b.ok && a.text === t && b.text === t && a.snapshot.settings.exportName === 'Ä ö ✓ 😀'; })());
    }

    // ---- 2. the failures ----
    console.log('\n== 2. the failures, one code each ==');
    {
        const code = async (name, bytes, want, opts, extra) => { const r = await R.open(bytes, opts); check(name, !r.ok && r.code === want && typeof r.detail === 'string' && (!extra || extra(r)), `${want} <- ${brief(r)}`); return r; };
        await code('a file over 64 MiB (the bytes): file-too-large', new Uint8Array(64 * 1024 * 1024 + 1), 'file-too-large');
        await code('a small file whose size (opts.size, from file.size) is over 64 MiB: file-too-large, before anything is decoded', PLAIN, 'file-too-large', { size: 64 * 1024 * 1024 + 1 });
        check('sessionOpenSizeOk: 64 MiB yes, one more no, negative / text no', R.sb.sessionOpenSizeOk(64 * 1024 * 1024) === true && R.sb.sessionOpenSizeOk(64 * 1024 * 1024 + 1) === false && R.sb.sessionOpenSizeOk(-1) === false && R.sb.sessionOpenSizeOk('5') === false);
        await code('a JSON file by its ending: json-file', Buffer.from('anything'), 'json-file', { name: 'muster.JSON' });
        await code('a JSON file by its first character "{" (named like a PNG): json-file', Buffer.from('{"formatVersion":2}'), 'json-file', { name: 'x.png' });
        await code('a JSON file behind a BOM and blanks: json-file', Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(' \n\t{"a":1}')]), 'json-file');
        await code('a PNG named .json is still taken for a JSON file (the ending decides first)', PLAIN, 'json-file', { name: 'a.json' });
        await code('bytes that are no PNG: not-png', Buffer.from('GIF89a....................................................'), 'not-png');
        await code('a file shorter than a PNG head: not-png', Buffer.from([137, 80, 78]), 'not-png');
        await code('the empty file: not-png', new Uint8Array(0), 'not-png');
        await code('the signature, then IDAT first (no IHDR): chunk-corrupt', png(IDAT, IEND), 'chunk-corrupt');
        const good = png(IHDR, sess(TEXT, 1), IDAT, IEND);
        await code('cut off inside the IDAT chunk: chunk-corrupt', good.subarray(0, good.length - 20), 'chunk-corrupt');
        await code('cut off right after the session chunk (no IEND): chunk-corrupt', png(IHDR, sess(TEXT, 1)), 'chunk-corrupt');
        await code('cut off inside a chunk head (3 bytes after the last chunk): chunk-corrupt', Buffer.concat([png(IHDR, sess(TEXT, 1), IDAT), Buffer.from([0, 0, 0])]), 'chunk-corrupt');
        const sc = sess(TEXT, 1), big = Buffer.from(sc); big.writeUInt32BE(0x7fffffff, 0);
        await code('a chunk length that runs past the end of the file: chunk-corrupt', Buffer.concat([SIG, IHDR, big, IDAT, IEND]), 'chunk-corrupt');
        const bad = Buffer.from(sc); bad[bad.length - 1] ^= 0xff;
        await code('a wrong CRC on the session chunk: chunk-corrupt', png(IHDR, bad, IDAT, IEND), 'chunk-corrupt');
        const flipped = Buffer.from(sc); flipped[flipped.length - 10] ^= 0x01;   // a payload byte, CRC untouched
        await code('a flipped payload byte (the CRC no longer fits): chunk-corrupt', png(IHDR, flipped, IDAT, IEND), 'chunk-corrupt');
        await code('a PNG with other chunks only (tEXt, XMP iTXt): no-session', png(IHDR, chunk('tEXt', Buffer.from('Software\0x')), itxt('XML:com.adobe.xmp', 0, 0, Buffer.from('<x/>')), IDAT, IEND), 'no-session');
        await code('a plain PNG: no-session', PLAIN, 'no-session');
        await code('the keyword with a suffix is not ours ("WorldOfForms.session2"): no-session', png(IHDR, itxt(KEY + '2', 0, 0, Buffer.from(TEXT)), IDAT, IEND), 'no-session');
        await code('the keyword as a tEXt chunk (not iTXt) is not ours: no-session', png(IHDR, chunk('tEXt', Buffer.from(KEY + '\0' + TEXT.slice(0, 50))), IDAT, IEND), 'no-session');
        await code('compression flag 2: chunk-corrupt', png(IHDR, itxt(KEY, 2, 0, Buffer.from(TEXT)), IDAT, IEND), 'chunk-corrupt');
        await code('flag 1 with method 1: chunk-corrupt', png(IHDR, itxt(KEY, 1, 1, zlib.deflateSync(Buffer.from(TEXT))), IDAT, IEND), 'chunk-corrupt');
        await code('flag 0 with method 1: chunk-corrupt', png(IHDR, itxt(KEY, 0, 1, Buffer.from(TEXT)), IDAT, IEND), 'chunk-corrupt');
        await code('the iTXt head cut off (nothing behind the keyword\'s flag and method): chunk-corrupt', png(IHDR, chunk('iTXt', Buffer.concat([Buffer.from(KEY), Buffer.from([0, 0, 0])])), IDAT, IEND), 'chunk-corrupt');
        await code('the iTXt head without the NUL after the language tag: chunk-corrupt', png(IHDR, chunk('iTXt', Buffer.concat([Buffer.from(KEY), Buffer.from([0, 0, 0]), Buffer.from('de')])), IDAT, IEND), 'chunk-corrupt');
        await code('bad UTF-8 (flag 0, a lone 0xff): chunk-corrupt', png(IHDR, itxt(KEY, 0, 0, Buffer.from([0x7b, 0xff, 0x7d])), IDAT, IEND), 'chunk-corrupt');
        await code('bad UTF-8 after inflating (flag 1): chunk-corrupt', png(IHDR, itxt(KEY, 1, 0, zlib.deflateSync(Buffer.from([0x7b, 0xc3, 0x28, 0x7d]))), IDAT, IEND), 'chunk-corrupt');
        await code('flag 1 with bytes that are no zlib stream: chunk-corrupt', png(IHDR, itxt(KEY, 1, 0, Buffer.from('this is not zlib at all')), IDAT, IEND), 'chunk-corrupt');
        const z = zlib.deflateSync(Buffer.from(TEXT));
        await code('flag 1 with the zlib stream cut in half: chunk-corrupt', png(IHDR, itxt(KEY, 1, 0, z.subarray(0, z.length >> 1)), IDAT, IEND), 'chunk-corrupt');
        await code('flag 1 with a flipped byte inside the zlib data: chunk-corrupt', (() => { const zz = Buffer.from(z); zz[zz.length >> 1] ^= 0xff; return png(IHDR, itxt(KEY, 1, 0, zz), IDAT, IEND); })(), 'chunk-corrupt');
        await code('flag 1 with garbage after the zlib stream: chunk-corrupt', png(IHDR, itxt(KEY, 1, 0, Buffer.concat([z, Buffer.from('trailing')])), IDAT, IEND), 'chunk-corrupt');
        await code('flag 0 chunk over the byte limit (3 x SESSION_MAX_CHARS + 1): session-too-large', png(IHDR, itxt(KEY, 0, 0, Buffer.alloc(CAP + 1, 0x20)), IDAT, IEND), 'session-too-large');
        await code('flag 0 text over SESSION_MAX_CHARS but under the byte limit: session-too-large (parseSession\'s "too-large")', png(IHDR, itxt(KEY, 0, 0, Buffer.alloc(MAX_CHARS + 1, 0x20)), IDAT, IEND), 'session-too-large', null, r => r.parseCode === 'too-large');
        await code('text that is no JSON: invalid (parseCode not-json)', png(IHDR, sess('this is not json'), IDAT, IEND), 'invalid', null, r => r.parseCode === 'not-json');
        await code('JSON that is an array: invalid', png(IHDR, sess('[1,2,3]'), IDAT, IEND), 'invalid', null, r => r.parseCode === 'not-an-object');
        await code('an empty text: invalid (parseCode empty)', png(IHDR, sess(''), IDAT, IEND), 'invalid', null, r => r.parseCode === 'empty');
        await code('an object that is no session: invalid', png(IHDR, sess('{"schema":2,"trailKeys":1}'), IDAT, IEND), 'invalid');
        const withSchema = (k, v) => JSON.stringify(Object.assign(JSON.parse(TEXT), { [k]: v }));
        await code('a newer schema (3): foreign-schema, foundSchema 3, parseCode schema-version', png(IHDR, sess(withSchema('schema', 3), 1), IDAT, IEND), 'foreign-schema', null, r => r.foundSchema === 3 && r.parseCode === 'schema-version');
        await code('the old schema (1): foreign-schema, foundSchema 1', png(IHDR, sess(withSchema('schema', 1)), IDAT, IEND), 'foreign-schema', null, r => r.foundSchema === 1);
        await code('another trail key scheme (2): foreign-schema, parseCode trail-key-version, foundSchema 2', png(IHDR, sess(withSchema('trailKeys', 2)), IDAT, IEND), 'foreign-schema', null, r => r.parseCode === 'trail-key-version' && r.foundSchema === 2);
        await code('a schema that is no number: foreign-schema with foundSchema null', png(IHDR, sess(withSchema('schema', 'two')), IDAT, IEND), 'foreign-schema', null, r => r.foundSchema === null);
        // no DecompressionStream
        const NI = readerWorld({ noInflate: true });
        const noi = await NI.open(png(IHDR, sess(TEXT, 1), IDAT, IEND));
        check('without DecompressionStream a flag 1 chunk gives no-inflate', !noi.ok && noi.code === 'no-inflate', brief(noi));
        const noi0 = await NI.open(png(IHDR, sess(TEXT, 0), IDAT, IEND));
        check('without DecompressionStream a flag 0 chunk is still read', noi0.ok && noi0.text === TEXT, brief(noi0));
        // never throws, never leaks the name
        const odd = [null, undefined, 'a string', 42, {}, [], { length: 3 }, new Uint8Array(1)];
        const outcomes = [];
        for (const x of odd) { try { const r = await R.open(x); outcomes.push(r && r.ok === false); } catch (e) { outcomes.push('threw'); } }
        check('odd arguments (null, a string, a number, objects) never throw, each gives a failure result', outcomes.every(o => o === true), outcomes.join());
        const SECRET = 'geheim-name-4711';
        const outs = [await R.open(good, { name: SECRET + '.png' }), await R.open(PLAIN, { name: SECRET + '.png' }), await R.open(Buffer.from('{}'), { name: SECRET + '.json' }), await R.open(png(IHDR, bad, IEND), { name: SECRET }), await R.open(Buffer.from('xyz'), { name: SECRET })];
        check('the file name appears in no result (success and failures)', outs.every(r => !JSON.stringify(Object.assign({}, r, { snapshot: undefined })).includes(SECRET)) && outs[0].ok, outs.map(brief).join());
    }

    // ---- 3. the order of the chunks ----
    console.log('\n== 3. which chunk counts ==');
    {
        const t1 = TEXT, t2 = JSON.stringify(Object.assign(JSON.parse(TEXT), { activeLayer: 'base', note: 'second' }));
        const behind = await R.open(png(IHDR, IDAT, sess(TEXT, 1), IEND));
        check('the session chunk behind IDAT is found', behind.ok && behind.text === TEXT, brief(behind));
        const two = await R.open(png(IHDR, sess(t1, 0), sess(t2 + ' ', 0), IDAT, IEND));
        check('two chunks of the same name: the FIRST counts', two.ok && two.text === t1, brief(two));
        const firstBad = Buffer.from(sess(t1, 0)); firstBad[firstBad.length - 2] ^= 0xff;
        const fb = await R.open(png(IHDR, firstBad, sess(t1, 0), IDAT, IEND));
        check('first chunk damaged, second fine: still the first counts, so a failure (no silent fallback)', !fb.ok && fb.code === 'chunk-corrupt', brief(fb));
        const idatBad = chunk('IDAT', zlib.deflateSync(Buffer.alloc(14)), { crc: 0x12345678 });
        const ib = await R.open(png(IHDR, sess(TEXT, 1), idatBad, IEND));
        check('a wrong CRC on ANOTHER chunk does not matter (only the chosen chunk is checked, IDAT is not decoded)', ib.ok, brief(ib));
        const garbageIdat = chunk('IDAT', Buffer.from('not an image at all'));
        check('IDAT is never decoded: garbage inside it is fine', (await R.open(png(IHDR, sess(TEXT, 0), garbageIdat, IEND))).ok);
        const extra = Buffer.concat([png(IHDR, sess(TEXT, 0), IDAT, IEND), Buffer.from('trailing junk after IEND')]);
        check('bytes behind IEND are ignored', (await R.open(extra)).ok);
        const many = []; for (let i = 0; i < 20000; i++) many.push(chunk('tEXt', Buffer.from('k\0v')));
        const t0 = process.hrtime.bigint();
        const rm = await R.open(png(IHDR, ...many, sess(TEXT, 0), IDAT, IEND));
        check('20 000 foreign chunks before the session chunk: found', rm.ok, Number(process.hrtime.bigint() - t0) / 1e6 + ' ms');
        const lower = await R.open(png(IHDR, itxt(KEY.toLowerCase(), 0, 0, Buffer.from(TEXT)), IDAT, IEND));
        check('the keyword is case-sensitive', !lower.ok && lower.code === 'no-session');
        check('a language tag and a translated keyword in the chunk are skipped correctly', await (async () => { const r = await R.open(png(IHDR, itxt(KEY, 0, 0, Buffer.from(TEXT), { lang: 'de-DE', trans: 'Sitzung ä' }), IDAT, IEND)); return r.ok && r.text === TEXT; })());
    }

    // ---- 4. the bomb ----
    console.log('\n== 4. a decompression bomb ==');
    {
        const GIB = 1024, t0 = process.hrtime.bigint();
        const bomb = await new Promise((resolve, reject) => {
            const d = zlib.createDeflate({ level: 9 }), parts = [];
            d.on('data', c => parts.push(c)); d.on('end', () => resolve(Buffer.concat(parts))); d.on('error', reject);
            const one = Buffer.alloc(1024 * 1024); let n = 0;
            (function pump() { while (n < GIB) { n++; if (!d.write(one)) return d.once('drain', pump); } d.end(); })();
        });
        info(`the bomb: ${bomb.length} bytes of zlib that inflate to ${GIB} MiB (ratio ${(GIB * 1024 * 1024 / bomb.length).toFixed(0)}:1), made in ${(Number(process.hrtime.bigint() - t0) / 1e6).toFixed(0)} ms`);
        const file = png(IHDR, itxt(KEY, 1, 0, bomb), IDAT, IEND);
        check('the bomb chunk itself is small (under the limit), so only the inflate limit can stop it', bomb.length < CAP && file.length < CAP, file.length + ' bytes');
        if (global.gc) global.gc();
        const base = process.memoryUsage();
        let peakRss = base.rss, peakAb = base.arrayBuffers, peakHeap = base.heapUsed;
        const timer = setInterval(() => { const m = process.memoryUsage(); peakRss = Math.max(peakRss, m.rss); peakAb = Math.max(peakAb, m.arrayBuffers); peakHeap = Math.max(peakHeap, m.heapUsed); }, 2);
        const a = process.hrtime.bigint();
        const r = await R.open(file);
        const ms = Number(process.hrtime.bigint() - a) / 1e6;
        clearInterval(timer);
        const mem = process.memoryUsage();
        check('the bomb is stopped: session-too-large', !r.ok && r.code === 'session-too-large', brief(r));
        const mib = x => (x / 1048576).toFixed(1);
        info(`read of the bomb: ${ms.toFixed(0)} ms; peak rise over the start: rss ${mib(peakRss - base.rss)} MiB, arrayBuffers ${mib(peakAb - base.arrayBuffers)} MiB, heap ${mib(peakHeap - base.heapUsed)} MiB; after: rss ${mib(mem.rss - base.rss)} MiB`);
        check('memory stays small: the peak rise of rss is under 120 MiB (the cap is 6 MiB; a read of the whole bomb would take 1 GiB)', peakRss - base.rss < 120 * 1048576, mib(peakRss - base.rss) + ' MiB');
        check('time stays small: under 10 s', ms < 10000, ms.toFixed(0) + ' ms');
        // the reader still works afterwards, and a second bomb is stopped as well
        check('a normal read right after the bomb works', (await R.open(png(IHDR, sess(TEXT, 1), IDAT, IEND))).ok);
        const r2 = await R.open(file);
        check('the same bomb a second time: stopped again', !r2.ok && r2.code === 'session-too-large');
        // the boundary: exactly CAP bytes pass the inflate step (parseSession then says too long), CAP + 1 are stopped inside it
        const atCap = zlib.deflateSync(Buffer.alloc(CAP, 0x20)), overCap = zlib.deflateSync(Buffer.alloc(CAP + 1, 0x20));
        const rAt = await R.open(png(IHDR, itxt(KEY, 1, 0, atCap), IDAT, IEND)), rOver = await R.open(png(IHDR, itxt(KEY, 1, 0, overCap), IDAT, IEND));
        check('output of exactly the limit passes the inflate step (then parseSession: too long)', !rAt.ok && rAt.code === 'session-too-large' && rAt.parseCode === 'too-large', brief(rAt) + ' ' + rAt.parseCode);
        check('output of the limit plus one byte is stopped inside the inflate step (no parseCode)', !rOver.ok && rOver.code === 'session-too-large' && rOver.parseCode === undefined, brief(rOver));
        // a session that is large but allowed (just under SESSION_MAX_CHARS) still loads: valid JSON padded with blanks
        const pad = TEXT + ' '.repeat(MAX_CHARS - TEXT.length - 10);
        const rb = await R.open(png(IHDR, sess(pad, 1), IDAT, IEND));
        check('a session of nearly SESSION_MAX_CHARS characters (padded) is read', rb.ok && rb.text.length === pad.length, brief(rb));
    }

    // ---- 5. foreign fields, __proto__, limits ----
    console.log('\n== 5. what parseSession does with foreign fields and the limits ==');
    {
        const snap = JSON.parse(TEXT);
        const via = async obj => R.open(png(IHDR, sess(typeof obj === 'string' ? obj : JSON.stringify(obj), 0), IDAT, IEND));
        const foreign = JSON.parse(TEXT); foreign.evil = { x: 1 }; foreign.settings.evilToo = 'y'; foreign.base.evilThree = [1]; foreign.layers.forEach(l => { l.evil = 1; });
        const rf = await via(foreign);
        check('unknown fields at the top, in settings and in the base sheet are dropped (the snapshot is a normalised copy)', rf.ok && !JSON.stringify(rf.snapshot).includes('evil'), brief(rf));
        const gridExtra = JSON.parse(TEXT); gridExtra.settings.grid.extra = 1;
        const rg = await via(gridExtra);
        check('an unknown key INSIDE settings.grid is refused (the one strict place): invalid', !rg.ok && rg.code === 'invalid' && /unknown key/.test(rg.detail), brief(rg) + ' ' + rg.detail);
        // __proto__ as an own key (only JSON.parse can make one)
        const protoText = TEXT.replace(/^\{/, '{"__proto__":{"polluted":"yes"},').replace(/"settings":\{/, '"settings":{"__proto__":{"polluted2":"yes"},');
        const before = Object.keys(Object.prototype).length;
        const rp = await via(protoText);
        check('"__proto__" keys at the top and in settings: read as plain data, Object.prototype is not changed (neither realm)', rp.ok !== undefined && ({}).polluted === undefined && ({}).polluted2 === undefined && Object.keys(Object.prototype).length === before && R.run('({}).polluted === undefined && ({}).polluted2 === undefined && Object.keys(Object.prototype).length === 0'), brief(rp));
        check('...and the snapshot has no such key and no polluted prototype', !rp.ok || (Object.getPrototypeOf(rp.snapshot) === R.run('Object.prototype') || Object.getPrototypeOf(rp.snapshot) === Object.prototype) && !('polluted' in rp.snapshot) && !('polluted2' in rp.snapshot.settings));
        const ctor = TEXT.replace(/^\{/, '{"constructor":{"prototype":{"polluted3":1}},');
        const rc = await via(ctor);
        check('"constructor": {"prototype": ...} as a key does not pollute either', ({}).polluted3 === undefined && R.run('({}).polluted3 === undefined') && (rc.ok || rc.code === 'invalid'), brief(rc));
        // limits, taken from a hostile world: 64 layers, hex order 12, 20 000 connections
        const H = hostileWorld('hex', 12, 1, 64, 20000);
        const hs = H.w.sb.serializeSession(H.w.sb.buildSessionSnapshot(H.w.sb.collectSessionState(), 0));
        check('hostile world: 64 layers, 20 000 base connections, the largest hex order (12): serialises', hs.ok, hs.ok ? hs.text.length + ' chars' : hs.code);
        const rh = await R.open(png(IHDR, sess(hs.text, 1), IDAT, IEND));
        check('...and is read by the reader (64 layers, 20 000 connections: the limits are inclusive)', rh.ok && rh.snapshot.layers.length === 64 && rh.snapshot.base.connections.length === 20000, brief(rh));
        const o65 = JSON.parse(hs.text); o65.layers.push(JSON.parse(JSON.stringify(o65.layers[0])));
        const r65 = await via(o65);
        check('65 layers: invalid', !r65.ok && r65.code === 'invalid', brief(r65) + ' ' + r65.detail);
        const c20001 = JSON.parse(hs.text); c20001.base.connections.push([1, 3]);
        const rc1 = await via(c20001);
        check('20 001 base connections: invalid', !rc1.ok && rc1.code === 'invalid', brief(rc1) + ' ' + rc1.detail);
        const big = JSON.parse(hs.text); big.settings.grid.ordnung = 13;
        const rb13 = await via(big);
        check('hex order 13 (one over the largest): invalid', !rb13.ok && rb13.code === 'invalid', brief(rb13) + ' ' + rb13.detail);
        const bigSize = JSON.parse(TEXT); bigSize.settings.shapeSizeFactor = 101;
        check('shapeSizeFactor 101: invalid', (r => !r.ok && r.code === 'invalid')(await via(bigSize)));
        const bigCanvas = JSON.parse(TEXT); bigCanvas.settings.canvas = { w: 10001, h: 600 };
        check('canvas width 10001: invalid', (r => !r.ok && r.code === 'invalid')(await via(bigCanvas)));
        check('the limits are the ones of core/session.js (64 layers, 20 000 connections, 10 000 canvas)', R.run('SESSION_MAX_LAYERS === 64 && SESSION_MAX_CONNECTIONS === 20000'));
        void snap;
    }

    // ---- 6. the round trip ----
    console.log('\n== 6. the round trip with the real core files ==');
    {
        const norm = text => { const o = JSON.parse(text); delete o.savedAt; if (o.settings) { delete o.settings.uiMode; delete o.settings.exportName; } return JSON.stringify(o); };
        const SCENES = [];
        const reps = w => S.orbitReps(w);
        const scene = (name, build, makeTarget) => SCENES.push({ name, build, makeTarget });
        scene('triangle, 3 lines', () => { const w = S.world('triangle', 3, 3, 'rotation_reflection3'); const r = reps(w); w.run(`connections = ${JSON.stringify([r[0], r[1], r[3]])}; showFaces = true;`); return w; });
        scene('square, 4 lines, curves', () => { const w = S.world('square', 3, 3, 'rotation_reflection6'); const r = reps(w); w.run(`connections = ${JSON.stringify([r[1], r[2], r[4], r[5]])}; curveType = { kind: 'curve' };`); return w; });
        scene('hexagon, 8 lines, faces on', () => { const w = S.world('hex', 3, 3, 'rotation_reflection6'); const r = reps(w); w.run(`connections = ${JSON.stringify(r.slice(0, 8))}; showFaces = true;`); return w; });
        scene('hexagon with colours (Farborgel harmony, gray fill, palette)', () => { const w = S.world('hex', 3, 3, 'rotation_reflection6'); const r = reps(w); w.run(`connections = ${JSON.stringify(r.slice(0, 6))}; showFaces = true;`); S.colorBase(w, { strategy: 'area' }); return w; });
        scene('non-square area (size 4 x 3)', () => { const w = S.world('square', 3, 3, 'rotation_reflection6'); w.run('shapeSizeFactorX = 4; shapeSizeFactorY = 3; canvasW = gridWidth(currentShape, 4, 3); canvasH = gridHeight(currentShape, 4, 3); rebuildGrid(currentShape);'); const r = reps(w); w.run(`connections = ${JSON.stringify([r[1], r[2], r[5]])};`); return w; });
        scene('base + 3 layers + playback layer + timeline + colours + free endpoints + alternative net', () => S.layeredAltNet(S.newCtx()) || lastLayered, null);
        scene('uiMode simple, a lines style, gray tones', () => { const w = S.world('hex', 3, 3, 'rotation_reflection6'); const r = reps(w); w.run(`connections = ${JSON.stringify(r.slice(0, 4))}; uiMode = 'simple'; lineStyle = { visible: true, weight: 5 }; grayTones = 4;`); return w; });
        scene('Truchet (a layer from a motif, group p4, seed 17)', () => { const w = S.world('square', 3, 4, 'none'); w.run(read('core/truchet.js')); w.run('connections = [[2,5],[4,5],[5,6],[5,8]]'); S.addLayer(w, { shape: 'square', order: 3, size: 4, mode: 'none', connections: [[1, 5]] }); w.run("Truchet.configure({group:'p4',seed:17})"); return w; }, () => { const w = S.world('square', 3, 4, 'none'); w.run(read('core/truchet.js')); return w; });
        let lastLayered = null;
        const RT = readerWorld({ truchet: true });
        for (const sc of SCENES) {
            let src;
            if (sc.name.startsWith('base + 3 layers')) { src = S.newCtx(); S.layeredAltNet(src); } else src = sc.build();
            src.run(read('export-meta.js'));
            Object.assign(src.sb, { TextEncoder, Uint8Array, Uint32Array });
            const sr = src.sb.exportMetaSessionText(undefined);
            check(`${sc.name}: the writer's text`, sr.ok, sr.ok ? sr.text.length + ' chars' : sr.code);
            if (!sr.ok) continue;
            for (const flag of [0, 1]) {
                const file = Buffer.from(src.sb.exportMetaPngInsert(new Uint8Array(PLAIN), src.sb.exportMetaSessionChunk(flag === 1 ? await zlibOf(new TextEncoder().encode(sr.text)) : new TextEncoder().encode(sr.text), flag === 1)));
                const rd = await (sc.makeTarget ? RT : R).open(file);
                if (!rd.ok) { check(`${sc.name}, flag ${flag}: read`, false, brief(rd) + ' ' + rd.detail); continue; }
                const tgt = sc.makeTarget ? sc.makeTarget() : S.world('square', 4, 1, 'none');
                const plan = tgt.sb.planSessionRestore(rd.snapshot, { canvasW: tgt.get('canvasW'), canvasH: tgt.get('canvasH') });
                if (!plan.ok) { check(`${sc.name}, flag ${flag}: plan`, false, plan.code + ' ' + plan.detail); continue; }
                const ap = tgt.sb.applySessionSnapshot(rd.snapshot, plan.plan, {}, {});
                const back = tgt.sb.serializeSession(tgt.sb.buildSessionSnapshot(tgt.sb.collectSessionState(undefined), 0));
                const same = back.ok && back.text === sr.text;
                check(`${sc.name}, flag ${flag}: read -> plan -> apply -> serialise gives the same text`, ap.ok && back.ok && norm(back.text) === norm(sr.text), ap.ok ? (same ? 'identical bytes' : back.ok ? 'differs: ' + diffAt(norm(sr.text), norm(back.text)) : 'serialise ' + back.code) : ap.code + ' ' + ap.detail);
            }
        }
        {   // load order: a reader running where core/truchet.js is NOT loaded silently loses settings.truchet (validateSession skips it) - the page loads truchet.js first
            const tsrc = SCENES[SCENES.length - 1].build(); tsrc.run(read('export-meta.js')); Object.assign(tsrc.sb, { TextEncoder, Uint8Array, Uint32Array });
            const tx = tsrc.sb.exportMetaSessionText(undefined).text, f = png(IHDR, sess(tx, 0), IDAT, IEND);
            const without = await R.open(f), withT = await RT.open(f);
            check('load order: with Truchet loaded the block settings.truchet is kept, without it it is dropped silently (P3d-2 must load ui-session-open.js after core/truchet.js)', withT.ok && !!withT.snapshot.settings.truchet && without.ok && !without.snapshot.settings.truchet);
        }
        // uiMode and the name: the text carries uiMode, so a plain apply WOULD switch the interface; the snapshot of the reader is a copy that may be overridden before apply (P3d-2)
        {
            const src = S.world('hex', 3, 3, 'rotation_reflection6'); src.run("uiMode = 'simple'; exportName = 'Sein Name'; connections = [[1, 5]];");
            src.run(read('export-meta.js')); Object.assign(src.sb, { TextEncoder, Uint8Array, Uint32Array });
            const sr = src.sb.exportMetaSessionText(undefined);
            const file = Buffer.from(src.sb.exportMetaPngInsert(new Uint8Array(PLAIN), src.sb.exportMetaSessionChunk(new TextEncoder().encode(sr.text), false)));
            const rd = await R.open(file);
            check('the file carries uiMode "simple" but no exportName (the writer blanks the name)', rd.ok && rd.snapshot.settings.uiMode === 'simple' && rd.snapshot.settings.exportName === undefined, rd.ok ? rd.snapshot.settings.uiMode + ' / ' + JSON.stringify(rd.snapshot.settings.exportName) : brief(rd));
            const mine = () => { const t = S.world('square', 4, 1, 'none'); t.run("uiMode = 'advanced'; exportName = 'Mein Name';"); return t; };
            const t1 = mine(), p1 = t1.sb.planSessionRestore(rd.snapshot, { canvasW: 600, canvasH: 600 });
            t1.sb.applySessionSnapshot(rd.snapshot, p1.plan, {}, {});
            check('applied as it is: the interface mode and the name of the file replace the person\'s (so P3d-2 must override)', t1.get('uiMode') === 'simple' && t1.get('exportName') === '', t1.get('uiMode') + ' / "' + t1.get('exportName') + '"');
            const t2 = mine(), snap2 = JSON.parse(JSON.stringify(rd.snapshot)), p2 = t2.sb.planSessionRestore(snap2, { canvasW: 600, canvasH: 600 });
            snap2.settings.uiMode = t2.get('uiMode'); snap2.settings.exportName = t2.get('exportName');
            const ap2 = t2.sb.applySessionSnapshot(snap2, p2.plan, {}, {});
            check('with the two values overridden in the reader\'s snapshot before apply, the person keeps both, the drawing is the file\'s', ap2.ok && t2.get('uiMode') === 'advanced' && t2.get('exportName') === 'Mein Name' && JSON.stringify(t2.get('connections')) === '[[1,5]]');
        }
    }

    // ---- 7. hostile but valid ----
    console.log('\n== 7. planSessionRestore on hostile but valid sessions (measurement, no limit) ==');
    {
        const rows = [];
        const run = async (label, H) => {
            const ser = H.w.sb.serializeSession(H.w.sb.buildSessionSnapshot(H.w.sb.collectSessionState(), 0));
            if (!ser.ok) { check(`${label}: serialises`, false, ser.code); return; }
            const file = png(IHDR, sess(ser.text, 1), IDAT, IEND);
            const a = process.hrtime.bigint(); const rd = await R.open(file); const tRead = Number(process.hrtime.bigint() - a) / 1e6;
            const b = process.hrtime.bigint(); const pl = rd.ok ? R.sb.planSessionRestore(rd.snapshot, { canvasW: 600, canvasH: 600 }) : null; const tPlan = Number(process.hrtime.bigint() - b) / 1e6;
            const ok = rd.ok && pl && pl.ok;
            const c = process.hrtime.bigint(); const ap = ok ? R.sb.applySessionSnapshot(rd.snapshot, pl.plan, {}, {}) : null; const tApply = Number(process.hrtime.bigint() - c) / 1e6;
            check(`${label}: read, plan and apply succeed`, ok && ap.ok, ok ? '' : (rd.ok ? pl.code : rd.code + ' ' + rd.detail));
            rows.push(`${label.padEnd(58)} nodes ${String(H.n).padStart(4)}, ${String(ser.text.length).padStart(7)} chars: read ${tRead.toFixed(0).padStart(4)} ms, plan ${tPlan.toFixed(0).padStart(4)} ms, apply ${tApply.toFixed(0).padStart(4)} ms`);
        };
        await run('hex order 12, 64 layers, 20 000 connections (limits)', hostileWorld('hex', 12, 1, 64, 20000));
        await run('square order 13, 64 layers, 14 196 connections (all pairs)', hostileWorld('square', 13, 1, 64, 20000));
        await run('triangle order 13, 64 layers, 4 095 connections (all pairs)', hostileWorld('triangle', 13, 1, 64, 20000));
        await run('hex order 9 position 2 (largest), 64 layers, 20 000 connections', hostileWorld('hex', 9, 2, 64, 20000));
        await run('square order 12 position 2 (largest), 64 layers, 20 000 connections', hostileWorld('square', 12, 2, 64, 20000));
        await run('triangle order 12 position 2 (largest), 64 layers, 20 000 connections', hostileWorld('triangle', 12, 2, 64, 20000));
        await run('hex order 12, 64 layers of 2 700 connections (near SESSION_MAX_CHARS)', hostileWorld('hex', 12, 1, 64, 0, 2700));
        rows.forEach(r => info(r));
    }

    // ---- 9. task 286 (P3d-3): the view chunk ----
    console.log('\n== 9. the view chunk (WorldOfForms.view) ==');
    {
        const VK = 'WorldOfForms.view';
        const tlW = S.newCtx(); S.layeredAltNet(tlW);   // a timeline of 2000 + 3500 ms
        const tlText = (() => { const w = writerWorld(); const c = S.newCtx(); S.layeredAltNet(c); c.run(read('export-meta.js')); Object.assign(c.sb, { TextEncoder, Uint8Array, Uint32Array }); const r = c.sb.exportMetaSessionText(undefined); if (!r.ok) throw new Error('writer ' + r.code); return r.text; })();
        const plainText = writerWorld().sb.exportMetaSessionText(undefined).text;   // no timeline
        const view = (text, o) => itxt(VK, (o && o.flag) || 0, (o && o.method) || 0, Buffer.from(text, 'utf8'), o);
        const R = readerWorld();
        const rd = async (...cs) => R.open(png(IHDR, ...cs, IDAT, IEND));
        let r = await rd(sess(tlText, 1));
        check('no view chunk: ok, view null, no warning (the PNG of task 266 loads as before)', r.ok && r.view === null && Array.isArray(r.warnings) && r.warnings.length === 0);
        r = await rd(sess(tlText, 1), view('{"v":1,"timelineMs":2750}'));
        check('a valid view chunk behind the session: view { timelineMs: 2750 }, no warning, the snapshot and the text are the same as without it', r.ok && r.view && r.view.timelineMs === 2750 && r.warnings.length === 0 && r.text === tlText);
        r = await rd(view('{"v":1,"timelineMs":10}'), sess(tlText, 0));
        check('the order of the two chunks does not matter (view in front of the session)', r.ok && r.view && r.view.timelineMs === 10);
        r = await rd(sess(tlText, 1), view('{"v":1,"timelineMs":0}'));
        const r2 = await rd(sess(tlText, 1), view('{"v":1,"timelineMs":5500}'));
        check('the limits are in: 0 and exactly the total (5500) are valid', r.view && r.view.timelineMs === 0 && r2.view && r2.view.timelineMs === 5500);
        r = await rd(sess(tlText, 1), view('{"v":1,"timelineMs":5500.5}'));
        check('too large (5500.5 > 5500): view null, warning "view-invalid", the session loads', r.ok && r.view === null && r.warnings.join() === 'view-invalid' && r.snapshot.timeline !== null);
        r = await rd(sess(tlText, 1), view('{"v":1,"timelineMs":-1}'));
        check('negative: view null with the warning', r.ok && r.view === null && r.warnings.join() === 'view-invalid');
        const bad = ['{"v":1,"timelineMs":"2750"}', '{"v":2,"timelineMs":100}', '{"timelineMs":100}', '{"v":1}', '{"v":1,"timelineMs":null}', '{"v":1,"timelineMs":1e999}', '[1,2]', 'null', '"x"', 'not json', '', '{"v":1,"timelineMs":100'];
        const badOk = [];
        for (const t of bad) { const x = await rd(sess(tlText, 1), view(t)); badOk.push(x.ok && x.view === null && x.warnings.join() === 'view-invalid'); }
        check('invalid content (a string, v 2, no v, no timelineMs, null, Infinity, an array, null, a string, no JSON, empty, cut off): view null + warning, never a failure', badOk.every(Boolean), badOk.join());
        r = await rd(sess(tlText, 1), view('{"v":1,"timelineMs":100}', { crc: 12345 }));
        check('a wrong CRC of the view chunk: view null + warning, the session still loads', r.ok && r.view === null && r.warnings.join() === 'view-invalid');
        r = await rd(sess(tlText, 1), view('{"v":1,"timelineMs":100}', { flag: 1 }));
        check('flag 1 (the writer never compresses it): view null + warning', r.ok && r.view === null && r.warnings.join() === 'view-invalid');
        r = await rd(sess(tlText, 1), view('{"v":1,"timelineMs":100}', { method: 1 }));
        check('method 1: view null + warning', r.ok && r.view === null && r.warnings.join() === 'view-invalid');
        r = await rd(sess(tlText, 1), view('{"v":1,"timelineMs":100,"pad":"' + 'x'.repeat(400) + '"}'));
        check('longer than 256 bytes: not ours, view null + warning', r.ok && r.view === null && r.warnings.join() === 'view-invalid');
        r = await rd(sess(tlText, 1), itxt(VK, 0, 0, Buffer.from([0xff, 0xfe, 0x7b])));
        check('not UTF-8: view null + warning', r.ok && r.view === null && r.warnings.join() === 'view-invalid');
        r = await rd(sess(tlText, 1), itxt(VK.slice(0, -1), 0, 0, Buffer.from('{"v":1,"timelineMs":100}')));
        check('another keyword ("WorldOfForms.vie"): not the view chunk, no warning', r.ok && r.view === null && r.warnings.length === 0);
        r = await rd(sess(tlText, 1), view('{"v":1,"timelineMs":100}'), view('{"v":1,"timelineMs":4000}'));
        check('two view chunks: the first counts', r.view && r.view.timelineMs === 100);
        r = await rd(sess(tlText, 1), view('nonsense'), view('{"v":1,"timelineMs":4000}'));
        check('the first is invalid, the second valid: the first still counts (view null + warning)', r.view === null && r.warnings.join() === 'view-invalid');
        r = await R.open(png(IHDR, sess(tlText, 1), IDAT, view('{"v":1,"timelineMs":2000}'), IEND));
        check('a view chunk behind IDAT is found (as the session chunk is)', r.view && r.view.timelineMs === 2000);
        r = await rd(sess(plainText, 1), view('{"v":1,"timelineMs":0}'));
        check('a session WITHOUT a timeline but with a view chunk: view null + warning, the session loads', r.ok && r.snapshot.timeline === null && r.view === null && r.warnings.join() === 'view-invalid');
        r = await rd(view('{"v":1,"timelineMs":100}'));
        check('a view chunk without a session chunk: still "no-session" (the view alone opens nothing)', r.ok === false && r.code === 'no-session');
        r = await rd(sess(tlText, 1, ), view('{"v":1,"timelineMs":100}', { crc: 1 }), view('{"v":1,"timelineMs":100}'));
        check('a damaged view chunk never turns a good session into a failure (code of the result is ok)', r.ok === true);
        // the round trip with the real writer
        const wr = writerWorld().sb;
        const vtext = wr.exportMetaViewText({ segmentDurationsMs: [2000, 3500], elapsedMs: 2750.5 });
        const chunkBytes = Buffer.from(wr.exportMetaViewChunk(vtext));
        const sessChunk = Buffer.from(wr.exportMetaSessionChunk(new Uint8Array(Buffer.from(tlText, 'utf8')), false));
        r = await R.open(png(IHDR, sessChunk, chunkBytes, IDAT, IEND));
        check('round trip: the real writer\'s chunk (export-meta.js) reads back as the same value (2750.5)', r.ok && r.view && r.view.timelineMs === 2750.5 && PNGC.parsePng(png(IHDR, sessChunk, chunkBytes, IDAT, IEND)).chunks.every(c => c.crcOk));
        check('the result of a failure has no view (the failure shape is unchanged)', (await R.open(PLAIN)).view === undefined);
    }

    // ---- 8. the file ----
    console.log('\n== 8. the file itself ==');
    {
        const src = read('ui-session-open.js');
        const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ [^\n]*$/gm, '');
        check('no DOM, no p5, no storage: no document, window, localStorage, sessionStorage, createCanvas', !/\b(document|window|localStorage|sessionStorage|createCanvas|navigator|location)\b/.test(code));
        check('nothing is executed from the file: no eval, no Function constructor, no setTimeout, no innerHTML, no import()', !/\beval\s*\(|\bnew\s+Function\b|\bFunction\s*\(|setTimeout|innerHTML|insertAdjacentHTML|\bimport\s*\(|document\.write/.test(code));
        // task 286: the second JSON.parse is the one of the tiny view chunk ({"v":1,"timelineMs":n}, at most 256 bytes); the session text still goes through parseSession alone
        check('the only parser of the session text is parseSession (JSON.parse: one on the failure path for the schema number, one for the view chunk of at most 256 bytes)', (code.match(/JSON\.parse/g) || []).length === 2 && /parseSession\(text\)/.test(code) && /SESSION_OPEN_VIEW_MAX = 256/.test(src));
        check('the name is only tested against ".json", never copied (opts.name appears once, in the ending test)', (code.match(/o\.name/g) || []).length === 2 && /\\\.json\$\/i\.test\(o\.name\)/.test(code));
        check('task 283: only index.html loads it (after core/session.js and core/truchet.js, see test-open-file.js); gallery.html and the Harmony page do not', read('index.html').includes('ui-session-open.js') && ['gallery.html', 'color-harmony/ui/index.html'].every(f => !read(f).includes('ui-session-open.js')));
        check('the file starts no p5 names (setup, draw, preload) and has no top-level let/const that a second load would clash with (var and function only)', !/^(let|const|class)\s/m.test(src) && !/\b(function\s+(setup|draw|preload)|var\s+(setup|draw))\b/.test(src));
        check('loading it twice into one context works (var and function only)', (() => { const w = readerWorld(); try { w.run(read('ui-session-open.js')); return true; } catch (e) { return false; } })());
    }

    console.log(`\n${checks - failures}/${checks} checks passed`);
    process.exit(failures ? 1 : 0);
})();

// a world with the largest grid of a shape, `layers` layers of the same, and `conns` base connections (the first pairs of node ids); perLayer: that many connections in each layer instead
function hostileWorld(shape, order, lage, layers, conns, perLayer) {
    const w = S.newCtx();
    w.run(`currentShape = '${shape}'; projectGridSpec(${lage === 2 ? `Object.assign(fromLegacy('${shape}', ${order}), { lage: 2 })` : `fromLegacy('${shape}', ${order})`}); shapeSizeFactor = 3; canvasW = 600; canvasH = 600; symmetryMode = 'none'; rebuildGrid('${shape}');`);
    const pairs = (n, k) => { const list = []; for (let a = 1; a <= n && list.length < k; a++) for (let b = a + 1; b <= n && list.length < k; b++) list.push([a, b]); return list; };
    for (let i = 0; i < layers; i++) S.addLayer(w, { shape, order, size: 3, mode: 'none', connections: perLayer ? pairs(w.get('nodes.length'), perLayer) : [] });
    const n = w.get('nodes.length');
    if (conns) w.run(`connections = ${JSON.stringify(pairs(n, conns))};`);
    return { w, n };
}
