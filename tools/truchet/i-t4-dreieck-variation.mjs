// I-T4 Variation im Dreieck: Zahl verschiedener Bilder über Seeds 1..SEEDS je (Motiv, Gruppe, Größe, frei/lückenlos), Rückfall auf das Seed-5-Bild, erkannte Gruppe, Laufzeit.
// Aufruf: node i-t4-dreieck-variation.mjs DEBUG-PORT APP-PORT AUSGABE.json [Motive=K,P] [Gruppen=p2,pmm_a0,cmm_a0,p6,p6m]   (Messwerkzeug, ändert nichts am Produkt)
//   K = Standardmotiv kanten mit Standardfüllung, P = Philipps Motiv und Färbung (Datei fixtures/i-t4-dreieck-philipp.json im Repo-Wurzelordner, nicht im Repo; fehlt sie, wird P übersprungen)
// Umgebung: SIZES (1,2,3,4), SEEDS (50), FREE (frei,lückenlos beide)
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {connect,workerShim,waitReady} from './i-t4-cdp.mjs';
const [port,app,out,motifArg='K,P',idsArg]=process.argv.slice(2);
const tab=await connect(new URL('http://127.0.0.1:'+port));
const U='http://127.0.0.1:'+app+'/index.html?mode=advanced&v=2&shape=triangle&ordnung=3&lage=1';
const PH=process.env.PHILIPP||fileURLToPath(new URL('../../fixtures/i-t4-dreieck-philipp.json',import.meta.url));
const SETUP={K:`(()=>{resizeBase(5);Truchet.configure({enabled:false});symmetryMode='none';showFaces=true;showNodes=false;baseAutoFill=true;lineStyle.visible=true;
  const [a,b,c]=outerCorners,mid=(p,q)=>({x:(p.x+q.x)/2,y:(p.y+q.y)/2});const find=p=>nodes.find(q=>Math.hypot(p.x-q.x,p.y-q.y)<1e-6).id;
  const ids=[a,b,c,mid(a,b),mid(b,c),mid(c,a)].map(find);connections=[[0,1],[1,2],[2,0],[3,4],[4,5],[5,3]].map(e=>e.map(i=>ids[i]));baseFaceAssignments=new Map();baseFacePalette=null;redraw();})()`};
if(fs.existsSync(PH)){const ph=JSON.parse(fs.readFileSync(PH));
  SETUP.P=`(()=>{Truchet.configure({enabled:false});projectGridSpec(${JSON.stringify(ph.meta.grid)});rebuildGrid("triangle");resizeBase(5);window.symmetryUi.setCategory("none");symmetryMode=${JSON.stringify(ph.meta.symmetryMode||'none')};connections=${JSON.stringify(ph.geometry.edges)};faceAssignmentsFor("base").clear();for(const a of ${JSON.stringify((ph.meta.faceColoring&&ph.meta.faceColoring.base)||[])})setFaceAssignment(faceAssignmentsFor("base"),a.trail,a);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=${JSON.stringify(!!ph.meta.autoFill)};redraw();})()`;}
const SEEDS=Number(process.env.SEEDS||50),sizes=(process.env.SIZES||'1,2,3,4').split(',').map(Number),ids=(idsArg||'p2,pmm_a0,cmm_a0,p6,p6m').split(',');
const frees=process.env.FREE?process.env.FREE.split(',').map(x=>x==='frei'):[true,false];
const ONE=(g,n,free,seed)=>`(async()=>{const t0=performance.now();Truchet.configure({enabled:true,quarterOnSquare:true,group:${JSON.stringify(g)},triangleSize:${n},free:${free},seed:${seed}});await window.__settle();const s=Truchet.state;const ms=performance.now()-t0;
  if(s.error||!s.layer||!s.layer.quarterResult)return {error:String(s.error||'keine Ebene'),ms};const R=s.layer.quarterResult;
  const save=connections,f=showFaces;let svg='';try{connections=[];showFaces=true;svg=generateSVGString();}finally{connections=save;showFaces=f;}
  let h=2166136261;for(let i=0;i<svg.length;i++){h^=svg.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}
  return {ms,hash:h.toString(16),variant:R.variant,stage:R.stage,used:R.centre?R.centre.used:null,mitte:(Truchet.centreReading()||{}).status};})()`;
const rows=[];
await tab.send('Network.enable');await tab.send('Network.setCacheDisabled',{cacheDisabled:true});
for(const M of motifArg.split(',').filter(m=>SETUP[m]||(console.log('--   '+m+': keine Quelle, übersprungen'),false)))
for(const g of ids)for(const n of sizes)for(const free of frees){
  await tab.send('Page.navigate',{url:U});await waitReady(x=>tab.evaluate(x));await tab.evaluate(workerShim);await tab.evaluate(SETUP[M]);
  const per=[];
  for(let seed=1;seed<=SEEDS;seed++)per.push({seed,...await tab.evaluate(ONE(g,n,free,seed))});
  const ok=per.filter(r=>!r.error),h5=(per.find(r=>r.seed===5)||{}).hash;
  const row={M,g,n,free,seeds:SEEDS,fehler:per.length-ok.length,fehlerArt:[...new Set(per.filter(r=>r.error).map(r=>r.error))],verschieden:new Set(ok.map(r=>r.hash)).size,
    wieSeed5:ok.filter(r=>r.hash===h5).length,exakt:ok.filter(r=>r.variant===g||g==='p1_u'&&r.variant==='p1').length,used:ok.filter(r=>r.used===true).length,
    msMedian:ok.map(r=>r.ms).sort((a,b)=>a-b)[Math.floor(ok.length/2)]||0,msMax:Math.max(0,...ok.map(r=>r.ms)),
    gruppen:Object.fromEntries([...new Set(ok.map(r=>r.variant))].map(v=>[v,ok.filter(r=>r.variant===v).length])),hash:per.map(r=>r.hash||null),
    seeds234gleich:per.length>4?(per[1].hash===per[2].hash&&per[2].hash===per[3].hash):null};
  rows.push(row);
  console.log(M+' '+g+' Größe '+n+(free?' frei':' lückenlos')+' verschieden '+row.verschieden+'/'+SEEDS+' wieSeed5 '+row.wieSeed5+' exakt '+row.exakt+' Fehler '+row.fehler+' ms med '+Math.round(row.msMedian)+' max '+Math.round(row.msMax));
  fs.writeFileSync(out,JSON.stringify(rows));
}
await tab.close();console.log('fertig');
