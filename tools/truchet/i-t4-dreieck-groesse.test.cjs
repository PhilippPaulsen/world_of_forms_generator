const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
test('Dreieck: dieselbe physische Kante bei 4n² Plätzen und unverändertem Basisgitter',()=>{
  const ctx=vm.createContext({performance,SESSION_MAX_FREE_NODES:5000,showFaces:true,baseAutoFill:false,lineStyle:{visible:true}});
  for(const name of ['forms','truchet'])vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../../core',name+'.js'),'utf8'),ctx);
  const api=vm.runInContext('Truchet',ctx);
  const spec={shape:'triangle',ordnung:2,lage:1};
  const source={...ctx.buildGrid(spec,{sizeFactor:5,canvasW:600,canvasH:600}),shape:'triangle',
    gridSpec:spec,canvasW:600,canvasH:600,shapeSizeFactor:5,symmetryMode:'none',faceSnapshot:[{nodes:[],faces:[]}]};
  const [a,b,c]=source.outerCorners,mid=(p,q)=>({x:(p.x+q.x)/2,y:(p.y+q.y)/2});
  const ids=[a,b,c,mid(a,b),mid(b,c),mid(c,a)].map(p=>source.nodes.find(q=>Math.hypot(p.x-q.x,p.y-q.y)<1e-8).id);
  source.connections=[[0,1],[1,2],[2,0],[3,4],[4,5],[5,3]].map(e=>e.map(i=>ids[i]));
  const before=JSON.stringify(source);
  for(const n of [1,2,3,4,6,8]){
    const layer=api.compile(source,'p6m',5,n,true),nodes=new Map(layer.nodes.map(p=>[p.id,p]));
    assert.equal(layer.quarterResult.places,4*n*n);
    const lengths=layer.connections.map(([a,b])=>Math.hypot(nodes.get(a).x-nodes.get(b).x,nodes.get(a).y-nodes.get(b).y));
    assert.ok(lengths.length>0&&lengths.every(v=>Math.abs(v-60)<1e-8),'n='+n);
    assert.equal(JSON.stringify(source),before);
  }
});
