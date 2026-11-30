const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({performance});
const read = name => fs.readFileSync(path.join(__dirname, '../../core',name+'.js'),'utf8');
vm.runInContext(read('forms'),context);
// Die Hilfsfunktionen bleiben privat. Nur die Testinstanz erhält Zugriff auf die Geometrie.
vm.runInContext(read('truchet').replace('return {lists,squareGroups,compile,',
  'return {point,cutPolygon,cutLine,tileStates,fitsAt,solveQuarter,classifySquare,quarterAsset,lists,squareGroups,compile,'),context);
const geom = vm.runInContext('Truchet',context);
const pt = (x,y,w=1) => geom.point(BigInt(x),BigInt(y),BigInt(w));
const half = {edges:[[pt(1,-1),pt(-1,1)]],faces:[{points:[pt(1,-1),pt(-1,1),pt(1,1)],color:'#000'}]};

test('Regel C auf dem 2×2-Torus und Gruppentypen aller 128 lückenlosen Rautenbelegungen',()=>{
  const states=geom.tileStates(half), exact=new Map();
  assert.equal(states.length,4);
  for(let n=0;n<256;n++){
    const board=Array.from({length:4},(_,i)=>(n>>(2*i))&3);
    if(!board.every((_,i)=>geom.fitsAt(board,i,states,2)))continue;
    const g=geom.classifySquare(board,2,states.map(s=>s.turns));
    exact.set(g,(exact.get(g)||0)+1);
  }
  assert.equal([...exact.values()].reduce((a,b)=>a+b),128);
  assert.equal(exact.get('p1'),32);
  assert.equal(exact.get('p4')||0,0);
  assert.equal(exact.get('p4m'),4);
  assert.equal(exact.get('p4g'),4);
});

test('Seiteninneres zählt mehrfache Linienenden an derselben Stelle paarweise',()=>{
  const edges=[[pt(1,0),pt(0,0)],[pt(1,0),pt(0,1)]];
  const states=[geom.tileStates({edges,faces:[]})[0],
    geom.tileStates({edges:[[pt(-1,0),pt(0,0)]],faces:[]})[0]];
  assert.equal(geom.fitsAt([0,1,-1,-1],0,states,2),false);
  assert.equal(states[0].sides[1],'0/1;0/1');
});

test('Konkaver Ausschnitt liefert zwei getrennte Teilpolygone ohne Schnittbrücke',()=>{
  // Zwei Finger reichen in das Viertel, ihr gemeinsamer Steg liegt rechts außerhalb.
  const contour=[[-1,-1],[4,-1],[4,2],[-1,2],[-1,1],[3,1],[3,0],[-1,0]];
  const pieces=geom.cutPolygon(contour.map(([x,y])=>pt(x,y,2)));
  assert.equal(pieces.length,2);
  const area=pieces.reduce((sum,r)=>sum+Math.abs(r.reduce((a,p,i)=>{
    const q=r[(i+1)%r.length];return a+Number(p[0]*q[1]-p[1]*q[0])/Number(p[2]*q[2]);
  },0))/2,0);
  assert.equal(area,1.5);
});

test('Pflichtverbindung 1→24 mit allen acht Quellbildern und exakten freien Schnittpunkten',()=>{
  const spec={shape:'square',lage:1,ordnung:4};
  const sheet={...context.buildGrid(spec,{sizeFactor:5,canvasW:600,canvasH:600}),shape:'square',shapeSizeFactor:5,
    canvasW:600,canvasH:600,gridSpec:spec,symmetryMode:'rotation_reflection6',connections:[[1,24]]};
  context.faceAssignmentsFor=()=>new Map();
  context.computeCellFaces=()=>({nodes:[],faces:[]});
  context._faceDrawOrderResult=x=>x;
  const tile=geom.quarterAsset(sheet);
  assert.equal(tile.edges.length,6);
  const ends=new Set(tile.edges.flat().map(p=>p.join(',')));
  // (1/2,3/8) und (1/3,1/2) im Koordinatensystem der ganzen Ausgangsmasche.
  assert.ok(ends.has('2,1,2')&&ends.has('1,3,3'));
  const layer=geom.compile(sheet,'p4',5,2);
  assert.ok(layer.nodes.some(p=>p.free));
  const coords=new Map(layer.nodes.map(n=>[[n.x,n.y].join(),n.id]));
  assert.equal(coords.size,layer.nodes.length);
  const ids=new Set(coords.values());
  assert.ok(layer.connections.flat().every(id=>ids.has(id)));
  assert.equal(layer.connections.length,24);
});
