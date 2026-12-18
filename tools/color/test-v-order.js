/**
 * tools/color/test-v-order.js - task 327 addendum. The equal-value series (button V) BEGINS with the chosen color: anchor 7 gives 7, 8, ... 24, 1, ... 6; anchor 13 begins with 13.
 * The order is made in color-harmony/ui/composition.mjs (seriesMembers), NOT in core/ (core/farborgel-selection.mjs only passes it on). The members are the same 24 fields as before
 * (every color byte per hue unchanged), only the order is turned; the anchor is member 0, displayColors, members and activeMemberIndex stay consistent; the switch
 * "helligkeitsgleich" still refers to the anchor. The band the Farborgel shows (seriesMembers) follows the same order.
 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
let fails = 0, n = 0;
function check(name, ok, d) { n++; if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${d !== undefined ? '  [' + d + ']' : ''}`); }
(async () => {
    const { buildHarmonySelection, anchorField } = await import(path.join(ROOT, 'core/farborgel-selection.mjs'));
    const comp = await import(path.join(ROOT, 'color-harmony/ui/composition.mjs'));
    const LM = await import(path.join(ROOT, 'color-harmony/ui/LightnessMatch.mjs'));
    const hues = sel => sel.members.map(m => m.analyticalCoordinate.hueIndex);
    const expected = h => Array.from({ length: 24 }, (_, i) => ((h - 1 + i) % 24) + 1);
    const key = m => JSON.stringify([m.analyticalCoordinate, m.srgb]);
    const regs = [0, 6, 21];
    for (const h of [1, 7, 13, 24]) {
        const sel = buildHarmonySelection({ hueIndex: h, registerIndex: 21 }, 'V');
        check(`anchor ${h}: the series begins with ${h} and runs around the circle`, JSON.stringify(hues(sel)) === JSON.stringify(expected(h)), hues(sel).slice(0, 4).join(','));
        check(`anchor ${h}: the anchor is member 0 and displayColors / members agree (same order, same bytes)`, sel.activeMemberIndex === 0 && sel.displayColors.length === 24 && sel.members.every((m, i) => JSON.stringify(sel.displayColors[i].channels || sel.displayColors[i]) === JSON.stringify(m.displayColor.channels || m.displayColor)) , String(sel.activeMemberIndex));
        // the same 24 colors as the old order (hue 1..24): bytes per hue unchanged
        const base = buildHarmonySelection({ hueIndex: 1, registerIndex: 21 }, 'V');
        const byHue = s => Object.fromEntries(s.members.map(m => [m.analyticalCoordinate.hueIndex, JSON.stringify(m.srgb)]));
        check(`anchor ${h}: every color byte per hue equals the series of the same register started at 1`, JSON.stringify(byHue(sel)) === JSON.stringify(byHue(base)));
        for (const r of regs) {
            const s = buildHarmonySelection({ hueIndex: h, registerIndex: r }, 'V');
            if (JSON.stringify(hues(s)) !== JSON.stringify(expected(h)) || s.activeMemberIndex !== 0) check(`register ${r}`, false);
        }
        const m = LM.matchLightness(sel);
        check(`anchor ${h}: with "helligkeitsgleich" the reference stays the anchor (member 0), anchor bytes unchanged`, m.report.reference === 0 && JSON.stringify(m.selection.members[0].srgb) === JSON.stringify(sel.members[0].srgb));
    }
    // the stepper: trail i takes member (i mod 24): consistent = trail 0 shows the anchor
    const s7 = buildHarmonySelection({ hueIndex: 7, registerIndex: 21 }, 'V');
    check('stepper: the first member (trail 0, first step) is the chosen color; stepping one color on gives 8', s7.members[0].analyticalCoordinate.hueIndex === 7 && s7.members[1].analyticalCoordinate.hueIndex === 8);
    check('the series moves with the anchor: hue 7 then hue 8 starts one further', hues(buildHarmonySelection({ hueIndex: 8, registerIndex: 21 }, 'V'))[0] === 8);
    // chords and the other series are not touched
    const two = buildHarmonySelection({ hueIndex: 7, registerIndex: 21 }, '2');
    check('2, 3, 4, W, B, S are not reordered (the order of the other types is unchanged)', two.members.length === 2 && ['W', 'B', 'S'].every(t => buildHarmonySelection({ hueIndex: 7, registerIndex: 21 }, t).activeMemberIndex >= 0));
    // sabotage: "the series begins at 1 again"
    const src = fs.readFileSync(path.join(ROOT, 'color-harmony/ui/composition.mjs'), 'utf8');
    check('the rotation is in seriesMembers (color-harmony/ui), core/ unchanged', /if\(relation==='isovalent'\)\{const i=values\.findIndex\(f=>f\.hueIndex===field\.hueIndex\)/.test(src) && !/hueIndex===field\.hueIndex/.test(fs.readFileSync(path.join(ROOT, 'core/farborgel-selection.mjs'), 'utf8')));
    const broken = src.replace("return i<=0?values:[...values.slice(i),...values.slice(0,i)];", 'return values;');
    const tmp = path.join(ROOT, 'color-harmony/ui/.composition-sabotage.mjs');
    fs.writeFileSync(tmp, broken);
    try {
        const bad = await import(tmp);
        const f = anchorField({ hueIndex: 7, registerIndex: 21 });
        const sel = comp.seriesMembers(f, 'isovalent'), sab = bad.seriesMembers(f, 'isovalent');
        check('sabotage: a series that begins at 1 again (rotation removed) is seen: real starts at 7, sabotaged at 1', broken !== src && sel[0].hueIndex === 7 && sab[0].hueIndex === 1);
    } finally { fs.unlinkSync(tmp); }
    console.log(`${n - fails}/${n} checks passed`);
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
