const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'../..');
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'});
test('I-T4: exakter Rendereranschluss und freigegebene Änderungspfade',()=>{
  const text=git('diff','--no-ext-diff','--no-textconv','--unified=0','114a100a','--','core/tiling.js');
  const hunks=text.slice(text.indexOf('@@'));
  assert.deepEqual(hunks.split('\n').filter(l=>l.startsWith('@@')),[
    '@@ -183 +183,3 @@ function computeLayerCellFaces() {',
    '@@ -186,0 +189,4 @@ function computeLayerCellFaces() {'
  ]);
  assert.equal(createHash('sha256').update(hunks).digest('hex'),'e1f5f8c150031371548bda715112c0cde63cef63f7d7ee403f5f9b6f9491d9b6');
  const paths=git('diff','--name-only','13a6da13').trim().split('\n').filter(Boolean);
  for(const file of paths)assert.match(file,/^(core\/(truchet|tiling)\.js|ui-(truchet|i18n)\.js|index\.html|reports\/i-t4[^/]*\.md|tools\/truchet\/(i-t4[^/]+|fixtures\/i-t4[^/]+|nachweise\/i-t4a\/.+))$/);
  for(const file of git('ls-files','--others','--exclude-standard').trim().split('\n').filter(Boolean))
    assert.match(file,/^(reports\/i-t4[^/]*\.md|tools\/truchet\/(i-t4[^/]+|fixtures\/i-t4[^/]+|nachweise\/i-t4a\/.+))$/);
});
const ctx=vm.createContext({});
const source=fs.readFileSync(path.join(root,'core/truchet.js'),'utf8');
vm.runInContext(source.replace('return {lists,squareGroups,compile,','return {hexSites,hexMesh,hexPlaces,hexSolve,hexDetect,hexTrace,hexTileStates,triVerts,triMaps,d6,point,hexGenerators,hexMod,lists,squareGroups,compile,'),ctx);
const api=vm.runInContext('Truchet',ctx);
const pt=(x,y,w=1)=>api.point(BigInt(x),BigInt(y),BigInt(w));
test('6n² Plätze, zwei Seitenpartner und sechs verschiedene Plätze an jeder Ecke',()=>{
  for(const n of [1,2,6,8,16]){
    const sites=api.hexSites(n);
    assert.equal(sites.length,6*n*n);
    const stars=new Map();
    for(const [i,s] of sites.entries())for(const p of s.verts){
      const k=api.hexMod(p,n).join();if(!stars.has(k))stars.set(k,new Set());stars.get(k).add(i);
    }
    assert.equal(stars.size,3*n*n);
    for(const star of stars.values())assert.equal(star.size,6);
    assert.ok(api.hexMesh(n,sites).every(checks=>checks.length===6));
  }
});
test('Regel C: einzelnes Eckende und ungleiche Vielfachheiten über die periodische Naht',()=>{
  const sites=api.hexSites(1),checks=api.hexMesh(1,sites),board=[0,0,0,0,0,0];
  const empty=()=>({profiles:[['',''],['',''],['','']],cornerEnds:new Set()});
  const states=[empty(),empty(),empty()];states[1].cornerEnds.add(1);
  board[0]=1;assert.ok(checks.flat().some(fn=>!fn(board,states)));
  const corner=api.hexMod(sites[0].verts[1],1).join();
  const j=sites.findIndex((s,i)=>i>0&&s.verts.some(v=>api.hexMod(v,1).join()===corner));
  states[2].cornerEnds.add(sites[j].verts.findIndex(v=>api.hexMod(v,1).join()===corner));board[j]=2;
  assert.ok(checks.flat().every(fn=>fn(board,states)));
  states[1].profiles[1]=['1/2;1/2','1/2;1/2'];assert.ok(checks.flat().some(fn=>!fn(board,states)));
});
test('Gefärbter chiraler Inhalt hat sechs Zustände, alle Deckabbildungen erhalten den Platz',()=>{
  const points=[pt(0,0),pt(2,0,3),pt(1,3,5)];
  const states=api.hexTileStates({edges:[[points[0],points[1]]],faces:[{points,color:'#c81e28'}]});
  assert.equal(states.length,6);
  for(const s of states)assert.equal(new Set(s.turns).size,6);
  const sites=api.hexSites(2),pl=api.hexPlaces(2,sites);
  for(const m of api.d6)for(const t of pl.translations){
    const op=[...m.slice(0,4),...t],targets=sites.map((_,i)=>pl.move(i,op));
    assert.equal(new Set(targets.map(e=>e[0])).size,sites.length);assert.ok(targets.every(e=>e[1]>=0));
  }
});
test('Exakter periodischer Vergleich erkennt geteilte Strecken und gebrochene Verschiebungen',()=>{
  const line=(a,b)=>({e:[a,b],tag:'line',weight:1});
  const e=[line(pt(0,0),pt(1,0))],split=[line(pt(0,0),pt(1,0,7)),line(pt(1,0,7),pt(1,0))];
  assert.equal(api.hexTrace(e,1).key,api.hexTrace(split,1).key);
  assert.notEqual(api.hexTrace(e,1).key,api.hexTrace([line(pt(0,0),pt(999,0,1000))],1).key);
  assert.equal(api.hexDetect([],1),'continuous-plane');
});
test('Dreizähliges Motiv mit Endpunkten genau auf der Periodennaht',()=>{
  const motif=[];
  for(const [a,b,c,d] of [api.d6[0],api.d6[4],api.d6[8]]){
    const map=([x,y,w])=>api.point(BigInt(a)*x+BigInt(b)*y,BigInt(c)*x+BigInt(d)*y,w);
    motif.push({e:[pt(1,1),pt(2,1,5)].map(map),tag:'line',weight:1});
  }
  assert.equal(api.hexDetect(motif,1),'p3');
});
test('Direkte Compileraufrufe melden Kurven und Freihandlinien vor dem Zeichnen',()=>{
  try{
    for(const kind of ['curve','free']){
      ctx.curveType={kind};
      for(const shape of ['square','triangle','hex'])
        assert.throws(()=>api.compile({shape},'p1',5,1),/curve/);
    }
  }finally{delete ctx.curveType;}
});
