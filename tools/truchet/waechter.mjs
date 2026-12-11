#!/usr/bin/env node
// Auftrag 254: Truchet-Wächter, Sitzung 1 (Wächter 1: Korpus, Truchet aus; Wächter 3: Sitzung und Export).
// Plan: Berichte-Truchet/253-waechter-plan.md. Wächter 2, Zeitampel und proof.sh-Einbindung folgen in Sitzung 2.
//
//   node tools/truchet/waechter.mjs schnell    Wächter 1 und 3 gegen die Referenz (rund 10 s)
//   node tools/truchet/waechter.mjs voll       wie schnell, beide Wächter zusätzlich ein zweites Mal auf frischer Seite
//                                              (müssen untereinander und gegen die Referenz gleich sein)
//   node tools/truchet/waechter.mjs aufnahme   nimmt eine NEUE Referenz auf und schreibt sie NUR nach reports/ (nie nach tools/)
//
// Optionen: --wurzel VERZEICHNIS  (anderen Arbeitsbaum prüfen, z. B. für Sabotageproben; Standard: Repo des Werkzeugs)
//           --referenz DATEI      (andere Referenz LESEN, nur für Tests)
//           WAECHTER_CHROME=PFAD  (Chrome-Programm)
// Exit-Code: 0 grün, 1 Abweichung oder Referenz/Fixtures verändert, 2 Aufruf, 3 ÜBERSPRUNGEN (kein Chrome; nie grün), 4 Laufzeitfehler.
//
// Es gibt KEINE --update-Option. Die Referenz tools/truchet/waechter-referenz-001.json wird von diesem Werkzeug nie geschrieben;
// eine neue Referenz entsteht nur auf ausdrücklichen Auftrag (docs/agent-rules.md, "Truchet guards").
// Bilder werden nur als Hash von toDataURL verglichen, nie mit getImageData (docs/agent-rules.md, "Image comparison across a reload").
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import crypto from 'node:crypto';
import {spawn, execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {connect, waitReady} from './i-t4-cdp.mjs';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const STANDARD_WURZEL = path.resolve(HIER, '..', '..');
const REFERENZ_STANDARD = path.join(HIER, 'waechter-referenz-001.json');
const GERAET = {breite: 1200, hoehe: 940, deviceScaleFactor: 2};
const FIXTURES = ['Beispiel_Fläche_an.json', 'Beispiel_Fläche_aus.json', 'i-t4-hex-drehling.json', 'i-t4-hex-frei.json', 'i-t4-square-drehling.json',
  'i-t4-square-frei.json', 'i-t4-triangle-drehling.json', 'i-t4-triangle-frei.json', 'Abgelehntes_Motiv.json'].map((n) => 'tools/truchet/fixtures/' + n);
const EXIT = {GRUEN: 0, ABWEICHUNG: 1, AUFRUF: 2, UEBERSPRUNGEN: 3, FEHLER: 4};

export const sha256 = (daten) => crypto.createHash('sha256').update(daten).digest('hex');
// Kanonische JSON-Form (Schlüssel sortiert, keine Leerzeichen): Grundlage der Prüfsumme in der Referenz.
export function kanon(wert) {
  if (Array.isArray(wert)) return '[' + wert.map(kanon).join(',') + ']';
  if (wert && typeof wert === 'object') return '{' + Object.keys(wert).sort().map((k) => JSON.stringify(k) + ':' + kanon(wert[k])).join(',') + '}';
  return JSON.stringify(wert);
}
export function pruefsummeVon(referenz) { const {pruefsumme, ...rest} = referenz; return sha256(kanon(rest)); }

// --- Referenz lesen und prüfen (braucht kein Chrome) ---
export function ladeReferenz(datei, {seitendatei = false} = {}) {
  const fehler = []; let ref = null;
  let text; try { text = fs.readFileSync(datei, 'utf8'); } catch (e) { return {ref: null, fehler: ['Referenz nicht lesbar: ' + datei]}; }
  try { ref = JSON.parse(text); } catch (e) { return {ref: null, fehler: ['Referenz ist kein gültiges JSON: ' + datei]}; }
  if (ref.format !== 'waechter-referenz') fehler.push('Referenz: format ist nicht "waechter-referenz"');
  if (!/^[0-9a-f]{64}$/.test(ref.pruefsumme || '')) fehler.push('Referenz: pruefsumme fehlt oder ist kein SHA-256');
  else if (pruefsummeVon(ref) !== ref.pruefsumme) fehler.push('Referenz VERÄNDERT: pruefsumme passt nicht zum Inhalt');
  if (seitendatei) {
    const side = datei.replace(/\.json$/, '.sha256');
    let soll = null; try { soll = fs.readFileSync(side, 'utf8').trim().split(/\s+/)[0]; } catch (e) { fehler.push('Prüfsummendatei fehlt: ' + path.basename(side)); }
    if (soll && soll !== sha256(text)) fehler.push('Referenz VERÄNDERT: ' + path.basename(side) + ' passt nicht zur Datei');
  }
  const n1 = Object.keys(ref.waechter1 || {}).length, n3 = Object.keys(ref.waechter3 || {}).length;
  if (n1 !== 63) fehler.push('Referenz: Wächter 1 hat ' + n1 + ' statt 63 Fälle');
  if (n3 !== 15) fehler.push('Referenz: Wächter 3 hat ' + n3 + ' statt 15 Fälle');
  return {ref, fehler};
}
export function pruefeFixtures(wurzel, sollMap) {
  const fehler = [], ist = {};
  for (const f of FIXTURES) {
    let d; try { d = fs.readFileSync(path.join(wurzel, f)); } catch (e) { fehler.push('Fixture fehlt: ' + f); continue; }
    ist[f] = sha256(d);
    if (sollMap && sollMap[f] !== ist[f]) fehler.push('Fixture VERÄNDERT: ' + f);
  }
  return {fehler, ist};
}

// --- Vergleich (rein, ohne Chrome) ---
export function vergleiche(soll, ist) {
  const abw = [];
  for (const k of Object.keys(soll)) if (kanon(soll[k]) !== kanon(ist[k])) abw.push(k);
  for (const k of Object.keys(ist)) if (!(k in soll)) abw.push(k + ' (zusätzlich)');
  return {n: Object.keys(soll).length, gleich: Object.keys(soll).length - abw.filter((a) => !a.endsWith('(zusätzlich)')).length, abw};
}

// --- Chrome und Server ---
function findeChrome() {
  if (process.env.WAECHTER_CHROME === 'keiner') return null; // nur für den Test "ohne Chrome"
  const kandidaten = [process.env.WAECHTER_CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean);
  for (const k of kandidaten) { try { fs.accessSync(k, fs.constants.X_OK); return k; } catch (e) { /* weiter */ } }
  return null;
}
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8'};
function starteServer(wurzel) {
  const server = http.createServer((req, res) => {
    let pfad; try { pfad = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { res.writeHead(400).end(); return; }
    if (pfad.endsWith('/')) pfad += 'index.html';
    const voll = path.normalize(path.join(wurzel, pfad));
    if (!voll.startsWith(wurzel + path.sep) && voll !== wurzel) { res.writeHead(403).end(); return; }
    fs.readFile(voll, (err, daten) => {
      if (err) { res.writeHead(404).end(); return; }
      res.writeHead(200, {'Content-Type': MIME[path.extname(voll)] || 'application/octet-stream', 'Cache-Control': 'no-store'}); res.end(daten);
    });
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({server, port: server.address().port})));
}
async function starteChrome(chrome) {
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'waechter-chrome-'));
  const proc = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profil, '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-background-networking', '--disable-sync', '--hide-scrollbars', 'about:blank'], {stdio: 'ignore'});
  let port = 0; const t0 = Date.now();
  while (Date.now() - t0 < 20000) {
    try { const z = fs.readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n'); if (z[0]) { port = Number(z[0]); break; } } catch (e) { /* noch nicht da */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  const beenden = async () => { try { proc.kill(); } catch (e) { /* schon weg */ } await new Promise((r) => setTimeout(r, 300)); try { fs.rmSync(profil, {recursive: true, force: true}); } catch (e) { /* Rest bleibt im Temp-Ordner */ } };
  if (!port) { await beenden(); throw Error('Chrome meldet keinen Debug-Port'); }
  const version = (await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).Browser;
  return {proc, port, version, beenden};
}
function maschine() {
  let macos = null; try { macos = execFileSync('sw_vers', ['-productVersion'], {encoding: 'utf8'}).trim(); } catch (e) { /* kein macOS */ }
  return {cpu: os.cpus()[0] ? os.cpus()[0].model : 'unbekannt', kerne: os.cpus().length, system: os.type() + ' ' + os.release() + (macos ? ' (macOS ' + macos + ')' : ''), node: process.version};
}

// --- Messung im Browser ---
async function frischeSeite(tab, port) {
  await tab.send('Network.enable'); await tab.send('Network.setCacheDisabled', {cacheDisabled: true});
  await tab.send('Emulation.setDeviceMetricsOverride', {width: GERAET.breite, height: GERAET.hoehe, deviceScaleFactor: GERAET.deviceScaleFactor, mobile: false});
  await tab.send('Page.navigate', {url: 'about:blank'});
  await tab.send('Storage.clearDataForOrigin', {origin: 'http://127.0.0.1:' + port, storageTypes: 'all'});
  await tab.send('Page.navigate', {url: `http://127.0.0.1:${port}/index.html`});
  await waitReady((x) => tab.evaluate(x), 30000);
}
async function misse(tab, port, seitenskript, wer) {
  await frischeSeite(tab, port);
  await tab.evaluate(seitenskript);
  const t0 = Date.now();
  const aufruf = wer === 1 ? 'WAECHTER.w1(' + JSON.stringify(FIXTURES.map((f) => f.split('/').map(encodeURIComponent).join('/'))) + ')' : 'WAECHTER.w3()';
  const ergebnis = await Promise.race([tab.evaluate(aufruf), new Promise((_, no) => setTimeout(() => no(Error('Zeitüberschreitung Wächter ' + wer)), 180000))]);
  return {ergebnis, sekunden: (Date.now() - t0) / 1000};
}

function gitStand(wurzel) {
  const git = (...a) => execFileSync('git', ['-C', wurzel, ...a], {encoding: 'utf8'}).trim();
  const commit = git('rev-parse', 'HEAD');
  const geaendert = git('status', '--porcelain', '--untracked-files=no', '--', '.', ':!tools', ':!docs', ':!reports');
  return {commit, appBaumSauber: geaendert === '', geaendert};
}
const sek = (s) => s.toFixed(1).replace('.', ',') + ' s';

async function main() {
  const args = process.argv.slice(2);
  const befehl = args.find((a) => !a.startsWith('--') && !args[args.indexOf(a) - 1]?.startsWith('--'));
  const opt = (n) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : null; };
  const unbekannt = args.filter((a) => a.startsWith('--') && !['--wurzel', '--referenz'].includes(a));
  if (!['schnell', 'voll', 'aufnahme'].includes(befehl) || unbekannt.length) {
    console.error('Aufruf: node tools/truchet/waechter.mjs schnell|voll|aufnahme [--wurzel DIR] [--referenz DATEI]' + (unbekannt.length ? '\nUnbekannte Option: ' + unbekannt.join(' ') + ' (es gibt keine --update-Option)' : ''));
    return EXIT.AUFRUF;
  }
  const wurzel = path.resolve(opt('wurzel') || STANDARD_WURZEL);
  const refDatei = path.resolve(opt('referenz') || REFERENZ_STANDARD);
  const fremd = !!opt('referenz');
  const seitenskript = fs.readFileSync(path.join(wurzel, 'tools/truchet/waechter-seite.js'), 'utf8');

  // 1. Referenz und Fixtures prüfen (ohne Chrome)
  let ref = null;
  if (befehl !== 'aufnahme') {
    const r = ladeReferenz(refDatei, {seitendatei: !fremd});
    if (fremd) console.log('Hinweis: fremde Referenz gelesen (' + refDatei + '); die Prüfsummendatei wird nicht geprüft.');
    ref = r.ref;
    const fx = ref && ref.fixtures ? pruefeFixtures(wurzel, ref.fixtures) : {fehler: ['Referenz ohne fixtures']};
    const fehler = r.fehler.concat(fx.fehler);
    if (fehler.length) { console.log(fehler.map((f) => 'FEHLER ' + f).join('\n')); console.log('overall (' + befehl + '): FAIL (Referenz oder Fixtures)'); return EXIT.ABWEICHUNG; }
  }

  // 2. Chrome suchen
  const chrome = findeChrome();
  if (!chrome) {
    console.log('ÜBERSPRUNGEN: kein Chrome gefunden (WAECHTER_CHROME setzen). Es wurde nichts geprüft; das ist KEIN grünes Ergebnis.');
    console.log('overall (' + befehl + '): ÜBERSPRUNGEN');
    return EXIT.UEBERSPRUNGEN;
  }

  const {server, port: appPort} = await starteServer(wurzel);
  let browser = null, tab = null;
  try {
    browser = await starteChrome(chrome);
    tab = await connect(new URL('http://127.0.0.1:' + browser.port));
    const durchlaeufe = befehl === 'voll' ? 2 : 1;
    const l1 = [], l3 = [];
    for (let i = 0; i < durchlaeufe; i++) { l1.push(await misse(tab, appPort, seitenskript, 1)); l3.push(await misse(tab, appPort, seitenskript, 3)); }

    if (befehl === 'aufnahme') {
      const fx = pruefeFixtures(wurzel, null);
      if (fx.fehler.length) { console.log(fx.fehler.join('\n')); return EXIT.ABWEICHUNG; }
      const g = gitStand(wurzel);
      if (!g.appBaumSauber) { console.log('Aufnahme abgelehnt: Dateien der App weichen von HEAD ab (sketch.js, core/, index.html, ui-*.js, ...):\n' + g.geaendert); return EXIT.ABWEICHUNG; }
      const body = {format: 'waechter-referenz', nummer: 'NEU', version: 1, commit: g.commit, appBaum: 'gleich HEAD (ohne tools/, docs/, reports/)', aufgenommen: new Date().toISOString(),
        werkzeug: 'tools/truchet/waechter.mjs aufnahme', maschine: maschine(), chrome: {version: browser.version, headless: true}, geraet: GERAET,
        hinweis: 'Nur ausdrücklicher Auftrag darf diese Datei als waechter-referenz-NNN.json nach tools/truchet/ übernehmen. Bildvergleich nur per Hash von toDataURL.',
        fixtures: fx.ist, waechter1: l1[0].ergebnis, waechter3: l3[0].ergebnis};
      body.pruefsumme = pruefsummeVon(body);
      const ziel = path.join(wurzel, 'reports', 'waechter-aufnahme-' + g.commit.slice(0, 8) + '-' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 13) + '.json');
      fs.mkdirSync(path.dirname(ziel), {recursive: true});
      if (ziel.startsWith(path.join(wurzel, 'tools'))) throw Error('Schreibziel innerhalb von tools/ ist verboten');
      fs.writeFileSync(ziel, JSON.stringify(body, null, 1) + '\n');
      console.log('Aufnahme geschrieben: ' + path.relative(wurzel, ziel));
      console.log('Wächter 1: ' + Object.keys(body.waechter1).length + ' Fälle, Wächter 3: ' + Object.keys(body.waechter3).length + ' Fälle (' + sek(l1[0].sekunden) + ', ' + sek(l3[0].sekunden) + ')');
      console.log('Die Referenzdatei in tools/truchet/ bleibt unverändert.');
      return EXIT.GRUEN;
    }

    // Vergleich
    const chromeDur = (v) => (String(v).match(/(\d+)\./) || [])[1];
    const anders = ref.chrome && chromeDur(ref.chrome.version) !== chromeDur(browser.version) || ref.maschine && ref.maschine.cpu !== maschine().cpu;
    if (anders) console.log('Hinweis: Referenz stammt von ' + ref.maschine.cpu + ' / ' + ref.chrome.version + ', gemessen auf ' + maschine().cpu + ' / ' + browser.version + ' (Bild-Hashes sind maschinengebunden).');
    let rot = 0;
    const zeile = (name, soll, durchlaeufe) => {
      const v = vergleiche(soll, durchlaeufe[0].ergebnis);
      console.log(name + ': ' + v.gleich + '/' + v.n + ' gleich (' + sek(durchlaeufe[0].sekunden) + ')');
      if (v.abw.length) { rot++; console.log('  ABWEICHUNG: ' + v.abw.slice(0, 12).join(', ') + (v.abw.length > 12 ? ' ... (' + v.abw.length + ' insgesamt)' : '')); }
      if (durchlaeufe.length > 1) {
        const stabil = kanon(durchlaeufe[0].ergebnis) === kanon(durchlaeufe[1].ergebnis);
        console.log('  zweiter Lauf auf frischer Seite: ' + (stabil ? 'identisch' : 'ANDERS (nicht reproduzierbar)') + ' (' + sek(durchlaeufe[1].sekunden) + ')');
        if (!stabil) rot++;
      }
    };
    zeile('Wächter 1 (Korpus, Truchet aus, 63 Fälle)', ref.waechter1, l1);
    zeile('Wächter 3 (Sitzung und Export, 15 Fälle)', ref.waechter3, l3);
    console.log('overall (' + befehl + '): ' + (rot ? 'FAIL' : 'PASS'));
    return rot ? EXIT.ABWEICHUNG : EXIT.GRUEN;
  } finally {
    try { if (tab) await tab.close(); } catch (e) { /* Tab schon weg */ }
    if (browser) await browser.beenden();
    server.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then((code) => process.exit(code), (e) => { console.error('FEHLER: ' + (e && e.message || e)); process.exit(EXIT.FEHLER); });
}
