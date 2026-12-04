// Aufruf mit separatem Test-Chrome: node tools/truchet/i-t3-browser.mjs PORT APP-PORT AUSGABE
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

const debuggerUrl=new URL('http://127.0.0.1:'+Number(process.argv[2]));
const origin='http://127.0.0.1:'+Number(process.argv[3]||18775);
import fs from 'node:fs';
import path from 'node:path';
const evidence=process.argv[4];
if(!evidence)throw Error('Ausgabeordner für lokale Rohdaten fehlt');
fs.mkdirSync(evidence,{recursive:true});
import {connect,workerShim} from './i-t4-cdp.mjs';
const {send,evaluate,close}=await connect(debuggerUrl);
function extract(svg,x,y,side){
  const primitives=[];
  function append(color,points){
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    if(Math.max(...xs)<x || Math.min(...xs)>x+side || Math.max(...ys)<y || Math.min(...ys)>y+side)return;
    primitives.push([color,points.map(p=>[p[0]-x,p[1]-y])]);
  }
  for(const m of svg.matchAll(/<polygon points="([^"]+)" fill="([^"]+)"[^>]*\/>/g))
    append(m[2],m[1].split(' ').map(p=>p.split(',').map(Number)));
  for(const m of svg.matchAll(/<path d="M ([-\d.]+) ([-\d.]+) L ([-\d.]+) ([-\d.]+)" \/>/g))
    append(null,[[+m[1],+m[2]],[+m[3],+m[4]]]);
  if(!primitives.length)throw Error('Leerer SVG-Ausschnitt');
  return primitives;
}
function capture(){
  const state=Truchet.state;
  if(state.error)return {status:state.error};
  const layer=state.layer,[o,r]=layer.outerCorners,side=r.x-o.x;
  const total=extract(generateSVGString(),o.x,o.y,side);
  const saved=connections,faces=showFaces;
  try{
    connections=[];showFaces=false;
    const contribution=extract(generateSVGString(),o.x,o.y,side);
    return {status:'ok',display:layer.quarterResult.variant,ops:layer.trailOps,side,total,contribution};
  }finally{connections=saved;showFaces=faces;}
}
try{
 await send('Network.enable');await send('Network.setBlockedURLs',{urls:['*://bachmann-paulsen.de/fonts/*']});
 await send('Emulation.setDeviceMetricsOverride',{width:1200,height:940,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:origin+'/index.html?mode=advanced&lang=de&v=2&shape=square&ordnung=3&lage=1&group=4%2A&lines=21a'});
 for(let i=0;i<180;i++){await delay(60);if(await evaluate('!!window.layerApi && !!document.querySelector(".lt-truchet")'))break;}
 await evaluate(workerShim);
 const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/i-t4-square-drehling.json',import.meta.url)));
 await evaluate(`Truchet.configure({enabled:false});projectGridSpec(${JSON.stringify(fixture.meta.grid)});rebuildGrid('square');resizeBase(5);window.symmetryUi.setCategory('drehling');symmetryMode=${JSON.stringify(fixture.meta.symmetryMode)};showFaces=true;showNodes=false;lineStyle.visible=true;markerHidden=true;baseAutoFill=false;
 connections=${JSON.stringify(fixture.geometry.edges)};faceAssignmentsFor('base').clear();for(const a of ${JSON.stringify(fixture.meta.faceColoring.base)})setFaceAssignment(faceAssignmentsFor('base'),a.trail,a);window.sessionUi.shapeAndInputs();redraw();`);
 const name='quadrat-drehling';
   await evaluate('globalThis.extract='+extract.toString());
   for(const size of [2,4])for(const free of [false,true])for(const seed of [5,17,31]){
    let records=[];
    for(const variant of await evaluate('Truchet.squareGroups')){
     await evaluate('(async()=>{Truchet.configure('+JSON.stringify({enabled:true,quarterOnSquare:true,quarterSize:size,free,seed,group:variant})+');await window.__settle();redraw()})()');
     const record=await evaluate('('+capture.toString()+')()');
     records.push(JSON.stringify({motif:'farbe',size,free,seed,variant,...record}));
    }
    fs.writeFileSync(path.join(evidence,name+'-'+[size,free,seed].join('-')+'.jsonl'),records.join('\n')+'\n');
   }

}finally{await close();}
