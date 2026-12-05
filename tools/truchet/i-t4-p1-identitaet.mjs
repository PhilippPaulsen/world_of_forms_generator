// P1 Stufe 1: Cache-Treffer gegen frisch berechnetes Ergebnis (Status, Ebene ohne searchMs, Schlüsselreihenfolge normiert). Aufruf: node i-t4-p1-identitaet.mjs [DEBUG-PORT=9333] [APP-PORT=18775] [AUSGABE]
import fs from 'node:fs';
import {connect} from './i-t4-cdp.mjs';
const W=new URL('./fixtures/',import.meta.url).pathname;
const tab=await connect(new URL('http://127.0.0.1:'+(process.argv[2]||9333)));const port=Number(process.argv[3]||18775);const out=[];
const fx=n=>JSON.parse(fs.readFileSync(W+n+'.json'));
const helper=`window.sleep=ms=>new Promise(r=>setTimeout(r,ms));
window.SIG=(p)=>{Truchet.configure(p);const s=Truchet.state;return {status:s.error||'ok',layer:!s.error&&s.layer?JSON.stringify(s.layer,(k,v)=>k==='searchMs'?undefined:(v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(x=>[x,v[x]])):v)):null,avail:JSON.stringify(s.availability)}};
window.PASS=(list)=>{const res=[];Truchet.cacheClear();
 for(const p of list)res.push(SIG(p));            // 1. Lauf: alles frisch (jeder Schlüssel einmalig)
 const st1={...Truchet.cacheStats};
 const res2=[];for(const p of list){res2.push(SIG(p));}   // 2. Lauf: aus dem Cache (soweit noch enthalten)
 return {a:res,b:res2,st1,st2:{...Truchet.cacheStats}}};`;
async function setup(shape,fixture){
 await tab.send('Page.navigate',{url:'about:blank'});await tab.send('Storage.clearDataForOrigin',{origin:'http://127.0.0.1:'+port,storageTypes:'all'});
 const extra=shape==='hex'?'&ordnung=10&lage=1&group=6%2A&lines=21a':shape==='triangle'?'&ordnung=10&lage=1':'&ordnung=4&lage=1&group=4%2A&lines=65k';
 await tab.send('Page.navigate',{url:`http://127.0.0.1:${port}/index.html?mode=advanced&lang=de&v=2&shape=${shape}${extra}`});
 for(let i=0;i<200;i++){await new Promise(r=>setTimeout(r,60));if(await tab.evaluate('!!window.layerApi'))break;}
 const f=fx(fixture);
 await tab.evaluate(helper+`(()=>{${shape==='square'?'':`projectGridSpec(${JSON.stringify(f.meta.grid)});rebuildGrid(${JSON.stringify(shape)});window.symmetryUi.setCategory(${JSON.stringify(fixture.includes('drehling')?'drehling':'none')});`}symmetryMode=${JSON.stringify(f.meta.symmetryMode)};connections=${JSON.stringify(f.geometry.edges)};faceAssignmentsFor('base').clear();for(const a of ${JSON.stringify(f.meta.faceColoring.base)})setFaceAssignment(faceAssignmentsFor('base'),a.trail,a);Truchet.configure({enabled:false});resizeBase(5);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;})()`);
}
const key={hex:'hexSize',triangle:'triangleSize',square:'quarterSize'};
async function run(shape,fixture,ns,idsExpr){
 await setup(shape,fixture);
 const ids=await tab.evaluate(idsExpr);
 for(const n of ns){
  const chunks=[];const list=[];
  for(const free of [false,true])for(const seed of [5,17,31])for(const g of ids)list.push({enabled:true,quarterOnSquare:true,[key[shape]]:n,free,seed,group:g});
  await tab.evaluate('Truchet.configure({enabled:false})');
  // in Blöcken zu 12, damit der LRU-Cache nicht überläuft: je Block frisch dann Cache
  let same=0,diff=0,status={},hits=0;const cases=[];
  for(let i=0;i<list.length;i+=12){
   const part=list.slice(i,i+12);
   const r=await tab.evaluate(`PASS(${JSON.stringify(part)})`);
   for(let k=0;k<part.length;k++){const a=r.a[k],b=r.b[k];const eq=a.status===b.status&&a.layer===b.layer;if(eq)same++;else{diff++;let d='';if(a.status!==b.status)d='status '+a.status+' vs '+b.status;else{let i=0;while(a.layer[i]===b.layer[i])i++;d='pos '+i+' '+a.layer.slice(Math.max(0,i-60),i+40)+' || '+b.layer.slice(Math.max(0,i-60),i+40);}cases.push({...part[k],d});}status[a.status]=(status[a.status]||0)+1;}
   hits+=r.st2.hit-r.st1.hit;
  }
  out.push({shape,fixture,n,cases:list.length,same,diff,hits,status,bad:cases.slice(0,2)});console.log(shape,fixture,n,list.length,same,diff,hits,JSON.stringify(status));
 }
}
try{
 await tab.send('Network.enable');await tab.send('Emulation.setDeviceMetricsOverride',{width:1200,height:940,deviceScaleFactor:1,mobile:false});
 for(const fixture of ["i-t4-hex-drehling"])await run('hex',fixture,[1,2],"Object.entries(Truchet.hexFamilies).flatMap(([g,ds])=>ds.map(d=>d?g+'_'+d:g))");
 for(const fixture of ['i-t4-triangle-drehling','i-t4-triangle-frei'])await run('triangle',fixture,[1,2],"Object.entries(Truchet.triangleFamilies).flatMap(([g,ds])=>ds.map(d=>d?g+'_'+d:g))");
 await run('square','Abgelehntes_Motiv',[2,4],"Truchet.squareGroups");
 fs.writeFileSync((process.argv[4]||'p1-identitaet.json'),JSON.stringify(out,null,1));
}finally{await tab.close();}
