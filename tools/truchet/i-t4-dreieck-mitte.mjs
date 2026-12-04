// Unabhängige Messung der drei gezeichneten Basiskanten am unveränderten Dreieck.
import {connect} from './i-t4-cdp.mjs';
import assert from 'node:assert/strict';
const [port,app]=process.argv.slice(2);
const tab=await connect(new URL('http://127.0.0.1:'+port));
try{
  await tab.send('Page.navigate',{url:'http://127.0.0.1:'+app+'/index.html?mode=advanced&v=2&shape=triangle&ordnung=3&lage=1'});
  for(let i=0;i<200;i++){await new Promise(r=>setTimeout(r,60));if(await tab.evaluate('!!window.layerApi'))break;}
  for(const size of [5,4]){
    const row=await tab.evaluate(`(()=>{
      Truchet.configure({enabled:false});resizeBase(${size});symmetryMode='none';showNodes=false;showFaces=false;
      const ids=outerCorners.map(a=>nodes.find(n=>Math.hypot(n.x-a.x,n.y-a.y)<1e-8).id);
      connections=ids.map((x,i)=>[x,ids[(i+1)%3]]);redraw();
      const svg=generateSVGString(),lines=Array.from(svg.matchAll(/<path d="M ([\\d.\\-]+) ([\\d.\\-]+) L ([\\d.\\-]+) ([\\d.\\-]+)" \\/>/g),m=>m.slice(1).map(Number));
      const near=(a,b)=>Math.hypot(a[0]-b.x,a[1]-b.y)<0.01;
      const tri=outerCorners.map((p,i)=>{
        const q=outerCorners[(i+1)%3],edge=lines.find(e=>near(e,p)&&near(e.slice(2),q)||near(e,q)&&near(e.slice(2),p));
        if(!edge)throw Error('Basiskante fehlt im SVG');
        return near(edge,p)?edge.slice(0,2):edge.slice(2);
      });
      const center=tri.reduce((c,p)=>[c[0]+p[0]/3,c[1]+p[1]/3],[0,0]);
      return {size:${size},canvas:[canvasW/2,canvasH/2],triangle:tri,svgCentroid:center,model:[centroid.x,centroid.y],dy:center[1]-canvasH/2};
    })()`);
    assert.ok(Math.abs(row.svgCentroid[1]-row.model[1])<.006);
    console.log(JSON.stringify(row));
  }
}finally{await tab.close();}
