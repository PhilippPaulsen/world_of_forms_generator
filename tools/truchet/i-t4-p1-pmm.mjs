// pmm in allen drei Formen im Worker-Betrieb: Gesamtzeit bis zum Bild, aufgeteilt in Vorbereitung (Worker/Kopie/Problemaufbau),
// Katalog, Suche samt Nachweis (quarterResult.searchMs aus dem Worker), Übergabe (Antwort bis Anwendung) und Zeichnen.
// Aufruf: node i-t4-p1-pmm.mjs [DEBUG-PORT=9333] [APP-PORT=18775] [AUSGABE.jsonl] [nur=square|hex|triangle]
import fs from 'node:fs';
import {connect} from './i-t4-cdp.mjs';
const W=new URL('./fixtures/',import.meta.url).pathname;
const tab=await connect(new URL('http://127.0.0.1:'+(process.argv[2]||9333)));const port=Number(process.argv[3]||18775);const out=[];
const only=process.argv[5]||'';
const fx=n=>JSON.parse(fs.readFileSync(W+n+'.json'));
const helper=`window.sleep=ms=>new Promise(r=>setTimeout(r,ms));
window.TW=async(p)=>{const ev=[];const on=()=>ev.push([performance.now(),Truchet.state?.phase||'']);document.addEventListener('truchet-status',on);
 const t0=performance.now();Truchet.configure(p);const block=performance.now()-t0;ev.push([performance.now(),Truchet.state.phase||'']);
 for(let i=0;i<40000&&Truchet.state.phase;i++)await sleep(2);const t1=performance.now();document.removeEventListener('truchet-status',on);
 const tr=performance.now();redraw();const draw=performance.now()-tr;await sleep(20);
 const s=Truchet.state,r=s.layer?.quarterResult;
 const at=n=>{const e=ev.find(x=>x[1]===n);return e?+(e[0]-t0).toFixed(1):null};
 return {block:+block.toFixed(1),total:+(t1-t0).toFixed(1),catalogueAt:at('catalogue'),searchAt:at('search'),searchMs:r?+r.searchMs.toFixed(1):null,draw:+draw.toFixed(1),
  status:s.error||'ok',det:r?.detected||null,stage:r?.stage??null}};`;
async function setup(shape,fixture,lines){
 await tab.send('Page.navigate',{url:'about:blank'});await tab.send('Storage.clearDataForOrigin',{origin:'http://127.0.0.1:'+port,storageTypes:'all'});
 const extra=shape==='hex'?(lines?'&ordnung=4&lage=1&group=6%2A&lines='+lines:'&ordnung=10&lage=1&group=6%2A&lines=21a'):shape==='triangle'?'&ordnung=10&lage=1':'&ordnung=4&lage=1&group=4%2A&lines=65k';
 await tab.send('Page.navigate',{url:`http://127.0.0.1:${port}/index.html?mode=advanced&lang=de&v=2&shape=${shape}${extra}`});
 for(let i=0;i<200;i++){await new Promise(r=>setTimeout(r,60));if(await tab.evaluate('!!window.layerApi'))break;}
 if(fixture){const f=fx(fixture);
 await tab.evaluate(helper+`(()=>{${shape==='square'?'':`projectGridSpec(${JSON.stringify(f.meta.grid)});rebuildGrid(${JSON.stringify(shape)});window.symmetryUi.setCategory(${JSON.stringify(fixture.includes('drehling')?'drehling':'none')});`}symmetryMode=${JSON.stringify(f.meta.symmetryMode)};connections=${JSON.stringify(f.geometry.edges)};faceAssignmentsFor('base').clear();for(const a of ${JSON.stringify(f.meta.faceColoring.base)})setFaceAssignment(faceAssignmentsFor('base'),a.trail,a);Truchet.configure({enabled:false});resizeBase(5);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;})()`);
 }else await tab.evaluate(helper+`Truchet.configure({enabled:false});resizeBase(5);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;`);
}
const key={hex:'hexSize',triangle:'triangleSize',square:'quarterSize'};
const groups={square:['pmm_s','pmm_d'],hex:['pmm_a0','pmm_b30','pmm_a60'],triangle:['pmm_a0','pmm_b30','pmm_a60']};
async function run(shape,motif,fixture,lines){
 await setup(shape,fixture,lines);
 for(const g of groups[shape])for(const free of [false,true])for(const n of [1,2,3,4]){
  const base={enabled:true,quarterOnSquare:true,[key[shape]]:n,free,useWorker:true};
  await tab.evaluate('Truchet.configure({enabled:false});Truchet.cacheClear()');
  for(const [kind,seed] of [['kalt',5],['neuer Seed',17],['Wiederholung',5]]){
   const r=await tab.evaluate(`TW(${JSON.stringify({...base,group:g,seed})})`);out.push({shape,motif,g,n,free,kind,seed,...r});
  }
 }
}
try{
 await tab.send('Network.enable');await tab.send('Emulation.setDeviceMetricsOverride',{width:1200,height:940,deviceScaleFactor:1,mobile:false});
 if(!only||only==='square')await run('square','65k','Abgelehntes_Motiv');
 if(!only||only==='hex'){await run('hex','frei','i-t4-hex-frei');await run('hex','lage1',null,'43e,97e,98i,99c');}
 if(!only||only==='triangle')await run('triangle','frei','i-t4-triangle-frei');
 fs.writeFileSync(process.argv[4]||'pmm.jsonl',out.map(r=>JSON.stringify(r)).join('\n')+'\n');console.log(out.length);
}finally{await tab.close();}
