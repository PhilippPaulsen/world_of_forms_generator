// Die dritte URL enthält das unveränderte Git-Archiv 9fbbfb5f.
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {createHash} from 'node:crypto';
import {connect} from './i-t4-cdp.mjs';
import {readFileSync} from 'node:fs';
const [debug,newPort,oldPort]=process.argv.slice(2);
const tab=await connect(new URL('http://127.0.0.1:'+debug));
const hash=text=>createHash('sha256').update(text).digest('hex');
async function open(port){
  await tab.send('Page.navigate',{url:`http://127.0.0.1:${port}/index.html?mode=advanced&lang=de&v=2&shape=hex&ordnung=4&lage=1&group=6%2A&lines=43e,97e,98i,99c`});
  for(let i=0;i<200;i++){await delay(60);if(await tab.evaluate('!!window.sessionUi && !!document.querySelector(".lt-truchet")'))break;}
  await tab.evaluate('Truchet.configure({enabled:false});resizeBase(5);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;redraw();');
}
const snapshot='serializeSession(buildSessionSnapshot(collectSessionState(window.symmetryUi,{buildSizes:true}),0)).text';
async function restore(text){
  return tab.evaluate(`(()=>{const parsed=parseSession(${JSON.stringify(text)});if(!parsed.ok)throw Error(JSON.stringify(parsed));
    const plan=planSessionRestore(parsed.snapshot,{canvasW,canvasH});if(!plan.ok)throw Error(JSON.stringify(plan));
    Truchet.configure({enabled:false});const r=applySessionSnapshot(parsed.snapshot,plan.plan,window.sessionUi);
    if(!r.ok)throw Error(JSON.stringify(r));redraw();return Truchet.state.error||'ok';})()`);
}
const patch='Truchet.configure({enabled:true,quarterOnSquare:true,group:"p1",free:true,seed:17,hexSize:2});redraw();';
try{
  await tab.send('Network.enable');await tab.send('Network.setBlockedURLs',{urls:['*://bachmann-paulsen.de/fonts/*']});
  await tab.send('Emulation.setDeviceMetricsOverride',{width:1200,height:940,deviceScaleFactor:1,mobile:false});
  await open(oldPort);await tab.evaluate(patch);
  const old=await tab.evaluate(snapshot),oldImage=hash(await tab.evaluate('generateSVGString()'));
  await open(newPort);await tab.evaluate(patch);
  const fresh=await tab.evaluate(snapshot),freshImage=hash(await tab.evaluate('generateSVGString()'));
  assert.notEqual(freshImage,oldImage);
  for(const session of [fresh,old]){
    assert.equal(await restore(session),'ok');
    assert.equal(hash(await tab.evaluate('generateSVGString()')),freshImage);
  }
  const oldJson=JSON.parse(old),freshJson=JSON.parse(fresh);
  assert.deepEqual(oldJson.settings.truchet,freshJson.settings.truchet);
  assert.deepEqual(Object.keys(oldJson.layers[0]).sort(),Object.keys(freshJson.layers[0]).sort());
  assert.equal(oldJson.schema,2);assert.equal(freshJson.schema,2);
  const ui=await tab.evaluate(`(()=>{
    const size=document.getElementById('truchet-size'),seed=document.getElementById('truchet-seed');
    function change(input,value){input.value=value;input.dispatchEvent(new Event('change',{bubbles:true}));redraw()}
    change(size,1);const before=generateSVGString(),base=JSON.stringify([baseGridSpecNow(),outerCorners,nodes,shapeSizeFactor]);
    change(size,2);change(size,1);
    const s=Truchet.state,back=before===generateSVGString() && s.seed===17 && s.group==='p1' && s.free && base===JSON.stringify([baseGridSpecNow(),outerCorners,nodes,shapeSizeFactor]);
    Truchet.configure({group:'pm_b30',seed:5,free:true});redraw();
    const t=performance.now();change(size,2);const ms=performance.now()-t;
    const message=document.getElementById('truchet-status').textContent,reason=s.error,parked=!additionalLayers.includes(s.layer);
    change(seed,31);const newSeed=s.seed;
    change(size,1);document.querySelector('#truchet-prev').click();redraw();
    return {back,ms,reason,message,parked,newSeed,after:s.group,size:s.hexSize,recovered:!s.error && additionalLayers.includes(s.layer)};
  })()`);
  assert.ok(ui.back&&ui.parked&&ui.recovered);
  assert.equal(ui.reason,'limit');assert.match(ui.message,/nicht nachgewiesen/i);
  assert.equal(ui.newSeed,31);assert.equal(ui.size,1);
  const budget=await tab.evaluate(`Truchet.configure({group:'p1',hexSize:8});redraw();
    [Truchet.state.error,document.getElementById('truchet-status').textContent]`);
  assert.equal(budget[0],'capacity');assert.match(budget[1],/nicht nachgewiesen/i);
  const fixture=JSON.parse(readFileSync(new URL('./fixtures/i-t4-hex-drehling.json',import.meta.url)));
  const excluded=await tab.evaluate(`Truchet.configure({enabled:false});
    projectGridSpec(${JSON.stringify(fixture.meta.grid)});rebuildGrid('hex');window.symmetryUi.setCategory('drehling');
    symmetryMode='rotation3';connections=${JSON.stringify(fixture.geometry.edges)};faceAssignmentsFor('base').clear();
    for(const a of ${JSON.stringify(fixture.meta.faceColoring.base)})setFaceAssignment(faceAssignmentsFor('base'),a.trail,a);
    Truchet.configure({quarterOnSquare:true,group:'p6m',hexSize:1,seed:5,free:false});redraw();
    [Truchet.state.error,document.getElementById('truchet-status').textContent]`);
  assert.equal(excluded[0],'fixed');assert.match(excluded[1],/geometrisch nicht erfüllbar/i);
  console.log(JSON.stringify({schema:freshJson.schema,settings:freshJson.settings.truchet,oldImage,freshImage,restored:true,ui,budget,excluded}));
}finally{await tab.close();}
