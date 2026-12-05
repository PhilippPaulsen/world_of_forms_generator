// UI- und Sitzungsrundlauf an der laufenden App mit dem Kontrollmotiv aus der Sichttest-Anleitung.
import {connect} from './i-t4-cdp.mjs';
import assert from 'node:assert/strict';
const [port,app]=process.argv.slice(2);
const tab=await connect(new URL('http://127.0.0.1:'+port));
async function exercise(){
  const el=id=>document.getElementById('truchet-'+id);
  const wait=async()=>{
    for(let i=0;i<5000 && Truchet.state?.phase && Truchet.state.phase!=='cancelled';i++)await new Promise(r=>setTimeout(r,10));
    if(Truchet.state?.phase)throw Error('Auftrag blieb offen');
  };
  resizeBase(5);showFaces=true;showNodes=false;baseAutoFill=false;lineStyle.visible=true;
  const [a,b,c]=outerCorners,mid=(p,q)=>({x:(p.x+q.x)/2,y:(p.y+q.y)/2});
  const ids=[a,b,c,mid(a,b),mid(b,c),mid(c,a)].map(p=>nodes.find(q=>Math.hypot(p.x-q.x,p.y-q.y)<1e-6).id);
  connections=[[0,1],[1,2],[2,0],[3,4],[4,5],[5,3]].map(e=>e.map(i=>ids[i]));
  symmetryMode='none';redraw();document.querySelector('.lt-truchet').click();await wait();
  const results=[];
  for(const n of [1,2,4,8]){
    await new Promise(r=>setTimeout(r,150));
    const tasks=[];const observer=new PerformanceObserver(list=>tasks.push(...list.getEntries().map(e=>e.duration)));
    observer.observe({entryTypes:['longtask']});
    Truchet.configure({quarterOnSquare:true,group:'p6m',triangleSize:n,seed:5,free:true,useWorker:true});redraw();
    await wait();await new Promise(r=>setTimeout(r,80));tasks.push(...observer.takeRecords().map(e=>e.duration));observer.disconnect();
    const start=performance.now();redraw();const redrawMs=performance.now()-start;
    const r=Truchet.state,workerStatus=r.error||'ok',group=r.error?null:r.layer?.quarterResult?.variant;
    const image=generateSVGString();
    Truchet.configure({enabled:false});
    Truchet.configure({quarterOnSquare:true,group:'p6m',triangleSize:n,seed:5,free:true});redraw();
    const reference=Truchet.state;
    results.push({n,group,status:workerStatus,reference:reference.error||'ok',sameSVG:image===generateSVGString(),states:reference.problem.states.length,tasks,redrawMs});
    Truchet.configure({enabled:false});

  }
  return results;
}
try{
  await tab.send('Page.navigate',{url:'http://127.0.0.1:'+app+'/index.html?mode=advanced&lang=de&v=2&shape=triangle&ordnung=10&lage=1'});
  for(let i=0;i<200;i++){await new Promise(r=>setTimeout(r,60));if(await tab.evaluate('!!window.layerApi'))break;}
  await tab.send("Page.bringToFront");
  const result=await tab.evaluate('('+exercise+')()');console.log(JSON.stringify(result));
  for(const row of result){assert.equal(row.status,row.reference);assert.ok(row.sameSVG);}
}finally{await tab.close();}
