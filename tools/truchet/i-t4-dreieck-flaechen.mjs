// Stufe R: Flächen und Linien der Abwärts-Hälfte kommen aus den Ebenendaten. Je Fall: Flächen in den Ebenendaten, Polygone und Linien im SVG, Verhältnis (muss gleich sein: Zahl der Kacheln im SVG), Farbmengen.
// Aufruf: node i-t4-dreieck-flaechen.mjs DEBUG-PORT APP-PORT
import fs from 'node:fs';
import {connect,workerShim,waitReady} from './i-t4-cdp.mjs';
const [port,app]=process.argv.slice(2);
const fx=JSON.parse(fs.readFileSync(new URL('./fixtures/i-t4-triangle-c1a-zeugen.json',import.meta.url)));
const dre=JSON.parse(fs.readFileSync(new URL('./fixtures/i-t4-triangle-drehling.json',import.meta.url)));
const tab=await connect(new URL('http://127.0.0.1:'+port));
const URL_='http://127.0.0.1:'+app+'/index.html?mode=advanced&v=2&shape=triangle&ordnung=3&lage=1';
let bad=0;const say=(ok,t)=>{if(!ok)bad++;console.log((ok?'ok   ':'FAIL ')+t);};
const drehling=()=>tab.evaluate('Truchet.configure({enabled:false});projectGridSpec('+JSON.stringify(dre.meta.grid)+');rebuildGrid("triangle");resizeBase(5);window.symmetryUi.setCategory("drehling");symmetryMode="rotation3";connections='+JSON.stringify(dre.geometry.edges)+';faceAssignmentsFor("base").clear();for(const a of '+JSON.stringify(dre.meta.faceColoring.base)+')setFaceAssignment(faceAssignmentsFor("base"),a.trail,a);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;redraw();0');
const motif=(edges)=>tab.evaluate('Truchet.configure({enabled:false});resizeBase('+fx.baseSize+');window.symmetryUi.setCategory("none");showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;faceAssignmentsFor("base").clear();connections='+JSON.stringify(edges)+';symmetryMode="none";redraw();0');
const probe=(g,n,free)=>tab.evaluate('(()=>{Truchet.configure({enabled:true,quarterOnSquare:true,group:'+JSON.stringify(g)+',triangleSize:'+n+',free:'+free+',seed:5});const s=Truchet.state;if(s.error||!s.layer)return {error:s.error};const L=s.layer;const faces=L.quarterFaces.faces;const colors=[...new Set(faces.map(f=>f.color))];const save=connections;let svg;connections=[];try{svg=generateSVGString();}finally{connections=save;}const poly=[...svg.matchAll(/<polygon [^>]*fill="([^"]*)"/g)].map(m=>m[1]);const segs=(svg.match(/<path d="M [^"]* L [^"]*" \\/>/g)||[]).length;return {variant:L.quarterResult.variant,full:L.quarterResult.fullCell===true,dataFaces:faces.length,dataSegs:L.connections.length,dataColors:colors,svgPoly:poly.length,svgSegs:segs,svgColors:[...new Set(poly)]};})()');
function check(g,n,free,r){
  if(r.error){console.log('--   '+g+' Größe '+n+(free?' frei':' fest')+': '+r.error+' (nicht lösbar, nicht geprüft)');return;}
  const cells1=r.dataSegs?r.svgSegs/r.dataSegs:0,cells2=r.dataFaces?r.svgPoly/r.dataFaces:0;
  say(r.full&&r.dataFaces>0,g+' Größe '+n+(free?' frei':' fest')+': fullCell '+r.full+', Ebenendaten '+r.dataSegs+' Linien / '+r.dataFaces+' Flächen; SVG '+r.svgSegs+' Linien / '+r.svgPoly+' Polygone');
  say(r.dataFaces>0&&Math.abs(cells1-cells2)<1e-9&&Number.isInteger(cells1),'   SVG-Verhältnis Linien '+cells1+' = Polygone '+cells2+' (ganze Zahl = Kachelzahl)');
  say(r.svgColors.length>0&&r.svgColors.length<=r.dataColors.length&&r.dataColors.length>0,'   Farben in den Ebenendaten '+r.dataColors.length+', im SVG '+r.svgColors.length);
}
try{
  await tab.send('Network.enable');await tab.send('Network.setCacheDisabled',{cacheDisabled:true});
  await tab.send('Page.navigate',{url:URL_});await waitReady(x=>tab.evaluate(x));await tab.evaluate(workerShim);
  const cases=[['pm_a60',fx.groups.pm_a60.n,true,'motif',fx.groups.pm_a60.edges],['p3',3,false,'dre']];
  for(const [g,n,free,kind,edges] of cases){
    if(kind==='dre')await drehling();else await motif(edges);
    check(g,n,free,await probe(g,n,free));
  }
  // Größe 1 und 2 mit Flächen: Zufallsmotive (Knoten 1..10), je Id das erste lösbare Motiv mit Flächen
  for(const [g,n] of [['p1_u',1],['p1_u',2],['cm_a0',1],['cm_a0',2]]){
    let seed=99;const rnd=m=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed%m;};let done=false;
    for(let t=0;t<80&&!done;t++){const e=[];for(let k=0;k<3+rnd(4);k++){const a=1+rnd(10),b=1+rnd(10);if(a!==b)e.push([a,b]);}
      await motif(e);const r=await probe(g,n,true);if(r.error||!r.dataFaces)continue;check(g,n,true,r);done=true;}
    if(!done)console.log('--   '+g+' Größe '+n+': kein lösbares Motiv mit Flächen in 80 Versuchen');
  }
}finally{await tab.close();}
console.log(bad?bad+' Abweichung(en)':'alle Prüfungen bestanden');process.exit(bad?1:0);
