// SVG-Dateien einer Serie als PNG (Chrome): node i-t4-dreieck-svgpng.mjs DEBUGPORT SERVERPORT PFAD/ID.svg AUS.png
import fs from 'node:fs';
import {connect} from './i-t4-cdp.mjs';
const [port,srv,rel,out]=process.argv.slice(2);
const tab=await connect(new URL('http://127.0.0.1:'+port));
try{
  await tab.send('Emulation.setDeviceMetricsOverride',{width:900,height:900,deviceScaleFactor:1,mobile:false});
  await tab.send('Page.navigate',{url:'http://127.0.0.1:'+srv+'/'+rel});
  await new Promise(r=>setTimeout(r,800));
  const shot=await tab.send('Page.captureScreenshot',{format:'png'});
  fs.writeFileSync(out,Buffer.from(shot.data,'base64'));
}finally{await tab.close();}
process.exit(0);
