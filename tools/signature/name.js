// Task 256: node tools/signature/name.js <file.json>
// Reads a session (schema 2) or an export (formatVersion 2) and prints the display name, the file name, the fingerprint, the mirror partner and a note on duplicates
// of the BASE sheet. Read-only; writes nothing. Layers and design marks are not part of P1.
'use strict';
const fs = require('fs');
const { loadSignature } = require('./load.js');
const file = process.argv[2];
if (!file) { console.error('usage: node tools/signature/name.js <session-or-export.json>'); process.exit(2); }
let data;
try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { console.error('cannot read ' + file + ': ' + e.message); process.exit(2); }
const L = loadSignature(), g = L.get;
let grid, mode, connections, curve, kind;
if (data && data.settings && data.base && Array.isArray(data.base.connections)) { kind = 'session'; grid = data.settings.grid; mode = data.settings.symmetryMode; connections = data.base.connections; curve = data.settings.curveType; }
else if (data && data.meta && data.geometry && Array.isArray(data.geometry.edges)) { kind = 'export'; grid = data.meta.grid; mode = data.meta.symmetryMode; connections = data.geometry.edges; curve = data.meta.curveType; }
else { console.error('neither a session (settings, base) nor an export (meta, geometry)'); process.exit(2); }
grid = grid && { shape: grid.shape, ordnung: grid.ordnung, lage: grid.lage };
const form = g('sigFormFromConnections')(grid, connections, mode);
console.log('Quelle        ' + kind + ', Netz ' + (grid ? g('gridCodeFor')(grid) : '?') + ', Modus ' + mode + ', Kurve ' + (curve && curve.kind));
if (!form) { console.log('Kein systematischer Name (reduzierte Symmetrie, freier Endpunkt oder Linie ausserhalb des Gitters).'); process.exit(0); }
const fp = g('sigFingerprint')(form, { curve }), pv = g('sigPairValue')(form, { curve });
console.log('Anzeigename   ' + form.display + (form.kind === 'rotation' ? '   (reine Drehung)' : ''));
console.log('Dateiname     ' + form.file);
console.log('Fingerabdruck ' + fp.fingerprint + ' (' + (fp.mode === 'cut' ? 'Strecken zerlegt' : 'Schluesselnamen, gebogene Kurve') + ')');
console.log('Spiegelpartner ' + (pv.self ? 'die Form selbst' : pv.partner + '  (Paarwert ' + pv.value + ')'));
const dups = [];
const tokens = form.lines.map(l => l.token + '|' + l.h);
if (new Set(tokens).size !== tokens.length) dups.push('eine Linie kommt mehrfach vor');
if (fp.mode === 'cut') {
    const d = g('sigDecomposedForm')(form);
    if (d && d.file !== form.file) dups.push('gleiches Bild, zerlegte Schreibweise: ' + d.file + '  (' + d.display + ')');
} else dups.push('gebogene Kurve: keine Zerlegung, nur gleiche Schluessel erkennbar');
console.log('Dubletten     ' + (dups.length ? dups.join('; ') : 'keine Hinweise'));
if (data.layers && data.layers.length) console.log('Hinweis       ' + data.layers.length + ' Ebene(n) nicht erfasst (nur das Basisblatt)');
