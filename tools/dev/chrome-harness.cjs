/* tools/dev/chrome-harness.cjs - task 317: a static server over the repo root, a headless Chrome and one CDP tab (same recipe as tools/truchet/waechter.mjs). Not a test itself. */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http');
const { spawn } = require('child_process');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' };
function findChrome() {
    const c = [process.env.WAECHTER_CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
    for (const k of c) { try { fs.accessSync(k, fs.constants.X_OK); return k; } catch (e) { /* next */ } }
    return null;
}
async function start(root, overrides) {   // overrides: { '/sketch.js': text } served instead of the file (sabotage runs)
    const chrome = findChrome();
    if (!chrome) return null;
    const server = http.createServer((req, res) => {
        let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { res.writeHead(400).end(); return; }
        if (p.endsWith('/')) p += 'index.html';
        if (overrides && Object.prototype.hasOwnProperty.call(overrides, p)) { res.writeHead(200, { 'Content-Type': MIME['.js'], 'Cache-Control': 'no-store' }); res.end(overrides[p]); return; }
        const full = path.normalize(path.join(root, p));
        if (!full.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
        fs.readFile(full, (err, d) => { if (err) { res.writeHead(404).end(); return; } res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(d); });
    });
    await new Promise(ok => server.listen(0, '127.0.0.1', ok));
    const port = server.address().port;
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'wof-chrome-'));
    const proc = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
    let dbg = 0; const t0 = Date.now();
    while (Date.now() - t0 < 20000) { try { const z = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n'); if (z[0]) { dbg = Number(z[0]); break; } } catch (e) { /* wait */ } await new Promise(r => setTimeout(r, 100)); }
    const stop = async () => { try { proc.kill(); } catch (e) { /* gone */ } server.close(); await new Promise(r => setTimeout(r, 300)); try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* left in tmp */ } };
    if (!dbg) { await stop(); throw new Error('Chrome reports no debug port'); }
    const { connect, waitReady } = await import('../truchet/i-t4-cdp.mjs');
    const tab = await connect(new URL('http://127.0.0.1:' + dbg));
    const origin = 'http://127.0.0.1:' + port;
    await tab.send('Network.enable'); await tab.send('Network.setCacheDisabled', { cacheDisabled: true });
    await tab.send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 940, deviceScaleFactor: 1, mobile: false });
    // a fresh page: storage of the origin cleared, so no session of an earlier load restores
    const open = async (url, clear = true) => {
        if (clear) { await tab.send('Page.navigate', { url: 'about:blank' }); await tab.send('Storage.clearDataForOrigin', { origin, storageTypes: 'all' }); }
        await tab.send('Page.navigate', { url: origin + url }); await waitReady(x => tab.evaluate(x), 30000);
    };
    return { origin, tab, open, stop, chrome };
}
module.exports = { start };
