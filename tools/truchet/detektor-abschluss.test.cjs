// Task 197: Der Gruppenabschluss in hexDetect ändert kein Ergebnis. Feste Fälle alt (TRUCHET_DETECT_CLOSURE=false) gegen neu und Prüfmodus
// (TRUCHET_DETECT_VERIFY=true: jede Abkürzung wird nachgespurt und muss stimmen). Volle Matrix: tools/truchet/detektor-vergleich.cjs.
// node --test tools/truchet/detektor-abschluss.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const { runUnit } = require('./detektor-vergleich.cjs');

const CASES = [
  // Hauptfall der Analyse (Szene „Linie“, keine exakte p6-Belegung lückenlos): viele Abkürzungen
  { base: 'tri-linie', group: 'p6', size: 2, free: false, seeds: [0, 3], minSkips: 100 },
  { base: 'tri-linie', group: 'p2', size: 2, free: true, seeds: [0] },
  { base: 'tri-pfall', group: 'p6m', size: 2, free: false, seeds: [0, 1] },
  { base: 'tri-drehling', group: 'p3', size: 1, free: true, seeds: [0] },
  { base: 'tri-frei', group: 'pm_a0', size: 2, free: false, seeds: [0] },
  { base: 'hex-drehling', group: 'p3', size: 1, free: true, seeds: [0] },
  { base: 'hex-frei', group: 'p6', size: 2, free: false, seeds: [0] },
  { base: 'hex-linie', group: 'cmm_a0', size: 1, free: false, seeds: [0] },
  { base: 'sq-kreuz', group: 'p4', size: 2, free: false, seeds: [0], modes: ['old', 'new'] },
];
for (const c of CASES) {
  test(`${c.base} ${c.group} Größe ${c.size} ${c.free ? 'frei' : 'lückenlos'}: alt = neu = Prüfmodus`, { timeout: 300000 }, () => {
    const r = runUnit({ ...c, modes: c.modes || ['old', 'new', 'verify'] });
    for (const row of r.rows) {
      assert.equal(row.verifyFails || 0, 0, 'Prüfmodus: falsche Abkürzung, Seed ' + row.seed);
      assert.ok(row.same, 'Fingerabdruck verschieden, Seed ' + row.seed + ': ' + JSON.stringify(row));
    }
    if (c.minSkips) assert.ok(r.rows.at(-1).verifySkips >= c.minSkips, 'zu wenige Abkürzungen: ' + r.rows.at(-1).verifySkips);
  });
}
