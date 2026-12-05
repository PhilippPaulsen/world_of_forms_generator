// Download über exportPNG und Frame über denselben Canvas-Blob-Pfad wie der Animations-Export.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {connect} from './i-t4-cdp.mjs';
const [port,app,folder]=process.argv.slice(2);
const tab=await connect(new URL('http://127.0.0.1:'+port));
const hash=data=>createHash('sha256').update(data).digest('hex');
try{
  await tab.send('Page.navigate',{url:'http://127.0.0.1:'+app+'/index.html?mode=advanced&v=2&shape=hex&ordnung=4&lage=1&group=6%2A&lines=43e,97e,98i,99c'});
  for(let i=0;i<200;i++){await new Promise(r=>setTimeout(r,60));if(await tab.evaluate('!!window.layerApi'))break;}
  await tab.evaluate('resizeBase(5);pixelDensity(2);showNodes=false;showFaces=true;markerHidden=true;Truchet.configure({quarterOnSquare:true,group:"p6m",hexSize:2,seed:5,free:true});window.nativeBounds=Truchet.hexCanvasBounds;');
  await tab.evaluate(`(()=>{
    const orbits=computeThemeLineOrbits(nodes,centroid,currentShape,symmetryMode,outerCorners).orbits;
    for(let i=0;i<3;i++){
      addLayer();activeLayer=additionalLayers.length-1;
      additionalLayers[activeLayer].connections=[orbits[i].pairs[0].slice()];
      addLayerToTimeline();
    }
    activeLayer='base';setTimelineProgress(0.37);redraw();
    if(timeline?.keyframeLayerIds.length!==3||!timeline.currentFrame)throw Error('Zeitleiste fehlt');
  })()`);
  const results=[];
  for(const mode of ['voll','culling']){
    const dir=await fs.mkdtemp(path.join(folder,mode+'-'));
    await tab.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:dir});
    await tab.evaluate('Truchet.hexCanvasBounds='+(mode==='voll'?'()=>null':'window.nativeBounds')+';redraw();exportPNG();');
    let png;
    for(let i=0;i<200&&!png;i++){
      await new Promise(r=>setTimeout(r,50));
      png=(await fs.readdir(dir)).find(s=>s.endsWith('.png'));
    }
    assert.ok(png,'PNG-Download');results.push(hash(await fs.readFile(path.join(dir,png))));
  }
  assert.equal(results[0],results[1]);console.log(JSON.stringify({sha256:results}));
}finally{await tab.close();}
