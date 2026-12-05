const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({ SESSION_MAX_FREE_NODES: 5000 });
for (const name of ['forms', 'truchet']) {
  let source = fs.readFileSync(path.resolve(__dirname, '../../core', name + '.js'), 'utf8');
  // Nur im Test die vorhandenen Ebenenschreiber mit einer bekannten Belegung aufrufen.
  if (name === 'truchet') source = source.replace('return {lists,squareGroups,compile,',
    'return {hexSites,hexWrite,hexSeamLines,hexBoundaryCheck,hexTrace,movedTrace,quarterWriting,triVerts,triMaps,d6,lists,squareGroups,compile,');
  vm.runInContext(source, context);
}
const api = vm.runInContext('Truchet', context);
const length = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-8, 'Ist ' + actual + ', Soll ' + expected);
}
function base(shape, lage) {
  const gridSpec = { shape, lage, ordnung: 2 };
  return { ...context.buildGrid(gridSpec, {sizeFactor: 5, canvasW: 600, canvasH: 600}),
    shape, gridSpec, shapeSizeFactor: 5, canvasW: 600, canvasH: 600 };
}
for (const lage of [1, 2]) test('Hex-Lage ' + lage + ': feste Kachel bei wachsender Periode', () => {
  const sheet = base('hex', lage), [a,b] = sheet.outerCorners, c = sheet.centroid;
  const before = JSON.stringify(sheet), side = length(a,b);
  const pts = [[0n,0n,1n],[1n,0n,1n],[0n,1n,1n]];
  const tile = {edges:[[pts[0],pts[1]]],faces:[{points:pts,color:'#c81e28'}]};
  const pix = ([x,y,w]) => ({
    x:c.x + (a.x-c.x)*Number(x)/Number(w) + (b.x-c.x)*Number(y)/Number(w),
    y:c.y + (a.y-c.y)*Number(x)/Number(w) + (b.y-c.y)*Number(y)/Number(w)
  });
  for (const n of [1,2,3,4,6,8]) {
    const sites = api.hexSites(n);
    const layer = api.hexWrite(sheet,{n,sites,source:{pix},states:[tile]}, {board:sites.map(()=>0),ops:[]});
    const {faces,nodes} = layer.quarterFaces;
    assert.equal(faces.length,6*n*n);
    for(const f of faces) {
      const corners=f.nodeIds.map(id=>nodes[id]);
      near(length(corners[0],corners[1]),side);
      near(f.area,Math.sqrt(3)*side*side/4);
    }
    for(const [u,v] of layer.connections) near(length(layer.nodes[u-1],layer.nodes[v-1]),side);
    near(length(layer.outerCorners[0],layer.outerCorners[2]),n*length(sheet.outerCorners[0],sheet.outerCorners[2]));
    near(length(layer.outerCorners[0],layer.outerCorners[4]),n*length(sheet.outerCorners[0],sheet.outerCorners[4]));
    near(length(nodes[faces[0].nodeIds[0]],c),0);
    near(length(nodes[faces[0].nodeIds[1]],a),0);
    assert.equal(JSON.stringify(sheet),before);
  }
});
test('Quadrat: echte Polygonkante und Linienlänge bleiben unabhängig von der Größe', () => {
  const s=base('square',1), side=length(s.outerCorners[0],s.outerCorners[1])/2;
  const pts=[[-1n,-1n,1n],[1n,-1n,1n],[-1n,1n,1n]];
  const tile={edges:[[pts[0],pts[1]]],faces:[{points:pts,color:'#c81e28'}]};
  for(const size of [2,3,4,6,8]){
    const layer=api.quarterWriting(s,[tile],Array(size*size).fill(0),size);
    const {nodes,faces}=layer.quarterFaces;
    near(length(nodes[faces[0].nodeIds[0]],nodes[faces[0].nodeIds[1]]),side);
    near(length(layer.outerCorners[0],layer.outerCorners[1]),size*side);
    for(const [u,v] of layer.connections) near(length(layer.nodes[u-1],layer.nodes[v-1]),side);
  }
});

test('Überlappende Teilstrecken auf entgegengesetzten Periodenrändern', () => {
  const rim=api.hexSeamLines(1),drawn=[];
  // Die zweite Seite liegt genau eine Periode (1,1) von der ersten entfernt.
  rim.add([[0n,0n,1n],[2n,0n,3n]],[0,0],[1,0]);
  rim.add([[2n,1n,1n],[4n,3n,3n]],[2,1],[1,1]);
  rim.write(e=>drawn.push(e.map(([x,y,w])=>[Number(x)/Number(w),Number(y)/Number(w)])));
  assert.equal(drawn.length,3);
  near(drawn.reduce((sum,[a,b])=>sum+Math.hypot(b[0]-a[0],b[1]-a[1]),0),1);
  assert.ok(drawn.every(([a,b])=>a[1]===0 && b[1]===0 && a[0]<b[0]));
});

test('Schneller Randvergleich stimmt mit dem vollständigen periodischen Linienbild überein',()=>{
  const zero=[0n,0n,1n],sites=api.hexSites(2);
  const corners=api.triVerts.map(([x,y])=>[BigInt(x),BigInt(y),1n]);
  const variants=[[],...corners.map((a,i)=>[{e:[a,corners[(i+1)%3]],tag:'line',weight:1}])];
  // Auf allen Kanten ist derselbe Belag symmetrisch. Einseitige Lücken und
  // wechselnde Zustände brechen je nach Lage einzelne der Erzeuger.
  variants.push(variants.slice(1).flat());
  const pieces=(i,k)=>variants[k];
  for(const op of [api.d6[2],api.d6[1],[1,0,0,1,1,1]]){
    const fast=api.hexBoundaryCheck({n:2,sites,pieces},[op]);
    for(const board of [sites.map(()=>4),sites.map((_,i)=>i===0?0:4),sites.map((_,i)=>i%5)]){
      const image=board.flatMap((k,i)=>api.movedTrace(pieces(i,k),sites[i].op,zero));
      const exact=api.hexTrace(image,2).key===api.hexTrace(api.movedTrace(image,op,zero),2).key;
      assert.equal(fast(board),exact);
    }
  }
});
