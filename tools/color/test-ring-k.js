/**
 * tools/color/test-ring-k.js - task 326 S2. Ring K (color-harmony/ui/FullColorCalibration.mjs, option 'ostwaldK', the default
 * full-color calibration) checked against an INDEPENDENT calculation: own Oklab matrices, own gamut test, own cusp search,
 * own disc mixture. Nothing here calls maxChroma(), minDiscChroma(), cuspAt() or oppositeHueK() to produce an expectation.
 *
 *   node tools/color/test-ring-k.js
 *
 * What it pins: yellow 107, red 27, reserve 0.92; every anchor equals the independent cusp colour at its hue (L and C 1e-3);
 * all 24 in sRGB; the 12 pairs i / i+12 mix to gray as discs (smallest chroma < 0.005) and the hue of i+12 is within 1 degree
 * of the independently searched opposite; neighbours: dL < 0.12 and no step above dE 13; gamutAware (the former default) is
 * rejected by the same opposite check; sabotage: hue 13 moved by 10 degrees -> red.
 */
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
let failures = 0, checks = 0;
function check(name, ok, detail) { checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); }

// ---- independent colour maths (Ottosson matrices, written out here) ----
const oklabToLinear = ([L, a, b]) => {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
};
const linearToOklab = ([r, g, b]) => {
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
};
const rad = d => d * Math.PI / 180;
const lab = (L, C, h) => [L, C * Math.cos(rad(h)), C * Math.sin(rad(h))];
const inSrgb = v => oklabToLinear(v).every(x => x >= -1e-9 && x <= 1 + 1e-9);
function maxC(L, h) { let lo = 0, hi = 0.6; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (inSrgb(lab(L, m, h))) lo = m; else hi = m; } return lo; }
function cusp(h) {   // coarse scan of L, then a fine scan around the best coarse value
    let bestL = 0.3, best = -1;
    for (let L = 0.3; L <= 0.98; L += 0.004) { const c = maxC(L, h); if (c > best) { best = c; bestL = L; } }
    for (let L = bestL - 0.004; L <= bestL + 0.004; L += 0.0002) { const c = maxC(L, h); if (c > best) { best = c; bestL = L; } }
    return { L: bestL, C: best };
}
const ringColour = h => { const c = cusp(h); return { L: c.L, C: 0.92 * c.C, lab: lab(c.L, 0.92 * c.C, h) }; };
function discMinChroma(A, B) {   // 2000 steps on the straight line in linear light
    const a = oklabToLinear(A), b = oklabToLinear(B); let m = 9;
    for (let k = 0; k <= 2000; k++) { const t = k / 2000, [, x, y] = linearToOklab(a.map((v, j) => (1 - t) * v + t * b[j])); m = Math.min(m, Math.hypot(x, y)); }
    return m;
}
const hueOf = v => ((Math.atan2(v[2], v[1]) * 180 / Math.PI) + 360) % 360;
const dE = (a, b) => 100 * Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** The opposite check, for any list of 24 anchors ({lab, oklch}): returns { worstChroma, worstAngleErr } over the 12 pairs. */
function oppositeReport(anchors, searchWindow) {
    let worstChroma = 0, worstAngleErr = 0;
    for (let i = 0; i < 12; i++) {
        const A = anchors[i].lab, B = anchors[i + 12].lab;
        worstChroma = Math.max(worstChroma, discMinChroma(A, B));
        if (searchWindow) {   // independent search of the opposite hue near the claimed one (0.1 degree grid, +- 3 degrees)
            const h0 = hueOf(B); let best = 9, bestH = h0;
            for (let h = h0 - 3; h <= h0 + 3; h += 0.1) { const c = discMinChroma(A, ringColour(h).lab); if (c < best) { best = c; bestH = h; } }
            worstAngleErr = Math.max(worstAngleErr, Math.abs(bestH - h0));
        }
    }
    return { worstChroma, worstAngleErr };
}

async function main() {
    const FC = await import(path.join(ROOT, 'color-harmony/ui/FullColorCalibration.mjs'));
    const ring = FC.fullColorAnchors();
    const asList = a => a.map(x => ({ lab: x.lab, oklch: x.oklch }));

    console.log('== 1. defaults and anchors ==');
    check('the default hue calibration is ostwaldK', FC.DEFAULT_HUE_MAPPING === 'ostwaldK' && FC.HUE_MAPPINGS.includes('ostwaldK') && FC.HUE_MAPPINGS.includes('gamutAware'));
    check('24 anchors, indices 1..24 in order', ring.length === 24 && ring.every((x, i) => x.index === i + 1));
    check('yellow (1) is 107 degrees, red (7) is 27 degrees, chroma reserve 0.92', Math.abs(ring[0].oklch[2] - 107) < 1e-9 && Math.abs(ring[6].oklch[2] - 27) < 1e-9 && FC.K_CHROMA_FRACTION === 0.92);
    check('stored hue angles are strictly decreasing from 1 to 24 (one turn, no gap above 30 degrees)', ring.every((x, i) => { const d = (x.oklch[2] - ring[(i + 1) % 24].oklch[2] + 360) % 360; return d > 0 && d < 30; }));

    console.log('\n== 2. every anchor equals the independently computed cusp colour ==');
    let worstL = 0, worstC = 0, worstRgb = 0, allIn = true;
    for (const x of ring) {
        const ref = ringColour(x.oklch[2]);
        worstL = Math.max(worstL, Math.abs(ref.L - x.oklch[0])); worstC = Math.max(worstC, Math.abs(ref.C - x.oklch[1]));
        allIn = allIn && inSrgb(x.lab) && x.inGamut === true;
        const lin = oklabToLinear(ref.lab).map(c => Math.min(1, Math.max(0, c)));
        const enc = lin.map(c => Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)));
        worstRgb = Math.max(worstRgb, ...enc.map((v, j) => Math.abs(v - x.rgb[j])));
    }
    check('lightness equals the independent cusp lightness within 1e-3', worstL < 1e-3, worstL.toExponential(2));
    check('chroma equals 0.92 times the independent cusp chroma within 1e-3', worstC < 1e-3, worstC.toExponential(2));
    check('sRGB bytes equal the independently encoded colour within 1', worstRgb <= 1, String(worstRgb));
    check('all 24 anchors are inside the sRGB gamut (own test) and flagged inGamut', allIn);

    console.log('\n== 3. Ostwald opposites: i and i+12 mix to gray as discs ==');
    const rep = oppositeReport(asList(ring), true);
    check('smallest disc chroma of every pair i / i+12 is below 0.005', rep.worstChroma < 0.005, rep.worstChroma.toExponential(2));
    check('the hue of i+12 is within 1 degree of the independently searched opposite hue', rep.worstAngleErr < 1, rep.worstAngleErr.toFixed(2));

    console.log('\n== 4. steps ==');
    let maxDL = 0, maxDE = 0, minDE = 99;
    ring.forEach((x, i) => { const n = ring[(i + 1) % 24]; maxDL = Math.max(maxDL, Math.abs(x.oklch[0] - n.oklch[0])); const e = dE(x.lab, n.lab); maxDE = Math.max(maxDE, e); minDE = Math.min(minDE, e); });
    check('neighbour lightness differs by less than 0.12', maxDL < 0.12, maxDL.toFixed(3));
    check('no neighbour step above dE 13 and none below 2.5 (index 24 -> 1 included)', maxDE < 13 && minDE > 2.5, `${minDE.toFixed(1)} .. ${maxDE.toFixed(1)}`);

    console.log('\n== 5. the check can fail (sabotage) ==');
    const sab = asList(ring).map(x => ({ lab: x.lab.slice(), oklch: x.oklch.slice() }));
    const moved = ringColour(ring[12].oklch[2] + 10);
    sab[12] = { lab: moved.lab, oklch: [moved.L, moved.C, ring[12].oklch[2] + 10] };
    const repSab = oppositeReport(sab, false);
    check('sabotage: hue 13 moved by 10 degrees -> the pair 1/13 no longer mixes to gray (chroma above 0.005)', repSab.worstChroma > 0.005, repSab.worstChroma.toFixed(4));
    const old = FC.fullColorAnchors('gamutAware');
    const repOld = oppositeReport(asList(old), false);
    check('the former default (gamutAware) fails the same opposite check', repOld.worstChroma > 0.005, repOld.worstChroma.toFixed(4));
    const sab2 = asList(ring).map(x => ({ lab: x.lab.slice(), oklch: x.oklch.slice() }));
    sab2[3] = { lab: sab2[4].lab.slice(), oklch: sab2[4].oklch.slice() };   // hue 4 replaced by hue 5's colour
    check('sabotage: hue 4 replaced by hue 5 -> pair 4/16 fails', oppositeReport(sab2, false).worstChroma > 0.005);

    console.log('\n== 6. copies and unknown names ==');
    const a1 = FC.fullColorAnchors(); a1[0].lab[0] = 0;
    check('fullColorAnchors returns fresh copies', FC.fullColorAnchors()[0].lab[0] > 0.9);
    check('an unknown calibration name throws', (() => { try { FC.fullColorAnchors('ostwaldKbalanced'); return false; } catch { return true; } })());

    console.log(`\n${checks - failures}/${checks} checks passed`);
    process.exit(failures ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(1); });
