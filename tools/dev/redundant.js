// 323c: wie oft wird ein Baustein durch spätere Zugaben verdeckt (E(o) ⊆ E(S\o))? Zufällige Wanderungen (fester Startwert), je Schritt ein zufälliger "add"-Kandidat.
const path=require('path'),vm=require('vm'),fs=require('fs');const WT=process.argv[2];
const {loadSignature}=require(path.join(WT,'tools/signature/load.js'));const {sb,get}=loadSignature();
vm.runInContext(fs.readFileSync(path.join(WT,'gallery-register.js'),'utf8'),sb);
let seed=323;const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;
for(const [sh,o,l,W,K] of [['square',4,1,200,8],['hex',6,2,60,8],['triangle',6,1,100,8]]){
 const grid=get('regNetSpec')(sh,o,l),rd=get('regRingEnsure')(grid),N=rd.E.length;let steps=0,red=0,walksWith=0;
 for(let w=0;w<W;w++){let S=[Math.floor(rnd()*N)],had=false;
  for(let k=2;k<=K;k++){const nb=get('_regRingNeighbours')(rd,S),add=nb.list.filter(h=>h.dir>0);if(!add.length)break;const h=add[Math.floor(rnd()*add.length)];S=S.concat([h.rep]).sort((a,b)=>a-b);steps++;
   const cov=S.filter(x=>{const rest=new Set();for(const y of S)if(y!==x)for(const e of rd.E[y])rest.add(e);return rd.E[x].every(e=>rest.has(e));});
   if(cov.length){red++;had=true;}}
  if(had)walksWith++;}
 console.log(get('gridCodeFor')(grid),'walks',W,'steps',steps,'steps with a covered Baustein',red,'walks with one',walksWith);}
