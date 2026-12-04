// SVG-Primitiven der zentralen Masche. Frühere Fälle dürfen beim Wiederanlauf stehen bleiben.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {connect,workerShim} from './i-t4-cdp.mjs';

const [port,appPort,folder,motif,serie='kern']=process.argv.slice(2);
const samples={lage1:[4,1,'43e,97e,98i,99c'],lage2:[2,2,'65a,75l,77c'],'hex-drehling':[10,1,'21a'],'hex-frei':[10,1,'21a']};
const [ord,lage,lines]=samples[motif];
const tab=await connect(new URL('http://127.0.0.1:'+port));
const file=path.join(folder,motif+'-'+serie+'.jsonl'),svgs=path.join(folder,'svg');
fs.mkdirSync(svgs,{recursive:true});
const done=new Set(fs.existsSync(file)?fs.readFileSync(file,'utf8').trim().split('\n').filter(Boolean).map(l=>JSON.parse(l).key):[]);
async function sample(patch) {
  Truchet.configure(patch);await window.__settle();redraw();
  const s=Truchet.state;
  if(s.error)return {status:s.error};
  const l=s.layer,r=l.quarterResult;
  if(!r.stage)throw Error('Unerwarteter Compilerstand');
  const C=[canvasW/2,canvasH/2],basis=outerCorners.slice(0,2).map(p=>[p.x-C[0],p.y-C[1]]);
  if(Math.hypot(C[0]-centroid.x,C[1]-centroid.y)>1e-8)throw Error('Canvasmitte');
  const xs=l.outerCorners.map(p=>p.x),ys=l.outerCorners.map(p=>p.y);
  const x0=Math.min(...xs)-.03,x1=Math.max(...xs)+.03,y0=Math.min(...ys)-.03,y1=Math.max(...ys)+.03;
  function geometry(){
    const svg=generateSVGString(),items=[];
    function append(col,pts){
      if(pts.every(p=>p[0]<x0)||pts.every(p=>p[0]>x1)||pts.every(p=>p[1]<y0)||pts.every(p=>p[1]>y1))return;
      items.push([col,pts]);
    }
    for(const m of svg.matchAll(/<polygon points="([^"]+)" fill="([^"]+)"[^>]*\/>/g))
      append(m[2],m[1].split(' ').map(p=>p.split(',').map(Number)));
    for(const m of svg.matchAll(/<path d="M ([-.\d]+) ([-.\d]+) L ([-.\d]+) ([-.\d]+)" \/>/g))
      append(null,[[+m[1],+m[2]],[+m[3],+m[4]]]);
    return items;
  }
  const total=geometry(),saved=connections,f=showFaces;
  try {
    connections=[];showFaces=false;
    const contribution=geometry();
    return {status:'ok',display:r.variant,stage:r.stage,anchor:r.anchor,offset:r.offset,shiftedExact:r.shiftedExact,
      tooltip:document.getElementById('truchet-choices').title,basis,C,total,contribution};
  }finally{connections=saved;showFaces=f;}
}
try{
 await tab.send('Network.enable');await tab.send('Network.setCacheDisabled',{cacheDisabled:true});
 await tab.send('Network.setBypassServiceWorker',{bypass:true});await tab.send('Network.setBlockedURLs',{urls:['*://bachmann-paulsen.de/fonts/*']});
 await tab.send('Emulation.setDeviceMetricsOverride',{width:1200,height:940,deviceScaleFactor:1,mobile:false});
 await tab.send('Page.navigate',{url:'http://127.0.0.1:'+appPort+'/index.html?mode=advanced&lang=de&v=2&shape=hex&ordnung='+ord+'&lage='+lage+'&group=6%2A&lines='+lines});
 for(let i=0;i<200;i++){await new Promise(r=>setTimeout(r,60));if(await tab.evaluate('!!window.layerApi && !!document.querySelector(".lt-truchet")'))break;}
 await tab.evaluate(workerShim);
 if(motif.startsWith('hex-')){
   const f=JSON.parse(fs.readFileSync(new URL('./fixtures/i-t4-'+motif+'.json',import.meta.url)));
   await tab.evaluate('projectGridSpec('+JSON.stringify(f.meta.grid)+');rebuildGrid("hex");window.symmetryUi.setCategory('+JSON.stringify(motif==='hex-frei'?'none':'drehling')+');symmetryMode='+JSON.stringify(f.meta.symmetryMode)+';connections='+JSON.stringify(f.geometry.edges)+';faceAssignmentsFor("base").clear();for(const a of '+JSON.stringify(f.meta.faceColoring.base)+')setFaceAssignment(faceAssignmentsFor("base"),a.trail,a);');
 }
 await tab.evaluate('Truchet.configure({enabled:false});resizeBase(5);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;redraw();window.hexSample='+sample.toString());
 const ids=await tab.evaluate("Object.entries(Truchet.hexFamilies).flatMap(([g,ds])=>ds.map(d=>d?g+'_'+d:g))");
 if(ids.length!==42)throw Error('Hex-Katalog');
 for(const n of serie==='kern'?[1,2]:[3,4])for(const free of serie==='kern'?[false,true]:[false])for(const g of ids)for(const seed of serie==='kern'?[5,17,31]:[5]){
   const key=[n,free,g,seed].join();if(done.has(key))continue;
   const row=await tab.evaluate('hexSample('+JSON.stringify({enabled:true,quarterOnSquare:true,group:g,hexSize:n,seed,free})+')');
   for(const k of ['total','contribution'])if(row[k]){
     const data=JSON.stringify(row[k]),id=createHash('sha256').update(data).digest('hex');
     const dest=path.join(svgs,id+'.gz');if(!fs.existsSync(dest))fs.writeFileSync(dest,gzipSync(data));
     row[k]=id;
   }
   fs.appendFileSync(file,JSON.stringify({key,motif,n,free,g,seed,...row})+'\n');
 }
}finally{await tab.close();}
