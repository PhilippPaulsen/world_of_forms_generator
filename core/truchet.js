// Periodische Motive auf dem regulären Formorgel-Gitter. Geometrie und Anschlussfilter nach P-T.
const Truchet = (() => {
const mod = (x,n) => ((x % n) + n) % n;

// Affine Isometrie [a,b,c,d,e,f] auf ganzzahligen Sechstel-Zählern.
const I=[1,0,0,1,0,0], R4=[0,-1,1,0,0,0], R6=[0,-1,1,1,0,0];
const MX=[1,0,0,-1,0,0], HEX_M=[1,1,0,-1,0,0];
function act([a,b,c,d,e,f],[u,v]) {return [a*u+b*v+e,c*u+d*v+f];}
function product([a,b,c,d,e,f],[g,h,i,j,k,l]) {
  return [a*g+b*i,a*h+b*j,c*g+d*i,c*h+d*j,a*k+b*l+e,c*k+d*l+f];
}
function closure(gens,period,strip=false) {
  const ops=[I], seen=new Set([I.join()]);
  for (const op of ops) for (const gen of gens) {
    const t=product(gen,op);
    t[4]=mod(t[4],period);
    if(!strip) t[5]=mod(t[5],period);
    if(!seen.has(t.join())) { seen.add(t.join()); ops.push(t); }
    if(ops.length>24) throw Error('Unendlicher Zellorbit');
  }
  return ops;
}

const edgeKey=([a,b])=>[a.join(),b.join()].sort().join('|');
function uniqueEdges(edges) {return [...new Map(edges.map(e=>[edgeKey(e),e])).values()];}

const plus=([x,y],[u,v])=>[x+u,y+v];
const minus=([x,y],[u,v])=>[x-u,y-v];
const times=([x,y],s)=>[x*s,y*s];
const cross=([x,y],[u,v])=>x*v-y*u;
const hexCorners=[[-1,1],[0,1],[1,0],[1,-1],[0,-1],[-1,0]];
function corners(shape,n) {
 const verts=shape==='hex'?hexCorners:shape==='square'?[[0,0],[1,0],[1,1],[0,1]]:[[0,0],[1,0],[0,1]];
 return verts.map(p=>times(p,n));
}
function periods(shape,n) {
 const basis=shape==='hex'?[[1,1],[-1,2]]:[[1,0],[0,1]];
 return basis.map(p=>times(p,n));
}

function clip([a,b],polygon) {
 const sign=Math.sign(cross(minus(polygon[1],polygon[0]),minus(polygon[2],polygon[1])));
 let lo=[0,1], hi=[1,1];
 const less=(p,q)=>p[0]*q[1]<q[0]*p[1];
 for(let i=0;i<polygon.length;i++){
   const p=polygon[i], side=minus(polygon[(i+1)%polygon.length],p);
   const h=sign*cross(side,minus(a,p)), k=sign*cross(side,minus(b,p));
   if(h<0&&k<0)return null;
   if(h<0){const t=[-h,k-h];if(less(lo,t))lo=t;}
   if(k<0){const t=[h,h-k];if(less(t,hi))hi=t;}
 }
 if(!less(lo,hi))return null;
 const at=([m,n])=>a.map((v,i)=>(v*n+(b[i]-v)*m)/n);
 return [at(lo),at(hi)];
}

function fromExport(data) {
 if(data.formatVersion!==2) throw Error('Formorgel-Export Version 2 erforderlich');
 const {grid,symmetryMode}=data.meta, nodes=new Map(data.geometry.nodes.map(n=>[n.id,n]));
 const connections=data.geometry.edges.map(e=>e.map(id=>{
   const p=nodes.get(id);
   if(!p||![p.u*6,p.v*6].every(Number.isSafeInteger))throw Error('Motiv benötigt Gitterkoordinaten');
   return [p.u,p.v];
 }));
 const asset={shape:grid.shape,order:grid.ordnung,connections,symmetryMode};
 if(!symmetryMode||symmetryMode==='none')return asset;
 const mirror=grid.shape==='triangle'?[0,1,1,0]:grid.shape==='square'?[-1,0,0,1]:[-1,-1,0,1];
 const rotations=states(asset).filter(({op:[a,b,c,d]})=>a*d-b*c===1)
   .filter(({op:[a,b,c,d]})=>symmetryMode==='reflection_only'?a+d===2:
     grid.shape==='hex'&&symmetryMode.endsWith('3')?a+d===2||a+d===-1:true);
 const reflected=symmetryMode.includes('reflection');
 const center=grid.shape==='hex'?[0,0]:[1,1].map(()=>grid.ordnung/(grid.shape==='square'?2:3));
 const reflect=p=>plus(act([...mirror,0,0],minus(p,center)),center).map(x=>Math.round(x*6)/6);
 asset.connections=uniqueEdges(rotations.flatMap(s=>reflected?
   [...s.connections,...s.connections.map(e=>e.map(reflect))]:s.connections));
 return asset;
}

function states(asset) {
 const {shape,order:n,connections}=asset;
 const center=shape==='hex'?[0,0]:shape==='square'?[n/2,n/2]:[n/3,n/3];
 const verts=corners(shape,n);
 const K=verts.length,result=[];
 const step=shape==='triangle'?product(R6,R6):shape==='square'?R4:R6;
 const mirror=shape==='triangle'?[0,1,1,0,0,0]:shape==='square'?MX:HEX_M;
 let rotation=I;
 for(let r=0;r<K;r++){
  for(const m of [0,1]){
   const op=m?product(rotation,mirror):rotation;
   const c=center.map(x=>6*x);
   const transform=p=>plus(act(op,minus(p.map(x=>6*x),c)),c).map(x=>x/6);
   result.push({r,m,op,corners:verts.map(transform),connections:connections.map(e=>e.map(transform))});
  }
  rotation=product(step,rotation);
 }
 return result;
}
const signature=edges=>uniqueEdges(edges).map(edgeKey).sort().join(';');

const orbitStates=a=>[...new Map(states(a).map(s=>[signature(s.connections),s])).values()];
function edgeSignatures(asset,verts=corners(asset.shape,asset.order)) {
 return verts.map((p,i)=>{
   const d=minus(verts[(i+1)%verts.length],p), axis=d[0]?0:1;
   const hits=new Set();
   for(const e of asset.connections) for(const q of e){
     const v=minus(q,p),t=v[axis]/d[axis];if(cross(v,d)===0&&t>=0&&t<=1)hits.add(t);
   }
   return [...hits].sort((a,b)=>a-b);
 });
}

// Beide Seiten einer periodischen Kante bekommen denselben Schlüssel und dieselbe Laufrichtung.
function tileSides(vertices,center,signatures,ops,[u,v]){
 const det=cross(u,v), sides=new Map();
 for(const op of ops){
   const apply=p=>act(op,p.map(x=>Math.round(6*x)));
   const points=vertices.map(apply),inside=apply(center);
   for(let i=0;i<points.length;i++){
     let a=points[i],b=points[(i+1)%points.length];
     const reverse=a[0]>b[0]||a[0]===b[0]&&a[1]>b[1];
     if(reverse)[a,b]=[b,a];
     const d=minus(b,a),side=cross(d,minus(inside,a))>0?1:0;
     const anchor=minus(minus(a,times(u,Math.floor(cross(a,v)/det))),times(v,Math.floor(cross(u,a)/det)));
     const key=anchor.join()+'|'+d.join();
     if(!sides.has(key))sides.set(key,[null,null]);
     const pair=sides.get(key);pair[side]??=new Set();
     for(const t of signatures[i])pair[side].add(Math.round((reverse?1-t:t)*Math.max(Math.abs(d[0]),Math.abs(d[1]))));
   }
 }
 return [...sides].flatMap(([key,pair])=>pair.flatMap((set,side)=>set?[{key,side,sig:[...set].sort((a,b)=>a-b).join()}]:[]));
}
function matches(sides){
 const seen=new Map();
 for(const {key,sig} of sides){if(seen.has(key)&&seen.get(key)!==sig)return false;seen.set(key,sig);}
 return true;
}
function chooseMatched(domains){
 function solve(todo,assigned){
   if(!todo.length)return [];
   const remaining=todo.map(domain=>domain.filter(c=>c.sides.every(({key,sig})=>!assigned.has(key)||assigned.get(key)===sig)));
   remaining.sort((a,b)=>a.length-b.length);
   for(const candidate of remaining[0]){
     const next=new Map(assigned);
     for(const {key,sig} of candidate.sides)next.set(key,sig);
     const rest=solve(remaining.slice(1),next);if(rest)return [candidate,...rest];
   }
   return null;
 }
 const result=solve(domains.map(d=>d.filter(c=>matches(c.sides))),new Map());
 if(!result)throw Error('Keine Belegung mit passenden periodischen Anschlüssen');
 return result;
}

function rng(seed){
 let h=2166136261;
 for(const c of String(seed))h=Math.imul(h^c.charCodeAt(0),16777619);
 return ()=>{h=(Math.imul(1664525,h)+1013904223)>>>0;return h/4294967296;};
}
// S6 und die gemessene Erreichbarkeit der gekachelten App-Grundformen.
const lists = {
  square: ['p1','p2','pgg','p4','pmm','p4m','p4g'],
  hex: ['p3','p3m1','p31m','p6','p6m'],
  triangle: ['p2','pmm','pmg','pgg','cmm','p6','p6m']
};
function operations(shape,id,n) {
  const half=n/2, C2=[-1,0,0,-1,0,0], C3=product(R6,R6);
  if(shape==='hex'){
    // Die primitive Hex-Periodenbasis ist gegenüber den Knotenspeichen um 30° gedreht.
    const swap=[0,1,1,0,0,0];
    return closure({p3:[C3],p6:[R6],p31m:[C3,swap],p3m1:[C3,HEX_M],p6m:[R6,HEX_M]}[id],n);
  }
  if(shape==='triangle'){
    const shift=[1,0,0,1,half,0], mirror=HEX_M;
    const gens={p2:[C2],p6:[R6],p6m:[R6,mirror],cmm:[C2,mirror],
      pmm:[C2,mirror,shift],pmg:[C2,[-1,-1,0,1,n/4,0],shift],
      pgg:[C2,[1,1,0,-1,0,half],shift]};
    return closure(gens[id],n);
  }
  const gens={p1:[],p2:[C2],pgg:[C2,[1,0,0,-1,half,half]],p4:[R4],
    pmm:[C2,MX],p4m:[R4,MX],p4g:[R4,[0,-1,-1,0,half,half]]};
  return closure(gens[id],n);
}
function assetOf(sheet) {
  const grid=sheet.gridSpec;
  const ids=new Map(buildGridNodes(grid).map(p=>[p.id,p]));
  const nodes=sheet.nodes.map(p=>p.free?{id:p.id}:ids.get(p.id)||{id:p.id});
  return fromExport({formatVersion:2,meta:{grid,symmetryMode:sheet.symmetryMode},
    geometry:{nodes,edges:sheet.connections.filter(e=>e.length===2)}});
}
function cellKey(p,U,V){
  const area=cross(U,V);
  return [mod(cross(p,V),area),mod(cross(U,p),area)].join();
}
function tileDomains(asset,M,ops,random){
  const {shape,order:b}=asset,n=M*b,[U,V]=periods(shape,n).map(p=>times(p,6));
  const [u,v]=periods(shape,b), vertices=corners(shape,b);
  const center=vertices.reduce((s,p)=>plus(s,times(p,1/vertices.length)),[0,0]);
  const choices=orbitStates(asset).map(state=>({...state,sig:edgeSignatures({...asset,connections:state.connections})}));
  const tiles=new Map(), domains=[],visited=new Set();
  for(let i=0;i<M;i++)for(let j=0;j<M;j++)for(const down of shape==='triangle'?[false,true]:[false]){
    const origin=plus(plus(times(u,i),times(v,j)),down?[b,b]:[0,0]);
    const place=p=>plus(origin,times(p,down?-1:1)), c=place(center).map(x=>Math.round(6*x));
    tiles.set(cellKey(c,U,V),{place,c});
  }
  for(const [key,{place,c}] of tiles){
    if(visited.has(key))continue;
    for(const op of ops){
      const image=cellKey(act(op,c),U,V);
      if(!tiles.has(image))return null;
      visited.add(image);
    }
    const domain=choices.map(state=>({edges:state.connections.map(e=>e.map(place)),
      sides:tileSides(vertices.map(place),c.map(x=>x/6),state.sig,ops,[U,V])}));
    for(let k=domain.length-1;k>0;k--){const j=Math.floor(random()*(k+1));[domain[k],domain[j]]=[domain[j],domain[k]];}
    domains.push(domain);
  }
  return domains;
}
function fold(shape,n,edges,ops){
  const poly=corners(shape,6*n),[U,V]=periods(shape,6*n),area=cross(U,V);
  const fractions=p=>[cross(p,V)/area,cross(U,p)/area], bounds=poly.map(fractions),out=[];
  for(const edge of edges)for(const op of ops){
    const image=edge.map(p=>act(op,times(p,6))),[a,b]=image.map(fractions);
    const lo=[0,1].map(k=>Math.ceil(Math.min(...bounds.map(p=>p[k]))-Math.max(a[k],b[k])));
    const hi=[0,1].map(k=>Math.floor(Math.max(...bounds.map(p=>p[k]))-Math.min(a[k],b[k])));
    for(let i=lo[0];i<=hi[0];i++)for(let j=lo[1];j<=hi[1];j++){
      const offset=plus(times(U,i),times(V,j)),part=clip(image.map(p=>plus(p,offset)),poly);
      if(part)out.push(part);
    }
  }
  return uniqueEdges(out);
}
// Homogene rationale Punkte (X/W,Y/W). Das Viertel ist das Quadrat [-1,1]².
// Erst beim Schreiben der Ebene wird in Canvas-Koordinaten umgerechnet.
const squareGroups = ['p1','p2','pmm','p4','p4m'];
const d4 = operations('square','p4m',2);
function gcd(a,b) {
  while (b) [a,b] = [b,a%b];
  return a < 0n ? -a : a;
}
function point(x,y,w=1n) {
  const g = gcd(gcd(x,y),w)*(w<0n?-1n:1n);
  return [x/g,y/g,w/g];
}
function affine(p,op) {
  const [a,b,c,d,e,f]=op.map(BigInt),[x,y,w]=p;
  return point(a*x+b*y+e*w,c*x+d*y+f*w,w);
}
function vectorProduct(a,b) {
  return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
}
function intersect(a,b) {
  const p=vectorProduct(a,b);
  return p[2] ? point(...p) : null;
}
const unit = p=>[Number(p[0])/Number(p[2]),Number(p[1])/Number(p[2])];
const bounds = [[1n,0n,1n],[-1n,0n,1n],[0n,1n,1n],[0n,-1n,1n]];
const sideOf=(p,b)=>p[0]*b[0]+p[1]*b[1]+p[2]*b[2];
function cutLine(edge) {
  let [a,b]=edge;
  for(const side of bounds){
    const da=sideOf(a,side),db=sideOf(b,side);
    if(da<0n && db<0n)return null;
    if(da<0n || db<0n){
      const cut=intersect(vectorProduct(a,b),side);
      if(da<0n)a=cut;else b=cut;
    }
  }
  return a.join()===b.join()?null:[a,b];
}
function boundary(points) {
  return points.map((p,i)=>[p,points[(i+1)%points.length]]);
}
function cutPolygon(poly) {
  // Gegen jede Halbebene clippen. Gegenläufige Brücken auf der Schnittgeraden
  // aufteilen und aufheben, damit getrennte Komponenten eigene Polygone bleiben.
  let rings=[poly.filter((p,i)=>p.join()!==poly[(i+1)%poly.length].join())];
  for(const side of bounds){
    const next=[];
    for(const ring of rings){
      if(ring.every(p=>sideOf(p,side)>=0n)){next.push(ring);continue;}
      const path=[];
      for(const [a,b] of boundary(ring)){
        const da=sideOf(a,side),db=sideOf(b,side);
        if(da>=0n)path.push(a);
        if(da*db<0n)path.push(intersect(vectorProduct(a,b),side));
      }
      if(path.length<3)continue;
      const axis=side[0]?1:0;
      const cmp=(a,b)=>Math.sign(Number(a[axis]*b[2]-b[axis]*a[2]));
      const cuts=[...new Map(path.filter(p=>sideOf(p,side)===0n).map(p=>[p.join(),p])).values()].sort(cmp);
      const links=new Map();
      function add(a,b){
        if(a.join()===b.join())return;
        const reverse=b.join()+'|'+a.join();
        if(!links.delete(reverse))links.set(a.join()+'|'+b.join(),[a,b]);
      }
      for(const [a,b] of boundary(path)){
        if(sideOf(a,side) || sideOf(b,side)){add(a,b);continue;}
        const forward=cmp(a,b)<0;
        const between=cuts.filter(p=>forward?cmp(a,p)<0&&cmp(p,b)<0:cmp(b,p)<0&&cmp(p,a)<0);
        const run=[a,...(forward?between:between.reverse()),b];
        for(let i=1;i<run.length;i++)add(run[i-1],run[i]);
      }
      const outgoing=new Map();
      for(const [a,b] of links.values()){
        if(!outgoing.has(a.join()))outgoing.set(a.join(),[]);
        outgoing.get(a.join()).push(b);
      }
      while(outgoing.size){
        const start=outgoing.keys().next().value;
        let key=start;
        const loop=[];
        do {
          const targets=outgoing.get(key);
          if(!targets)throw Error('polygon');
          const p=targets.pop();
          if(!targets.length)outgoing.delete(key);
          loop.push(p);key=p.join();
        } while(key!==start);
        if(loop.length>=3)next.push(loop);
      }
    }
    rings=next;
  }
  return rings.filter(r=>r.length>=3 && r.some(p=>sideOf(p,vectorProduct(r[0],r[1]))!==0n));
}
function decimal(value) {
  const [mantissa,exponent='0']=String(value).split('e');
  const shift=Number(exponent)-(mantissa.split('.')[1]?.length||0);
  return [BigInt(mantissa.replace('.',''))*10n**BigInt(Math.max(shift,0)),10n**BigInt(Math.max(-shift,0))];
}
function decimalPoint(x,y){
  const [a,b]=decimal(x),[c,d]=decimal(y);
  return point(a*d,c*b,b*d);
}
function quarterAsset(sheet) {
  if(typeof curveType!=='undefined' && curveType.kind!=='straight')throw Error('curve');
  const [origin,right,,below]=sheet.outerCorners;
  const u=[right.x-origin.x,right.y-origin.y],v=[below.x-origin.x,below.y-origin.y],det=cross(u,v);
  const uv=n=>{
    const delta=[n.x-origin.x,n.y-origin.y];
    return [4*cross(delta,v)/det-1,4*cross(u,delta)/det-1];
  };
  const [o,r,b]=[origin,right,below].map(n=>decimalPoint(n.x,n.y));
  const vertical=vectorProduct(o,b),horizontal=vectorProduct(o,r);
  const xScale=sideOf(r,vertical),yScale=sideOf(b,horizontal);
  function recordedPoint(n){
    const p=decimalPoint(n.x,n.y);
    const x=sideOf(p,vertical)*r[2],y=sideOf(p,horizontal)*b[2];
    const w=p[2]*xScale*yScale;
    return point(4n*x*yScale-w,4n*y*xScale-w,w);
  }
  const grid=new Map(buildGridNodes(sheet.gridSpec).map(n=>[n.id,n]));
  const den=BigInt(6*sheet.gridSpec.ordnung);
  const nodes=new Map(sheet.nodes.map(n=>{
    const g=!n.free && grid.get(n.id);
    return [n.id,g?point(4n*BigInt(g.u6)-den,4n*BigInt(g.v6)-den,den):recordedPoint(n)];
  }));
  const mode=sheet.symmetryMode||'none';
  const ops=d4.filter(([a,b,c,d])=>mode==='none'?a+d===2:
    mode==='reflection_only'?a+d===2||(a===-1&&d===1):
    mode.includes('reflection')||a*d-b*c===1);
  const lines=uniqueEdges(sheet.connections.filter(e=>e.length===2).flatMap(e=>ops.map(op=>e.map(id=>{
    const p=nodes.get(id);
    // Die Quellmasche ist um (1,1) zentriert.
    return affine(p,[...op.slice(0,4),1-op[0]-op[1],1-op[2]-op[3]]);
  }))));
  const edges=uniqueEdges(lines.map(cutLine).filter(Boolean));
  const base=computeCellFaces(sheet.connections,sheet.nodes,new Map(faceAssignmentsFor('base')),null,null,{});
  const real=new Map(nodes);
  // Die App liefert Schnittknoten in Pixeln. Ihre exakte Position aus den
  // beteiligten Quellgeraden wiedergewinnen, bevor eine Fläche geschnitten wird.
  const numerical=lines.map(e=>e.map(unit));
  for(const n of base.nodes){
    if(real.has(n.id))continue;
    const xy=uv(n),on=[];
    for(let i=0;i<lines.length;i++){
      const [a,b]=numerical[i],d=minus(b,a);
      if(Math.abs(cross(minus(xy,a),d))<1e-10*Math.hypot(...d))on.push(i);
    }
    let p;
    for(const i of on.slice(1)){
      p=intersect(vectorProduct(...lines[on[0]]),vectorProduct(...lines[i]));
      if(p)break;
    }
    real.set(n.id,p||recordedPoint(n));
  }
  const sourceFaces=(_faceDrawOrderResult(base)||base).faces.map(f=>({points:f.nodeIds.map(id=>real.get(id)),color:f.color}));
  const faces=sourceFaces.flatMap(f=>cutPolygon(f.points).map(points=>({points,color:f.color})));
  if(!edges.length&&!faces.length)throw Error('empty');
  return {edges,faces,lines,sourceFaces};
}
function turnTile(tile,op){
  const turn=p=>affine(p,op);
  return {edges:tile.edges.map(e=>e.map(turn)),faces:tile.faces.map(f=>({color:f.color,points:f.points.map(turn)}))};
}
function tileKey(tile){
  return JSON.stringify([signature(tile.edges),tile.faces.map(f=>[f.color,signature(boundary(f.points))]).sort()]);
}
function tileStates(tile){
  const states=[],lookup=new Map();
  // Map behält wie im bisherigen Prototyp die erste Position je Orientierung.
  for(const op of d4){
    const image=turnTile(tile,op),key=tileKey(image);
    if(!lookup.has(key)){lookup.set(key,states.length);states.push(image);}
  }
  for(const s of states){
    s.turns=d4.map(op=>lookup.get(tileKey(turnTile(s,op))));
    const sides=Array.from({length:4},()=>[]),corners=new Set();
    for(const [x,y,w] of s.edges.flat()){
      const horizontal=x===-w||x===w,vertical=y===-w||y===w;
      if(horizontal&&vertical)corners.add(Number(x===w)+2*Number(y===w));
      else if(horizontal||vertical){
        const value=horizontal?y:x,g=gcd(value,w);
        sides[horizontal?Number(x===w):2+Number(y===w)].push([value/g,w/g].join('/'));
      }
    }
    s.sides=sides.map(s=>[...s].sort().join(';'));
    s.corners=corners;
  }
  return states;
}
function squareSite(size,x,y){return mod(x,size)+size*mod(y,size);}
function movedSite(i,op,size){
  const p=act(op,[i%size+.5,Math.floor(i/size)+.5]);
  return squareSite(size,Math.floor(p[0]),Math.floor(p[1]));
}
function groupPhases(group,size){
  // Gittererhaltende Lagen der Drehzentren und Spiegelachsen modulo Kachelversatz.
  const linear=operations('square',group,size);
  const families=[linear];
  if(group==='pmm' && size%2===0){
    const shift=size/2;
    families.push(closure([[-1,0,0,-1,0,0],[0,1,1,0,0,0],[1,0,0,1,shift,shift]],size));
  }
  const phases=new Map();
  for(const family of families)for(const x of [0,.5])for(const y of [0,.5]){
    const ops=family.map(([a,b,c,d,u,v])=>[a,b,c,d,mod(u+x-a*x-b*y,size),mod(v+y-c*x-d*y,size)]);
    if(ops.every(op=>op.every(Number.isInteger)))phases.set(ops.map(op=>op.join()).sort().join('|'),ops);
  }
  return [...phases.values()];
}
function orbitDomains(states,ops,size,random){
  const seen=new Set(),domains=[];
  for(let i=0;i<size*size;i++){
    if(seen.has(i))continue;
    const moves=ops.map(op=>[movedSite(i,op,size),d4.findIndex(g=>g.slice(0,4).every((v,j)=>v===op[j]))]);
    const sites=[...new Set(moves.map(m=>m[0]))];
    sites.forEach(s=>seen.add(s));
    const options=[];
    for(const s of states){
      const placed=new Map(moves.map(([j,k])=>[j,s.turns[k]]));
      if(moves.every(([j,k])=>placed.get(j)===s.turns[k]))options.push([...placed]);
    }
    if(!options.length)return null;
    for(let j=options.length-1;j>0;j--){
      const k=Math.floor(random()*(j+1));[options[j],options[k]]=[options[k],options[j]];
    }
    domains.push(options);
  }
  return domains;
}
function fitsAt(board,i,states,size){
  const x=i%size,y=Math.floor(i/size),s=states[board[i]];
  const neighbors=[squareSite(size,x-1,y),squareSite(size,x+1,y),squareSite(size,x,y-1),squareSite(size,x,y+1)];
  if(neighbors.some((j,k)=>board[j]>=0 && s.sides[k]!==states[board[j]].sides[k^1]))return false;
  for(let corner=0;corner<4;corner++){
    const vx=x+corner%2,vy=y+(corner>>1);
    let hits=0,missing=0;
    for(let k=0;k<4;k++){
      const n=board[squareSite(size,vx-k%2,vy-(k>>1))];
      if(n<0)missing++;else if(states[n].corners.has(k))hits++;
    }
    if(!missing&&hits===1)return false;
  }
  return true;
}
function solveQuarter(states,group,size,seed,free,accept){
  const random=rng(seed),board=new Int8Array(size*size).fill(-1);
  let unknown=false, fixed=true, compositeRejected=false;
  for(const ops of groupPhases(group,size)){
    const domains=orbitDomains(states,ops,size,random);
    if(!domains)continue;
    fixed=false;
    let attempts=0;
    function search(depth){
      if(depth===domains.length){
        if(!accept || accept(board,ops))return true;
        compositeRejected=true;return false;
      }
      for(const assignment of domains[depth]){
        if(size>2 && ++attempts>Math.max(4000,size*size*12))return false;
        for(const [j,k] of assignment)board[j]=k;
        if((free||assignment.every(([j])=>fitsAt(board,j,states,size)))&&search(depth+1))return true;
        for(const [j] of assignment)board[j]=-1;
      }
      return false;
    }
    if(search(0))return {board,ops};
    if(size>2 && attempts>Math.max(4000,size*size*12))unknown=true;
    // Ein kleiner periodischer Zeuge liefert auch bei großen geraden Maschen eine Konstruktion.
    if(size>2 && size%2===0){
      try {
        const small=solveQuarter(states,group,2,seed,free).board;
        for(let i=0;i<board.length;i++)board[i]=small[(i%size)%2+2*(Math.floor(i/size)%2)];
        if(ops.every(op=>board.every((k,i)=>board[movedSite(i,op,size)]===states[k].turns[d4.findIndex(g=>g.slice(0,4).every((v,j)=>v===op[j]))]))&&(!accept||accept(board,ops)))return {board,ops};
      } catch(e){if(!['fixed','seam'].includes(e.message))throw e;}
      board.fill(-1);
    }
  }
  throw Error(unknown?'limit':compositeRejected?'composition':fixed?'fixed':'seam');
}
// Bestimmt die Isometrien der periodischen, orientierten Zellinhalte unabhängig von der gewählten Gruppe.
function classifySquare(board,size,turns){
  const linear=new Set(),pure=new Set(),translations=new Set();
  for(let k=0;k<d4.length;k++){
    const op=d4[k],target=turns[board[0]][k];
    for(let site=0;site<board.length;site++){
      if(board[site]!==target)continue;
      const zero=movedSite(0,op,size);
      const x=mod(site%size-zero%size,size),y=mod(Math.floor(site/size)-Math.floor(zero/size),size);
      const g=[...op.slice(0,4),x,y];
      if(!board.every((v,i)=>turns[v][k]===board[movedSite(i,g,size)]))continue;
      linear.add(k);
      if(k===0)translations.add(x+','+y);
      if(op[0]*op[3]-op[1]*op[2]===-1){
        for(const dx of [x,x-size])for(const dy of [y,y-size]){
          const t=act(op,[dx,dy]);
          if(t[0]===-dx && t[1]===-dy)pure.add(k);
        }
      }
    }
  }
  const mirrors=[...linear].filter(k=>d4[k][0]*d4[k][3]-d4[k][1]*d4[k][2]<0);
  const order=linear.size-mirrors.length;
  if(!mirrors.length)return 'p'+order;
  if(order===4)return pure.size===4?'p4m':'p4g';
  const mirror=d4[mirrors[0]];
  const axis=[[1,0],[0,1],[1,1],[1,-1]].find(v=>act(mirror,v).join()===v.join());
  const primitive=v=>{
    for(let n=1;n<=size;n++){
      const p=times(v,n);
      if(translations.has(p.map(x=>mod(x,size)).join()))return p;
    }
  };
  const centered=Math.abs(cross(primitive(axis),primitive([-axis[1],axis[0]])))*translations.size>size*size;
  if(order===1)return centered?'cm':pure.size?'pm':'pg';
  return centered?'cmm':['pgg','pmg','pmm'][pure.size];
}
function composeTiles(tile,states,size){
  // Die Basis wiederholt sich alle zwei Kacheln. Die gemeinsame Periode verdoppelt
  // sich bei ungeradem M. Deckungsgleiche Basislinien zählen geometrisch nur einmal.
  const period=size%2?size*2:size,lookup=new Map(),turns=[],ids=[];
  const linesOn=typeof lineStyle==='undefined'||lineStyle.visible;
  const fillsOn=typeof showFaces!=='undefined'&&showFaces;
  function register(shape){
    const images=d4.map(op=>tileKey(turnTile(shape,op)));
    for(const key of images)if(!lookup.has(key))lookup.set(key,lookup.size);
    const id=lookup.get(images[0]);turns[id]=images.map(key=>lookup.get(key));return id;
  }
  for(let j=0;j<4;j++){
    const offset=[0,1].map(k=>mod(2-size+2*(k?j>>1:j%2),4));
    const baseEdges=[],baseFaces=[];
    for(const dx of [-4,0,4])for(const dy of [-4,0,4]){
      const op=[1,0,0,1,dx-offset[0],dy-offset[1]];
      if(linesOn)for(const e of tile.lines){
        const part=cutLine(e.map(p=>affine(p,op)));
        if(part)baseEdges.push(part);
      }
      if(fillsOn)for(const f of tile.sourceFaces){
        for(const points of cutPolygon(f.points.map(p=>affine(p,op))))baseFaces.push({points,color:f.color});
      }
    }
    ids.push(states.map(s=>register({
      edges:linesOn?uniqueEdges([...baseEdges,...s.edges]):[],
      faces:[...baseFaces,...s.faces]
    })));
  }
  const at=(board,i)=>{
    const x=i%period,y=Math.floor(i/period);
    return ids[(x%2)+2*(y%2)][board[(x%size)+(y%size)*size]];
  };
  return {
    invariant(board,ops){
      return ops.every(op=>{
        const k=d4.findIndex(g=>g.slice(0,4).every((v,j)=>v===op[j]));
        for(let i=0;i<period*period;i++)
          if(turns[at(board,i)][k]!==at(board,movedSite(i,op,period)))return false;
        return true;
      });
    },
    detect(board){return classifySquare(Array.from({length:period*period},(_,i)=>at(board,i)),period,turns);}
  };
}
function quarterWriting(sheet,states,board,size){
  const factor=sheet.shapeSizeFactor*2/size;
  const order=Math.min(size,12);
  const gridSpec={shape:'square',ordnung:order,lage:sheet.gridSpec.lage};
  const grid=layerGridForSpec(sheet.outerCorners,sheet.centroid,'square',sheet.shapeSizeFactor,
    factor,gridSpec,'square',sheet.canvasW,sheet.canvasH);
  const [origin,right,,below]=grid.outerCorners;
  const known=new Map(),vertices=new Map(),faceData={nodes:[],faces:[]},pairs=new Map();
  const regularNodeCount=grid.nodes.length;
  for(const n of buildGridNodes(gridSpec)){
    const p=point(BigInt(n.u6)*BigInt(2*size),BigInt(n.v6)*BigInt(2*size),BigInt(6*order));
    known.set(p.join(),n.id);
  }
  const coordinate=p=>{
    const [x,y]=unit(p),u=x/(2*size),v=y/(2*size);
    return {x:origin.x+u*(right.x-origin.x)+v*(below.x-origin.x),y:origin.y+u*(right.y-origin.y)+v*(below.y-origin.y)};
  };
  function node(p){
    const key=p.join();
    if(!known.has(key)){
      if(typeof SESSION_MAX_FREE_NODES!=='undefined' && grid.nodes.length-regularNodeCount>=SESSION_MAX_FREE_NODES)throw Error('nodes');
      const id=grid.nodes.length+1;
      grid.nodes.push({id,...coordinate(p),free:true});known.set(key,id);
    }
    return known.get(key);
  }
  function vertex(p){
    const key=p.join();
    if(!vertices.has(key)){
      const id=faceData.nodes.length;
      faceData.nodes.push({id,...coordinate(p)});vertices.set(key,id);
    }
    return vertices.get(key);
  }
  board.forEach((k,i)=>{
    const x=BigInt(2*(i%size)+1),y=BigInt(2*Math.floor(i/size)+1);
    const place=([a,b,w])=>[a+x*w,b+y*w,w];
    for(const edge of states[k].edges){
      const ids=edge.map(p=>node(place(p)));pairs.set(ids.slice().sort((a,b)=>a-b).join(),ids);
    }
    for(const face of states[k].faces){
      const points=face.points.map(place);
      const area=Math.abs(boundary(face.points.map(unit)).reduce((sum,[a,b])=>sum+cross(a,b),0))/8;
      faceData.faces.push({nodeIds:points.map(vertex),area,color:face.color});
    }
  });
  return {...grid,gridSpec,nodeCount:toLegacy(gridSpec),shape:'square',shapeSizeFactor:factor,
    rotation:0,offsetX:0,offsetY:0,symmetryMode:'none',enabled:true,showFaces:true,isTruchet:true,
    quarterFaces:faceData,connections:[...pairs.values()],redoStack:[]};
}
function quarterProblem(sheet,size){
  if(!Number.isSafeInteger(size)||size<2)throw Error('parameter');
  // Speicherschutz für die Zahl der Plätze und die quadratische Knotensuche des bestehenden Renderers.
  if(size*size>1024)throw Error('capacity');
  const tile=quarterAsset(sheet),states=tileStates(tile);
  if(size*size*(tile.edges.length+tile.faces.length)>20000)throw Error('capacity');
  return {states,composite:composeTiles(tile,states,size)};
}
function compileQuarter(sheet,group,seed,size,free=false,problem=quarterProblem(sheet,size)){
  if(!squareGroups.includes(group)||!Number.isSafeInteger(seed))throw Error('parameter');
  const start=performance.now();
  const {board,ops}=solveQuarter(problem.states,group,size,seed,free,problem.composite.invariant);
  const searchMs=performance.now()-start;
  const layer=quarterWriting(sheet,problem.states,board,size);
  layer.trailOps=ops;
  layer.quarterResult={detected:problem.composite.detect(board),searchMs};
  return layer;
}

function compile(sheet,id,seed,size,free=false){
  if (sheet.shape === 'square' && size) return compileQuarter(sheet,id,seed,size,free);
  const asset=assetOf(sheet),{shape,order:b}=asset,lage=sheet.gridSpec.lage;
  if(!lists[shape]?.includes(id)||!Number.isSafeInteger(seed))throw Error('parameter');
  const max=shape==='hex'&&lage===2?9:12;
  for(let M=1;M*b<=max;M++){
    const n=M*b;
    if(n%2&&['pmg','pgg','p4g','cmm'].includes(id))continue;
    const ops=operations(shape,id,6*n),domains=tileDomains(asset,M,ops,rng(seed));
    if(!domains)continue;
    let chosen;
    try {chosen=chooseMatched(domains);} catch(e){if(!String(e.message).startsWith('Keine Belegung'))throw e;continue;}
    const gridSpec={shape,ordnung:n,lage}, coords=buildGridNodes(gridSpec),lookup=new Map(coords.map(p=>[[p.u6,p.v6].join(),p.id]));
    const pairs=fold(shape,n,chosen.flatMap(c=>c.edges),ops).map(e=>e.map(p=>lookup.get(p.join())));
    if(pairs.some(e=>e.includes(undefined)))continue;
    const grid=layerGridForSpec(sheet.outerCorners,sheet.centroid,shape,sheet.shapeSizeFactor,sheet.shapeSizeFactor,gridSpec,shape,sheet.canvasW,sheet.canvasH);
    return {...grid,gridSpec,nodeCount:toLegacy(gridSpec),shape,shapeSizeFactor:sheet.shapeSizeFactor,
      rotation:0,offsetX:0,offsetY:0,symmetryMode:'none',enabled:true,showFaces:true,isTruchet:true,
      connections:pairs,redoStack:[],trailOps:ops.map(([a,b,c,d,e,f])=>[a,b,c,d,e/6,f/6])};
  }
  throw Error('noFit');
}
// Der Pausenzustand hält das echte Ebenenobjekt. Im Morph-Pfad darf es weder
// gezeichnet werden noch als zusätzlicher Keyframe in die automatische Auswahl gelangen.
let state=null;
function adjustTimeline(t,shift){
  return t && {...t,keyframeLayerIds:t.keyframeLayerIds.map(shift),
    playbackLayerIndex:t.playbackLayerIndex===null?null:shift(t.playbackLayerIndex)};
}
function moveSheet(index,insert){
  const shift=i=>typeof i==='number' && (insert?i>=index:i>index)?i+(insert?1:-1):i;
  if(insert)additionalLayers.splice(index,0,state.layer);
  else additionalLayers.splice(index,1);
  activeLayer=shift(activeLayer);
  if(timeline)Object.assign(timeline,adjustTimeline(timeline,shift));
}
function park(){
  const i=additionalLayers.indexOf(state.layer);
  if(i>=0){state.slot=i;moveSheet(i,false);}
}
function sourceSheet(){
  return {shape:currentShape,gridSpec:baseGridSpecNow(),shapeSizeFactor,canvasW,canvasH,
    connections,nodes,centroid,outerCorners,symmetryMode};
}
function sourceKey(sheet){
  return JSON.stringify([sheet.gridSpec,sheet.connections,sheet.outerCorners,sheet.symmetryMode,
    sheet.shapeSizeFactor,sheet.nodes.filter(p=>p.free).map(p=>[p.id,p.x,p.y])]);
}
function sync(){
  if(!state)return;
  const sheet=sourceSheet();
  if (sheet.shape === 'square' && state.quarterOnSquare) state.quarterSize ??= 2;
  const size = sheet.shape === 'square' ? state.quarterSize : undefined;
  const groups = size ? squareGroups : lists[sheet.shape];
  if (!groups.includes(state.group)) state.group=groups[0];
  if(spatialMorph.enabled){park();return;}
  const baseKey=sourceKey(sheet)+'|'+state.group+'|'+state.seed;
  const geometryKey=size && JSON.stringify([sourceKey(sheet),size,curveType.kind,showFaces,lineStyle.visible,[...faceAssignmentsFor('base')]]);
  const key=size ? baseKey+'|'+geometryKey+'|'+!!state.free : baseKey;
  if(state.attempt!==key){
    state.attempt=key;
    if(size)state.availability={};
    try {
      if(size && state.geometryKey!==geometryKey){
        state.problem=quarterProblem(sheet,size);state.geometryKey=geometryKey;
      }
      if(size){
        for(const candidate of squareGroups){
          if(candidate===state.group)continue;
          try {
            solveQuarter(state.problem.states,candidate,size,state.seed,!!state.free,state.problem.composite.invariant);
            state.availability[candidate]='ok';
          } catch(e){state.availability[candidate]=e.message;}
        }
      }
      const layer=size?compileQuarter(sheet,state.group,state.seed,size,!!state.free,state.problem):compile(sheet,state.group,state.seed);
      if(state.layer){delete state.layer.quarterFaces;Object.assign(state.layer,layer);}
      else state.layer=layer;
      if(size)state.availability[state.group]='ok';
      state.applied={group:state.group,seed:state.seed};state.error='';
    } catch(e){state.error=e.message;if(size)state.availability[state.group]=e.message;park();return;}
  }
  if(!state.error && state.layer && !additionalLayers.includes(state.layer))
    moveSheet(Math.min(state.slot,additionalLayers.length),true);
}
function configure(patch){
  if(patch.enabled===false){if(state)park();state=null;return;}
  if(!state)state={group:lists[currentShape][0],seed:0,slot:additionalLayers.length,layer:null};
  if (patch.quarterOnSquare) state.quarterOnSquare=true;
  if (typeof patch.free==='boolean') state.free=patch.free;
  if (Number.isSafeInteger(patch.quarterSize)&&patch.quarterSize>=2) state.quarterSize=patch.quarterSize;
  if(patch.group!==undefined && lists[currentShape].includes(patch.group))state.group=patch.group;
  if(Number.isSafeInteger(patch.seed))state.seed=patch.seed;
  sync();
}
function sessionView(layers,t,active){
  if(!state)return {additionalLayers:layers,timeline:t,activeLayer:active};
  let slot=state.layer?additionalLayers.indexOf(state.layer):-1;
  if(state.layer && slot<0){
    slot=Math.min(state.slot,layers.length);
    layers=layers.slice();layers.splice(slot,0,state.layer);
    const shift=i=>typeof i==='number'&&i>=slot?i+1:i;
    t=adjustTimeline(t,shift);active=shift(active);
  }
  return {additionalLayers:layers,timeline:t,activeLayer:active,
    truchet:{group:state.group,seed:state.seed,slot,...(state.quarterSize ? {quarterSize:state.quarterSize,free:!!state.free} : {}),applied:state.applied||null}};
}
function validate(block,shape,layers,active,t){
  if(!block||!lists[shape]?.includes(block.group)||!Number.isSafeInteger(block.seed)||
    !Number.isInteger(block.slot)||block.slot < -1||block.slot>=layers.length)throw Error('Ungültiger Truchet-Zustand');
  const {slot,group,seed}=block,a=block.applied;
  if(slot>=0 && (slot===active||layers[slot].isTimelinePlayback||t?.keyframeLayerIds.includes(slot)))
    throw Error('Truchet-Ebene ist gesperrt');
  if(a && (!Object.values(lists).some(list=>list.includes(a.group))||!Number.isSafeInteger(a.seed)))throw Error('Ungültiger angewandter Seed');
  if (block.free !== undefined && typeof block.free!=='boolean') throw Error('Ungültiger Anschlussmodus');
  if (block.quarterSize !== undefined && (!Number.isSafeInteger(block.quarterSize)||block.quarterSize<2)) throw Error('Ungültige Maschengröße');
  return {group,seed,slot,...(block.quarterSize ? {quarterSize:block.quarterSize,free:block.free===true} : {}),applied:a?{group:a.group,seed:a.seed}:null};
}
function restore(block){
  state=null;if(!block)return;
  const layer=block.slot<0?null:additionalLayers[block.slot];
  state={...block,layer,slot:block.slot<0?additionalLayers.length:block.slot};
  if(layer){
    layer.isTruchet=true;
    if(block.applied)state.attempt=sourceKey(sourceSheet())+'|'+block.applied.group+'|'+block.applied.seed;
  }
  sync();
}
return {lists,squareGroups,compile,sync,configure,sessionView,validate,restore,
  get state(){return state;},rollback:s=>{state=s;}};
})();
