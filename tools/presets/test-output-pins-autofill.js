/**
 * tools/presets/test-output-pins-autofill.js - task 184. The OUTPUT fingerprint of auto-fill ("background as area"), the field ON (the ten presets, field off, stay with test-output-pins.js / K-1).
 *   node tools/presets/test-output-pins-autofill.js            check the pins
 *   node tools/presets/test-output-pins-autofill.js --update   re-pin deliberately (prints old -> new per case)
 *   node tools/presets/test-output-pins-autofill.js --images DIR   writes <case>-off.svg and <case>-on.svg (cream paper, so a white background face shows) and index.html
 *
 * Cases (all with two inner lines and NO outline line; "off" = the same scene without the field, only used for the comparison and the pictures):
 *   einzelblatt   square, mirror, flat
 *   drehung       square, rotation only
 *   sinus         square, mirror, Field net (sine)
 *   projektiv     square, mirror, Field net (projective)
 *   komposition-beide      base + a layer offset by 100/100, both with the field
 *   komposition-ausnahme   the same, the layer WITHOUT the field (base has the background, the layer is drawn on it)
 * Per case: SHA-256 of generateSVGString() and of buildExportData(null) without exportedAt (numbers rounded to 1e-6), as in test-output-pins.js.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const PINS = path.join(__dirname, 'output-pins-autofill.json');
const F = require('../session/fixtures.js');
const S = require('../session/scenarios.js');
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const J = JSON.stringify;
const E = [[3, 8], [8, 14]];

function normalize(v, where) {
    if (typeof v === 'number') { if (!Number.isFinite(v)) throw new Error('non-finite number (' + v + ') at ' + where); const r = Math.round(v * 1e6) / 1e6; return r === 0 ? 0 : r; }
    if (Array.isArray(v)) return v.map((x, i) => normalize(x, where + '[' + i + ']'));
    if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) o[k] = normalize(v[k], where + '.' + k); return o; }
    return v;
}
function mk(paper) {
    const ctx = F.makeContext({ state: true, export: true });
    const sb = ctx.sb;
    Object.assign(sb, { width: 600, height: 600, document: { body: {} }, getComputedStyle: () => ({ getPropertyValue: () => paper || '#ffffff' }), CLOSE: 'close', floor: Math.floor, ceil: Math.ceil, min: Math.min, max: Math.max });
    ['fill', 'noFill', 'beginShape', 'vertex', 'endShape', 'push', 'pop', 'noStroke', 'stroke', 'ellipse', 'rect', 'line', 'bezier'].forEach(n => { sb[n] = () => { }; });
    return ctx;
}
// a preset session with two inner lines and the field on/off
function fromPreset(file, on, paper) {
    const ctx = mk(paper), sb = ctx.sb;
    const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'presets', file), 'utf8'));
    raw.base.connections = E.map(c => c.slice()); raw.base.faceAssignments = []; raw.base.redoStack = [];
    if (on) raw.settings.autoFill = true;
    const parsed = sb.parseSession(J(raw));
    const plan = sb.planSessionRestore(parsed.snapshot, { canvasW: 600, canvasH: 600 });
    const r = sb.applySessionSnapshot(parsed.snapshot, plan.plan, S.fakeHooks(ctx, null, S.uiOf(ctx, null, null), { skipCheck: true }));
    if (!r.ok) throw new Error('apply failed ' + file);
    return ctx;
}
function composition(baseOn, layerOn, paper) {
    const ctx = mk(paper);
    S.reset(ctx, 'square', 3, 3, 'rotation_reflection6');
    const reps = S.orbitReps(ctx), conns = [reps[Math.min(2, reps.length - 1)], reps[Math.min(5, reps.length - 1)]];
    ctx.run(`connections = ${J(conns)}; showFaces = true; showNodes = false; baseAutoFill = ${baseOn}; baseFaceAssignments = new Map(); grayTones = 8;`);
    S.addLayer(ctx, { shape: 'square', order: 3, size: 3, offsetX: 100, offsetY: 100, showFaces: true, connections: conns });
    ctx.run(`additionalLayers[0].autoFill = ${layerOn};`);
    return ctx;
}
const CASES = {
    'einzelblatt': on => paper => fromPreset('quadrat-spiegelung-flaeche.session.json', on, paper),
    'drehung': on => paper => fromPreset('quadrat-drehung-flaeche.session.json', on, paper),
    'sinus': on => paper => fromPreset('quadrat-spiegelung-sinus.session.json', on, paper),
    'projektiv': on => paper => fromPreset('quadrat-spiegelung-projektiv.session.json', on, paper),
    'komposition-beide': on => paper => composition(on, on, paper),
    'komposition-ausnahme': on => paper => composition(on, false, paper),
};
function compute(name, on, paper) {
    try {
        const ctx = CASES[name](on)(paper);
        const svg = ctx.get('generateSVGString()');
        const ex = ctx.sb.buildExportData(null); delete ex.exportedAt;
        return { svg: sha(svg), export: sha(J(normalize(JSON.parse(J(ex)), 'export'))), polygons: (svg.match(/<polygon /g) || []).length, paths: (svg.match(/<path /g) || []).length, _svg: svg };
    } catch (e) { return { error: String(e && e.message || e).split('\n')[0] }; }
}
const strip = r => r.error ? r : { svg: r.svg, export: r.export, polygons: r.polygons, paths: r.paths };
const names = Object.keys(CASES);
const short = h => (h || '-').slice(0, 10);
const args = process.argv.slice(2);

if (args.includes('--images')) {
    const dir = path.resolve(args[args.indexOf('--images') + 1]); fs.mkdirSync(dir, { recursive: true });
    const inl = t => t.replace(/<\?xml[^>]*>\s*/, '').replace(/<svg /, '<svg style="width:420px;height:auto;border:1px solid #999;background:#fff" ');   // inline, so the page works as a static snapshot
    let html = '<!doctype html><meta charset="utf-8"><title>Auto-Fill, Fingerabdruck-Fälle</title><body style="font-family:Helvetica,Arial,sans-serif;background:#f2f2f0;margin:24px"><h1>Auto-Fill: die sechs Fingerabdruck-Fälle (links Feld aus, rechts Feld an)</h1><p>Papier ist Creme (#f4efe3); eine weiße Fläche ist der Hintergrund als Fläche.</p>\n';
    for (const n of names) {
        const off = compute(n, false, '#f4efe3'), on = compute(n, true, '#f4efe3');
        fs.writeFileSync(path.join(dir, n + '-off.svg'), off._svg); fs.writeFileSync(path.join(dir, n + '-on.svg'), on._svg);
        html += `<h2>${n}</h2><p>aus: ${off.polygons} Flächen · an: ${on.polygons} Flächen</p><div style="display:flex;gap:16px">${inl(off._svg)}${inl(on._svg)}</div>\n`;
    }
    fs.writeFileSync(path.join(dir, 'index.html'), html + '</body>\n');
    console.log('written ' + dir); process.exit(0);
}

const now = {}; names.forEach(n => { now[n] = strip(compute(n, true)); });

if (args.includes('--update')) {
    const bad = Object.entries(now).filter(([, v]) => v.error);
    if (bad.length) { bad.forEach(([s, v]) => console.log(`ERROR  ${s}: ${v.error}`)); console.log('not written'); process.exit(1); }
    const old = fs.existsSync(PINS) ? JSON.parse(fs.readFileSync(PINS, 'utf8')).cases || {} : {};
    let changed = 0;
    for (const s of names) {
        const o = old[s], n = now[s];
        const parts = ['svg', 'export'].filter(k => !o || o[k] !== n[k]).map(k => `${k} ${short(o && o[k])} -> ${short(n[k])}`);
        if (parts.length) { changed++; console.log(`CHANGED  ${s}: ${parts.join('; ')}`); }
    }
    if (!changed) { console.log('no change, nothing written'); process.exit(0); }
    let commit = 'unknown';
    try { commit = execSync('git rev-parse --short HEAD', { cwd: ROOT }).toString().trim() + (execSync('git status --short', { cwd: ROOT }).toString().trim() ? ' (+ uncommitted changes)' : ''); } catch (e) { /* no git */ }
    fs.writeFileSync(PINS, J({
        note: 'Output pins of auto-fill ("background as area", task 184), the field ON: per case SHA-256 of generateSVGString() and of buildExportData(null) without exportedAt (1e-6 rounded). Computed headless by tools/presets/test-output-pins-autofill.js on Node ' + process.version + ' (' + process.platform + '). The ten presets with the field OFF are pinned by output-pins.json. Re-pin only on a deliberate change: node tools/presets/test-output-pins-autofill.js --update.',
        measuredOn: commit, node: process.version, cases: now }, null, 2) + '\n');
    console.log(`written ${PINS} (${changed} changed)`); process.exit(0);
}

let checks = 0, failures = 0;
const check = (name, ok, detail) => { checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); };
const have = fs.existsSync(PINS);
check('pin file exists', have);
if (!have) { console.log('create it: node tools/presets/test-output-pins-autofill.js --update'); process.exit(1); }
const pins = JSON.parse(fs.readFileSync(PINS, 'utf8')), pinned = pins.cases || {};
check('pins: exactly the six cases', J(Object.keys(pinned).sort()) === J(names.slice().sort()));
check('pins: svg and export are SHA-256 hex, polygons and paths are integers', names.every(s => pinned[s] && /^[0-9a-f]{64}$/.test(pinned[s].svg) && /^[0-9a-f]{64}$/.test(pinned[s].export) && Number.isInteger(pinned[s].polygons) && Number.isInteger(pinned[s].paths)));
const bad = [];
for (const s of names) {
    const n = now[s], o = pinned[s];
    if (n.error) { bad.push(`${s}: does not build (${n.error})`); continue; }
    for (const k of ['svg', 'export']) if (o && n[k] !== o[k]) bad.push(`${s}: ${k} hash ${short(o[k])} -> ${short(n[k])}, polygons ${o.polygons} -> ${n.polygons}, paths ${o.paths} -> ${n.paths}`);
}
check('output: every case builds and svg + export hash equal the pins', bad.length === 0, bad.length ? bad.length + ' difference(s)' : names.length + ' cases x 2 hashes');
bad.forEach(b => console.log('  ' + b));
const again = {}; names.forEach(n => { again[n] = strip(compute(n, true)); });
check('determinism: a second run gives the same hashes', J(now) === J(again));
// the field changes the picture (the pins are not the pins of today's output) and adds faces
const offRes = {}; names.forEach(n => { offRes[n] = strip(compute(n, false)); });
check('every case with the field on differs from the same scene with it off (svg and export) and has more polygons',
    names.every(n => !now[n].error && !offRes[n].error && now[n].svg !== offRes[n].svg && now[n].export !== offRes[n].export && now[n].polygons > offRes[n].polygons),
    names.map(n => n + ' ' + offRes[n].polygons + '->' + now[n].polygons).join(', '));
check('the exception case differs from the case with the field on both sheets', now['komposition-ausnahme'].svg !== now['komposition-beide'].svg);
console.log(`\n${checks - failures}/${checks} checks passed`);
process.exit(failures ? 1 : 0);
