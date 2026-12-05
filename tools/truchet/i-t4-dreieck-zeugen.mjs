// I-T4 2b: Zufallsmotive, die je eine neue Dreieck-Gruppe exakt erreichen (fixtures/i-t4-triangle-2b-zeugen.json).
// Aufruf: node i-t4-dreieck-zeugen.mjs DEBUG-PORT APP-PORT AUSGABEORDNER
// Ausgabe wie die Dreieck-Matrix (SVG je Fall als .svg.gz, Zeilen in zeugen2b.jsonl), lesbar vom Detektor i-t4-dreieck-detektor.py.
import fs from 'node:fs';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {connect} from './i-t4-cdp.mjs';
const [port,app,folder]=process.argv.slice(2);
fs.mkdirSync(folder,{recursive:true});
const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/i-t4-triangle-2b-zeugen.json',import.meta.url)));
const tab=await connect(new URL('http://127.0.0.1:'+port));
function check(patch){
  Truchet.configure(patch);
  const s=Truchet.state;
  if(s.error)return {status:s.error};
  const l=s.layer,r=l.quarterResult;
  const content=()=>generateSVGString();
  const total=content(),save=connections,faces=showFaces;
  try{
    connections=[];showFaces=false;
    return {status:'ok',group:r.variant,stage:r.stage,anchor:r.anchor,offset:r.offset,places:r.places,
      corners:outerCorners,layerCorners:l.outerCorners,shift:[l.offsetX,l.offsetY],center:centroid,
      view:(Truchet.appliedViewShift()||null),total,layer:content()};
  }finally{connections=save;showFaces=faces;}
}
try{
  await tab.send('Network.enable');await tab.send('Network.setCacheDisabled',{cacheDisabled:true});
  await tab.send('Page.navigate',{url:'http://127.0.0.1:'+app+'/index.html?mode=advanced&v=2&shape=triangle&ordnung='+fixture.ordnung+'&lage='+fixture.lage});
  for(let i=0;i<200;i++){await new Promise(r=>setTimeout(r,60));if(await tab.evaluate('!!window.layerApi'))break;}
  const file=path.join(folder,'zeugen2b.jsonl');fs.writeFileSync(file,'');
  for(const [g,w] of Object.entries(fixture.groups)){
    await tab.evaluate('Truchet.configure({enabled:false});resizeBase('+fixture.baseSize+');window.symmetryUi.setCategory("none");showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;faceAssignmentsFor("base").clear();connections='+JSON.stringify(w.edges)+';symmetryMode="none";redraw();0');
    for(const n of [1,2])for(const free of [false,true])for(const seed of [5,17,31]){
      const row=await tab.evaluate('('+check+')('+JSON.stringify({enabled:true,quarterOnSquare:true,group:g,triangleSize:n,free,seed})+')');
      for(const field of ['total','layer'])if(row[field]){
        const bytes=row[field],id=createHash('sha256').update(bytes).digest('hex');
        const dest=path.join(folder,id+'.svg.gz');if(!fs.existsSync(dest))fs.writeFileSync(dest,gzipSync(bytes));row[field]=id;
      }
      fs.appendFileSync(file,JSON.stringify({motif:'zeugen-'+g,n,free,g,seed,...row})+'\n');
    }
  }
}finally{await tab.close();}
