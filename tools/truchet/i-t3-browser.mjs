// Aufruf mit separatem Test-Chrome: node tools/truchet/i-t3-browser.mjs PORT APP-PORT AUSGABE
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

const debuggerUrl=new URL('http://127.0.0.1:'+Number(process.argv[2]));
const origin='http://127.0.0.1:'+Number(process.argv[3]||18775);
import fs from 'node:fs';
import path from 'node:path';
import {workerShim} from './i-t4-cdp.mjs';
const evidence=process.argv[4];
if(!evidence)throw Error('Ausgabeordner für lokale Rohdaten fehlt');
fs.mkdirSync(evidence,{recursive:true});
const tab = await (await fetch(new URL('/json/new?about:blank', debuggerUrl), {method:'PUT'})).json();
const socket = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((resolve,reject) => { socket.onopen = resolve; socket.onerror = reject; });
const pending = new Map();
let sequence = 0;
socket.onmessage = ({data}) => {
  const {id,result,error} = JSON.parse(data);
  if (!pending.has(id)) return;
  const {resolve,reject} = pending.get(id);
  pending.delete(id);
  if (error) reject(Error(error.message)); else resolve(result);
};
function send(method,params = {}) {
  const id = ++sequence;
  return new Promise((resolve,reject) => {
    pending.set(id,{resolve,reject});
    socket.send(JSON.stringify({id,method,params}));
  });
}
async function evaluate(expression) {
  const {result,exceptionDetails} = await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  if (exceptionDetails) throw Error(exceptionDetails.exception?.description || exceptionDetails.text);
  return result.value;
}
const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/Abgelehntes_Motiv.json',import.meta.url)));
const dir='tools/truchet/nachweise/i-t3';
fs.mkdirSync(dir,{recursive:true});

async function loadMotif(motif){
  await send('Storage.clearDataForOrigin',{origin,storageTypes:'all'});
  await send('Page.navigate',{url:'about:blank'});await delay(60);
  const order=motif==='raute'?2:4,token=order===2?'22d':'65k';
  await send('Page.navigate',{url:origin+'/index.html?mode=advanced&lang=de&v=2&shape=square&ordnung='+order+'&lage=1&group=4%2A&lines='+token});
  for(let i=0;i<150;i++){await delay(50);if(await evaluate('!!window.layerApi && !!document.querySelector(".lt-truchet")'))break;}
  await evaluate(workerShim);
  await evaluate("Truchet.configure({enabled:false});resizeBase(5);showNodes=false;showFaces=true;markerHidden=true;baseAutoFill=false;lineStyle.visible=true;");
  if(motif==='65k'){
    await evaluate('connections='+JSON.stringify(fixture.geometry.edges)+';symmetryMode='+JSON.stringify(fixture.meta.symmetryMode)+';');
    await evaluate('for(const a of '+JSON.stringify(fixture.meta.faceColoring.base)+')setFaceAssignment(faceAssignmentsFor("base"),a.trail,a);');
  }
  if(!['raute','65k'].includes(motif)){
    await evaluate("projectGridSpec({shape:'square',ordnung:8,lage:1});rebuildGrid('square');window.sessionUi.shapeAndInputs();window.symmetryUi.setCategory('none');");
    const paths={frei:[[11,29],[29,12],[12,11]],farbe:[[1,37],[37,41],[41,5],[5,1],[1,41]],
      achse:[[13,31],[31,20],[20,13]],achteck:[[19,55],[55,75],[75,79],[79,63],[63,27],[27,7],[7,3],[3,19]]};
    await evaluate('connections='+JSON.stringify(paths[motif])+';redraw();');
    if(motif==='farbe')await evaluate(`(()=>{const store=faceAssignmentsFor('base'),f=computeCellFaces(connections,nodes,store),keys=computeFaceTrailKeys(f,sheetGroupElements(nodes));if(new Set(keys).size!==2)throw Error('Zwei unabhängige Farbfelder erwartet');keys.forEach((key,i)=>setFaceAssignment(store,key,{hue:1,s:.2,w:.2,rule:null,params:null,displayColor:i?[20,50,215]:[200,30,40]}));})()`);
  }
  await evaluate('window.sessionUi.shapeAndInputs();redraw();');
}

// SVG-Elemente der zentralen Periode samt über die Zellgrenze reichenden Elementen.
// Der exportierte Rahmen und die Bedienknoten sind keine Bestandteile der Kachelung.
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
  await send('Network.enable');
  await send('Network.setBlockedURLs',{urls:['*://bachmann-paulsen.de/fonts/*']});
  await send('Network.setCacheDisabled',{cacheDisabled:true});
  await send('Emulation.setDeviceMetricsOverride',{width:1200,height:940,deviceScaleFactor:1,mobile:false});
  console.log((await send('Browser.getVersion')).product);
  for(const motif of ['raute','65k','frei','farbe','achse','achteck']){
    await loadMotif(motif);
    const variants=await evaluate('Truchet.squareGroups');
    await evaluate('globalThis.extract='+extract.toString());
    await evaluate('(async()=>{Truchet.configure({enabled:true,quarterOnSquare:true,quarterSize:2,seed:5,group:"p1"});await window.__settle();redraw()})()');
    const states=await evaluate("(Truchet.state.problem?Truchet.state.problem.states:[]).map(s=>({turns:s.turns,sides:s.sides,corners:[...s.corners]}))");
    fs.writeFileSync(path.join(evidence,motif+'-states.json'),JSON.stringify(states));
    if(['achse','achteck'].includes(motif))continue;
    const screenshots=new Set();
    for(const size of [2,4,8])for(const free of [false,true])for(const seed of [5,17,31]){
      const file=path.join(evidence,[motif,size,free,seed].join('-')+'.jsonl');
      if(fs.existsSync(file)&&fs.readFileSync(file,'utf8').trim().split('\n').length===28)continue;
      fs.writeFileSync(file,'');
      for(const variant of variants){
        const patch={group:variant,quarterSize:size,free,seed};
        await evaluate('(async()=>{Truchet.configure('+JSON.stringify(patch)+');await window.__settle();redraw()})()');
        const record=await evaluate('('+capture.toString()+')()');
        if(!free&&['raute','65k'].includes(motif)&&!screenshots.has(variant)&&(record.status==='ok'||(size===8&&seed===31))){
          const shot=(await send('Page.captureScreenshot',{format:'png'})).data;
          fs.writeFileSync(path.join(dir,motif+'-'+variant+'.png'),Buffer.from(shot,'base64'));
          screenshots.add(variant);record.screenshot=true;
        }
        fs.appendFileSync(file,JSON.stringify({motif,size,free,seed,variant,...record})+'\n');
      }
      console.log(motif,size,free,seed);
    }
  }
}finally{socket.close();await fetch(new URL('/json/close/'+tab.id,debuggerUrl));}
