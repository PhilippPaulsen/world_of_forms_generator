/*
 * tools/ui/test-confirm-dialog.js - task 143: UI.confirm (ui.js), the guard of Clear and Reset Color (ui-rail.js), the markup and the texts.
 * UI.confirm runs on DOM stubs (its source is cut out of ui.js); the guard is checked on the source text and in the browser (the Browser-Test of the task report).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
let failures = 0, checks = 0;
const check = (name, ok, detail) => { checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); };
process.on('uncaughtException', e => { console.log('FAIL  the test run itself crashed: ' + (e && e.message)); process.exit(1); });

const ui = read('ui.js');
const src = ui.slice(ui.indexOf('// ---- UI.confirm:'), ui.indexOf('// ---- one sync entry point'));
function world(withMarkup) {
    const mk = () => { const el = { cls: new Set(['hidden']), l: {}, text: '', attrs: {}, classList: { add: c => el.cls.add(c), remove: c => el.cls.delete(c), contains: c => el.cls.has(c) },
        addEventListener(t, f) { (el.l[t] = el.l[t] || []).push(f); }, removeEventListener(t, f) { el.l[t] = (el.l[t] || []).filter(x => x !== f); },
        setAttribute(k, v) { el.attrs[k] = v; }, click() { (el.l.click || []).slice().forEach(f => f({ target: el })); }, get textContent() { return el.text; }, set textContent(v) { el.text = v; } }; return el; };
    const els = withMarkup ? { 'confirm-overlay': mk(), 'confirm-cancel': mk(), 'confirm-ok': mk(), 'confirm-title': mk(), 'confirm-text': mk() } : {};
    const calls = { dialog: 0 };
    const ctx = vm.createContext({ document: { getElementById: id => els[id] || null, createElement: () => mk() }, dialog: () => { calls.dialog++; }, Promise, console });
    vm.runInContext(src + '\n;this.confirmDialog = confirmDialog;', ctx);
    return { els, ctx, calls, run: o => ctx.confirmDialog(o) };
}
(async () => {
    let w = world(true); const focus = { n: 0 }; const trig = { focus() { focus.n++; }, offsetParent: {} };
    let p = w.run({ title: 'T', text: 'X', confirm: 'Löschen', trigger: trig });
    check('opening: the overlay is shown, title / text / confirm label are set, the dialog keyboard behaviour is wired once', !w.els['confirm-overlay'].cls.has('hidden') && w.els['confirm-title'].text === 'T' && w.els['confirm-text'].text === 'X' && w.els['confirm-ok'].text === 'Löschen' && w.calls.dialog === 1);
    w.els['confirm-ok'].click();
    check('confirm resolves true, closes, gives the focus back to the trigger', (await p) === true && w.els['confirm-overlay'].cls.has('hidden') && focus.n === 1);
    p = w.run({ title: 'T', text: 'X', confirm: 'C', trigger: trig }); w.els['confirm-cancel'].click();
    check('Cancel resolves false and closes', (await p) === false && w.els['confirm-overlay'].cls.has('hidden'));
    p = w.run({ title: 'T', text: 'X', confirm: 'C', trigger: trig }); w.els['confirm-overlay'].click();
    check('a click on the backdrop (the overlay itself) resolves false', (await p) === false);
    p = w.run({ title: 'T', text: 'X', confirm: 'C', trigger: trig });
    const second = await w.run({ title: 'U', text: 'Y', confirm: 'D', trigger: trig });
    check('a second call while one is open resolves false at once and does not change the open dialog', second === false && w.els['confirm-title'].text === 'T');
    w.els['confirm-cancel'].click(); await p;
    p = w.run({ title: 'A', text: 'B', confirm: 'C', trigger: trig }); w.els['confirm-ok'].click();
    check('listeners are removed after each use (a later dialog is not answered twice)', (await p) === true && (w.els['confirm-ok'].l.click || []).length === 0 && (w.els['confirm-cancel'].l.click || []).length === 0);
    const bare = world(false);
    check('without the markup (a reduced shell) it resolves true: the action is never blocked by a missing dialog', (await bare.run({ title: 'x' })) === true);

    console.log('\n== markup and wiring ==');
    const html = read('index.html'), rail = read('ui-rail.js');
    check('index.html has #confirm-overlay (dialog-overlay, hidden, aria-modal) with Cancel FIRST and the red confirm button after it', /<div id="confirm-overlay" class="dialog-overlay hidden" role="dialog" aria-modal="true">[\s\S]*?id="confirm-cancel"[\s\S]*?id="confirm-ok" class="dialog-danger"/.test(html));
    check('ui-rail.js guards Clear on the mousedown and Reset Color on the click, only when there is something to lose, and replays the event with a one-shot mark', /id: 'btn-clear', type: 'mousedown'[\s\S]*?activeConnections\(\)\.length > 0/.test(rail) && /id: 'btn-face-colors-reset', type: 'click'[\s\S]*?st\.size > 0/.test(rail) && /__confirmed/.test(rail) && /stopImmediatePropagation/.test(rail) && /\}, true\);/.test(rail));
    const dict = require('../../ui-i18n.js').DICT;
    check('the texts exist in both languages (clear, reset, confirm.cancel)', ['confirm.cancel', 'clear.title', 'clear.text', 'clear.confirm', 'reset.title', 'reset.text', 'reset.confirm'].every(k => dict[k] && dict[k].de && dict[k].en));
    check('the texts say it cannot be undone (Clear and Reset)', /nicht rückgängig/.test(dict['clear.text'].de) && /cannot be undone/.test(dict['clear.text'].en) && /nicht rückgängig/.test(dict['reset.text'].de) && /cannot be undone/.test(dict['reset.text'].en));
    // task 200: pinned against af6c829d without the task-200 hunk (layerSizeDisplay, three lines) (was git diff --stat main -- sketch.js core/)
    // task 206: sketch.js pinned against af6c829d without the task-206 hunks (before-task206.js) and the task-200 hunk (was without the task-200 hunk only)
    // task 205: core/ pinned against 25fb727a, core/forms.js without the task-205 block (alignLayerSameShape, alignMeshClass) (was git diff --stat main -- core/)
    // task 211: core/truchet.js pinned against 55698784 without the task-211 hunks (midpoint prefilter in hexDetect; exact literal pairs from the diff 55698784 -> task 211,
    // each must be found once, the reverse must give 55698784 byte for byte) (was in the git diff --stat 25fb727a above)
    let diff = ''; try {
        diff = execSync("git diff --stat 25fb727a -- core/ ':(exclude)core/forms.js' ':(exclude)core/truchet.js'", { cwd: ROOT }).toString().trim();
        const T211 = [{"a":"    carriers.set(carrierNames[cid],events);\n  }\n  const traces=[],anchors=new Map(),supports=[],midSource=[];\n  for(const [key,events] of carriers){\n    let level=0,previous=0;const runs=[];\n","b":"    carriers.set(carrierNames[cid],events);\n  }\n  const traces=[],anchors=new Map(),supports=[];\n  for(const [key,events] of carriers){\n    let level=0,previous=0;const runs=[];\n"},{"a":"      // am linken Rand kein Intervall beginnt. Beide einseitigen Werte prüfen.\n      if(before!==after)breaks.push('0/1');\n      // Task 211: Rohdaten für die Intervallmitten (hexMidpoints), gerechnet wird erst bei Bedarf in hexDetect.\n      midSource.push({line:key.startsWith('line|'),A,B,c,w,axis,period,cyclic,before,after});\n      for(const at of breaks){\n        const [v,d]=at.split('/').map(BigInt);\n","b":"      // am linken Rand kein Intervall beginnt. Beide einseitigen Werte prüfen.\n      if(before!==after)breaks.push('0/1');\n      for(const at of breaks){\n        const [v,d]=at.split('/').map(BigInt);\n"},{"a":"    }\n  }\n  return {key:traces.sort().join(';'),points:[...anchors.values()],supports,midSource};\n}\nfunction hexFoldPoint(p,n){\n","b":"    }\n  }\n  return {key:traces.sort().join(';'),points:[...anchors.values()],supports};\n}\nfunction hexFoldPoint(p,n){\n"},{"a":"  };\n}\n// Task 211: Intervallmitten der Grundspur als zweiter Vorfilter. Eine Symmetrie bildet je Träger Bruchstellen auf Bruchstellen und damit die Mitten\n// der Intervalle mit Wert ≠ 0 auf ebensolche Mitten ab (Linien auf Linien, Flächen auf Flächen; das Vorzeichen eines Flächenträgers wird nicht verglichen).\n// Notwendige Bedingung: ein Kandidat, der eine Mitte nicht auf eine Mitte abbildet, ist keine Symmetrie. Träger ohne Bruchstelle liefern keine Mitte.\n// Ein Durchlauf je Träger über die sortierten Läufe; Wert eines Intervalls = Wert nach seiner linken Bruchstelle; das letzte Intervall läuft über die Periode.\n// Rückfall: DETECT_MIDS=false; Tests: globalThis.TRUCHET_DETECT_MIDS=false (aus), TRUCHET_DETECT_VERIFY (spurt jede Verwerfung nach), TRUCHET_DETECT_MIDS_STATS (Zähler).\nconst DETECT_MIDS=true;\nfunction hexMidpoints(source,n,stats){\n  const count=k=>{if(stats)stats[k]=(stats[k]||0)+1;};\n  const line=new Map(),face=new Map();\n  count('computed');\n  for(const {line:isLine,A,B,c,w,axis,period,cyclic,before,after} of source){\n    const marks=[];\n    if(before!==after)marks.push([0n,1n,after]);\n    for(const [at,value] of cyclic){\n      if(at==='0/1'||at===period+'/1')continue;\n      const [v,d]=at.split('/').map(BigInt);marks.push([v,d,value]);\n    }\n    if(!marks.length){count('noBreak');continue;}\n    if(marks.length===1)count('single');\n    for(let j=0;j<marks.length;j++){\n      const [v1,d1,value]=marks[j];\n      if(value==='0')continue;\n      let [v2,d2]=marks[(j+1)%marks.length];\n      if(j+1===marks.length){v2+=period*d2;count('wrap');}\n      if(value==='-1')count('negative');\n      const v=v1*d2+v2*d1,d=2n*d1*d2;\n      const q=hexFoldPoint(axis===0?point(B*w*v,c*d-A*w*v,B*w*d):point(c*d-B*w*v,A*w*v,A*w*d),n);\n      (isLine?line:face).set(q.join(),q);\n    }\n  }\n  return {line:[...line.values()],lineKeys:new Set(line.keys()),face:[...face.values()],faceKeys:new Set(face.keys())};\n}\nfunction hexDetect(pieces,n){\n  const base=hexTrace(pieces,n),anchors=base.points;\n","b":"  };\n}\nfunction hexDetect(pieces,n){\n  const base=hexTrace(pieces,n),anchors=base.points;\n"},{"a":"  const useClosure=DETECT_CLOSURE&&globalThis.TRUCHET_DETECT_CLOSURE!==false,verify=globalThis.TRUCHET_DETECT_VERIFY===true;\n  const group=useClosure?hexSymmetryClosure(n,12*anchors.length):null;\n  // Task 211: Mittenfilter erst nach der ersten Ablehnung durch eine volle Spur (im Hauptfall ohne Ablehnungen wird nie gerechnet).\n  const useMids=DETECT_MIDS&&globalThis.TRUCHET_DETECT_MIDS!==false,stats=globalThis.TRUCHET_DETECT_MIDS_STATS;\n  let mids=null,rejected=0;\n  for(let k=0;k<12;k++){\n    const image=anchors.map(p=>affine(p,d6[k]));\n","b":"  const useClosure=DETECT_CLOSURE&&globalThis.TRUCHET_DETECT_CLOSURE!==false,verify=globalThis.TRUCHET_DETECT_VERIFY===true;\n  const group=useClosure?hexSymmetryClosure(n,12*anchors.length):null;\n  for(let k=0;k<12;k++){\n    const image=anchors.map(p=>affine(p,d6[k]));\n"},{"a":"        found.push({k,t});continue;\n      }\n      if(useMids&&rejected){\n        mids??=hexMidpoints(base.midSource,n,stats);\n        const off=(list,set)=>!list.every(p=>set.has(hexFoldPoint(psum(affine(p,d6[k]),t),n).join()));\n        if(off(mids.line,mids.lineKeys)||off(mids.face,mids.faceKeys)){\n          if(stats)stats.rejected=(stats.rejected||0)+1;\n          if(verify&&hexTrace(movedTrace(pieces,d6[k],t),n,true).key===base.key){\n            globalThis.TRUCHET_DETECT_MIDS_FAILS=(globalThis.TRUCHET_DETECT_MIDS_FAILS||0)+1;throw Error('mids');\n          }\n          continue;\n        }\n      }\n      if(hexTrace(movedTrace(pieces,d6[k],t),n,true).key===base.key){found.push({k,t});group?.add(k,t);}\n      else rejected++;\n    }\n  }\n","b":"        found.push({k,t});continue;\n      }\n      if(hexTrace(movedTrace(pieces,d6[k],t),n,true).key===base.key){found.push({k,t});group?.add(k,t);}\n    }\n  }\n"}];
        let tr = fs.readFileSync(path.join(ROOT, 'core', 'truchet.js'), 'utf8'); const trRef = execSync('git show 55698784:core/truchet.js', { cwd: ROOT, maxBuffer: 64 << 20 }).toString();
        const miss = T211.filter(h => tr.split(h.a).length !== 2).length;
        if (miss) diff += ' core/truchet.js: ' + miss + ' task-211 hunk(s) not found once';
        else { for (const h of T211) tr = tr.replace(h.a, () => h.b); if (tr !== trRef) diff += ' core/truchet.js differs from 55698784 beyond the task-211 hunks'; }
        const T205 = /\n\/\/ Task 205 \(plan _Plaene\/Angleichen-P1-P2-Plan\.md 2\.1, option C\)[\s\S]*?\n    return 'partial';\n\}\n/g;
        const fm = fs.readFileSync(path.join(ROOT, 'core', 'forms.js'), 'utf8'), fmRef = execSync('git show 25fb727a:core/forms.js', { cwd: ROOT, maxBuffer: 64 << 20 }).toString();
        const hits = (fm.match(T205) || []).length;
        if (hits !== 1) diff += ' core/forms.js: the task-205 block is not found once (' + hits + ')';
        else if (fm.replace(T205, '') !== fmRef) diff += ' core/forms.js differs from 25fb727a beyond the task-205 block';
    } catch (e) { diff = 'git? ' + e.message; }
    let skSame = false, skWhy = ''; try {
        const T200_NEW = "// Task 200: at most four characters - two decimals below 10, one from 10 on (the one case: a triangle base of size 9 aligns a hexagon layer to 10.39, shown 10.4), so the\n// number fits the phone's 40 px field at 320 and the desktop field widened to 3.4ch (ui-layer.js data-frac).\nfunction layerSizeDisplay(f) { const v = +f; return +v.toFixed(Math.abs(v) >= 10 ? 1 : 2); }";
        const T200_OLD = 'function layerSizeDisplay(f) { return +(+f).toFixed(2); }';
        const sk = require('../dev/before-task206.js')(fs.readFileSync(path.join(ROOT, 'sketch.js'), 'utf8'), 'sketch.js') /* task 206: its hunks removed first (tools/dev/before-task206.js) */, ref = execSync('git show af6c829d:sketch.js', { cwd: ROOT, maxBuffer: 64 << 20 }).toString();
        const back = sk.split(T200_NEW).length === 2 ? sk.replace(T200_NEW, T200_OLD) : (sk === ref ? sk : null);
        skSame = back === ref; skWhy = back === null ? 'the task-200 hunk is not found once' : (skSame ? '' : 'sketch.js differs from af6c829d beyond the task-200 hunk');
    } catch (e) { skWhy = 'git? ' + e.message; }
    check('sketch.js and core/ are untouched by the task (the guard lives in ui-rail.js, so the pinned files stay); task 200: sketch.js pinned against af6c829d without the task-200 hunk (was git diff main); task 211: core/truchet.js pinned against 55698784 without the task-211 hunks', diff === '' && skSame, diff + ' ' + skWhy);
    console.log(`\n${checks - failures}/${checks} checks passed`);
    console.log(failures === 0 ? 'PASS' : 'FAIL');
    process.exit(failures === 0 ? 0 : 1);
})();
