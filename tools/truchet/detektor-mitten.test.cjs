// Task 211: Der Mittenfilter in hexDetect (H4) ändert kein Ergebnis.
//   U1–U6  hexMidpoints an synthetischen Trägern (Randfälle: Umlauf, eine Bruchstelle, Vorzeichen, keine Bruchstelle, Bruch bei period, Linie/Fläche getrennt)
//   E      feste Fälle aus (TRUCHET_DETECT_MIDS=false) gegen an und Prüfmodus (TRUCHET_DETECT_VERIFY: jede Verwerfung wird nachgespurt)
//   S1–S3  Sabotage der Mittenrechnung muss im Prüfmodus auffallen
// Volle Matrix: tools/truchet/detektor-mitten-vergleich.cjs.   node --test tools/truchet/detektor-mitten.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const { read } = require('../session/fixtures.js');
const { world } = require('../session/scenarios.js');
const { runUnit } = require('./detektor-mitten-vergleich.cjs');

const SRC = read('core/truchet.js');

// ---- U: hexMidpoints direkt (Textinjektion nur in der vm-Kopie, kein neuer Export) -------------------------------------------
function internals() {
  const hook = 'return {lists,';
  assert.ok(SRC.includes(hook), 'Rückgabe des Moduls nicht gefunden');
  const ctx = world('triangle', 4, 5, 'none');
  ctx.run(SRC.replace(hook, 'globalThis.__h4={hexMidpoints,hexFoldPoint,point};' + hook));
  return ctx.get('__h4');
}
const H = internals();
const N = 2;
// Träger 'line|0|1|0,1' bei n = 2: A = 0, B = 1, c = 0, w = 1, axis 0, period 6; Parameter v/d liegt bei (v/d, 0).
const carrier = (cyclic, before, after, line = true) => ({ line, A: 0n, B: 1n, c: 0n, w: 1n, axis: 0, period: 6n, cyclic, before, after });
const at = (v, d) => H.hexFoldPoint(H.point(BigInt(v), 0n, BigInt(d)), N).join();
// Ergebnis als Zeichenketten dieser Welt (die Arrays der vm-Welt sind für deepEqual fremde Objekte)
const mids = (src, stats) => { const m = H.hexMidpoints(src, N, stats); return { line: [...m.line].map(p => p.join()).sort(), face: [...m.face].map(p => p.join()).sort() }; };

test('U1 Umlauf: Intervall von der letzten Bruchstelle über period hinaus', () => {
  // Läufe 0:1, 2:0, 5:1, 6:0 → before = after = 1, Bruchstellen 2 und 5, Intervall (5, 8) mit Wert 1 → Mitte 13/2 ≙ 1/2
  const s = {};
  const m = mids([carrier([['0/1', '1'], ['2/1', '0'], ['5/1', '1'], ['6/1', '0']], '1', '1')], s);
  assert.deepEqual(m.line, [at(13, 2)]);
  assert.equal(at(13, 2), at(1, 2), 'Faltung: 13/2 und 1/2 sind derselbe Punkt');
  assert.equal(s.wrap, 1);
});
test('U2 eine Bruchstelle: ein Intervall der Länge period, Mitte b + period/2', () => {
  const s = {};
  const m = mids([carrier([['3/1', '1']], '0', '0')], s);
  assert.deepEqual(m.line, [at(6, 1)]);
  assert.equal(s.single, 1);
});
test('U3 Flächenträger mit Vorzeichen: Wert −1 liefert Mitten, Vorzeichen wird nicht verglichen', () => {
  const s = {};
  // Läufe 0:1, 2:-1, 4:0 → before 0, after 1 → Bruchstellen 0, 2, 4 → Mitten 1 (Wert 1) und 3 (Wert −1), (4, 6) Wert 0 ohne Mitte
  const m = mids([carrier([['0/1', '1'], ['2/1', '-1'], ['4/1', '0']], '0', '1', false)], s);
  assert.deepEqual(m.face, [at(1, 1), at(3, 1)].sort());
  assert.deepEqual(m.line, []);
  assert.equal(s.negative, 1);
});
test('U4 Träger ohne Bruchstelle (ganz gedeckt): keine Mitte', () => {
  const s = {};
  const m = mids([carrier([['0/1', '1'], ['6/1', '0']], '1', '1')], s);
  assert.deepEqual(m.line, []);
  assert.equal(s.noBreak, 1);
});
test('U5 Bruchstelle genau bei period, keine bei 0: Bruch bei 0 mit dem Wert danach', () => {
  // Läufe 3:1, 6:0 → before 1, after 0 → Bruchstellen 0 (Wert 0) und 3 (Wert 1) → eine Mitte 9/2 im Umlaufintervall (3, 6)
  const m = mids([carrier([['3/1', '1'], ['6/1', '0']], '1', '0')]);
  assert.deepEqual(m.line, [at(9, 2)]);
});
test('U6 Linie und Fläche auf derselben Geraden: getrennte Mengen', () => {
  const m = mids([carrier([['3/1', '1'], ['6/1', '0']], '1', '0', true), carrier([['0/1', '1'], ['2/1', '-1'], ['4/1', '0']], '0', '1', false)]);
  assert.deepEqual(m.line, [at(9, 2)]);
  assert.deepEqual(m.face, [at(1, 1), at(3, 1)].sort());
});

// ---- E: Ende-zu-Ende -------------------------------------------------------------------------------------------------------------
const seen = { wrap: 0, negative: 0, noBreak: 0, rejected: 0 };
const CASES = [
  // Hauptnutzen der Analyse 209 (Philipp-Fall, belegte Mitte, M2 läuft in den Deckel)
  { base: 'tri-pfall', group: 'pmg_a0', size: 2, free: false, seeds: [0], minRejected: 5000 },
  { base: 'tri-pfall', group: 'pmg_a0', size: 1, free: false, seeds: [0, 1] },
  { base: 'tri-pfall', group: 'pmg_a0', size: 3, free: true, seeds: [0] },
  { base: 'tri-pfall', group: 'pmm_a0', size: 2, free: false, seeds: [0] },
  { base: 'tri-frei', group: 'pm_a0', size: 2, free: false, seeds: [0] },
  { base: 'hex-drehling', group: 'p3', size: 1, free: true, seeds: [0] },
  { base: 'hex-frei', group: 'p6', size: 2, free: false, seeds: [0] },
  { base: 'hex-linie', group: 'cmm_a0', size: 1, free: false, seeds: [0] },
  { base: 'sq-kreuz', group: 'p4', size: 2, free: false, seeds: [0], modes: ['aus', 'an'] },
];
for (const c of CASES) {
  test(`${c.base} ${c.group} Größe ${c.size} ${c.free ? 'frei' : 'lückenlos'}: aus = an = Prüfmodus`, { timeout: 300000 }, () => {
    const r = runUnit({ ...c, cold: true });
    for (const row of r.rows) {
      assert.equal(row.midsFails || 0, 0, 'Prüfmodus: Mittenfilter hat eine Symmetrie verworfen, Seed ' + row.seed);
      assert.equal(row.closureFails || 0, 0, 'Prüfmodus: falsche Abschluss-Abkürzung, Seed ' + row.seed);
      assert.ok(row.same, 'Fingerabdruck verschieden, Seed ' + row.seed + ': ' + JSON.stringify(row.fp));
      for (const k of Object.keys(seen)) seen[k] += row.stats.an[k] || 0;
      if (c.minRejected) assert.ok((row.stats.an.rejected || 0) >= c.minRejected, 'zu wenige Verwerfungen: ' + row.stats.an.rejected);
    }
  });
}
// Hauptfall (Szene „Linie“, keine Ablehnung durch volle Spuren): es wird nie eine Mitte berechnet; Ergebnis wie aus.
test('Hauptfall Linie p6 M3 lückenlos: keine Mittenrechnung, Ergebnis gleich', { timeout: 300000 }, () => {
  const r = runUnit({ base: 'tri-linie', group: 'p6', size: 3, free: false, seeds: [0], modes: ['aus', 'an'], cold: true });
  assert.ok(r.rows[0].same, JSON.stringify(r.rows[0].fp));
  assert.equal(r.rows[0].stats.an.computed || 0, 0, 'Mitten wurden berechnet: ' + JSON.stringify(r.rows[0].stats.an));
});
test('Randfälle kommen in den Ende-zu-Ende-Fällen vor (Umlauf, Vorzeichen, ohne Bruchstelle)', () => {
  // „eine Bruchstelle“ tritt in diesen Fällen nicht auf; sie ist durch U2 belegt (Vorkommen in der vollen Matrix: Bericht zu Task 211).
  for (const k of ['wrap', 'negative', 'noBreak', 'rejected']) assert.ok(seen[k] > 0, 'Randfall nicht erreicht: ' + k + ' ' + JSON.stringify(seen));
});

// ---- S: Sabotage ---------------------------------------------------------------------------------------------------------------
const SABOTAGE = {
  'S1 falsche Mitte (Nenner ohne 2)': ['const v=v1*d2+v2*d1,d=2n*d1*d2;', 'const v=v1*d2+v2*d1,d=d1*d2;'],
  'S2 fehlende Randbehandlung (Umlaufintervall ausgelassen)': ["if(j+1===marks.length){v2+=period*d2;count('wrap');}", 'if(j+1===marks.length)continue;'],
  'S3 Vorzeichenfehler (nur Wert 1 statt Wert ≠ 0)': ["if(value==='0')continue;", "if(value!=='1')continue;"],
};
for (const [name, [from, to]] of Object.entries(SABOTAGE)) {
  test('Sabotage ' + name + ' fällt im Prüfmodus auf', { timeout: 120000 }, () => {
    assert.ok(SRC.includes(from), 'Sabotagestelle nicht gefunden: ' + from);
    const r = runUnit({ base: 'tri-pfall', group: 'pmg_a0', size: 1, free: false, seeds: [0], modes: ['aus', 'pruef'], cold: true, src: SRC.replace(from, to) });
    const row = r.rows[0];
    assert.ok(row.midsFails > 0 || !row.same, 'Sabotage nicht erkannt: ' + JSON.stringify(row));
  });
}
