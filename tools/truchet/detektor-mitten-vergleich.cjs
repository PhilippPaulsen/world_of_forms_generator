// Task 211: Gleichheitsvergleich des Mittenfilters in hexDetect (H4). Je Fall getrennte vm-Welten:
//   aus  = TRUCHET_DETECT_MIDS=false (Stand vor 211)
//   an   = Voreinstellung
//   pruef= an + TRUCHET_DETECT_VERIFY=true (jede Verwerfung und jede Abschluss-Abkürzung wird nachgespurt, Fehler wirft 'mids'/'closure')
//   oa   = TRUCHET_DETECT_CLOSURE=false, Mitten an;  ooa = Abschluss aus, Mitten aus (Kreuzprobe E)
// Fingerabdruck wie in detektor-vergleich.cjs (Fehler, Verfügbarkeiten, Kanten, quarterFaces, trailOps, Variante, Stufe). Zähler aus TRUCHET_DETECT_MIDS_STATS.
//   node tools/truchet/detektor-mitten-vergleich.cjs --set stichprobe|hauptfall|hex|quadrat|dreieck|kreuz [--jobs 5] [--out datei.jsonl] [--timeout 3600] [--no-stop]
//   PHILIPP=/pfad/i-t4-dreieck-philipp.json   nimmt Philipps Datei als weitere Dreiecksbasis (fehlt die Variable, wird sie übersprungen)
// Bei der ersten Abweichung oder einem Prüffehler hält das Skript an (Exitcode 2), außer mit --no-stop. detektor-vergleich.cjs bleibt unverändert.
'use strict';
const fs = require('fs');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { read } = require('../session/fixtures.js');
const { world } = require('../session/scenarios.js');
const { BASES, groupsOf } = require('./detektor-vergleich.cjs');

const SIZE_KEY = { triangle: 'triangleSize', hex: 'hexSize', square: 'quarterSize' };
const SRC_DEFAULT = read('core/truchet.js');
const MODES = {
  aus: { TRUCHET_DETECT_MIDS: false },
  an: {},
  pruef: { TRUCHET_DETECT_VERIFY: true },
  oa: { TRUCHET_DETECT_CLOSURE: false },
  ooa: { TRUCHET_DETECT_CLOSURE: false, TRUCHET_DETECT_MIDS: false },
};
// src: optional andere Quelle (Sabotage im Test)
function makeCtx(baseName, mode, src) {
  const b = BASES[baseName];
  const ctx = world(...b.world());
  Object.assign(ctx.sb, { performance, structuredClone, SESSION_MAX_FREE_NODES: 5000 }, MODES[mode]);
  ctx.run(src || SRC_DEFAULT);
  b.build(ctx);
  const pre = { enabled: true, quarterOnSquare: true, free: true, seed: 0, [SIZE_KEY[b.shape]]: b.shape === 'square' ? 2 : 1 };
  try { ctx.run('Truchet.configure(' + JSON.stringify(pre) + ')'); } catch (e) { /* Vorlauf darf scheitern */ }
  ctx.run('Truchet.configure({ enabled: false })');
  ctx.sb.TRUCHET_DETECT_MIDS_STATS = {};   // Zähler erst für den gemessenen Lauf
  ctx.sb.TRUCHET_DETECT_MIDS_FAILS = 0; ctx.sb.TRUCHET_DETECT_VERIFY_FAILS = 0;
  return ctx;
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
  const err = thrown || ctx.get('Truchet.state && Truchet.state.error') || '';
  return { fp, ms: Math.round(ms), err, variant: ctx.get('Truchet.state && Truchet.state.layer && Truchet.state.layer.quarterResult && Truchet.state.layer.quarterResult.variant') || null };
}
// Ein Fall: Basis, Gruppe, Größe, frei; Seeds warm in einer Welt je Modus oder kalt (u.cold). u.src: Quelle für alle Modi außer 'aus' (Sabotage).
function runUnit(u) {
  const shape = BASES[u.base].shape, modes = u.modes || ['aus', 'an', 'pruef'], out = [];
  const worlds = {};
  for (const seed of u.seeds) {
    const row = { seed, fp: {}, ms: {}, err: {}, stats: {} };
    for (const m of modes) {
      if (u.cold || !worlds[m]) worlds[m] = makeCtx(u.base, m, m === 'aus' ? null : u.src);
      const w = worlds[m];
      const r = solve(w, shape, u.group, u.size, u.free, seed);
      row.fp[m] = r.fp; row.ms[m] = r.ms; row.err[m] = r.err;
      row.stats[m] = JSON.parse(JSON.stringify(w.sb.TRUCHET_DETECT_MIDS_STATS || {}));
      if (m === 'pruef') { row.midsFails = w.sb.TRUCHET_DETECT_MIDS_FAILS || 0; row.closureFails = w.sb.TRUCHET_DETECT_VERIFY_FAILS || 0; }
    }
    row.same = modes.every(m => row.fp[m] === row.fp[modes[0]]) && !row.midsFails && !row.closureFails;
    out.push(row);
  }
  return { ...u, src: undefined, rows: out, same: out.every(r => r.same) };
}

// ---- Mengen (Abschnitt 4 des Plans) ----------------------------------------------------------------------------------------
const SEEDS = [0, 1, 2, 3, 4];
function matrix(bases, shape, sizes, modes, seeds = SEEDS) {
  const units = [];
  for (const base of bases) for (const group of groupsOf(shape)) for (const size of sizes) for (const free of [false, true])
    units.push({ base, group, size, free, seeds, modes });
  return units;
}
function triBases() { return Object.keys(BASES).filter(b => BASES[b].shape === 'triangle'); }
function sets(name) {
  if (name === 'hauptfall') return [{ base: 'tri-linie', group: 'p6', size: 3, free: false, seeds: [0, 1, 2], modes: ['aus', 'an', 'pruef'], cold: true }];
  if (name === 'stichprobe') {
    const all = [];
    for (const base of triBases()) for (const group of groupsOf('triangle')) for (const size of [1, 2, 3, 4]) for (const free of [false, true]) for (const seed of SEEDS)
      all.push({ base, group, size, free, seeds: [seed], modes: ['aus', 'an'], cold: true });
    let x = 211; const pick = [];
    while (pick.length < 200 && all.length) { x = (x * 1103515245 + 12345) % 2147483648; pick.push(all.splice(x % all.length, 1)[0]); }
    return pick;
  }
  if (name === 'hex') return matrix(['hex-drehling', 'hex-frei', 'hex-linie'], 'hex', [1, 2, 3], ['aus', 'an', 'pruef']);
  if (name === 'quadrat') return matrix(['sq-kreuz', 'sq-drehling', 'sq-frei'], 'square', [2, 3, 4], ['aus', 'an']);
  if (name === 'dreieck') return matrix(triBases(), 'triangle', [1, 2, 3, 4], ['aus', 'an', 'pruef']);
  if (name === 'kreuz') return matrix(triBases(), 'triangle', [1, 2, 3, 4], ['ooa', 'oa'], [0]);
  throw Error('unbekannte Menge ' + name);
}

// ---- Steuerung ------------------------------------------------------------------------------------------------------------------
function arg(name, dflt) { const i = process.argv.indexOf('--' + name); return i < 0 ? dflt : process.argv[i + 1]; }
async function main() {
  if (process.argv[2] === '--unit') { process.stdout.write(JSON.stringify(runUnit(JSON.parse(process.argv[3]))) + '\n'); return; }
  const set = arg('set', 'stichprobe'), jobs = Number(arg('jobs', 5)), timeout = Number(arg('timeout', 3600)) * 1000;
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
module.exports = { makeCtx, solve, runUnit, sets, MODES };
if (require.main === module) main();
