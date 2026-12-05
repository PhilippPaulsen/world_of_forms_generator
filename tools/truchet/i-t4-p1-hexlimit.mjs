// Hex-Suchlimit-Fall (Lage 1, Motiv 43e/97e/98i/99c, n = 2, frei) im Worker-Betrieb: kalt, Seedwechsel, Gruppenwechsel, Wiederkehr.
// Aufruf: node i-t4-p1-hexlimit.mjs [DEBUG-PORT=9333] [APP-PORT=18775]
import {connect} from './i-t4-cdp.mjs';
const tab=await connect(new URL('http://127.0.0.1:'+(process.argv[2]||9333)));const port=Number(process.argv[3]||18775);
try{
 await tab.send('Network.enable');await tab.send('Emulation.setDeviceMetricsOverride',{width:1200,height:940,deviceScaleFactor:1,mobile:false});
 await tab.send('Page.navigate',{url:'about:blank'});await tab.send('Storage.clearDataForOrigin',{origin:'http://127.0.0.1:'+port,storageTypes:'all'});
 await tab.send('Page.navigate',{url:`http://127.0.0.1:${port}/index.html?mode=advanced&lang=de&v=2&shape=hex&ordnung=4&lage=1&group=6%2A&lines=43e,97e,98i,99c`});
 for(let i=0;i<200;i++){await new Promise(r=>setTimeout(r,60));if(await tab.evaluate('!!window.layerApi'))break;}
 await tab.evaluate(`window.sleep=ms=>new Promise(r=>setTimeout(r,ms));Truchet.configure({enabled:false});resizeBase(5);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;
 window.go=async(g,s)=>{const t=performance.now();Truchet.configure({enabled:true,quarterOnSquare:true,hexSize:2,free:true,group:g,seed:s,useWorker:true});const block=performance.now()-t;await sleep(0);for(let i=0;i<40000&&Truchet.state.phase;i++)await sleep(2);return [g,s,Math.round(performance.now()-t),+block.toFixed(1),Truchet.state.error||'ok']};
 (async()=>{Truchet.configure({enabled:true,quarterOnSquare:true,hexSize:1,group:'p1',seed:5,free:true});redraw();await sleep(1500);redraw();await sleep(500);Truchet.configure({enabled:false});})()`);
 await new Promise(r=>setTimeout(r,2600));
 const out=[];
 for(const [g,s,l] of [['pg_a0',5,'kalt'],['pg_a0',6,'Seedwechsel'],['pm_a0',5,'Gruppenwechsel (neu)'],['pm_a0',6,'Seedwechsel'],['pmg_a0',5,'Gruppenwechsel (neu)'],['pg_a0',5,'Wiederkehr'],['pm_a0',6,'Wiederkehr']]){
  const r=await tab.evaluate(`go(${JSON.stringify(g)},${s})`);out.push(l+' | '+r.join(' | '));
 }
 console.log(out.join('\n'));
}finally{await tab.close();}
