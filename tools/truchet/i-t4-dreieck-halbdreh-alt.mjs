// Bytegleichheit der alten Ids (Zeugen 2b + p1): Hash des ganzen SVG je Konfiguration. node ... DEBUGPORT APPPORT AUS.json
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {connect,workerShim,waitReady} from './i-t4-cdp.mjs';
const [port,app,out]=process.argv.slice(2);
const f=JSON.parse(fs.readFileSync(new URL('./fixtures/i-t4-triangle-2b-zeugen.json',import.meta.url)));
const tab=await connect(new URL('http://127.0.0.1:'+port));
const rows={};
try{
  await tab.send('Network.enable');await tab.send('Network.setCacheDisabled',{cacheDisabled:true});
  await tab.send('Page.navigate',{url:'http://127.0.0.1:'+app+'/index.html?mode=advanced&v=2&shape=triangle&ordnung='+f.ordnung+'&lage='+f.lage});
  await waitReady(x=>tab.evaluate(x));await tab.evaluate(workerShim);
  const list=[['p1',{edges:[[5,4],[1,2]]}],...Object.entries(f.groups)];
  for(const [g,w] of list){
    await tab.evaluate('Truchet.configure({enabled:false});resizeBase('+f.baseSize+');window.symmetryUi.setCategory("none");showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;faceAssignmentsFor("base").clear();connections='+JSON.stringify(w.edges)+';symmetryMode="none";redraw();0');
    for(const n of [1,2])for(const free of [false,true]){
      const r=await tab.evaluate('(()=>{Truchet.configure({enabled:true,quarterOnSquare:true,group:'+JSON.stringify(g)+',triangleSize:'+n+',free:'+free+',seed:5});const s=Truchet.state;if(s.error)return "E:"+s.error;return s.layer.quarterResult.variant+":"+generateSVGString();})()');
      rows[g+'|'+n+'|'+free]=r.startsWith('E:')?r:r.split(':')[0]+':'+createHash('sha256').update(r).digest('hex').slice(0,16);
    }
  }
  // p6 und p6m: Drehling-Motiv (Halbdrehung gehört zur Gruppe)
  const dre=JSON.parse(fs.readFileSync(new URL('./fixtures/i-t4-triangle-drehling.json',import.meta.url)));
  for(const g of ['p6','p6m']){
    await tab.evaluate('Truchet.configure({enabled:false});projectGridSpec('+JSON.stringify(dre.meta.grid)+');rebuildGrid("triangle");resizeBase(5);window.symmetryUi.setCategory("drehling");symmetryMode="rotation3";connections='+JSON.stringify(dre.geometry.edges)+';faceAssignmentsFor("base").clear();for(const a of '+JSON.stringify(dre.meta.faceColoring.base)+')setFaceAssignment(faceAssignmentsFor("base"),a.trail,a);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;redraw();0');
    for(const n of [1,2,3])for(const free of [false,true]){
      const r=await tab.evaluate('(()=>{Truchet.configure({enabled:true,quarterOnSquare:true,group:'+JSON.stringify(g)+',triangleSize:'+n+',free:'+free+',seed:5});const s=Truchet.state;if(s.error)return "E:"+s.error;return s.layer.quarterResult.variant+":"+generateSVGString();})()');
      rows[g+'|'+n+'|'+free]=r.startsWith('E:')?r:r.split(':')[0]+':'+createHash('sha256').update(r).digest('hex').slice(0,16);
    }
  }
  fs.writeFileSync(out,JSON.stringify(rows,null,1));
}finally{await tab.close();}
process.exit(0);
