/**
 * tools/measure/mp187-pairing-row.js - task 187 d): does `#ph-sheet-timeline button.pairing-browse-row[1]` (the second row of the pairing list of the phone timeline sheet)
 * sometimes go missing in the phone measurement (tools/ui/measure-phone.js, state pairing_list_2kf)? Browser script (a page of the stand under test, Mobile preset).
 * Each run = one fresh iframe of 375 x <height> (heights and tabs rotate over the runs: run i takes heights[i % 3], tabs[floor(i / 3) % 3]) loaded as record-baseline.js recordPhone() does
 * (same waits), then the UNCHANGED text of measure-phone.js is evaluated in it with ONE patch made here in memory (the repo file is not touched): right after the original line
 * `realClick(lb); await sleep(450); states.pairing_list_2kf = snapOpen(...)` the run records what the page holds at that moment and stops (a sentinel throw). A MutationObserver on the
 * sheet, installed before the click, notes when rows appear (ms after the click). So the timing of the measurement is exactly the original (click, 450 ms, snapshot).
 * Per run it returns: tab, height, rows (number of button.pairing-browse-row in the sheet), row1 (the snapshot's rect of row [1], or MISSING), list/sheet facts, the observer events,
 * document.visibilityState, the duration of the run up to the snapshot, and the page's own state (number of keyframes, pairings count text).
 *   const r = await mp187PairingRuns({ n: 24, tag: 'main-idle', post: 'http://127.0.0.1:8993/' })
 */
async function mp187PairingRuns(o) {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const heights = o.heights || [553, 610, 718], tabs = o.tabs || ['form', 'farbe', 'netz'], width = o.width || 375;
    const src0 = await (await fetch('tools/ui/measure-phone.js', { cache: 'reload' })).text();
    const ANCHOR = "realClick(lb); await sleep(450); states.pairing_list_2kf = snapOpen('#ph-sheet-timeline');";
    if (src0.split(ANCHOR).length !== 2) throw new Error('mp187: the anchor line of measure-phone.js is not found exactly once');
    const probe = `const __sh = q('#ph-sheet-timeline'), __t0 = performance.now(), __ev = []; const __mo = new MutationObserver(() => __ev.push([Math.round(performance.now() - __t0), qa('#ph-sheet-timeline button.pairing-browse-row').length]));
      if (__sh) __mo.observe(__sh, { childList: true, subtree: true });
      realClick(lb); await sleep(450); states.pairing_list_2kf = snapOpen('#ph-sheet-timeline'); __mo.disconnect();
      const __rows = qa('#ph-sheet-timeline button.pairing-browse-row'), __L = q('#timeline-pairing-browser-list'), __cnt = q('#ph-sheet-timeline .ph-tl-listcount');
      window.__mp187 = { rows: __rows.length, row1: states.pairing_list_2kf['#ph-sheet-timeline button.pairing-browse-row[1]'] === undefined ? 'MISSING' : states.pairing_list_2kf['#ph-sheet-timeline button.pairing-browse-row[1]'],
        row0: states.pairing_list_2kf['#ph-sheet-timeline button.pairing-browse-row[0]'] === undefined ? 'MISSING' : 'ok', listExists: !!__L, listHidden: __L ? (__L.hidden || __L.getBoundingClientRect().height === 0) : null,
        listHTMLlen: __L ? __L.children.length : null, count: __cnt ? __cnt.textContent : null, sheetOpen: states.pairing_list_2kf.open, events: __ev.slice(0, 12), nEvents: __ev.length,
        vis: document.visibilityState, keyframes: (typeof timeline !== 'undefined' && timeline && timeline.keyframeLayerIds ? timeline.keyframeLayerIds.length : null), layers: additionalLayers.length, sheetRect: states.pairing_list_2kf['#ph-sheet-timeline'] };
      throw new Error('MP187STOP');`;
    const src = src0.replace(ANCHOR, probe);
    const out = [];
    for (let i = 0; i < o.n; i++) {
        const h = heights[i % heights.length], tab = tabs[Math.floor(i / heights.length) % tabs.length], t0 = performance.now();
        try { localStorage.clear(); sessionStorage.clear(); } catch (e) { /* none */ }
        const f = document.createElement('iframe');
        f.style.cssText = 'position:absolute;left:0;top:0;border:0;width:' + width + 'px;height:' + h + 'px;background:#fff';
        document.body.appendChild(f);
        f.src = 'index.html?v=mp187' + Math.random().toString(36).slice(2) + '&mode=advanced#' + tab;
        await new Promise(r => f.addEventListener('load', r, { once: true }));
        const d = f.contentDocument;
        for (let k = 0; k < 100 && !(d.querySelector('#canvas-container canvas') && d.documentElement.classList.contains('ph') && d.getElementById('ph-slot')); k++) await sleep(100);
        await sleep(500);
        const rec = { i, tab, h, coarse: f.contentWindow.matchMedia('(pointer: coarse)').matches };
        try {
            f.contentWindow.eval(src);
            await f.contentWindow.measurePhone();
            rec.error = 'measurePhone finished without reaching the pairing list';
        } catch (e) { rec.error = e && e.message === 'MP187STOP' ? null : String(e && e.message || e); }
        rec.probe = f.contentWindow.__mp187 || null; rec.ms = Math.round(performance.now() - t0);
        f.remove(); out.push(rec);
        if (o.post) await fetch(o.post + 'D-' + o.tag + '.json', { method: 'POST', body: JSON.stringify(out) });
    }
    return out;
}
