// Auftrag 233: UI-Text und Gruppenwahl für den Code `norotile`. Quelltext von ui-truchet.js und ui-i18n.js, kein Browser.
//   node tools/ui/test-truchet-norotile.js
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','..'),read=rel=>fs.readFileSync(path.join(ROOT,rel),'utf8');
const JS=read('ui-truchet.js'),I18N=read('ui-i18n.js');
let failures=0,checks=0;
const check=(name,ok,detail)=>{checks++;if(!ok)failures++;console.log(`${ok?'PASS':'FAIL'}  ${name}${detail!==undefined?'  ['+detail+']':''}`);};

const k=I18N.match(/'truchet\.norotile': \{ de: '([^']+)', en: '([^']+)' \}/);
check('truchet.norotile existiert in Deutsch und Englisch',!!k&&k[1].length>20&&k[2].length>20,k&&k[1]+' | '+k[2]);
check('der deutsche Text nennt kein Fachwort „Domäne“',!!k&&!/Domäne/i.test(k[1]));
check('der Code wird im Leistentext auf den Schlüssel abgebildet',/state\.error==='norotile'\) message=UI\.t\('truchet\.norotile'\)/.test(JS));
check('reasons kennt norotile',/norotile:'truchet\.norotile'/.test(JS));

// Verhalten von isImpossible und best() mit Stubs: Quelltext ausschneiden und ausführen.
const impossible=JS.match(/const isImpossible=[^\n]+/)[0];
const bestSrc=JS.slice(JS.indexOf('function best(family,preferred)'),JS.indexOf('function hexReason'));
const run=table=>{
  const ctx={families:()=>({pmm:['s','d']}),makeId:(f,a)=>a?f+'_'+a:f,reason:id=>table[id]};
  vm.createContext(ctx);
  vm.runInContext(impossible+'\n'+bestSrc+'\nresult=best("pmm","s");',ctx);
  return ctx.result;
};
check('norotile wird bei der Gruppenwahl übersprungen (pmm_s norotile, pmm_d ok -> pmm_d)',run({pmm_s:'norotile',pmm_d:'ok'})==='pmm_d');
check('fixed wird weiter übersprungen (Verhalten unverändert)',run({pmm_s:'fixed',pmm_d:'ok'})==='pmm_d');
check('limit wird weiter nicht übersprungen (limit vor fixed -> limit-Lage bleibt)',run({pmm_s:'limit',pmm_d:'fixed'})==='pmm_s'&&run({pmm_s:'fixed',pmm_d:'limit'})==='pmm_d');
check('limit: Vorrang für ok bleibt, sonst bleibt die bevorzugte Lage',run({pmm_s:'limit',pmm_d:'limit'})==='pmm_s');
check('nichts ist wählbar: erste Lage bleibt (alles norotile)',run({pmm_s:'norotile',pmm_d:'norotile'})==='pmm_s');

console.log(`\n${checks-failures}/${checks} checks passed`);
console.log(failures?'FAIL':'PASS');
process.exit(failures?1:0);
