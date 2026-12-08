// Task 194: the Truchet bar's debounce (A), the status hint after 2 s (B) and the phone layout without a third row (D1). Source text of ui-truchet.js, ui-i18n.js and style.css. No browser.
//   node tools/ui/test-truchet-debounce.js
// The behaviour itself (one configure and one worker job for a burst, the same end state and canvas hash as a single step, flush before an export, discard at switching off and at Cancel,
// the display jumping back after a rejected patch, the hint timer) was measured in the browser; the numbers are in _Plaene/Truchet-Debounce-194-Bericht.md. This file pins the design so it cannot be lost quietly.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const JS = read('ui-truchet.js'), I18N = read('ui-i18n.js'), CSS = read('style.css'), CORE = read('core/truchet.js');
let failures = 0, checks = 0;
const check = (name, ok, detail) => { checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); };
const T = (name, fn) => { try { fn(); } catch (e) { check(name, false, 'threw: ' + String(e && e.message).slice(0, 140)); } };
const body = (src, head) => { const i = src.indexOf(head); if (i < 0) return ''; let d = 0, j = src.indexOf('{', i); const s = j; for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) break; } return src.slice(s, j + 1); };

T('debounce', () => {
    const m = JS.match(/const DEBOUNCE_MS = (\d+)/);
    check('the debounce is a named constant between 150 and 250 ms', !!m && +m[1] >= 150 && +m[1] <= 250, m && m[1]);
    const change = body(JS, 'function change(patch, defer)');
    check('change(patch, defer) collects a deferred patch in `pending` and restarts ONE timer (setTimeout(flush, DEBOUNCE_MS)); only then it returns', /pending = \{\.\.\.pending, \.\.\.patch\}/.test(change) && /clearTimeout\(pendingTimer\); pendingTimer = setTimeout\(flush, DEBOUNCE_MS\)/.test(change));
    check('an immediate change merges the pending patch and applies it once (the control that is not deferred flushes first)', /const merged = \{\.\.\.pending, \.\.\.patch\}; pending = null;/.test(change) && /Truchet\.configure\(\{\.\.\.merged,useWorker:true\}\)/.test(change));
    const flush = body(JS, 'function flush()');
    check('flush applies the pending patch with ONE Truchet.configure + redraw, drops it when no Truchet state is left, and re-syncs in finally (a rejected patch: the display returns to the real state)', /Truchet\.configure\(\{\.\.\.patch,useWorker:true\}\); redraw\(\);/.test(flush) && /if \(!Truchet\.state\)/.test(flush) && /finally \{ sync\(\); \}/.test(flush));
    check('discard drops the pending patch without applying it', /function discard\(\)[\s\S]{0,160}pending = null/.test(JS));
    check('the display reads the pending values (cur() = state + pending): nextOf, selectFamily, selectAxis, the size field, the seed field and the Match button', /const cur = \(\) =>/.test(JS) && /const current=cur\(\)/.test(JS) && /s=cur\(\)/.test(JS) && /cur\(\)\.group/.test(JS) && /field\.value=cur\(\)\[key\]/.test(JS) && /seed\.value = cur\(\)\.seed/.test(JS) && /free:!cur\(\)\.free/.test(JS));
    check('the four steppers defer: group and orientation (apply), size (change handler), seed (applySeed without Enter)', /selectAxis\(target\.value,true\)/.test(JS) && /selectFamily\(target\.value,true\)/.test(JS) && /change\(\{group:target\.value\},true\)/.test(JS) && /change\(\{\[key\]:value\},true\)/.test(JS) && /change\(\{seed:value\}, immediate !== true\)/.test(JS) && /applySeed\(true\)/.test(JS));
    check('the family and orientation SELECTS, Match and the Enter key stay immediate (no defer argument)', /addEventListener\('change',e=>selectFamily\(e\.target\.value\)\)/.test(JS) && /addEventListener\('change',e=>selectAxis\(e\.target\.value\)\)/.test(JS));
});

T('flush and discard rules', () => {
    check('every control outside #truchet-bar flushes first: capture-phase listeners on pointerdown, keydown, click and change (switching on, export, session save, layer change, undo / redo)', /const flushOutside = e => \{ if \(pending && !\(e\.target instanceof Element && e\.target\.closest\('#truchet-bar'\)\)\) flush\(\); \}/.test(JS) && /\['pointerdown', 'keydown', 'click', 'change'\]/.test(JS) && /document\.addEventListener\(type, flushOutside, true\)/.test(JS));
    check('Cancel discards the pending patch before it cancels the search', /addEventListener\('click',\(\)=>\{discard\(\);Truchet\.cancel\(\);\}\)/.test(JS));
    check('switching off discards the pending patch before it switches off', /toggle\.addEventListener\('click', \(\) => \{ discard\(\); change\(\{enabled:false\}\)/.test(JS));
    check('window.TruchetUI offers flush / discard / hasPending for callers that are not a click or a key', /window\.TruchetUI = \{flush, discard, hasPending/.test(JS));
});

T('status hint', () => {
    const m = JS.match(/SLOW_MS = (\d+)/);
    check('the hint comes after 2 s of computing (SLOW_MS = 2000)', !!m && +m[1] === 2000);
    const slow = body(JS, 'function slowTrack(state, running)');
    check('the hint timer is cleared when nothing computes (result, cancel, error), when the attempt changes, and when the bar has no state', /if \(!running\) \{ clearTimeout\(slowTimer\)/.test(slow) && /slowAttempt !== state\.attempt/.test(slow) && /slowTrack\(null, false\)/.test(JS));
    check('the hint is added to the phase text only while a phase runs and not for "cancelled"; it names no percentage (the worker reports phase names only)', /slow&&state\.phase!=='cancelled'\?' · '\+UI\.t\('truchet\.slow'\)/.test(JS) && !/\d\s*%/.test(JS.slice(JS.indexOf('function slowTrack'), JS.indexOf('function slowTrack') + 600)));
    const k = I18N.match(/'truchet\.slow': \{ de: '([^']+)', en: '([^']+)' \}/);
    check('the text exists in German and English in the text system', !!k && k[1].length > 5 && k[2].length > 5, k && k[1] + ' | ' + k[2]);
    check('the worker still reports phase names only (core/truchet.js untouched by this task)', /data\.phase\)\{c\.owner\.phase=data\.phase;document\.dispatchEvent\(new Event\('truchet-status'\)\)/.test(CORE));
});

T('phone layout D1', () => {
    const mq = CSS.indexOf('@media (max-width: 357px) {   /* task 194');
    check('below 358px the stepper icons give way inside ONE media query rule', mq > 0 && /html\.ph #truchet-bar \.stepper-icon \{ display: none; \}/.test(CSS.slice(mq, mq + 700)));
    check('the 152px bar of task 193 is gone: --ph-truchet-h stays 100px at every phone width', !/--ph-truchet-h: 152px/.test(CSS) && /--ph-truchet-h: 100px/.test(CSS));
    check('the cancel button keeps its place right of the second row (absolute, right 0, top target + sp-1) and has no third-row rule', /html\.ph #truchet-bar \.truchet-cancel \{ position: absolute; right: 0; top: calc\(var\(--target\) \+ var\(--sp-1\)\); \}/.test(CSS) && !/2 \* var\(--target\) \+ 2 \* var\(--sp-1\)/.test(CSS));
});

console.log(`\n${checks - failures}/${checks} checks passed`);
console.log(failures ? 'FAIL' : 'PASS');
process.exit(failures ? 1 : 0);
