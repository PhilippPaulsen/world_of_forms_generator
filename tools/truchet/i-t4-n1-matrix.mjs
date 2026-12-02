// Aufruf: node tools/truchet/i-t4-n1-matrix.mjs CHROME-PORT APP-PORT MOTIV DATEI.jsonl
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {connect} from './i-t4-cdp.mjs';

const [port,appPort,motif,file]=process.argv.slice(2);
const samples={lage1:[4,1,'43e,97e,98i,99c'],lage2:[2,2,'65a,75l,77c'],
  'hex-frei':[10,1,'21a'],'hex-drehling':[10,1,'21a']};
const [order,lage,lines]=samples[motif];
const app='http://127.0.0.1:'+appPort;
const tab=await connect(new URL('http://127.0.0.1:'+port));

function inspect(patch){
  const before=performance.now();
  Truchet.configure(patch);redraw();
  const s=Truchet.state,n=s.hexSize,l=s.layer;
  const row={n,group:s.group,free:s.free,seed:s.seed,status:s.error||'ok',ms:Math.round(performance.now()-before)};
  if(s.group!==patch.group||s.free!==patch.free||n!==patch.hexSize||s.seed!==patch.seed)throw Error('Auswahl');
  if(n1Snapshot()!==window.n1Base)throw Error('Basis geändert');
  if(s.error){
    if(additionalLayers.includes(l))throw Error('Altes Ergebnis sichtbar');
    return row;
  }
  const problem=s.problem,board=window.n1Board;
  if(board.length!==6*n*n || !s.free&&!problem.checks.every(checks=>checks.every(check=>check(board,problem.states))))throw Error('Naht oder Plätze');
  const [a,b]=outerCorners,c=centroid;
  const [o,,r,,t]=l.outerCorners,ux=r.x-o.x,uy=r.y-o.y,vx=t.x-o.x,vy=t.y-o.y,det=ux*vy-uy*vx;
  const key=p=>p.map(x=>Math.round(x*1e6)).join(',');
  function periodic(p,q){
    const x=(p[0]+q[0])/2-c.x,y=(p[1]+q[1])/2-c.y;
    const i=Math.floor((x*vy-y*vx)/det+1e-8),j=Math.floor((ux*y-uy*x)/det+1e-8);
    return [p,q].map(([x,y])=>key([x-i*ux-j*vx,y-i*uy-j*vy])).sort().join('|');
  }
  const faces=computeLayerCellFaces().get(additionalLayers.indexOf(l)),expected=new Set();
  let fi=0,maxDelta=0;
  board.forEach((state,i)=>{
    const [u,v,w,z,dx,dy]=problem.sites[i].op,tile=problem.states[state];
    const position=([X,Y,W])=>{
      const x=Number(X)/Number(W),y=Number(Y)/Number(W),pu=u*x+v*y+dx,pv=w*x+z*y+dy;
      return [c.x+pu*(a.x-c.x)+pv*(b.x-c.x),c.y+pu*(a.y-c.y)+pv*(b.y-c.y)];
    };
    for(const e of tile.edges)expected.add(periodic(...e.map(position)));
    for(const f of tile.faces){
      const placed=faces.faces[fi++];
      if(placed.color!==f.color||placed.nodeIds.length!==f.points.length)throw Error('Füllpolygon');
      f.points.forEach((p,k)=>{
        const [x,y]=position(p),q=faces.nodes[placed.nodeIds[k]];
        maxDelta=Math.max(maxDelta,Math.hypot(q.x-x,q.y-y));
      });
    }
  });
  const seg=collectCellSegments(l.connections,l.nodes,faceSheetOverrideOfLayer(l));
  const drawn=new Set(seg.map(q=>periodic([q.x1,q.y1],[q.x2,q.y2])));
  const missing=[...expected].filter(k=>!drawn.has(k)).length,extra=[...drawn].filter(k=>!expected.has(k)).length;
  const period=Math.hypot(ux,uy),wanted=n*Math.hypot(outerCorners[2].x-a.x,outerCorners[2].y-a.y);
  if(maxDelta>1e-7||Math.abs(period-wanted)>1e-7||missing||extra||drawn.size!==seg.length||fi!==faces.faces.length)
    throw Error(JSON.stringify({row,maxDelta,period,wanted,missing,extra,copies:seg.length-drawn.size}));
  return {...row,detected:l.quarterResult.variant,places:board.length,period,segments:seg.length,faces:fi,maxDelta};
}
try{
  await tab.send('Network.enable');
  await tab.send('Network.setBlockedURLs',{urls:['*://bachmann-paulsen.de/fonts/*']});
  await tab.send('Emulation.setDeviceMetricsOverride',{width:1200,height:940,deviceScaleFactor:1,mobile:false});
  // Die Belegung am Schreibpfad beobachten, ohne sie im Produkt oder in der Session zu speichern.
  const source=fs.readFileSync(new URL('../../core/truchet.js',import.meta.url),'utf8').split('\n');
  const line=source.findIndex(l=>l.startsWith('function hexWrite('));
  assert.ok(line>0);
  await tab.send('Debugger.enable');
  await tab.send('Debugger.setBreakpointByUrl',{urlRegex:'core/truchet[.]js',lineNumber:line+1,
    condition:'(window.n1Board=solution.board,false)'});
  await tab.send('Page.navigate',{url:app+'/index.html?mode=advanced&lang=de&v=2&shape=hex&ordnung='+order+'&lage='+lage+'&group=6%2A&lines='+lines});
  for(let i=0;i<300;i++){await delay(60);if(await tab.evaluate('!!window.sessionUi && !!document.querySelector(".lt-truchet")'))break;}
  if(motif.startsWith('hex-')){
    const f=JSON.parse(fs.readFileSync(new URL('./fixtures/i-t4-'+motif+'.json',import.meta.url)));
    await tab.evaluate(`projectGridSpec(${JSON.stringify(f.meta.grid)});rebuildGrid('hex');window.symmetryUi.setCategory('${motif==='hex-frei'?'none':'drehling'}');symmetryMode=${JSON.stringify(f.meta.symmetryMode)};connections=${JSON.stringify(f.geometry.edges)};faceAssignmentsFor('base').clear();for(const a of ${JSON.stringify(f.meta.faceColoring.base)})setFaceAssignment(faceAssignmentsFor('base'),a.trail,a);`);
  }
  await tab.evaluate("Truchet.configure({enabled:false});resizeBase(5);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;markerHidden=true;window.sessionUi.shapeAndInputs();redraw();window.n1Snapshot=()=>JSON.stringify([baseGridSpecNow(),outerCorners,nodes,shapeSizeFactor,canvasW,canvasH]);window.n1Base=n1Snapshot();window.n1Inspect="+inspect.toString());
  const seen=new Set(fs.existsSync(file)?fs.readFileSync(file,'utf8').split('\n').filter(Boolean).map(l=>{
    const r=JSON.parse(l);return [r.n,r.group,r.free,r.seed].join();}):[]);
  for(const n of [1,2,3,4,6,8])for(const group of ['p1','pm_a0','pm_b30','pm_a60','pm_b90','pm_a120','pm_b150','p3','p6m'])
    for(const free of [false,true])for(const seed of [5,17,31]){
      if(seen.has([n,group,free,seed].join()))continue;
      const patch={enabled:true,quarterOnSquare:true,group,hexSize:n,free,seed};
      const r=await tab.evaluate('n1Inspect('+JSON.stringify(patch)+')');
      assert.ok(['ok','seam','fixed','composition','limit','nodes','capacity','partition'].includes(r.status),JSON.stringify(r));
      if(r.status==='ok'){
        const d=r.detected.split('_')[0];
        if(group==='p3')assert.ok(['p3','p31m','p3m1','p6','p6m','continuous-plane'].includes(d));
        if(group==='p6m')assert.ok(['p6m','continuous-plane'].includes(d));
        if(group.startsWith('pm'))assert.ok(['pm','cm','pmm','pmg','cmm','p31m','p3m1','p6m','continuous-plane','continuous-line'].includes(d));
      }
      fs.appendFileSync(file,JSON.stringify({motif,...r})+'\n');
    }
}finally{await tab.close();}
