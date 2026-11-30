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
// Die Kachelkoordinaten haben den Ursprung in der Viertelmitte und die Seitenlänge eins.
const quarterBox = corners('square', 1).map(p => minus(p, [.5, .5]));
const squareGroups = ['p1', 'p2', 'pmm', 'p4', 'p4m'];

function polygonArea(points) {
  return Math.abs(points.reduce((sum, p, i) => sum + cross(p, points[(i + 1) % points.length]), 0)) / 2;
}

function clipQuarterFace(points) {
  let polygon = points;
  for (const [axis, direction] of [[0, 1], [0, -1], [1, 1], [1, -1]]) {
    const output = [];
    for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i], b = polygon[(i + 1) % polygon.length];
      const da = .5 - direction * a[axis], db = .5 - direction * b[axis];
      if (da >= 0) output.push(a);
      if (da * db < 0) output.push(plus(a, times(minus(b, a), da / (da - db))));
    }
    polygon = output;
  }
  return polygon;
}

function quarterAsset(sheet) {
  if (typeof curveType !== 'undefined' && curveType.kind !== 'straight') throw Error('curve');
  const asset = assetOf(sheet);
  const local = p => minus(times(p, 2 / asset.order), [.5, .5]);
  const edges = asset.connections.map(e => clip(e.map(local), quarterBox)).filter(Boolean);
  // Die ursprünglichen Binnenflächen liefern die Farbe. Auto-Fill der Basis bleibt auf der Basis.
  const base = computeCellFaces(sheet.connections, sheet.nodes, new Map(faceAssignmentsFor('base')), null, null, {});
  const nodesById = new Map(base.nodes.map(n => [n.id, n]));
  const [origin, right, , below] = sheet.outerCorners;
  const uv = p => {
    const u = [right.x-origin.x, right.y-origin.y], v = [below.x-origin.x, below.y-origin.y];
    const d = [p.x-origin.x, p.y-origin.y], det = cross(u,v);
    return [2*cross(d,v)/det-.5, 2*cross(u,d)/det-.5];
  };
  const faces = [];
  for (const f of (_faceDrawOrderResult(base) || base).faces) {
    const points = clipQuarterFace(f.nodeIds.map(id => uv(nodesById.get(id))));
    if (points.length >= 3 && polygonArea(points) > 1e-14) faces.push({points, color:f.color});
  }
  if (!edges.length && !faces.length) throw Error('empty');
  return {edges, faces};
}

function orientQuarter(tile, op) {
  const orient = p => act(op, p);
  return {edges:tile.edges.map(e => e.map(orient)),
    faces:tile.faces.map(f => ({color:f.color, points:f.points.map(orient)}))};
}

function quarterKey(tile) {
  // Nur der Vergleich der aus Canvas-Koordinaten zurückprojizierten Flächen braucht Rundung.
  const keyPoint = p => p.map(x => Math.round(x * 1e10));
  const outline = points => signature(points.map((p,i) => [keyPoint(p), keyPoint(points[(i+1)%points.length])]));
  return JSON.stringify([signature(tile.edges), tile.faces.map(f => [f.color, outline(f.points)]).sort()]);
}

function quarterLayout(tile, group, size, seed) {
  const random = rng(seed), ops = operations('square', group, size);
  const states = new Map();
  for (const op of operations('square','p4m',size)) {
    const oriented = orientQuarter(tile, op);
    states.set(quarterKey(oriented), oriented);
  }
  const visited = new Set(), domains = [];
  for (let y=0; y<size; y++) for (let x=0; x<size; x++) {
    if (visited.has(y*size+x)) continue;
    const domain = [];
    for (const tileState of states.values()) {
      const placed = new Map(), sides = [];
      let invariant = true;
      for (const op of ops) {
        const center = act(op,[x+.5,y+.5]).map(v => mod(v,size));
        const index = Math.floor(center[1])*size + Math.floor(center[0]);
        visited.add(index);
        const image = orientQuarter(tileState, op);
        if (placed.has(index)) {
          if (quarterKey(image) !== placed.get(index).key) invariant = false;
          continue;
        }
        placed.set(index,{center, image, key:quarterKey(image)});
        // Ein Ecktreffer gehört zum gemeinsamen Gitterknoten. Nur echte Seitenschnitte paaren.
        const sig = edgeSignatures({connections:image.edges},quarterBox)
          .map(side => side.filter(t => t > 0 && t < 1));
        for (let i=0;i<4;i++) {
          const a = plus(center, quarterBox[i]), b = plus(center, quarterBox[(i+1)%4]);
          const axis = a[0] !== b[0] ? 0 : 1;
          const anchor = [Math.min(a[0],b[0]), Math.min(a[1],b[1])].map(v => mod(v,size));
          const cuts = sig[i].map(t => a[axis] < b[axis] ? t : 1-t).sort((a,b)=>a-b);
          sides.push({key:axis+'|'+anchor.join(), sig:cuts.join()});
        }
      }
      if (invariant) domain.push({placed, sides});
    }
    for (let k=domain.length-1;k>0;k--) {
      const j=Math.floor(random()*(k+1));
      [domain[k],domain[j]]=[domain[j],domain[k]];
    }
    domains.push(domain);
  }
  return chooseMatched(domains).flatMap(c => [...c.placed.values()]);
}

function compileQuarter(sheet, group, seed, size) {
  if (!squareGroups.includes(group) || ![2,4].includes(size) || !Number.isSafeInteger(seed)) throw Error('parameter');
  const layout = quarterLayout(quarterAsset(sheet),group,size,seed);
  const edges = uniqueEdges(layout.flatMap(({center,image}) => image.edges.map(e => e.map(p => plus(center,p)))));
  const factor = sheet.shapeSizeFactor * 2 / size;
  for (let order=1;order<=12;order++) {
    const gridSpec = {shape:'square', ordnung:order, lage:sheet.gridSpec.lage};
    const ids = new Map(buildGridNodes(gridSpec).map(n => [[n.u6,n.v6].join(),n.id]));
    const pairs = edges.map(e => e.map(p => ids.get(times(p,6*order/size).join())));
    if (pairs.some(pair => pair.includes(undefined))) continue;
    const grid = layerGridForSpec(sheet.outerCorners,sheet.centroid,'square',sheet.shapeSizeFactor,
      factor,gridSpec,'square',sheet.canvasW,sheet.canvasH);
    const [origin,right,,below] = grid.outerCorners;
    const faceData = {nodes:[],faces:[]};
    for (const {center,image} of layout) for (const face of image.faces) {
      const nodeIds = face.points.map(p => {
        const [u,v] = times(plus(center,p),1/size);
        const id = faceData.nodes.length;
        faceData.nodes.push({id, x:origin.x+u*(right.x-origin.x)+v*(below.x-origin.x),
          y:origin.y+u*(right.y-origin.y)+v*(below.y-origin.y)});
        return id;
      });
      faceData.faces.push({nodeIds, area:polygonArea(face.points), color:face.color});
    }
    return {...grid,gridSpec,nodeCount:toLegacy(gridSpec),shape:'square',shapeSizeFactor:factor,
      rotation:0,offsetX:0,offsetY:0,symmetryMode:'none',enabled:true,showFaces:true,isTruchet:true,
      quarterFaces:faceData,connections:pairs,redoStack:[],trailOps:operations('square',group,size)};
  }
  throw Error('noFit');
}

function compile(sheet,id,seed,size){
  if (sheet.shape === 'square' && size) return compileQuarter(sheet,id,seed,size);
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
    sheet.shapeSizeFactor,sheet.nodes.filter(p=>p.free).map(p=>p.id)]);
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
  const key=size ? baseKey+'|'+JSON.stringify([size,curveType.kind,[...faceAssignmentsFor('base')]]) : baseKey;
  if(state.attempt!==key){
    state.attempt=key;
    try {
      const layer=compile(sheet,state.group,state.seed,size);
      if(state.layer){delete state.layer.quarterFaces;Object.assign(state.layer,layer);}
      else state.layer=layer;
      state.applied={group:state.group,seed:state.seed};state.error='';
    } catch(e){state.error=e.message;park();return;}
  }
  if(!state.error && state.layer && !additionalLayers.includes(state.layer))
    moveSheet(Math.min(state.slot,additionalLayers.length),true);
}
function configure(patch){
  if(patch.enabled===false){if(state)park();state=null;return;}
  if(!state)state={group:lists[currentShape][0],seed:0,slot:additionalLayers.length,layer:null};
  if (patch.quarterOnSquare) state.quarterOnSquare=true;
  if ([2,4].includes(patch.quarterSize)) state.quarterSize=patch.quarterSize;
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
    truchet:{group:state.group,seed:state.seed,slot,...(state.quarterSize ? {quarterSize:state.quarterSize} : {}),applied:state.applied||null}};
}
function validate(block,shape,layers,active,t){
  if(!block||!lists[shape]?.includes(block.group)||!Number.isSafeInteger(block.seed)||
    !Number.isInteger(block.slot)||block.slot < -1||block.slot>=layers.length)throw Error('Ungültiger Truchet-Zustand');
  const {slot,group,seed}=block,a=block.applied;
  if(slot>=0 && (slot===active||layers[slot].isTimelinePlayback||t?.keyframeLayerIds.includes(slot)))
    throw Error('Truchet-Ebene ist gesperrt');
  if(a && (!Object.values(lists).some(list=>list.includes(a.group))||!Number.isSafeInteger(a.seed)))throw Error('Ungültiger angewandter Seed');
  if (block.quarterSize !== undefined && ![2,4].includes(block.quarterSize)) throw Error('Ungültige Maschengröße');
  return {group,seed,slot,...(block.quarterSize ? {quarterSize:block.quarterSize} : {}),applied:a?{group:a.group,seed:a.seed}:null};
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
