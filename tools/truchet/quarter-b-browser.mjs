// Nur mit einem separaten lokalen Test-Chrome ausführen. Dessen App-Speicher wird für die Vergleichsfälle geleert.
// node tools/truchet/quarter-b-browser.mjs <DevTools-Port> [App-Port]
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

const debuggerUrl=new URL('http://127.0.0.1:'+Number(process.argv[2]));
const origin='http://127.0.0.1:'+Number(process.argv[3]||18775);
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
const matrices=[[1,0,0,1],[0,-1,1,0],[-1,0,0,-1],[0,1,-1,0],[1,0,0,-1],[-1,0,0,1],[0,1,1,0],[0,-1,-1,0]];
async function sample(matrices){
  const l=Truchet.state.layer;
  const svg=generateSVGString(),url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
  const img=new Image(),c=document.createElement('canvas'),scale=4; c.height=canvasH*scale;c.width=canvasW*scale;
  const ctx=c.getContext('2d');img.src=url;await img.decode();ctx.drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);
  const x0=l.outerCorners[0].x,y0=l.outerCorners[0].y,n=Math.round((l.outerCorners[1].x-x0)*scale);
  const pix=ctx.getImageData(x0*scale,y0*scale,n,n).data;
  const mod=x=>(x%n+n)%n;
  const at=(x,y)=>(mod(y)*n+mod(x))*4;
  const stable=new Uint8Array(n*n);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const v=pix[at(x,y)];stable[y*n+x]=[[1,0],[-1,0],[0,1],[0,-1]].every(([dx,dy])=>Math.abs(pix[at(x+dx,y+dy)]-v)<=2);
  }
  const ops=[];
  for(const [k,[a,b,c,d]] of matrices.entries())for(let u=0;u<2;u++)for(let v=0;v<2;v++){
    let tested=0,bad=0;
    for(let i=0;i<n*n;i+=3){
      const x=i%n,y=Math.floor(i/n),j=at(Math.floor(a*(x+.5)+b*(y+.5))+u*n/2,Math.floor(c*(x+.5)+d*(y+.5))+v*n/2)/4;
      if(!stable[i]||!stable[j])continue;
      tested++;if(Math.abs(pix[i*4]-pix[j*4])>8)bad++;
    }
    ops.push({k,u,v,tested,bad});
  }
  return ops;
}
function classify(ops){
  const valid=ops.filter(o=>o.bad===0),linear=new Set(valid.map(o=>o.k)),rot=[...linear].filter(k=>k<4).length;
  if(linear.size===rot)return 'p'+rot;
  const mirrors=valid.filter(o=>o.k>=4);
  const pure=new Set(mirrors.filter(({k,u,v})=>{
    const [a,b,c,d]=matrices[k];return [u,u-2].some(x=>[v,v-2].some(y=>a*x+b*y===-x&&c*x+d*y===-y));
  }).map(o=>o.k));
  if(rot===4)return pure.size===4?'p4m':'p4g';
  const T=valid.filter(o=>o.k===0);const [a,b,c,d]=matrices[mirrors[0].k];
  const [x,y]=[[1,0],[0,1],[1,1],[1,-1]].find(([i,j])=>a*i+b*j===i&&c*i+d*j===j);
  const step=(x,y)=>T.some(o=>o.u===(x+2)%2&&o.v===(y+2)%2)?1:2;
  const centered=step(x,y)*step(-y,x)*(x*x+y*y)*T.length>4;
  return rot===1?(centered?'cm':pure.size?'pm':'pg'):(centered?'cmm':['pgg','pmg','pmm'][pure.size]);
}

try {
  await send('Emulation.setDeviceMetricsOverride',{width:1200,height:900,deviceScaleFactor:1,mobile:false});
  await send('Network.enable');
  await send('Network.setCacheDisabled',{cacheDisabled:true});
  for(const [motif,order,token] of [['65k',4,'65k'],['frei',4,'65k'],['raute',2,'22d']]){
    await send('Storage.clearDataForOrigin',{origin,storageTypes:'all'});
    await send('Page.navigate',{url:'about:blank'});
    await delay(100);
    const url=new URL('/index.html',origin);
    url.search=new URLSearchParams({mode:'advanced',lang:'de',v:2,shape:'square',ordnung:order,lage:1,group:'4*',lines:token,size:'4x4'});
    await send('Page.navigate',{url:url.href});
    for(let i=0;i<100;i++){
      await delay(75);
      if(await evaluate('!!window.layerApi && !!document.querySelector(".lt-truchet")'))break;
    }
    await evaluate("Truchet.configure({enabled:false});resizeBase(4);showNodes=false;showFaces=false;markerHidden=true;baseAutoFill=false;lineStyle.visible=true;");
    if(motif==='65k')await evaluate("resizeBase(5);window.symmetryUi.setCategory('spiegeling');connections=[[1,24]];");
    if(motif==='frei')await evaluate("projectGridSpec({shape:'square',ordnung:8,lage:1});rebuildGrid('square');window.symmetryUi.setCategory('none');connections=[[11,29],[29,12],[12,11]];");
    for(const free of motif==='65k'?[false,true]:[false])for(const group of ['p1','p4']){
      const config={enabled:true,quarterOnSquare:true,quarterSize:2,group,free,seed:5};
      const detected=await evaluate('Truchet.configure('+JSON.stringify(config)+');redraw();Truchet.state.error||Truchet.state.layer.quarterResult.detected');
      const ops=await evaluate('('+sample.toString()+')('+JSON.stringify(matrices)+')');
      const measured=classify(ops);
      assert.equal(measured,detected,[motif,free,group].join('/'));
      const expected=motif==='raute'?(group==='p4'?'p4g':'cm'):motif==='65k' && !free?(group==='p4'?'p4m':'pmm'):group;
      assert.equal(measured,expected);
      console.log(motif,free?'frei':'lückenlos',group,'→',measured);
    }
  }
} finally {
  socket.close();
  await fetch(new URL('/json/close/'+tab.id,debuggerUrl));
}
