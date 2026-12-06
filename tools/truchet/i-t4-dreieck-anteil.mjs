// I-T4 Untersuchung: Schwarz-/Weißanteil im Dreieck bei gleicher Masche (nur Messung, kein Produktcode).
// Aufruf: node i-t4-dreieck-anteil.mjs DEBUG-PORT APP-PORT KOPIE-VERZEICHNIS AUSGABE.json [Motive=P,K] [Fälle=p6m:2,p6m:3,p6:2,p6:3,p2:2,p2:3,cmm_a0:2,cmm_a0:3]
//   Der Produktcode bleibt unberührt: KOPIE-VERZEICHNIS ist eine Kopie des Repo-Wurzelordners (ohne tools, reports, .git), die ein eigener Server (APP-PORT) ausliefert;
//   das Werkzeug fügt dort in core/truchet.js eine Messfunktion Truchet.devBoard ein (Zustand, Herkunft und Farbfläche je Kachelzustand und Belegung).
// „Schwarz“ = Farbe der Mitte-Kachel (bei Philipps Datei #000000, bei `kanten` das dunklere Standardgrau #545454).
// Umgebung FREE=lueckenlos (sonst frei), OPT: JSON für globalThis.__OPT (Prototypen der Optionen B/C in der Kopie, siehe Bericht), SEEDS (50).
// Je (Motiv, Gruppe, Größe, Seed 1..SEEDS, frei): Schwarzanteil des Bildes (quarterFaces-Fläche), Schätzung aus den Zuständen, Zahl der Plätze und Orbits je Herkunft
//   (1 Eck, 2 Mitte, 3 beide), Schwarzanteil der Eck-Kachel und der Mitte-Kachel allein, Hash des Bildes.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {connect,workerShim,waitReady} from './i-t4-cdp.mjs';
const [port,app,copy,out,motifArg='P,K',casesArg]=process.argv.slice(2);
const core=copy+'/core/truchet.js';
let src=fs.readFileSync(core,'utf8');
src=src.replace(/function devBoard\([\s\S]*?\n(?=function compileTriangle\()/,'').replace('return {devBoard,lists,','return {lists,');
if(!src.includes('function devBoard(')){
  const fn=`function devBoard(id,size,seed,free){
  const sheet=sourceSheet(),problem=triangleProblem(sheet,size),chosen=trianglePreferred(problem,id,seed,free);
  const dark=centreOf(sheet,problem.source).tile.faces.find(f=>f.color).color;
  const area=t=>{let b=0,w=0;for(const f of t.faces){const q=f.points.map(unit);let a=0;for(let i=0;i<q.length;i++){const [x,y]=q[i],[u,v]=q[(i+1)%q.length];a+=x*v-u*y;}a=Math.abs(a)/2;if(f.color===dark)b+=a;else if(f.color)w+=a;}return [b,w];};
  const st=problem.states.map(s=>({origin:s.origin,area:area(s)})),fullCell=triangleFreeIds.has(id),sites=problem.sites,cnt={1:0,2:0,3:0},orb={1:0,2:0,3:0};
  let b=0,w=0;
  for(const [i,s] of sites.entries())if(s.upCell||fullCell){const k=chosen.board[i];cnt[st[k].origin]++;b+=st[k].area[0];w+=st[k].area[1];}
  const used=new Set();let orbits=0;
  for(let i=0;i<sites.length;i++)if(!used.has(i)){orbits++;const orbit=[i];for(const h of orbit){used.add(h);for(const op of chosen.ops){const [j]=problem.places.move(h,op);if(!used.has(j)&&!orbit.includes(j))orbit.push(j);}}orb[st[chosen.board[i]].origin]++;}
  const reading=centreOf(sheet,problem.source);
  return {dark,variant:chosen.variant,sites:cnt,orbits,orb,est:b/(b+w),states:st.map(s=>({origin:s.origin,share:s.area[0]+s.area[1]?s.area[0]/(s.area[0]+s.area[1]):null})),eck:area(problem.source.tile),mitte:area(reading.tile),centre:reading.status};
}
`;
  src=src.replace('function compileTriangle(',fn+'function compileTriangle(').replace('return {lists,squareGroups,compile,','return {devBoard,lists,squareGroups,compile,');
  fs.writeFileSync(core,src);
}
const tab=await connect(new URL('http://127.0.0.1:'+port));
const U='http://127.0.0.1:'+app+'/index.html?mode=advanced&v=2&shape=triangle&ordnung=3&lage=1';
const PH=process.env.PHILIPP||fileURLToPath(new URL('../../fixtures/i-t4-dreieck-philipp.json',import.meta.url));
const SETUP={K:`(()=>{resizeBase(5);Truchet.configure({enabled:false});symmetryMode='none';showFaces=true;showNodes=false;baseAutoFill=true;lineStyle.visible=true;
  const [a,b,c]=outerCorners,mid=(p,q)=>({x:(p.x+q.x)/2,y:(p.y+q.y)/2});const find=p=>nodes.find(q=>Math.hypot(p.x-q.x,p.y-q.y)<1e-6).id;
  const ids=[a,b,c,mid(a,b),mid(b,c),mid(c,a)].map(find);connections=[[0,1],[1,2],[2,0],[3,4],[4,5],[5,3]].map(e=>e.map(i=>ids[i]));baseFaceAssignments=new Map();baseFacePalette=null;redraw();})()`};
if(fs.existsSync(PH)){const ph=JSON.parse(fs.readFileSync(PH));
  SETUP.P=`(()=>{Truchet.configure({enabled:false});projectGridSpec(${JSON.stringify(ph.meta.grid)});rebuildGrid("triangle");resizeBase(5);window.symmetryUi.setCategory("none");symmetryMode=${JSON.stringify(ph.meta.symmetryMode||'none')};connections=${JSON.stringify(ph.geometry.edges)};faceAssignmentsFor("base").clear();for(const a of ${JSON.stringify((ph.meta.faceColoring&&ph.meta.faceColoring.base)||[])})setFaceAssignment(faceAssignmentsFor("base"),a.trail,a);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=${JSON.stringify(!!ph.meta.autoFill)};redraw();})()`;}
const FREI=process.env.FREE!=='lueckenlos',SEEDS=Number(process.env.SEEDS||50),OPT=process.env.OPT||'{"mode":"A"}';
const cases=(casesArg||'p6m:2,p6m:3,p6:2,p6:3,p2:2,p2:3,cmm_a0:2,cmm_a0:3').split(',').map(c=>c.split(':')).map(([g,n])=>[g,Number(n)]);
await tab.send('Network.enable');await tab.send('Network.setCacheDisabled',{cacheDisabled:true});
const ONE=(g,n,seed)=>`(async()=>{const t0=performance.now();const d=Truchet.devBoard(${JSON.stringify(g)},${n},${seed},${FREI});
  Truchet.configure({enabled:true,quarterOnSquare:true,group:${JSON.stringify(g)},triangleSize:${n},free:${FREI},seed:${seed}});await window.__settle();
  const s=Truchet.state;if(s.error||!s.layer||!s.layer.quarterFaces)return {...d,error:String(s.error||'keine Ebene')};
  let b=0,w=0;for(const f of s.layer.quarterFaces.faces){if(f.color===d.dark)b+=f.area;else if(f.color)w+=f.area;}
  const save=connections,sf=showFaces;let svg='';try{connections=[];showFaces=true;svg=generateSVGString();}finally{connections=save;showFaces=sf;}
  let h=2166136261;for(let i=0;i<svg.length;i++){h^=svg.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}
  return {...d,share:b/(b+w),hash:h.toString(16),ms:performance.now()-t0};})()`;
const rows=[];
for(const M of motifArg.split(',').filter(m=>SETUP[m]))for(const [g,n] of cases){
  await tab.send('Page.navigate',{url:U});await waitReady(x=>tab.evaluate(x));await tab.evaluate(workerShim);await tab.evaluate(SETUP[M]);await tab.evaluate('globalThis.__OPT='+OPT);
  for(let seed=1;seed<=SEEDS;seed++){
    let r;try{r=await tab.evaluate(ONE(g,n,seed));}catch(e){r={error:String(e.message||e)};}
    rows.push({M,g,n,seed,...r});
  }
  const mine=rows.filter(r=>r.M===M&&r.g===g&&r.n===n&&r.share!==undefined).map(r=>r.share);
  console.log(M+' '+g+' Größe '+n+': Schwarzanteil min '+Math.min(...mine).toFixed(2)+' max '+Math.max(...mine).toFixed(2)+' ('+mine.length+' Bilder)');
  fs.writeFileSync(out,JSON.stringify(rows));
}
await tab.close();console.log('fertig');
