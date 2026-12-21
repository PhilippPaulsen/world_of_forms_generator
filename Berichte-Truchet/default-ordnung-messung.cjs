'use strict';
const fs=require('fs'),path=require('path');
const W='/Users/flipmac/Documents/flip/The World of Forms/wt-328';
const trees={base:'/private/tmp/claude-501/s/214445924591/scratchpad/base328',changed:W};
const ML=fs.readFileSync(W+'/tools/ui/measure-layout.js','utf8');
const H=require(W+'/tools/dev/chrome-harness.cjs');
function diff(a,b,p,out){ if(JSON.stringify(a)===JSON.stringify(b))return;
  if(a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)){for(const k of new Set([...Object.keys(a),...Object.keys(b)]))diff(a[k],b[k],p+'/'+k,out);}
  else out.push(p+': '+JSON.stringify(a)+' -> '+JSON.stringify(b)); }
(async()=>{
  const res={};
  for(const [name,root] of Object.entries(trees)){
    const h=await H.start(root); if(!h){console.log('no chrome');process.exit(3);}
    res[name]={layout:{},draw:{}};
    try{
      for(const mode of ['advanced','simple']) for(const tab of ['form','netz','farbe']){
        await h.open('/index.html?mode='+mode+'#'+tab);
        await h.tab.evaluate(ML);
        const r=await h.tab.evaluate('measureLayout({raw:true}).then(r=>JSON.stringify(r))');
        res[name].layout[mode+'/'+tab]=JSON.parse(typeof r==='string'?r:JSON.stringify(r));
      }
      // draw timing
      const T=[];
      for(let i=0;i<5;i++){
        await h.open('/index.html?mode=advanced');
        const t=await h.tab.evaluate(`(async()=>{const o={};const b=[...document.querySelectorAll('.shape-icon-btn')];o.order=document.querySelector('#node-count-input').value;
          o.frames=frameCount;
          for(const [n,i] of [['square',1],['hex',2],['triangle',0]]){const t0=performance.now();b[i].click();redraw();o[n]=Math.round(performance.now()-t0);await new Promise(r=>setTimeout(r,200));}
          const t1=performance.now();for(let k=0;k<5;k++)redraw();o.redraw5=Math.round(performance.now()-t1);
          o.startDraw=Math.round(performance.timing?performance.now():0);return JSON.stringify(o)})()`);
        T.push(JSON.parse(t));
      }
      res[name].draw=T;
    } finally { await h.stop(); }
  }
  const out=[];
  diff(res.base.layout,res.changed.layout,'',out);
  console.log('layout differences:',out.length); console.log(out.slice(0,40).join('\n'));
  console.log('BASE draw',JSON.stringify(res.base.draw)); console.log('CHANGED draw',JSON.stringify(res.changed.draw));
  fs.writeFileSync('/private/tmp/claude-501/s/214445924591/scratchpad/m328.json',JSON.stringify(res));
})().catch(e=>{console.error(e);process.exit(1)});
