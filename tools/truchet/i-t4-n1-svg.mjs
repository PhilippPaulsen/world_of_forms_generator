// SVG-Abnahme A2: echter App-Export, dieselbe Basis mit und ohne Ergebnisebene.
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {connect} from './i-t4-cdp.mjs';

const [debugPort, appPort] = process.argv.slice(2);
const tab = await connect(new URL('http://127.0.0.1:' + debugPort));
function checkExport() {
  const box = [4, canvasW-4, 4, canvasH-4];
  const inside = (x,y) => x>=box[0] && x<=box[1] && y>=box[2] && y<=box[3];
  function counts(svg){
    const paths = new Map();
    for(const m of svg.matchAll(/<path d="M ([-\d.]+) ([-\d.]+) L ([-\d.]+) ([-\d.]+)" \/>/g)){
      const [x,y,u,v]=m.slice(1).map(Number);
      if(!inside(x,y)||!inside(u,v))continue;
      const key=[[x,y].join(','),[u,v].join(',')].sort().join('|');
      paths.set(key,(paths.get(key)||0)+1);
    }
    return paths;
  }
  Truchet.configure({enabled:false});
  resizeBase(5);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;redraw();
  const base=counts(generateSVGString()),rows=[];
  for(const n of [1,2,3,4]){
    Truchet.configure({enabled:true,quarterOnSquare:true,group:'p1',free:false,seed:5,hexSize:n});redraw();
    if(Truchet.state.error)throw Error('Kein Bild: '+Truchet.state.error);
    const svg=generateSVGString(),total=counts(svg);
    for(const [key,count] of base)total.set(key,(total.get(key)||0)-count);
    const layer=Truchet.state.layer;
    const [a,,b,,c]=layer.outerCorners;
    const u={x:b.x-a.x,y:b.y-a.y},v={x:c.x-a.x,y:c.y-a.y};
    const expected=new Set();
    for(const [i,j] of layer.connections){
      const p=layer.nodes[i-1],q=layer.nodes[j-1];
      for(let k=-8;k<=8;k++)for(let m=-8;m<=8;m++){
        const dx=k*u.x+m*v.x,dy=k*u.y+m*v.y;
        const ends=[p,q].map(t=>[+(t.x+dx).toFixed(2),+(t.y+dy).toFixed(2)]);
        if(ends.every(([x,y])=>inside(x,y)))expected.add(ends.map(t=>t.join(',')).sort().join('|'));
      }
    }
    const missing=[...expected].filter(k=>!(total.get(k)>0)).length;
    const extra=[...total].filter(([k,count])=>count<0 || count>0&&!expected.has(k)).length;
    const copies=[...total.values()].reduce((sum,count)=>sum+Math.max(0,count-1),0);
    rows.push({n,expected:expected.size,missing,extra,copies,period:Math.hypot(u.x,u.y),clean:!svg.includes('truchet-bar')});
  }
  return rows;
}
try{
  await tab.send('Network.enable');
  await tab.send('Network.setBlockedURLs',{urls:['*://bachmann-paulsen.de/fonts/*']});
  await tab.send('Emulation.setDeviceMetricsOverride',{width:1200,height:940,deviceScaleFactor:1,mobile:false});
  for(const [lage,ordnung,lines] of [[1,4,'43e,97e,98i,99c'],[2,2,'65a,75l,77c']]){
    await tab.send('Page.navigate',{url:`http://127.0.0.1:${appPort}/index.html?mode=advanced&v=2&shape=hex&ordnung=${ordnung}&lage=${lage}&group=6%2A&lines=${lines}`});
    for(let i=0;i<200;i++){await delay(60);if(await tab.evaluate('!!window.layerApi && !!document.querySelector(".lt-truchet")'))break;}
    const rows=await tab.evaluate('('+checkExport.toString()+')()');
    console.log(JSON.stringify({lage,rows}));
    for(const r of rows){
      assert.ok(r.expected>0 && r.clean);
      assert.equal(r.missing+r.extra+r.copies,0,'SVG Lage '+lage+', n='+r.n);
      assert.ok(Math.abs(r.period-120*r.n)<1e-8);
    }
  }
}finally{await tab.close();}
