// Vom echten SVG-Writer gezeichnete Linien und gefärbte Polygone. Basis und Ergebnis bleiben getrennt messbar.
import fs from 'node:fs';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {connect,workerShim} from './i-t4-cdp.mjs';
const [port,app,folder,sizeArg='5',series='kern']=process.argv.slice(2);
fs.mkdirSync(folder,{recursive:true});
const tab=await connect(new URL('http://127.0.0.1:'+port));
async function check(patch){
  Truchet.configure(patch);await window.__settle();
  const s=Truchet.state;
  if(s.error)return {status:s.error};
  const l=s.layer,r=l.quarterResult;
  const content=()=>generateSVGString();
  const total=content(),save=connections,faces=showFaces;
  try{
    connections=[];showFaces=false;
    return {status:'ok',group:r.variant,stage:r.stage,anchor:r.anchor,offset:r.offset,places:r.places,
      corners:outerCorners,layerCorners:l.outerCorners,shift:[l.offsetX,l.offsetY],center:centroid,total,layer:content()};
  }finally{connections=save;showFaces=faces;}
}
try{
  await tab.send('Network.enable');await tab.send('Network.setCacheDisabled',{cacheDisabled:true});
  for(const motif of !series.startsWith('kern')?['kanten']:['drehling','frei','schraeg','asymmetrisch']){
    await tab.send('Page.navigate',{url:'http://127.0.0.1:'+app+'/index.html?mode=advanced&v=2&shape=triangle&ordnung=10&lage=1'});
    for(let i=0;i<200;i++){await new Promise(r=>setTimeout(r,60));if(await tab.evaluate('!!window.layerApi'))break;}
    await tab.evaluate(workerShim);
    const f=JSON.parse(fs.readFileSync(new URL('./fixtures/i-t4-triangle-'+(motif==='drehling'?'drehling':'frei')+'.json',import.meta.url)));
    let edges=f.geometry.edges;
    if(motif==='schraeg')edges=[[5,18],[14,45]];
    if(motif==='asymmetrisch')edges=[[5,11],[11,18],[18,5]];
    await tab.evaluate('Truchet.configure({enabled:false});projectGridSpec('+JSON.stringify(f.meta.grid)+');rebuildGrid("triangle");resizeBase('+Number(sizeArg)+');window.symmetryUi.setCategory('+JSON.stringify(motif==='drehling'?'drehling':'none')+');symmetryMode='+JSON.stringify(motif==='drehling'?'rotation3':'none')+';connections='+JSON.stringify(edges)+';faceAssignmentsFor("base").clear();for(const a of '+JSON.stringify(['drehling','frei'].includes(motif)?f.meta.faceColoring.base:[])+')setFaceAssignment(faceAssignmentsFor("base"),a.trail,a);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;redraw();');
    if(motif==='kanten')await tab.evaluate(`(()=>{
      const [a,b,c]=outerCorners,mid=(p,q)=>({x:(p.x+q.x)/2,y:(p.y+q.y)/2});
      const ids=[a,b,c,mid(a,b),mid(b,c),mid(c,a)].map(p=>nodes.find(q=>Math.hypot(p.x-q.x,p.y-q.y)<1e-6).id);
      connections=[[0,1],[1,2],[2,0],[3,4],[4,5],[5,3]].map(e=>e.map(i=>ids[i]));
      symmetryMode='none';faceAssignmentsFor('base').clear();redraw();
    })()`);
    for(const n of series==='groessen'?[3,4,6,8]:[1,2])for(const free of series==='groessen'?[true]:[false,true])for(const g of series.endsWith('2b')?['p2','pgg_a0','pgg_b30','pgg_a60','cmm_a0','cmm_b30','cmm_a60','pmg_a0','pmg_b30','pmg_a60','pmg_b90','pmg_a120','pmg_b150']:['p1','pmm_a0','pmm_b30','pmm_a60','p6','p6m'])for(const seed of series==='groessen'?[5]:[5,17,31]){
      const row=await tab.evaluate('('+check+')('+JSON.stringify({enabled:true,quarterOnSquare:true,group:g,triangleSize:n,free,seed})+')');
      for(const field of ['total','layer'])if(row[field]){
        const bytes=row[field],id=createHash('sha256').update(bytes).digest('hex');
        const dest=path.join(folder,id+'.svg.gz');if(!fs.existsSync(dest))fs.writeFileSync(dest,gzipSync(bytes));row[field]=id;
      }
      fs.appendFileSync(path.join(folder,series+'-'+sizeArg+'.jsonl'),JSON.stringify({motif,n,free,g,seed,...row})+'\n');
    }
  }
}finally{await tab.close();}
