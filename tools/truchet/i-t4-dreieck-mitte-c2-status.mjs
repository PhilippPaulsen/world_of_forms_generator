// I-T4 C2: Statuszeile bei belegter Mitte. Aufruf: node i-t4-dreieck-mitte-c2-status.mjs DEBUG-PORT APP-PORT
// Prüft de/en: eingebunden oder unbelegt/gleich -> kein Text; belegt und nicht eingebunden (quarterResult.centre.used = false) -> Text truchet.centreNotUsed.
import {connect,workerShim,waitReady} from './i-t4-cdp.mjs';
const [port,app]=process.argv.slice(2);
const tab=await connect(new URL('http://127.0.0.1:'+port));
for(const lang of ['de','en']){
await tab.send('Page.navigate',{url:'http://127.0.0.1:'+app+'/index.html?mode=advanced&lang='+lang+'&v=2&shape=triangle&ordnung=3&lage=1'});await waitReady(x=>tab.evaluate(x));await tab.evaluate(workerShim);
const r=await tab.evaluate(`(async()=>{resizeBase(5);window.symmetryUi.setCategory("none");showFaces=false;showNodes=false;lineStyle.visible=true;baseAutoFill=false;symmetryMode='none';connections=[[1,5]];
 const text=async()=>{document.dispatchEvent(new Event('truchet-status'));await new Promise(r=>setTimeout(r,60));return (document.getElementById('truchet-status')||{}).textContent;};
 const out={};
 Truchet.configure({enabled:true,quarterOnSquare:true,group:'p1_u',triangleSize:2,free:true,seed:5});await window.__settle();
 out.centre=Truchet.state.layer&&Truchet.state.layer.quarterResult.centre;out.eingebunden=await text();
 Truchet.state.layer.quarterResult.centre={belegt:true,used:false,source:1};out.nichtEingebunden=await text();
 delete Truchet.state.layer.quarterResult.centre;out.ohne=await text();
 return out;})()`);
console.log(lang,JSON.stringify(r));
const needle=lang==='de'?'nicht eingebunden werden':'could not be included';
const ok=!r.eingebunden.includes(needle)&&r.nichtEingebunden.includes(needle)&&!r.ohne.includes(needle);
console.log((ok?'ok   ':'FAIL ')+lang+': Text nur bei belegter, nicht eingebundener Mitte');if(!ok)process.exitCode=1;}
await tab.close();
