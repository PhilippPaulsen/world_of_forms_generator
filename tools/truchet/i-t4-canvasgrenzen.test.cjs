const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.resolve(__dirname,'../../core/truchet.js'),'utf8');
const limits=vm.runInNewContext(src+'\nTruchet.hexCanvasBounds');
function setup(){
  return {canvas:{width:220,height:180},filter:'none',shadowBlur:0,shadowOffsetX:0,shadowOffsetY:0,
    globalCompositeOperation:'source-over',lineWidth:2,getTransform:()=>({a:2,b:0,c:0,d:2,e:10,f:20})};
}
test('Zielpixel, Versatz, Strichbreite und zusätzliche Flächenknoten an beiden Rändern',()=>{
  const out=limits(setup(),{x:0,y:0},[{x:-2,y:-2},{x:2,y:2}],{nodes:[{x:7,y:3}],faces:[]},4);
  for(const [x,y,expected] of [[-17.5,0,false],[-17.501,0,true],[112.5,0,false],[112.501,0,true],
    [0,-18.5,false],[0,-18.501,true],[0,87.5,false],[0,87.501,true]])assert.equal(out({x,y}),expected);
});
test('Unklare Zeicheneffekte und Ziele verwenden den vollen Zeichenpfad',()=>{
  for(const patch of [{filter:'blur(8px)'},{shadowBlur:1},{canvas:null},{globalCompositeOperation:'copy'},
    {getTransform:()=>({a:1,b:1,c:0,d:1,e:0,f:0})}]){
    assert.equal(limits({...setup(),...patch},{x:0,y:0},[{x:0,y:0}],null,2),null);
  }
});
