// Auftrag 254: Test des Truchet-Wächters (tools/truchet/waechter.mjs). node --test tools/truchet/test-waechter.cjs
// Prüft: Struktur und Prüfsumme der Referenz, Fixtures, "übersprungen" ohne Chrome, Gegenprobe (verfälschte Referenz wird rot),
// keine --update-Option. Die Chrome-Läufe werden übersprungen (t.skip), wenn kein Chrome da ist.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const HIER = __dirname;
const WURZEL = path.resolve(HIER, '..', '..');
const WAECHTER = path.join(HIER, 'waechter.mjs');
const REF = path.join(HIER, 'waechter-referenz-001.json');
const laufe = (args, env = {}) => spawnSync(process.execPath, [WAECHTER, ...args], {encoding: 'utf8', env: {...process.env, ...env}, timeout: 180000});
const hatChrome = () => ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].some((p) => fs.existsSync(p)) || !!process.env.WAECHTER_CHROME;
let mod;
test.before(async () => { mod = await import(WAECHTER); });

test('Referenz: Struktur, Prüfsumme, Prüfsummendatei', () => {
  const r = mod.ladeReferenz(REF, {seitendatei: true});
  assert.deepStrictEqual(r.fehler, []);
  const ref = r.ref;
  assert.strictEqual(ref.format, 'waechter-referenz');
  assert.strictEqual(ref.nummer, '001');
  assert.match(ref.commit, /^[0-9a-f]{40}$/);
  assert.ok(ref.chrome.version && ref.maschine.cpu, 'Chrome-Version und Maschine stehen in der Datei');
  assert.strictEqual(Object.keys(ref.waechter1).length, 63);
  assert.strictEqual(Object.keys(ref.waechter3).length, 15);
  for (const v of Object.values(ref.waechter1)) { assert.match(v.png, /^[0-9a-f]{64}$/); assert.match(v.svg, /^[0-9a-f]{64}$/); }
  assert.strictEqual(Object.keys(ref.fixtures).length, 9);
});

test('Fixtures im Repo, Prüfsummen gleich der Referenz (beide Beispieldateien dabei)', () => {
  const ref = JSON.parse(fs.readFileSync(REF, 'utf8'));
  assert.ok(Object.keys(ref.fixtures).some((f) => f.includes('Beispiel_Fläche_an')) && Object.keys(ref.fixtures).some((f) => f.includes('Beispiel_Fläche_aus')));
  assert.deepStrictEqual(mod.pruefeFixtures(WURZEL, ref.fixtures).fehler, []);
});

test('Gegenprobe ohne Chrome: geänderte Referenz (Prüfsumme alt) wird erkannt', () => {
  const ref = JSON.parse(fs.readFileSync(REF, 'utf8'));
  ref.waechter1.s0v111.png = '0'.repeat(64);
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'waechter-test-')), 'ref.json');
  fs.writeFileSync(tmp, JSON.stringify(ref));
  const r = mod.ladeReferenz(tmp);
  assert.ok(r.fehler.some((f) => /VERÄNDERT/.test(f)));
  const lauf = laufe(['schnell', '--referenz', tmp], {WAECHTER_CHROME: 'keiner'});
  assert.strictEqual(lauf.status, 1, lauf.stdout + lauf.stderr);
  assert.match(lauf.stdout, /VERÄNDERT/);
});

test('ohne Chrome: ÜBERSPRUNGEN, Exit-Code 3, nie grün', () => {
  const lauf = laufe(['schnell'], {WAECHTER_CHROME: 'keiner'});
  assert.strictEqual(lauf.status, 3, lauf.stdout + lauf.stderr);
  assert.match(lauf.stdout, /ÜBERSPRUNGEN/);
  assert.doesNotMatch(lauf.stdout, /PASS/);
});

test('keine --update-Option, unbekannte Befehle sind Aufruffehler (Exit 2)', () => {
  for (const args of [['schnell', '--update'], ['update'], []]) {
    const lauf = laufe(args, {WAECHTER_CHROME: 'keiner'});
    assert.strictEqual(lauf.status, 2, args.join(' '));
  }
  const text = fs.readFileSync(WAECHTER, 'utf8');
  assert.ok(!/['"]--update['"]/.test(text.replace(/\/\/.*$/gm, '')), 'waechter.mjs darf --update nicht verarbeiten');
  assert.ok(!/writeFileSync\([^)]*waechter-referenz/.test(text), 'waechter.mjs schreibt die Referenzdatei nie');
});

test('Gegenprobe mit Chrome: verfälschter Hash (Prüfsumme neu gerechnet) wird ROT, echte Referenz GRÜN', (t) => {
  if (!hatChrome()) return t.skip('kein Chrome');
  const ref = JSON.parse(fs.readFileSync(REF, 'utf8'));
  ref.waechter1.s3v101.svg = 'f'.repeat(64);
  ref.waechter3['sqF1A0'].export.sha = 'e'.repeat(64);
  ref.pruefsumme = mod.pruefsummeVon(ref);
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'waechter-test-')), 'ref.json');
  fs.writeFileSync(tmp, JSON.stringify(ref));
  const rot = laufe(['schnell', '--referenz', tmp]);
  assert.strictEqual(rot.status, 1, rot.stdout + rot.stderr);
  assert.match(rot.stdout, /62\/63 gleich/);
  assert.match(rot.stdout, /14\/15 gleich/);
  assert.match(rot.stdout, /ABWEICHUNG: s3v101/);
  assert.match(rot.stdout, /overall \(schnell\): FAIL/);
  const gruen = laufe(['schnell']);
  assert.strictEqual(gruen.status, 0, gruen.stdout + gruen.stderr);
  assert.match(gruen.stdout, /63\/63 gleich/);
  assert.match(gruen.stdout, /15\/15 gleich/);
});

test('aufnahme schreibt nur nach reports/, die Referenzdatei bleibt gleich', (t) => {
  if (!hatChrome()) return t.skip('kein Chrome');
  const vorher = fs.readFileSync(REF);
  const lauf = laufe(['aufnahme']);
  assert.strictEqual(lauf.status, 0, lauf.stdout + lauf.stderr);
  const m = lauf.stdout.match(/Aufnahme geschrieben: (reports\/waechter-aufnahme-\S+\.json)/);
  assert.ok(m, lauf.stdout);
  fs.rmSync(path.join(WURZEL, m[1]));
  assert.ok(vorher.equals(fs.readFileSync(REF)));
});
