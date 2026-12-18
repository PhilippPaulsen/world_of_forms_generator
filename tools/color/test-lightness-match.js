/**
 * tools/color/test-lightness-match.js - task 327 S1. color-harmony/ui/LightnessMatch.mjs (the "helligkeitsgleich" step) checked against an
 * INDEPENDENT calculation: own Oklab matrices, own gamut test, own chroma limit search. Nothing here calls maxChroma() or mapToGamut()
 * to produce an expectation; the selections themselves come from the real buildHarmonySelection().
 *
 *   node tools/color/test-lightness-match.js
 *
 * What it pins, over all 24 hues x 28 registers x the types 2, 3, 4 and V (2688 selections): every member except the anchor has the
 * anchor's Oklab L (displayOklab 1e-6; the encoded bytes within 0.0025), its hue, a chroma that is never larger than before and never
 * above the sRGB limit at that L, and loses chroma ONLY where the unchanged chroma would not fit; the anchor is byte-identical;
 * w/s/v, labels, identities, classification and provenance are untouched; the input is not mutated; srgb, displayColor and displayColors
 * agree. Plus the Gelb/Rot `pa` numbers of the plan, the pale rule, the type gate, and seven sabotages (each must turn the checker red).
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
const decode = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const rad = d => d * Math.PI / 180;
const lab = (L, C, h) => [L, C * Math.cos(rad(h)), C * Math.sin(rad(h))];
const inSrgb = v => oklabToLinear(v).every(x => x >= -1e-9 && x <= 1 + 1e-9);
function maxC(L, h) { let lo = 0, hi = 0.6; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (inSrgb(lab(L, m, h))) lo = m; else hi = m; } return lo; }
const chromaOf = v => Math.hypot(v[1], v[2]);
const hueOf = v => Math.atan2(v[2], v[1]) * 180 / Math.PI;
const angDiff = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
const bytesL = rgb => linearToOklab(rgb.map(decode))[0];
const encode = lin => lin.map(c => { c = Math.min(1, Math.max(0, c)); return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)); });
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function main() {
    const LM = await import(path.join(ROOT, 'color-harmony/ui/LightnessMatch.mjs'));
    const { buildHarmonySelection } = await import(path.join(ROOT, 'core/farborgel-selection.mjs'));
    const { default: Engine } = await import(path.join(ROOT, 'core/farborgel-engine.mjs'));
    const labels = Engine.triangle(1).map(f => f.label.slice(1));
    const TYPES = ['2', '3', '4', 'V'];

    // the selections once; each checker run gets fresh copies
    const sels = [];
    for (const type of TYPES) for (let h = 1; h <= 24; h++) for (let r = 0; r < 28; r++) sels.push({ type, h, r, sel: buildHarmonySelection({ hueIndex: h, registerIndex: r }, type) });

    // Runs the whole contract against an implementation (the real one, or a sabotaged one) and returns the list of broken rules.
    function verify(fn) {
        const bad = new Set(); const note = s => bad.add(s);
        for (const { sel } of sels) {
            const before = JSON.parse(JSON.stringify(sel)), input = JSON.parse(JSON.stringify(sel));
            let res;
            try { res = fn(input); } catch (e) { note('throws'); continue; }
            const out = res.selection, ref = sel.activeMemberIndex;
            if (!eq(input, before)) note('input mutated');
            if (!out || out.members.length !== sel.members.length) { note('shape'); continue; }
            const La = sel.members[ref].displayOklab[0];
            if (!eq(out.members[ref], sel.members[ref]) || !eq(out.displayColors[ref], sel.displayColors[ref])) note('anchor changed');
            out.members.forEach((m, i) => {
                const o = sel.members[i];
                if (!eq(m.analyticalCoordinate, o.analyticalCoordinate) || !eq(m.historicalCoordinate, o.historicalCoordinate) || !eq(m.oklab, o.oklab) || m.identity !== o.identity || m.sourceType !== o.sourceType) note('data changed');
                if (!eq(m.srgb, m.displayColor.channels) || !eq(m.srgb, out.displayColors[i]) || m.displayColor.space !== 'srgb') note('bytes disagree');
                if (!m.srgb.every(b => Number.isInteger(b) && b >= 0 && b <= 255)) note('bytes range');
                if (i === ref) return;
                const d = m.displayOklab, C0 = chromaOf(o.displayOklab), h0 = hueOf(o.displayOklab), C1 = chromaOf(d);
                if (Math.abs(d[0] - La) > 1e-6) note('L not equal (Oklab)');
                if (Math.abs(bytesL(m.srgb) - La) > 0.0025) note('L not equal (bytes)');
                if (!inSrgb(d)) note('outside gamut');
                if (C1 > maxC(La, hueOf(d)) + 1e-6) note('chroma above the limit');
                if (C1 > C0 + 1e-9) note('chroma grew');
                if (C0 > 1e-3 && angDiff(hueOf(d), h0) > 1e-4) note('hue moved');
                if (inSrgb(lab(La, C0, h0)) && Math.abs(C1 - C0) > 1e-9) note('chroma cut although it fits');
                if (!inSrgb(lab(La, C0, h0)) && C1 < maxC(La, h0) * 0.999) note('chroma cut too far');
            });
            if (!eq(out.classification, sel.classification) || !eq(out.provenance, sel.provenance) || out.activeMemberIndex !== sel.activeMemberIndex || out.version !== 1) note('classification or provenance changed');
        }
        return [...bad];
    }

    console.log('== 1. the real implementation, 2688 selections ==');
    const real = verify(s => LM.matchLightness(s));
    check('every rule of the contract holds for all 24 hues x 28 registers x 2, 3, 4, V', real.length === 0, real.join(' | '));
    check('the type gate: 2, 3, 4, V apply; B, W, S and others do not', ['2', '3', '4', 'V', 3].every(LM.lightnessMatchApplies) && ['B', 'W', 'S', '5', 'custom', '', undefined].every(t => !LM.lightnessMatchApplies(t)));
    check('pale rule constants: kept < 0.30 of a chroma of at least 0.04', LM.PALE_KEPT_FRACTION === 0.3 && LM.PALE_MIN_CHROMA === 0.04);

    console.log('\n== 2. numbers of the plan (Ring K, register pa) ==');
    const pa = labels.indexOf('pa');
    const keptOf = (hue, type) => { const s = buildHarmonySelection({ hueIndex: hue, registerIndex: pa }, type); const r = LM.matchLightness(s); return r.report; };
    const gelb2 = keptOf(1, '2'), rot2 = keptOf(7, '2'), ublau2 = keptOf(13, '2'), see2 = keptOf(19, '2');
    const near = (x, y, t = 0.01) => Math.abs(x - y) <= t;
    check('Gelb pa, Zweiklang: the opposite keeps 11 %', near(gelb2.kept[1], 0.11), gelb2.kept[1].toFixed(3));
    check('Rot pa: 80 %, Ublau pa: 62 %, Seegruen pa: 23 %', near(rot2.kept[1], 0.80) && near(ublau2.kept[1], 0.62) && near(see2.kept[1], 0.23), [rot2, ublau2, see2].map(r => r.kept[1].toFixed(3)).join(' '));
    check('anchor lightness in the report equals the anchor displayOklab L (Gelb 0.942, Ublau 0.517)', near(gelb2.L, 0.942, 0.0015) && near(ublau2.L, 0.517, 0.0015), gelb2.L.toFixed(4) + ' ' + ublau2.L.toFixed(4));
    check('pale members: Gelb pa Zweiklang -> [1]; Rot pa Zweiklang -> none', eq(gelb2.pale, [1]) && eq(rot2.pale, []));
    const regs = ['ie', 'lg', 'ni'];
    let lossless = true;
    for (const reg of regs) for (const hue of [1, 7, 13, 19]) for (const type of ['2', '3', '4']) {
        const r = LM.matchLightness(buildHarmonySelection({ hueIndex: hue, registerIndex: labels.indexOf(reg) }, type)).report;
        if (r.kept.some(k => k < 0.9999)) lossless = false;
    }
    check('middle registers ie, lg, ni lose no chroma in 2, 3, 4 at the four main anchors', lossless);

    console.log('\n== 3. reference member, V and reports ==');
    const v7 = buildHarmonySelection({ hueIndex: 7, registerIndex: pa }, 'V');
    check('V at hue 7: the series BEGINS with the anchor (member 0, hue 7, then 8 ... 24, 1 ... 6); the reference is still activeMemberIndex, never a hard-coded position', v7.activeMemberIndex === 0 && v7.members.length === 24 && v7.members[0].analyticalCoordinate.hueIndex === 7 && v7.members[23].analyticalCoordinate.hueIndex === 6);
    const rv = LM.matchLightness(v7);
    check('report.reference = activeMemberIndex; all 24 members have the anchor L', rv.report.reference === 0 && rv.selection.members.every(m => Math.abs(m.displayOklab[0] - v7.members[0].displayOklab[0]) < 1e-6));
    check('an explicit reference member is honoured', (() => { const r = LM.matchLightness(v7, 5); return r.report.reference === 5 && Math.abs(r.selection.members[0].displayOklab[0] - v7.members[5].displayOklab[0]) < 1e-6; })());
    let paleOk = true;
    for (const { sel } of sels.filter(x => x.r === pa || x.r === labels.indexOf('ca'))) {
        const r = LM.matchLightness(sel).report;
        const own = sel.members.map((m, i) => i !== sel.activeMemberIndex && chromaOf(m.displayOklab) >= 0.04 && r.chromaAfter[i] / chromaOf(m.displayOklab) < 0.3 ? i : -1).filter(i => i >= 0);
        if (!eq(own, r.pale)) paleOk = false;
    }
    check('report.pale lists exactly the members that keep under 30 % of a chroma of at least 0.04 (own recomputation)', paleOk);
    check('report.kept = after / before (1 for the anchor)', (() => { const r = gelb2; return r.kept[0] === 1 && near(r.kept[1], r.chromaAfter[1] / r.chromaBefore[1], 1e-12); })());

    console.log('\n== 4. invalid input ==');
    const thr = f => { try { f(); return false; } catch { return true; } };
    check('not a HarmonySelection, or a bad reference, throws', thr(() => LM.matchLightness(null)) && thr(() => LM.matchLightness({ version: 2, members: [{}] })) && thr(() => LM.matchLightness(v7, 24)) && thr(() => LM.matchLightness(v7, -1)) && thr(() => LM.matchLightness(v7, 1.5)));
    const gray = JSON.parse(JSON.stringify(buildHarmonySelection({ hueIndex: 1, registerIndex: pa }, '2')));
    gray.members[1].displayOklab = [0.5, 0, 0];
    const rg = LM.matchLightness(gray);
    check('a gray member (no chroma) takes the anchor L with chroma 0 and counts as kept 1', Math.abs(rg.selection.members[1].displayOklab[0] - gray.members[0].displayOklab[0]) < 1e-12 && rg.selection.members[1].displayOklab[1] === 0 && rg.report.kept[1] === 1);

    console.log('\n== 5. the checker can fail (sabotage) ==');
    const real2 = s => LM.matchLightness(s);
    const clone = s => JSON.parse(JSON.stringify(s));
    const mutants = {
        'matching switched off': s => ({ selection: clone(s), report: {} }),
        'reference is the last member instead of the anchor': s => LM.matchLightness(s, s.members.length - 1),
        'channels clipped instead of cutting chroma': s => {
            const o = clone(s), La = s.members[s.activeMemberIndex].displayOklab[0];
            o.members.forEach((m, i) => { if (i === s.activeMemberIndex) return; const C = chromaOf(m.displayOklab), h = hueOf(m.displayOklab); const l = lab(La, C, h); const rgb = encode(oklabToLinear(l)); m.displayOklab = l; m.srgb = rgb; m.displayColor = { space: 'srgb', channels: rgb.slice() }; o.displayColors[i] = rgb.slice(); });
            return { selection: o, report: {} };
        },
        'the anchor is overwritten too': s => { const r = real2(s); const a = s.activeMemberIndex; r.selection.members[a].srgb = [1, 2, 3]; r.selection.members[a].displayColor.channels = [1, 2, 3]; r.selection.displayColors[a] = [1, 2, 3]; return r; },
        'the input is mutated': s => { const r = real2(clone(s)); s.members[1].srgb = [0, 0, 0]; return r; },
        'a 0.92 reserve on top (cuts colours that fit)': s => {
            const r = real2(s); r.selection.members.forEach((m, i) => { if (i === s.activeMemberIndex) return; const C = chromaOf(m.displayOklab), h = hueOf(m.displayOklab); const l = lab(m.displayOklab[0], C * 0.92, h); const rgb = encode(oklabToLinear(l)); m.displayOklab = l; m.srgb = rgb; m.displayColor.channels = rgb.slice(); r.selection.displayColors[i] = rgb.slice(); });
            return r;
        },
        'the labels are rewritten': s => { const r = real2(s); r.selection.members[1].identity = 'x'; return r; },
        'the hue is shifted by 5 degrees': s => {
            const r = real2(s); r.selection.members.forEach((m, i) => { if (i === s.activeMemberIndex) return; const C = chromaOf(m.displayOklab), h = hueOf(m.displayOklab) + 5; const l = lab(m.displayOklab[0], Math.min(C, maxC(m.displayOklab[0], h)) * 0.999, h); const rgb = encode(oklabToLinear(l)); m.displayOklab = l; m.srgb = rgb; m.displayColor.channels = rgb.slice(); r.selection.displayColors[i] = rgb.slice(); });
            return r;
        }
    };
    for (const [name, fn] of Object.entries(mutants)) {
        const broken = verify(fn);
        check(`sabotage: ${name} -> red`, broken.length > 0, broken.slice(0, 3).join(' | '));
    }

    console.log(`\n${checks - failures}/${checks} checks passed`);
    process.exit(failures ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(1); });
