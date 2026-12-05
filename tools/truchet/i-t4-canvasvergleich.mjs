// Vergleich in einem eigenen Chrome-Tab. Der Referenzlauf deaktiviert nur das Culling.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {connect} from './i-t4-cdp.mjs';
const [port,app,out,serie]=process.argv.slice(2);
const tab=await connect(new URL('http://127.0.0.1:'+port));
async function compare({size,n,offset,dpr,lage}){
  Truchet.configure({enabled:false});
  resizeBase(size);showFaces=true;showNodes=false;lineStyle.visible=true;markerHidden=true;
  baseAutoFill=false;pixelDensity(dpr);
  if(n===8){
    // Ein kleines geschlossenes Motiv hält die sechsstrahlige Masche innerhalb des vorhandenen Geometriebudgets.
    const [a,b,c]=lage===1?[61,55,56]:[19,27,28];
    connections=[[a,b],[b,c],[c,a]];symmetryMode='rotation_reflection6';
  }
  Truchet.configure({enabled:true,quarterOnSquare:true,group:'p6m',hexSize:n,seed:5,free:true});
  const l=Truchet.state.layer;if(Truchet.state.error)throw Error(Truchet.state.error);
  if(offset==='rand'){
    l.offsetX=-Math.max(...l.outerCorners.map(c=>c.x));l.offsetY=0;lineStyle.weight=8;
  }else{l.offsetX=offset;l.offsetY=-offset/2;}

  const canvas=document.querySelector('#canvas-container canvas'),ctx=canvas.getContext('2d');
  const native=Truchet.hexCanvasBounds;
  let culls=0,svgVisits=0;
  const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
  const pixelHash=()=>hash(ctx.getImageData(0,0,canvas.width,canvas.height).data);
  // Gleiche Rasterbedingungen nach wiederholtem Pixelauslesen.
  for(let i=0;i<5;i++){redraw();ctx.getImageData(0,0,1,1);}
  async function render(enabled){
    Truchet.hexCanvasBounds=(...args)=>{
      if(svgPathCollector)svgVisits++;
      const outside=enabled&&native(...args);
      return outside && (p=>{const off=outside(p);if(off)culls++;return off;});
    };
    redraw();
    const pixels=await pixelHash();
    const env=animExportEnv({});
    env.redraw();
    const frame=await hash(await (await env.toBlob()).arrayBuffer());
    const svg=await hash(new TextEncoder().encode(generateSVGString()));
    return {pixels,frame,svg};
  }
  try{
    const before=await render(false),after=await render(true);
    return {before,after,culls,svgVisits,w:canvas.width,h:canvas.height,n,size,dpr,offset};
  }finally{Truchet.hexCanvasBounds=native;}
}
try{
  await tab.send('Network.enable');await tab.send('Network.setCacheDisabled',{cacheDisabled:true});
  await tab.send('Network.setBlockedURLs',{urls:['*://bachmann-paulsen.de/fonts/*']});
  for(const [lage,ord,lines] of [[1,4,'43e,97e,98i,99c'],[2,2,'65a,75l,77c']]){
    await tab.send('Page.navigate',{url:'http://127.0.0.1:'+app+'/index.html?mode=advanced&v=2&shape=hex&ordnung='+ord+'&lage='+lage+'&group=6%2A&lines='+lines});
    for(let t=0;t<200;t++){await new Promise(r=>setTimeout(r,60));if(await tab.evaluate('!!window.layerApi'))break;}
    for(const n of serie==='rand'?[2]:[1,2,4,8])for(const dpr of [1,2])for(const [size,offset] of serie==='rand'?[[5,'rand']]:[[5,0],[lage===1?4:3,33]]){
      const params={size,offset,n,dpr,lage};
      if(fs.existsSync(out)&&fs.readFileSync(out,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse).some(x=>
        x.size===size&&x.offset===offset&&x.n===n&&x.dpr===dpr&&x.lage===lage&&JSON.stringify(x.before)===JSON.stringify(x.after)))continue;
      const row=await tab.evaluate('('+compare+')('+JSON.stringify(params)+')');
      fs.appendFileSync(out,JSON.stringify({lage,...row})+'\n');
      assert.deepEqual(row.after,row.before,JSON.stringify({lage,...params}));
      assert.equal(row.svgVisits,0);
      if(n>1)assert.ok(row.culls>0);
    }
  }
}finally{await tab.close();}
