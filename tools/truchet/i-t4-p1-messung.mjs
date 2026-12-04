// P1 Stufe 1: Zeit mit/ohne Ergebnis-Cache (Worker und synchron). Aufruf: node i-t4-p1-messung.mjs [DEBUG-PORT=9333] [APP-PORT=18775] [AUSGABE]
import fs from 'node:fs';
import {connect} from './i-t4-cdp.mjs';
const W=new URL('./fixtures/',import.meta.url).pathname;
const tab=await connect(new URL('http://127.0.0.1:'+(process.argv[2]||9333)));const port=Number(process.argv[3]||18775);const out=[];
const fx=n=>JSON.parse(fs.readFileSync(W+n+'.json'));
const helper=`window.sleep=ms=>new Promise(r=>setTimeout(r,ms));
window.TW=async(p,clear)=>{if(clear)Truchet.cacheClear();const t0=performance.now();Truchet.configure(p);const block=performance.now()-t0;
 for(let i=0;i<4000&&Truchet.state.phase;i++)await sleep(5);const total=performance.now()-t0;await sleep(30);
 const s=Truchet.state,r=s.layer?.quarterResult;
 return {block:+block.toFixed(1),total:+total.toFixed(1),status:s.error||'ok',det:r?.detected||null,sig:s.layer?JSON.stringify([r&&r.variant,r&&r.anchor,r&&r.stage,s.layer.trailOps,(s.layer.quarterFaces||s.layer.faces||'').length]):null}};`;
async function setup(shape,fixture){
 await tab.send('Page.navigate',{url:'about:blank'});await tab.send('Storage.clearDataForOrigin',{origin:'http://127.0.0.1:'+port,storageTypes:'all'});
 const extra=shape==='hex'?'&ordnung=10&lage=1&group=6%2A&lines=21a':shape==='triangle'?'&ordnung=10&lage=1':'&ordnung=4&lage=1&group=4%2A&lines=65k';
 await tab.send('Page.navigate',{url:`http://127.0.0.1:${port}/index.html?mode=advanced&lang=de&v=2&shape=${shape}${extra}`});
 for(let i=0;i<200;i++){await new Promise(r=>setTimeout(r,60));if(await tab.evaluate('!!window.layerApi'))break;}
 const f=fx(fixture);
 await tab.evaluate(helper+`(()=>{${shape==='square'?'':`projectGridSpec(${JSON.stringify(f.meta.grid)});rebuildGrid(${JSON.stringify(shape)});window.symmetryUi.setCategory(${JSON.stringify(fixture.includes('drehling')?'drehling':'none')});`}symmetryMode=${JSON.stringify(f.meta.symmetryMode)};connections=${JSON.stringify(f.geometry.edges)};faceAssignmentsFor('base').clear();for(const a of ${JSON.stringify(f.meta.faceColoring.base)})setFaceAssignment(faceAssignmentsFor('base'),a.trail,a);Truchet.configure({enabled:false});resizeBase(5);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;})()`);
}
const key={hex:'hexSize',triangle:'triangleSize',square:'quarterSize'};
async function run(shape,fixture,ns,G,H,worker){
 await setup(shape,fixture);
 for(const n of ns)for(const mode of ['ohne','mit']){
  const base={enabled:true,quarterOnSquare:true,[key[shape]]:n,free:true,useWorker:worker};
  await tab.evaluate('Truchet.configure({enabled:false})');
  const clear=mode==='ohne';
  const seq=[['kalt',G,5],['andere',H,5],['wieder',G,5],['seed',G,17],['seedzurück',G,5]];
  const sigs={};
  for(const [kind,g,seed] of seq){const r=await tab.evaluate(`TW(${JSON.stringify({...base,group:g,seed})},${clear})`);out.push({shape,n,worker,mode,kind,g,seed,...r});}
 }
}
try{
 await tab.send('Network.enable');await tab.send('Emulation.setDeviceMetricsOverride',{width:1200,height:940,deviceScaleFactor:1,mobile:false});
 for(const worker of [true,false]){
  await run('hex','i-t4-hex-frei',[2,3,4],'p1','pg_a0',worker);
  await run('triangle','i-t4-triangle-frei',[2,3,4,5],'p1','p6m',worker);
  await run('square','Abgelehntes_Motiv',[2,4,8],'p1','p4',worker);
 }
 fs.writeFileSync((process.argv[4]||'p1-messung.jsonl'),out.map(r=>JSON.stringify(r)).join('\n')+'\n');console.log(out.length);
}finally{await tab.close();}
