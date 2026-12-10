// tools/dev/test-before-truchet.js - the self-proof of tools/dev/before-truchet.js (I-T4).
//   node tools/dev/test-before-truchet.js
// Pins: for each of the five files, beforeTruchet(file) is the file of b3651870 BYTE FOR BYTE (the Truchet hunks and nothing else are removed); a missing Truchet hunk and a foreign change
// in the place of a hunk make it THROW (never a silent pass-through); a foreign change elsewhere is NOT absorbed (the result differs from the base, so every pin that compares it goes red).
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..'), BASE = 'b3651870';
const N = require('./before-truchet.js');
let checks = 0, failures = 0;
const check = (name, ok, detail) => { checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); };
const FILES = ['core/tiling.js', 'core/export.js', 'core/session.js', 'core/session-apply.js', 'sketch.js'];
const throws = (fn) => { try { fn(); return null; } catch (e) { return String(e.message); } };
let git = true;
try { execFileSync('git', ['rev-parse', '--verify', '--quiet', BASE + '^{commit}'], { cwd: ROOT, stdio: 'ignore' }); } catch (e) { git = false; }

console.log('== the five files ==');
check('exactly these five files carry hunks', JSON.stringify(Object.keys(N.HUNKS).sort()) === JSON.stringify(FILES.slice().sort()), Object.keys(N.HUNKS).join(', '));
check('the hunk counts are 15 / 2 / 2 / 4 / 6 (a changed count means the pairs were re-derived: say so in the commit; stage 2 of the Truchet areas added five to core/tiling.js, task 229 two: the triangle skips tiles outside the canvas)', FILES.map(f => N.HUNKS[f].length).join(' / ') === '15 / 2 / 2 / 4 / 6', FILES.map(f => N.HUNKS[f].length).join(' / '));
if (!git) check('the base commit ' + BASE + ' is not available here: the byte comparison is SKIPPED', true);
else {
    for (const f of FILES) {
        const cur = require('./before-task199.js')(fs.readFileSync(path.join(ROOT, f), 'utf8'), f) /* task 199: its sketch.js hunks are removed first (before-task199.js), the rest still against b3651870 */, base = execFileSync('git', ['show', BASE + ':' + f], { cwd: ROOT, maxBuffer: 1 << 28 }).toString();
        const r = throws(() => N(cur, f));
        check(f + ': beforeTruchet(file) is the file of ' + BASE + ', byte for byte', r === null && N(cur, f) === base, r || (N(cur, f).length + ' / ' + base.length + ' chars'));
    }
}

console.log('\n== failure modes ==');
for (const f of FILES) {
    const cur = fs.readFileSync(path.join(ROOT, f), 'utf8');
    N.HUNKS[f].forEach((h, i) => {
        const without = cur.replace(h.a, h.b);   // the hunk is already gone: what a file without this Truchet hunk looks like
        const r = throws(() => N(without, f));
        check(f + ' hunk ' + (i + 1) + ' missing: it throws, it does not pass through', r !== null && /not found/.test(r), r || 'no error');
    });
    const first = N.HUNKS[f][0], foreign = cur.replace(first.a, first.a + '\n/* foreign */');
    const r2 = throws(() => N(foreign, f));
    check(f + ': a foreign line right at the end of a hunk\'s text does not pass silently (it throws or leaves the result different from the base)', r2 !== null || (git && N(foreign, f) !== execFileSync('git', ['show', BASE + ':' + f], { cwd: ROOT, maxBuffer: 1 << 28 }).toString()));
}
{
    const f = 'core/tiling.js', cur = fs.readFileSync(path.join(ROOT, f), 'utf8');
    const foreign = cur.replace('function coveredRectCorners() {', '// foreign hunk\nfunction coveredRectCorners() {');
    const base = git ? execFileSync('git', ['show', BASE + ':' + f], { cwd: ROOT, maxBuffer: 1 << 28 }).toString() : null;
    const r = throws(() => N(foreign, f));
    check('core/tiling.js with a FOREIGN hunk: the result differs from the base (or it throws), so every pin comparing it with the old file goes red', foreign !== cur && (r !== null || (base !== null && N(foreign, f) !== base)), r || 'differs');
}
{
    const f = 'sketch.js', cur = fs.readFileSync(path.join(ROOT, f), 'utf8'), dup = cur + '\n' + N.HUNKS[f][0].a + '\n';
    check('a hunk text that occurs twice is refused as not unique', /not unique/.test(throws(() => N(dup, f)) || ''));
    check('files that are not listed come back unchanged (same string)', N('x', 'core/faces.js') === 'x' && N('', 'core/state.js') === '');
}
console.log(`\n${checks - failures}/${checks} checks passed`);
process.exit(failures ? 1 : 0);
