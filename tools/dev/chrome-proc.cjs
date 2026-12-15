/* tools/dev/chrome-proc.cjs - task 319d: a headless Chrome for a test that leaves nothing behind. Not a test itself.
 * Chrome is started as the leader of its own process group (detached), so its helpers (GPU, renderer, network) go with it: stop() sends SIGTERM to the whole group,
 * waits for the exit, then SIGKILL to the group, then deletes the profile. stop() runs once, from the test's `finally`, and also on SIGINT, SIGTERM, SIGHUP, an uncaught
 * exception or rejection and the process exit (a synchronous last pass: SIGKILL to the group, the profile removed).
 *   const { launch } = require('../dev/chrome-proc.cjs');
 *   const c = await launch(exe, ['--headless=new', ...], 'regchrome-');   // { proc, profile, port (DevTools, 0 when none), stop }
 *   try { ... } finally { await c.stop(); }
 * REG_CHROME_CRASH=1 (sabotage of a test): crash() throws in the middle of the run, as a broken test would.
 * CHROME_PROC_UNSAFE=1 (the sabotage of this helper): the old way (no process group, no hooks, proc.kill only), so the cleanup check must turn red.
 */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { spawn, execFileSync } = require('child_process');
const live = new Set();
const sleep = ms => new Promise(r => setTimeout(r, ms));
function killGroup(proc, sig) { try { process.kill(-proc.pid, sig); } catch (e) { /* gone */ } }
function lastPass() {
    for (const c of live) { killGroup(c.proc, 'SIGKILL'); try { fs.rmSync(c.profile, { recursive: true, force: true }); } catch (e) { /* temp */ } }
    live.clear();
}
let hooked = false;
function hook() {
    if (hooked) return;
    hooked = true;
    process.on('exit', lastPass);
    for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => { lastPass(); process.exit(s === 'SIGINT' ? 130 : 143); });
    process.on('uncaughtException', e => { console.log('FAIL the test run crashed: ' + (e && e.stack || e)); lastPass(); process.exit(1); });
    process.on('unhandledRejection', e => { console.log('FAIL the test run crashed (promise): ' + (e && e.stack || e)); lastPass(); process.exit(1); });
}
async function launch(exe, args, prefix) {
    const unsafe = process.env.CHROME_PROC_UNSAFE === '1';
    if (!unsafe) hook();
    else live.clear();
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), prefix || 'wof-chrome-'));
    const proc = spawn(exe, args.concat(['--user-data-dir=' + profile]), { stdio: 'ignore', detached: !unsafe });
    const c = { proc, profile, port: 0 };
    live.add(c);
    if (process.env.CHROME_PROC_ANNOUNCE) console.log('CHROME_PROFILE ' + profile);
    let stopped = false;
    c.stop = async () => {
        if (stopped) return;
        if (unsafe) { stopped = true; try { proc.kill(); } catch (e) { /* gone */ } await sleep(300); try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* left */ } return; }
        stopped = true;
        killGroup(proc, 'SIGTERM');
        for (let i = 0; i < 30 && proc.exitCode === null && proc.signalCode === null; i++) await sleep(100);
        killGroup(proc, 'SIGKILL');   // the helpers of the group, also when the leader is gone already
        await sleep(150);
        for (let i = 0; i < 5; i++) { try { fs.rmSync(profile, { recursive: true, force: true }); break; } catch (e) { await sleep(200); } }
        live.delete(c);
    };
    for (let i = 0; i < 100 && !c.port; i++) { try { c.port = Number(fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]) || 0; } catch (e) { /* not yet */ } if (!c.port) await sleep(100); }
    return c;
}
function crash(where) { if (process.env.REG_CHROME_CRASH === '1') throw new Error('sabotage: a crash in the middle of the test (' + where + ')'); }
// the processes whose command line names this profile (ps); 0 when none is left
function countLeft(profile) {
    try { return execFileSync('ps', ['-axo', 'command'], { encoding: 'utf8' }).split('\n').filter(l => l.includes(profile)).length; } catch (e) { return -1; }
}
// after a sabotage run: the processes of this profile are ended here (the test owns them) and the profile removed
function killLeft(profile) {
    let n = 0;
    try {
        for (const l of execFileSync('ps', ['-axo', 'pid=,command='], { encoding: 'utf8' }).split('\n')) if (l.includes(profile)) { try { process.kill(Number(l.trim().split(/\s+/)[0]), 'SIGKILL'); n++; } catch (e) { /* gone */ } }
    } catch (e) { /* no ps */ }
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* temp */ }
    return n;
}
// the sabotage of a Chrome test: run the test file again as a child (a crash in the middle, or SIGTERM from outside) and check that no process and no profile is left
// unsafe: the helper itself sabotaged (CHROME_PROC_UNSAFE): then something must be left, and check gets the opposite; what is left is ended afterwards
async function sabotageCleanup(file, check, unsafe) {
    for (const how of ['crash', 'sigterm']) {
        const env = Object.assign({}, process.env, { CHROME_PROC_ANNOUNCE: '1', CHROME_PROC_CHILD: '1' }, how === 'crash' ? { REG_CHROME_CRASH: '1' } : {}, unsafe ? { CHROME_PROC_UNSAFE: '1' } : {});
        const child = spawn(process.execPath, [file], { env, stdio: ['ignore', 'pipe', 'pipe'] });
        let profile = null, out = '';
        const got = new Promise(ok => child.stdout.on('data', d => { out += d; const m = /CHROME_PROFILE (\S+)/.exec(out); if (m && !profile) { profile = m[1]; ok(); } }));
        const ended = new Promise(ok => child.on('exit', (code, sig) => ok({ code, sig })));
        await Promise.race([got, ended]);
        if (how === 'sigterm' && profile) { await sleep(2500); try { child.kill('SIGTERM'); } catch (e) { /* gone */ } }
        const res = await Promise.race([ended, sleep(120000).then(() => ({ code: 'timeout' }))]);
        await sleep(500);
        const left = profile ? countLeft(profile) : -1, dir = profile ? fs.existsSync(profile) : true, clean = !!profile && res.code !== 0 && left === 0 && !dir;
        if (unsafe) { check('sabotage of the cleanup (' + how + ', the old proc.kill without a process group and without hooks): the check sees what is left', !clean, 'processes ' + left + ', dir ' + dir); if (profile) killLeft(profile); }
        else check('cleanup (' + how + '): the run ends (' + JSON.stringify(res) + '), no Chrome process and no profile is left', clean, 'profile ' + profile + ', processes ' + left + ', dir ' + dir);
    }
}
module.exports = { launch, countLeft, killLeft, crash, sabotageCleanup };
