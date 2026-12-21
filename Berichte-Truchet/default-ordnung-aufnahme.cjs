// Task 328: records the layout cells (tools/ui/record-baseline.js, measure-layout.js, measure-phone.js) in headless Chrome over CDP, one tree and one view at a time.
//   node default-ordnung-aufnahme.cjs <root> <advanced|simple> <out.json> [desktop|phone|smoke]
// Fine cells: a normal window; coarse cells: touch emulation + mobile metrics (then (pointer: coarse) is true in the page and its iframes, record-baseline's own `expect` check proves it).
'use strict';
const fs = require('fs'), path = require('path');
const [root, mode, out, which = 'desktop'] = process.argv.slice(2);
const H = require(path.join(__dirname, '..', 'tools', 'dev', 'chrome-harness.cjs'));
const REC = fs.readFileSync(path.join(__dirname, '..', 'tools', 'ui', 'record-baseline.js'), 'utf8');
const UA = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36';
const DESK = [['768', 768, false], ['1100', 1100, false], ['1440', 1440, false], ['375', 375, false], ['936', 936, false], ['768c', 768, true], ['1100c', 1100, true], ['1440c', 1440, true], ['1032c', 1032, true]];
const PHONE = [320, 375, 430];
(async () => {
  const h = await H.start(path.resolve(root)); if (!h) { console.error('no chrome'); process.exit(3); }
  const res = which === 'phone' ? {} : {}, send = h.tab.send;
  const t0 = Date.now();
  try {
    const cells = which === 'phone' ? PHONE.map(w => [String(w), w, true]) : which === 'smoke' ? [DESK[1], DESK[5]] : DESK;
    for (const [label, width, coarse] of cells) {
      if (coarse) {
        await send('Emulation.setDeviceMetricsOverride', { width: which === 'phone' ? width : Math.max(width, 375), height: 812, deviceScaleFactor: 1, mobile: true });
        await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
        await send('Emulation.setUserAgentOverride', { userAgent: UA });
      } else {
        await send('Emulation.setTouchEmulationEnabled', { enabled: false });
        await send('Emulation.setUserAgentOverride', { userAgent: '' });
        await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 940, deviceScaleFactor: 1, mobile: false });
      }
      await send('Page.navigate', { url: 'about:blank' }); await send('Storage.clearDataForOrigin', { origin: h.origin, storageTypes: 'all' });
      await send('Page.navigate', { url: h.origin + '/style.css' });
      for (let i = 0; i < 100 && !(await h.tab.evaluate("document.readyState === 'complete' && location.pathname === '/style.css' && !!document.body")); i++) await new Promise(r => setTimeout(r, 100));
      await h.tab.evaluate(REC);
      const call = which === 'phone'
        ? `recordPhone({ width: ${width}, expect: 'coarse', mode: '${mode}' }).then(r => JSON.stringify(r))`
        : `recordBaseline({ width: ${width}, pointer: 'native', expect: '${coarse ? 'coarse' : 'fine'}', mode: '${mode}' }).then(r => JSON.stringify(r))`;
      const r = JSON.parse(await h.tab.evaluate(call));
      Object.assign(res, which === 'phone' ? r : { [label]: r[width] });
      fs.writeFileSync(out, JSON.stringify(res));
      console.log(label, 'done', Math.round((Date.now() - t0) / 1000) + ' s');
    }
  } finally { await h.stop(); }
})().catch(e => { console.error('ERR', e && e.message || e); process.exit(1); });
