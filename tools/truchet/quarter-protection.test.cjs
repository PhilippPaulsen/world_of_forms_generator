const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const root = path.resolve(__dirname, '../..');
const basis = '114a100ab381a2c252b22b0704245a7d54d53b56';
const git = (...args) => execFileSync('git', args, {cwd:root});

test('I-T2: Rendereränderung nur im freigegebenen Anschluss von computeLayerCellFaces', () => {
    const diff = git('diff','--no-ext-diff','--no-textconv','--unified=0',basis,'--','core/tiling.js').toString();
    const hunks = diff.slice(diff.indexOf('@@'));
    assert.deepEqual(hunks.split('\n').filter(l => l.startsWith('@@')), [
        '@@ -183 +183,3 @@ function computeLayerCellFaces() {',
        '@@ -186,0 +189,4 @@ function computeLayerCellFaces() {'
    ]);
    // Fixiert auch den Inhalt der beiden erlaubten Änderungen innerhalb der Funktion.
    assert.equal(createHash('sha256').update(hunks).digest('hex'),
        '4fe0ea33058bf4e2156821e837cf55304da55c0db2671ac767de715073afe9d1');
});

test('I-T2: übriger Core, sketch.js, Guard, Galerie, bestehende Tests und Goldens bytegleich', () => {
    const paths = git('ls-tree','-rz','--name-only',basis,'--','core','sketch.js','tools','gallery').toString().split('\0').filter(Boolean);
    const protectedPaths = paths.filter(f => f !== 'core/tiling.js' && f !== 'core/truchet.js');
    const changed = git('diff','--name-only','-z',basis,'--','core','sketch.js','tools','gallery').toString().split('\0');
    for (const file of changed.filter(f => protectedPaths.includes(f))) {
        assert.deepEqual(fs.readFileSync(path.join(root,file)),git('show',basis+':'+file),file);
    }
    assert.equal(git('ls-files','-o','--exclude-standard','--','core').length,0);
});
