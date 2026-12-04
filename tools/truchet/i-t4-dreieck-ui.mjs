// UI- und Sitzungsrundlauf an der laufenden App mit dem Kontrollmotiv aus der Sichttest-Anleitung.
import {connect} from './i-t4-cdp.mjs';
import assert from 'node:assert/strict';
const [port,app]=process.argv.slice(2);
const tab=await connect(new URL('http://127.0.0.1:'+port));
async function exercise(){
  const el=id=>document.getElementById('truchet-'+id);
  const wait=async()=>{
    for(let i=0;i<5000 && Truchet.state?.phase && Truchet.state.phase!=='cancelled';i++)await new Promise(r=>setTimeout(r,10));
    if(Truchet.state?.phase)throw Error('Auftrag blieb offen');
  };
  resizeBase(5);showFaces=true;showNodes=false;baseAutoFill=false;lineStyle.visible=true;
  const [a,b,c]=outerCorners,mid=(p,q)=>({x:(p.x+q.x)/2,y:(p.y+q.y)/2});
  const ids=[a,b,c,mid(a,b),mid(b,c),mid(c,a)].map(p=>nodes.find(q=>Math.hypot(p.x-q.x,p.y-q.y)<1e-6).id);
  connections=[[0,1],[1,2],[2,0],[3,4],[4,5],[5,3]].map(e=>e.map(i=>ids[i]));
  symmetryMode='none';redraw();document.querySelector('.lt-truchet').click();await wait();
  const groups=[];
  for(let i=0;i<Object.keys(Truchet.triangleFamilies).length;i++){
    const s=Truchet.state;
    groups.push([s.group,el('orientation').hidden,el('choices').title,s.error||s.layer?.quarterResult?.variant]);
    const axes=Truchet.triangleFamilies[s.group.split('_')[0]].length;
    if(axes>1){
      for(let j=0;j<axes;j++){el('axis-next').click();await wait();groups.push([Truchet.state.group,el('orientation').hidden,el('axis').title]);}
    }
    el('next').click();await wait();
  }
  const size=el('size'),set=async v=>{size.value=v;size.dispatchEvent(new Event('change'));await wait();};
  const image=generateSVGString();await set(2);
  const n2=generateSVGString(),saved=buildSessionSnapshot(collectSessionState(window.symmetryUi,{buildSizes:true}),0);
  const plan=planSessionRestore(saved,{canvasW,canvasH});if(!plan.ok)throw Error(JSON.stringify(plan));
  Truchet.configure({enabled:false});
  const restoration=applySessionSnapshot(saved,plan.plan,window.sessionUi);
  if(!restoration.ok)throw Error(JSON.stringify(restoration));await wait();
  const restored=generateSVGString()===n2;await set(1);
  return {groups,restored,back:generateSVGString()===image,session:saved.settings.truchet,fallback:!!Truchet.state.fallback};
}
try{
  await tab.send('Page.navigate',{url:'http://127.0.0.1:'+app+'/index.html?mode=advanced&lang=de&v=2&shape=triangle&ordnung=10&lage=1'});
  for(let i=0;i<200;i++){await new Promise(r=>setTimeout(r,60));if(await tab.evaluate('!!window.layerApi'))break;}
  const result=await tab.evaluate('('+exercise+')()');console.log(JSON.stringify(result));
  const expected=['p1','p2'];
  for(const [family,axes] of [['pmm',['a0','b30','a60']],['pmg',['a0','b30','a60','b90','a120','b150']],['pgg',['a0','b30','a60']],['cmm',['a0','b30','a60']]])
    expected.push(...axes.map(a=>family+'_'+a),family+'_'+axes[0]);
  expected.push('p6','p6m');
  assert.deepEqual(result.groups.map(g=>g[0]),expected);
  assert.ok(result.groups.every(([g,hidden,text])=>hidden===!/^(pmm|pmg|pgg|cmm)/.test(g)&&text.includes('Zentrum der Ausgangsmasche')));
  assert.ok(result.restored&&result.back&&!result.fallback);
}finally{await tab.close();}
