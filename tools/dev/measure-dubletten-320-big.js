// tools/dev/measure-dubletten-320-big.js - Auftrag 320: Zeit der Fingerabdrücke je Netz für Ordnung 7..12 (Node, ein Netz je Prozess-Schritt, nach jedem Netz geräumt)
'use strict';
const path = require('path'), vm = require('vm'), fs = require('fs');
const { loadSignature } = require('../signature/load.js');
const ROOT = path.join(__dirname, '..', '..');
const [shape, lage, o] = [process.argv[2], +process.argv[3], +process.argv[4]];
const { sb, get } = loadSignature();
vm.runInContext(fs.readFileSync(path.join(ROOT, 'gallery-register.js'), 'utf8'), sb, { filename: 'gallery-register.js' });
const spec = { shape, ordnung: o, lage };
if (!get('validateGridSpec')(spec, { enforceMax: true }).ok) { console.log(shape, lage, o, 'over limit'); process.exit(0); }
const T = () => Number(process.hrtime.bigint()) / 1e6;
let t = T(); const main = get('regMainForms')(spec), rot = get('regRotationForms')(spec); const build = T() - t;
const fp = get('sigFingerprint'), fk = get('sigFormFromKeys'), fr = get('sigFormFromRotationLines');
let cm = 0, cr = 0, pm = new Set(), pr = new Set();
t = T(); for (const e of main) pm.add(fp(fk(spec, [e.key])).fingerprint); const tm = T() - t;
t = T(); for (const e of rot) pr.add(fp(fr(spec, [{ key: e.key, h: e.h }])).fingerprint); const tr = T() - t;
const heap = process.memoryUsage().heapUsed / 1e6;
console.log([shape, lage, o, 'build', build.toFixed(0), 'main', main.length, pm.size, main.length - pm.size, tm.toFixed(0) + 'ms', 'rot', rot.length, pr.size, rot.length - pr.size, tr.toFixed(0) + 'ms', 'heap', heap.toFixed(0) + 'MB'].join(' '));
