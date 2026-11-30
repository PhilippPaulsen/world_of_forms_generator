// Aufruf: node tools/truchet/seed-browser.mjs <DevTools-Port eines lokalen Test-Chrome> [App-Port]
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

const debuggerUrl = new URL('http://127.0.0.1');
debuggerUrl.port = String(Number(process.argv[2]));
const appUrl = new URL('/index.html?mode=advanced&lang=de&v=2&shape=square&ordnung=2&lage=1&group=4%2A&lines=22d&size=4x4',
  'http://127.0.0.1:' + Number(process.argv[3] || 18775));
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
  const {result,exceptionDetails} = await send('Runtime.evaluate',{expression,returnByValue:true});
  if (exceptionDetails) throw Error(exceptionDetails.exception?.description || exceptionDetails.text);
  return result.value;
}
async function key(name,code) {
  const params = {key:name,code:name,windowsVirtualKeyCode:code};
  await send('Input.dispatchKeyEvent',{type:'rawKeyDown',...params});
  await send('Input.dispatchKeyEvent',{type:'keyUp',...params});
}
async function enterSeed(value) {
  await evaluate("document.querySelector('#truchet-seed').select()");
  await send('Input.insertText',{text:String(value)});
  await key('Enter',13);
}
async function clickArrow(up) {
  const {x,y} = await evaluate("(()=>{const r=document.querySelector('#truchet-seed').getBoundingClientRect();return {x:r.right-10,y:r.top+r.height/2}})()");
  const at = {x,y:y+(up?-4:4)};
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',...at});
  await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,...at});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',buttons:0,clickCount:1,...at});
}
async function snapshot() {
  const {field,seed,png} = await evaluate("({field:document.querySelector('#truchet-seed').valueAsNumber,seed:Truchet.state.seed,png:document.querySelector('canvas').toDataURL()})");
  return {field,seed,hash:createHash('sha256').update(Buffer.from(png.split(',')[1],'base64')).digest('hex')};
}

try {
  const {product} = await send('Browser.getVersion');
  console.log(product);
  await send('Emulation.setDeviceMetricsOverride',{width:1200,height:900,deviceScaleFactor:1,mobile:false});
  await send('Network.enable');
  await send('Network.setCacheDisabled',{cacheDisabled:true});
  await send('Page.navigate',{url:appUrl.href});
  for (let i=0;i<150;i++) {
    if (await evaluate("!!document.querySelector('canvas') && !!document.querySelector('.lt-truchet')")) break;
    await delay(100);
  }
  await evaluate("resizeBase(4);showFaces=false;showNodes=false;markerHidden=true;Truchet.configure({enabled:true,quarterOnSquare:true,quarterSize:4,group:'p1',seed:4});redraw()");
  await enterSeed(4);
  const first = await snapshot();
  await enterSeed(5);
  const target = await snapshot();
  assert.equal(first.seed,4);
  assert.equal(target.seed,5);
  assert.notEqual(first.hash,target.hash,'Das Testmotiv muss die beiden Seeds sichtbar unterscheiden.');
  console.log('Enter',first,target);
  for (const [name,up,perform] of [
    ['Maus hoch',true,()=>clickArrow(true)],['Maus runter',false,()=>clickArrow(false)],
    ['Taste hoch',true,()=>key('ArrowUp',38)],['Taste runter',false,()=>key('ArrowDown',40)]
  ]) {
    await enterSeed(up?4:5);
    await perform();
    const actual = await snapshot();
    console.log(name,actual);
    assert.deepEqual(actual,up?target:first,name);
  }
} finally {
  socket.close();
  await fetch(new URL('/json/close/'+tab.id,debuggerUrl));
}
