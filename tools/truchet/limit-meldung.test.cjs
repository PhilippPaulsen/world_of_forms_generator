// Auftrag 233: Bei ungerader Masche ohne drehsymmetrische Kachel meldet solveQuarter `norotile` statt `limit`.
// Das Suchlimit selbst bleibt `limit`. Gemeldet wird nur ein Code, das Ergebnis (layer, Sitzung, Export) bleibt gleich.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const context=vm.createContext({performance});
const read=name=>fs.readFileSync(path.join(__dirname,'../../core',name+'.js'),'utf8');
vm.runInContext(read('forms'),context);
vm.runInContext(read('truchet').replace('return {lists,squareGroups,compile,',
  'return {point,tileStates,solveQuarter,lists,squareGroups,compile,'),context);
const geom=vm.runInContext('Truchet',context);
const pt=(x,y,w=1)=>geom.point(BigInt(x),BigInt(y),BigInt(w));
// Diagonale: nicht drehsymmetrisch. Kreuz: vierzählig drehsymmetrisch. Kante: Winkel, nicht drehsymmetrisch.
const tiles={
  diagonale:{edges:[[pt(1,-1),pt(-1,1)]],faces:[{points:[pt(1,-1),pt(-1,1),pt(1,1)],color:'#000'}]},
  kreuz:{edges:[[pt(-1,0),pt(1,0)],[pt(0,-1),pt(0,1)]],faces:[]},
  kante:{edges:[[pt(-1,0),pt(0,0)],[pt(0,0),pt(0,1)]],faces:[]},
};
const code=(tile,group,size)=>{
  try{geom.solveQuarter(geom.tileStates(tiles[tile]),group,size,17,false,null);return 'ok';}
  catch(e){return e.message;}
};

test('Fall A: Masche 3 ohne drehsymmetrische Kachel meldet norotile',()=>{
  for(const tile of ['diagonale','kante'])
    for(const group of ['p2','p4','p4m','pmm_s','pmm_d','cmm_s','cmm_d'])
      assert.equal(code(tile,group,3),'norotile',tile+' '+group);
});

test('Fall B: das echte Suchlimit bleibt limit (Kante, Masche 3, p1: Domänen da, keine Belegung)',()=>{
  assert.equal(code('kante','p1',3),'limit');
});

test('Gerade Masche 4 und Masche 2 melden weder norotile noch limit',()=>{
  for(const tile of Object.keys(tiles))for(const group of ['p2','p4','p4m'])
    assert.equal(code(tile,group,4),'ok',tile+' '+group);
  assert.equal(code('diagonale','p4',2),'ok');
});

test('Die kleinen Maschen tragen: p2/p4/p4m/pmm erfüllbar bei Masche 2',()=>{
  for(const tile of Object.keys(tiles))for(const group of ['p2','p4','p4m','pmm_s'])
    assert.equal(code(tile,group,2),'ok',tile+' '+group);
});

test('Drehsymmetrische Kachel bleibt bei Masche 3 belegbar (kein falsches norotile)',()=>{
  for(const group of ['p1','p2','p4','p4m','pmm_s','cmm_d'])assert.equal(code('kreuz',group,3),'ok',group);
});
