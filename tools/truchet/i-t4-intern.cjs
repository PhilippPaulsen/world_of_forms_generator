// Testlader: führt core/truchet.js in vm aus und legt die inneren Funktionen frei (nur Testwerkzeug, ändert den Quelltext nicht).
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const marker='return {lists,squareGroups,compile,';
module.exports=function load(){
  let src=fs.readFileSync(path.resolve(__dirname,'../../core/truchet.js'),'utf8');
  if(!src.includes(marker))throw Error('Rückgabezeile von core/truchet.js nicht gefunden');
  src=src.replace(marker,'globalThis.__int={I,hexDetect,movedTrace,point,hexGenerators,hexPlaces,triangleMod,triMaps,triVerts,act,product,hexVariants,triangleGroups};'+marker);
  const ctx={console,BigInt,Math,Number,Map,Set,JSON,Array,Object,Error,String,Date,WeakMap,performance};
  ctx.globalThis=ctx;vm.createContext(ctx);
  vm.runInContext(src+'\n;globalThis.__T=Truchet;',ctx,{filename:'truchet.js'});
  return {...ctx.__int,Truchet:ctx.__T};
};
