// Jeder Prüflauf besitzt einen eigenen Chrome-Tab. Das Profil wird vom Aufrufer gewählt.
export async function connect(debuggerUrl){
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
  return {send,evaluate,close:async()=>{socket.close();await fetch(new URL('/json/close/'+tab.id,debuggerUrl));}};
}

// Optionaler Worker-Betrieb für die Matrizen: TRUCHET_WORKER=1 lässt jede Konfiguration im (dauerhaften) Worker rechnen
// und wartet vor dem Auslesen auf das Ergebnis. Ohne die Variable bleibt alles synchron wie bisher.
export const workerShim=process.env.TRUCHET_WORKER==='1'?`(()=>{window.__W=true;const c=Truchet.configure;
 Truchet.configure=function(p){return c.call(this,p&&p.enabled!==false?{...p,useWorker:true}:p)};
 window.__settle=async()=>{await new Promise(r=>setTimeout(r,0));for(let i=0;i<40000&&Truchet.state&&Truchet.state.phase&&Truchet.state.phase!=='cancelled';i++)await new Promise(r=>setTimeout(r,2));};})()`
 :`window.__settle=async()=>{}`;

// Bereitschaft der Seite: alle klassischen Skripte geladen und das Gitter gebaut. `layerApi` allein genügt nicht: bei vielen
// gleichzeitigen Tabs ist es schon da, während Funktionen anderer Skripte noch fehlen oder das Gitter noch leer ist
// (Folge: ReferenceError und "Cannot read properties of undefined (reading 'x')" in hexSource beim ersten Versuch).
export const readyExpression=`document.readyState==='complete'&&!!window.layerApi&&!!document.querySelector('.lt-truchet')&&!!window.symmetryUi
 &&['resizeBase','projectGridSpec','rebuildGrid','redraw','generateSVGString','computeCellFaces','drawTessellation','validateGridSize','netWarpBaseNow','drawCurvedBezier','drawConnectionWithSymmetry'].every(n=>typeof window[n]==='function')
 &&typeof OSTWALD_GRAY_LETTERS!=='undefined'&&Array.isArray(outerCorners)&&outerCorners.length>=3&&outerCorners.every(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y))`;
export async function waitReady(evaluate,limitMs=30000){
  const start=Date.now();let good=0;
  while(Date.now()-start<limitMs){
    let ok=false;try{ok=await evaluate(readyExpression);}catch(e){}
    good=ok?good+1:0;if(good>=2)return;
    await new Promise(r=>setTimeout(r,60));
  }
  throw Error('Seite nicht bereit');
}
