// I-T4 C1a: Entwicklungsaufruf Truchet.devTriangle. Aufruf: node i-t4-dreieck-c1a.mjs DEBUG-PORT APP-PORT
// Prüft: (1) je Zeugenmotiv ok + erkannt = Ziel; (2) triangleFamilies/Katalog unverändert (19 Ids); (3) Zustand, Ebenen und Sitzung unberührt;
// (4) neue Ids über configure() ändern die Gruppe nicht (nicht wählbar).
import fs from 'node:fs';
import {connect,workerShim,waitReady} from './i-t4-cdp.mjs';
const [port,app]=process.argv.slice(2);
const fx=JSON.parse(fs.readFileSync(new URL('./fixtures/i-t4-triangle-c1a-zeugen.json',import.meta.url)));
const dre=JSON.parse(fs.readFileSync(new URL('./fixtures/i-t4-triangle-drehling.json',import.meta.url)));
const tab=await connect(new URL('http://127.0.0.1:'+port));
let bad=0;const say=(ok,text)=>{if(!ok)bad++;console.log((ok?'ok   ':'FAIL ')+text);};
try{
  await tab.send('Network.enable');await tab.send('Network.setCacheDisabled',{cacheDisabled:true});
  await tab.send('Page.navigate',{url:'http://127.0.0.1:'+app+'/index.html?mode=advanced&v=2&shape=triangle&ordnung=3&lage=1'});
  await waitReady(x=>tab.evaluate(x));await tab.evaluate(workerShim);
  const families=await tab.evaluate('JSON.stringify(Truchet.triangleFamilies)');
  const count=await tab.evaluate('Object.values(Truchet.triangleFamilies).reduce((n,d)=>n+d.length,0)');
  say(count===19,'Katalog: 19 Ids ('+count+')');
  say(await tab.evaluate('typeof Truchet.devTriangle==="function"'),'Truchet.devTriangle vorhanden');
  async function motif(edges,sym){
    await tab.evaluate('Truchet.configure({enabled:false});resizeBase('+fx.baseSize+');window.symmetryUi.setCategory('+JSON.stringify(sym==='rotation3'?'drehling':'none')+');showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;faceAssignmentsFor("base").clear();connections='+JSON.stringify(edges)+';symmetryMode='+JSON.stringify(sym)+';redraw();0');
  }
  for(const [g,w] of Object.entries(fx.groups)){
    await motif(w.edges,w.sym);
    const r=await tab.evaluate('(()=>{const r=Truchet.devTriangle('+JSON.stringify(g)+','+w.n+',{free:'+w.free+'});return {status:r.status,variant:r.variant,exact:r.exact,ops:r.witness&&r.witness.ops.length,places:r.places,ms:r.ms};})()');
    say(r.status==='ok'&&r.exact,g+' n='+w.n+(w.free?' frei':' lückenlos')+' → '+(r.variant||r.status)+(r.ops!==undefined?' ('+r.ops+' Erzeuger, '+r.places+' Plätze, '+Math.round(r.ms)+' ms)':''));
  }
  // p3 mit dem Drehling
  await tab.evaluate('Truchet.configure({enabled:false});projectGridSpec('+JSON.stringify(dre.meta.grid)+');rebuildGrid("triangle");resizeBase(5);window.symmetryUi.setCategory("drehling");symmetryMode="rotation3";connections='+JSON.stringify(dre.geometry.edges)+';faceAssignmentsFor("base").clear();for(const a of '+JSON.stringify(dre.meta.faceColoring.base)+')setFaceAssignment(faceAssignmentsFor("base"),a.trail,a);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;redraw();0');
  const p3=await tab.evaluate('(()=>{const r=Truchet.devTriangle("p3",3,{free:false});return {status:r.status,variant:r.variant,exact:r.exact,ms:r.ms};})()');
  say(p3.status==='ok'&&p3.exact,'p3 Drehling Größe 3 → '+(p3.variant||p3.status)+' ('+Math.round(p3.ms)+' ms)');
  // ein bestehendes p1 (alt) wirkt über devTriangle wie über den Katalog (Id bleibt p1, Ziel p1)
  const old=await tab.evaluate('(()=>{const r=Truchet.devTriangle("p2",2,{free:true});return {status:r.status,variant:r.variant};})()');
  say(old.status==='ok','alte Id p2 über devTriangle → '+(old.variant||old.status));
  // Zustand unberührt, neue Ids nicht wählbar
  await tab.evaluate('Truchet.configure({enabled:true,quarterOnSquare:true,group:"p2",triangleSize:1,free:true,seed:5});0');
  const before=await tab.evaluate('JSON.stringify([Truchet.state.group,Truchet.state.triangleSize,Truchet.state.seed,Truchet.state.free,Truchet.sessionView([],null,null).truchet])');
  await tab.evaluate('Truchet.devTriangle("pm_b30",2,{});0');
  await tab.evaluate('Truchet.configure({group:"pm_b30"});0');
  const after=await tab.evaluate('JSON.stringify([Truchet.state.group,Truchet.state.triangleSize,Truchet.state.seed,Truchet.state.free,Truchet.sessionView([],null,null).truchet])');
  say(before===after,'devTriangle und configure({group:"pm_b30"}) ändern Zustand und Sitzungsblock nicht ('+after+')');
  say(await tab.evaluate('JSON.stringify(Truchet.triangleFamilies)')===families,'triangleFamilies unverändert');
}finally{await tab.close();}
console.log(bad?bad+' Abweichung(en)':'alle Prüfungen bestanden');process.exit(bad?1:0);
