// I-T4 C2 (M2): Definition "Mitte belegt" und Bildnachweis der Mitte als zweite Kachel.
// Aufruf: node i-t4-dreieck-mitte-c2.mjs DEBUG-PORT APP-PORT defs|bild|f4 [Ids]   (Messwerkzeug, ändert nichts am Produkt)
//   defs  Definitionsfälle (Tabelle Abschnitt 2 des C2-Plans plus "Ecken von Hand, Mitte Standardgrau" und "Palette max-contrast-gray mit Slot-Overrides").
//   bild  F1 (Mitte schwarz, Ecken weiß) und F2 (Linie nur in der Mitte: Fixture "frei") je Id, Größe 1 und 2, frei und lückenlos:
//         Status, Mitte eingebunden?, erkannte Gruppe, Ebenendaten und SVG tragen schwarze UND weiße Flächen bzw. Linien, exakter Segmenttest (analyse).
//   (bild: Größen über SIZES=1,2,3,4, Ausgabe-Datei über OUT)
//   std   Standardfüllung: Statussatz-Häufigkeit und Laufzeit (kanten und Philipps Motiv ohne Datei-Färbung; SIZES, OUT)
//   f4    sucht ein Motiv, dessen Mitte "gleich" (Bahn des Eck-Bildes) ist, und prüft: unveränderter Pfad, kein Sondertext.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {connect,workerShim,waitReady} from './i-t4-cdp.mjs';
import {analyse} from './i-t4-dreieck-symmetrie.mjs';
const [port,app,mode='defs',idsArg]=process.argv.slice(2);
const tab=await connect(new URL('http://127.0.0.1:'+port));
const U6='http://127.0.0.1:'+app+'/index.html?mode=advanced&v=2&shape=triangle&ordnung=3&lage=1';
const frei=JSON.parse(fs.readFileSync(new URL('./fixtures/i-t4-triangle-frei.json',import.meta.url)));
const pfall=JSON.parse(fs.readFileSync(new URL('./fixtures/i-t4-triangle-philipp-fall.json',import.meta.url)));
let bad=0;const say=(ok,t)=>{if(!ok)bad++;console.log((ok?'ok   ':'FAIL ')+t);};
const load=async(big)=>{await tab.send('Page.navigate',{url:big?U6.replace('ordnung=3','ordnung=10'):U6});await waitReady(x=>tab.evaluate(x));await tab.evaluate(workerShim);};
// Seite: Aufbau "kanten" (Außen- und Mittendreieck), Flächen je Spur, Mitte = Fläche mit dem Schwerpunkt der Masche am nächsten.
const PAGE=`(()=>{
  const H={};
  H.setup=(kind,auto)=>{resizeBase(5);Truchet.configure({enabled:false});symmetryMode='none';showFaces=true;showNodes=false;baseAutoFill=auto;lineStyle.visible=true;
    const [a,b,c]=outerCorners,mid=(p,q)=>({x:(p.x+q.x)/2,y:(p.y+q.y)/2});
    const find=p=>nodes.find(q=>Math.hypot(p.x-q.x,p.y-q.y)<1e-6).id;
    const ids=[a,b,c,mid(a,b),mid(b,c),mid(c,a)].map(find);
    connections=(kind==='kanten'?[[0,1],[1,2],[2,0],[3,4],[4,5],[5,3]]:[[0,1],[1,2],[2,0]]).map(e=>e.map(i=>ids[i]));
    baseFaceAssignments=new Map();baseFacePalette=null;redraw();};
  H.faces=()=>{const fr=computeCellFaces(connections,nodes,baseFaceAssignments,null,null,{autoFill:false});const keys=fr.faces.map(f=>f.colorSpec.trail);const cen=centroid;
    const cs=fr.faces.map(f=>{const pts=f.nodeIds.map(id=>fr.nodes.find(q=>q.id===id));return {x:pts.reduce((s,q)=>s+q.x,0)/pts.length,y:pts.reduce((s,q)=>s+q.y,0)/pts.length};});
    const d=cs.map(c=>Math.hypot(c.x-cen.x,c.y-cen.y));return {fr,keys,mid:d.indexOf(Math.min(...d))};};
  H.paint=(mid,cornerSpec,midSpec)=>{const {keys,mid:m}=H.faces();keys.forEach((k,i)=>{const s=i===m?midSpec:cornerSpec;if(s)setFaceAssignment(baseFaceAssignments,k,s);});redraw();};
  H.black={hue:0,w:0,s:1,rule:'manual'};H.white={hue:0,w:1,s:0,rule:'manual'};
  H.read=()=>{const r=Truchet.centreReading();return r&&{status:r.status,il:r.interiorLines,fb:r.fillBelegt,cm:r.coloursMid,cc:r.coloursCorner};};
  window.__H=H;return true;})()`;
const q=(s)=>tab.evaluate(s);
// GRAB steht weiter unten; defs ruft es erst zur Laufzeit auf (Funktionsdeklaration, Konstante ist dann initialisiert).
async function defs(){
  await load();await q(PAGE);
  const rd=()=>q('__H.read()');
  const expect=async(name,want,setup)=>{await q('('+setup+')()');const r=await rd();say(r&&r.status===want,name+': '+(r&&r.status)+' (erwartet '+want+') '+JSON.stringify(r));};
  await expect('Standard, ohne Zuordnung (Standardgrau)','belegt',`()=>{__H.setup('kanten',false);}`);
  await expect('Standard, Auto-Füllung (#545454/#a0a0a0)','belegt',`()=>{__H.setup('kanten',true);}`);
  await expect('Palette max-contrast-gray (gleiche Regel, keine Overrides)','belegt',`()=>{__H.setup('kanten',false);const fr=computeCellFaces(connections,nodes,baseFaceAssignments,null,null,{autoFill:false});const trails=computeFaceTrails(fr,sheetGroupElements(nodes));const pal=facePaletteFor('base');pal.ruleId='max-contrast-gray';pal.idx=[0];applyPaletteToTrails(baseFaceAssignments,trails,pal);redraw();}`);
  await expect('alle Flächen von Hand weiß','unbelegt',`()=>{__H.setup('kanten',false);__H.paint(0,__H.white,__H.white);}`);
  await expect('alle Flächen von Hand schwarz','unbelegt',`()=>{__H.setup('kanten',false);__H.paint(0,__H.black,__H.black);}`);
  await expect('nur Außendreieck, Fläche von Hand schwarz','unbelegt',`()=>{__H.setup('aussen',false);__H.paint(0,__H.black,__H.black);}`);
  await expect('Mitte schwarz, Ecken weiß (F1)','belegt',`()=>{__H.setup('kanten',false);__H.paint(0,__H.white,__H.black);}`);
  await expect('nur Mitte von Hand schwarz, Ecken Standard','belegt',`()=>{__H.setup('kanten',false);__H.paint(0,null,__H.black);}`);
  await expect('Ecken von Hand schwarz, Mitte Standardgrau (Auftrag Punkt 3)','belegt',`()=>{__H.setup('kanten',false);const {fr}=__H.faces();const trails=computeFaceTrails(fr,sheetGroupElements(nodes));ensureDefaultGrayFill(baseFaceAssignments,trails);const {keys,mid}=__H.faces();keys.forEach((k,i)=>{if(i!==mid)setFaceAssignment(baseFaceAssignments,k,__H.black);});redraw();}`);
  await expect('Palette max-contrast-gray mit Slot-Override der Mitte (auf den eigenen Slot gesetzt; Farben bleiben Standardgrau, die Absicht ist der Override)','belegt',`()=>{__H.setup('kanten',false);const fr=computeCellFaces(connections,nodes,baseFaceAssignments,null,null,{autoFill:false});const trails=computeFaceTrails(fr,sheetGroupElements(nodes));const pal=facePaletteFor('base');pal.ruleId='max-contrast-gray';pal.idx=[0];applyPaletteToTrails(baseFaceAssignments,trails,pal);const {keys,mid}=__H.faces();const k=keys[mid];const cur=baseFaceAssignments.get(k).params.slot;assignTrailSlot(baseFaceAssignments,pal,k,cur,trails.length);redraw();}`);
  await expect('ohne sichtbare Flächen: Mitte schwarz, Ecken weiß, showFaces aus','unbelegt',`()=>{__H.setup('kanten',false);__H.paint(0,__H.white,__H.black);showFaces=false;}`);
  // Linie im offenen Innern: Fixture "frei" auf dem 10-Knoten-Raster
  await q(`(()=>{projectGridSpec(${JSON.stringify(frei.meta.grid)});rebuildGrid("triangle");resizeBase(5);window.symmetryUi.setCategory("none");symmetryMode="none";showFaces=true;baseAutoFill=false;connections=${JSON.stringify(frei.geometry.edges)};faceAssignmentsFor("base").clear();redraw();})()`);
  const r=await rd();say(r&&r.status==='belegt'&&r.il>0,'Linie im Innern der Mitte (Fixture frei, 10 Knoten): '+JSON.stringify(r));
  // Rückfall (Ergänzung): Standardfüllung, Größe 8 (Deckel bei belegter Mitte erreicht) -> Ein-Kachel-Ergebnis, centre {belegt:true, used:false}, Satz, kein Fehler
  for(const g of ['p1','p6m']){
    await load();await q(PAGE);await q(`()=>{__H.setup('kanten',true);}`.replace(/^\(\)=>/,'(()=>')+')()');
    const d=await q(GRAB(g,8,true));
    say(!d.error&&d.centre&&d.centre.belegt===true&&d.centre.used===false&&d.mitte==='belegt','Rückfall Größe 8 '+g+': '+(d.error||JSON.stringify(d.centre))+' (Satz: '+/Teildreieck/.test(d.status||'')+')');
  }
  await load();await q(PAGE);
  // Philipps Fall (synthetische Fixture): 2 Spuren, Regel max-contrast-gray, Mitte schwarz, Ecken weiß, Auto-Füllung an
  await q(`(()=>{Truchet.configure({enabled:false});projectGridSpec(${JSON.stringify(pfall.meta.grid)});rebuildGrid("triangle");resizeBase(5);window.symmetryUi.setCategory("none");symmetryMode=${JSON.stringify(pfall.meta.symmetryMode)};connections=${JSON.stringify(pfall.geometry.edges)};faceAssignmentsFor("base").clear();for(const a of ${JSON.stringify(pfall.meta.faceColoring.base)})setFaceAssignment(faceAssignmentsFor("base"),a.trail,a);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=true;redraw();})()`);
  {const r2=await rd();say(r2&&r2.status==='belegt'&&r2.cm==='#000000'&&r2.cc==='#ffffff','Philipps Fall (Fixture philipp-fall): '+JSON.stringify(r2));}
}
// Setup-Quelltexte für F1 und F2 (Seite wird je Fall neu geladen)
const SETUP={
  F1:`()=>{__H.setup('kanten',false);__H.paint(0,__H.white,__H.black);}`,
  F3:`()=>{__H.setup('kanten',false);const {fr}=__H.faces();const trails=computeFaceTrails(fr,sheetGroupElements(nodes));ensureDefaultGrayFill(baseFaceAssignments,trails);const {keys,mid}=__H.faces();keys.forEach((k,i)=>{if(i!==mid)setFaceAssignment(baseFaceAssignments,k,__H.black);});redraw();}`,
  F2:`()=>{projectGridSpec(${JSON.stringify(frei.meta.grid)});rebuildGrid("triangle");resizeBase(5);window.symmetryUi.setCategory("none");symmetryMode="none";showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;connections=${JSON.stringify(frei.geometry.edges)};faceAssignmentsFor("base").clear();redraw();}`,
};
// P: Philipps Motiv (Datei nicht im Repo; Pfad über PHILIPP, Standard ../../fixtures/i-t4-dreieck-philipp.json). Fehlt sie, wird P übersprungen.
const PH=process.env.PHILIPP||fileURLToPath(new URL('../../fixtures/i-t4-dreieck-philipp.json',import.meta.url));
if(fs.existsSync(PH)){
  const ph=JSON.parse(fs.readFileSync(PH));
  SETUP.P=`()=>{Truchet.configure({enabled:false});projectGridSpec(${JSON.stringify(ph.meta.grid)});rebuildGrid("triangle");resizeBase(5);window.symmetryUi.setCategory("none");symmetryMode=${JSON.stringify(ph.meta.symmetryMode||"none")};connections=${JSON.stringify(ph.geometry.edges)};faceAssignmentsFor("base").clear();for(const a of ${JSON.stringify((ph.meta.faceColoring&&ph.meta.faceColoring.base)||[])})setFaceAssignment(faceAssignmentsFor("base"),a.trail,a);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=${JSON.stringify(!!ph.meta.autoFill)};redraw();}`;
}
const GRAB=(g,n,free)=>`(async()=>{const t0=performance.now();Truchet.configure({enabled:true,quarterOnSquare:true,group:${JSON.stringify(g)},triangleSize:${n},free:${free},seed:5});await window.__settle();const s=Truchet.state;const ms=performance.now()-t0;
  if(s.error||!s.layer||!s.layer.quarterResult)return {error:s.error||'keine Ebene',ms};const L=s.layer,R=L.quarterResult;
  const save=connections,f=showFaces;let svgL='',svgF='';try{connections=[];showFaces=false;svgL=generateSVGString();showFaces=true;svgF=generateSVGString();}finally{connections=save;showFaces=f;}
  const msg=(document.getElementById('truchet-status')||{}).textContent||'';
  return {ms,mitte:(Truchet.centreReading()||{}).status,variant:R.variant,stage:R.stage,centre:R.centre||null,fullCell:R.fullCell===true,oc:L.outerCorners.map(p=>({x:p.x,y:p.y})),ctr:{x:L.centroid.x,y:L.centroid.y},nodes:L.nodes.map(p=>({id:p.id,x:p.x,y:p.y})),connections:L.connections,
    faces:L.quarterFaces?{nodes:L.quarterFaces.nodes.map(p=>({id:p.id,x:p.x,y:p.y})),faces:L.quarterFaces.faces.map(f=>({nodeIds:f.nodeIds,color:f.color}))}:null,
    base:outerCorners.map(p=>({x:p.x,y:p.y})),svgLen:svgL.length,svgFill:[...new Set((svgF.match(/fill="#[0-9a-f]{6}"/gi)||[]))],status:msg};})()`;
async function bild(){
  const ids=(idsArg||'p1_u,cm_a0,p2').split(',');const rows=[];
  for(const F of (process.env.FS||'F1,F2').split(',').filter(f=>SETUP[f]||(console.log('--   '+f+': keine Datei, übersprungen'),false)))for(const g of ids)for(const n of (process.env.SIZES||'1,2').split(',').map(Number))for(const free of [true,false]){
    await load(F==='F2');await q(PAGE);await q('('+SETUP[F]+')()');
    const d=await q(GRAB(g,n,free));
    const tag=F+' '+g+' Größe '+n+(free?' frei':' lückenlos');
    if(d.error){console.log('--   '+tag+': '+d.error+' ('+Math.round(d.ms)+' ms)');rows.push({F,g,n,free,error:d.error,ms:d.ms});continue;}
    const cols=new Set((d.faces?d.faces.faces:[]).map(f=>f.color));
    const a=analyse(d,true);
    const exact=d.variant===g||g==='p1_u'&&d.variant==='p1';
    const row={F,g,n,free,mitte:d.mitte,variant:d.variant,exact,centre:d.centre,faceColours:[...cols],faces:d.faces?d.faces.faces.length:0,lines:d.connections.length,ms:Math.round(d.ms),svgFill:d.svgFill,status:d.status};
    rows.push(row);console.log((d.centre?(d.centre.used?'MITTE'+d.centre.source+' ':'ECKE  '):'--'+(d.mitte||'')[0]+'   ')+tag+' → '+d.variant+(exact?'':' (nicht exakt)')+' '+JSON.stringify({faces:row.faces,cols:row.faceColours,svgFill:d.svgFill,lines:row.lines,ms:row.ms,rot180:a?a.rot180():null}));
  }
  if(process.env.OUT)fs.writeFileSync(process.env.OUT,JSON.stringify(rows,null,1));
}
// std: Standardfüllung ohne Zutun (kanten, Auto-Füllung; Philipps Motiv ohne Datei-Färbung), zehn Gruppen, Größe 1 bis 4, frei und lückenlos:
//      Mitte-Lesart, eingebunden?, Statussatz "nicht eingebunden", Laufzeit (Median, Maximum, Fälle über 2 s).
async function std(){
  const ids=(idsArg||'p1,p2,pmm_a0,pmm_b30,pmg_a0,pgg_a0,cmm_a0,p6,p6m,cm_a0').split(',');const rows=[];
  const motifs={S:`()=>{__H.setup('kanten',true);}`};
  if(SETUP.P)motifs.PS=SETUP.P.replace(/for\(const a of \[.*?\]\)setFaceAssignment\(faceAssignmentsFor\("base"\),a.trail,a\);/s,'');
  for(const [M,setup] of Object.entries(motifs))for(const g of ids)for(const n of (process.env.SIZES||'1,2,3,4').split(',').map(Number))for(const free of [true,false]){
    await load();await q(PAGE);await q('('+setup+')()');
    const d=await q(GRAB(g,n,free));
    const row={M,g,n,free,ms:Math.round(d.ms),error:d.error||null,mitte:d.mitte||null,used:d.centre?d.centre.used:null,variant:d.variant||null,notUsedText:/Teildreieck|sub-triangle/.test(d.status||''),status:d.status||''};
    rows.push(row);console.log(M+' '+g+' Größe '+n+(free?' frei':' lückenlos')+' '+JSON.stringify({mitte:row.mitte,used:row.used,satz:row.notUsedText,ms:row.ms,err:row.error}));
  }
  if(process.env.OUT)fs.writeFileSync(process.env.OUT,JSON.stringify(rows,null,1));
}
async function f4(){
  await load();await q(PAGE);
  const hit=await q(`(()=>{resizeBase(5);symmetryMode='none';let seed=11;const rnd=m=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed%m;};
    for(let t=0;t<3000;t++){const e=[];for(let k=0;k<1+rnd(3);k++){const a=1+rnd(6),b=1+rnd(6);if(a!==b)e.push([a,b]);}
      connections=e;faceAssignmentsFor('base').clear();showFaces=false;const r=Truchet.centreReading();if(r&&r.status==='gleich')return {e,r:{status:r.status,il:r.interiorLines}};}
    return null;})()`);
  console.log('F4 Motiv (Mitte gleich Bahn des Eck-Bildes): '+JSON.stringify(hit));
  if(!hit)return;
  for(const g of ['p1_u','cm_a0','p2']){
    const d=await q(`(()=>{connections=${JSON.stringify(hit.e)};showFaces=false;redraw();return 1;})()`);
    const r=await q(GRAB(g,1,true));
    console.log('F4 '+g+': '+(r.error||('Gruppe '+r.variant+', centre='+JSON.stringify(r.centre)+', Status "'+r.status+'"')));
    say(r.error||(!r.centre&&!/Teildreieck/.test(r.status)),'F4 '+g+': kein Mitte-Feld, kein Sondertext');
  }
}
try{
  await tab.send('Network.enable');await tab.send('Network.setCacheDisabled',{cacheDisabled:true});
  if(mode==='defs')await defs();else if(mode==='bild')await bild();else if(mode==='f4')await f4();else if(mode==='std')await std();
}finally{await tab.close();}
console.log(bad?bad+' Abweichung(en)':'fertig');process.exit(bad?1:0);
