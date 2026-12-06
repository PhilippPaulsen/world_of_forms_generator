// I-T4 C2: Zeugensuche mit reinem Eck-Motiv (Mitte unbelegt: keine Linie im Innern der Mitte, keine gefüllte Mitte-Fläche).
// Aufruf: node i-t4-dreieck-zeugensuche-c2.mjs DEBUG-PORT APP-PORT ID [SEED] [VERSUCHE]   Ausgabe: Fixture-Eintrag (edges, sym, n, free) oder "kein Motiv".
// Erfüllt je Id: exakt erkannt (Größe 2, lückenlos), keine Halbdrehung im Linienbild (exakter Segmenttest), pm/cm mit Spiegelachse, pg ohne Spiegelachse.
import {connect,workerShim,waitReady} from './i-t4-cdp.mjs';
import {analyse} from './i-t4-dreieck-symmetrie.mjs';
const [port,app,g,seedArg='777',tries='300']=process.argv.slice(2);
const tab=await connect(new URL('http://127.0.0.1:'+port));
const motif=(edges)=>tab.evaluate('Truchet.configure({enabled:false});resizeBase(5);window.symmetryUi.setCategory("none");showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;faceAssignmentsFor("base").clear();connections='+JSON.stringify(edges)+';symmetryMode="none";redraw();var r=Truchet.centreReading();r&&r.status');
const grab=(n,free)=>tab.evaluate('(async()=>{Truchet.configure({enabled:true,quarterOnSquare:true,group:'+JSON.stringify(g)+',triangleSize:'+n+',free:'+free+',seed:5});await window.__settle();const s=Truchet.state;if(s.error||!s.layer||!s.layer.quarterResult)return {error:s.error||"keine Ebene"};const L=s.layer;return {variant:L.quarterResult.variant,fullCell:L.quarterResult.fullCell===true,centre:L.quarterResult.centre||null,oc:L.outerCorners.map(p=>({x:p.x,y:p.y})),ctr:{x:L.centroid.x,y:L.centroid.y},nodes:L.nodes.map(p=>({id:p.id,x:p.x,y:p.y})),connections:L.connections,faces:L.quarterFaces?{nodes:L.quarterFaces.nodes.map(p=>({id:p.id,x:p.x,y:p.y})),faces:L.quarterFaces.faces.map(f=>({nodeIds:f.nodeIds,color:f.color}))}:null,base:outerCorners.map(p=>({x:p.x,y:p.y}))};})()');
try{
  await tab.send('Network.enable');await tab.send('Network.setCacheDisabled',{cacheDisabled:true});
  await tab.send('Page.navigate',{url:'http://127.0.0.1:'+app+'/index.html?mode=advanced&v=2&shape=triangle&ordnung=3&lage=1'});await waitReady(x=>tab.evaluate(x));await tab.evaluate(workerShim);
  let seed=Number(seedArg);const rnd=m=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed%m;};
  const [fam,ax]=g.split('_'),th0=d=>{const [u,v]=d.base,dir=Math.atan2(v.y-u.y,v.x-u.x)*180/Math.PI,k=Number(ax.slice(1));return (((Math.round(dir)-k)%180+180)%180)*Math.PI/180;};
  let found=null;
  for(let t=0;t<Number(tries)&&!found;t++){
    const e=[];for(let k=0;k<2+rnd(3);k++){const a=1+rnd(6),b=1+rnd(6);if(a!==b)e.push([a,b]);}
    if(await motif(e)!=='unbelegt')continue;
    const n=1+rnd(2),d=await grab(n,false);if(d.error||d.variant!==g||d.centre)continue;
    const a=analyse(d,true);if(!a||a.rot180())continue;
    if((fam==='pm'||fam==='cm')&&!a.mirror(th0(d)))continue;
    if(fam==='pg'&&a.mirror(th0(d)))continue;
    found={edges:e,sym:'none',n,free:false,tries:t+1};
  }
  console.log(g+': '+(found?JSON.stringify(found):'kein Motiv in '+tries+' Versuchen'));
}finally{await tab.close();}
process.exit(0);
