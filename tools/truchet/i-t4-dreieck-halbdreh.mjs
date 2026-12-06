// I-T4 Halbdreh-Befund: je Id Trefferquote der 180°-Drehung im gerenderten SVG (nur Ebenenlinien), daneben die Solver-Variante.
// Aufruf: node i-t4-dreieck-halbdreh.mjs DEBUG-PORT APP-PORT   (Messwerkzeug, ändert nichts am Produkt)
// Drehzentren: Mitte von (Aufwärts-Schwerpunkt, Abwärts-Schwerpunkt) der Ebene + halbe Gittervektoren, in Canvasnähe.
import fs from 'node:fs';
import {connect,workerShim,waitReady} from './i-t4-cdp.mjs';
const [port,app]=process.argv.slice(2);
const fx=JSON.parse(fs.readFileSync(new URL('./fixtures/i-t4-triangle-c1a-zeugen.json',import.meta.url)));
const old=JSON.parse(fs.readFileSync(new URL('./fixtures/i-t4-triangle-2b-zeugen.json',import.meta.url))).groups;
const dre=JSON.parse(fs.readFileSync(new URL('./fixtures/i-t4-triangle-drehling.json',import.meta.url)));
const tab=await connect(new URL('http://127.0.0.1:'+port));
const URL_='http://127.0.0.1:'+app+'/index.html?mode=advanced&v=2&shape=triangle&ordnung=3&lage=1';
const FALL={edges:[[5,4],[1,2]],sym:'none',n:2};
async function motif(edges,sym){
  await tab.evaluate('Truchet.configure({enabled:false});resizeBase('+fx.baseSize+');window.symmetryUi.setCategory('+JSON.stringify(sym==='rotation3'?'drehling':'none')+');showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;faceAssignmentsFor("base").clear();connections='+JSON.stringify(edges)+';symmetryMode='+JSON.stringify(sym)+';redraw();0');
}
async function drehling(){
  await tab.evaluate('Truchet.configure({enabled:false});projectGridSpec('+JSON.stringify(dre.meta.grid)+');rebuildGrid("triangle");resizeBase(5);window.symmetryUi.setCategory("drehling");symmetryMode="rotation3";connections='+JSON.stringify(dre.geometry.edges)+';faceAssignmentsFor("base").clear();for(const a of '+JSON.stringify(dre.meta.faceColoring.base)+')setFaceAssignment(faceAssignmentsFor("base"),a.trail,a);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;redraw();0');
}
const TOL=Number(process.env.TOL||0.35);
const measure=(g,n,free)=>tab.evaluate('('+function(g,n,free,TOL){
  Truchet.configure({enabled:true,quarterOnSquare:true,group:g,triangleSize:n,free:free,seed:5});
  const s=Truchet.state,L=s.layer;
  if(s.error||!L||!L.quarterResult)return {error:s.error||'keine Ebene'};
  const save=connections,faces=showFaces;let svg;
  try{connections=[];showFaces=false;svg=generateSVGString();}finally{connections=save;showFaces=faces;}
  const segs=[...svg.matchAll(/<path d="M ([-\d.e]+) ([-\d.e]+) L ([-\d.e]+) ([-\d.e]+)" \/>/g)].map(m=>m.slice(1,5).map(Number));
  const cell=2,grid=new Map(),key=(i,j)=>i+','+j,pts=[];
  for(const [x1,y1,x2,y2] of segs){const len=Math.hypot(x2-x1,y2-y1),st=Math.max(1,Math.ceil(len/0.5));
    for(let k=0;k<=st;k++){const x=x1+(x2-x1)*k/st,y=y1+(y2-y1)*k/st,kk=key(Math.floor(x/cell),Math.floor(y/cell));if(!grid.has(kk))grid.set(kk,[]);grid.get(kk).push([x,y]);pts.push([x,y]);}}
  const near=(x,y)=>{const i=Math.floor(x/cell),j=Math.floor(y/cell);let d=1e9;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const [px,py] of grid.get(key(i+a,j+b))||[])d=Math.min(d,Math.hypot(px-x,py-y));return d;};
  const [A,B,C]=L.outerCorners,ctr=L.centroid;
  const v1=[C.x-B.x,C.y-B.y],v2=[C.x-A.x,C.y-A.y];
  const c0=[ctr.x+(L.offsetX||0)+(B.x+C.x-2*A.x)/6,ctr.y+(L.offsetY||0)+(B.y+C.y-2*A.y)/6];
  const E=Truchet.viewToModel({x:canvasW/2,y:canvasH/2});
  let best={q:-1};
  for(let a=-8;a<=8;a++)for(let b=-8;b<=8;b++){
    const cx=c0[0]+(a*v1[0]+b*v2[0])/2,cy=c0[1]+(a*v1[1]+b*v2[1])/2;
    if(Math.hypot(cx-E.x,cy-E.y)>1.2*Math.hypot(v1[0],v1[1]))continue;
    let hit=0,tot=0;
    const inR=pts.filter(([x,y])=>Math.hypot(x-cx,y-cy)<=110),st=Math.max(1,Math.floor(inR.length/400));
    for(let i=0;i<inR.length;i+=st){const [x,y]=inR[i];tot++;if(near(2*cx-x,2*cy-y)<=TOL)hit++;}
    if(tot>=40&&hit/tot>best.q)best={q:hit/tot,n:tot,a,b,cx,cy};
  }
  let mir=null,mirT=null,axes=null;
  const fam=g.split('_')[0];
  if(fam==='pm'||fam==='cm'){
    const [u,v]=outerCorners,direction=Math.atan2(v.y-u.y,v.x-u.x)*180/Math.PI,k=Number(g.split('_')[1].slice(1));
    const th=(((Math.round(direction)-k)%180+180)%180)*Math.PI/180,cx2=Math.cos(2*th),sx=Math.sin(2*th),nx=-Math.sin(th),ny=Math.cos(th);
    let bm={q:-1};
    for(let t=-250;t<=250;t+=0.5){
      const ex=E.x+nx*t,ey=E.y+ny*t;
      const inR=pts.filter(([x,y])=>Math.hypot(x-ex,y-ey)<=110),st=Math.max(1,Math.floor(inR.length/300));let hit=0,tot=0;
      for(let i=0;i<inR.length;i+=st){const [x,y]=inR[i];tot++;const rx=ex+cx2*(x-ex)+sx*(y-ey),ry=ey+sx*(x-ex)-cx2*(y-ey);if(near(rx,ry)<=TOL)hit++;}
      if(tot>=40&&hit/tot>bm.q)bm={q:hit/tot,t};
      if(tot>=40&&hit/tot>=0.995)(axes=axes||[]).push(t);
    }
    mir=bm.q;mirT=axes&&axes.length?axes.reduce((a,b)=>Math.abs(b)<Math.abs(a)?b:a):null;
  }
  let ctrl=-1;
  if(best.cx!==undefined){const cx=best.cx+10,cy=best.cy;const inR=pts.filter(([x,y])=>Math.hypot(x-cx,y-cy)<=110),st=Math.max(1,Math.floor(inR.length/400));let hit=0,tot=0;
    for(let i=0;i<inR.length;i+=st){const [x,y]=inR[i];tot++;if(near(2*cx-x,2*cy-y)<=TOL)hit++;}ctrl=tot?hit/tot:-1;}
  return {spiegel:mir,spiegelAbstand:mirT,kontrolle10px:ctrl,variant:L.quarterResult.variant,exact:L.quarterResult.variant===g,stage:L.quarterResult.stage,quote:best.q,n:best.n,segs:segs.length};
}+')('+JSON.stringify(g)+','+n+','+free+','+TOL+')');
try{
  await tab.send('Network.enable');await tab.send('Network.setCacheDisabled',{cacheDisabled:true});
  await tab.send('Page.navigate',{url:URL_});await waitReady(x=>tab.evaluate(x));await tab.evaluate(workerShim);
  const fam=await tab.evaluate('Truchet.triangleFamilies');
  const ids=Object.entries(fam).flatMap(([g,ds])=>ds.map(d=>d?g+'_'+d:g));
  const OLD=['p1','p2','pmm_a0','pmm_b30','pmm_a60','pmg_a0','pmg_b30','pmg_a60','pmg_b90','pmg_a120','pmg_b150','pgg_a0','pgg_b30','pgg_a60','cmm_a0','cmm_b30','cmm_a60','p6','p6m'];
  const NEW=ids.filter(i=>!OLD.includes(i)||i==='p1_u');
  const list=process.env.ONLY?process.env.ONLY.split(','):[...NEW,...(process.env.CTRL||'p2,pmm_a0,p6').split(',')];
  const rows=[];
  for(const g of list){
    if(OLD.includes(g)&&g!=='p1'){await tab.send('Page.navigate',{url:URL_});await waitReady(x=>tab.evaluate(x));await tab.evaluate(workerShim);}
    const w={sym:'none',...(fx.groups[g]||old[g]||FALL)},own=!!(fx.groups[g]||old[g]);
    if(g.startsWith('p3')&&g!=='p3m1'&&false){}
    if(g==='p3'||g.startsWith('p3m1')||g.startsWith('p31m')||g==='p6'||g==='p6m')await drehling();else await motif(w.edges,w.sym);
    let r;
    if(!own&&g!=='p3'){
      let seed=12345;const rnd=m=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed%m;};
      const rot=g.startsWith('p3m1')||g.startsWith('p31m');
      for(let t=0;t<60;t++){
        const e=[];for(let k=0;k<2+rnd(3);k++){const a=1+rnd(15),b=1+rnd(15);if(a!==b)e.push([a,b]);}
        await motif(e,rot?'rotation3':'none');
        r=await measure(g,1+rnd(2),true);
        if(!r.error){r.motifEdges=e;r.tries=t+1;break;}
      }
      if(r&&r.error)r.tries=60;
    }else if(OLD.includes(g)){
      for(const [n,f] of [[w.n,w.free],[1,false],[2,false],[1,true],[2,true]]){r=await measure(g,n,f);if(!r.error){r.cfg=n+(f?' frei':' fest');break;}}
    }else r=await measure(g,g==='p3'||g.startsWith('p3m1')||g.startsWith('p31m')?3:w.n,g==='p3'?false:(w.free!==undefined?w.free:true));
    if(process.env.SHOTDIR&&!r.error){const svg=await tab.evaluate('(()=>{const save=connections,f=showFaces;connections=[];showFaces=false;try{return generateSVGString();}finally{connections=save;showFaces=f;}})()');fs.writeFileSync(process.env.SHOTDIR+'/'+g+'.svg',svg);}
    rows.push({id:g,motif:g==='p3'?'drehling':own?'zeuge':'fallback',...r});
    console.log(JSON.stringify(rows[rows.length-1]));
  }
  fs.writeFileSync(process.env.OUT||'/tmp/halbdreh.json',JSON.stringify(rows,null,1));
}finally{await tab.close();}
process.exit(0);
