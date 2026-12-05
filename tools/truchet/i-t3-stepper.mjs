// Aufruf mit separatem Test-Chrome: node tools/truchet/i-t3-stepper.mjs PORT APP-PORT
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

const debuggerUrl=new URL('http://127.0.0.1:'+Number(process.argv[2]));
const origin='http://127.0.0.1:'+Number(process.argv[3]||18775);
const tab = await (await fetch(new URL('/json/new?about:blank', debuggerUrl), {method:'PUT'})).json();
const socket = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((resolve,reject) => { socket.onopen = resolve; socket.onerror = reject; });
const pending = new Map();
let sequence = 0;
socket.onmessage = ({data}) => {
  const {id,result,error} = JSON.parse(data);
  if (!pending.has(id)) return;
  const {resolve,reject} = pending.get(id);
  pending.delete(id);
  if (error) reject(Error(error.message)); else resolve(result);
};
function send(method,params = {}) {
  const id = ++sequence;
  return new Promise((resolve,reject) => {
    pending.set(id,{resolve,reject});
    socket.send(JSON.stringify({id,method,params}));
  });
}
async function evaluate(expression) {
  const {result,exceptionDetails} = await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  if (exceptionDetails) throw Error(exceptionDetails.exception?.description || exceptionDetails.text);
  return result.value;
}
async function click(id){
  const pos=await evaluate(`(()=>{const e=document.getElementById(${JSON.stringify(id)});e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,...pos,button:'left',clickCount:1});
}
async function key(key,code=key,number=13){
  for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:number,text:type==='keyDown'&&key==='Enter'?'\r':undefined});
}
const state=()=>evaluate("({group:Truchet.state.group,hidden:document.querySelector('#truchet-orientation').hidden,status:document.querySelector('#truchet-status').textContent})");
try{
  await send('Network.enable');await send('Network.setCacheDisabled',{cacheDisabled:true});await send('Network.setBlockedURLs',{urls:['*://bachmann-paulsen.de/fonts/*']});
  await send('Storage.clearDataForOrigin',{origin,storageTypes:'all'});
  await send('Emulation.setDeviceMetricsOverride',{width:1200,height:940,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate',{url:origin+'/index.html?mode=advanced&lang=de&v=2&shape=square&ordnung=4&lage=1&group=4%2A&lines=65k'});
  for(let i=0;i<100;i++){await delay(60);if(await evaluate('!!window.layerApi && !!document.querySelector(".lt-truchet")'))break;}
  await evaluate("connections=[[1,24]];Truchet.configure({enabled:true,quarterOnSquare:true,quarterSize:2,seed:5,group:'p1'});redraw()");
  assert.equal(await evaluate('document.querySelector("#truchet-choices").length'),12);
  assert.ok((await state()).hidden);
  assert.equal(await evaluate("document.querySelector('#truchet-choices option[value=pgg]').disabled"),true);
  await click('truchet-next');assert.equal((await state()).group,'p2');
  await evaluate('document.querySelector("#truchet-next").focus()');await key('Enter');
  assert.equal((await state()).group,'pm_h');assert.equal((await state()).hidden,false);
  assert.ok(await evaluate("document.querySelector('#truchet-axis option[value=d1]').disabled"));
  await click('truchet-axis-next');assert.equal((await state()).group,'pm_v');
  await evaluate('document.querySelector("#truchet-axis-prev").focus()');await key('Enter');
  assert.equal((await state()).group,'pm_h');
  await evaluate("document.querySelector('#truchet-match').value='free';document.querySelector('#truchet-match').dispatchEvent(new Event('change'))");
  await click('truchet-axis-next');assert.equal((await state()).group,'pm_v');
  await click('truchet-next');assert.equal((await state()).group,'cm_d1');
  await evaluate("Truchet.configure({group:'pm_v',quarterSize:4});redraw()");
  assert.equal(await evaluate("Truchet.state.availability.pg_v"),'ok');
  await click('truchet-next');assert.equal((await state()).group,'pg_v');
  const tip=await evaluate('document.querySelector("#truchet-axis").title');
  assert.ok(tip.includes('D1')&&tip.includes('Gleitachse senkrecht')&&tip.includes('gerade Maschengröße'));
  const alignment=await evaluate("['truchet-family','truchet-orientation','truchet-axis-prev','truchet-axis-next'].map(id=>{const r=document.getElementById(id).getBoundingClientRect();return [r.left,r.right,r.top+r.height/2]})");
  assert.ok(alignment[0][1]<=alignment[1][0]&&Math.abs(alignment[0][2]-alignment[1][2])<2);
  assert.ok(Math.abs(alignment[2][2]-alignment[3][2])<2);
  for(const g of ['p1','p2','p4','p4m']){
    await evaluate("Truchet.configure({group:"+JSON.stringify(g)+"});redraw()");
    assert.ok((await state()).hidden);
  }
  await evaluate("Truchet.configure({group:'pmm_d',quarterSize:2,free:false});redraw()");
  assert.ok(await evaluate("document.querySelector('#truchet-axis option[value=d]').disabled"));
  assert.equal(await evaluate("document.querySelector('#truchet-choices option[value=pmm]').disabled"),false,JSON.stringify(await evaluate("({state:Truchet.state.availability,selected:document.querySelector('#truchet-choices').value})")));
  await evaluate("Truchet.configure({group:'pg_v',quarterSize:4,free:true});redraw()");
  const restored=await evaluate(`(()=>{const snapshot=buildSessionSnapshot(collectSessionState(window.symmetryUi,{buildSizes:true}),Date.now());const parsed=parseSession(serializeSession(snapshot).text);if(!parsed.ok)return parsed;const plan=planSessionRestore(parsed.snapshot,{canvasW,canvasH});if(!plan.ok)return plan;const svg=generateSVGString();Truchet.configure({enabled:false});const apply=applySessionSnapshot(parsed.snapshot,plan.plan,window.sessionUi);redraw();return [apply.ok,Truchet.state.group,Truchet.state.free,svg===generateSVGString()]})()`);
  assert.deepEqual(restored,[true,'pg_v',true,true]);
  console.log('PASS · 12 Gruppen, 4 Einzelrichtungen, getrennte Sperren, Richtungsübernahme, Maus und Tastatur an beiden Steppern, Layout und Tooltips.');
}finally{socket.close();await fetch(new URL('/json/close/'+tab.id,debuggerUrl));}
