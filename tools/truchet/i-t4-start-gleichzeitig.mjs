// Seitenstart mit vielen gleichzeitigen Tabs (Befund "reading 'x'"): fängt Fehler samt Stack, zählt fehlgeschlagene Ladevorgänge.
// Aufruf: [READY=1] node i-t4-start-gleichzeitig.mjs DEBUG-PORT APP-PORT [RUNDEN=6] [TABS=7]
import fs from 'node:fs';
import {readyExpression} from './i-t4-cdp.mjs';
const READY=process.env.READY==='1';
const [dbg,appPort,rounds='6',tabsN='7']=process.argv.slice(2);
const W=new URL('./fixtures/',import.meta.url).pathname;
const hexSrc=fs.readFileSync(new URL('./i-t4-hex-matrix.mjs',import.meta.url),'utf8');
const sample=hexSrc.slice(hexSrc.indexOf('function sample(patch)'),hexSrc.indexOf('try{\n await tab.send'));
const samples={lage1:[4,1,'43e,97e,98i,99c'],lage2:[2,2,'65a,75l,77c'],'hex-drehling':[10,1,'21a'],'hex-frei':[10,1,'21a']};
async function open(){
  const tab=await (await fetch(`http://127.0.0.1:${dbg}/json/new?about:blank`,{method:'PUT'})).json();
  const ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
  const pend=new Map();let id=0;const events=[];
  ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.id&&pend.has(m.id)){const {res,rej}=pend.get(m.id);pend.delete(m.id);m.error?rej(Error(m.error.message)):res(m.result)}else if(m.method)events.push(m)};
  const send=(method,params={})=>new Promise((res,rej)=>{const i=++id;pend.set(i,{res,rej});ws.send(JSON.stringify({id:i,method,params}))});
  const evaluate=async x=>{const {result,exceptionDetails}=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});if(exceptionDetails)throw Error(exceptionDetails.exception?.description||exceptionDetails.text);return result.value};
  return {send,evaluate,events,ws,close:async()=>{ws.close();await fetch(`http://127.0.0.1:${dbg}/json/close/${tab.id}`)},onpause:null,setPause(f){ws.addEventListener('message',({data})=>{const m=JSON.parse(data);if(m.method==='Debugger.paused')f(m.params,send)})}};
}
async function run(motif,round){
  const [ord,lage,lines]=samples[motif];const tab=await open();const found=[];
  try{
    await tab.send('Network.enable');await tab.send('Network.setCacheDisabled',{cacheDisabled:true});
    await tab.send('Network.setBlockedURLs',{urls:['*://bachmann-paulsen.de/fonts/*']});
    await tab.send('Emulation.setDeviceMetricsOverride',{width:1200,height:940,deviceScaleFactor:1,mobile:false});
    await tab.send('Page.enable');await tab.send('Debugger.enable');await tab.send('Debugger.setPauseOnExceptions',{state:'all'});
    tab.setPause(async(p,send)=>{const d=p.data?.description||'';if(/reading 'x'/.test(d))found.push({stack:d,frames:p.callFrames.slice(0,6).map(f=>f.functionName+' '+(f.url.split('/').slice(-2).join('/'))+':'+(f.location.lineNumber+1))});await send('Debugger.resume');});
    await tab.send('Page.navigate',{url:`http://127.0.0.1:${appPort}/index.html?mode=advanced&lang=de&v=2&shape=hex&ordnung=${ord}&lage=${lage}&group=6%2A&lines=${lines}`});
    if(READY){let good=0,i=0;for(;i<500&&good<2;i++){const ok=await tab.evaluate(readyExpression).catch(()=>false);good=ok?good+1:0;await new Promise(r=>setTimeout(r,60));}if(good<2){const fails=tab.events.filter(e=>e.method==='Network.loadingFailed').map(e=>e.params.errorText+' '+(e.params.canceled?'canceled':''));return {motif,round,st:['NOTREADY'],found,failed:fails.slice(0,5),nfail:fails.length};}}else for(let i=0;i<200;i++){await new Promise(r=>setTimeout(r,60));if(await tab.evaluate('!!window.layerApi && !!document.querySelector(".lt-truchet")').catch(()=>false))break;}
    if(motif.startsWith('hex-')){
      const f=JSON.parse(fs.readFileSync(W+'i-t4-'+motif+'.json'));
      await tab.evaluate('projectGridSpec('+JSON.stringify(f.meta.grid)+');rebuildGrid("hex");window.symmetryUi.setCategory('+JSON.stringify(motif==='hex-frei'?'none':'drehling')+');symmetryMode='+JSON.stringify(f.meta.symmetryMode)+';connections='+JSON.stringify(f.geometry.edges)+';faceAssignmentsFor("base").clear();for(const a of '+JSON.stringify(f.meta.faceColoring.base)+')setFaceAssignment(faceAssignmentsFor("base"),a.trail,a);');
    }
    await tab.evaluate('window.__settle=async()=>{};Truchet.configure({enabled:false});resizeBase(5);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;redraw();window.hexSample='+'async '+sample.toString().replace(/^function sample/,'function sample'));
    const st=[];
    for(const g of ['p1','p2','pm_a0','cm_a0']){
      const row=await tab.evaluate('hexSample('+JSON.stringify({enabled:true,quarterOnSquare:true,group:g,hexSize:1,seed:5,free:false})+')').catch(e=>({status:'THROW '+String(e).slice(0,120)}));
      st.push(row.status);
    }
    const navs=tab.events.filter(e=>e.method==='Page.frameNavigated'&&!e.params.frame.parentId).map(e=>e.params.frame.url.replace(/^http:\/\/127.0.0.1:\d+/,'').slice(0,90));const lf=tab.events.filter(e=>e.method==='Network.loadingFailed').length,bad=tab.events.filter(e=>e.method==='Network.responseReceived'&&e.params.response.status>=400).length;return {motif,round,st,found,lf,bad,navs:navs.length>1?navs:undefined};
  }catch(e){const navs=tab.events.filter(e=>e.method==='Page.frameNavigated'&&!e.params.frame.parentId).map(e=>e.params.frame.url.replace(/^http:\/\/127.0.0.1:\d+/,'').slice(0,90));return {motif,round,st:['SETUP '+String(e.message).slice(0,100)],found,navs};}finally{await tab.close();}
}
const motifs=Object.keys(samples),res=[];
for(let r=0;r<Number(rounds);r++){
  const jobs=[];for(let i=0;i<Number(tabsN);i++)jobs.push(run(['lage1','lage1','lage2','hex-drehling','hex-frei','lage1','lage2'][i%7],r));
  const out=await Promise.all(jobs);
  for(const o of out){const bad=o.st.some(s=>s!=='ok'&&!['composition','fixed','seam','limit'].includes(s));res.push(o);if(bad||o.found.length)console.log(JSON.stringify(o));}
  console.log('Runde',r,'fertig, auffällig:',out.filter(o=>o.st.some(s=>/reading|THROW/.test(s))||o.found.length).length);
}
