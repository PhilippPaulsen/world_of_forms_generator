// Aufruf aus dem zu prüfenden Checkout: node /pfad/archivvergleich.cjs ordnung12
// Die fünf Originaltests bleiben auf der Platte unverändert. Relative Importe und
// __dirname verweisen beim Zusatzlauf weiterhin auf die jeweilige Originaldatei.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const { execFileSync } = require('node:child_process');

const tests = ['ordnung12', 'lage-click', 'name-display', 'lage2-limits', 'glossary'];
const name = process.argv[2];
assert.ok(tests.includes(name), 'Für diesen Test ist keine Archiv-Ausnahme freigegeben.');
const relative = 'tools/grid/test-' + name + '.js';
const filename = path.resolve(relative);
const original = fs.readFileSync(filename, 'utf8');
const reference = execFileSync('git', ['show', 'b3651870:' + relative], {encoding:'utf8'});
assert.equal(original, reference, 'Der Originaltest unterscheidet sich von der Prüfbasis.');
const pin = ".every(f => same('core/' + f))";
const parts = original.split(pin);
assert.equal(parts.length, 2, 'Der historische Dateivergleich muss genau einmal vorkommen.');
// I-T4: beide neuen Truchet-Dateien (im alten Baum nicht vorhanden) werden ausgenommen; truchet.js bleibt, truchet-worker.js kommt dazu.
const filtered = parts.join(".filter(f => f !== 'truchet.js' && f !== 'truchet-worker.js')" + pin);
const testModule = new Module(filename, module);
testModule.filename = filename;
testModule.paths = Module._nodeModulePaths(path.dirname(filename));
testModule._compile(filtered, filename);
