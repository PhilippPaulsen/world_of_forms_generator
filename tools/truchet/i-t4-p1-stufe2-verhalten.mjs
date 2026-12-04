// P1 Stufe 2: Verhalten des dauerhaften Workers (Abbruch, schneller Wechsel, Geometrieänderung, kein Worker, toter Worker,
// Leerlauf, Formwechsel). Jeder Fall vergleicht das Worker-Ergebnis mit dem synchronen Referenzlauf derselben Konfiguration.
// Aufruf: node i-t4-p1-stufe2-verhalten.mjs [DEBUG-PORT=9333] [APP-PORT=18775] [--ohne-leerlauf]
import fs from 'node:fs';
import {connect} from './i-t4-cdp.mjs';
const W=new URL('./fixtures/',import.meta.url).pathname;
const tab=await connect(new URL('http://127.0.0.1:'+(process.argv[2]||9333)));const port=Number(process.argv[3]||18775);
const skipIdle=process.argv.includes('--ohne-leerlauf');
const fx=n=>JSON.parse(fs.readFileSync(W+n+'.json'));
const helper=`window.sleep=ms=>new Promise(r=>setTimeout(r,ms));
window.__ws=[];{const RW=window.__RW||Worker;window.__RW=RW;window.Worker=class extends RW{constructor(...a){super(...a);__ws.push(this)}};}
window.settle=async()=>{await sleep(0);for(let i=0;i<40000&&Truchet.state&&Truchet.state.phase&&Truchet.state.phase!=='cancelled';i++)await sleep(2);await sleep(20)};
window.sig=()=>{const s=Truchet.state;if(!s)return null;if(s.error)return 'ERR:'+s.error;if(!s.layer)return 'NOLAYER:'+s.phase;const l=JSON.parse(JSON.stringify(s.layer));if(l.quarterResult)delete l.quarterResult.searchMs;return JSON.stringify([l,s.applied])};
window.REF=async p=>{Truchet.configure({enabled:false});Truchet.cacheClear();Truchet.configure({...p,useWorker:false});const r=sig();Truchet.configure({enabled:false});Truchet.cacheClear();return r};
window.WRK=async(p,keep)=>{if(!keep){Truchet.configure({enabled:false});}Truchet.cacheClear();const t=performance.now();Truchet.configure({...p,useWorker:true});await settle();return {ms:+(performance.now()-t).toFixed(1),sig:sig(),stats:Truchet.workerStats(),status:Truchet.state.error||'ok'}};`;
async function setup(shape,fixture){
 await tab.send('Page.navigate',{url:'about:blank'});await tab.send('Storage.clearDataForOrigin',{origin:'http://127.0.0.1:'+port,storageTypes:'all'});
 await tab.send('Page.navigate',{url:`http://127.0.0.1:${port}/index.html?mode=advanced&lang=de&v=2&shape=${shape}&ordnung=10&lage=1&group=6%2A&lines=21a`});
 for(let i=0;i<200;i++){await new Promise(r=>setTimeout(r,60));if(await tab.evaluate('!!window.layerApi'))break;}
 const f=fx(fixture);
 await tab.evaluate(helper+`(()=>{projectGridSpec(${JSON.stringify(f.meta.grid)});rebuildGrid(${JSON.stringify(shape)});window.symmetryUi.setCategory('none');symmetryMode=${JSON.stringify(f.meta.symmetryMode)};connections=${JSON.stringify(f.geometry.edges)};faceAssignmentsFor('base').clear();for(const a of ${JSON.stringify(f.meta.faceColoring.base)})setFaceAssignment(faceAssignmentsFor('base'),a.trail,a);Truchet.configure({enabled:false});resizeBase(5);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;})()`);
}
async function setupLage1(){
 await tab.send('Page.navigate',{url:'about:blank'});await tab.send('Storage.clearDataForOrigin',{origin:'http://127.0.0.1:'+port,storageTypes:'all'});
 await tab.send('Page.navigate',{url:`http://127.0.0.1:${port}/index.html?mode=advanced&lang=de&v=2&shape=hex&ordnung=4&lage=1&group=6%2A&lines=43e,97e,98i,99c`});
 for(let i=0;i<200;i++){await new Promise(r=>setTimeout(r,60));if(await tab.evaluate('!!window.layerApi'))break;}
 await tab.evaluate(helper+"Truchet.configure({enabled:false});resizeBase(5);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;");
 await tab.evaluate(`(async()=>{Truchet.configure({enabled:true,quarterOnSquare:true,hexSize:1,group:"p1",seed:5,free:true});redraw();await sleep(1500);redraw();await sleep(500);Truchet.configure({enabled:false});})()`);
}
const rows=[];const rec=(name,ok,info)=>{rows.push({name,ok,info});console.log(ok?'OK  ':'FEHL',name,info??'');};
const ev=x=>tab.evaluate(x);
const T=(shape,n,g,seed,free=true)=>({enabled:true,quarterOnSquare:true,[shape==='hex'?'hexSize':'triangleSize']:n,group:g,seed,free});
try{
 await tab.send('Network.enable');await tab.send('Emulation.setDeviceMetricsOverride',{width:1200,height:940,deviceScaleFactor:1,mobile:false});
 // Dreieck
 await setup('triangle','i-t4-triangle-frei');
 {const ref=[await ev(`REF(${JSON.stringify(T('triangle',3,'p2',5))})`),await ev(`REF(${JSON.stringify(T('triangle',3,'p2',17))})`),await ev(`REF(${JSON.stringify(T('triangle',3,'pgg_a0',5))})`)];
  const a=await ev(`WRK(${JSON.stringify(T('triangle',3,'p2',5))})`),b=await ev(`WRK(${JSON.stringify(T('triangle',3,'p2',17))},true)`),c=await ev(`WRK(${JSON.stringify(T('triangle',3,'pgg_a0',5))},true)`);
  rec('T1 gleicher Worker bedient drei Versuche',a.stats.seq===1&&b.stats.seq===2&&c.stats.seq===3&&c.stats.alive,JSON.stringify([a.stats.seq,b.stats.seq,c.stats.seq,a.ms,b.ms,c.ms]));
  rec('T1 Ergebnisse gleich Synchronlauf',a.sig===ref[0]&&b.sig===ref[1]&&c.sig===ref[2],a.status+'/'+b.status+'/'+c.status);}
 // schneller Wechsel
 {const rnd=(()=>{let s=7;return()=>(s=(s*1103515245+12345)&0x7fffffff)/0x7fffffff})();
  const groups=['p1','p2','pmm_a0','pmg_a0','pgg_b30','cmm_a60','p6','p6m'],list=[];
  for(let i=0;i<14;i++)list.push(T('triangle',1+Math.floor(rnd()*4),groups[Math.floor(rnd()*groups.length)],[5,17,31][Math.floor(rnd()*3)],rnd()<.5));
  const last=list.at(-1);const ref=await ev(`REF(${JSON.stringify(last)})`);
  await ev(`(async()=>{Truchet.configure({enabled:false});Truchet.cacheClear();for(const p of ${JSON.stringify(list)}){Truchet.configure({...p,useWorker:true});await sleep(4+Math.floor(Math.random()*20));}await settle();})()`);
  const r=await ev('({sig:sig(),stats:Truchet.workerStats(),phase:Truchet.state.phase,applied:Truchet.state.applied})');
  rec('T2 schneller Seed-/Gruppen-/Größenwechsel: Endzustand = Referenz der letzten Eingabe',r.sig===ref&&!r.phase,JSON.stringify(r.applied)+' '+JSON.stringify(last.group+'/'+last.seed+'/n'+last.triangleSize+'/'+last.free));}
 // Abbruch während der Suche im Dreieck n=5 (lückenlos, p6m, dauert) und danach
 {const ref=await ev(`REF(${JSON.stringify(T('triangle',5,'p2',6))})`);
  await ev(`Truchet.configure({enabled:false});Truchet.cacheClear();Truchet.configure({...${JSON.stringify(T('triangle',5,'p2',5))},useWorker:true});sleep(30)`);
  const mid=await ev('({phase:Truchet.state.phase,st:Truchet.workerStats()})');await ev('Truchet.cancel()');
  const after=await ev('({phase:Truchet.state.phase,st:Truchet.workerStats()})');
  const again=await ev(`WRK(${JSON.stringify(T('triangle',5,'p2',6))},true)`);
  rec('T3 Abbruch beendet Worker, Neustart (anderer Seed) läuft kalt und gleich',mid.phase&&mid.st.busy&&after.phase==='cancelled'&&!after.st.alive&&again.stats.alive&&again.stats.seq===1&&again.sig===ref,JSON.stringify([mid.phase,after.phase,after.st.alive,again.stats.seq,again.ms]));}
 // Geometrieänderung zwischen zwei Versuchen
 {const f2=fx('i-t4-triangle-drehling');
  await ev(`WRK(${JSON.stringify(T('triangle',3,'p2',5))})`);
  await ev(`(()=>{symmetryMode=${JSON.stringify(f2.meta.symmetryMode)};connections=${JSON.stringify(f2.geometry.edges)};faceAssignmentsFor('base').clear();for(const a of ${JSON.stringify(f2.meta.faceColoring.base)})setFaceAssignment(faceAssignmentsFor('base'),a.trail,a);redraw()})()`);
  const w=await ev(`WRK(${JSON.stringify(T('triangle',3,'p2',5))},true)`);
  const ref=await ev(`REF(${JSON.stringify(T('triangle',3,'p2',5))})`);
  rec('T4 Geometrieänderung: kein Ergebnis vom alten Motiv',w.sig===ref&&w.stats.seq===2,w.status+' seq='+w.stats.seq);
  // zurück auf das Ausgangsmotiv
  const f=fx('i-t4-triangle-frei');
  await ev(`(()=>{symmetryMode=${JSON.stringify(f.meta.symmetryMode)};connections=${JSON.stringify(f.geometry.edges)};faceAssignmentsFor('base').clear();for(const a of ${JSON.stringify(f.meta.faceColoring.base)})setFaceAssignment(faceAssignmentsFor('base'),a.trail,a);redraw()})()`);}
 // kein Worker (Fallback)
 {const ref=await ev(`REF(${JSON.stringify(T('triangle',3,'pgg_a0',5))})`);
  const r=await ev(`(async()=>{const RW=window.__RW;window.Worker=undefined;try{return await WRK(${JSON.stringify(T('triangle',3,'pgg_a0',5))})}finally{window.Worker=class extends RW{constructor(...a){super(...a);__ws.push(this)}};Truchet.configure({enabled:false});}})()`);
  rec('T5 ohne Worker: Ersatzlauf liefert gleiches Ergebnis',r.sig===ref&&!r.stats.alive,r.status+' '+r.ms+'ms');}
 // toter Worker im Leerlauf und mitten im Lauf
 {const ref=await ev(`REF(${JSON.stringify(T('triangle',3,'p2',5))})`);
  await ev(`WRK(${JSON.stringify(T('triangle',3,'p2',5))})`);
  const n0=await ev('__ws.length');await ev('__ws.at(-1).dispatchEvent(new ErrorEvent("error"))');
  const idle=await ev('Truchet.workerStats()');
  const w=await ev(`WRK(${JSON.stringify(T('triangle',3,'p2',17))},true)`);const refb=await ev(`REF(${JSON.stringify(T('triangle',3,'p2',17))})`);
  const n1=await ev('__ws.length');
  rec('T6a toter Worker im Leerlauf: verworfen, neuer Worker, gleiches Ergebnis',!idle.alive&&n1===n0+1&&w.sig===refb&&w.stats.seq===1,JSON.stringify([idle.alive,n0,n1]));
  const refc=await ev(`REF(${JSON.stringify(T('triangle',5,'pgg_a0',5))})`);
  await ev(`Truchet.configure({enabled:false});Truchet.cacheClear();Truchet.configure({...${JSON.stringify(T('triangle',5,'pgg_a0',5))},useWorker:true});sleep(20)`);
  await ev('__ws.at(-1).dispatchEvent(new ErrorEvent("error"))');
  await ev('settle()');
  const m=await ev('({sig:sig(),st:Truchet.workerStats(),phase:Truchet.state.phase,fb:Truchet.state.fallback})');
  rec('T6b toter Worker mitten im Lauf: Ersatzlauf, gleiches Ergebnis',m.sig===refc&&!m.phase&&m.fb===true&&!m.st.alive,JSON.stringify([m.fb,m.st.alive]));}
 // Formwechsel Dreieck -> Hex
 await setup('hex','i-t4-hex-frei');
 {const p=T('hex',2,'p6m',5),ref=await ev(`REF(${JSON.stringify(p)})`);
  await ev(`WRK(${JSON.stringify(T('hex',1,'p1',5))})`);
  const w=await ev(`WRK(${JSON.stringify(p)},true)`);
  rec('T7 Hex im selben Worker, Größenwechsel',w.sig===ref&&w.stats.seq===2,w.status);
  // Truchet aus / restore leert
  await ev('Truchet.configure({enabled:false})');const off=await ev('Truchet.workerStats()');
  rec('T8 Truchet aus beendet den Worker',!off.alive);}
  // Hex Suchlimit: Statusgarantie und Seedwechsel
 await setupLage1();
 {const p=T('hex',2,'pg_a0',5),q=T('hex',2,'pg_a0',6);
  const w=await ev(`WRK(${JSON.stringify(p)})`),w2=await ev(`WRK(${JSON.stringify(q)},true)`);
  const r=await ev(`REF(${JSON.stringify(q)})`);
  rec('T9 Hex pg_a0 n=2 frei bleibt Suchlimit, Seedwechsel schnell und gleich',w.status==='limit'&&w2.status===w.status&&w2.sig===r&&w2.ms<500,JSON.stringify([w.status,w.ms,w2.ms]));}
 if(!skipIdle){
  await ev(`WRK(${JSON.stringify(T('hex',1,'p1',5))})`);
  await new Promise(r=>setTimeout(r,62000));
  const idle=await ev('Truchet.workerStats()');
  rec('T10 Leerlauf 62 s beendet den Worker',!idle.alive,JSON.stringify(idle));
  const w=await ev(`WRK(${JSON.stringify(T('hex',1,'p1',6))},true)`);
  rec('T10 danach neuer Worker, gleiches Ergebnis',w.stats.alive&&w.stats.seq===1,w.status);
 }
 console.log(rows.filter(r=>!r.ok).length?'FEHLER':'ALLE BESTANDEN',rows.length);
 fs.writeFileSync(process.argv.find(a=>a.endsWith('.json'))||'verhalten.json',JSON.stringify(rows,null,1));
}finally{await tab.close();}
