/*
 * tools/ui/test-export-tabs.js - task 290: the tabs "Bild | Animation" of the Download dialog.
 *   1. markup, ARIA, keys (de/en), CSS (no html.ph), cache name;  2. the third IIFE of ui-export.js (the REAL file) in a stub DOM: first tab, switching, arrow keys / Home / End, no tab bar without an
 *   animation or in Einfach, the lock while an export runs, the focus when the animation goes away, #export-anim.hidden never written, the memory only in the page (settings, localStorage untouched)
 *   node tools/ui/test-export-tabs.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..', '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
let failures = 0, checks = 0;
const check = (name, ok, detail) => { checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); };
process.on('uncaughtException', e => { console.log('FAIL  the test run itself crashed: ' + (e && e.stack)); process.exit(1); });
const dict = require('../../ui-i18n.js').DICT;

console.log('== 1. markup, keys, CSS ==');
const html = read('index.html'), css = read('style.css').replace(/\/\*[\s\S]*?\*\//g, ''), src = read('ui-export.js');
{
    const bar = /<div id="export-tabs"[^>]*>/.exec(html), ti = /<button[^>]*id="export-tab-image"[^>]*>/.exec(html), ta = /<button[^>]*id="export-tab-anim"[^>]*>/.exec(html);
    const pi = /<div id="export-panel-image"[^>]*>/.exec(html), pa = /<div id="export-panel-anim"[^>]*>/.exec(html);
    check('#export-tabs: role="tablist", name by data-i18n-label export.tabs.label, data-level="advanced", hidden at the start', !!bar && /role="tablist"/.test(bar[0]) && /data-i18n-label="export\.tabs\.label"/.test(bar[0]) && /data-level="advanced"/.test(bar[0]) && /\shidden[\s>]/.test(bar[0]));
    check('the two tabs: button type=button, role="tab", class format-btn, aria-controls the panel, only the image tab selected and tabindex 0', !!ti && !!ta && [ti[0], ta[0]].every(t => /type="button"/.test(t) && /role="tab"/.test(t) && /class="format-btn"/.test(t)) &&
        /aria-controls="export-panel-image"/.test(ti[0]) && /aria-selected="true"/.test(ti[0]) && /tabindex="0"/.test(ti[0]) && /aria-controls="export-panel-anim"/.test(ta[0]) && /aria-selected="false"/.test(ta[0]) && /tabindex="-1"/.test(ta[0]) &&
        /data-i18n="export\.tab\.image"/.test(ti[0]) && /data-i18n="export\.tab\.anim"/.test(ta[0]));
    check('the panels: role="tabpanel", labelled by their tab, no data-level, not hidden at the start', !!pi && !!pa && [pi[0], pa[0]].every(t => /role="tabpanel"/.test(t) && !/data-level/.test(t) && !/\shidden[\s>]/.test(t)) && /aria-labelledby="export-tab-image"/.test(pi[0]) && /aria-labelledby="export-tab-anim"/.test(pa[0]));
    const o = html.indexOf('id="export-overlay"'), at = id => html.indexOf('id="' + id + '"', o);
    const order = ['export-name', 'export-name-from-pattern', 'export-tabs', 'export-panel-image', 'export-meta', 'export-session-block', 'export-session', 'export-session-note', 'export-png', 'export-json', 'export-svg', 'export-panel-anim', 'export-anim', 'close-export'].map(at);
    check('order in the dialog: name, tabs, image panel (meta, session, PNG/JSON/SVG), animation panel (#export-anim), Close', order.every(i => i > 0) && order.every((v, i) => !i || v > order[i - 1]), order.join());
    const anim = /<div id="export-anim"[^>]*>/.exec(html);
    check('#export-anim itself is unchanged: hidden, data-level="advanced", class export-anim; inside the animation panel', !!anim && /\shidden[\s>]/.test(anim[0]) && /data-level="advanced"/.test(anim[0]) && /class="export-anim"/.test(anim[0]) && /id="export-panel-anim"[^>]*>\s*(?:<!--[^>]*-->\s*)?<div id="export-anim"/.test(html));
    const ids = ['export-name-from-pattern', 'export-signature-note', 'export-session', 'export-session-note', 'export-meta'];
    check('the stable ids exist once each: ' + ids.join(' '), ids.every(i => (html.match(new RegExp('id="' + i + '"', 'g')) || []).length === 1));
    ['export.tabs.label', 'export.tab.image', 'export.tab.anim', 'export.tab.busy'].forEach(k => check('i18n ' + k + ' in de and en', !!dict[k] && !!dict[k].de && !!dict[k].en));
    check('the agreed texts', dict['export.tabs.label'].de === 'Exportart' && dict['export.tabs.label'].en === 'Export type' && dict['export.tab.image'].de === 'Bild' && dict['export.tab.image'].en === 'Image' && dict['export.tab.anim'].de === 'Animation' && dict['export.tab.anim'].en === 'Animation');
    check('the German texts in the markup equal the dictionary', />Bild<\/button>/.test(html) && />Animation<\/button>/.test(html) && /aria-label="Exportart"/.test(html));
    check('the title and Close are translated since task 291 (keys export.title / export.close)', /<strong data-i18n="export\.title">Exportieren als…<\/strong>/.test(html) && /<button id="close-export" data-i18n="export\.close">Schließen<\/button>/.test(html));
    check('style.css: tab rules and the general max-height + scrolling of .dialog-content exist and none of them names html.ph', /\.export-tabs \.format-btn \{[^}]*min-height: 44px/.test(css) && /\.dialog-content \{ box-sizing: border-box; max-height: calc\(100d?vh - 32px\)[^}]*overflow-y: auto/.test(css) && !/html\.ph[^{]*export-(tab|panel)|export-(tab|panel)[^{]*html\.ph/.test(css));
    const phone = css.indexOf('@media (max-width: 767px)'), tabsAt = css.indexOf('.export-tabs');
    check('the tab rules sit above the phone block', tabsAt > 0 && tabsAt < css.indexOf('html.ph'));
    const VER = (/\?v=(2027\d{4}[a-z]+)/.exec(html) || [])[1] || '';
    check('one cache name (' + VER + '), larger than 20270201tabs: 60 + 12 + 21 places', ['index.html', 'gallery.html', 'color-harmony/ui/index.html'].map(f => (read(f).match(new RegExp('\\?v=' + VER, 'g')) || []).length).join() === '60,12,21' && VER > '20270201tabs');
    check('ui-export.js never writes #export-anim (no assignment to .hidden of it, no setAttribute / removeAttribute on it)', !/\banim\.hidden\s*=[^=]/.test(src) && !/\banim\.(set|remove)Attribute/.test(src) && !/export-anim'\)\.hidden\s*=[^=]/.test(src));
}

console.log('\n== 2. the tabs, driven by the real ui-export.js ==');
function makeEl(id, o, docRef) {
    o = o || {};
    const attrs = {}, handlers = {};
    const el = { id, tagName: 'DIV', _hidden: !!o.hidden, hiddenWrites: 0, dataset: {}, focused: 0, children: [], parent: null,
        getAttribute(k) { if (k === 'hidden') return this._hidden ? '' : null; return k in attrs ? attrs[k] : null; },
        setAttribute(k, v) { if (k === 'hidden') { this._hidden = true; this.hiddenWrites++; return; } attrs[k] = String(v); },
        removeAttribute(k) { if (k === 'hidden') { this._hidden = false; this.hiddenWrites++; return; } delete attrs[k]; },
        hasAttribute(k) { return k === 'hidden' ? this._hidden : k in attrs; },
        addEventListener(t, f) { (handlers[t] = handlers[t] || []).push(f); },
        fire(t, ev) { (handlers[t] || []).forEach(f => f(ev)); },
        contains(n) { for (let c = n; c; c = c.parent) if (c === this) return true; return false; },
        focus() { docRef.d.activeElement = this; this.focused++; },
        classList: { _c: new Set(o.cls || []), contains(c) { return this._c.has(c); }, add(c) { this._c.add(c); }, remove(c) { this._c.delete(c); } },
        value: '', textContent: '' };
    Object.defineProperty(el, 'hidden', { get() { return this._hidden; }, set(v) { this.hiddenWrites++; this._hidden = !!v; }, enumerable: true });
    return el;
}
function build() {
    const docRef = { d: null };
    const ids = ['export-name', 'export-overlay', 'export-tabs', 'export-tab-image', 'export-tab-anim', 'export-panel-image', 'export-panel-anim', 'export-anim', 'export-anim-run', 'export-png'], els = {};
    ids.forEach(i => { els[i] = makeEl(i, { hidden: i === 'export-tabs' || i === 'export-anim' || i === 'export-anim-run', cls: i === 'export-overlay' ? ['dialog-overlay', 'hidden'] : [] }, docRef); });
    els['export-tab-image'].setAttribute('aria-selected', 'true'); els['export-tab-image'].setAttribute('tabindex', '0');
    els['export-tab-anim'].setAttribute('aria-selected', 'false'); els['export-tab-anim'].setAttribute('tabindex', '-1');
    els['export-tab-image'].parent = els['export-tabs']; els['export-tab-anim'].parent = els['export-tabs'];
    els['export-anim'].parent = els['export-panel-anim']; els['export-png'].parent = els['export-panel-image'];
    const mode = { v: 'advanced' }, docH = {}, observers = [], syncs = [];
    const ls = { reads: 0, writes: 0 };
    const docEl = { getAttribute(k) { return k === 'data-mode' ? mode.v : null; } };
    const doc = { activeElement: null, documentElement: docEl, getElementById: i => els[i] || null, addEventListener(t, f) { (docH[t] = docH[t] || []).push(f); } };
    docRef.d = doc;
    class MO { constructor(f) { this.f = f; observers.push(this); } observe(t) { (this.targets = this.targets || []).push(t); } }
    const settings = { exportName: 'x' };
    const UI = { t: k => (dict[k] || {}).de || k, onSync: f => syncs.push(f),
        setDisabled(el, reason) { if (reason) { el.setAttribute('aria-disabled', 'true'); el.dataset.reason = reason; } else { el.removeAttribute('aria-disabled'); delete el.dataset.reason; } } };
    const ctx = { document: doc, window: { uiI18n: { lang: 'de' } }, UI, MutationObserver: MO, exportName: '', animExportUi: { running: false }, settings,
        localStorage: { getItem() { ls.reads++; return null; }, setItem() { ls.writes++; }, removeItem() { ls.writes++; } }, console, Event: function () {} };
    vm.createContext(ctx);
    vm.runInContext(src, ctx);
    const flush = () => { observers.forEach(o => o.f([])); };   // a MutationObserver callback: render()
    return { els, ctx, doc, mode, flush, fireDoc: t => (docH[t] || []).forEach(f => f({})), tick: () => syncs.forEach(f => f()), ls, settings };
}
const sel = (w, which) => w.els['export-tab-' + which].getAttribute('aria-selected') === 'true';
const shown = w => ({ img: !w.els['export-panel-image'].hidden, anim: !w.els['export-panel-anim'].hidden });
const key = (w, k) => { let prevented = false; w.els['export-tabs'].fire('keydown', { key: k, preventDefault() { prevented = true; } }); return prevented; };
const openIt = w => { w.els['export-overlay'].classList.remove('hidden'); w.flush(); };
const closeIt = w => { w.els['export-overlay'].classList.add('hidden'); w.flush(); };
const showAnim = (w, on) => { w.els['export-anim']._hidden = !on; w.flush(); };   // what sketch.js does with #export-anim.hidden (a direct write, not counted)

{
    const w = build();
    check('start: no animation -> the bar is hidden, only the image panel shows, nothing is selected but the image tab', w.els['export-tabs'].hidden === true && shown(w).img && !shown(w).anim && sel(w, 'image') && !sel(w, 'anim'));
    openIt(w);
    check('opening without an animation: still no bar', w.els['export-tabs'].hidden === true && shown(w).img && !shown(w).anim);
    showAnim(w, true);
    check('the animation block appears (hidden removed by sketch.js): the bar shows, the first tab is Bild', w.els['export-tabs'].hidden === false && sel(w, 'image') && shown(w).img && !shown(w).anim);
    check('only the selected tab has tabindex 0', w.els['export-tab-image'].getAttribute('tabindex') === '0' && w.els['export-tab-anim'].getAttribute('tabindex') === '-1');
    w.els['export-tab-anim'].fire('click', {});
    check('a click on Animation: aria-selected, tabindex and panels follow', sel(w, 'anim') && !sel(w, 'image') && !shown(w).img && shown(w).anim && w.els['export-tab-anim'].getAttribute('tabindex') === '0' && w.els['export-tab-image'].getAttribute('tabindex') === '-1');
    w.els['export-tab-image'].fire('click', {});
    check('a click on Bild goes back', sel(w, 'image') && shown(w).img && !shown(w).anim);
    w.doc.activeElement = w.els['export-tab-image'];
    check('ArrowRight selects Animation and moves the focus there (prevented)', key(w, 'ArrowRight') && sel(w, 'anim') && w.doc.activeElement === w.els['export-tab-anim']);
    key(w, 'ArrowRight');
    check('ArrowRight on the last tab wraps to Bild', sel(w, 'image') && w.doc.activeElement === w.els['export-tab-image']);
    key(w, 'ArrowLeft');
    check('ArrowLeft on the first tab wraps to Animation', sel(w, 'anim'));
    key(w, 'Home');
    check('Home selects the first tab', sel(w, 'image') && w.doc.activeElement === w.els['export-tab-image']);
    key(w, 'End');
    check('End selects the last tab', sel(w, 'anim') && w.doc.activeElement === w.els['export-tab-anim']);
    check('another key is not handled', key(w, 'a') === false && key(w, 'ArrowDown') === false && sel(w, 'anim'));

    console.log('-- the memory: this page only');
    closeIt(w); openIt(w);
    check('closing and opening again shows the tab chosen last (Animation)', sel(w, 'anim') && shown(w).anim);
    w.els['export-tab-image'].fire('click', {}); closeIt(w); openIt(w);
    check('and again with Bild chosen last', sel(w, 'image') && shown(w).img);
    w.els['export-tab-anim'].fire('click', {});
    showAnim(w, false);
    check('the animation goes away while the dialog is open: the dialog changes to Bild, the bar is gone', w.els['export-tabs'].hidden === true && sel(w, 'image') && shown(w).img && !shown(w).anim);
    showAnim(w, true);
    check('the animation is back: the tab chosen last (Animation) returns', w.els['export-tabs'].hidden === false && sel(w, 'anim'));
    check('the memory is a variable only: settings and localStorage are untouched', JSON.stringify(w.settings) === '{"exportName":"x"}' && w.ls.reads === 0 && w.ls.writes === 0);
    check('#export-anim.hidden was never written by ui-export.js (the test writes go through _hidden)', w.els['export-anim'].hiddenWrites === 0 && w.els['export-anim-run'].hiddenWrites === 0);
    check('the source of the memory holds no storage access of its own', !/localStorage|sessionStorage|settings\./.test(src.slice(src.lastIndexOf('/*', src.indexOf('Task 290'))).replace(/\/\*[\s\S]*?\*\//g, '')));
}
{
    console.log('-- Einfach');
    const w = build(); openIt(w); showAnim(w, true);
    w.els['export-tab-anim'].fire('click', {});
    w.mode.v = 'simple'; w.fireDoc('modechange');
    check('Einfach with an animation block: no bar, the image panel shows', w.els['export-tabs'].hidden === true && shown(w).img && !shown(w).anim && sel(w, 'image'));
    w.els['export-tab-anim'].fire('click', {});
    check('a click on the hidden tab does nothing in Einfach', shown(w).img && !shown(w).anim);
    w.mode.v = 'advanced'; w.fireDoc('modechange');
    check('back to Erweitert: the bar and the tab chosen last', w.els['export-tabs'].hidden === false && sel(w, 'anim') && shown(w).anim);
}
{
    console.log('-- an export runs');
    const w = build(); openIt(w); showAnim(w, true);
    w.els['export-tab-anim'].fire('click', {});
    w.ctx.animExportUi.running = true; w.els['export-anim-run']._hidden = false; w.flush();
    check('the tab Bild is aria-disabled with a reason, the animation tab stays shown', w.els['export-tab-image'].getAttribute('aria-disabled') === 'true' && !!w.els['export-tab-image'].dataset.reason && sel(w, 'anim') && shown(w).anim);
    w.els['export-tab-image'].fire('click', {});
    check('a click on the disabled tab does nothing', sel(w, 'anim'));
    key(w, 'Home');
    check('Home / ArrowLeft cannot leave the animation tab while the export runs', sel(w, 'anim'));
    key(w, 'ArrowLeft');
    check('ArrowLeft too', sel(w, 'anim'));
    closeIt(w); openIt(w);
    check('closing and opening during the export keeps the animation tab', sel(w, 'anim'));
    w.ctx.animExportUi.running = false; w.els['export-anim-run']._hidden = true; w.flush();
    check('after the export the lock is gone', w.els['export-tab-image'].getAttribute('aria-disabled') === null);
    w.els['export-tab-image'].fire('click', {});
    check('and Bild can be chosen again', sel(w, 'image'));
    w.ctx.animExportUi.running = true;
    w.els['export-tab-image'].fire('click', {});
    w.tick();
    check('a UI tick alone also reads the running state (no observer needed)', sel(w, 'anim') && w.els['export-tab-image'].getAttribute('aria-disabled') === 'true');
    w.ctx.animExportUi.running = false;
}
{
    console.log('-- the focus when the animation goes away');
    const w = build(); openIt(w); showAnim(w, true);
    w.els['export-tab-anim'].fire('click', {});
    w.doc.activeElement = w.els['export-anim'];
    showAnim(w, false);
    check('the focus was in the animation panel: it goes to PNG (the bar is gone with the animation)', w.doc.activeElement === w.els['export-png']);
    const v = build(); openIt(v); showAnim(v, true);
    v.els['export-tab-anim'].fire('click', {});
    v.doc.activeElement = v.els['export-anim'];
    v.mode.v = 'simple'; v.fireDoc('modechange');
    check('same in Einfach', v.doc.activeElement === v.els['export-png']);
    const u = build(); openIt(u); showAnim(u, true);
    u.doc.activeElement = u.els['export-name']; u.els['export-tab-anim'].fire('click', {}); showAnim(u, false);
    check('a focus outside the animation panel is left alone', u.doc.activeElement === u.els['export-name']);
}
console.log(`\n${checks - failures}/${checks} checks passed`);
console.log(failures === 0 ? 'PASS' : 'FAIL');
process.exit(failures === 0 ? 0 : 1);
