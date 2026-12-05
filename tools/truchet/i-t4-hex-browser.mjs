// Aufruf: node tools/truchet/i-t4-hex-browser.mjs CHROME-PORT APP-PORT BELEGORDNER
// Aufruf mit separatem Test-Chrome: node tools/truchet/i-t3-browser.mjs PORT APP-PORT AUSGABE
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

const debuggerUrl=new URL('http://127.0.0.1:'+Number(process.argv[2]));
const origin='http://127.0.0.1:'+Number(process.argv[3]||18775);
import fs from 'node:fs';
import path from 'node:path';
const evidence=process.argv[4];
if(!evidence)throw Error('Ausgabeordner für lokale Rohdaten fehlt');
fs.mkdirSync(evidence,{recursive:true});
import {connect} from './i-t4-cdp.mjs';
const {send,evaluate,close}=await connect(debuggerUrl);
const rows=[],checks=[],counts=[],seeds=[5,17,31];
const samples=[
  ['lage1',4,1,'43e,97e,98i,99c'],['lage2',2,2,'65a,75l,77c'],
  ['hex-drehling',10,1,''],['hex-frei',10,1,''],['lastdreieck',2,1,'21a']
];
async function open(shape,order,lage,lines){
  const fold={square:4,hex:6,triangle:3}[shape];
  await send('Page.navigate',{url:origin+'/index.html?mode=advanced&lang=de&v=2&shape='+shape+'&ordnung='+order+'&lage='+lage+'&group='+fold+'%2A&lines='+(lines||'21a')});
  for(let i=0;i<200;i++){
    await delay(50);if(await evaluate('!!window.layerApi && !!document.querySelector(".lt-truchet")'))return;
  }
  throw Error('App startet nicht');
}
try{
  await send('Network.enable');await send('Network.setCacheDisabled',{cacheDisabled:true});
  await send('Network.setBlockedURLs',{urls:['*://bachmann-paulsen.de/fonts/*']});
  await send('Emulation.setDeviceMetricsOverride',{width:1200,height:940,deviceScaleFactor:1,mobile:false});
  for(const [name,order,lage,lines] of samples){
    await open('hex',order,lage,lines);
    if(!lines){
      const f=JSON.parse(fs.readFileSync(new URL('./fixtures/i-t4-'+name+'.json',import.meta.url)));
      await evaluate(`projectGridSpec({shape:'hex',ordnung:${order},lage:${lage}});rebuildGrid('hex');window.symmetryUi.setCategory('${f.meta.symmetryMode==='none'?'none':'drehling'}');symmetryMode=${JSON.stringify(f.meta.symmetryMode)};
        connections=${JSON.stringify(f.geometry.edges)};faceAssignmentsFor('base').clear();
        for(const a of ${JSON.stringify(f.meta.faceColoring.base)})setFaceAssignment(faceAssignmentsFor('base'),a.trail,a);`);
    }
    await evaluate("Truchet.configure({enabled:false});resizeBase(5);showFaces=true;showNodes=false;lineStyle.visible=true;baseAutoFill=false;markerHidden=true;window.sessionUi.shapeAndInputs();redraw();");
    if(name==='lastdreieck'){
      await evaluate(`symmetryMode='none';const testGrid=buildGridNodes(baseGridSpecNow());const testIds=[[0,0],[-2,2],[-1,2]].map(([u,v])=>testGrid.find(p=>p.u===u&&p.v===v).id);connections=testIds.map((id,i)=>[id,testIds[(i+1)%3]]);redraw();`);
    }
    if(lines&&name!=='lastdreieck'){const f=await evaluate('computeCellFaces(connections).faces.length');assert.equal(f,lage===1?217:67);checks.push([name,'Quellflächen',f]);}
    if(process.argv.includes('--zaehlen')&&name!=='lastdreieck'){
    const result=await evaluate(`(async()=>{
      Truchet.configure({quarterOnSquare:true,group:'p1',free:true,hexSize:1,seed:5});
      const factory=(await (await fetch('core/truchet.js')).text()).replace('return {lists,squareGroups,compile,','return {hexSolve,lists,squareGroups,compile,');
      const solve=eval(factory+';Truchet.hexSolve'),s=Truchet.state,p=s.problem;
      if(!p)throw Error(s.error);
      const rows=[];
      for(const free of [false,true])for(const id of ['p1',...Truchet.hexFamilies.pm.map(a=>'pm_'+a),'p3','p6m']){
        try{
          const r=solve(p,id,5,free,true);
          rows.push({id,free,count:r.count});
        }catch(e){if(!['fixed','composition','seam'].includes(e.message))throw e;rows.push({id,free,count:0,reason:e.message});}
      }
      return {states:p.states.length,rows};
    })()`);
      counts.push({name,...result});fs.writeFileSync(path.join(evidence,'kleinste-masche.json'),JSON.stringify(counts,null,2)+'\n');
    }
    const groups=['p1',...['a0','b30','a60','b90','a120','b150'].map(a=>'pm_'+a),'p3','p6m'];
    const visits=name==='lastdreieck'?[]:groups.flatMap(group=>[false,true].flatMap(free=>seeds.map(seed=>({group,free,seed,n:1}))));
    visits.push(...[6,8,16].map(n=>({group:'p1',free:true,seed:5,n})));
    for(const {group,free,seed,n} of visits){
      const patch={enabled:true,quarterOnSquare:true,group,seed,hexSize:n,free};
      const r=await evaluate(`(()=>{
        const t=performance.now();Truchet.configure(${JSON.stringify(patch)});const compiled=performance.now();redraw();const drawn=performance.now();
        const s=Truchet.state,layer=s.layer,status=document.querySelector('#truchet-status').textContent;
        const row={error:s.error,status,compileMs:compiled-t,canvasMs:drawn-compiled};
        if(s.error)return row;
        const canvas=document.querySelector('canvas'),svg=generateSVGString(),v=performance.now(),png=canvas.toDataURL('image/png'),e=performance.now();
        const colors=[...new Set(layer.quarterFaces.faces.map(f=>f.color))].sort();
        return {...row,colors,found:layer.quarterResult,faces:layer.quarterFaces.faces.length,
          svgMs:v-drawn,pngMs:e-v,svgBytes:new TextEncoder().encode(svg).length,pngBytes:atob(png.split(',')[1]).length,
          clean:!svg.includes('truchet-bar')&&!svg.includes('truchet-status'),basis:layer.shapeSizeFactor===shapeSizeFactor&&layer.rotation===0,
          axis:document.querySelector('#truchet-axis').title};
      })()`);
      if(!r.error){assert.ok(r.clean&&r.basis);assert.equal(r.found.places,6*n*n);
        const detected=r.found.detected;
        if(group==='p3')assert.ok(['p3','p3m1','p31m','p6','p6m','continuous-plane'].includes(detected),name+' p3 → '+detected);
        if(group==='p6m')assert.ok(['p6m','continuous-plane'].includes(detected),name+' p6m → '+detected);
        if(group.startsWith('pm'))assert.ok(['pm','cm','pmm','pmg','cmm','p3m1','p31m','p6m','continuous-plane','continuous-line'].includes(detected),name+' pm → '+detected);
        if(!lines)assert.ok(r.colors.includes('#1432d7')&&r.colors.includes('#c81e28'),name+' '+group+' '+r.colors);}
      else assert.ok(['composition','fixed','seam','limit','capacity','nodes','partition'].includes(r.error),JSON.stringify(r));
      rows.push({name,group,n,seed,free,...r});
      if(!free&&seed===5&&['p1','pm_a0','p3','p6m'].includes(group)){
        const shot=await send('Page.captureScreenshot',{format:'png'});
        fs.writeFileSync(path.join(evidence,name+'-'+group+'.png'),Buffer.from(shot.data,'base64'));
      }
      fs.writeFileSync(path.join(evidence,'messung.json'),JSON.stringify({checks,rows},null,2)+'\n');
    }
    console.log(name,rows.length);
  }
  for(const shape of ['square','triangle','hex']){
    await open(shape,3,1,'21a');
    for(const kind of ['curve','free']){
      const msg=await evaluate(`(()=>{Truchet.configure({enabled:false});curveType={kind:'${kind}',strength:10,fold:1};Truchet.configure({quarterOnSquare:true});Truchet.sync();return [Truchet.state.error,additionalLayers.some(l=>l.isTruchet),Truchet.state.layer?.enabled||false]})()`);
      assert.equal(msg[0],'curve');assert.equal(msg[1],false);
      await evaluate('redraw();');const text=await evaluate("document.querySelector('#truchet-status').textContent");
      assert.ok(text.includes('gerade Verbindungen'),text);checks.push([shape,kind,msg,text]);
    }
  }
  fs.writeFileSync(path.join(evidence,'messung.json'),JSON.stringify({checks,rows},null,2)+'\n');
}finally{await close();}
