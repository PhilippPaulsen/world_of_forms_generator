/**
 * tools/color/test-lightness-switch.js - task 327 S2. The generator side of "helligkeitsgleich": the switch #btn-lightness-match (index.html), its wiring in ui-farbe.js, the
 * dictionary entries, the module loading. The repo's UI tests read ui-farbe.js as text (it needs a browser); where a rule is a pure decision (the lock of the switch) the REAL
 * function is cut out of the source and run against stubs, so the gate is tested, not only grepped.
 *
 *   node tools/color/test-lightness-switch.js
 *
 * What it pins: the switch is one plain .icon-btn (no style attribute, no rule of its own: typography A6 in spirit), named like the dictionary; it applies to 2, 3, 4 and V only
 * (B, W, S, a handed-back selection, neutral, fill off and a module still loading lock it with a reason); the state is in memory only (no storage call anywhere near it); every
 * selection of a sheet is built in ONE place (buildSelection) so a per-trail stepper rebuilds what was painted; applyHarmony() stays a thin wrapper that ends in applySelection();
 * LightnessMatch.mjs is loaded as a module script with the page's ?v and the phone config does not list the switch (its row would not fit 343 px). Sabotages turn it red.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..', '..');
let failures = 0, checks = 0;
function check(name, ok, detail) { checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); }
const rd = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const stripComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

const HTML = rd('index.html'), UF = rd('ui-farbe.js'), I18N = rd('ui-i18n.js'), PHONE = rd('ui-phone-config.js'), MOD = rd('color-harmony/ui/LightnessMatch.mjs');
const UFC = stripComments(UF);

// ---- the lock decision, cut out of the real source and run -------------------------------------------------------------------
function lockFn(src) {
    const m = src.match(/function lightnessWhy\(why\) \{[\s\S]*?\n  \}\n/);
    if (!m) return null;
    return (env) => {
        const sandbox = Object.assign({
            T: { 'reason.farborgel.loading': 'LOADING', 'reason.lightness.series': 'SERIES', 'reason.lightness.noAnchor': 'NOANCHOR' },
            CUSTOM_HARMONY_TYPE: 'custom', activeLayer: 'base',
            farborgelReady: () => true, lightnessReady: () => true, isNeutral: () => false,
            lastHarmonyTypeFor: () => null, lightnessApplies: t => ['2', '3', '4', 'V'].includes(String(t))
        }, env);
        const ctx = vm.createContext(sandbox);
        vm.runInContext(m[0] + '\nthis.__f = lightnessWhy;', ctx);
        return ctx.__f;
    };
}
function table(src) {
    const make = lockFn(src);
    if (!make) return null;
    const why = (type, extra, arg) => make(Object.assign({ lastHarmonyTypeFor: () => type }, extra || {}))(arg === undefined ? null : arg);
    return {
        ok2: why('2'), ok3: why('3'), ok4: why('4'), okV: why('V'), none: why(null), undef: why(undefined),
        B: why('B'), W: why('W'), S: why('S'), custom: why('custom'),
        neutral: why('2', { isNeutral: () => true }), fillOff: why('2', {}, 'FILLOFF'),
        loadingA: why('2', { farborgelReady: () => false }), loadingB: why('2', { lightnessReady: () => false })
    };
}
const T0 = table(UFC);
console.log('== 1. the lock of the switch (the real function) ==');
check('2, 3, 4, V and "no harmony yet" are not locked', T0 && [T0.ok2, T0.ok3, T0.ok4, T0.okV, T0.none, T0.undef].every(x => x === null), JSON.stringify(T0));
check('B, W and S lock it with the series reason', T0 && [T0.B, T0.W, T0.S].every(x => x === 'SERIES'));
check('a handed-back selection and the neutral state lock it with the no-anchor reason', T0 && T0.custom === 'NOANCHOR' && T0.neutral === 'NOANCHOR');
check('fill off (the row reason) wins; a module still loading locks it (both modules)', T0 && T0.fillOff === 'FILLOFF' && T0.loadingA === 'LOADING' && T0.loadingB === 'LOADING');

console.log('\n== 2. the markup ==');
const btn = (HTML.match(/<button id="btn-lightness-match"[^>]*>/) || [''])[0];
check('one button #btn-lightness-match, a plain .icon-btn, aria-pressed, no style attribute', /class="icon-btn"/.test(btn) && /aria-pressed="false"/.test(btn) && !/style=/.test(btn) && (HTML.match(/id="btn-lightness-match"/g) || []).length === 1, btn.slice(0, 80));
check('it sits in #nav-farbe between the harmony families and the divider, outside both clusters, with no data-level (also in the simple view)', (() => {
    const i = HTML.indexOf('id="btn-lightness-match"'), a = HTML.lastIndexOf('</div>', i), j = HTML.indexOf('nav-divider-b', i);
    return i > 0 && a > HTML.indexOf('id="farbe-family-triangle"') && j > i && !/data-level/.test(btn);
})());
check('no "Wert" in its name or tooltip (that word is V\'s)', !/Wert(?!gleich \(V\))/.test((btn.match(/title="([^"]*)"/) || ['', ''])[1]) && /Nicht Wertgleich \(V\)/.test(btn));
const keyLine = (I18N.match(/'index\.helligkeitsgleich': \{[^\n]*\},?\n/) || [''])[0];
const de = (keyLine.match(/de: '([^']*)'/) || [])[1], en = (keyLine.match(/en: "([^"]*)"/) || [])[1];
check('the dictionary has the key in German and English; the German is the markup text (title = aria-label = key, the rule of test-i18n.js)', !!de && !!en && btn.includes('title="' + de + '"') && btn.includes('aria-label="' + de + '"') && /data-i18n-label="index\.helligkeitsgleich"/.test(btn));
check('the two reasons and the toast text exist in German and English', ['farbe.reason.lightnessSeries', 'farbe.reason.lightnessNoAnchor', 'farbe.lightness.pale'].every(k => new RegExp("'" + k.replace(/\./g, '\\.') + "': \\{ de: '[^']+', en: '[^']+' \\}").test(I18N)));
check('the face is the letter L (plain text like B, W, S, V; no drawing), and its own divider stands between the type group and the switch', />L<\/button>/.test(HTML.slice(HTML.indexOf('id="btn-lightness-match"'), HTML.indexOf('id="btn-lightness-match"') + 900).split('</button>')[0] + '</button>') && !/<svg/.test(HTML.slice(HTML.indexOf('id="btn-lightness-match"'), HTML.indexOf('</button>', HTML.indexOf('id="btn-lightness-match"')))) && (() => { const i = HTML.indexOf('id="btn-lightness-match"'), c = HTML.lastIndexOf('nav-divider-c', i), t = HTML.indexOf('id="farbe-family-triangle"'); return c > t && c < i && HTML.slice(c, i).split('<').length <= 4; })());

console.log('\n== 3. the wiring in ui-farbe.js ==');
check('UI.guard and UI.pressed on the switch; setDisabled with the reason in sync()', /UI\.guard\(lightnessBtn/.test(UFC) && /UI\.pressed\(lightnessBtn\)/.test(UFC) && /UI\.setDisabled\(lightnessBtn, lw\)/.test(UFC));
check('the pressed look is the EFFECTIVE state (on and not locked)', /const on = lightnessOn && !lw;/.test(UFC));
check('the state is in memory only: no storage, no session field anywhere in the switch code', (() => {
    const a = UFC.indexOf('let lightnessOn'), b = UFC.indexOf('function applyHarmony');
    const part = UFC.slice(a, b) + UFC.slice(UFC.indexOf('function lightnessWhy'), UFC.indexOf('if (harmonySelect) {'));
    return a > 0 && !/localStorage|sessionStorage|setItem|lightnessMatch\s*:/.test(part) && !/lightness/i.test(rd('core/session.js') + rd('core/session-writer.js'));
})());
check('buildSelection is the one place a selection is made: applyHarmony and farborgelSelectionFor both use it, nothing else calls farborgelBuildHarmonySelection', (() => {
    const calls = (UFC.match(/window\.farborgelBuildHarmonySelection\(/g) || []).length;
    return calls === 1 && /buildSelection\(a, type, lightnessOn\)/.test(UFC) && /buildSelection\(anchor, type, !!\(rec && rec\.type === type && rec\.matched\)\)/.test(UFC);
})());
check('only the types 2, 3, 4 and V are matched (lightnessApplies is asked in buildSelection and in the click handler)', /if \(!match \|\| !lightnessApplies\(type\)\)/.test(UFC) && /lightnessApplies\(type\)\) applyHarmony\(type\)/.test(UFC));
check('applyHarmony stays a thin wrapper that ends in applySelection(selection, type) (test-farborgel-handoff.js reads it so)', /function applyHarmony\(type\)[\s\S]*?applySelection\(selection, type\);\s*\n\s*\}/.test(UFC));
check('what an application did is recorded where it succeeds (applySelection), after setLastHarmonyTypeFor, and a handed-back selection never counts as matched', /setLastHarmonyTypeFor\(activeLayer, type\);\s*\n\s*\{ const own = type !== CUSTOM_HARMONY_TYPE, report = pendingReport;[^\n]*\n\s*matchedFor\.set\(activeLayer, \{ type: type, matched: own && pendingMatched \}\)/.test(UFC));
check('the second module unlocks the row through its own ready event', /addEventListener\('farborgel-lightness-ready'/.test(UFC) && /dispatchEvent\(new Event\('farborgel-lightness-ready'\)\)/.test(MOD));
check('no fixed colour or font in the switch code (tokens only, typography A2/A7 in spirit)', !/#[0-9a-fA-F]{3,8}\b|font-size|fontSize|style\.(color|background|font)/.test(UFC.slice(UFC.indexOf('let lightnessOn'), UFC.indexOf('function applyHarmony'))));

console.log('\n== 3b. the toast "too pale" (S3) ==');
check('the toast is shown on success only, from applySelection, never for a handed-back selection, and is not repeated within 6 s', /if \(own && report\) paleToast\(report\)/.test(UFC) && /now - lastPaleToast\.at < 6000/.test(UFC) && /UI\.toast\(text, 6000\)/.test(UFC));
check('it names the count and the strongest loss from the match report (pale, kept) and locks nothing', /report\.pale\.map\(function \(i\) \{ return report\.kept\[i\]; \}\)/.test(UFC) && !/setDisabled\(lightnessBtn, [^)]*pale/.test(UFC));
check('the text comes from the dictionary key farbe.lightness.pale with {n} and {pct}', /tr\('farbe\.lightness\.pale', \{ n: n, pct: pct \}/.test(UFC) && /\{n\}[^']*\{pct\}/.test(I18N));
check('sabotage: a toast for a custom selection would be seen', !/if \(report\) paleToast\(report\)/.test(UFC) && /if \(report\) paleToast\(report\)/.test(UFC.replace('if (own && report) paleToast(report)', 'if (report) paleToast(report)')));

console.log('\n== 4. loading and the phone ==');
const ver = (HTML.match(/core\/farborgel-selection\.mjs\?v=([0-9]{8}[a-z]+)/) || [])[1];
check('LightnessMatch.mjs is a module script of index.html with the SAME ?v as the page (no bump)', !!ver && new RegExp('<script type="module" src="color-harmony/ui/LightnessMatch\\.mjs\\?v=' + ver + '"></script>').test(HTML));
check('it does not enter the import map (it is an entry, not an import of the first module)', !/"\.\/color-harmony\/ui\/LightnessMatch\.mjs"/.test(HTML));
check('the phone config does not list it (row 1 would be 393 px, row 2 354 px: more than the 343 px of a 375 px phone)', !/btn-lightness-match/.test(PHONE));

console.log('\n== 5. the checks can fail (sabotage) ==');
const mut = (s, a, b) => { if (!s.includes(a)) throw new Error('sabotage anchor missing: ' + a.slice(0, 40)); return s.replace(a, b); };
const noSeries = table(mut(UFC, "if (type !== null && type !== undefined && !lightnessApplies(type)) return T['reason.lightness.series'];", ''));
check('sabotage: the series gate removed -> B/W/S are no longer locked', noSeries && noSeries.B === null && noSeries.W === null);
const noCustom = table(mut(UFC, "if (type === CUSTOM_HARMONY_TYPE) return T['reason.lightness.noAnchor'];", ''));
check('sabotage: the handed-back gate removed -> custom no longer gets the no-anchor reason (the series gate would still lock it, with the wrong text)', noCustom && noCustom.custom !== 'NOANCHOR');
const noNeutral = table(mut(UFC, "if (isNeutral()) return T['reason.lightness.noAnchor'];", ''));
check('sabotage: the neutral gate removed -> neutral is no longer locked', noNeutral && noNeutral.neutral === null);
check('sabotage: a second direct build call would be seen', (UFC.replace('buildSelection(anchor, type,', 'window.farborgelBuildHarmonySelection(anchor, type,').match(/window\.farborgelBuildHarmonySelection\(/g) || []).length === 2);
check('sabotage: a localStorage write in the switch code would be seen', /localStorage/.test(mut(UFC, 'let lightnessOn = false;', "let lightnessOn = localStorage.getItem('x') === '1';")));

console.log(`\n${checks - failures}/${checks} checks passed`);
process.exit(failures ? 1 : 0);
