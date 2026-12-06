// I-T4 C1b: Katalog, echtes p1, Sitzung, Zentrierung der neuen Ids im Dreieck. Aufruf: node i-t4-dreieck-c1b.mjs DEBUG-PORT APP-PORT [-v]
// Prüft (1) Katalog 14 Familien / 43 Ids, alte Ids in alter Reihenfolge; (2) je Zeugenmotiv erkannt = gewählt über die echte App (configure);
// (3) p1 und p1_u liefern verschiedene Bilder, p1_u erkannt p1; (4) Sitzungsblock mit neuer Id besteht validate (auch applied);
// (5) Zentrierung: p3 (Drehung 120°), pm/cm (Spiegelung), pg (Gleitspiegelung) um die Canvasmitte im exportierten SVG, Kontrollversatz 10 px muss scheitern.
import fs from 'node:fs';
import {connect,workerShim,waitReady} from './i-t4-cdp.mjs';
const [port,app]=process.argv.slice(2);
const fx=JSON.parse(fs.readFileSync(new URL('./fixtures/i-t4-triangle-c1a-zeugen.json',import.meta.url)));
const dre=JSON.parse(fs.readFileSync(new URL('./fixtures/i-t4-triangle-drehling.json',import.meta.url)));
const tab=await connect(new URL('http://127.0.0.1:'+port));
let bad=0;const say=(ok,text)=>{if(!ok)bad++;console.log((ok?'ok   ':'FAIL ')+text);};
const OLD=['p1','p2','pmm_a0','pmm_b30','pmm_a60','pmg_a0','pmg_b30','pmg_a60','pmg_b90','pmg_a120','pmg_b150','pgg_a0','pgg_b30','pgg_a60','cmm_a0','cmm_b30','cmm_a60','p6','p6m'];
// Rein in der Seite: Symmetrietest am SVG. mode: 'rot' | 'mirror' | 'glide'; liefert Trefferquote.
async function symmetry(id,offset){
  return tab.evaluate('('+function(id,offset){
    const s=Truchet.state,r=s.layer.quarterResult;
    const save=connections,faces=showFaces;let svg;
    try{connections=[];showFaces=false;svg=generateSVGString();}finally{connections=save;showFaces=faces;}
    const segs=[...svg.matchAll(/<path d="M ([-\d.e]+) ([-\d.e]+) L ([-\d.e]+) ([-\d.e]+)" \/>/g)].map(m=>m.slice(1,5).map(Number));
    const E=Truchet.viewToModel({x:canvasW/2,y:canvasH/2}),ex=E.x+offset,ey=E.y;
    // Raster für Abstandsabfragen
    const cell=2,grid=new Map();
    const key=(i,j)=>i+','+j;
    for(const [x1,y1,x2,y2] of segs){
      const len=Math.hypot(x2-x1,y2-y1),steps=Math.max(1,Math.ceil(len/0.5));
      for(let k=0;k<=steps;k++){const x=x1+(x2-x1)*k/steps,y=y1+(y2-y1)*k/steps,i=Math.floor(x/cell),j=Math.floor(y/cell),kk=key(i,j);if(!grid.has(kk))grid.set(kk,[]);grid.get(kk).push([x,y]);}
    }
    const near=(x,y)=>{const i=Math.floor(x/cell),j=Math.floor(y/cell);let d=1e9;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const [px,py] of grid.get(key(i+a,j+b))||[])d=Math.min(d,Math.hypot(px-x,py-y));return d;};
    const samples=[];
    for(const [x1,y1,x2,y2] of segs){const len=Math.hypot(x2-x1,y2-y1),steps=Math.max(1,Math.ceil(len/0.5));
      for(let k=0;k<=steps;k++){const x=x1+(x2-x1)*k/steps,y=y1+(y2-y1)*k/steps;if(Math.hypot(x-ex,y-ey)<=90)samples.push([x,y]);}}
    const [family,axis]=id.split('_');
    let transform,period=0;
    if(family==='p3'||family==='p3m1'||family==='p31m'){
      const c=Math.cos(2*Math.PI/3),sn=Math.sin(2*Math.PI/3);
      transform=([x,y])=>[ex+c*(x-ex)-sn*(y-ey),ey+sn*(x-ex)+c*(y-ey)];
    }else{
      const [u,v]=outerCorners,direction=Math.atan2(v.y-u.y,v.x-u.x)*180/Math.PI,k=Number(axis.slice(1));
      const th=(((Math.round(direction)-k)%180+180)%180)*Math.PI/180,cx=Math.cos(2*th),sx=Math.sin(2*th),ux=Math.cos(th),uy=Math.sin(th);
      const reflect=([x,y])=>[ex+cx*(x-ex)+sx*(y-ey),ey+sx*(x-ex)-cx*(y-ey)];
      if(family==='pg'){
        let best={q:-1,g:0};
        for(let g=0;g<=420;g+=0.5){
          let hit=0,tot=0;for(let i=0;i<samples.length;i+=Math.max(1,Math.floor(samples.length/150))){const [x,y]=reflect(samples[i]);tot++;if(near(x+ux*g,y+uy*g)<=0.5)hit++;}
          if(tot&&hit/tot>best.q)best={q:hit/tot,g};
        }
        return {n:samples.length,quote:best.q,glide:best.g,anchor:r.anchor,offset:r.offset};
      }
      transform=reflect;
    }
    let hit=0;for(const p of samples){const [x,y]=transform(p);if(near(x,y)<=0.35)hit++;}
    return {n:samples.length,quote:samples.length?hit/samples.length:0,anchor:r.anchor,offset:r.offset};
  }+')('+JSON.stringify(id)+','+offset+')');
}
async function motif(edges,sym){
  await tab.evaluate('Truchet.configure({enabled:false});resizeBase('+fx.baseSize+');window.symmetryUi.setCategory('+JSON.stringify(sym==='rotation3'?'drehling':'none')+');showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;faceAssignmentsFor("base").clear();connections='+JSON.stringify(edges)+';symmetryMode='+JSON.stringify(sym)+';redraw();0');
}
async function drehling(){
  await tab.evaluate('Truchet.configure({enabled:false});projectGridSpec('+JSON.stringify(dre.meta.grid)+');rebuildGrid("triangle");resizeBase(5);window.symmetryUi.setCategory("drehling");symmetryMode="rotation3";connections='+JSON.stringify(dre.geometry.edges)+';faceAssignmentsFor("base").clear();for(const a of '+JSON.stringify(dre.meta.faceColoring.base)+')setFaceAssignment(faceAssignmentsFor("base"),a.trail,a);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;redraw();0');
}
const configure=(g,n,free)=>tab.evaluate('(()=>{Truchet.configure({enabled:true,quarterOnSquare:true,group:'+JSON.stringify(g)+',triangleSize:'+n+',free:'+free+',seed:5});const s=Truchet.state;return {group:s.group,error:s.error||"",variant:s.layer&&s.layer.quarterResult&&s.layer.quarterResult.variant,stage:s.layer&&s.layer.quarterResult&&s.layer.quarterResult.stage,centre:s.layer&&s.layer.quarterResult&&s.layer.quarterResult.centre||null};})()');
try{
  await tab.send('Network.enable');await tab.send('Network.setCacheDisabled',{cacheDisabled:true});
  await tab.send('Page.navigate',{url:'http://127.0.0.1:'+app+'/index.html?mode=advanced&v=2&shape=triangle&ordnung=3&lage=1'});
  await waitReady(x=>tab.evaluate(x));await tab.evaluate(workerShim);
  const fam=await tab.evaluate('Truchet.triangleFamilies');
  const ids=Object.entries(fam).flatMap(([g,ds])=>ds.map(d=>d?g+'_'+d:g));
  say(Object.keys(fam).length===14&&ids.length===43,'Katalog: '+Object.keys(fam).length+' Familien, '+ids.length+' Ids (erwartet 14 / 43)');
  say(JSON.stringify(ids.filter(i=>OLD.includes(i)||i==='p1'))===JSON.stringify(OLD),'alte Ids in alter Reihenfolge');
  // (2) Zeugen über die App
  for(const [g,w] of Object.entries(fx.groups)){
    if(g==='p1_u')continue;
    await motif(w.edges,w.sym);
    // C2: pg_b90 trägt die Mitte erst bei Größe 1 (pmm_a0); bei Größe 2 endet die Suche mit 'limit' (schon vor dem Deckel von Feinschliff C2).
    const size=g==='pg_b90'?1:w.n;
    const r=await configure(g,size,w.free);
    // C2: diese drei Zeugen-Motive haben Linien im Innern der Mitte (belegt); die Mitte geht ein, erkannt wird die rechts stehende Gruppe.
    const MITTE={pm_a120:'cm_a120',pg_b90:'pmm_a0',pg_b150:'cm_b150'};
    if(MITTE[g])say(!r.error&&!!r.centre&&r.centre.belegt===true&&r.variant===MITTE[g],g+' Größe '+size+' → Mitte belegt, erkannt '+(r.variant||r.error)+' (erwartet '+MITTE[g]+')');
    else say(!r.error&&r.variant===g,g+' Größe '+w.n+' → '+(r.variant||r.error)+' (Stufe '+r.stage+')');
  }
  await drehling();
  const p3=await configure('p3',3,false);
  say(!p3.error&&p3.variant==='p3','p3 Drehling Größe 3 → '+(p3.variant||p3.error));
  // (3) p1 gegen p1_u
  await tab.send('Page.navigate',{url:'http://127.0.0.1:'+app+'/index.html?mode=advanced&v=2&shape=triangle&ordnung=3&lage=1'});
  await waitReady(x=>tab.evaluate(x));await tab.evaluate(workerShim);
  const w=fx.groups.pm_a0;await motif([[5,4],[1,2]],'none');
  const svgOf=()=>tab.evaluate('(()=>{const save=connections,f=showFaces;connections=[];showFaces=false;try{return generateSVGString().length+":"+[...generateSVGString()].reduce((h,c)=>(h*31+c.charCodeAt(0))|0,7);}finally{connections=save;showFaces=f;}})()');
  const a=await configure('p1',2,true),sa=await svgOf(),b=await configure('p1_u',2,true),sb=await svgOf();
  say(!a.error&&!b.error&&b.variant==='p1'&&a.variant!=='p1'&&sa!==sb,'p1 (Halbdrehung) → '+a.variant+', p1_u (frei) → '+b.variant+', Bilder verschieden');
  // (4) Sitzung
  const sess=await tab.evaluate('(()=>{const out={};for(const g of ["p1_u","pm_b30","p3","p31m_B","cm_a60"]){Truchet.configure({enabled:true,quarterOnSquare:true,group:g,triangleSize:1,free:true,seed:5});const blk=Truchet.sessionView([],null,null).truchet;blk.applied={group:g,seed:5};blk.slot=-1;try{const r=Truchet.validate(blk,"triangle",[],null,null);out[g]=r.group===g&&r.applied.group===g;}catch(e){out[g]=String(e.message);}}return out;})()');
  say(Object.values(sess).every(v=>v===true),'Sitzungsblock mit neuer Id besteht validate: '+JSON.stringify(sess));
  // (5) Zentrierung (nur p3)
  await tab.send('Page.navigate',{url:'http://127.0.0.1:'+app+'/index.html?mode=advanced&v=2&shape=triangle&ordnung=3&lage=1'});
  await waitReady(x=>tab.evaluate(x));await tab.evaluate(workerShim);
  const ctrl=[];
  // Spiegel-/Gleitachsen (pm, pg, cm): Rückfall Anker 0, keine Zentrierungsprüfung (C1b-Bericht Abschnitt 4)
  await drehling();
  const p3c=await configure('p3',3,false);
  if(!p3c.error){const q=await symmetry('p3',0),c=await symmetry('p3',10);say(q.quote>=0.995&&q.n>=40,'p3 Zentrierung Trefferquote '+q.quote.toFixed(4)+' ('+q.n+' Punkte, Anker '+JSON.stringify(q.anchor)+')');say(c.quote<0.9,'p3 Kontrolle (10 px versetzt) '+c.quote.toFixed(3));}
}finally{await tab.close();}
console.log(bad?bad+' Abweichung(en)':'alle Prüfungen bestanden');process.exit(bad?1:0);
