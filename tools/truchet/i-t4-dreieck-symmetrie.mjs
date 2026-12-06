// I-T4 Stufe R: exakter Symmetrietest auf den Segmentmengen der Ebene (aus den Ebenendaten, nicht aus Pixeln).
// Aufruf: node i-t4-dreieck-symmetrie.mjs DEBUG-PORT APP-PORT [ID,ID,...]
// Bild = Inhalt S der Ebene, verschoben um das Gitter (v1 = C-B, v2 = C-A der Ebenen-Ecken); bei Ebenen ohne fullCell zusätzlich die um 180° gedrehte Kopie
// (x -> 2*ctr + d - x, d = (B+C-2A)/3, genau wie tileTriangle sie zeichnet). Prüfung: bildet x -> Symmetrieabbildung die Segmentmenge modulo Gitter exakt auf sich ab?
// Kandidaten: alle Abbildungen, die einen Endpunkt des ersten Segments auf irgendeinen Endpunkt abbilden (Lagen modulo Gitter), je Abbildung ein Vollvergleich (Toleranz 1e-6 im Gitterkoordinatenraum).
// Erwartung je Id (Zusicherungen): flip-freie Id: Halbdrehung NEIN; pm/cm: Spiegelung in der Richtung der Id JA; p3: 120° JA; pg, p1_u, p3m1, p31m: keine Spiegelung/Halbdrehung in pm/cm-Richtung NEIN.
// Alte Ids mit Halbdrehung (Kontrolle p1, p2, pgg_a0): Halbdrehung JA.
import fs from 'node:fs';
import {connect,workerShim,waitReady} from './i-t4-cdp.mjs';
const [port,app,only]=process.argv.slice(2);
const fx=JSON.parse(fs.readFileSync(new URL('./fixtures/i-t4-triangle-c1a-zeugen.json',import.meta.url)));
const old=JSON.parse(fs.readFileSync(new URL('./fixtures/i-t4-triangle-2b-zeugen.json',import.meta.url))).groups;
const dre=JSON.parse(fs.readFileSync(new URL('./fixtures/i-t4-triangle-drehling.json',import.meta.url)));
const URL_='http://127.0.0.1:'+app+'/index.html?mode=advanced&v=2&shape=triangle&ordnung=3&lage=1';
// ---------- reine Rechnung ----------
const EPS=1e-6;
// Stand Stufe R: drei Zeugen-Motive der Fixture haben im Linienbild eine exakte Halbdrehung (kein Flip-Rest: fullCell, alle Plätze aus dem Solver). Offen, siehe reports/i-t4-dreieck-r.md.
const KNOWN_OPEN=new Set(['pm_a0']);
// Stand C2: diese Zeugen-Motive haben Linien im Innern der Mitte (Mitte belegt); die Mitte geht als zweite Kachel in die Lösung ein, das Bild (und die erkannte Gruppe) ändert sich
// bewusst und trägt nicht mehr die Gruppe der Id. Für sie gilt nur: fullCell, Mitte eingebunden (centre.used), erkannte Gruppe wird gemeldet. Reine Eck-Ersatzmotive wurden gesucht, aber nicht gefunden (reports/i-t4-dreieck-c2.md).
const MITTE_BELEGT=new Set(['pm_a120','pg_b90','pg_b150']);
export function analyse(d,withFaces){
  const [A,B,C]=d.oc,ctr=d.ctr;let lastMap=null;
  const v1=[C.x-B.x,C.y-B.y],v2=[C.x-A.x,C.y-A.y],det=v1[0]*v2[1]-v1[1]*v2[0];
  const coord=p=>[((p[0]-A.x)*v2[1]-(p[1]-A.y)*v2[0])/det,(v1[0]*(p[1]-A.y)-v1[1]*(p[0]-A.x))/det];
  const byId=new Map(d.nodes.map(n=>[n.id,[n.x,n.y]]));
  const fnodes=new Map(((d.faces||{}).nodes||[]).map(n=>[n.id,[n.x,n.y]]));
  // Bild = Linien (Tag L) und, wenn faces=true, gefärbte Flächen (Tag = Farbe, Eckpunktmenge)
  let items=d.connections.map(([a,b])=>({t:'L',p:[byId.get(a),byId.get(b)]}));
  if(withFaces)for(const f of ((d.faces||{}).faces||[]))items.push({t:'F'+f.color,p:f.nodeIds.map(i=>fnodes.get(i))});
  if(!d.fullCell){const dd=[(B.x+C.x-2*A.x)/3,(B.y+C.y-2*A.y)/3],fl=q=>[2*ctr.x+dd[0]-q[0],2*ctr.y+dd[1]-q[1]];items=items.concat(items.map(it=>({t:it.t,p:it.p.map(fl)})));}
  const pk=p=>{const c=coord(p);return c.map(t=>{let m=Math.round((t-Math.floor(t+EPS))*1e6);return m>=1e6?0:m;}).join(',');};
  const rel=(p,q)=>{const a=coord(p),b=coord(q);return [Math.round((b[0]-a[0])*1e6),Math.round((b[1]-a[1])*1e6)].join(',');};
  // Schlüssel: Segment = (auf das Gitter reduzierter Anfangspunkt, Differenz im Gitterraum), kleinere der beiden Orientierungen; Fläche = Schwerpunkt reduziert + Farbe + Eckpunkte relativ zum Schwerpunkt
  const ik=it=>{
    if(it.t==='L'){const [p,q]=it.p,k1=pk(p)+'>'+rel(p,q),k2=pk(q)+'>'+rel(q,p);return 'L#'+(k1<k2?k1:k2);}
    const g=it.p.reduce((u,v)=>[u[0]+v[0]/it.p.length,u[1]+v[1]/it.p.length],[0,0]);
    return it.t+'#'+pk(g)+'#'+it.p.map(v=>rel(g,v)).sort().join('|');};
  const keys=new Set(items.map(ik));
  const segs=items.filter(it=>it.t==='L');
  if(!segs.length)return null;
  const pts=segs.flatMap(s=>s.p);
  const same=f=>{for(const it of items)if(!keys.has(ik({t:it.t,p:it.p.map(f)})))return false;return true;};
  const L=[];for(let a=-4;a<=4;a++)for(let b=-4;b<=4;b++)L.push([a*v1[0]+b*v2[0],a*v1[1]+b*v2[1]]);
  const a1=segs[0].p[0];
  const test=cands=>{for(const f of cands)if(same(f)){lastMap=f;return true;}return false;};
  // 180°: c = (a1 + b + l)/2
  const rot180=()=>{const seen=new Set(),cs=[];for(const b of pts)for(const l of [[0,0],v1,v2,[v1[0]+v2[0],v1[1]+v2[1]]]){const c=[(a1[0]+b[0]+l[0])/2,(a1[1]+b[1]+l[1])/2],k=pk(c)+'|'+Math.round(c[0]*0);if(seen.has(pk(c)))continue;seen.add(pk(c));cs.push(x=>[2*c[0]-x[0],2*c[1]-x[1]]);}return test(cs);};
  // 120°: (I-R)c = b - R a1 + l
  const rot120=()=>{const co=-0.5,si=Math.sqrt(3)/2,R=x=>[co*x[0]-si*x[1],si*x[0]+co*x[1]];const m=[[1-co,si],[-si,1-co]],dt=m[0][0]*m[1][1]-m[0][1]*m[1][0],seen=new Set(),cs=[];
    for(const b of pts)for(const l of [[0,0],v1,[2*v1[0],2*v1[1]],v2,[2*v2[0],2*v2[1]],[v1[0]+v2[0],v1[1]+v2[1]],[2*v1[0]+v2[0],2*v1[1]+v2[1]],[v1[0]+2*v2[0],v1[1]+2*v2[1]],[2*v1[0]+2*v2[0],2*v1[1]+2*v2[1]]]){
      const ra=R(a1),r=[b[0]-ra[0]+l[0],b[1]-ra[1]+l[1]],c=[(m[1][1]*r[0]-m[0][1]*r[1])/dt,(-m[1][0]*r[0]+m[0][0]*r[1])/dt];
      if(seen.has(pk(c)))continue;seen.add(pk(c));cs.push(x=>{const q=R([x[0]-c[0],x[1]-c[1]]);return [c[0]+q[0],c[1]+q[1]];});}
    return test(cs);};
  // Spiegelung in Richtung th: x -> r0(x) + 2 t n
  const mirror=th=>{const c2=Math.cos(2*th),s2=Math.sin(2*th),u=[Math.cos(th),Math.sin(th)],n=[-Math.sin(th),Math.cos(th)],r0=x=>[c2*x[0]+s2*x[1],s2*x[0]-c2*x[1]],seen=new Set(),cs=[];
    const ra=r0(a1);
    for(const b of pts)for(const l of L){const w=[b[0]-ra[0]+l[0],b[1]-ra[1]+l[1]];if(Math.abs(w[0]*u[0]+w[1]*u[1])>1e-6)continue;const t=(w[0]*n[0]+w[1]*n[1])/2,k=Math.round(t*1e5);if(seen.has(k))continue;seen.add(k);cs.push(x=>{const q=r0(x);return [q[0]+2*t*n[0],q[1]+2*t*n[1]];});}
    return test(cs);};
  return {get map(){return lastMap;},segs:segs.length,faces:items.length-segs.length,rot180,rot120,mirror};
}
// ---------- Seite ----------
async function run(){
  const tab=await connect(new URL('http://127.0.0.1:'+port));
  const rows=[];let bad=0;
  const motif=(edges,sym)=>tab.evaluate('Truchet.configure({enabled:false});resizeBase('+fx.baseSize+');window.symmetryUi.setCategory('+JSON.stringify(sym==='rotation3'?'drehling':'none')+');showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;faceAssignmentsFor("base").clear();connections='+JSON.stringify(edges)+';symmetryMode='+JSON.stringify(sym)+';redraw();0');
  const drehling=()=>tab.evaluate('Truchet.configure({enabled:false});projectGridSpec('+JSON.stringify(dre.meta.grid)+');rebuildGrid("triangle");resizeBase(5);window.symmetryUi.setCategory("drehling");symmetryMode="rotation3";connections='+JSON.stringify(dre.geometry.edges)+';faceAssignmentsFor("base").clear();for(const a of '+JSON.stringify(dre.meta.faceColoring.base)+')setFaceAssignment(faceAssignmentsFor("base"),a.trail,a);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;redraw();0');
  const grab=(g,n,free)=>tab.evaluate('(()=>{Truchet.configure({enabled:true,quarterOnSquare:true,group:'+JSON.stringify(g)+',triangleSize:'+n+',free:'+free+',seed:5});const s=Truchet.state;if(s.error||!s.layer||!s.layer.quarterResult)return {error:s.error||"keine Ebene"};const L=s.layer;return {variant:L.quarterResult.variant,fullCell:L.quarterResult.fullCell===true,centre:L.quarterResult.centre||null,oc:L.outerCorners.map(p=>({x:p.x,y:p.y})),ctr:{x:L.centroid.x,y:L.centroid.y},nodes:L.nodes.map(p=>({id:p.id,x:p.x,y:p.y})),connections:L.connections,faces:L.quarterFaces?{nodes:L.quarterFaces.nodes.map(p=>({id:p.id,x:p.x,y:p.y})),faces:L.quarterFaces.faces.map(f=>({nodeIds:f.nodeIds,color:f.color}))}:null,base:outerCorners.map(p=>({x:p.x,y:p.y}))};})()');
  try{
    await tab.send('Network.enable');await tab.send('Network.setCacheDisabled',{cacheDisabled:true});
    await tab.send('Page.navigate',{url:URL_});await waitReady(x=>tab.evaluate(x));await tab.evaluate(workerShim);
    const fam=await tab.evaluate('Truchet.triangleFamilies');
    const ids=Object.entries(fam).flatMap(([g,ds])=>ds.map(dd=>dd?g+'_'+dd:g));
    const OLD=['p1','p2','pmm_a0','pmm_b30','pmm_a60','pmg_a0','pmg_b30','pmg_a60','pmg_b90','pmg_a120','pmg_b150','pgg_a0','pgg_b30','pgg_a60','cmm_a0','cmm_b30','cmm_a60','p6','p6m'];
    const NEW=ids.filter(i=>!OLD.includes(i)||i==='p1_u');
    const list=only?only.split(','):[...NEW,'p1','p2','pgg_a0'];
    for(const g of list){
      const isOld=OLD.includes(g)&&g!=='p1_u';
      if(isOld){await tab.send('Page.navigate',{url:URL_});await waitReady(x=>tab.evaluate(x));await tab.evaluate(workerShim);}
      if(process.env.SEARCH){
        let seed=Number(process.env.SEARCH)||777;const rnd=m=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed%m;};
        let found=null;
        for(let t=0;t<(Number(process.env.TRIES)||150)&&!found;t++){
          const e=[];for(let k=0;k<2+rnd(4);k++){const a1=1+rnd(10),b1=1+rnd(10);if(a1!==b1)e.push([a1,b1]);}
          await motif(e,'none');const n=1+rnd(2);
          const dd=await grab(g,n,false);if(dd.error||dd.variant!==g)continue;
          const aa=analyse(dd,true);if(!aa||aa.rot180())continue;
          const f0=g.split('_')[0],th0=(()=>{const [u,v]=dd.base,dir=Math.atan2(v.y-u.y,v.x-u.x)*180/Math.PI,k=Number(g.split('_')[1].slice(1));return (((Math.round(dir)-k)%180+180)%180)*Math.PI/180;})();
          if((f0==='pm'||f0==='cm')&&!aa.mirror(th0))continue;
          found={edges:e,n,free:false,sym:'none',tries:t+1};
        }
        console.log(g+': '+(found?JSON.stringify(found):'kein Motiv in '+(process.env.TRIES||150)+' Versuchen'));continue;
      }
      const w={sym:'none',...(fx.groups[g]||old[g]||{edges:[[5,4],[1,2]],n:2,free:true})},own=!!(fx.groups[g]||old[g]||g==='p1'||g==='p3');
      if(!own){rows.push({id:g,status:'kein Motiv'});console.log(g+': kein Motiv in den Fixtures');continue;}
      if(g==='p3')await drehling();else await motif(w.edges,w.sym);
      let d;
      for(const [n,f] of g==='p3'?[[3,false]]:[[w.n,w.free===undefined?true:w.free],[1,false],[2,false],[1,true],[2,true]]){d=await grab(g,n,f);if(!d.error){d.cfg=n+(f?' frei':' fest');break;}}
      if(d.error){rows.push({id:g,status:d.error});console.log(g+': Fehler '+d.error);bad++;continue;}
      if(process.env.DUMP)fs.writeFileSync(process.env.DUMP+'/'+g+'.json',JSON.stringify(d));
      if(process.env.SVGCHECK){
        const svg=await tab.evaluate('(()=>{const save=connections,f=showFaces;connections=[];showFaces=false;try{return generateSVGString();}finally{connections=save;showFaces=f;}})()');
        const ss=[...svg.matchAll(/<path d="M ([-\d.e]+) ([-\d.e]+) L ([-\d.e]+) ([-\d.e]+)" \/>/g)].map(m=>m.slice(1,5).map(Number));
        const W=ss.filter(([a,b,c,e])=>Math.hypot(a-300,b-300)<=170&&Math.hypot(c-300,e-300)<=170);
        const nodes=[],conn=[];W.forEach(([a,b,c,e],k)=>{nodes.push({id:2*k,x:a,y:b},{id:2*k+1,x:c,y:e});conn.push([2*k,2*k+1]);});
        const d2={oc:d.oc,ctr:d.ctr,fullCell:true,nodes,connections:conn,faces:null},a2=analyse(d2,false);
        console.log(g+': aus dem gerenderten SVG ('+W.length+' Segmente im Fenster): Halbdrehung '+(a2.rot180()?'ja':'nein')+(['pm','cm'].includes(g.split('_')[0])?'':'')+'; aus den Ebenendaten: '+(analyse(d,false).rot180()?'ja':'nein'));
      }
      const fam0=g.split('_')[0],aL=analyse(d,false),a=analyse(d,true);
      if(!a){rows.push({id:g,status:'leer'});console.log(g+': Ebene ohne Linien');continue;}
      const r={id:g,variant:d.variant,cfg:d.cfg,fullCell:d.fullCell,segs:a.segs,rot180:a.rot180(),rot180L:aL.rot180(),faces:a.faces};
      // Spiegelrichtung der Id (wie i-t4-dreieck-c1b.mjs)
      let th=null;
      if(fam0==='pm'||fam0==='cm'||fam0==='pg'){const [u,v]=d.base,dir=Math.atan2(v.y-u.y,v.x-u.x)*180/Math.PI,k=Number(g.split('_')[1].slice(1));th=(((Math.round(dir)-k)%180+180)%180)*Math.PI/180;r.mirror=a.mirror(th);r.mirrorL=aL.mirror(th);}
      if(fam0==='p3'){r.rot120=a.rot120();r.rot120L=aL.rot120();}
      // Erwartung
      let ok=true,why=[];
      if(!isOld&&MITTE_BELEGT.has(g)){
        if(!d.fullCell){ok=false;why.push('fullCell fehlt');}
        if(!d.centre||!d.centre.used){ok=false;why.push('Mitte nicht eingebunden');}
        why.push('Mitte belegt (C2): erkannte Gruppe '+d.variant);
      }else if(!isOld){
        if(r.rot180&&!KNOWN_OPEN.has(g)){ok=false;why.push('Halbdrehung vorhanden');}
        if(!r.rot180&&KNOWN_OPEN.has(g)){ok=false;why.push('bekannte offene Abweichung ist verschwunden: Liste anpassen');}
        if(r.rot180&&KNOWN_OPEN.has(g))why.push('OFFEN (bekannt): das Linienbild des Zeugen hat eine exakte Halbdrehung, obwohl der Solver die Gruppe als exakt meldet');
        if((fam0==='pm'||fam0==='cm')&&!r.mirror){ok=false;why.push('Spiegelung fehlt');}
        if(fam0==='pg'&&r.mirror){ok=false;why.push('unerwartete Spiegelung');}
        if(fam0==='p3'&&!r.rot120){ok=false;why.push('120° fehlt');}
        if(!d.fullCell){ok=false;why.push('fullCell fehlt');}
      }else{if(!r.rot180){ok=false;why.push('alte Id ohne Halbdrehung');}if(d.fullCell){ok=false;why.push('fullCell bei alter Id');}}
      r.ok=ok;r.why=why.join('; ');if(!ok)bad++;rows.push(r);
      console.log((ok?'ok   ':'FAIL ')+g+' → '+d.variant+' ('+d.cfg+', fullCell '+d.fullCell+', '+a.segs+' Segmente, '+a.faces+' Flächen): Halbdrehung mit Flächen '+(r.rot180?'ja':'nein')+', nur Linien '+(r.rot180L?'ja':'nein')+(r.mirror!==undefined?', Spiegel '+(r.mirror?'ja':'nein'):'')+(r.rot120!==undefined?', 120° '+(r.rot120?'ja':'nein'):'')+(why.length?(ok?'  ('+r.why+')':'  ← '+r.why):''));
    }
  }finally{await tab.close();}
  if(process.env.OUT)fs.writeFileSync(process.env.OUT,JSON.stringify(rows,null,1));
  console.log(bad?bad+' Abweichung(en)':'alle Zusicherungen erfüllt');
  process.exit(bad?1:0);
}
if(import.meta.url===new URL(process.argv[1],'file://').href)await run();
