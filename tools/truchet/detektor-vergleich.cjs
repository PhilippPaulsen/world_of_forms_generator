// Task 197: Gleichheitsvergleich des Symmetrie-Detektors (hexDetect) mit und ohne Gruppenabschluss.
// Je Fall drei getrennte vm-Welten: alt (TRUCHET_DETECT_CLOSURE=false), neu (Standard) und Prüfmodus (TRUCHET_DETECT_VERIFY=true, spurt jede Abkürzung nach).
// Verglichen wird ein SHA-256 über Fehlerstatus, Verfügbarkeiten, Kanten, quarterFaces, Erzeuger (trailOps), Variante und Stufe.
//   node tools/truchet/detektor-vergleich.cjs --set stichprobe|hauptfall|hex|quadrat|dreieck [--jobs 5] [--out datei.jsonl] [--timeout 1800] [--no-stop]
//   PHILIPP=/pfad/i-t4-dreieck-philipp.json   nimmt Philipps Datei als weitere Dreiecksbasis (fehlt die Variable, wird sie übersprungen)
// Bei der ersten Abweichung (oder einem Prüfmodus-Fehler) hält das Skript an (Exitcode 2), außer mit --no-stop.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { read } = require('../session/fixtures.js');
const { world, orbitReps } = require('../session/scenarios.js');

const FIX = path.join(__dirname, 'fixtures');
const SIZE_KEY = { triangle: 'triangleSize', hex: 'hexSize', square: 'quarterSize' };

// ---- Basen ------------------------------------------------------------------------------------------------------------------
function fixtureBase(file, shape) {
  return { shape, build(ctx) {
    const f = JSON.parse(fs.readFileSync(file, 'utf8')), m = f.meta;
    if (m.grid) ctx.run('projectGridSpec(' + JSON.stringify(m.grid) + '); rebuildGrid(' + JSON.stringify(shape) + '); shapeSizeFactor = ' + (m.shapeSizeFactor || 5) + ';');
    ctx.run('connections = ' + JSON.stringify(f.geometry.edges) + '; showFaces = true; baseAutoFill = ' + JSON.stringify(m.autoFill !== false) + '; lineStyle.visible = true;');
    const fc = (m.faceColoring && m.faceColoring.base) || [];
    if (fc.length) ctx.run('faceAssignmentsFor("base").clear(); for (const a of ' + JSON.stringify(fc) + ') setFaceAssignment(faceAssignmentsFor("base"), a.trail, a);');
  }, world: () => { const m = JSON.parse(fs.readFileSync(file, 'utf8')).meta; return [shape, (m.grid && m.grid.ordnung) || 4, m.shapeSizeFactor || 5, m.symmetryMode || 'none']; } };
}
function lineBase(shape, order, size, mode, pick) {
  return { shape, world: () => [shape, order, size, mode], build(ctx) {
    ctx.run('projectGridSpec({ shape: ' + JSON.stringify(shape) + ', ordnung: ' + order + ', lage: 1 }); rebuildGrid(' + JSON.stringify(shape) + '); shapeSizeFactor = ' + size + ';');
    const conn = typeof pick === 'function' ? pick(ctx) : pick;
    ctx.run('connections = ' + JSON.stringify(conn) + '; showFaces = true; baseAutoFill = true; lineStyle.visible = true;');
  } };
}
const rep = i => ctx => { const r = orbitReps(ctx); return [r[Math.min(i, r.length - 1)]]; };
const BASES = {
  // Szene „Linie“ (Task 194/196): Dreieck O4, Lage 1, Größe 5, rotation_reflection6, Basislinie [11,10]
  'tri-linie': lineBase('triangle', 4, 5, 'rotation_reflection6', [[11, 10]]),
  'tri-linie-o3': lineBase('triangle', 3, 5, 'rotation3', rep(3)),
  'tri-linie-o5': lineBase('triangle', 5, 4, 'none', rep(5)),
  'tri-drehling': fixtureBase(path.join(FIX, 'i-t4-triangle-drehling.json'), 'triangle'),
  'tri-frei': fixtureBase(path.join(FIX, 'i-t4-triangle-frei.json'), 'triangle'),
  'tri-pfall': fixtureBase(path.join(FIX, 'i-t4-triangle-philipp-fall.json'), 'triangle'),
  'hex-drehling': fixtureBase(path.join(FIX, 'i-t4-hex-drehling.json'), 'hex'),
  'hex-frei': fixtureBase(path.join(FIX, 'i-t4-hex-frei.json'), 'hex'),
  'hex-linie': lineBase('hex', 3, 5, 'rotation_reflection6', rep(3)),
  'sq-kreuz': lineBase('square', 3, 4, 'none', [[2, 5], [4, 5], [5, 6], [5, 8]]),
  'sq-drehling': fixtureBase(path.join(FIX, 'i-t4-square-drehling.json'), 'square'),
  'sq-frei': fixtureBase(path.join(FIX, 'i-t4-square-frei.json'), 'square'),
};
if (process.env.PHILIPP && fs.existsSync(process.env.PHILIPP)) BASES['tri-philipp'] = fixtureBase(process.env.PHILIPP, 'triangle');

// ---- Eine Welt je Modus ----------------------------------------------------------------------------------------------------------
const SRC = read('core/truchet.js');
function makeCtx(baseName, mode) {
  const b = BASES[baseName];
  const ctx = world(...b.world());
  Object.assign(ctx.sb, { performance, structuredClone, SESSION_MAX_FREE_NODES: 5000 });
  if (mode === 'old') ctx.sb.TRUCHET_DETECT_CLOSURE = false;
  if (mode === 'verify') ctx.sb.TRUCHET_DETECT_VERIFY = true;
  ctx.run(SRC);
  b.build(ctx);
  // Auto-Fill-Zuweisungen wie in der App vor dem ersten Lauf (Vorlauf mit kleinster Größe, dann aus: Zustand und Cache leer).
  const pre = { enabled: true, quarterOnSquare: true, free: true, seed: 0, [SIZE_KEY[b.shape]]: b.shape === 'square' ? 2 : 1 };
  try { ctx.run('Truchet.configure(' + JSON.stringify(pre) + ')'); } catch (e) { /* Vorlauf darf scheitern */ }
  ctx.run('Truchet.configure({ enabled: false })');
  return ctx;
}
function groupsOf(shape) {
  const api = makeCtx(shape === 'triangle' ? 'tri-linie' : shape === 'hex' ? 'hex-linie' : 'sq-kreuz', 'new');
  if (shape === 'square') return api.run('Truchet.squareGroups.slice()');
  const fam = api.run('JSON.parse(JSON.stringify(Truchet.' + (shape === 'triangle' ? 'triangleFamilies' : 'hexFamilies') + '))');
  return Object.entries(fam).flatMap(([g, ds]) => ds.map(d => d ? g + '_' + d : g));
}
const FP = `(() => { const s = Truchet.state, L = s && s.layer, ok = s && !s.error && L, q = ok && L.quarterResult;
  const a = s && s.availability ? Object.keys(s.availability).sort().map(k => [k, s.availability[k]]) : null;
  return JSON.stringify({ e: s ? s.error : null, a, c: ok ? L.connections : null, f: ok ? L.quarterFaces || null : null, o: ok ? L.trailOps || null : null,
    v: q ? q.variant : null, st: q ? q.stage : null }); })()`;
function solve(ctx, shape, group, size, free, seed) {
  const t = performance.now();
  let thrown = null;
  try { ctx.run('Truchet.configure(' + JSON.stringify({ enabled: true, quarterOnSquare: true, group, [SIZE_KEY[shape]]: size, free, seed }) + ')'); }
  catch (e) { thrown = String(e && e.message || e); }
  const ms = performance.now() - t;
  const fp = crypto.createHash('sha256').update((thrown ? 'THROWN:' + thrown + '|' : '') + ctx.run(FP)).digest('hex').slice(0, 16);
  return { fp, ms: Math.round(ms), err: thrown || ctx.get('Truchet.state && Truchet.state.error') || '' };
}
// Ein Fall: Basis, Gruppe, Größe, frei; Seeds warm in einer Welt je Modus (Pool seedunabhängig) oder kalt (eine Welt je Seed).
function runUnit(u) {
  const shape = BASES[u.base].shape, modes = u.modes || ['old', 'new', 'verify'], out = [];
  const worlds = {};
  for (const seed of u.seeds) {
    const row = { seed, fp: {}, ms: {}, err: {} };
    for (const m of modes) {
      if (u.cold || !worlds[m]) worlds[m] = makeCtx(u.base, m);
      const r = solve(worlds[m], shape, u.group, u.size, u.free, seed);
      row.fp[m] = r.fp; row.ms[m] = r.ms; row.err[m] = r.err;
    }
    if (worlds.verify) { row.verifySkips = worlds.verify.get('globalThis.TRUCHET_DETECT_VERIFY_SKIPS || 0'); row.verifyFails = worlds.verify.get('globalThis.TRUCHET_DETECT_VERIFY_FAILS || 0'); }
    row.same = modes.every(m => row.fp[m] === row.fp[modes[0]]) && !row.verifyFails;
    out.push(row);
  }
  return { ...u, rows: out, same: out.every(r => r.same) };
}

// ---- Mengen ---------------------------------------------------------------------------------------------------------------------
const SEEDS = [0, 1, 2, 3, 4];
function matrix(bases, shape, sizes, modes) {
  const units = [];
  for (const base of bases) for (const group of groupsOf(shape)) for (const size of sizes) for (const free of [false, true])
    units.push({ base, group, size, free, seeds: SEEDS, modes });
  return units;
}
function triBases() { return Object.keys(BASES).filter(b => BASES[b].shape === 'triangle'); }
function sets(name) {
  if (name === 'hauptfall') return [{ base: 'tri-linie', group: 'p6', size: 3, free: false, seeds: [0, 1, 2], modes: ['old', 'new', 'verify'], cold: true }];
  if (name === 'stichprobe') {
    // 200 kalte Einzelfälle aus der Dreiecksmatrix, feste Auswahl (LCG), nur alt gegen neu.
    const all = [];
    for (const base of triBases()) for (const group of groupsOf('triangle')) for (const size of [1, 2, 3, 4]) for (const free of [false, true]) for (const seed of SEEDS)
      all.push({ base, group, size, free, seeds: [seed], modes: ['old', 'new'], cold: true });
    let x = 197; const pick = [];
    while (pick.length < 200 && all.length) { x = (x * 1103515245 + 12345) % 2147483648; pick.push(all.splice(x % all.length, 1)[0]); }
    return pick;
  }
  if (name === 'hex') return matrix(['hex-drehling', 'hex-frei', 'hex-linie'], 'hex', [1, 2, 3], ['old', 'new', 'verify']);
  if (name === 'quadrat') return matrix(['sq-kreuz', 'sq-drehling', 'sq-frei'], 'square', [2, 3, 4], ['old', 'new']);
  if (name === 'dreieck') return matrix(triBases(), 'triangle', [1, 2, 3, 4], ['old', 'new', 'verify']);
  throw Error('unbekannte Menge ' + name);
}

// ---- Steuerung ------------------------------------------------------------------------------------------------------------------
function arg(name, dflt) { const i = process.argv.indexOf('--' + name); return i < 0 ? dflt : process.argv[i + 1]; }
async function main() {
  if (process.argv[2] === '--unit') { process.stdout.write(JSON.stringify(runUnit(JSON.parse(process.argv[3]))) + '\n'); return; }
  const set = arg('set', 'stichprobe'), jobs = Number(arg('jobs', 5)), timeout = Number(arg('timeout', 1800)) * 1000;
  const out = arg('out', null), stop = !process.argv.includes('--no-stop');
  const units = sets(set), started = Date.now();
  let next = 0, done = 0, diffs = 0, timeouts = 0, halted = false;
  const running = new Set();
  const write = line => { if (out) fs.appendFileSync(out, line + '\n'); };
  console.log(`Menge ${set}: ${units.length} Fälle, ${jobs} Prozesse`);
  await new Promise(resolve => {
    function launch() {
      while (!halted && running.size < jobs && next < units.length) {
        const u = units[next++];
        const child = spawn(process.execPath, [__filename, '--unit', JSON.stringify(u)], { env: process.env });
        let buf = '';
        child.stdout.on('data', d => { buf += d; });
        child.stderr.on('data', () => {});
        const timer = setTimeout(() => { child.timedOut = true; child.kill('SIGKILL'); }, timeout);
        running.add(child);
        child.on('close', () => {
          clearTimeout(timer); running.delete(child); done++;
          let r;
          if (child.timedOut) { r = { ...u, timeout: true }; timeouts++; }
          else try { r = JSON.parse(buf.trim().split('\n').pop()); } catch (e) { r = { ...u, crash: buf.slice(-500) }; }
          write(JSON.stringify(r));
          if (r.same === false || r.crash) {
            diffs++;
            console.log('ABWEICHUNG: ' + JSON.stringify({ base: u.base, group: u.group, size: u.size, free: u.free, rows: r.rows, crash: r.crash }));
            if (stop) { halted = true; for (const c of running) c.kill('SIGKILL'); }
          }
          if (done % 25 === 0 || done === units.length) console.log(`${done}/${units.length} fertig, ${diffs} Abweichungen, ${timeouts} Zeitüberschreitungen, ${Math.round((Date.now() - started) / 1000)} s`);
          if ((halted && !running.size) || (next >= units.length && !running.size)) resolve(); else launch();
        });
      }
    }
    launch();
  });
  const summary = { set, units: units.length, done, diffs, timeouts, halted, seconds: Math.round((Date.now() - started) / 1000) };
  console.log('ERGEBNIS ' + JSON.stringify(summary));
  process.exitCode = diffs ? 2 : 0;
}
module.exports = { BASES, makeCtx, solve, runUnit, groupsOf };
if (require.main === module) main();
