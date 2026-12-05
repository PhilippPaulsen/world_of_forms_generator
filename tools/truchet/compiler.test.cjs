const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const ctx=vm.createContext({});
for(const file of ['forms','truchet'])vm.runInContext(fs.readFileSync(path.join(root,'core',file+'.js'),'utf8'),ctx);
const api=vm.runInContext('Truchet',ctx);
function sheet(shape,ordnung,lage){
  const gridSpec={shape,ordnung,lage},grid=ctx.buildGrid(gridSpec,{sizeFactor:4,canvasW:600,canvasH:600});
  return {...grid,shape,gridSpec,shapeSizeFactor:4,canvasW:600,canvasH:600,symmetryMode:'none',connections:[]};
}
for(const shape of Object.keys(api.lists))test(shape+' mit echtem App-Asset',()=>{
  const s=sheet(shape,2,1);
  // Linien im Inneren erlauben einen direkten Vergleich der gekachelten Motive.
  const b=ctx.buildGridNodes(s.gridSpec);
  const ids=shape==='hex'?b.filter(p=>Math.max(Math.abs(p.u),Math.abs(p.v),Math.abs(p.u+p.v))<2):b;
  s.connections=[[ids[0].id,ids[1].id],[ids[1].id,ids[2].id]];
  if(shape==='square')s.connections=[[2,5],[4,5],[5,6],[5,8]];
  for(const group of api.lists[shape]){
    const layer=api.compile(s,group,17);
    assert.ok(layer.connections.length>0,group);
    const known=new Set(layer.nodes.map(p=>p.id));
    assert.ok(layer.connections.flat().every(id=>known.has(id)));
    assert.deepEqual(api.compile(s,group,17).connections,layer.connections);
  }
});
test('Beide Hex-Referenzen mit ihren Liniencodes',()=>{
  for(const f of ['symmetry','orbits'])vm.runInContext(fs.readFileSync(path.join(root,'core',f+'.js'),'utf8'),ctx);
  for(const [lage,n,lines] of [[1,4,['43e','97e','98i','99c']],[2,2,['65a','75l','77c']]]){
    const s=sheet('hex',n,lage),parsed=ctx.parseTransportV2({...s.gridSpec,group:'6*',lines});
    s.connections=ctx.transportConnectionsV2(parsed.pattern);s.symmetryMode=parsed.pattern.symmetryMode;
    for(const g of api.lists.hex){const l=api.compile(s,g,7);assert.ok(l.connections.length>0);assert.equal(l.gridSpec.lage,lage);}
  }
});
