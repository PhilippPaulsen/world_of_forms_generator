// Unabhängige Farbprobe an der tatsächlichen Sichtfläche, Rahmen ausgenommen.
import fs from 'node:fs';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';
const [folder,out]=process.argv.slice(2);
const sub=([x,y],[u,v])=>[x-u,y-v], dot=([x,y],[u,v])=>x*u+y*v;
const mult=(a,p,b,q)=>[a*p[0]+b*q[0],a*p[1]+b*q[1]];
function inspect(row,primitives){
 const {n,C,basis:[A,B]}=row,cells=Array.from({length:3600},()=>[]);
function register(pts,color){
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),j=Math.max(0,Math.floor((Math.min(...ys)-2)/10)),i=Math.max(0,Math.floor((Math.min(...xs)-2)/10)),J=Math.min(59,Math.floor((Math.max(...ys)+2)/10)),I=Math.min(59,Math.floor((Math.max(...xs)+2)/10));
  if(j>J||i>I)return;
  const e=pts.map(([x,y],k)=>{const [u,v]=pts[(k+1)%pts.length],dx=u-x,dy=v-y;return [x,y,dx,dy,Math.hypot(dx,dy)];}).filter(e=>e[4]>0);
  for(let y=j;y<=J;y++)for(let x=i;x<=I;x++)cells[60*y+x].push({e,color});
 }
 for(const [color,pts] of primitives)register(pts,color);
 function pixel([X,Y]){
  const x=X+C[0],y=Y+C[1];const cell=cells[Math.floor(y/10)*60+Math.floor(x/10)];
  for(let j=cell.length-1;j>=0;j--){
   const {e,color}=cell[j];if(!e.length)continue;
   if(!color){
    const [u,v,dx,dy,l]=e[0],t=((x-u)*dx+(y-v)*dy)/l,d=Math.abs((x-u)*dy-(y-v)*dx)/l;
    if(t<-.035||t>l+.035||d>1.035)continue;
    return t<.035||t>l-.035||d>.965?null:'#000000';
   }
   let inside=false;
   for(const [u,v,dx,dy,l] of e){
    const t=((x-u)*dx+(y-v)*dy)/l;
    if(t>=-.035&&t<=l+.035&&Math.abs((x-u)*dy-(y-v)*dx)<.035*l)return null;
    if((v>y)!==(v+dy>y)&&x<u+dx*(y-v)/dy)inside=!inside;
   }
   if(inside)return color;
  }
  return '#ffffff';
 }
 const U=mult( n,A,n,B),V=mult(-n,A,2*n,B),det=U[0]*V[1]-U[1]*V[0];
 function wrap(p){
  const a=Math.round((p[0]*V[1]-p[1]*V[0])/det),b=Math.round((U[0]*p[1]-U[1]*p[0])/det);
  let best=p,d=dot(p,p);for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){
   const q=sub(p,mult(i,U,j,V)),h=dot(q,q);if(h<d){best=q;d=h;}
  }return best;
 }
 let seed=28829;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
 const pts=[];
 for(let i=0;i<6144;i++){const p=wrap(mult(rand()-.5,U,rand()-.5,V)),col=pixel(p);if(col)pts.push([p,col]);}

 const rank=row.g.startsWith('p6')?6:row.g.startsWith('p3')?3:2;
 const angle=2*Math.PI/rank,co=Math.cos(angle),si=Math.sin(angle),M=[co,-si,si,co];
  function check(t,full){
   let count=0,samples=0;
   for(const [[x,y],col] of pts){
    const q=wrap([M[0]*x+M[1]*y+t[0],M[2]*x+M[3]*y+t[1]]),v=pixel(q);
    if(v){samples++;if(v!==col){count++;if(!full)break;}}
   }
   return [count,samples];
  }

 const z=mult(row.anchor[0]/6,A,row.anchor[1]/6,B);
 return {mitte:check([0,0],true),anker:check([z[0]-co*z[0]+si*z[1],z[1]-si*z[0]-co*z[1]],true)};
}
const results={},cache=new Map();
for(const f of fs.readdirSync(folder).filter(s=>s.endsWith('.jsonl'))){
 for(const line of fs.readFileSync(path.join(folder,f),'utf8').trim().split('\n')){
  const r=JSON.parse(line);
  if(r.status!=='ok'||['p1','pm','pg','cm'].includes(r.g.split('_')[0]))continue;
  const key=[r.total,r.g.split('_')[0],r.anchor].join('|');
  if(!cache.has(key))cache.set(key,inspect(r,JSON.parse(gunzipSync(fs.readFileSync(path.join(folder,'svg',r.total+'.gz'))))));
  results[[f,r.key].join('|')]=cache.get(key);
 }
}
fs.writeFileSync(out,JSON.stringify(results));
