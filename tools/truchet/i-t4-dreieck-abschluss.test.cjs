// I-T4 C1a: Abschlusseigenschaft der flip-freien Erzeuger auf dem Dreiecks-Torus (Tabelle 1.2 des M4-Plans).
// Je Id und n: Erzeuger aus hexGenerators, Abschluss (Matrix + Verschiebung modulo n) ist endlich, nicht größer als |Punktgruppe|·n²,
// die Zellen werden auf Zellen abgebildet und das Orbitbild dreier Zufallssegmente wird von hexDetect als erwartete Gruppe erkannt.
const test=require('node:test');
const assert=require('node:assert/strict');
const T=require('./i-t4-intern.cjs')();
const {I,hexDetect,movedTrace,point,hexGenerators,hexPlaces,triangleMod,triVerts,act,product,hexVariants}=T;
const plus=(a,b)=>[a[0]+b[0],a[1]+b[1]],mod=(x,n)=>((x%n)+n)%n;
const sitesFor=n=>{const s=[];for(let x=0;x<n;x++)for(let y=0;y<n;y++)for(const down of [0,1]){
  const op=down?[-1,0,0,-1,x+1,y+1]:[1,0,0,1,x,y],verts=triVerts.map(p=>act(op,p));s.push({op,verts,center:verts.reduce(plus,[0,0])});}return s;};
const red=(op,n)=>[op[0],op[1],op[2],op[3],mod(op[4],n),mod(op[5],n)];
function closure(ops,n){
  const id=[1,0,0,1,0,0],seen=new Map([[id.join(),id]]),queue=[id];
  while(queue.length){const g=queue.shift();for(const o of ops){const h=red(product(o,g),n),k=h.join();if(!seen.has(k)){seen.set(k,h);queue.push(h);if(seen.size>20000)throw Error('Abschluss zu groß');}}}
  return [...seen.values()];
}
let seed=7;const rnd=()=>((seed=(seed*1103515245+12345)&0x7fffffff)/0x7fffffff);
const D=1009n,base=[0,1,2].map(()=>{const p=()=>point(BigInt(Math.floor(rnd()*900)+5),BigInt(Math.floor(rnd()*900)+5),D);return {e:[p(),p()],tag:'line',weight:1};});
function detect(G,n){
  const local=G.flatMap(g=>movedTrace(base,[g[0],g[1],g[2],g[3],0,0],point(BigInt(g[4]),BigInt(g[5]),1n)));
  return hexDetect([0,1,2].flatMap(k=>movedTrace(local,I,point(BigInt(k*n),0n,1n))),n);
}
const point_order={p1:1,p2:2,pm:2,pg:2,cm:2,pmm:4,pmg:4,pgg:4,cmm:4,p3:3,p3m1:6,p31m:6,p6:6,p6m:12};
const neighbour={p3m1_A:'p31m_A',p31m_B:'p3m1_B'};
function expected(id){
  const [f,a]=id.split('_');
  if(neighbour[id])return {only:[neighbour[id]]};
  if(f==='pm')return {only:['cm_'+a]};
  if(f==='pmm')return {only:['cmm_'+a]};
  if(['pg','pmg','pgg'].includes(f))return {mixed:true,allowed:g=>g===id||/^(cm|cmm|pmg)_/.test(g)};
  return {only:[id]};
}
for(const n of [2,4,6]){
  test('Abschluss und Orbitbild, n='+n,{timeout:600000},()=>{
    const sites=sitesFor(n),places=hexPlaces(n,sites,triangleMod);
    for(const id of hexVariants){
      const exp=expected(id),family=id.split('_')[0],mixed=!!exp.mixed;
      // gemischte Familien: bei n = 2 und 4 alle Erzeuger (Existenz eines exakten), sonst die ersten 6
      const limit=mixed&&n<=4&&family!=='pgg'||mixed&&n===2?1e9:6;
      let tried=0,exact=0;const seen=new Set();
      for(const {ops} of hexGenerators(id,n,places.translations)){
        const key=ops.map(op=>red(op,n).join()).join('|');
        if(seen.has(key))continue;seen.add(key);
        if(++tried>limit)break;
        for(const op of ops)for(let i=0;i<sites.length;i++){const [j,t]=places.move(i,op);assert.ok(j!==undefined&&t>=0,id+' n='+n+': Zelle nicht auf Zelle');}
        const G=closure(ops,n);
        assert.ok(G.length<=point_order[family]*n*n,id+' n='+n+': Ordnung '+G.length);
        const got=detect(G,n);
        if(mixed){assert.ok(exp.allowed(got),id+' n='+n+' erkannt '+got);if(got===id)exact++;}
        else assert.ok(exp.only.includes(got),id+' n='+n+': erkannt '+got+', erwartet '+exp.only);
      }
      assert.ok(tried>0,id+' n='+n+': kein Erzeuger');
      if(mixed&&limit>1e8&&family!=='pgg'||mixed&&n===2)assert.ok(exact>0,id+' n='+n+': kein exakter Erzeuger');
    }
  });
}
