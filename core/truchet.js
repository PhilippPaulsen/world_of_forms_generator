// Periodische Motive auf dem regulären Formorgel-Gitter. Geometrie und Anschlussfilter nach P-T.
const Truchet = (() => {
// Worker und Hauptseite laden den Compiler mit demselben Versionsparameter.
const scriptUrl=typeof document!=='undefined' && document.currentScript?.src;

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
const squareOrientations={
  p1:[''],p2:[''],pm:['h','v','d1','d2'],pg:['h','v','d1','d2'],cm:['h','v','d1','d2'],
  pmm:['s','d'],pmg:['h','v','d1','d2'],pgg:['s','d'],cmm:['s','d'],p4:[''],p4m:[''],p4g:['s','d']
};
const squareGroups=Object.entries(squareOrientations).flatMap(([g,dirs])=>dirs.map(d=>d?g+'_'+d:g));
function oriented(id){
  return ({pmm:'pmm_s',pgg:'pgg_s',p4g:'p4g_d'})[id]||id;
}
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
function cutLine(edge,halfPlanes=bounds) {
  let [a,b]=edge;
  for(const side of halfPlanes){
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
function cutPolygon(poly,halfPlanes=bounds) {
  // Gegen jede Halbebene clippen. Gegenläufige Brücken auf der Schnittgeraden
  // aufteilen und aufheben, damit getrennte Komponenten eigene Polygone bleiben.
  let rings=[poly.filter((p,i)=>p.join()!==poly[(i+1)%poly.length].join())];
  for(const side of halfPlanes){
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
// Die Hauptseite liefert dieselben geordneten Flächen an beide Rechenwege.
function motifFacesOf(sheet,withFrame){
  if(sheet.faceSnapshot)return sheet.faceSnapshot[Number(withFrame)];
  const faces=computeCellFaces(sheet.connections,sheet.nodes,new Map(faceAssignmentsFor('base')),null,null,withFrame?{autoFill:true}:{});
  return {nodes:faces.nodes,faces:(_faceDrawOrderResult(faces)||faces).faces};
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
  const edges=uniqueEdges(lines.map(e=>cutLine(e)).filter(Boolean));
  const base=motifFacesOf(sheet,false);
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
  const sourceFaces=base.faces.map(f=>({points:f.nodeIds.map(id=>real.get(id)),color:f.color}));
  const faces=sourceFaces.flatMap(f=>cutPolygon(f.points).map(points=>({points,color:f.color})));
  if(!edges.length&&!faces.length)throw Error('empty');
  let paint=null;
  try{
    const rb=motifFacesOf(sheet,true),real2=new Map(nodes);
    const ringE=[[point(-1n,-1n,1n),point(1n,-1n,1n)],[point(1n,-1n,1n),point(1n,1n,1n)],[point(1n,1n,1n),point(-1n,1n,1n)],[point(-1n,1n,1n),point(-1n,-1n,1n)]];
    const carriers=[...lines,...ringE],num2=carriers.map(e=>e.map(unit));
    for(const n of rb.nodes){
      if(real2.has(n.id))continue;
      const xy=uv(n),on=[];
      for(let i=0;i<carriers.length;i++){const [a,b]=num2[i],d=minus(b,a);if(Math.abs(cross(minus(xy,a),d))<1e-10*Math.hypot(...d))on.push(i);}
      let p;for(const i of on.slice(1)){p=intersect(vectorProduct(...carriers[on[0]]),vectorProduct(...carriers[i]));if(p)break;}
      real2.set(n.id,p||recordedPoint(n));
    }
    paint=rb.faces.flatMap(f=>cutPolygon(f.nodeIds.map(id=>real2.get(id))).map(points=>({points,color:f.color})));
  }catch(e){paint=null;}
  return {edges,faces,lines,sourceFaces,paint};
}
function turnTile(tile,op){
  const turn=p=>affine(p,op);
  const t={edges:tile.edges.map(e=>e.map(turn)),faces:tile.faces.map(f=>({color:f.color,points:f.points.map(turn)}))};
  if(tile.paint)t.paint=tile.paint.map(f=>({color:f.color,points:f.points.map(turn)}));
  return t;
}
const bare=t=>({edges:t.edges,faces:t.faces});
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
    s.turns=d4.map(op=>lookup.get(tileKey(turnTile(bare(s),op))));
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
// Alle Untergruppen von D4 mit den vier Verschiebungen des 2×2-Torus.
// Eine Untergruppe genügt, wenn sie die geforderte Orientierung wirklich besitzt.
let catalogue;
function squareCatalogue(){
  if(catalogue)return catalogue;
  const ops=d4.flatMap(op=>[0,1,2,3].map(i=>[...op.slice(0,4),i%2,i>>1]));
  const index=new Map(ops.map((op,i)=>[op.join(),i]));
  const mul=ops.map(a=>ops.map(b=>{
    const c=product(a,b);c[4]=mod(c[4],2);c[5]=mod(c[5],2);return index.get(c.join());
  }));
  const sets=new Map([['0',{members:[0],generators:[]}]]);
  catalogue=new Map(squareGroups.map(id=>[id,[]]));
  for(const {members,generators} of sets.values()){
    const subgroup=members.map(i=>ops[i]);
    catalogue.get(orientedType(subgroup,2)).push(subgroup);
    for(let i=1;i<ops.length;i++){
      if(members.includes(i))continue;
      const gens=[...generators,i],next=new Set([0]);
      for(const a of next)for(const b of gens)next.add(mul[a][b]);
      const list=[...next].sort((a,b)=>a-b),key=list.join();
      if(!sets.has(key))sets.set(key,{members:list,generators:gens});
    }
  }
  return catalogue;
}
function groupPhases(group,size){
  const templates=squareCatalogue().get(oriented(group)),phases=new Map();
  for(const pattern of templates){
    const ops=pattern.map(([a,b,c,d,x,y])=>[a,b,c,d,x*size/2,y*size/2]);
    for(const delta of [[0,0],[.5,0],[0,.5],[.5,.5]]){
      const [x,y]=delta;
      const shifted=ops.map(([a,b,c,d,u,v])=>[a,b,c,d,mod(u+x-a*x-b*y,size),mod(v+y-c*x-d*y,size)]);
      if(shifted.every(op=>op.every(Number.isInteger)))phases.set(shifted.map(g=>g.join()).sort().join('|'),shifted);
    }
  }
  return phases.values();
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
  if(size%2 && /^(pg_|pmg_|pgg_|p4g_)/.test(group))throw Error('even');
  // Eine reine diagonale Spiegelung des Quadratrasters hat x-y=j oder x+y=j
  // mit ganzzahligem j. Auf dieser Geraden liegen für jedes M Kachelmitten.
  const [family,axis]=oriented(group).split('_');
  const diagonal=family==='p4m'||(axis==='d'&&['pmm','cmm','p4g'].includes(family))
    ?['d1','d2']:['pm','cm','pmg'].includes(family)&&['d1','d2'].includes(axis)?[axis]:[];
  for(const direction of diagonal){
    const k=d4.findIndex(([a,b,c])=>a===0 && b===c && b===(direction==='d1'?1:-1));
    if(!states.some((s,i)=>s.turns[k]===i))throw Error('diagonal');
  }
  const random=rng(seed),board=new Int8Array(size*size).fill(-1);
  let fixed=true, compositeRejected=false, attempts=0;
  const budget=Math.max(1500,size*size*8);
  for(const ops of groupPhases(group,size)){
    const domains=orbitDomains(states,ops,size,random);
    if(!domains)continue;
    fixed=false;
    if(size>2 && attempts>=budget)break;
    function search(depth){
      if(depth===domains.length){
        if(!accept || accept(board,ops))return true;
        compositeRejected=true;return false;
      }
      for(const assignment of domains[depth]){
        if(size>2 && ++attempts>budget)return false;
        for(const [j,k] of assignment)board[j]=k;
        if(free||assignment.every(([j])=>fitsAt(board,j,states,size))){
          if(accept?.partial && !accept.partial(board,ops,assignment))compositeRejected=true;
          else if(search(depth+1))return true;
        }
        for(const [j] of assignment)board[j]=-1;
      }
      return false;
    }
    if(search(0))return {board,ops};
  }
  if(size>2 && size%2===0){
    // Die Perioden des kleinen Zeugen sind zusätzliche Erzeuger der größeren Masche.
    try{
      const lifted=small=>{
        for(let i=0;i<board.length;i++)board[i]=small[(i%size)%2+2*(Math.floor(i/size)%2)];
      };
      const periods=[[1,0,0,1,2,0],[1,0,0,1,0,2]];
      const witness=solveQuarter(states,group,2,seed,free,(small,ops)=>{
        lifted(small);return !accept||accept(board,[...ops,...periods]);
      });
      lifted(witness.board);
      return {board,ops:[...witness.ops,...periods]};
    }catch(error){if(!['diagonal','fixed','seam','composition'].includes(error.message))throw error;}
  }
  // Nur bei zwei Plätzen pro Achse sind wirklich alle Einbettungen aufgezählt.
  // Ungerade Masche: Jedes Drehzentrum liegt auf einer Kachelmitte. Ohne drehsymmetrische Kachel gab es
  // in keiner Phase Domänen (0 Versuche), das ist kein Suchlimit. Nur die Meldung unterscheidet sich.
  throw Error(size>2?(fixed&&size%2===1&&attempts===0?'norotile':'limit'):compositeRejected?'composition':fixed?'fixed':'seam');
}
// Alle affinen Deckabbildungen einer Richtung auf dem periodischen Platzgitter.
// Die Projektion von t auf die Achse ist v. Das Quadrat der Operation ist T(2v).
function* squareMirrorLifts(axis,period,glide){
  const directions={h:[1,0],v:[0,1],d1:[1,1],d2:[1,-1]};
  const u=directions[axis],m=d4.find(op=>op[0]*op[3]-op[1]*op[2]<0 && act(op,u).join()===u.join());
  for(let x=0;x<period;x++)for(let y=0;y<period;y++){
    const dot=x*u[0]+y*u[1];
    if(!glide && dot%period)continue;
    let dx=x,dy=y;
    if(!glide){
      // Ein ganzzahliges Periodenvielfaches entfernt die axiale Komponente.
      if(u[0])dx-=dot*u[0];else dy-=dot*u[1];
    }else if(!dot){dx+=period*u[0];dy+=period*u[1];}
    yield [...m.slice(0,4),dx,dy];
  }
}
function* squareGlideGenerators(group,period){
  const [family,axis]=group.split('_'),other={h:'v',v:'h',d1:'d2',d2:'d1'};
  const first=axis==='s'?'h':axis==='d'?'d1':axis;
  for(const a of squareMirrorLifts(first,period,family==='pg'||family==='pgg')){
    if(family==='pg'||family==='cm'){yield [a];continue;}
    if(family==='p4g'){
      for(let x=0;x<period;x++)for(let y=0;y<period;y++){
        // Ein Spiegel der verlangten Klasse und eine Vierteldrehung.
        // Ein um eine Querperiode versetzter Spiegel desselben Bildes erzeugt
        // mit der Drehung eine echte Gleitung in der zweiten Achsenklasse.
        yield [a,[0,-1,1,0,x,y]];
      }
    }else for(const b of squareMirrorLifts(other[first],period,true))yield [a,b];
  }
}
function squareOrbitGroup(gens,period){
  const ops=[I],seen=new Set([I.join()]);
  for(const a of ops)for(const b of gens){
    const c=product(a,b);
    c[4]=mod(c[4],period);c[5]=mod(c[5],period);
    if(!seen.has(c.join())){seen.add(c.join());ops.push(c);}
  }
  return ops;
}
function solveSquareMinimum(states,group,size,seed,free,accept){
  try{return solveQuarter(states,group,size,seed,free,accept);}
  catch(e){
    // Alte Zeugen und offene Suchen behalten ihre Suchfolge, auch beim Anheben von 2×2.
    if(!/^(pg|pmg|pgg|cm|p4g)_/.test(group)||
       !['even','fixed','composition','seam'].includes(e.message))throw e;
  }
  const period=size%2?2*size:size,random=rng(seed),seen=new Set();
  const board=new Int8Array(size*size).fill(-1);
  let work=0;
  function tick(){if(size>2 && ++work>25000)throw Error('limit');}
  for(const gens of squareGlideGenerators(group,period)){
    tick();
    const ops=squareOrbitGroup(gens,period),key=ops.map(op=>op.join()).sort().join('|');
    if(seen.has(key))continue;
    seen.add(key);
    const domains=orbitDomains(states,ops,size,random);
    if(!domains)continue;
    function assign(i){
      if(i===domains.length)return !accept||accept(board,gens);
      for(const choice of domains[i]){
        tick();
        for(const [j,k] of choice)board[j]=k;
        if((free||choice.every(([j])=>fitsAt(board,j,states,size))) &&
           (!accept?.partial||accept.partial(board,gens,choice)) && assign(i+1))return true;
        for(const [j] of choice)board[j]=-1;
      }
      return false;
    }
    if(assign(0))return {board,ops:gens,glideFallback:true};
  }
  throw Error('composition');
}
// Bestimmt die Isometrien der periodischen, orientierten Zellinhalte unabhängig von der gewählten Gruppe.
function squareIsometries(board,size,turns){
  const result=[];
  for(let k=0;k<d4.length;k++){
    const op=d4[k],target=turns[board[0]][k];
    for(let site=0;site<board.length;site++){
      if(board[site]!==target)continue;
      const zero=movedSite(0,op,size);
      const x=mod(site%size-zero%size,size),y=mod(Math.floor(site/size)-Math.floor(zero/size),size);
      const g=[...op.slice(0,4),x,y];
      if(!board.every((v,i)=>turns[v][k]===board[movedSite(i,g,size)]))continue;
      result.push(g);
    }
  }
  return result;
}
function orientedType(ops,size){
  const linear=new Set(),pure=new Set(),translations=new Set();
  for(const g of ops){
    const k=d4.findIndex(op=>op.slice(0,4).every((v,i)=>v===g[i]));
    linear.add(k);
    if(k===0)translations.add(g[4]+','+g[5]);
    if(g[0]*g[3]-g[1]*g[2]<0){
      for(const x of [g[4],g[4]-size])for(const y of [g[5],g[5]-size]){
        const v=act(d4[k],[x,y]);if(v[0]===-x && v[1]===-y)pure.add(k);
      }
    }
  }
  const mirrors=[...linear].filter(k=>d4[k][0]*d4[k][3]-d4[k][1]*d4[k][2]<0);
  const order=linear.size-mirrors.length;
  if(!mirrors.length)return 'p'+order;
  const direction=k=>{
    const [a,b]=d4[k];return a===1?'h':a===-1?'v':b===1?'d1':'d2';
  };
  const pair=k=>direction(k).startsWith('d')?'d':'s';
  if(order===4)return pure.size===4?'p4m':'p4g_'+pair([...pure][0]);
  const mirror=d4[mirrors[0]];
  const axis=[[1,0],[0,1],[1,1],[1,-1]].find(v=>act(mirror,v).join()===v.join());
  const primitive=v=>{
    for(let n=1;n<=size;n++){
      const p=times(v,n);
      if(translations.has(p.map(x=>mod(x,size)).join()))return p;
    }
  };
  const centered=Math.abs(cross(primitive(axis),primitive([-axis[1],axis[0]])))*translations.size>size*size;
  if(order===1)return (centered?'cm':pure.size?'pm':'pg')+'_'+direction(mirrors[0]);
  if(!centered && pure.size===1)return 'pmg_'+direction([...pure][0]);
  return (centered?'cmm':pure.size?'pmm':'pgg')+'_'+pair(mirrors[0]);
}
function classifySquare(board,size,turns){
  return orientedType(squareIsometries(board,size,turns),size).split('_')[0];
}
// Alle Varianten auf denselben Streifen der planaren Unterteilung vergleichen.
// Zwischen zwei aufeinanderfolgenden x-Ereignissen kreuzen sich keine Ränder.
// In jedem y-Intervall ist deshalb der oberste sichtbare Farbauftrag konstant.
function paintProbes(images){
  const edges=uniqueEdges(images.flatMap(shape=>shape.faces.flatMap(f=>boundary(f.points))));
  if(edges.length>256)throw Error('partition');
  const segments=edges.map(edge=>edge.map(unit));
  const xs=new Set([-1,1]);
  for(const [[a],[b]] of segments){xs.add(a);xs.add(b);}
  for(let i=0;i<edges.length;i++)for(let j=0;j<i;j++){
    const p=intersect(vectorProduct(...edges[i]),vectorProduct(...edges[j]));
    if(!p)continue;
    const [x,y]=unit(p);
    const within=([a,b])=>(x-a[0])*(x-b[0])<=0 && (y-a[1])*(y-b[1])<=0;
    if(within(segments[i]) && within(segments[j]))xs.add(x);
  }
  const sorted=[...xs].sort((a,b)=>a-b), probes=[];
  for(let i=1;i<sorted.length;i++){
    const x=(sorted[i]+sorted[i-1])/2,ys=new Set([-1,1]);
    for(const [a,b] of segments){
      if((x-a[0])*(x-b[0])<0)ys.add(a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]));
    }
    const heights=[...ys].sort((a,b)=>a-b);
    for(let j=1;j<heights.length;j++){
      if(probes.length>=4096)throw Error('partition');
      if(heights[j]-heights[j-1]>32*Number.EPSILON)probes.push([x,(heights[j]+heights[j-1])/2]);
    }
  }
  return probes;
}
// Für Linien zählt die überdeckte Strecke, unabhängig von Teilungspunkten.
function unionIntervals(intervals){
  const merged=[];
  for(const [a,b] of intervals.slice().sort((x,y)=>x[0]-y[0])){
    const last=merged[merged.length-1];
    if(last && a<=last[1])last[1]=Math.max(last[1],b);
    else merged.push([a,b]);
  }
  return merged;
}
function lineParts(edges){
  const sides=[[],[],[],[]],inside=new Map();
  for(const [a,b] of edges){
    const p=unit(a),q=unit(b),l=vectorProduct(a,b);
    if(l.every(v=>v===0n))continue;
    const axis=p[0]===q[0]?1:0;
    const interval=[Math.min(p[axis],q[axis]),Math.max(p[axis],q[axis])];
    const side=bounds.findIndex(h=>sideOf(a,h)===0n && sideOf(b,h)===0n);
    if(side>=0){sides[side].push(interval);continue;}
    const positive=l.find(v=>v!==0n)>0n?1n:-1n;
    const divisor=positive*gcd(gcd(l[0],l[1]),l[2]);
    const key=l.map(v=>v/divisor).join();
    if(!inside.has(key))inside.set(key,[]);
    inside.get(key).push(interval);
  }
  return {sides,inside:[...inside].map(([l,is])=>[l,unionIntervals(is)]).sort()};
}
function visibleKey(shape,probes,lines){
  const faces=shape.faces.map(f=>({color:f.color,edges:boundary(f.points.map(unit))})).reverse();
  const colors=probes.map(([x,y])=>{
    for(const f of faces){
      let inside=false;
      for(const [a,b] of f.edges)if((a[1]>y)!==(b[1]>y) && x<a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]))inside=!inside;
      if(inside)return f.color;
    }
    return '#ffffff';
  });
  return JSON.stringify([lines.inside,colors]);
}
function composeTiles(tile,states,size){
  // Die Basis wiederholt sich alle zwei Kacheln. Die gemeinsame Periode verdoppelt
  // sich bei ungeradem M. Deckungsgleiche Basislinien zählen geometrisch nur einmal.
  const period=size%2?size*2:size,ids=[];
  // U1: Die Lösung hängt weder von der Flächenfüllung noch von der Linien-Anzeige ab (immer die Lösung "Fläche aus, Linien an"); die Füllung färbt sie nur ein.
  const linesOn=true;
  const fillsOn=false;
  const images=[],keys=new Map();
  function remember(shape){
    const key=JSON.stringify([signature(shape.edges),shape.faces.map(f=>[f.color,signature(boundary(f.points))])]);
    if(!keys.has(key)){keys.set(key,images.length);images.push(shape);}
    return keys.get(key);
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
    ids.push(states.map(s=>d4.map(op=>remember(turnTile({
      edges:linesOn?uniqueEdges([...baseEdges,...s.edges]):[],
      faces:[...baseFaces,...s.faces]
    },op)))));
  }
  const imageAt=(board,x,y,k)=>ids[mod(x,2)+2*mod(y,2)][board[squareSite(size,x,y)]][k];
  const base=squareSymbols(images,size,period,imageAt);
  let fine;
  function fineSymbols(){
    const shapes=[],indices=new Map();
    const quarters=images.map(shape=>Array.from({length:4},(_,q)=>{
      const op=[2,0,0,2,1-2*(q%2),1-2*(q>>1)];
      const zoom=p=>affine(p,op);
      const part={edges:uniqueEdges(shape.edges.map(e=>cutLine(e.map(zoom))).filter(Boolean)),
        faces:shape.faces.flatMap(f=>cutPolygon(f.points.map(zoom)).map(points=>({points,color:f.color})))};
      const key=JSON.stringify([signature(part.edges),part.faces.map(f=>[f.color,signature(boundary(f.points))])]);
      if(!indices.has(key)){indices.set(key,shapes.length);shapes.push(part);}
      return indices.get(key);
    }));
    const subAt=(board,x,y,k)=>{
      const q=movedSite(mod(x,2)+2*mod(y,2),d4[k],2);
      return quarters[imageAt(board,Math.floor(x/2),Math.floor(y/2),k)][q];
    };
    return squareSymbols(shapes,size,2*period,subAt);
  }
  return {invariant:base.invariant,detect(board){
    const type=base.detect(board);
    if(type==='p4m')return type;
    // Sichtbare Achsen und Zentren können zwischen den Achsen der Platzbelegung liegen.
    fine??=fineSymbols();return fine.detect(board);
  }};
}
function squareSymbols(images,size,period,imageAt){
  const lookup=new Map(),sym=[];
  const probes=paintProbes(images);
  const profiles=images.map(shape=>lineParts(shape.edges));
  const values=images.map((shape,i)=>{
    const key=visibleKey(shape,probes,profiles[i]);
    if(!lookup.has(key))lookup.set(key,lookup.size);
    return lookup.get(key);
  });
  const vectors=[[-1,0],[1,0],[0,-1],[0,1]];
  const neighbor=d4.map(op=>vectors.map(v=>vectors.find(w=>act(op,w).join()===v.join())));
  const seamKeys=new Map(),cellKeys=new Map();
  function symbol(board,i,k){
    const x=i%period,y=Math.floor(i/period),center=imageAt(board,x,y,k);
    const parts=[values[center]];
    for(let side=0;side<4;side++){
      const [dx,dy]=neighbor[k][side],other=imageAt(board,x+dx,y+dy,k);
      const cache=[center,other,side].join();
      if(!seamKeys.has(cache))seamKeys.set(cache,JSON.stringify(unionIntervals([
        ...profiles[center].sides[side],...profiles[other].sides[side^1]
      ])));
      parts.push(seamKeys.get(cache));
    }
    const key=parts.join('|');
    if(!cellKeys.has(key))cellKeys.set(key,cellKeys.size);
    return cellKeys.get(key);
  }
  function invariant(board,ops){
    for(const op of ops){
      const k=d4.findIndex(g=>g.slice(0,4).every((v,j)=>v===op[j]));
      if(k===0 && !op[4] && !op[5])continue;
      for(let i=0;i<period*period;i++)if(symbol(board,i,k)!==symbol(board,movedSite(i,op,period),0))return false;
    }
    return true;
  }
  // Innenflächen und Innenstrecken hängen nur vom bereits besetzten Platz ab.
  invariant.partial=(board,ops,sites)=>{
    for(const op of ops){
      const k=d4.findIndex(g=>g.slice(0,4).every((v,j)=>v===op[j]));
      for(const [site] of sites)for(let y=Math.floor(site/size);y<period;y+=size)for(let x=site%size;x<period;x+=size){
        const j=movedSite(x+y*period,op,period);
        if(values[imageAt(board,x,y,k)]!==values[imageAt(board,j%period,Math.floor(j/period),0)])return false;
      }
    }
    return true;
  };
  return {invariant,detect(board){
    const cells=Array.from({length:period*period},(_,i)=>{
      const orbit=d4.map((_,k)=>symbol(board,i,k));sym[orbit[0]]=orbit;return orbit[0];
    });
    return orientedType(squareIsometries(cells,period,sym),period);
  }};

}
function quarterWriting(sheet,states,board,size){
  const factor=sheet.shapeSizeFactor*2/size;
  const order=Math.min(size,12);
  const gridSpec={shape:'square',ordnung:order,lage:sheet.gridSpec.lage};
  const grid=layerGridForSpec(sheet.outerCorners,sheet.centroid,'square',sheet.shapeSizeFactor,
    factor,gridSpec,'square',sheet.canvasW,sheet.canvasH);
  const [origin,right,,below]=grid.outerCorners;
  const known=new Map(),vertices=new Map(),faceData={nodes:[],faces:[]},pairs=new Map();
  const paintData={nodes:[],faces:[]},pverts=new Map();let paintAll=true;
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
    if(states[k].paint)for(const face of states[k].paint){
      const points=face.points.map(place);
      const area=Math.abs(boundary(face.points.map(unit)).reduce((sum,[a,b])=>sum+cross(a,b),0))/8;
      const ids=points.map(p=>{const key=p.join();if(!pverts.has(key)){const id=paintData.nodes.length;paintData.nodes.push({id,...coordinate(p)});pverts.set(key,id);}return pverts.get(key);});
      paintData.faces.push({nodeIds:ids,area,color:face.color});
    }else paintAll=false;
  });
  return {...grid,gridSpec,nodeCount:toLegacy(gridSpec),shape:'square',shapeSizeFactor:factor,
    rotation:0,offsetX:0,offsetY:0,symmetryMode:'none',enabled:true,showFaces:true,isTruchet:true,
    quarterFaces:faceData,connections:[...pairs.values()],redoStack:[],...(paintAll&&paintData.faces.length?{paintFaces:paintData}:{})};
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
  group=oriented(group);
  if(!squareGroups.includes(group)||!Number.isSafeInteger(seed))throw Error('parameter');
  const start=performance.now();
  const {board,ops}=solveSquareMinimum(problem.states,group,size,seed,free,problem.composite.invariant);
  const searchMs=performance.now()-start;
  const layer=quarterWriting(sheet,problem.states,board,size);
  layer.trailOps=ops;
  const variant=problem.composite.detect(board);
  layer.quarterResult={detected:variant.split('_')[0],variant,searchMs,size};
  return layer;
}

// Das erste Hex-Sechstel hat die baryzentrischen Eckpunkte (0,0), (1,0), (0,1).
const triBounds=[[1n,0n,0n],[0n,1n,0n],[-1n,-1n,1n]];
const triVerts=[[0,0],[1,0],[0,1]];
const d6=Array.from({length:6},(_,k)=>{
  let r=I;for(let i=0;i<k;i++)r=product(R6,r);
  return [r,product(r,HEX_M)];
}).flat();
const hexDirections=['a0','b30','a60','b90','a120','b150'];
const hexPairs=hexDirections.slice(0,3);
const hexFamilies={
  p1:[''],p2:[''],pm:hexDirections,pg:hexDirections,cm:hexDirections,
  pmm:hexPairs,pmg:hexDirections,pgg:hexPairs,cmm:hexPairs,
  p3:[''],p3m1:['A','B'],p31m:['A','B'],p6:[''],p6m:['']
};
const hexVariants=Object.entries(hexFamilies).flatMap(([g,dirs])=>dirs.map(d=>d?g+'_'+d:g));
const triMaps=triVerts.flatMap((p,i)=>[1,2].map(j=>{
  const u=minus(triVerts[(i+j)%3],p),v=minus(triVerts[(i+3-j)%3],p);
  return [u[0],v[0],u[1],v[1],...p];
}));
function invertIso(op){
  const [a,b,c,d,e,f]=op,det=a*d-b*c;
  return [d/det,-b/det,-c/det,a/det,(b*f-d*e)/det,(c*e-a*f)/det];
}
function hexSource(sheet){
  const triangle=sheet.shape==='triangle',scale=triangle?2:1;
  const N=BigInt(sheet.gridSpec.ordnung*6),corners=sheet.outerCorners;
  const [C,A,B]=triangle?corners:[sheet.centroid,...corners];
  const pix=p=>{const [x,y]=unit(p),u=x/scale,v=y/scale;return {x:C.x+u*(A.x-C.x)+v*(B.x-C.x),y:C.y+u*(A.y-C.y)+v*(B.y-C.y)};};
  const [o,a,b]=[C,A,B].map(p=>decimalPoint(p.x,p.y));
  const ax=vectorProduct(o,b),ay=vectorProduct(o,a),sx=sideOf(a,ax),sy=sideOf(b,ay);
  const local=p=>{const q=decimalPoint(p.x,p.y);return point(BigInt(scale)*sideOf(q,ax)*a[2]*sy,BigInt(scale)*sideOf(q,ay)*b[2]*sx,q[2]*sx*sy);};
  const known=new Map(buildGridNodes(sheet.gridSpec).map(g=>[g.id,triangle?point(2n*BigInt(g.u6),2n*BigInt(g.v6),N):point(-BigInt(g.u6),BigInt(g.u6+g.v6),N)]));
  for(const node of sheet.nodes)if(node.free)known.set(node.id,local(node));
  const ops=[I],mode=sheet.symmetryMode||'none';
  const step=mode.endsWith('6')?1:2;
  if(triangle){
    // Rotation um den Schwerpunkt des Basisdreiecks, Spiegelung durch die erste Ecke.
    if(mode.includes('rotation'))ops.push([-1,-1,1,0,2,0],[0,1,-1,-1,0,2]);
    if(mode.includes('reflection'))ops.push(...ops.map(r=>product([0,1,1,0,0,0],r)));
  }else{
    if(mode.includes('rotation'))for(let i=step;i<6;i+=step)ops.push(d6[2*i]);
    if(mode.includes('reflection'))ops.push(...ops.map(r=>product(r,[0,1,1,0,0,0])));
  }
  const lines=uniqueEdges(sheet.connections.filter(e=>e.length===2).flatMap(e=>ops.map(op=>e.map(id=>affine(known.get(id),op)))));
  // Die Flächenerkennung der App vergibt ihre eigenen Schnitt-IDs. Ihren Pixel-Buckets
  // werden exakte Urbilder zugeordnet. Mehrdeutige Zuordnungen liefern keinen Beweis.
  function resolveFaces(withFrame){
    const source=motifFacesOf(sheet,withFrame);
    const real=new Map(known);
    const ring=triangle?triVerts.map(([x,y])=>point(2n*BigInt(x),2n*BigInt(y))):d6.filter((_,k)=>k%2===0).map(op=>affine(point(1n,0n),op));
    if(withFrame)ring.forEach((v,k)=>real.set(-2000001-k,v));
    const carriers=withFrame?[...lines,...boundary(ring)]:lines;
    const targets=new Set(source.faces.flatMap(f=>f.nodeIds).filter(id=>!real.has(id)));
    if(targets.size){
      const candidates=new Map();
      const add=p=>{
        const q=pix(p),key=_bucketKey(q.x,q.y);
        if(!candidates.has(key))candidates.set(key,new Map());
        candidates.get(key).set(p.join(),p);
      };
      for(let i=0;i<carriers.length;i++){
        carriers[i].forEach(add);
        for(let j=0;j<i;j++){
          const p=intersect(vectorProduct(...carriers[i]),vectorProduct(...carriers[j]));
          if(p&&inSegment(p,carriers[i])&&inSegment(p,carriers[j]))add(p);
        }
      }
      for(const node of source.nodes)if(targets.has(node.id)){
        const matches=candidates.get(_bucketKey(node.x,node.y));
        if(matches?.size!==1)throw Error('faceMap');
        real.set(node.id,matches.values().next().value);
      }
    }
    return source.faces.map(f=>({color:f.color,spec:f.colorSpec,points:f.nodeIds.map(id=>real.get(id))}));
  }
  const motifFaces=resolveFaces(false);
  let ringFaces=null;try{ringFaces=resolveFaces(true);}catch(e){ringFaces=null;}
  const sourceFaces=motifFaces;                                                                 // U1: kein Rahmen in der Lösungssuche
  const cut=(edges,faces)=>({edges:uniqueEdges(edges.map(e=>cutLine(e,triBounds)).filter(Boolean)),
    faces:faces.flatMap(f=>cutPolygon(f.points,triBounds).map(points=>({color:f.color,points})))});
  const tile0=cut(lines,motifFaces);if(ringFaces)tile0.paint=cut(lines,ringFaces).faces;
  return {tile:tile0,lines,sourceFaces,cut,pix,motifFaces,ringFaces};
}
// C2: Mitte der Ausgangsmasche (Down-Teildreieck) und ihr Verhältnis zur Eck-Kachel. Ergebnis je Aufruf; die Lösung liest status und tile.
// belegt = Linie im offenen Innern der Mitte, oder (bei sichtbaren Flächen) Mitte-Farbmenge ≠ Eck-Farbmenge bei mindestens einer aktiv gefärbten Fläche
// (von Hand oder Palette mit Slot-Override). Die Standardfüllung (max-contrast-gray ohne Override) zählt nicht als Absicht.
// gleich = Bild der Mitte liegt in der Bahn des Eck-Bildes; sonst unbelegt.
const triCenterBounds=[[-1n,0n,1n],[0n,-1n,1n],[1n,1n,-1n]];
const triCenterTurn=[-1,0,0,-1,1,1];
function centreReading(sheet=sourceSheet()){
  if(!sheet||sheet.shape!=='triangle')return null;
  try{return centreOf(sheet,hexSource(sheet));}
  catch(error){return {status:'fehler',error:String(error&&error.message||error)};}
}
function centreOf(sheet,source){
  const sides=triCenterBounds;
  const onSide=e=>sides.some(b=>e.every(p=>sideOf(p,b)===0n));
  const pieces=uniqueEdges(source.lines.map(e=>cutLine(e,sides)).filter(Boolean));
  const interiorLines=pieces.filter(e=>!onSide(e)).length;
  const sized=list=>list.filter(f=>{const q=f.points.map(unit);let a=0;for(let i=0;i<q.length;i++){const [x,y]=q[i],[u,v]=q[(i+1)%q.length];a+=x*v-u*y;}return Math.abs(a)/2>1e-9;});
  const faces=sized(source.motifFaces.flatMap(f=>cutPolygon(f.points,sides).map(points=>({color:f.color,spec:f.spec,points}))));
  const corner=sized(source.motifFaces.flatMap(f=>cutPolygon(f.points,triBounds).map(points=>({color:f.color,spec:f.spec,points}))));
  const showing=true;                                                                          // A1: eine gefärbte Mitte gilt immer als belegt, auch bei Fläche aus (Lösung unabhängig von der Anzeige)
  const colours=list=>[...new Set(list.map(f=>f.color))].sort().join('|');
  // Eine Mitte ohne gefüllte Fläche (und ohne Linie im Innern) ist leer, nicht belegt: es gibt nichts, was verschwinden könnte.
  const fillBelegt=showing&&faces.some(f=>!!f.color)&&colours(faces)!==colours(source.tile.faces);
  const paintMid=source.ringFaces?sized(source.ringFaces.flatMap(f=>cutPolygon(f.points,sides).map(points=>({color:f.color,points})))):null;
  const tileDown=turnTile({edges:pieces,faces:faces.map(f=>({color:f.color,points:f.points})),...(paintMid?{paint:paintMid}:{})},triCenterTurn);
  const up=source.tile,orbit=new Set([tileKey(up),...triMaps.map(op=>tileKey(turnTile(up,op)))]);
  const equal=orbit.has(tileKey(tileDown));
  const unbelegt=interiorLines===0&&!fillBelegt;
  return {tile:tileDown,status:unbelegt?'unbelegt':equal?'gleich':'belegt',unbelegt,equal,interiorLines,fillBelegt,
    coloursMid:colours(faces),coloursCorner:colours(source.tile.faces),
    linesOnSides:pieces.length-interiorLines,upEdges:up.edges.length,downEdges:pieces.length};
}
function fracCmp(a,b,axis){
  const d=a[axis]*b[2]-b[axis]*a[2];return d<0n?-1:d>0n?1:0;
}
function inSegment(p,e){
  return [0,1].every(k=>fracCmp(p,e[0],k)*fracCmp(p,e[1],k)<=0);
}
function hexSites(n){
  const sites=[];
  function append(op){
    const verts=triVerts.map(p=>act(op,p));
    sites.push({op,verts,center:verts.reduce(plus,[0,0])});
  }
  for(const r of d6.filter((_,k)=>k%2===0))for(let x=0;x<n;x++)for(let y=0;y<n-x;y++){
    append(product(r,[1,0,0,1,x,y]));
    if(x+y<n-1)append(product(r,[-1,0,0,-1,x+1,y+1]));
  }
  return sites;
}
// Perioden (n,n), (-n,2n) in der Basis der ersten zwei Speichen.
function hexMod([x,y],n){
  const a=Math.floor((2*x+y)/(3*n)),b=Math.floor((y-x)/(3*n));
  return [x-n*(a-b),y-n*(a+2*b)];
}
function hexPlaces(n,sites,reduce=hexMod){
  const idx=new Map(sites.map((s,i)=>[reduce(s.center,3*n).join(),i]));
  const translations=[...new Map(sites.flatMap(s=>s.verts.map(p=>{const q=reduce(p,n);return [q.join(),q];}))).values()];
  function move(i,op){
    const from=sites[i],raw=act([...op.slice(0,4),3*op[4],3*op[5]],from.center);
    const j=idx.get(reduce(raw,3*n).join()),to=sites[j];
    const shift=minus(to.center,raw).map(v=>v/3);
    const local=product(invertIso(to.op),product([1,0,0,1,...shift],product(op,from.op)));
    return [j,triMaps.findIndex(t=>t.every((v,k)=>v===local[k]))];
  }
  return {translations,move};
}
const hexNorm2=([x,y])=>x*x+x*y+y*y;
function hexAnchors(n,rotation,translations){
  // In Sechsteln: Rasterecken, Seitenmitten und Dreiecksschwerpunkte.
  const offsets=[[0,0]];
  if(rotation===2)offsets.push([3,0],[0,3],[3,3]);
  if(rotation===3)offsets.push([2,2],[4,4]);
  const [u,v]=periods('hex',6*n),list=[];
  for(const t of translations)for(const d of offsets){
    const p=plus(times(t,6),d);
    let z=p;
    for(let i=-2;i<=1;i++)for(let j=-2;j<=1;j++){
      const q=plus(p,plus(times(u,i),times(v,j)));
      if(hexNorm2(q)<hexNorm2(z))z=q;
    }
    list.push(z);
  }
  return list.sort((a,b)=>hexNorm2(a)-hexNorm2(b)||a[0]-b[0]||a[1]-b[1]);
}
function hexAxisLifts(m,n,translations,glide){
  const [u,v]=periods('hex',n),axes=[];
  for(const t of translations){
    let best;
    // Die Projektionen der beiden Perioden auf Normale bzw. Achse stehen
    // für alle sechs Richtungen im Verhältnis 0, 1, 2 oder deren Kehrwert.
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
      const p=plus(t,plus(times(u,i),times(v,j))),mp=act(m,p);
      const along=plus(p,mp),foot=times(minus(p,mp),1.5);
      if(!glide && (along[0]||along[1]))continue;
      if(glide && !along[0] && !along[1])continue;
      const d=hexNorm2(foot),length=hexNorm2(along);
      if(!best||d<best.d||d===best.d&&length<best.length)best={op:[...m.slice(0,4),...p],anchor:foot,d,length};
    }
    if(best)axes.push(best);
  }
  return axes.sort((a,b)=>a.d-b.d||a.length-b.length);
}
function* hexGenerators(group,n,translations){
  const [family,axis]=group.split('_');
  if(family==='p1'){yield {ops:[],anchor:[0,0]};return;}
  const k=axis==='B'?1:Math.max(0,hexDirections.indexOf(axis)),mirror=d6[2*k+1];
  if(['pm','pg','cm'].includes(family)){
    for(const {op,anchor} of hexAxisLifts(mirror,n,translations,family==='pg'))yield {ops:[op],anchor};
    return;
  }
  const rotation=family.startsWith('p6')?6:family.startsWith('p3')?3:2;
  const r=d6[12/rotation],seen=new Set();
  const axes=['pmg','pgg'].includes(family)?hexAxisLifts(mirror,n,translations,family==='pgg'):null;
  for(const anchor of hexAnchors(n,rotation,translations)){
    const around=m=>[...m.slice(0,4),...minus(anchor,act(m,anchor)).map(x=>x/6)];
    const turn=around(r);
    const mirrors=axes?axes.map(a=>a.op):
      ['pmm','cmm','p3m1','p31m','p6m'].includes(family)?[around(mirror)]:[null];
    for(const m of mirrors){
      const ops=m?[turn,m]:[turn];
      if(!ops.every(op=>op.every(Number.isInteger)))continue;
      const key=ops.map(op=>[...op.slice(0,4),...hexMod(op.slice(4),n)].join()).join('|');
      if(!seen.has(key)){seen.add(key);yield {ops,anchor};}
    }
  }
}
// more: die Mitte-Kachel (nur Dreieck, nur bei belegter Mitte). origin: 1 = Bild der Eck-Bahn, 2 = der Mitte-Bahn, 3 = beide gleich (Duplikat über tileKey).
function hexTileStates(tile,more){
  const states=[],lookup=new Map();
  for(const [bit,t] of [[1,tile],[2,more]]){
    if(!t)continue;
    for(const op of triMaps){
      const image=turnTile(t,op),key=tileKey(image);
      if(!lookup.has(key)){lookup.set(key,states.length);image.origin=bit;states.push(image);}else states[lookup.get(key)].origin|=bit;
    }
  }
  for(const s of states){
    s.turns=triMaps.map(op=>lookup.get(tileKey(turnTile(bare(s),op))));
    s.signs=triVerts.map(()=>[]);s.cornerEnds=new Set();
    for(const p of s.edges.flat()){
      const [x,y,w]=p;
      const corner=x===0n&&y===0n?0:x===w&&y===0n?1:x===0n&&y===w?2:-1;
      if(corner>=0){s.cornerEnds.add(corner);continue;}
      const side=y===0n?0:x+y===w?1:x===0n?2:-1;
      if(side>=0){const t=[x,y,w-y][side],g=gcd(t,w);s.signs[side].push([t/g,w/g]);}
    }
    s.profiles=s.signs.map(list=>[false,true].map(f=>list.map(([t,w])=>[f?w-t:t,w].join('/')).sort().join(';')));
  }
  return states;
}
function hexMesh(n,sites,reduce=hexMod){
  const edges=new Map(),corners=new Map();
  sites.forEach(({verts},i)=>{
    boundary(verts).forEach(([a,b],k)=>{
      const d=minus(b,a),rev=d[0]<0||d[0]===0&&d[1]<0;
      const key=[reduce(rev?b:a,n),rev?times(d,-1):d].join('|');
      if(!edges.has(key))edges.set(key,[]);
      edges.get(key).push([i,k,Number(rev)]);
      const corner=reduce(a,n).join();
      if(!corners.has(corner))corners.set(corner,[]);
      corners.get(corner).push([i,k]);
    });
  });
  const checks=sites.map(()=>[]);
  for(const pair of edges.values()){
    if(pair.length!==2)throw Error('mesh');
    const test=(board,states)=>{const signatures=pair.filter(([i])=>board[i]>=0).map(([i,k,r])=>states[board[i]].profiles[k][r]);return signatures.length<2||signatures[0]===signatures[1];};
    for(const [i] of pair)checks[i].push(test);
  }
  for(const star of corners.values()){
    if(star.length!==6)throw Error('mesh');
    const test=(board,states)=>star.some(([i])=>board[i]<0)||star.filter(([i,k])=>states[board[i]].cornerEnds.has(k)).length!==1;
    for(const [i] of star)checks[i].push(test);
  }
  return checks;
}
function middle(p,q){return point(p[0]*q[2]+q[0]*p[2],p[1]*q[2]+q[1]*p[2],2n*p[2]*q[2]);}
const signBig=v=>v<0n?-1:v>0n?1:0;
// Seiten eines atomaren Randstücks: Punkt-in-Polygon bei p + εd,
// mit lexikographischem Vorzeichen (Konstante, Koeffizient), ohne Toleranz.
function beside(poly,p,dx,dy){
  let inside=false;
  for(const [a,b] of boundary(poly)){
    const above=q=>(signBig(q[1]*p[2]-p[1]*q[2])||signBig(-dy))>0;
    if(above(a)===above(b))continue;
    const line=vectorProduct(a,b);
    const side=signBig(sideOf(p,line))||signBig(line[0]*dx+line[1]*dy);
    if(side===fracCmp(b,a,1))inside=!inside;
  }
  return inside;
}
function paintHex(base,layer,linesOn){
  const faces=[...base.faces,...layer.faces],edges=uniqueEdges([...faces.flatMap(f=>boundary(f.points)),...(linesOn?[...base.edges,...layer.edges]:[])]);
  const parts=edges.map(e=>new Map(e.map(p=>[p.join(),p])));
  for(let i=0;i<edges.length;i++)for(let j=0;j<i;j++){
    const a=edges[i],b=edges[j];
    if([0,1].some(k=>a.every(p=>b.every(q=>fracCmp(p,q,k)<0))||b.every(p=>a.every(q=>fracCmp(p,q,k)<0))))continue;
    const l=vectorProduct(...a),h=vectorProduct(...b),p=intersect(l,h);
    for(const q of p?[p]:sideOf(b[0],l)===0n?[...a,...b]:[]){
      if(inSegment(q,a)&&inSegment(q,b)){parts[i].set(q.join(),q);parts[j].set(q.join(),q);}
    }
  }
  const atoms=new Map(),baseKeys=new Set(base.edges.map(edgeKey)),topKeys=new Set(layer.edges.map(edgeKey));
  parts.forEach((cuts,i)=>{
    const seq=[...cuts.values()].sort((a,b)=>fracCmp(a,b,0)||fracCmp(a,b,1)),original=edgeKey(edges[i]);
    for(let j=1;j<seq.length;j++){
      const e=[seq[j-1],seq[j]],id=edgeKey(e);
      if(!atoms.has(id))atoms.set(id,{e});
      const v=atoms.get(id);v.base||=baseKeys.has(original);v.top||=topKeys.has(original);
    }
  });
  const result=[];result.covered=[];
  for(const {e,base:ink,top} of atoms.values()){
    const p=middle(...e),line=vectorProduct(...e);
    function color(side,start){
      for(let j=faces.length-1;j>=start;j--)if(beside(faces[j].points,p,line[0]*side,line[1]*side))return faces[j].color;
      return null;
    }
    const l=color(1n,0)||'#ffffff',r=color(-1n,0)||'#ffffff';
    if(l!==r){
      if(l!=='#ffffff')result.push({e,tag:l,weight:1});
      if(r!=='#ffffff')result.push({e,tag:r,weight:-1});
    }
    if(linesOn && (ink||top)){
      // Canvas übermalt Basislinien mit den Ebenenflächen; SVG zeichnet
      // alle Linien über den Füllungen. Beide Ausgaben müssen den Zeugen tragen.
      const hidden=!top && color(1n,base.faces.length) && color(-1n,base.faces.length);
      (hidden?result.covered:result).push({e,tag:'line',weight:1});
    }
  }
  return result;
}
function hexProblem(sheet,n){
  if(!Number.isSafeInteger(n)||n<1)throw Error('parameter');
  const siteCount=6*n*n;
  if(!Number.isSafeInteger(siteCount)||siteCount>20000)throw Error('capacity');
  const source=hexSource(sheet),states=hexTileStates(source.tile);
  if(siteCount*(source.tile.edges.length+source.tile.faces.length)>20000)throw Error('capacity');
  const sites=hexSites(n),places=hexPlaces(n,sites);
  const sectors=new Map(hexSites(1).map(s=>[hexMod(s.center,3).join(),s.center]));
  function frameOf(site){
    const center=sectors.get(hexMod(site.center,3).join());
    const [dx,dy]=minus(site.center,center).map(v=>v/3);
    return product(invertIso(site.op),[1,0,0,1,dx,dy]);
  }
  return {...trianglePaint(source,states,sites,frameOf),source,states,sites,places,checks:hexMesh(n,sites),n};
}
// Beide Maschenmodelle setzen gleichseitige Dreiecke mit denselben Farb- und Linienregeln.
function trianglePaint(source,states,sites,frameOf){
  const localImages=[],lookup=new Map(),baseImages=[],interiors=new Map(),frames=new Map();
  const baseKey=image=>JSON.stringify([signature(image.edges),image.faces.map(f=>[f.color,signature(boundary(f.points))])]);
  const ids=sites.map(site=>{
    const frame=frameOf(site);
    const frameKey=frame.join();
    if(!frames.has(frameKey)){
      const into=p=>affine(p,frame);
      const base=source.cut(source.lines.map(e=>e.map(into)),
        [].map(f=>({color:f.color,points:f.points.map(into)})));                                // U1: keine Basisflächen in der Lösungssuche
      const key=baseKey(base);
      if(!lookup.has(key)){lookup.set(key,localImages.length);localImages.push([]);baseImages.push(base);}
      frames.set(frameKey,lookup.get(key));
    }
    return frames.get(frameKey);
  });
  function pieces(i,k){
    const j=ids[i];
    return localImages[j][k]??=paintHex(baseImages[j],states[k],true);
  }
  function svgPieces(i,k){
    const drawn=pieces(i,k);
    return drawn.covered.length?(drawn.svg??=[...drawn,...drawn.covered]):drawn;
  }
  function interior(i,k,turn,full=false){
    const id=[ids[i],k,turn,full].join();
    if(!interiors.has(id)){
      const trace=data=>{
        const atoms=full?data:data.filter(({e,tag})=>tag!=='line'||!triBounds.some(l=>e.every(p=>sideOf(p,l)===0n)));
        return hexTrace(movedTrace(atoms,triMaps[turn],[0n,0n,1n]),3,true).key;
      };
      const drawn=pieces(i,k),canvas=trace(drawn),svg=drawn.covered.length?trace(svgPieces(i,k)):canvas;
      interiors.set(id,canvas===svg?canvas:JSON.stringify([canvas,svg]));
    }
    return interiors.get(id);
  }
  return {pieces,svgPieces,interior};
}
function rat(n,d){const g=gcd(n,d)*(d<0n?-1n:1n);return [n/g,d/g];}
function ratMod(a,m){const w=a[1]*m;return rat(((a[0]%w)+w)%w,a[1]);}
function bezout(a,b){
  let x=1n,y=0n,u=0n,v=1n;
  while(b){const q=a/b;[a,b]=[b,a%b];[x,u]=[u,x-q*u];[y,v]=[v,y-q*v];}
  return a<0n?[-a,-x,-y]:[a,x,y];
}
// Jeder periodische Linienträger wird auf eine feste Parallele verschoben.
// Darauf werden gerichtete Intervalle (Farbränder) bzw. Vereinigungen (Linien)
// modulo der kürzesten parallelen Periode zusammengeführt, auch über die Naht.
// Die Größen eines Primitivs hängen nur vom Primitiv und von n ab. Sie werden je Primitivobjekt einmal berechnet und wiederverwendet
// (WeakMap: die Einträge leben so lange wie die Primitive des Problemobjekts). Träger und Ereignisse werden zu ganzen Zahlen
// verdichtet, die Summen je Träger bilden ganzzahlige Zähler. Rechnung, Ergebnisse und Reihenfolge der Träger unverändert.
let traceMemo=new WeakMap(),movedMemo=new WeakMap(),movedPartMemo=new WeakMap(),memoCount=0,memoReset=false;
const MEMO_LIMIT=400000;
let carrierIds=new Map(),carrierNames=[],eventIds=new Map(),eventTimes=[];
function memoTick(){if(++memoCount>MEMO_LIMIT)memoReset=true;}
// Zurücksetzen nur zwischen zwei Aufrufen, nie mitten in einer Spur (die Zahlen müssen zu den Datensätzen passen).
function memoClear(){
  traceMemo=new WeakMap();movedMemo=new WeakMap();movedPartMemo=new WeakMap();partMemo=new WeakMap();memoCount=0;memoReset=false;
  carrierIds=new Map();carrierNames=[];eventIds=new Map();eventTimes=[];
}
function traceRecord(prim,n){
  let per=traceMemo.get(prim);
  if(!per){per=new Map();traceMemo.set(prim,per);}
  let rec=per.get(n);
  if(rec!==undefined)return rec;
  rec=computeTraceRecord(prim,n);per.set(n,rec);memoTick();return rec;
}
function computeTraceRecord({e:[p,q],tag,weight},n){
  const h=vectorProduct(p,q),k=gcd(h[0],h[1])*(h[0]<0n||h[0]===0n&&h[1]<0n?-1n:1n);
  if(!k)return null;
  const A=h[0]/k,B=h[1]/k,N=BigInt(n);
  const [g,a,b]=bezout((A+B)*N,(-A+2n*B)*N);
  const offset=rat(-h[2],k),c=ratMod(offset,g),d=(offset[0]*c[1]-c[0]*offset[1])/(g*offset[1]*c[1]);
  const axis=B?0:1,span=3n*N*N*(B?B:A)/g,period=span<0n?-span:span;
  const shift=d*(axis===0?a-b:a+2n*b)*N;
  const name=[tag,A,B,c].join('|');
  let cid=carrierIds.get(name);
  if(cid===undefined){cid=carrierNames.length;carrierIds.set(name,cid);carrierNames.push(name);}
  const forward=fracCmp(q,p,axis)>0;
  const weightOnLine=tag==='line'?1:forward?weight:-weight;
  const events=[];
  const event=(t,w)=>{
    const key=t.join('/');
    let eid=eventIds.get(key);
    if(eid===undefined){eid=eventTimes.length;eventIds.set(key,eid);eventTimes.push(t);}
    events.push(eid,w);
  };
  const [start,end]=forward?[p,q]:[q,p];
  const t=ratMod(rat(start[axis]-shift*start[2],start[2]),period);
  const length=rat(end[axis]*start[2]-start[axis]*end[2],end[2]*start[2]);
  const finish=rat(t[0]*length[1]+length[0]*t[1],t[1]*length[1]);
  event(t,weightOnLine);
  // Ein Teilstück liegt innerhalb einer einzelnen Unterkachel.
  if(finish[0]>period*finish[1]){
    event([period,1n],-weightOnLine);event([0n,1n],weightOnLine);event(ratMod(finish,period),-weightOnLine);
  }else event(finish,-weightOnLine);
  return {cid,events};
}
// Eine Teilmenge (die Primitive eines Platzes in einem Zustand) wird je n einmal zu Summen (Träger, Ereignis, Zähler) verdichtet.
// Ein Primitivfeld mit `parts` (Liste solcher Teilmengen) wird teilmengenweise zusammengeführt, sonst Primitiv für Primitiv.
let partMemo=new WeakMap();
function partSums(part,n){
  let per=partMemo.get(part);
  if(!per){per=new Map();partMemo.set(part,per);}
  let sums=per.get(n);
  if(sums!==undefined)return sums;
  const acc=new Map(),order=[];
  for(const prim of part){
    const rec=traceRecord(prim,n);
    if(!rec)continue;
    const ev=rec.events;
    for(let j=0;j<ev.length;j+=2){
      const key=rec.cid*4194304+ev[j];
      if(!acc.has(key))order.push(rec.cid,ev[j],key);
      acc.set(key,(acc.get(key)||0)+ev[j+1]);
    }
  }
  const cids=[],eids=[],vs=[];
  for(let j=0;j<order.length;j+=3){cids.push(order[j]);eids.push(order[j+1]);vs.push(acc.get(order[j+2]));}
  sums={cids,eids,vs};per.set(n,sums);memoTick();return sums;
}
// keyOnly: nur der Schlüssel der Spur (Gleichheitsprüfungen); Eckpunkte und Träger werden dann nicht gebildet.
function hexTrace(primitives,n,keyOnly=false){
  if(memoReset)memoClear();
  const byCarrier=[],order=[];
  function add(cid,eid,v){
    let counts=byCarrier[cid];
    if(counts===undefined){counts=new Map();byCarrier[cid]=counts;order.push(cid);}
    counts.set(eid,(counts.get(eid)||0)+v);
  }
  if(primitives.parts){
    for(const part of primitives.parts){
      const {cids,eids,vs}=partSums(part,n);
      for(let j=0;j<cids.length;j++)add(cids[j],eids[j],vs[j]);
    }
  }else for(const prim of primitives){
    const rec=traceRecord(prim,n);
    if(!rec)continue;
    const ev=rec.events;
    for(let j=0;j<ev.length;j+=2)add(rec.cid,ev[j],ev[j+1]);
  }
  // Träger in der Reihenfolge des ersten Auftretens, Ereignisse je Träger mit ihrer Zeit; Summen 0 ändern die Spur nicht.
  const carriers=new Map();
  for(const cid of order){
    const events=new Map();
    for(const [eid,v] of byCarrier[cid])events.set(eid,{t:eventTimes[eid],v});
    carriers.set(carrierNames[cid],events);
  }
  const traces=[],anchors=new Map(),supports=[],midSource=[];
  for(const [key,events] of carriers){
    let level=0,previous=0;const runs=[];
    for(const {t,v} of [...events.values()].sort((a,b)=>signBig(a.t[0]*b.t[1]-b.t[0]*a.t[1]))){
      level+=v;const value=key.startsWith('line|')?Number(level>0):Math.sign(level);
      if(value!==previous){runs.push(t.join('/')+':'+value);previous=value;}
    }
    if(runs.length){
      traces.push(key+'='+runs.join(','));
      if(keyOnly)continue;
      const [,as,bs,offset]=key.split('|'),A=BigInt(as),B=BigInt(bs),[c,w]=offset.split(',').map(BigInt);
      supports.push([A*w,B*w,-c]);
      const axis=B?0:1;
      const N=BigInt(n),div=gcd((A+B)*N,(-A+2n*B)*N);
      const span=(B?B:A)*3n*N*N/div, period=span<0n?-span:span;
      const cyclic=runs.map(run=>run.split(':'));
      const before=cyclic.at(-1)[0]===period+'/1' ? cyclic.at(-2)?.[1]||'0' : '0';
      const after=cyclic[0][0]==='0/1'?cyclic[0][1]:'0';
      const breaks=cyclic.map(([at])=>at).filter(at=>at!=='0/1'&&at!==period+'/1');
      // Ein Ende am rechten Periodenrand ist auch dann ein Eckmerkmal, wenn
      // am linken Rand kein Intervall beginnt. Beide einseitigen Werte prüfen.
      if(before!==after)breaks.push('0/1');
      // Task 211: Rohdaten für die Intervallmitten (hexMidpoints), gerechnet wird erst bei Bedarf in hexDetect.
      midSource.push({line:key.startsWith('line|'),A,B,c,w,axis,period,cyclic,before,after});
      for(const at of breaks){
        const [v,d]=at.split('/').map(BigInt);
        const p=axis===0?point(B*w*v,c*d-A*w*v,B*w*d):point(c*d-B*w*v,A*w*v,A*w*d);
        const q=hexFoldPoint(p,n);anchors.set(q.join(),q);
      }
    }
  }
  return {key:traces.sort().join(';'),points:[...anchors.values()],supports,midSource};
}
function hexFoldPoint(p,n){
  const [x,y,w]=p,N=BigInt(n),den=3n*N*w;
  const floor=v=>v>=0n?v/den:-((-v+den-1n)/den);
  const a=floor(2n*x+y),b=floor(y-x);
  return point(x-N*(a-b)*w,y-N*(a+2n*b)*w,w);
}
function movedPrim(prim,m,t,key){
  let per=movedMemo.get(prim);
  if(!per){per=new Map();movedMemo.set(prim,per);}
  let out=per.get(key);
  if(out!==undefined)return out;
  const move=p=>{const [x,y,w]=affine(p,m);return point(x*t[2]+t[0]*w,y*t[2]+t[1]*w,w*t[2]);};
  const det=m[0]*m[3]-m[1]*m[2];
  out={e:prim.e.map(move),tag:prim.tag,weight:prim.tag==='line'?1:prim.weight*det};
  per.set(key,out);memoTick();return out;
}
function movedPart(part,m,t,key){
  let per=movedPartMemo.get(part);
  if(!per){per=new Map();movedPartMemo.set(part,per);}
  let out=per.get(key);
  if(out!==undefined)return out;
  out=part.map(prim=>movedPrim(prim,m,t,key));per.set(key,out);memoTick();return out;
}
function movedTrace(pieces,m,t){
  const key=m.join()+'|'+t.join();
  if(pieces.parts){
    const parts=pieces.parts.map(part=>movedPart(part,m,t,key));
    const out=[].concat(...parts);out.parts=parts;return out;
  }
  return pieces.map(prim=>movedPrim(prim,m,t,key));
}
const pdiff=(a,b)=>point(a[0]*b[2]-b[0]*a[2],a[1]*b[2]-b[1]*a[2],a[2]*b[2]);
const psum=(a,b)=>point(a[0]*b[2]+b[0]*a[2],a[1]*b[2]+b[1]*a[2],a[2]*b[2]);
function integralSpan(p,u,v){
  const k=u[0]||v[0]?0:1,g=gcd(BigInt(u[k]),BigInt(v[k]));
  return g!==0n&&p[k]%(p[2]*g)===0n;
}
function hexClass(found,n){
  const L=periods('hex',n),at=k=>found.filter(s=>s.k===k),dirs=d6.map((_,k)=>k).filter(k=>at(k).length);
  const rot=dirs.filter(k=>k%2===0).length,mirrors=dirs.filter(k=>k%2);
  if(!mirrors.length)return 'p'+rot;
  if(rot===6)return 'p6m';
  const pure=(k,p)=>{
    const m=d6[k],vec=v=>plus(v,act(m,v)),proj=psum(p,affine(p,m));
    return integralSpan(proj,...L.map(vec));
  };
  if(rot===3){
    const triplet=(mirrors[0]>>1)%2?'B':'A';
    for(const {t} of at(4))for(let i=0;i<3;i++)for(let j=0;j<3;j++){
      const delta=plus(times(L[0],i),times(L[1],j)),u=t[0]+BigInt(delta[0])*t[2],v=t[1]+BigInt(delta[1])*t[2];
      // (I−R120)^−1 = [1,-1;1,2]/3 in der Speichenbasis.
      const c=point(u-v,u+2n*v,3n*t[2]);
      if(!found.some(({k,t})=>k%2&&hexFoldPoint(pdiff(psum(affine(c,d6[k]),t),c),n).slice(0,2).every(e=>e===0n)))return 'p31m_'+triplet;
    }
    return 'p3m1_'+triplet;
  }
  const k=mirrors[0],m=d6[k],trans=new Set(at(0).map(e=>e.t.join()));
  const centered=[...at(0).map(e=>e.t),...L.map(p=>point(...p.map(BigInt)))].some(t=>{
    const v=psum(t,affine(t,m));
    return !trans.has(hexFoldPoint(point(v[0],v[1],2n*v[2]),n).join());
  });
  const axes=mirrors.filter(k=>at(k).some(e=>pure(k,e.t)));
  const name=rot===1?(centered?'cm':axes.length?'pm':'pg'):(centered?'cmm':axes.length===2?'pmm':axes.length===1?'pmg':'pgg');
  const dir=j=>hexDirections[j>>1];
  return name+'_'+(name==='pmg'?dir(axes[0]):dir(k));
}
// Task 197: Gruppenabschluss der bestätigten Symmetrien. Die Symmetrien des Torusmusters (Periode nL) bilden eine endliche Gruppe; liegt ein Kandidat (k,t)
// im Erzeugnis schon per Spur bestätigter Elemente, ist er sicher eine Symmetrie. Komposition wie product(): (a∘b) = (M_a·M_b, fold(M_a·t_b + t_a)).
// Schlüssel k|t mit t aus hexFoldPoint (kanonischer Vertreter, gekürzt). Rückfall: DETECT_CLOSURE=false; Tests: globalThis.TRUCHET_DETECT_CLOSURE/_VERIFY.
const DETECT_CLOSURE=true;
const d6Index=new Map(d6.map((m,k)=>[m.slice(0,4).join(),k]));
function hexSymmetryClosure(n,limit){
  const key=(k,t)=>k+'|'+t.join(),id={k:0,t:hexFoldPoint(point(0n,0n,1n),n)};
  const members=new Map([[key(id.k,id.t),id]]),gens=[];let off=false;
  const mul=(a,b)=>{
    const k=d6Index.get(product(d6[a.k],d6[b.k]).slice(0,4).join());
    return k===undefined?null:{k,t:hexFoldPoint(psum(affine(b.t,d6[a.k]),a.t),n)};
  };
  return {
    has:(k,t)=>!off&&members.has(key(k,t)),
    add(k,t){
      if(off||members.has(key(k,t)))return;
      gens.push({k,t});
      const queue=[...members.values()];
      while(queue.length){
        const x=queue.shift();
        for(const s of gens){
          const y=mul(x,s);
          if(!y||members.size>limit){off=true;return;}
          const ky=key(y.k,y.t);
          if(!members.has(ky)){members.set(ky,y);queue.push(y);}
        }
      }
    }
  };
}
// Task 211: Intervallmitten der Grundspur als zweiter Vorfilter. Eine Symmetrie bildet je Träger Bruchstellen auf Bruchstellen und damit die Mitten
// der Intervalle mit Wert ≠ 0 auf ebensolche Mitten ab (Linien auf Linien, Flächen auf Flächen; das Vorzeichen eines Flächenträgers wird nicht verglichen).
// Notwendige Bedingung: ein Kandidat, der eine Mitte nicht auf eine Mitte abbildet, ist keine Symmetrie. Träger ohne Bruchstelle liefern keine Mitte.
// Ein Durchlauf je Träger über die sortierten Läufe; Wert eines Intervalls = Wert nach seiner linken Bruchstelle; das letzte Intervall läuft über die Periode.
// Rückfall: DETECT_MIDS=false; Tests: globalThis.TRUCHET_DETECT_MIDS=false (aus), TRUCHET_DETECT_VERIFY (spurt jede Verwerfung nach), TRUCHET_DETECT_MIDS_STATS (Zähler).
const DETECT_MIDS=true;
function hexMidpoints(source,n,stats){
  const count=k=>{if(stats)stats[k]=(stats[k]||0)+1;};
  const line=new Map(),face=new Map();
  count('computed');
  for(const {line:isLine,A,B,c,w,axis,period,cyclic,before,after} of source){
    const marks=[];
    if(before!==after)marks.push([0n,1n,after]);
    for(const [at,value] of cyclic){
      if(at==='0/1'||at===period+'/1')continue;
      const [v,d]=at.split('/').map(BigInt);marks.push([v,d,value]);
    }
    if(!marks.length){count('noBreak');continue;}
    if(marks.length===1)count('single');
    for(let j=0;j<marks.length;j++){
      const [v1,d1,value]=marks[j];
      if(value==='0')continue;
      let [v2,d2]=marks[(j+1)%marks.length];
      if(j+1===marks.length){v2+=period*d2;count('wrap');}
      if(value==='-1')count('negative');
      const v=v1*d2+v2*d1,d=2n*d1*d2;
      const q=hexFoldPoint(axis===0?point(B*w*v,c*d-A*w*v,B*w*d):point(c*d-B*w*v,A*w*v,A*w*d),n);
      (isLine?line:face).set(q.join(),q);
    }
  }
  return {line:[...line.values()],lineKeys:new Set(line.keys()),face:[...face.values()],faceKeys:new Set(face.keys())};
}
function hexDetect(pieces,n){
  const base=hexTrace(pieces,n),anchors=base.points;
  if(!anchors.length){
    // Vollständig durchlaufende Träger haben keine Endpunkte. Alle Kreuzungen
    // ihrer periodischen Kopien in der primitiven Masche sind dennoch feste Merkmale.
    const [u,v]=periods('hex',n),within=new Map();
    const lines=base.supports.flatMap(([a,b,c])=>{
      const evalAt=p=>a*BigInt(p[0])+b*BigInt(p[1]);
      const U=evalAt(u),V=evalAt(v),step=gcd(U,V);
      const values=[c,c+U,c+V,c+U+V].sort((a,b)=>signBig(a-b));
      const first=values[0]/step-(values[0]<0n?1n:0n),last=values[3]/step+(values[3]>0n?1n:0n);
      const copies=[];
      for(let k=first;k<=last;k++)copies.push([a,b,c-k*step]);
      return copies;
    });
    function inside(p){
      const [x,y,w]=p,d=BigInt(3*n)*w;
      return 2n*x+y>=0n&&2n*x+y<d&&y-x>=0n&&y-x<d;
    }
    for(let i=0;i<lines.length;i++)for(let j=0;j<i;j++){
      const p=intersect(lines[i],lines[j]);if(p&&inside(p))within.set(p.join(),p);
    }
    anchors.push(...within.values());
    if(!anchors.length)return base.key?'continuous-line':'continuous-plane';
  }
  const keys=new Set(anchors.map(p=>p.join())),found=[];
  const useClosure=DETECT_CLOSURE&&globalThis.TRUCHET_DETECT_CLOSURE!==false,verify=globalThis.TRUCHET_DETECT_VERIFY===true;
  const group=useClosure?hexSymmetryClosure(n,12*anchors.length):null;
  // Task 211: Mittenfilter erst nach der ersten Ablehnung durch eine volle Spur (im Hauptfall ohne Ablehnungen wird nie gerechnet).
  const useMids=DETECT_MIDS&&globalThis.TRUCHET_DETECT_MIDS!==false,stats=globalThis.TRUCHET_DETECT_MIDS_STATS;
  let mids=null,rejected=0;
  for(let k=0;k<12;k++){
    const image=anchors.map(p=>affine(p,d6[k]));
    for(const dest of anchors){
      const t=hexFoldPoint(pdiff(dest,image[0]),n);
      if(!image.every(p=>keys.has(hexFoldPoint(psum(p,t),n).join())))continue;
      if(group&&group.has(k,t)){
        if(verify){
          globalThis.TRUCHET_DETECT_VERIFY_SKIPS=(globalThis.TRUCHET_DETECT_VERIFY_SKIPS||0)+1;
          if(hexTrace(movedTrace(pieces,d6[k],t),n,true).key!==base.key){globalThis.TRUCHET_DETECT_VERIFY_FAILS=(globalThis.TRUCHET_DETECT_VERIFY_FAILS||0)+1;throw Error('closure');}
        }
        found.push({k,t});continue;
      }
      if(useMids&&rejected){
        mids??=hexMidpoints(base.midSource,n,stats);
        const off=(list,set)=>!list.every(p=>set.has(hexFoldPoint(psum(affine(p,d6[k]),t),n).join()));
        if(off(mids.line,mids.lineKeys)||off(mids.face,mids.faceKeys)){
          if(stats)stats.rejected=(stats.rejected||0)+1;
          if(verify&&hexTrace(movedTrace(pieces,d6[k],t),n,true).key===base.key){
            globalThis.TRUCHET_DETECT_MIDS_FAILS=(globalThis.TRUCHET_DETECT_MIDS_FAILS||0)+1;throw Error('mids');
          }
          continue;
        }
      }
      if(hexTrace(movedTrace(pieces,d6[k],t),n,true).key===base.key){found.push({k,t});group?.add(k,t);}
      else rejected++;
    }
  }
  if(!found.some(({k})=>k===0))throw Error('partition');
  return hexClass(found,n);
}
// Der Innenvergleich umfasst bereits sämtliche Farbränder. Für Linien auf einer
// Platzseite zählt die Vereinigung der sichtbaren Intervalle beider Nachbarn.
function hexBoundaryCheck(problem,ops){
  if(problem.svgPieces){
    const canvas=hexBoundaryCheck({...problem,svgPieces:null},ops);
    const svg=hexBoundaryCheck({...problem,pieces:problem.svgPieces,svgPieces:null},ops);
    return board=>canvas(board)&&svg(board);
  }
  const {sites,n,pieces}=problem, sides=new Map(),profiles=new Map(),unions=new Map();
  function direction(a,b){
    const reversed=a[0]>b[0] || a[0]===b[0] && a[1]>b[1];
    if(reversed)[a,b]=[b,a];
    return {key:[(problem.reduce||hexMod)(a,n),minus(b,a)].join('|'),reversed,a,b};
  }
  sites.forEach((site,i)=>boundary(site.verts).forEach(([a,b],k)=>{
    const d=direction(a,b);
    if(!sides.has(d.key))sides.set(d.key,{...d,pair:[]});
    sides.get(d.key).pair.push({i,k,reversed:d.reversed});
  }));
  function profile(half,state,reverse){
    const {i,k,reversed}=half,key=[i,k,state,reverse].join();
    if(!profiles.has(key)){
      const line=[triBounds[1],triBounds[2],triBounds[0]][k];
      const intervals=[];
      for(const {e,tag} of pieces(i,state)){
        if(tag!=='line'||!e.every(p=>sideOf(p,line)===0n))continue;
        const span=e.map(([x,y,w])=>{
          const t=[x,y,w-y][k];
          return rat(reverse!==reversed?w-t:t,w);
        }).sort(compare);
        intervals.push(span);
      }
      profiles.set(key,intervals);
    }
    return profiles.get(key);
  }
  function compare(a,b){return signBig(a[0]*b[1]-b[0]*a[1]);}
  function signature(side,board,reverse){
    const [a,b]=side.pair,key=[side.key,board[a.i],board[b.i],reverse].join('|');
    if(!unions.has(key)){
      const spans=[...profile(a,board[a.i],reverse),...profile(b,board[b.i],reverse)].sort((u,v)=>compare(u[0],v[0]));
      const merged=[];
      for(const [left,right] of spans){
        const prev=merged.at(-1);
        if(!prev || compare(prev[1],left)<0)merged.push([left,right]);
        else if(compare(prev[1],right)<0)prev[1]=right;
      }
      unions.set(key,JSON.stringify(merged.map(span=>span.map(t=>t.join('/')))));
    }
    return unions.get(key);
  }
  const images=ops.flatMap(op=>[...sides.values()].map(side=>{
    const d=direction(act(op,side.a),act(op,side.b));
    return {side,target:sides.get(d.key),reverse:d.reversed};
  }));
  return board=>images.every(({side,target,reverse})=>signature(side,board,reverse)===signature(target,board,false));
}
function hexSolve(problem,group,seed,free,all=false,scan=null){
  const {n,sites,places,states,checks}=problem,rnd=rng(seed);
  const phases=problem.generators?problem.generators(group):hexGenerators(group,n,places.translations),seen=new Set();
  const shuffled=xs=>xs.map(v=>[rnd(),v]).sort((a,b)=>a[0]-b[0]).map(e=>e[1]);
  let attempts=0,orbitWork=0,limited=false,hadDomains=false,hadSeams=false,rejectedPaint=false,chosen;
  for(const phase of phases){
    const {ops,anchor}=phase;
    if(scan && (scan.accept?!scan.accept(phase):scan.shifted!==anchor.some(Boolean)))continue;
    if(n>1&&orbitWork>25000){limited=true;break;}
    const used=new Set(),domains=[];
    for(let i=0;i<sites.length;i++)if(!used.has(i)){
      const orbit=[i],jumps=new Map();
      for(const here of orbit){
        orbitWork++;used.add(here);const moves=ops.map(op=>places.move(here,op));jumps.set(here,moves);
        for(const [j] of moves)if(!jumps.has(j)&&!orbit.includes(j))orbit.push(j);
      }
      const choices=[];
      for(let k=0;k<states.length;k++){
        const values=new Map([[i,k]]);let valid=true;
        for(const [j,s] of values)for(const [to,op] of jumps.get(j)){
          const t=states[s].turns[op];if(values.has(to)&&values.get(to)!==t)valid=false;else values.set(to,t);
        }
        if(valid){
          const fit=[...values].every(([j,s])=>jumps.get(j).every(([to,turn])=>
            problem.interior(j,s,turn)===problem.interior(to,values.get(to),0)));
          if(fit){
            const choice=[...values];choice.proven=choice.every(([j,s])=>jumps.get(j).every(([to,turn])=>
              problem.interior(j,s,turn,true)===problem.interior(to,values.get(to),0,true)));
            choices.push(choice);
          }else rejectedPaint=true;
        }
      }
      domains.push(shuffled(choices));
      if(!choices.length)break;
    }
    if(domains.some(d=>!d.length))continue;
    hadDomains=true;
    const board=sites.map(()=>-1);
    let boundaryCheck;
    // Iterativ, damit auch die Lastprobe mit 1536 unabhängigen Plätzen ausführbar ist.
    const cursors=domains.map(()=>0);let level=0;
    while(level>=0){
      if(n>1&&++attempts>20000){limited=true;break;}
      if(level===domains.length){
        hadSeams=true;
        const key=board.join(',');
        if(!seen.has(key)){
          if(!ops.length||domains.every((d,i)=>d[cursors[i]-1].proven)||
             (boundaryCheck??=hexBoundaryCheck(problem,ops))(board)){
            seen.add(key);
            const candidate={board:board.slice(),ops,anchor};
            if(scan){
              if(scan.visit(candidate))return candidate;
            }else{
              if(!chosen)chosen=candidate;
              if(!all)return chosen;
            }
          }
        }
        level--;continue;
      }
      if(cursors[level]>0)for(const [i] of domains[level][cursors[level]-1])board[i]=-1;
      if(cursors[level]===domains[level].length){cursors[level]=0;level--;continue;}
      const choice=domains[level][cursors[level]++];
      for(const [i,k] of choice)board[i]=k;
      if(free||choice.every(([i])=>checks[i].every(check=>check(board,states))))level++;
    }
    if(limited)break;
  }
  if(chosen)return {...chosen,count:seen.size};
  if(scan && !limited){scan.reason=rejectedPaint||hadSeams?'composition':!hadDomains?'fixed':'seam';return null;}
  throw Error(limited?'limit':rejectedPaint||hadSeams?'composition':!hadDomains?'fixed':'seam');
}
// Einheiten bleiben die Speichen der Basis. Gegenüberliegende Randseiten
// bekommen denselben Schlüssel. Ihre Teilstrecken werden exakt vereinigt.
function hexSeamLines(n) {
  const sides=new Map();
  function add(edge,a,b){
    if(a[0]>b[0] || a[0]===b[0] && a[1]>b[1])[a,b]=[b,a];
    const d=minus(b,a),axis=d[0]?0:1;
    const key=[hexMod(a,n),d].join('|');
    if(!sides.has(key))sides.set(key,{a,d,events:new Map()});
    const {events}=sides.get(key);
    const ends=edge.map(p=>rat(p[axis]-BigInt(a[axis])*p[2],p[2]*BigInt(d[axis])));
    if(ends[0][0]*ends[1][1]>ends[1][0]*ends[0][1])ends.reverse();
    ends.forEach((t,i)=>{
      const key=t.join('/');
      if(!events.has(key))events.set(key,{t,delta:0});
      events.get(key).delta+=i?-1:1;
    });
  }
  function write(emit){
    for(const {a,d,events} of sides.values()){
      let active=0,previous;
      for(const {t:[v,w],delta} of [...events.values()].sort((p,q)=>signBig(p.t[0]*q.t[1]-q.t[0]*p.t[1]))){
        const p=point(BigInt(a[0])*w+BigInt(d[0])*v,BigInt(a[1])*w+BigInt(d[1])*v,w);
        if(active>0)emit([previous,p]);
        previous=p;active+=delta;
      }
    }
  }
  return {add,write};
}
function hexWrite(sheet,problem,solution){
  const {n,source,states,sites}=problem,{board,ops}=solution;
  const factor=sheet.shapeSizeFactor/n;
  const gridSpec=n===1?{...sheet.gridSpec}:gridSpecForOrdnung('hex',sheet.gridSpec.ordnung*n,sheet.gridSpec.lage);
  const grid=layerGridForSpec(sheet.outerCorners,sheet.centroid,'hex',sheet.shapeSizeFactor,factor,gridSpec,'hex',sheet.canvasW,sheet.canvasH);
  const regular=grid.nodes.length,known=new Map(),vertices=new Map(),faces={nodes:[],faces:[]},edges=new Map();
  const paintData={nodes:[],faces:[]},pverts=new Map();let paintAll=true;
  const seams=hexSeamLines(n);
  for(const g of buildGridNodes(gridSpec)){
    known.set(point(-BigInt(n*g.u6),BigInt(n*(g.u6+g.v6)),BigInt(6*gridSpec.ordnung)).join(),g.id);
  }
  function node(p){
    const key=p.join();
    if(!known.has(key)){
      if(grid.nodes.length-regular>=SESSION_MAX_FREE_NODES)throw Error('nodes');
      const id=grid.nodes.length+1;grid.nodes.push({id,...source.pix(p),free:true});known.set(key,id);
    }
    return known.get(key);
  }
  function writeEdge(edge){
    const ids=edge.map(node);
    edges.set(ids.slice().sort((a,b)=>a-b).join(),ids);
  }
  for(const [i,k] of board.entries()){
    const site=sites[i],tile=states[k],data=turnTile(tile,site.op);
    data.edges.forEach((edge,j)=>{
      const local=tile.edges[j];
      // Reihenfolge der Dreiecksseiten: y=0, x+y=1, x=0.
      const side=local.every(p=>p[1]===0n)?0:local.every(p=>p[0]+p[1]===p[2])?1:local.every(p=>p[0]===0n)?2:-1;
      if(side<0)writeEdge(edge);
      else seams.add(edge,site.verts[side],site.verts[(side+1)%3]);
    });
    for(const f of data.faces){
      const ids=f.points.map(q=>{
        const key=q.join();if(!vertices.has(key)){
          const id=faces.nodes.length;faces.nodes.push({id,...source.pix(q)});vertices.set(key,id);
        }
        return vertices.get(key);
      });
      const coords=ids.map(id=>faces.nodes[id]),o=coords[0];
      const area=Math.abs(boundary(coords).reduce((sum,[a,b])=>sum+(a.x-o.x)*(b.y-o.y)-(a.y-o.y)*(b.x-o.x),0))/2;
      faces.faces.push({nodeIds:ids,color:f.color,area});
    }
    if(data.paint)for(const f of data.paint){
      const ids=f.points.map(q=>{const key=q.join();if(!pverts.has(key)){const id=paintData.nodes.length;paintData.nodes.push({id,...source.pix(q)});pverts.set(key,id);}return pverts.get(key);});
      const coords=ids.map(id=>paintData.nodes[id]),o=coords[0];
      const area=Math.abs(boundary(coords).reduce((sum,[a,b])=>sum+(a.x-o.x)*(b.y-o.y)-(a.y-o.y)*(b.x-o.x),0))/2;
      paintData.faces.push({nodeIds:ids,color:f.color,area});
    }else paintAll=false;
  }
  seams.write(writeEdge);
  return {...grid,gridSpec,nodeCount:toLegacy(gridSpec),shape:'hex',shapeSizeFactor:factor,rotation:0,offsetX:0,offsetY:0,
    symmetryMode:'none',enabled:true,showFaces:true,isTruchet:true,quarterFaces:faces,connections:[...edges.values()],redoStack:[],trailOps:ops,...(paintAll&&paintData.faces.length?{paintFaces:paintData}:{})};
}
function hexImageType(problem,solution){
  const n=problem.n;
  // Eine nachgewiesene Unterperiode verkleinert ausschließlich den Detektorlauf.
  // Positionen, Maschenrand und Anschlüsse des Ausgabeblatts behalten das gewählte n.
  let detectionOrder=n,selection=problem.sites.map((_,i)=>i);
  for(let d=1;d<n;d++){
    if(n%d)continue;
    const periodic=periods('hex',d).every(t=>solution.board.every((k,i)=>{
      const [j,turn]=problem.places.move(i,[1,0,0,1,...t]);
      return problem.interior(i,k,turn,true)===problem.interior(j,solution.board[j],0,true);
    }));
    if(periodic){
      const ids=new Map(problem.sites.map((site,i)=>[site.center.join(),i]));
      selection=hexSites(d).map(site=>ids.get(site.center.join()));
      detectionOrder=d;break;
    }
  }
  const sited=problem.sitedPieces??=new Map();
  const pieces=selection.flatMap(i=>{
    const k=solution.board[i],key=i*100000+k;
    let moved=sited.get(key);
    if(!moved){moved=movedTrace(problem.svgPieces(i,k),problem.sites[i].op,[0n,0n,1n]);sited.set(key,moved);}
    return moved;
  });
  pieces.parts=selection.map(i=>sited.get(i*100000+solution.board[i]));
  const image=hexTrace(pieces,detectionOrder,true).key;
  if(!solution.ops.every(op=>hexTrace(movedTrace(pieces,op,[0n,0n,1n]),detectionOrder,true).key===image))throw Error('witness');
  return hexDetect(pieces,detectionOrder);
}
// Alle platztreuen Operationen der sichtbaren Linien und Farben. Auch ein
// geteiltes Randstück wird aus beiden Seiten der Naht zusammengesetzt.
function hexGridType(p,board){
  if(!p.isometries){
    p.isometries=d6.flatMap((m,k)=>p.places.translations.map(t=>{
      const op=[...m.slice(0,4),...t];
      return {k,op,t:point(...t.map(BigInt)),moves:p.sites.map((_,i)=>p.places.move(i,op))};
    }));
  }
  const found=[];
  for(const a of p.isometries){
    if(!a.moves.every(([j,t],i)=>p.interior(i,board[i],t)===p.interior(j,board[j],0)))continue;
    if(!a.moves.every(([j,t],i)=>p.interior(i,board[i],t,true)===p.interior(j,board[j],0,true)) &&
       !(a.boundary??=hexBoundaryCheck(p,[a.op]))(board))continue;
    found.push(a);
  }
  return hexClass(found,p.n);
}
const hexPointSizes={p1:1,p2:2,pm:2,pg:2,cm:2,p3:3,pmm:4,pmg:4,pgg:4,cmm:4,p3m1:6,p31m:6,p6:6,p6m:12};
const hexTypeTie={pm:0,pg:0,pmm:0,pgg:0,pmg:0,cm:1,cmm:1,p31m:0,p3m1:0};
function hexRank(wanted,variant){
  if(wanted===variant)return 0;
  const g=variant.split('_')[0];
  return (hexPointSizes[g]||24)*10+(hexTypeTie[g]||0);
}
// Eine zusätzliche Translation kann den Bravais-Typ ändern, jedoch keine
// vorhandene Drehung oder reine Spiegelachse aufheben.
function hexRankBound(id,grid){
  const g=grid.split('_')[0],wanted=id.split('_')[0];
  if(hexPointSizes[g]>hexPointSizes[wanted] ||
     (wanted==='pg'&&['pm','cm'].includes(g)) ||
     (['pmg','pgg'].includes(wanted)&&['pmm','cmm'].includes(g)) ||
     (wanted==='pgg'&&g==='pmg')){
    return hexPointSizes[g]*10;
  }
  return 0;
}
function hexPreferred(p,id,seed,free){
  const cache=p.ranks??=new Map(),types=p.imageTypes??=new Map();
  // Aufwand für das Rasterinventar wächst quadratisch mit der Platzanzahl.
  // Auch ohne Inventar kann ein unmittelbar exakter Zeuge benutzt werden.
  if(p.n>4){
    const first=hexSolve(p,id,5,free);
    first.variant=hexImageType(p,first);
    if(first.variant===id)return {...first,stage:first.anchor.some(Boolean)?3:1};
    throw Error('limit');
  }
  const rankingKey=[id,free].join(),reasons=[];
  function scan(shifted,onlyExact=false){
    let pool=[],score=Infinity,expensive=0;
    const pass={shifted,visit(item){
      const key=item.board.join();
      let info=types.get(key);
      if(!info){info={grid:hexGridType(p,item.board)};types.set(key,info);}
      const bound=hexRankBound(id,info.grid);
      if(bound>=score||onlyExact&&bound>0)return false;
      // Eine vollständige Vektorklassifikation ist wesentlich teurer als
      // eine Orbitbelegung. Das feste Budget zählt logische Abfragen auch
      // bei Cachetreffern, damit die Reihenfolge der UI-Bedienung egal ist.
      if(++expensive>Math.max(32,Math.floor(480/p.n/p.n)))throw Error('limit');
      info.variant??=hexImageType(p,item);
      const rank=hexRank(id,info.variant);
      if(!onlyExact||!rank){
        if(rank<score){pool=[];score=rank;}
        if(rank===score && pool.length<12)pool.push({...item,variant:info.variant,stage:(shifted?3:1)+Number(rank>0)});
      }
      return rank===0;
    }};
    hexSolve(p,id,5,free,false,pass);
    if(!pool.length)reasons.push(pass.reason);
    return pool;
  }
  let ranked=cache.get(rankingKey);
  if(!ranked){
    try{
      let pool=scan(false);
      if(!pool.length)pool=scan(true);
      if(!pool.length)throw Error(reasons.includes('composition')?'composition':reasons.includes('seam')?'seam':'fixed');
      let alternate;
      if(pool[0].stage===2){
        try{alternate=scan(true,true)[0]?.anchor;}catch(e){if(e.message!=='limit')throw e;}
      }
      ranked={pool,alternate};
    }catch(e){ranked=e.message;}
    cache.set(rankingKey,ranked);
  }
  if(typeof ranked==='string')throw Error(ranked);
  let chosen=ranked.pool[Math.floor(rng(seed)()*ranked.pool.length)];
  // Nach der seedunabhängigen Stufenentscheidung zusätzliche Belegungen
  // derselben Stufe versuchen. Ein verworfener Versuch ändert den Status nie.
  if(seed!==5 && chosen.stage%2===1){
    try{hexSolve(p,id,seed,free,false,{shifted:chosen.stage===3,visit(item){
      const key=item.board.join();
      let info=types.get(key);
      if(!info){info={grid:hexGridType(p,item.board)};types.set(key,info);}
      if(!hexRankBound(id,info.grid))info.variant??=hexImageType(p,item);
      if(info.variant===id)chosen={...item,variant:id,stage:chosen.stage};
      return true;
    }});}catch(e){if(e.message!=='limit')throw e;}
  }
  return {...chosen,shiftedAnchor:ranked.alternate};
}
function compileHex(sheet,id,seed,n,free,problem=hexProblem(sheet,n)){
  const start=performance.now(),solution=hexPreferred(problem,id,seed,free);
  const searchMs=performance.now()-start,layer=hexWrite(sheet,problem,solution);
  const variant=solution.variant;
  const radius=Math.hypot(sheet.outerCorners[0].x-sheet.centroid.x,sheet.outerCorners[0].y-sheet.centroid.y);
  layer.quarterResult={detected:variant.split('_')[0],variant,searchMs,places:6*n*n,
    stage:solution.stage, anchor:solution.anchor, offset:radius*Math.sqrt(hexNorm2(solution.anchor))/6,
    shiftedExact:solution.shiftedAnchor && radius*Math.sqrt(hexNorm2(solution.shiftedAnchor))/6};
  return layer;
}

// C1b: alle Hex-Familien ohne p4. p1 hat zwei Stellungen: '' = bisheriges p1 (Halbdrehung erzwungen, Ergebnis meist p2), 'u' = echtes p1 (Plätze unabhängig).
// Die Reihenfolge der bisherigen Ids bleibt (p1, p2, pmm, pmg, pgg, cmm, p6, p6m); die neuen Familien stehen wie im Hex dazwischen.
const triangleFamilies={p1:['','u'],p2:[''],pm:hexDirections,pg:hexDirections,cm:hexDirections,pmm:hexPairs,pmg:hexDirections,pgg:hexPairs,cmm:hexPairs,p3:[''],p3m1:['A','B'],p31m:['A','B'],p6:[''],p6m:['']};
const triangleGroups=Object.entries(triangleFamilies).flatMap(([g,ds])=>ds.map(d=>d?g+'_'+d:g));
const triangleMod=(p,m)=>p.map(x=>mod(x,m));
// Flip-freie Erzeuger (ohne Halbdrehung): pm, pg, cm, p3, p3m1, p31m und das echte p1 (Id 'p1_u', Ziel-Variante p1). Die bisherigen Ids laufen unverändert über den alten Erzeuger.
const triangleFreeFamilies=new Set(['pm','pg','cm','p3','p3m1','p31m']);
const triangleFreeIds=new Set([...hexVariants.filter(v=>triangleFreeFamilies.has(v.split('_')[0])),'p1_u']);
const triangleRankTarget=id=>id==='p1_u'?'p1':id;
function triangleProblem(sheet,size,single=false){
  if(!Number.isSafeInteger(size)||size<1)throw Error('parameter');
  const n=2*size;
  if(n*n>20000)throw Error('capacity');
  const source=hexSource(sheet),reading=(()=>{try{return centreOf(sheet,source);}catch(error){return null;}})(),more=!single&&reading&&reading.status==='belegt'?reading.tile:null,states=hexTileStates(source.tile,more),sites=[];
  if(n*n*(source.tile.edges.length+source.tile.faces.length)>20000)throw Error('capacity');
  // Erste Ecke der Supermasche bleibt ein Basisgitterpunkt; ganze Basistranslationen halten sie nahe der Mitte.
  const origin=-2*Math.floor(size/3);
  for(let x=0;x<n;x++)for(let y=0;y<n;y++)for(const down of [0,1]){
    const op=down?[-1,0,0,-1,x+1,y+1]:[1,0,0,1,x,y];
    const verts=triVerts.map(p=>act(op,p)),center=verts.reduce(plus,[0,0]);
    sites.push({op,verts,center,upCell:x+y+down<n});
  }
  const places=hexPlaces(n,sites,triangleMod);
  function frameOf(site){
    const [x,y]=site.center.map(t=>2*Math.floor(t/6));
    const down=(site.center[0]-3*x)+(site.center[1]-3*y)>6;
    const base=down?[-1,0,0,-1,x+2,y+2]:[1,0,0,1,x,y];
    return product(invertIso(site.op),base);
  }
  const mid=4-6*origin;
  // Abschluss der Erzeuger in der Ebene modulo n (Matrix + Verschiebung), sortiert als Gruppenschlüssel.
  function groupKey(ops){
    const red=op=>[...op.slice(0,4),...triangleMod(op.slice(4),n)],seen=new Map([['1,0,0,1,0,0',[1,0,0,1,0,0]]]),queue=[[1,0,0,1,0,0]];
    while(queue.length){const g=queue.shift();for(const o of ops){const h=red(product(o,g)),k=h.join();if(!seen.has(k)){seen.set(k,h);queue.push(h);}}}
    return [...seen.keys()].sort().join('#');
  }
  // Ankerlage (Sechstel, relativ zur Ebenenmitte wie beim alten Erzeuger). Nur p3 hat sie: der Fixpunkt der Drehung (I−A)^−1 t, gleichwertige Lagen
  // modulo nZ², die der Mitte nächste (am Bild gemessen, Trefferquote 1,0000). Spiegel- und Gleitachsen sowie p3m1/p31m bleiben bei Anker 0 (Rückfall,
  // C1b-Bericht Abschnitt 4): die gemessene Achslage stimmte mit der aus den Erzeugern gerechneten nicht überein.
  function elementAnchor(group,ops){
    if(group!=='p3')return [0,0];
    const M=2/3-origin,[a,b,c,d,e,f]=ops[0],det=(1-a)*(1-d)-b*c;let best=null;
    for(const x of [-1,0,1])for(const y of [-1,0,1]){
      const delta=[6*(((1-d)*e+b*f)/det+n*x-M),6*((c*e+(1-a)*f)/det+n*y-M)];
      if(!best||hexNorm2(delta)<hexNorm2(best))best=delta;
    }
    return best;
  }
  function* freeGenerators(group){
    if(group==='p1_u'){yield {ops:[],anchor:[0,0]};return;}
    const keys=new Set(),groups=new Set(),found=[];
    for(const {ops} of hexGenerators(group,n,places.translations)){
      const key=ops.map(op=>[...op.slice(0,4),...triangleMod(op.slice(4),n)].join()).join('|');
      if(keys.has(key))continue;keys.add(key);
      if(!ops.every(op=>sites.every((_,i)=>{const [j,t]=places.move(i,op);return j!==undefined&&t>=0;})))continue;
      const g=groupKey(ops);
      if(groups.has(g))continue;groups.add(g);
      found.push({ops,anchor:elementAnchor(group,ops)});
    }
    // der Mitte nächste Lage zuerst (stabile Reihenfolge bei gleichem Abstand)
    yield* found.map((g,i)=>[hexNorm2(g.anchor),i,g]).sort((p,q)=>p[0]-q[0]||p[1]-q[1]).map(e=>e[2]);
  }
  // Periodenkollaps: Die Halbwendung um die Ebenenmitte (flip) und die Drehung um c ergeben die Verschiebung 2(c−c0); nur wenn sie modulo n verschwindet
  // (c in {0, 3n}² Sechstel), behält die Gruppe auf dem Torus ihre volle Orbitzahl. Sonst fallen die Orbits auf wenige zusammen (p6: 2 statt 6/12/22).
  function collapseFree(turn){
    const half=[...turn.slice(0,4)].every((x,i)=>x===[-1,0,0,-1][i])?turn:product(product(turn,turn),turn);
    return triangleMod(product([-1,0,0,-1,n,n],half).slice(4),n).every(x=>x===0);
  }
  // Zentren in Sechsteln der Kantenlänge. (I−R)c muss ganzzahlig sein.
  function* generators(group){
    if(triangleFreeIds.has(group)){yield* freeGenerators(group);return;}
    const flip=[-1,0,0,-1,n,n];
    if(group==='p1'){yield {ops:[flip],anchor:[0,0]};return;}
    const [family,axis]=group.split('_'),sixfold=family==='p6'||family==='p6m';
    // Halbwendungsfamilien (p2, pmm, cmm, pmg, pgg) drehen um d6[6]; p6 und p6m um 60°.
    const r=sixfold?d6[2]:d6[6];
    const k=Math.max(0,hexDirections.indexOf(axis)),mirror=sixfold?d6[1]:d6[2*k+1];
    // pmg: reine Spiegelachse, pgg: Gleitachse. Ganzzahlige Verschiebungen t liefern alle Lagen modulo n.
    // Gleitregel: Die Achse einer Gleitspiegelung hat Verschiebung ≠ 0 entlang der Achse, 2v = (I+M)t ist ein Gitterverschiebung ganzer Maschen.
    const lifts=[];
    if(family==='pmg'||family==='pgg')for(let x=-n;x<=n;x++)for(let y=-n;y<=n;y++){
      const along=plus([x,y],act([...mirror.slice(0,4),0,0],[x,y])),pure=!along[0]&&!along[1];
      if(family==='pmg'?pure:!pure)lifts.push([...mirror.slice(0,4),x,y]);
    }
    const anchors=[],seen=new Set();
    for(let i=0;i<6*n;i++)for(let j=0;j<6*n;j++){
      const c=[i,j],around=m=>[...m.slice(0,4),...minus(c,act(m,c)).map(x=>x/6)];
      const turn=around(r);
      const others=family==='p2'||family==='p6'?[null]:lifts.length?lifts:[around(mirror)];
      if(!turn.every(Number.isInteger))continue;
      let delta;
      for(const x of [-1,0,1])for(const y of [-1,0,1]){
        const v=[i-mid+6*n*x,j-mid+6*n*y];
        if(!delta||hexNorm2(v)<hexNorm2(delta))delta=v;
      }
      for(const m of others){
        const ops=m?[turn,m]:[turn];
        if(!ops.every(op=>op.every(Number.isInteger)))continue;
        const key=ops.map(op=>[...op.slice(0,4),...triangleMod(op.slice(4),n)].join()).join('|');
        if(lifts.length){if(seen.has(key))continue;seen.add(key);}
        anchors.push({ops:[flip,...ops],anchor:delta,free:collapseFree(turn)});
      }
    }
    // Kollapsfreie Anker zuerst (stabil nach Abstand), die übrigen dahinter als Rückfall.
    anchors.sort((a,b)=>(b.free-a.free)||hexNorm2(a.anchor)-hexNorm2(b.anchor));
    yield* anchors;
  }
  return {...trianglePaint(source,states,sites,frameOf),states,sites,source,places,n,origin,centre:!!more,centreTile:more,
    checks:hexMesh(n,sites,triangleMod),generators,reduce:triangleMod};
}
// Die quadratische Fundamentalraute in 60°-Koordinaten ist dreimal im Hex-Periodenparallelogramm enthalten.
function triangleType(p,board){
  const key=board.join(),cache=p.types??=new Map();
  if(cache.has(key))return cache.get(key);
  // Exakte Unterperioden der vollständigen lokalen Zeicheninhalte verkleinern den Detektor.
  let period=p.n;
  for(let d=1;d<p.n;d++){
    if(p.n%d)continue;
    if([[d,0],[0,d]].every(t=>board.every((k,i)=>{
      const [j,r]=p.places.move(i,[1,0,0,1,...t]);
      return p.interior(i,k,r,true)===p.interior(j,board[j],0,true);
    }))){period=d;break;}
  }
  const local=p.sites.flatMap((s,i)=>s.center.every(x=>x<3*period)?
    movedTrace(p.svgPieces(i,board[i]),s.op,[0n,0n,1n]):[]);
  const pieces=[0,1,2].flatMap(k=>movedTrace(local,I,point(BigInt(k*period),0n)));
  const variant=hexDetect(pieces,period);
  cache.set(key,variant);
  return variant;
}
// Herkunft der Zustände einer Belegung: 3 = Eck- und Mitte-Bild, 2 = nur Mitte, 1 = nur Eck (nur bei belegter Mitte gebraucht).
function centreCategory(p,board){
  let bits=0;
  for(const k of board)if(k>=0)bits|=p.states[k].origin;
  return bits===3?3:bits;
}
// Farbanteil bei belegter Mitte: Farbflächen-Vektor je Kachel (Anteil je Farbe an der gezeichneten Fläche). t = Projektion des mittleren Bildvektors auf die
// Strecke Eck → Mitte (0 = reine Eck-Kachel, 1 = reine Mitte-Kachel; bei einfarbigen Zuständen der Anteil der Mitte-Farbe). Kandidaten mit t im Band
// [0,3; 0,7] sind bevorzugt; ohne Band (Vektoren von Eck und Mitte um weniger als 0,05 verschieden, keine Mitte) bleibt alles wie bisher.
const triangleBand=[0.3,0.7];
function triangleMix(p){
  if(p.mix!==undefined)return p.mix;
  p.mix=null;
  if(!p.centre||!p.centreTile)return null;
  const area=t=>{
    const m=new Map();let sum=0;
    for(const f of t.faces){
      if(!f.color)continue;
      const q=f.points.map(unit);let a=0;
      for(let i=0;i<q.length;i++){const [x,y]=q[i],[u,v]=q[(i+1)%q.length];a+=x*v-u*y;}
      a=Math.abs(a)/2;m.set(f.color,(m.get(f.color)||0)+a);sum+=a;
    }
    return {m,sum};
  };
  const eck=area(p.source.tile),mid=area(p.centreTile);
  if(!(eck.sum>0)||!(mid.sum>0))return null;
  const colours=[...new Set([...eck.m.keys(),...mid.m.keys()])],vE=colours.map(c=>(eck.m.get(c)||0)/eck.sum),vM=colours.map(c=>(mid.m.get(c)||0)/mid.sum);
  const gap=vE.reduce((s,x,i)=>s+Math.abs(x-vM[i]),0)/2,den=vE.reduce((s,x,i)=>s+(vM[i]-x)**2,0);
  if(gap<0.05)return null;
  return p.mix={colours,vE,vM,den,states:p.states.map(area)};
}
// Abstand des Bildanteils t einer Belegung zum Band (0 = im Band). null, wenn es kein Band gibt.
function triangleBandGap(p,board,id){
  const X=triangleMix(p);
  if(!X)return null;
  const full=triangleFreeIds.has(id),acc=new Map();let tot=0;
  for(const [i,s] of p.sites.entries())if(s.upCell||full){
    const k=board[i];if(k<0)continue;
    const st=X.states[k];tot+=st.sum;
    for(const [c,a] of st.m)acc.set(c,(acc.get(c)||0)+a);
  }
  if(!(tot>0))return 0;
  const t=X.colours.reduce((s,c,i)=>s+((acc.get(c)||0)/tot-X.vE[i])*(X.vM[i]-X.vE[i]),0)/X.den;
  return Math.max(0,triangleBand[0]-t,t-triangleBand[1]);
}
function trianglePreferred(p,id,seed,free){
  if(!triangleGroups.includes(id))throw Error('parameter');
  if(p.n>12&&p.states.length>1)throw Error('limit');
  const cache=p.ranks??=new Map(),key=[id,free].join();
  // Belegte Mitte: Rang (erkannte Gruppe = gewählte Id) zuerst, darin beide > nur Mitte > nur Eck. Der Laufzeitdeckel (Größe 1 und 2: max(16, 128/Größe); ab Größe 3 fest 8 Besuche) und das Behalten des besten Kandidaten
  // bei der Grenze gelten nur in diesem Pfad; ohne belegte Mitte läuft die Suche wie bisher (128 Besuche, dann 'limit').
  const centre=!!p.centre,cap=centre?(p.n<=4?Math.max(16,Math.floor(128/(p.n/2))):8):128;
  if(!cache.has(key)){
    let result,reason='fixed',pool=[],rank=Infinity,top=0,limited=false;
    // Halbwendungsfamilien: kollapsfreie Anker vor den beiden bisherigen Durchgängen (Anker 0, verschobene); das beste Ergebnis über alle Durchgänge gilt,
    // die Suche endet früh bei einem Treffer (Rang 0 beziehungsweise bei einer Mitte beide Bilder).
    const half=['p2','pmm','cmm','pmg','pgg','p6','p6m'].includes(id.split('_')[0]);
    const passes=half?[{accept:ph=>ph.free===true},{accept:ph=>!ph.free&&!ph.anchor.some(Boolean)},{accept:ph=>!ph.free&&ph.anchor.some(Boolean)}]:[{shifted:false},{shifted:true}];
    try{
      for(const part of passes){
        let count=0;
        const pass={...part,visit(item){
          if(++count>cap)throw Error('limit');
          const variant=triangleType(p,item.board),g=variant.split('_')[0];
          const value=hexRank(triangleRankTarget(id),variant),cat=centre?centreCategory(p,item.board):0;
          // Rangfolge: Gruppe, Kategorie, dann (nur mit Band) der Abstand des Farbanteils zum Band.
          const gap=centre?triangleBandGap(p,item.board,id):null,score=cat*1000+(gap===null?0:999-Math.round(998*Math.min(gap,1)));
          if(value<rank||centre&&value===rank&&score>top){rank=value;top=score;pool=[];}
          if(value===rank&&(!centre||score===top)&&pool.length<12&&(!pool.length||item.anchor.join()===pool[0].anchor.join()))pool.push({...item,variant,...(centre?{cat}:{}),stage:(item.anchor.some(Boolean)?3:1)+Number(value!==0)});
          // Die Halbwendung erzwingt p2 als kleinste Obergruppe der freien Mindestwahl.
          return p.states.length===1 || (value===0 || id==='p1'&&g==='p2') && (!centre||cat===3&&!gap);
        }};
        let hit;
        // Halbwendungsfamilien: Die Grenze eines Durchgangs beendet nur ihn (ein späterer Durchgang kann das exakte Bild finden), das bisher beste Ergebnis bleibt.
        try{hit=hexSolve(p,id,5,free,false,pass);}catch(e){if(e.message!=='limit'||!half)throw e;limited=true;continue;}
        if(hit||pool.length&&!half){result=pool;break;}
        if(pass.reason==='composition'||reason==='fixed')reason=pass.reason;
      }
      cache.set(key,result||(pool.length?pool:limited?'limit':reason));
    }catch(e){
      if(e.message!=='limit')throw e;
      cache.set(key,(centre||half)&&pool.length?pool:'limit');
    }
  }
  const candidates=cache.get(key);
  if(typeof candidates==='string')throw Error(candidates);
  let chosen=candidates[Math.floor(rng(seed)()*candidates.length)];
  if(seed!==5 && p.states.length>1){
    const sameAnchor=()=>[{ops:chosen.ops,anchor:chosen.anchor}];
    // Bis zu 8 Versuche auf demselben Anker (Versuch 0 mit dem Seed selbst), Übernahme beim ersten Treffer mit gleicher Variante und Kategorie.
    // Mit Farbband (belegte Mitte, verschiedene Eck- und Mitte-Farben) bis zu 16 Versuche: der erste Treffer im Band, sonst der mit dem kleinsten Abstand zum Band.
    const banded=centre&&triangleMix(p)!==null;let best=null,bestGap=Infinity;
    for(let k=0;k<(banded?16:8);k++){
      try{
        const item=hexSolve({...p,generators:sameAnchor},id,k?seed*8191+k:seed,free);
        const variant=triangleType(p,item.board);
        if(variant===chosen.variant&&(!centre||centreCategory(p,item.board)===chosen.cat)){
          if(!banded){chosen={...chosen,board:item.board};break;}
          const gap=triangleBandGap(p,item.board,id);
          if(gap<bestGap){best=item;bestGap=gap;}
          if(!gap)break;
        }
      }catch(error){if(error.message!=='limit')throw error;break;}
    }
    if(banded&&best)chosen={...chosen,board:best.board};
  }
  return chosen;
}
// Entwicklungsaufruf: Truchet.devTriangle('pm_b30',size,{seed,free,sheet}) rechnet auf der Quelle (Zustand, Ebenen, Sitzung unberührt)
// und liefert Zeuge (Belegung, Erzeuger) und erkannte Gruppe. Nur aus Testwerkzeug oder Konsole.
function devTriangle(id,size=1,opts={}){
  const sheet=opts.sheet||sourceSheet(),now=performance.now();
  try{
    if(!sheet||sheet.shape!=='triangle')return {id,status:'shape'};
    const problem=triangleProblem(sheet,size),chosen=trianglePreferred(problem,id,opts.seed??5,!!opts.free);
    return {id,size,n:problem.n,status:'ok',variant:chosen.variant,exact:chosen.variant===triangleRankTarget(id),stage:chosen.stage,
      witness:{board:chosen.board,ops:chosen.ops},places:problem.sites.length,ms:performance.now()-now};
  }catch(error){return {id,size,status:String(error&&error.message||error),ms:performance.now()-now};}
}
function compileTriangle(sheet,id,seed,size,free,problem0=triangleProblem(sheet,size)){
  const now=performance.now();
  let problem=problem0,chosen,fallback=false;
  // Rückfall: Findet die Suche mit beiden Kacheln nichts (Deckel oder anderer Fehler), läuft die Ein-Kachel-Suche wie vor M2. Die Mitte kann das Ergebnis verbessern, aber nie verhindern.
  try{chosen=trianglePreferred(problem,id,seed,free);}
  catch(error){
    if(!problem.centre)throw error;
    problem=problem0.single??=triangleProblem(sheet,size,true);fallback=true;
    chosen=trianglePreferred(problem,id,seed,free);
  }
  const {source,states,n,sites,origin}=problem,gridSpec=gridSpecForOrdnung('triangle',sheet.gridSpec.ordnung*size,sheet.gridSpec.lage);
  const factor=sheet.shapeSizeFactor/size;
  const grid=layerGridForSpec(sheet.outerCorners,sheet.centroid,'triangle',sheet.shapeSizeFactor,factor,gridSpec,'triangle',sheet.canvasW,sheet.canvasH);
  const first=source.pix(point(BigInt(origin),BigInt(origin)));
  const offsetX=first.x-grid.outerCorners[0].x,offsetY=first.y-grid.outerCorners[0].y;
  const pix=q=>{
    const v=source.pix(psum(q,point(BigInt(origin),BigInt(origin))));
    return {x:v.x-offsetX,y:v.y-offsetY};
  };
  const nBig=BigInt(n),den=BigInt(6*gridSpec.ordnung);
  const known=new Map(buildGridNodes(gridSpec).map(g=>[point(nBig*BigInt(g.u6),nBig*BigInt(g.v6),den).join(),g.id]));
  const regular=grid.nodes.length,faces={nodes:[],faces:[]},vertices=new Map(),edges=new Map();
  const paintData={nodes:[],faces:[]},pverts=new Map();let paintAll=true;
  function node(q){
    const k=q.join();
    if(!known.has(k)){
      if(grid.nodes.length-regular>=SESSION_MAX_FREE_NODES)throw Error('nodes');
      const id=grid.nodes.length+1;
      grid.nodes.push({id,...pix(q),free:true});known.set(k,id);
    }
    return known.get(k);
  }
  const fullCell=triangleFreeIds.has(id);
  for(const [i,s] of sites.entries())if(s.upCell||fullCell){
    const tile=turnTile(states[chosen.board[i]],s.op);
    for(const e of tile.edges){
      const ids=e.map(node).sort((a,b)=>a-b);
      edges.set(ids.join(),ids);
    }
    for(const f of tile.faces){
      const ids=f.points.map(q=>{
        const k=q.join();
        if(!vertices.has(k)){
          const id=faces.nodes.length;faces.nodes.push({id,...pix(q)});vertices.set(k,id);
        }
        return vertices.get(k);
      });
      const coords=ids.map(id=>faces.nodes[id]),o=coords[0];
      const area=Math.abs(boundary(coords).reduce((sum,[a,b])=>sum+cross([a.x-o.x,a.y-o.y],[b.x-o.x,b.y-o.y]),0))/2;
      faces.faces.push({nodeIds:ids,color:f.color,area});
    }
    if(tile.paint)for(const f of tile.paint){
      const ids=f.points.map(q=>{const k=q.join();if(!pverts.has(k)){const id=paintData.nodes.length;paintData.nodes.push({id,...pix(q)});pverts.set(k,id);}return pverts.get(k);});
      const coords=ids.map(id=>paintData.nodes[id]),o=coords[0];
      const area=Math.abs(boundary(coords).reduce((sum,[a,b])=>sum+cross([a.x-o.x,a.y-o.y],[b.x-o.x,b.y-o.y]),0))/2;
      paintData.faces.push({nodeIds:ids,color:f.color,area});
    }else paintAll=false;
  }
  const side=Math.hypot(sheet.outerCorners[1].x-sheet.outerCorners[0].x,sheet.outerCorners[1].y-sheet.outerCorners[0].y)/2;
  return {...grid,gridSpec,nodeCount:toLegacy(gridSpec),shape:'triangle',shapeSizeFactor:factor,rotation:0,offsetX,offsetY,
    symmetryMode:'none',enabled:true,showFaces:true,isTruchet:true,quarterFaces:faces,connections:[...edges.values()],redoStack:[],trailOps:chosen.ops,...(paintAll&&paintData.faces.length?{paintFaces:paintData}:{}),
    quarterResult:{...(fullCell?{fullCell}:{}),...(problem.centre||fallback?{centre:{belegt:true,used:!fallback&&chosen.cat>=2,source:fallback?0:chosen.cat}}:{}),detected:chosen.variant.split('_')[0],variant:chosen.variant,stage:chosen.stage,places:n*n,anchor:chosen.anchor,
      offset:side*Math.sqrt(hexNorm2(chosen.anchor))/6,searchMs:performance.now()-now}};
}

function compile(sheet,id,seed,size,free=false){
  if(typeof curveType!=='undefined' && curveType.kind!=='straight')throw Error('curve');
  if (sheet.shape === 'triangle' && size) return compileTriangle(sheet,id,seed,size,free);
  if (sheet.shape === 'hex' && size) return compileHex(sheet,id,seed,size,free);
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
// Quadrat: der Anker ist das Symmetrieelement der Zeugenoperationen (Drehzentrum vor Spiegel- oder Gleitachse), das der Zellmitte am nächsten liegt.
function squareAnchor(ops,size){
  const all=[I],seen=new Set([I.join()]),c=[size/2,size/2],eps=1e-9;
  for(const a of all)for(const g of ops){
    const p=product(g,a);p[4]=mod(p[4],size);p[5]=mod(p[5],size);
    if(!seen.has(p.join())){seen.add(p.join());all.push(p);}
    if(all.length>512)return null;
  }
  let rot=null,axis=null;
  for(const [a,b,cc,d,e,f] of all)for(const k of [-1,0,1])for(const l of [-1,0,1]){
    const t=[e+k*size,f+l*size],det=a*d-b*cc;
    if(det>0){
      const m=(1-a)*(1-d)-b*cc;
      if(Math.abs(m)<eps)continue;
      const x=[((1-d)*t[0]+b*t[1])/m,(cc*t[0]+(1-a)*t[1])/m],dist=Math.hypot(x[0]-c[0],x[1]-c[1]);
      if(!rot||dist<rot.dist-eps)rot={x,dist};
    }else{
      let u=Math.abs(b)+Math.abs(1-a)>eps?[b,1-a]:[1-d,cc];
      const len=Math.hypot(u[0],u[1]);if(len<eps)continue;u=[u[0]/len,u[1]/len];
      const tp=t[0]*u[0]+t[1]*u[1],q=[(t[0]-tp*u[0])/2,(t[1]-tp*u[1])/2],cp=c[0]*u[0]+c[1]*u[1];
      const x=[q[0]+cp*u[0],q[1]+cp*u[1]],dist=Math.hypot(x[0]-c[0],x[1]-c[1]);
      if(!axis||dist<axis.dist-eps)axis={x,dist};
    }
  }
  return (rot||axis)?.x||null;
}
// Ansichtsvektor = Canvas-Mitte − Anker. kind: 'element' (Drehzentrum bzw. Achse), 'centroid' (p1: Schwerpunkt der Ausgangsmasche, kein Element) oder 'cell' (Zellmitte, Anker [0,0] bei Hex).
function viewAnchor(){
  if(!state?.layer || state.restoring || typeof spatialMorph!=='undefined'&&spatialMorph.enabled)return null;
  if((typeof activeNetWarp!=='undefined'&&activeNetWarp)||(typeof netWarpBaseNow==='function'&&netWarpBaseNow()))return null;   // Auftrag 217: unter einem Netz keine Ansichtsverschiebung (gleiche Prüfung wie fillEligible)
  const layer=state.layer,result=layer.quarterResult;
  if(!layer.isTruchet || !result)return null;
  let dx=0,dy=0,kind='element';
  // Dreieck: gemessene Regel (Drehprobe, 126/126 Fälle ≤ 1 px): Schwerpunkt der Ebene + (u·(b−a)+v·(c−a))/12 mit den Ecken der Basismasche.
  // „Ecke 0 der Ebene + Anker“ ist nur der Spezialfall für n durch 3 teilbar (dort identisch), kein allgemeines Gesetz.
  if(layer.shape==='triangle'&&result.anchor){
    if(state.group==='p1'||state.group==='p1_u'){
      kind='centroid';
      dx=centroid.x-canvasW/2;dy=centroid.y-canvasH/2;
    }else{
      // Drehprobe am Bild (126/126, n = 1 bis 4): Anker = Mitte der Ebene + Ankerkoordinaten in den Seitenvektoren der BASISmasche (Zwölftel).
      // Ecke 0 der Ebene + Anker trifft nur bei n = 3 und 6; die Mitte der Ebene liegt um 4n Zwölftel dahinter.
      const [a,b,c]=outerCorners,o=layer.centroid,[u,v]=result.anchor;
      dx=o.x+((b.x-a.x)*u+(c.x-a.x)*v)/12-canvasW/2;
      dy=o.y+((b.y-a.y)*u+(c.y-a.y)*v)/12-canvasH/2;
      // Rückfall (C1b): Spiegel-/Gleitachsen-Gruppen ohne Achsenanker zentrieren nur auf die Mitte der Ausgangsmasche.
      if(/^(pm|pg|cm|p3m1|p31m)_/.test(state.group))kind='cell';
    }
  }else if(layer.shape==='hex'&&result.anchor){
    // Gleiche Abbildung wie hexSource().pix: Basis (Ecke 0 − Mitte, Ecke 1 − Mitte) der Ausgangsmasche, Sechstelzähler. |Vektor| = quarterResult.offset.
    const [A,B]=outerCorners,C=centroid,[u,v]=result.anchor;
    kind=state.group==='p1'?'centroid':'element';
    dx=C.x+((A.x-C.x)*u+(B.x-C.x)*v)/6-canvasW/2;
    dy=C.y+((A.y-C.y)*u+(B.y-C.y)*v)/6-canvasH/2;
  }else if(layer.shape==='square'&&result.size&&layer.trailOps){
    const m=squareAnchor(layer.trailOps,result.size);
    if(m){
      const [o,r,,bl]=layer.outerCorners,s=result.size,u=m[0]/s,v=m[1]/s;
      dx=o.x+u*(r.x-o.x)+v*(bl.x-o.x)-canvasW/2;
      dy=o.y+u*(r.y-o.y)+v*(bl.y-o.y)-canvasH/2;
    }
  }
  const shift={x:-dx,y:-dy};
  return {shift:Math.hypot(shift.x,shift.y)<1e-6?null:shift,kind};
}
function appliedViewShift(){return viewAnchor()?.shift||null;}
function viewToModel(p){const shift=appliedViewShift();return shift?{x:p.x-shift.x,y:p.y-shift.y}:p;}
function sourceKey(sheet){
  return JSON.stringify([sheet.gridSpec,sheet.connections,sheet.outerCorners,sheet.symmetryMode,
    sheet.shapeSizeFactor,sheet.nodes.filter(p=>p.free).map(p=>[p.id,p.x,p.y])]);
}
function solveJob(sheet,size,geometryKey,job,phase=()=>{}){
  const hex=sheet.shape==='hex' && !!size;
  const triangle=sheet.shape==='triangle' && !!size;
  const {group,seed,free}=job;
  if(size && (!job.problem || job.geometryKey!==geometryKey)){
    job.problem=triangle?triangleProblem(sheet,size):hex?hexProblem(sheet,size):quarterProblem(sheet,size);job.geometryKey=geometryKey;
  }
  phase("catalogue");
  if(hex && size===1){
    // Am kleinsten Gitter alle Varianten auf Erfüllbarkeit prüfen. Die Zählabnahme
    // durchläuft dieselben Domänen vollständig und dedupliziert über Achsenlagen.
    for(const candidate of hexVariants)if(candidate!==group&&!job.availability[candidate]){
      try{hexSolve(job.problem,candidate,seed,free);job.availability[candidate]='ok';}
      catch(e){job.availability[candidate]=e.message;}
    }
  }
  if(size && !hex && !triangle){
    for(const candidate of squareGroups){
      if(candidate===group || job.availability[candidate])continue;
      try {
        solveSquareMinimum(job.problem.states,candidate,size,seed,free,job.problem.composite.invariant);
        job.availability[candidate]='ok';
      } catch(e){job.availability[candidate]=e.message;}
    }
  }
  phase("search");
  return triangle?compileTriangle(sheet,group,seed,size,free,job.problem):hex?compileHex(sheet,group,seed,size,free,job.problem):size?compileQuarter(sheet,group,seed,size,free,job.problem):compile(sheet,group,seed);
}
// Ergebnis-Cache der Sitzung (nur Hauptseite, nicht persistent): Schlüssel = Versuchsschlüssel aus sync() plus Knotenlimit.
// Gespeichert wird nur ein vollständig berechnetes Ergebnis (Ebene oder wörtlicher Fehlerstatus), nie ein Abbruch oder Laufzeitfehler.
// Der Cache liefert nichts, was die Suche mit demselben Budget nicht schon geliefert hätte; Änderungen am Code des Budgets ändern den Stand der Sitzung nicht.
const RESULT_CACHE_ENTRIES=12,RESULT_CACHE_BYTES=8e6,RESULT_CACHE_ENTRY_BYTES=4e6;
const resultCache=new Map();let resultCacheBytes=0;
const cacheStats={hit:0,miss:0,stored:0,skipped:0,cloneMs:0};
function cacheKeyOf(key){return key+'|'+(typeof SESSION_MAX_FREE_NODES!=='undefined'?SESSION_MAX_FREE_NODES:'');}
function cacheClear(){resultCache.clear();resultCacheBytes=0;}
function cacheGet(key){
  const k=cacheKeyOf(key),entry=resultCache.get(k);
  if(!entry){cacheStats.miss++;return null;}
  resultCache.delete(k);resultCache.set(k,entry);cacheStats.hit++;return entry;
}
function hidePaint(L){if(L&&Object.prototype.hasOwnProperty.call(L,'paintFaces'))Object.defineProperty(L,'paintFaces',{value:L.paintFaces,writable:true,configurable:true,enumerable:false});}
function cachePut(key,availability,layer,error){
  if(error!==undefined && typeof error!=='string')return;
  let bytes=64;
  if(layer){
    try{bytes=JSON.stringify(layer).length*2;}catch(e){cacheStats.skipped++;return;}
    if(bytes>RESULT_CACHE_ENTRY_BYTES){cacheStats.skipped++;return;}
  }
  const k=cacheKeyOf(key);
  if(resultCache.has(k)){resultCacheBytes-=resultCache.get(k).bytes;resultCache.delete(k);}
  const now=performance.now();
  resultCache.set(k,{availability:{...availability},layer:layer?structuredClone(layer):null,error:error||'',bytes});
  cacheStats.cloneMs+=performance.now()-now;cacheStats.stored++;resultCacheBytes+=bytes;
  while(resultCache.size>RESULT_CACHE_ENTRIES||resultCacheBytes>RESULT_CACHE_BYTES){
    const oldest=resultCache.keys().next().value;resultCacheBytes-=resultCache.get(oldest).bytes;resultCache.delete(oldest);
  }
}
let pending=null;
// Dauerhafter Worker (Pool 1): bleibt nach einem fertigen Versuch am Leben, damit seine Zwischenergebnisse
// für Seed-, Gruppen- und Wiederholungswechsel erhalten bleiben. Ende: Abbruch, Fehler, Truchet aus,
// restore(), Formwechsel und 60 s Leerlauf.
const WORKER_IDLE_MS=60000;
let persist=null;
function dropPersist(){
  if(!persist)return;
  clearTimeout(persist.timer);persist.worker.terminate();
  if(pending===persist.worker)pending=null;
  persist=null;
}
function stopWorker(all){
  if(pending){
    if(persist && pending===persist.worker)dropPersist();else pending.terminate();
  }
  pending=null;
  if(all)dropPersist();
}
function cancel(){
  if(!pending)return;
  stopWorker();
  state.phase='cancelled';
  document.dispatchEvent(new Event('truchet-status'));
}
// Vor dem synchronen Ersatzlauf muss der Hinweis mindestens einen Frame sichtbar sein.
function scheduleFallback(owner,key){
  stopWorker();owner.fallback=true;owner.phase='prepare';
  let timer,frame;
  const job={terminate(){clearTimeout(timer);if(frame!==undefined)cancelAnimationFrame(frame);}};
  pending=job;
  const run=()=>{
    if(pending!==job || state!==owner || owner.attempt!==key)return;
    pending=null;owner.attempt=null;owner.phase='';
    sync();redraw();
  };
  document.dispatchEvent(new Event('truchet-status'));
  if(document.hidden)timer=setTimeout(run,0);
  else frame=requestAnimationFrame(()=>{timer=setTimeout(run,0);});
  return true;
}
function startWorker(sheet,size,geometryKey,key){
  const owner=state;
  if(typeof Worker==='undefined'||location.protocol==='file:')return scheduleFallback(owner,key);
  if(size){
    const faces=[motifFacesOf(sheet,false),motifFacesOf(sheet,true)];
    // U1: kein Rahmen-Schnappschuss mehr (die Lösung liest nur die Flächen ohne Rahmen)
    sheet.faceSnapshot=faces;
    if(sheet.shape==='triangle'&&typeof facePaletteFor==='function')sheet.paletteOverrides=[...facePaletteFor('base').overrides.keys()];
  }
  function failed(worker){
    const ctx=persist&&persist.worker===worker?persist.ctx:null,busy=pending===worker;
    if(persist&&persist.worker===worker)dropPersist();
    if(busy&&ctx&&ctx.owner===state)scheduleFallback(ctx.owner,ctx.key);
  }
  try{
    if(persist && persist.shape!==sheet.shape)dropPersist();
    if(!persist){
      const source=new URL(scriptUrl || 'core/truchet.js',document.baseURI);
      const url=new URL('truchet-worker.js',source);url.search=source.search;
      const worker=new Worker(url),P={worker,timer:0,seq:0,ctx:null,shape:sheet.shape};
      worker.onerror=()=>failed(worker);
      worker.onmessageerror=()=>failed(worker);
      worker.onmessage=({data})=>{
        const c=P.ctx;
        // Späte Antworten früherer Versuche (andere laufende Nummer) und Antworten für einen anderen Zustand werden verworfen.
        if(persist!==P||!c||data.seq!==c.seq||pending!==worker||c.owner!==state||c.owner.attempt!==c.key)return;
        if(data.phase){c.owner.phase=data.phase;document.dispatchEvent(new Event('truchet-status'));return;}
        if(data.failed){failed(worker);return;}
        pending=null;P.ctx=null;
        P.timer=setTimeout(()=>{if(persist===P&&pending!==worker)dropPersist();},WORKER_IDLE_MS);
        const {owner,key,size}=c;
        owner.phase='';owner.availability=data.availability;
        if(size)cachePut(key,data.availability,data.error?null:data.layer,data.error||undefined);
        if(data.error){owner.error=data.error;park();}
        else{
          const slot=additionalLayers.indexOf(owner.layer);
          owner.layer=data.layer;owner.restoring=false;
          hidePaint(data.layer);
          if(slot>=0)additionalLayers.splice(slot,1,data.layer);
          owner.applied={group:owner.group,seed:owner.seed};owner.error='';
          if(slot<0)moveSheet(Math.min(owner.slot,additionalLayers.length),true);
        }
        completeFillSafe();
        redraw();
      };
      persist=P;
    }
    const P=persist,worker=P.worker;
    clearTimeout(P.timer);
    pending=worker;
    owner.phase='prepare';
    const seq=++P.seq;P.ctx={owner,key,size,seq};
    worker.postMessage({seq,sheet,size,geometryKey,group:owner.group,seed:owner.seed,free:!!owner.free,
      availability:{...owner.availability},globals:{showFaces,lineStyle:{visible:lineStyle.visible},baseAutoFill,
      SESSION_MAX_FREE_NODES}});
    return true;
  }catch(e){return scheduleFallback(owner,key);}
}
// ---- Vollständige Ebenenflächen (Fläche, Stufe 1: nur Daten, gezeichnet wird damit noch nichts) ----
// layer.fillFaces = {ref,sig,faces}: zuerst die Flächen der Ebene selbst (Erkennung mit Rahmen wie Auto-Fill) in der Hintergrundfarbe der Basis, darüber die
// Quellflächen (quarterFaces) in ihren eigenen Farben (E2-a; die frühere Regel R1 mit Punktprobe entfällt). Abgeleitet, nie gespeichert (Sitzung und Export lesen
// nur benannte Felder), nie im Ergebniscache; quarterFaces bleibt unverändert. faces:null = geprüft, nichts zu ergänzen (heutiger Weg).
function ffPolys(r){const m=new Map(r.nodes.map(n=>[n.id,n]));return r.faces.map(f=>f.nodeIds.map(i=>m.get(i)));}
function pointInPolygon(p,P){
  let c=false;
  for(let i=0,j=P.length-1;i<P.length;j=i++){
    const a=P[i],b=P[j];
    if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)c=!c;
  }
  return c;
}
function ffArea(P){let a=0;for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length];a+=p.x*q.y-q.x*p.y;}return Math.abs(a/2);}
function ffSegDist(p,a,b){
  const dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy;
  let t=l?((p.x-a.x)*dx+(p.y-a.y)*dy)/l:0;t=Math.max(0,Math.min(1,t));
  return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
}
// Innerer Punkt: der Rasterpunkt (17×17 im Umkreisrechteck) im Polygon mit dem größten Randabstand; null, wenn keiner im Polygon liegt.
function innerPoint(P){
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for(const p of P){x0=Math.min(x0,p.x);y0=Math.min(y0,p.y);x1=Math.max(x1,p.x);y1=Math.max(y1,p.y);}
  let best=null,bd=-1;
  for(let i=0;i<=16;i++)for(let j=0;j<=16;j++){
    const q={x:x0+(x1-x0)*(i+.5)/17,y:y0+(y1-y0)*(j+.5)/17};
    if(!pointInPolygon(q,P))continue;
    let d=Infinity;
    for(let k=0;k<P.length;k++)d=Math.min(d,ffSegDist(q,P[k],P[(k+1)%P.length]));
    if(d>bd){bd=d;best=q;}
  }
  return best;
}
// Hintergrundfarbe der Basis (Entscheidung 2, O1): unter allen Flächen der Basis mit Auto-Fill die Farbe mit der größten Gesamtfläche (früher nur Flächen mit
// Rahmenknoten, synthetische Id ≤ −2000001: eine große Mittelfläche ohne Rahmenknoten blieb unberücksichtigt). null, wenn die Basis keine Fläche hat.
function backgroundColorOfBase(){
  const r=computeCellFaces(connections,nodes,faceAssignmentsFor('base'),null,null,{autoFill:true});
  if(!r||!r.faces)return null;
  const polys=ffPolys(r),sum=new Map();
  r.faces.forEach((f,i)=>{
    if(polys[i].some(p=>!p))return;                                                            // O1: alle Basisflächen zählen, nicht nur die mit Rahmenknoten
    sum.set(f.color,(sum.get(f.color)||0)+ffArea(polys[i]));
  });
  let best=null,top=-1;
  for(const [c,a] of sum)if(a>top){top=a;best=c;}
  return best;
}
// Rahmen der Erkennung. Dreieck mit fullCell: der Inhalt der Ebene ist die Doppelzelle (aufrechtes Dreieck und das umgedrehte, tiling.js zeichnet ihn einmal je
// aufrechter Position): Raute = konvexe Hülle der sechs Ecken, das umgedrehte Dreieck ist 2g−P+d (g Schwerpunkt, d=(2/3)(C−A)−(1/3)(C−B), wie downOffset−upOffset
// in tileTriangle). Sonst die Ecken der Ebene.
function fillFrame(L){
  if(!(L.shape==='triangle'&&L.quarterResult&&L.quarterResult.fullCell&&L.outerCorners&&L.outerCorners.length===3))return L.outerCorners;
  const [A,B,C]=L.outerCorners,g={x:(A.x+B.x+C.x)/3,y:(A.y+B.y+C.y)/3};
  const d={x:(2*(C.x-A.x)-(C.x-B.x))/3,y:(2*(C.y-A.y)-(C.y-B.y))/3};
  const pts=[A,B,C,...[A,B,C].map(P=>({x:2*g.x-P.x+d.x,y:2*g.y-P.y+d.y}))].map(p=>({x:Math.round(p.x*1e6)/1e6,y:Math.round(p.y*1e6)/1e6})).sort((p,q)=>p.x-q.x||p.y-q.y);
  const cr=(o,a,b)=>(a.x-o.x)*(b.y-o.y)-(a.y-o.y)*(b.x-o.x),half=list=>{
    const h=[];
    for(const p of list){while(h.length>=2&&cr(h[h.length-2],h[h.length-1],p)<=1e-9)h.pop();h.push(p);}
    h.pop();return h;
  };
  return half(pts).concat(half(pts.slice().reverse()));
}
// Auftrag 221: Feld-Netz (Netzart 1): field gesetzt. Auftrag 224b: auch 3C (trägt field und projective; die Füllflächen sind seit 224a netzunabhängig, das Netz wirkt beim Zeichnen je Ecke). Einzel/Kachel: field null, gesperrt.
function fieldNetFill(){const nw=(typeof activeNetWarp!=='undefined'&&activeNetWarp)||(typeof netWarpBaseNow==='function'&&netWarpBaseNow());return !!(nw&&nw.field);}
function fillEligible(L){
  if(!state||state.error||state.restoring||!L||!L.quarterFaces||!L.connections||!L.nodes)return false;
  if(showFaces!==true||baseAutoFill!==true)return false;                                       // Entscheidung 1; ohne Auto-Fill kein Hintergrund (heutiger Weg)
  if(typeof curveType!=='undefined'&&curveType.kind!=='straight')return false;
  if(spatialMorph.enabled)return false;                                                        // Raum-Morph: die Ebene ist geparkt
  if(!fieldNetFill())if((typeof activeNetWarp!=='undefined'&&activeNetWarp)||(typeof netWarpBaseNow==='function'&&netWarpBaseNow()))return false;   // Auftrag 221/224b: unter einem Feld (Netzart 1) und unter 3C Füllpass; Einzel/Kachel wie bisher (Netzerkennung wörtlich wie viewAnchor)
  if(L.rotation||L.shape!==currentShape)return false;                                        // Maschengröße der Ebene ≠ Basis ist der Normalfall (quarter() in tiling.js)
  if(typeof layerShowsFaces==='function'&&additionalLayers.some(l=>l!==L&&l.enabled&&layerShowsFaces(l)))return false; // andere Ebene mit Flächen: heutiger Weg
  return true;
}
function fillSig(L){
  return JSON.stringify([state.attempt,showFaces,baseAutoFill,shapeSizeFactor,L.offsetX||0,L.offsetY||0,[...faceAssignmentsFor('base')]]);
}
function completeFillFaces(){
  const L=state&&state.layer;
  if(!L)return;
  if(!fillEligible(L)){delete L.fillFaces;return;}
  if(L.fillFaces&&L.fillFaces.ref===L.quarterFaces&&L.fillFaces.sig===fillSig(L))return;
  delete L.fillFaces;
  // nicht aufzählbar: Kopien (Spread, Object.assign, structuredClone, JSON) und die Sitzung sehen das Feld nie.
  // Die Signatur wird nach der Rechnung genommen: computeCellFaces legt beim ersten Aufruf die graue Standardfüllung in den Zuordnungen der Basis an.
  const store=faces=>Object.defineProperty(L,'fillFaces',{value:{ref:L.quarterFaces,sig:fillSig(L),faces},writable:true,configurable:true,enumerable:false});
  const bg=backgroundColorOfBase();
  if(bg===null)return store(null);                                                             // Basis ohne Rahmenflächen: nichts zu ergänzen
  const own=computeCellFaces(L.connections,L.nodes,null,null,{...faceSheetOverrideOfLayer(L),outerCorners:fillFrame(L),gridMatchesBase:true},{autoFill:true});   // Auftrag 224: Regelraum-Daten (Linien ohne Netz gesammelt, faces.js), das Netz wirkt erst beim Zeichnen je Ecke; sonst sperrte netWarpBlocksFaces die Ebene unter jedem Netz und null blieb im Cache (fillSig ohne Netz)
  if(!own||!own.faces||!own.faces.length)return store(null);
  const q=L.quarterFaces,PF=L.paintFaces||null;
  // Auch bei voller Abdeckung durch die Quellflächen bleibt der Füllpass aktiv (C8): fillPass() zeichnet vor den Linien (_fillPassOnly), der alte Weg zeichnete die Flächen über die Linien.
  // C9 (E1): Mit paintFaces (die rahmengeschlossenen Teilkacheln, gleich geschnitten und gedreht wie die Quellflächen) liegen sie zwischen dem Grund und den Quellflächen (Ids +20000000).
  // Sie ändern weder Lösung noch Linien (die Suche liest nur quarterFaces); sie füllen, was die Quellflächen offen lassen, mit der Farbe der Basisfläche, die dort liegt.
  if(PF){
    const sh2=20000000,shift0=10000000;
    const pf=PF.faces.map(f=>({...f,nodeIds:f.nodeIds.map(id=>id+sh2),area:Math.abs(f.area||0)+5e11,color:f.color||bg}));
    const faces0=own.faces.map(f=>({...f,color:bg,area:Math.abs(f.area||0)+1e12})).concat(pf,q.faces.map(f=>({...f,nodeIds:f.nodeIds.map(id=>id+shift0)})));
    return store({nodes:own.nodes.concat(PF.nodes.map(n=>({...n,id:n.id+sh2})),q.nodes.map(n=>({...n,id:n.id+shift0}))),faces:faces0});
  }
  // Zuerst die Flächen der Ebene in der Hintergrundfarbe, darüber die Quellflächen in ihren eigenen Farben (kein Abtasten, keine Teilfärbung einer Fläche).
  // Die Knoten der Quellflächen bekommen eigene Ids (+10000000), damit beide Gruppen getrennt bleiben. Das Zeichnen (faces.js, Task 098) stellt Flächen eines Ergebnisses nach
  // |area| absteigend um, sobald eine Gruppe eine andere umschließt: die Hintergrundflächen tragen darum eine Sortierfläche weit über jeder Quellfläche (nur zum Ordnen, nie ein Maß).
  const shift=10000000,faces=own.faces.map(f=>({...f,color:bg,area:Math.abs(f.area||0)+1e12})).concat(q.faces.map(f=>({...f,nodeIds:f.nodeIds.map(id=>id+shift)})));
  store({nodes:own.nodes.concat(q.nodes.map(n=>({...n,id:n.id+shift}))),faces});
}
// Für core/tiling.js (Stufe 2): die vollständigen Flächen der Truchet-Ebene, wenn sie jetzt gezeichnet werden dürfen, sonst null.
function fillPass(){
  const L=state&&state.layer,F=L&&L.fillFaces;
  if(!F||!F.faces||!additionalLayers.includes(L)||L.enabled===false||!fillEligible(L))return null;
  if(F.ref!==L.quarterFaces||F.sig!==fillSig(L))return null;
  return {layer:L,index:additionalLayers.indexOf(L),faces:F.faces};
}
function completeFillSafe(){try{completeFillFaces();}catch(e){if(state&&state.layer)delete state.layer.fillFaces;}}
function syncLayer(){
  if(!state)return;
  // C10: Ein Größenwechsel (_resizeDo in core/state.js) legt jede Ebene als neues Objekt an (Object.assign mit gleicher trailOps-Referenz).
  // Die Truchet-Ebene wird auf diesen Klon umgehängt; die Lösung läuft dann in den Klon und das alte Objekt wird nicht noch einmal eingehängt.
  if(state.layer && !additionalLayers.includes(state.layer)){
    const twin=additionalLayers.find(l=>l.isTruchet && l!==state.layer && l.trailOps===state.layer.trailOps);
    if(twin)state.layer=twin;
  }
  const sheet=sourceSheet();
  if (sheet.shape === 'square' && state.quarterOnSquare) state.quarterSize ??= 2;
  const hex=sheet.shape==='hex' && (state.quarterOnSquare || state.hexSize);
  if(hex)state.hexSize??=1;
  const triangle=sheet.shape==='triangle' && (state.quarterOnSquare || state.triangleSize);
  if(triangle)state.triangleSize??=1;
  const size=triangle?state.triangleSize:hex?state.hexSize:sheet.shape==='square'?state.quarterSize:undefined;
  const groups = triangle?triangleGroups:hex ? hexVariants : size ? squareGroups : lists[sheet.shape];
  if(size&&!hex&&!triangle)state.group=oriented(state.group);
  if (!groups.includes(state.group)) state.group=groups[0];
  if(spatialMorph.enabled){if(pending){stopWorker();state.phase='';state.attempt=null;}park();return;}
  if(typeof curveType!=='undefined' && curveType.kind!=='straight'){
    stopWorker();state.phase='';park();state.error='curve';state.attempt=null;return;
  }
  const baseKey=sourceKey(sheet)+'|'+state.group+'|'+state.seed;
  const geometryKey=size && JSON.stringify([sourceKey(sheet),size,curveType.kind,[...faceAssignmentsFor('base')]]);   // U1: ohne showFaces, lineStyle.visible, baseAutoFill
  const key=size ? baseKey+'|'+geometryKey+'|'+!!state.free : baseKey;
  if(state.attempt!==key){
    stopWorker();state.phase='';state.attempt=key;
    const availabilityKey=geometryKey+'|'+!!state.free+'|'+state.seed;
    if(size && state.availabilityKey!==availabilityKey){state.availability={};state.availabilityKey=availabilityKey;}
    const hit=size?cacheGet(key):null;
    if(hit){
      Object.assign(state.availability,hit.availability);
      if(hit.error){state.error=hit.error;state.phase='';park();return;}
      const layer=structuredClone(hit.layer);
      state.restoring=false;
      if(state.layer){delete state.layer.quarterFaces;delete state.layer.paintFaces;Object.assign(state.layer,layer);}
      else state.layer=layer;
      hidePaint(state.layer);
      state.applied={group:state.group,seed:state.seed};state.error='';
    }else try {
      if(state.useWorker && !state.fallback){
        if(startWorker(sheet,size,geometryKey,key))return;
      }
      const layer=solveJob(sheet,size,geometryKey,state);
      state.restoring=false;
      if(size){state.availability[state.group]='ok';cachePut(key,state.availability,layer);}
      if(state.layer){delete state.layer.quarterFaces;delete state.layer.paintFaces;Object.assign(state.layer,layer);}
      else state.layer=layer;
      hidePaint(state.layer);
      state.applied={group:state.group,seed:state.seed};state.error='';
    } catch(e){
      state.error=e.message;if(size)state.availability[state.group]=e.message;
      if(size&&!(e instanceof ReferenceError)&&!(e instanceof TypeError))cachePut(key,state.availability,null,e.message);
      park();return;
    }
  }
  if(!state.error && !state.restoring && state.layer && !additionalLayers.includes(state.layer))
    moveSheet(Math.min(state.slot,additionalLayers.length),true);
}
function sync(){syncLayer();completeFillSafe();}
function configure(patch){
  if(patch.enabled===false){stopWorker(true);if(state)park();state=null;cacheClear();return;}
  if(!state)state={group:(currentShape==='hex'||currentShape==='triangle')&&patch.quarterOnSquare?'p1':lists[currentShape][0],seed:0,slot:additionalLayers.length,layer:null};
  if(patch.useWorker)state.useWorker=true;
  if(Number.isSafeInteger(patch.triangleSize)&&patch.triangleSize>=1)state.triangleSize=patch.triangleSize;
  if (Number.isSafeInteger(patch.hexSize)&&patch.hexSize>=1)state.hexSize=patch.hexSize;
  if (patch.quarterOnSquare) state.quarterOnSquare=true;
  if (typeof patch.free==='boolean') state.free=patch.free;
  if (Number.isSafeInteger(patch.quarterSize)&&patch.quarterSize>=2) state.quarterSize=patch.quarterSize;
  if(currentShape==='square' && (state.quarterSize||state.quarterOnSquare)){
    if(squareGroups.includes(oriented(patch.group)))state.group=oriented(patch.group);
  }else if(currentShape==='hex' && (state.hexSize || state.quarterOnSquare)){
    if(hexVariants.includes(patch.group))state.group=patch.group;
  }else if(currentShape==='triangle'&&(state.triangleSize||state.quarterOnSquare)){
    if(triangleGroups.includes(patch.group))state.group=patch.group;
  }else if(lists[currentShape].includes(patch.group))state.group=patch.group;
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
    truchet:{group:state.group,seed:state.seed,slot,...(currentShape==='triangle'&&state.triangleSize?{quarterSize:state.triangleSize,free:!!state.free}:currentShape==='hex'&&state.hexSize?{hexSize:state.hexSize,free:!!state.free}:currentShape==='square'&&state.quarterSize?{quarterSize:state.quarterSize,free:!!state.free}:{}),applied:state.applied||null}};
}
function validate(block,shape,layers,active,t){
  const allowed=shape==='triangle'&&block?.quarterSize?triangleGroups.includes(block.group):shape==='hex' && block?.hexSize?hexVariants.includes(block.group):shape==='square' && block?.quarterSize?squareGroups.includes(oriented(block.group)):lists[shape]?.includes(block?.group);
  if(!block||!allowed||!Number.isSafeInteger(block.seed)||
    !Number.isInteger(block.slot)||block.slot < -1||block.slot>=layers.length)throw Error('Ungültiger Truchet-Zustand');
  const {slot,group,seed}=block,a=block.applied;
  if(slot>=0 && (slot===active||layers[slot].isTimelinePlayback||t?.keyframeLayerIds.includes(slot)))
    throw Error('Truchet-Ebene ist gesperrt');
  if(a && ((!hexVariants.includes(a.group)&&!triangleGroups.includes(a.group)&&!squareGroups.includes(a.group)&&!Object.values(lists).some(list=>list.includes(a.group)))||!Number.isSafeInteger(a.seed)))throw Error('Ungültiger angewandter Seed');
  if (block.free !== undefined && typeof block.free!=='boolean') throw Error('Ungültiger Anschlussmodus');
  if (block.quarterSize !== undefined && (!Number.isSafeInteger(block.quarterSize)||block.quarterSize<(shape==='triangle'?1:2))) throw Error('Ungültige Maschengröße');
  if(block.hexSize!==undefined && (shape!=='hex'||!Number.isSafeInteger(block.hexSize)||block.hexSize<1))throw Error('Ungültige Hex-Maschengröße');
  return {group,seed,slot,...(block.hexSize?{hexSize:block.hexSize,free:block.free===true}:{}),...(block.quarterSize ? {quarterSize:block.quarterSize,free:block.free===true} : {}),applied:a?{group:a.group,seed:a.seed}:null};
}
function restore(block){
  stopWorker(true);cacheClear();state=null;if(!block)return;
  const layer=block.slot<0?null:additionalLayers[block.slot];
  state={...block,useWorker:typeof document!=='undefined',layer,slot:block.slot<0?additionalLayers.length:block.slot};
  if(currentShape==='triangle' && block.quarterSize){
    state.triangleSize=block.quarterSize;delete state.quarterSize;
  }
  if(layer){
    layer.isTruchet=true;
    if(block.applied)state.attempt=sourceKey(sourceSheet())+'|'+block.applied.group+'|'+block.applied.seed;
  }
  // Sitzungen speichern Verbindungen, aber keine ausgeschnittenen Füllpolygone.
  // Beim asynchronen Wiederaufbau bleibt die unvollständige Kopie bis zur atomaren Übernahme geparkt.
  if(layer && state.useWorker && (block.quarterSize || block.hexSize || block.triangleSize)){
    park();
    state.restoring=true;
  }
  sync();
}
// Tatsächliche Zeichenfläche in lokalen Koordinaten. Unbekannte Effekte behalten den vollen Zeichenpfad.
function hexCanvasBounds(ctx,center,nodes,cellFaces,weight){
  const canvas=ctx?.canvas, matrix=ctx?.getTransform?.();
  if(!canvas || !(canvas.width>0 && canvas.height>0) || !matrix ||
     matrix.b!==0 || matrix.c!==0 || !(matrix.a>0 && matrix.d>0) ||
     ctx.filter!=='none' || ctx.shadowBlur!==0 || ctx.shadowOffsetX!==0 || ctx.shadowOffsetY!==0 ||
     ctx.globalCompositeOperation!=='source-over' || !Number.isFinite(weight) ||
     cellFaces?.faces.some(f=>f.highlight))return null;
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  for(const list of [nodes,cellFaces?.nodes||[]])for(const p of list){
    left=Math.min(left,p.x);right=Math.max(right,p.x);
    top=Math.min(top,p.y);bottom=Math.max(bottom,p.y);
  }
  // Volle Strichbreite deckt auch quadratische Linienenden. Drei zusätzliche Gerätepixel für Kantenglättung.
  const pad=Math.max(2,weight,ctx.lineWidth);
  // SVG-Sammler: die Matrix des Canvas enthält den Ansichtsvektor nicht, die Wurzelgruppe der SVG verschiebt ihn.
  const sv=typeof svgPathCollector!=='undefined'&&svgPathCollector?appliedViewShift():null,sx=sv?sv.x:0,sy=sv?sv.y:0;
  const xMin=(-matrix.e-sx-3)/matrix.a-pad-right+center.x;
  const xMax=(canvas.width-matrix.e-sx+3)/matrix.a+pad-left+center.x;
  const yMin=(-matrix.f-sy-3)/matrix.d-pad-bottom+center.y;
  const yMax=(canvas.height-matrix.f-sy+3)/matrix.d+pad-top+center.y;
  if(![xMin,xMax,yMin,yMax].every(Number.isFinite))return null;
  return p=>p.x<xMin || p.x>xMax || p.y<yMin || p.y>yMax;
}
return {lists,squareGroups,compile,hexCanvasBounds,centreReading,devTriangle,solveJob,cancel,triangleFamilies,hexFamilies,sync,squareOrientations,configure,sessionView,validate,restore,appliedViewShift,fillPass,fillFrame,completeFillFaces,backgroundColorOfBase,innerPoint,pointInPolygon,viewAnchor,viewToModel,
  get state(){return state;},rollback:s=>{stopWorker(true);state=s;if(state?.phase && state.phase!=='cancelled'){state.phase='';state.attempt=null;}},cacheStats,cacheClear,workerStats:()=>persist?{alive:true,seq:persist.seq,shape:persist.shape,busy:pending===persist.worker}:{alive:false}};
})();
