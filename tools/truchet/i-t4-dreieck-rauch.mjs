// Stufe R: Rauchtest flip-freier Ids: SVG-Export, PNG (Canvas), Sitzung speichern und laden, Netz (Warp, Field), Morph (die Ebene parkt). Läuft ohne Fehler, Bild ändert sich plausibel.
// Aufruf: node i-t4-dreieck-rauch.mjs DEBUG-PORT APP-PORT
import fs from 'node:fs';
import {connect,workerShim,waitReady} from './i-t4-cdp.mjs';
const [port,app]=process.argv.slice(2);
const fx=JSON.parse(fs.readFileSync(new URL('./fixtures/i-t4-triangle-c1a-zeugen.json',import.meta.url)));
const dre=JSON.parse(fs.readFileSync(new URL('./fixtures/i-t4-triangle-drehling.json',import.meta.url)));
const tab=await connect(new URL('http://127.0.0.1:'+port));
const URL_='http://127.0.0.1:'+app+'/index.html?mode=advanced&v=2&shape=triangle&ordnung=3&lage=1';
let bad=0;const say=(ok,t)=>{if(!ok)bad++;console.log((ok?'ok   ':'FAIL ')+t);};
const motif=(edges)=>tab.evaluate('Truchet.configure({enabled:false});resizeBase('+fx.baseSize+');window.symmetryUi.setCategory("none");showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;faceAssignmentsFor("base").clear();connections='+JSON.stringify(edges)+';symmetryMode="none";redraw();0');
const drehling=()=>tab.evaluate('Truchet.configure({enabled:false});projectGridSpec('+JSON.stringify(dre.meta.grid)+');rebuildGrid("triangle");resizeBase(5);window.symmetryUi.setCategory("drehling");symmetryMode="rotation3";connections='+JSON.stringify(dre.geometry.edges)+';faceAssignmentsFor("base").clear();for(const a of '+JSON.stringify(dre.meta.faceColoring.base)+')setFaceAssignment(faceAssignmentsFor("base"),a.trail,a);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;redraw();0');
async function exercise(g,n,free){
  const hash=t=>t.length+':'+[...t].reduce((h,c)=>(h*31+c.charCodeAt(0))|0,7);
  const out={};
  Truchet.configure({enabled:true,quarterOnSquare:true,group:g,triangleSize:n,free:free,seed:5});
  if(Truchet.state.error)return {error:Truchet.state.error};
  const svgOf=()=>{const save=connections,f=showFaces;connections=[];try{return generateSVGString();}finally{connections=save;}};
  redraw();
  const svg=generateSVGString();out.svg=svg.length;out.layerSvg=hash(svgOf());
  // PNG: das p5-Canvas darf nicht leer sein
  const cv=document.querySelector('canvas');const url=cv.toDataURL('image/png');out.png=url.length;
  const ctx=cv.getContext('2d'),px=ctx.getImageData(0,0,cv.width,cv.height).data;let dark=0;for(let i=0;i<px.length;i+=4)if(px[i]<128&&px[i+3]>0)dark++;out.darkPixels=dark;
  // Sitzung speichern und laden
  const saved=buildSessionSnapshot(collectSessionState(window.symmetryUi,{buildSizes:true}),0);
  const plan=planSessionRestore(saved,{canvasW,canvasH});if(!plan.ok)return {...out,sessionError:JSON.stringify(plan)};
  const before=svgOf();Truchet.configure({enabled:false});
  const res=applySessionSnapshot(saved,plan.plan,window.sessionUi);
  for(let i=0;i<5000&&Truchet.state?.phase&&Truchet.state.phase!=='cancelled';i++)await new Promise(r=>setTimeout(r,10));
  out.sessionOk=!!res.ok;out.sessionSame=svgOf()===before;out.sessionGroup=Truchet.state.group;
  // Netz (Field)
  const saveNet=baseNetTransform;
  try{baseNetTransform={x:{kind:'geometric',w:0.2},y:'same',domain:'field'};redraw();out.net=hash(svgOf());out.netStatus=typeof netWarpBaseNow==='function'?!!netWarpBaseNow():null;}catch(e){out.netError=String(e.message);}finally{baseNetTransform=saveNet;redraw();}
  // Morph: die Ebene parkt, kein Fehler
  const sm=spatialMorph.enabled;
  try{spatialMorph.enabled=true;redraw();out.morphPhase=Truchet.state.phase||'';out.morphSvg=generateSVGString().length;}catch(e){out.morphError=String(e.message);}finally{spatialMorph.enabled=sm;redraw();}
  return out;
}
try{
  await tab.send('Network.enable');await tab.send('Network.setCacheDisabled',{cacheDisabled:true});
  await tab.send('Page.navigate',{url:URL_});await waitReady(x=>tab.evaluate(x));await tab.evaluate(workerShim);
  const cases=[['p1_u',1,true,'motif',fx.groups.p1_u.edges],['cm_a0',1,false,'motif',fx.groups.cm_a0.edges],['cm_b30',2,true,'motif',fx.groups.cm_b30.edges],['pg_a60',2,true,'motif',fx.groups.pg_a60.edges],['p3',3,false,'dre']];
  for(const [g,n,free,kind,edges] of cases){
    if(kind==='dre')await drehling();else await motif(edges);
    const r=await tab.evaluate('('+exercise+')('+JSON.stringify(g)+','+n+','+free+')');
    if(r.error){say(false,g+': '+r.error);continue;}
    say(r.svg>1000&&r.png>5000&&r.darkPixels>50,g+' Größe '+n+': SVG '+r.svg+' Zeichen, PNG '+r.png+' Zeichen, dunkle Pixel '+r.darkPixels);
    say(r.sessionOk&&r.sessionSame&&r.sessionGroup===g,g+': Sitzung speichern und laden: ok '+r.sessionOk+', Bild gleich '+r.sessionSame+', Gruppe '+r.sessionGroup+(r.sessionError?' '+r.sessionError:''));
    say(!r.netError&&r.net!==r.layerSvg,g+': Netz (Field) läuft'+(r.netError?' Fehler '+r.netError:', Ebenenbild ändert sich')+' (Warp aktiv: '+r.netStatus+')');
    say(!r.morphError&&r.morphSvg>0,g+': Morph aktiv: kein Fehler, Ebene '+(r.morphPhase||'ohne Phase')+', SVG '+r.morphSvg+(r.morphError?' Fehler '+r.morphError:''));
  }
}finally{await tab.close();}
console.log(bad?bad+' Abweichung(en)':'alle Prüfungen bestanden');process.exit(bad?1:0);
