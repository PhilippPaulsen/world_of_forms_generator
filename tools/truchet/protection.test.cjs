const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const basis = 'b3651870b19b1bbf671f938ff60ba127f8db8c5e';
const git = (...args) => execFileSync('git', args, {cwd:root});
const allowed = new Set([
    'core/truchet.js','core/session.js','core/session-apply.js','index.html','style.css',
    'ui-i18n.js','ui-layers.js','ui-truchet.js','reports/i-t1.md',
    ...['archivvergleich.cjs','compiler.test.cjs','rotations.test.cjs','session.test.cjs','protection.test.cjs'].map(f=>'tools/truchet/'+f),
    ...['basis-morph-mit-ebene.png','basis-standard-mit-ebene.png','position-desktop.png','position-telefon.png',
        'abnahme-desktop.png','abnahme-phone.png','browser-layout.json','abnahme-morph.png','abnahme-field.png',
        'abnahme-haarlinien.png'].map(f=>'tools/truchet/nachweise/'+f),
]);

test('Geänderte Pfade gegen die freigegebene Prüfbasis', () => {
    const files = [...git('diff','--name-only','-z',basis).toString().split('\0'),
        ...git('ls-files','-o','--exclude-standard','-z').toString().split('\0')];
    assert.deepEqual(files.filter(f=>f && !allowed.has(f)), []);
});

test('Renderer, Goldens und sketch.js sind byteidentisch zur Prüfbasis', () => {
    for (const file of ['core/tiling.js','core/faces.js','core/facecolor.js','core/spatial-morph-render.js','core/state.js',
        'sketch.js','tools/morph/off-path-golden.json','tools/guard.sh']) {
        assert.ok(git('show',basis+':'+file).equals(fs.readFileSync(path.join(root,file))), file);
    }
    const old = git('show',basis+':sketch.js').toString(), current = fs.readFileSync(path.join(root,'sketch.js'),'utf8');
    // Die Basis enthält die Pfadangabe core/* im Text eines reinen Zeilenkommentars.
    const code = current.split('\n').filter(line=>!line.trimStart().startsWith('//')).join('\n');
    assert.ok(!code.includes('/*'));
    for (const name of ['draw','applyTimelineFrame','applyLayerConnectionsMorphFrame','resolveTimelineKeyframeCoords',
        'resolveTimelineSegment','totalTimelineDurationMs','setTimelineProgress','toggleTimelinePlayback','previewTimelineSegmentMidpoint']) {
        const body = new RegExp('^function '+name+'\\([^]*?^\\}', 'm');
        const expected = old.match(body);
        assert.ok(expected, name);
        assert.equal(current.match(body)?.[0], expected[0], name);
    }
});
