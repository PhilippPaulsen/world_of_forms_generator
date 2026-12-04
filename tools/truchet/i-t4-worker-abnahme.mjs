// Echte Worker-Aufträge, DOM-Abbruch und synchroner Referenzlauf pro Stichprobe.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {connect} from './i-t4-cdp.mjs';
const [port,app,out]=process.argv.slice(2);
const tab=await connect(new URL('http://127.0.0.1:'+port));
async function exercise(shape){
  const hex=shape==='hex',base={enabled:true,quarterOnSquare:true,group:hex?'p6m':'p4',free:true,seed:5};
  const patchSize=n=>hex?{hexSize:n}:{quarterSize:n};
  const run=p=>{Truchet.configure(p);redraw();};
  const pause=ms=>new Promise(r=>setTimeout(r,ms));
  const settled=async()=>{
    const deadline=performance.now()+120000;
    while(Truchet.state?.phase && Truchet.state.phase!=='cancelled'){
      if(performance.now()>deadline)throw Error('Zeitlimit im Prüftab');
      await pause(16);
    }
  };
  const geometry=()=>({status:Truchet.state.error||'ok',variant:Truchet.state.layer?.quarterResult?.variant,svg:generateSVGString()});
  const picks=hex?[[1,'p6m'],[2,'pg_a0'],[4,'pg_a0']]:[[2,'p4'],[4,'pm_h']];
  const rows=[];
  for(const [n,group] of picks){
    run({enabled:false});run({...base,...patchSize(n),group});const ref=geometry();
    run({enabled:false});await pause(100);
    let previous=performance.now(),lag=0;
    const tasks=[];
    const observer=new PerformanceObserver(list=>tasks.push(...list.getEntries().map(e=>e.duration)));
    observer.observe({entryTypes:['longtask']});
    const clock=setInterval(()=>{const now=performance.now();lag=Math.max(lag,now-previous-16);previous=now;},16);
    run({...base,...patchSize(n),group,useWorker:true});await settled();await pause(50);clearInterval(clock);tasks.push(...observer.takeRecords().map(e=>e.duration));observer.disconnect();
    const w=geometry();
    if(Truchet.state.fallback || w.status!==ref.status || w.variant!==ref.variant || w.svg!==ref.svg)throw Error('Worker-Vergleich '+group+' '+n);
    rows.push({n,group,status:w.status,variant:w.variant,maxTimerLagMs:lag,maxLongTaskMs:tasks.length?Math.max(...tasks):null});
  }
  run({...base,...patchSize(hex?1:2)});await settled();
  const old=geometry().svg,oldLayer=Truchet.state.layer;
  run({group:hex?'pg_a0':'p1',...patchSize(hex?2:8),seed:17});
  const exporting=generateSVGString()===old;
  const snapshot=JSON.parse(serializeSession(buildSessionSnapshot(collectSessionState(window.symmetryUi,{buildSizes:true}),0)).text);
  const cancellable=!document.getElementById('truchet-cancel').hidden;
  document.getElementById('truchet-cancel').click();
  const cancelled=Truchet.state.phase==='cancelled'&&oldLayer===Truchet.state.layer;
  run({seed:31});run({seed:17});run({...base,seed:31,...patchSize(hex?1:2)});await settled();
  const last=Truchet.state.applied?.seed===31&&additionalLayers.filter(l=>l.isTruchet).length===1;
  run({seed:17});spatialMorph.enabled=true;Truchet.sync();
  const parked=additionalLayers.every(l=>!l.isTruchet);spatialMorph.enabled=false;Truchet.sync();await settled();
  const restored=Truchet.state.applied?.seed===17&&additionalLayers.filter(l=>l.isTruchet).length===1;
  const sessionText=serializeSession(buildSessionSnapshot(collectSessionState(window.symmetryUi,{buildSizes:true}),0)).text;
  const before=generateSVGString(),parsed=parseSession(sessionText);
  const plan=planSessionRestore(parsed.snapshot,{canvasW,canvasH});
  run({enabled:false});
  if(!plan.ok||!applySessionSnapshot(parsed.snapshot,plan.plan,window.sessionUi).ok)throw Error('Sitzungsrundlauf');
  await settled();const roundTrip=before===generateSVGString();
  run({...patchSize(hex?2:4)});await settled();run({...patchSize(hex?1:2)});await settled();
  const back=before===generateSVGString();
  run({seed:31});run({enabled:false});await pause(120);
  const off=!Truchet.state&&additionalLayers.every(l=>!l.isTruchet);
  const originalWorker=window.Worker;
  let fallback;
  try{
    window.Worker=undefined;
    run({...base,...patchSize(hex?1:2),useWorker:true});
    const notice=document.getElementById('truchet-status').textContent.includes('Worker');
    await settled();fallback=notice && !!Truchet.state.fallback && !Truchet.state.error && document.getElementById('truchet-status').textContent.includes('Worker');
  }finally{window.Worker=originalWorker;run({enabled:false});}
  return {shape,rows,fallback,roundTrip,back,exporting,cancellable,cancelled,last,parked,restored,off,session:snapshot.settings.truchet};
}
try{
  await tab.send('Network.enable');await tab.send('Network.setCacheDisabled',{cacheDisabled:true});
  for(const [shape,group,lines] of [['square','4','65k'],['hex','6','43e,97e,98i,99c']]){
    await tab.send('Page.navigate',{url:'http://127.0.0.1:'+app+'/index.html?mode=advanced&v=2&shape='+shape+'&ordnung=4&lage=1&group='+group+'%2A&lines='+lines});
    for(let i=0;i<200;i++){await new Promise(r=>setTimeout(r,60));if(await tab.evaluate('!!window.layerApi'))break;}
    await tab.send('Page.bringToFront');
    await tab.evaluate('resizeBase(5);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;redraw();');
    const row=await tab.evaluate('('+exercise+')('+JSON.stringify(shape)+')');
    fs.appendFileSync(out,JSON.stringify(row)+'\n');
    for(const k of ['fallback','roundTrip','back','exporting','cancellable','cancelled','last','parked','restored','off'])assert.ok(row[k],shape+' '+k);
  }
}finally{await tab.close();}
