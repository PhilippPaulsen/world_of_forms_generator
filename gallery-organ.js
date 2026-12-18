/*
 * gallery-organ.js - task 323b: the Formorgel 0.1 (Form organ) of the register, desktop. A modal <dialog> over the register: a big centre, its ring of 8 neighbours (the 4 nearest lighter on the left,
 * the 4 nearest denser on the right), the Messwert (line length / cell area) and the name of the centre, the position strip, the two lists "Further lighter / denser", the history and the dice.
 * The DATA come from the worker ops of gallery-register.js (task 323a/323b): `ring` (the centre, the ring, the position pos) and `ringList` (page, side); this file draws and keeps the state of the visit.
 * Plain global script (no ES module), loaded after gallery-register.js. The state machine (organState, organSpan, organPosText, organStrip, organRemember, organNeighbour, organDice, ...) is pure and has no DOM: Node can require() it for
 * tools/gallery/test-register-organ.js. Everything that touches the page is below the line "the page".
 * The names of the neighbours are the working name of regRingName (ONE place in gallery-register.js); the Messwert is shown with a point (0.82).
 */
'use strict';
const ORGAN_WAIT_MS = 100;         // the skeleton shows only when the answer takes longer than this (no flicker for a fast one)
const ORGAN_TIMEOUT_MS = 10000;    // no answer after this long: the error state
const ORGAN_HISTORY_MAX = 30;      // the last forms visited, the session only (never stored)
const ORGAN_STUDIO_MAX = typeof TRANSPORT_V2_MAX_LINES === 'number' ? TRANSPORT_V2_MAX_LINES : 500;   // what the studio takes in one link (core/orbits.js), read not copied
const ORGAN_SIDE = 4;              // places of the ring on each side (the skeleton; a small net shows fewer tiles, no empty place)
const ORGAN_MSG = {
    error: 'Could not compute neighbours.',
    lightest: 'Already the lightest form in this net.',
    densest: 'Already the densest form in this net.',
    mainOnly: 'Only in main forms.',
    noWorker: 'Large nets need a browser with web workers.',
};

// ---- the state machine (pure) ---------------------------------------------------------------------------------------------------------------------------------------
function organState() {
    return { open: false, spec: null, centre: null, ring: [], total: 0, lighter: 0, denser: 0, pos: null, further: { lighter: null, denser: null }, status: 'idle', gen: 0, history: [], note: '', error: '' };
}
// the Messwert as text: a point, two decimals (three below 0.1, or the small values of a large net would all read the same)
function organValueText(v) { return typeof v === 'number' && isFinite(v) ? (v < 0.1 ? v.toFixed(3) : v.toFixed(2)) : ''; }
// the identity of a pattern in the history and the dice: its picture (the decomposed name), else its orbits
function organKey(p) { return p ? (p.name || (p.orbits || []).join('+')) : ''; }
// the places of the ring: the lighter ones on the left (the nearest first), the denser ones on the right. ONE function, so a later layout (the dense ones filling the left side of a one-sided ring) changes only this.
function organSlots(ring) {
    const left = [], right = [];
    for (const x of ring || []) (x.dir === 'lighter' ? left : right).push(x);
    return { left, right };
}

// the history: the last ORGAN_HISTORY_MAX forms visited, the newest first, one entry per picture (a revisit moves it to the top). The session only, never stored. p = a pattern of the ring or the centre
function organRemember(st, p) {
    if (!p) return;
    const k = organKey(p), e = { key: k, sel: p.sel, name: p.name, nameDisplay: p.nameDisplay, file: p.file, display: p.display, orbits: p.orbits, value: p.value, conns: p.conns };
    st.history = [e].concat(st.history.filter(x => x.key !== k)).slice(0, ORGAN_HISTORY_MAX);
}
// the next lighter (dir -1) / denser (+1) neighbour of the centre: { item } or { blocked: the text } at the edge of the net; null while the ring is not there
function organNeighbour(st, dir) {
    if (st.status !== 'ready') return null;
    if (dir < 0 ? st.lighter === 0 : st.denser === 0) return { blocked: dir < 0 ? ORGAN_MSG.lightest : ORGAN_MSG.densest };
    const side = dir < 0 ? 'lighter' : 'denser', item = st.ring.find(x => x.dir === side && x.rank === 1);
    return item ? { item } : null;
}
// what the dice may pick: the neighbours of the CURRENT centre only (the ring and the entries of the lists that are loaded), never the centre itself, one per picture
function organPool(st) {
    const out = [], seen = new Set([organKey(st.centre)]);
    for (const x of [].concat(st.ring || [], st.further.lighter || [], st.further.denser || [])) { const k = organKey(x); if (!seen.has(k)) { seen.add(k); out.push(x); } }
    return out;
}
function organDice(st, rnd) {
    const pool = organPool(st);
    return pool.length ? pool[Math.min(pool.length - 1, Math.floor((rnd || Math.random)() * pool.length))] : null;
}

// the position of the centre among all pictures of the net (pos of the op `ring`): "9–12 of 34" (a span where pictures share the value), "denser than all 34" past the last picture
function organSpan(pos) {
    if (!pos || !pos.pictures) return '';
    const n = pos.pictures;
    if (pos.equal === 0) {
        if (pos.below >= n) return 'denser than all ' + n;
        if (pos.below === 0) return 'lighter than all ' + n;
        return 'denser than ' + pos.below + ' of ' + n;
    }
    const lo = pos.below + 1, hi = pos.below + pos.equal;
    return (lo === hi ? String(lo) : lo + '–' + hi) + ' of ' + n;
}
function organPosText(pos) { const t = organSpan(pos); return !t ? '' : (pos.pictures > 1 ? t + ' · lighter ← → denser' : t); }
// the strip: a horizontal axis from the lightest to the densest picture of the net, ● = the centre, a tick at the Messwert of every neighbour of the ring (a longer tick where several share the value).
// -> null where there is nothing to draw (one picture, or all the same); { min, max, dot (0..1), ticks: [{ x (0..1), dir, n }] }
function organStrip(centre, ring, pos) {
    if (!centre || !pos || !(pos.pictures > 1)) return null;
    const vals = [centre.value].concat((ring || []).map(x => x.value));
    const min = Math.min(pos.min, ...vals), max = Math.max(pos.max, ...vals);
    if (!(max - min > 1e-9)) return null;
    const f = v => (v - min) / (max - min), by = new Map();
    for (const x of ring || []) { const k = x.dir + Math.round(x.value * 1e9); const t = by.get(k); if (t) t.n++; else by.set(k, { x: f(x.value), dir: x.dir, n: 1 }); }
    return { min, max, dot: f(centre.value), ticks: [...by.values()] };
}

// ---- the page -------------------------------------------------------------------------------------------------------------------------------------------------------
// (the DOM below needs gallery-register.js: _regCall, regNetSpec, regState, _regNet, regTileSVG, regNetLabel, regAnnounce, _regIcon, _regEl, _regTileOf)
let _organSt = organState();
let _organDlg = null, _organWaitTimer = null, _organTimeout = null, _organLive = null;
const _organEl = id => document.getElementById(id);

function _organButton(cls, icon, name, id) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = cls; if (id) b.id = id; b.innerHTML = _regIcon(icon);
    b.setAttribute('title', name); b.setAttribute('aria-label', name);
    return b;
}
function _organBuild() {
    if (_organDlg) return _organDlg;
    const d = document.createElement('dialog');
    d.id = 'organ'; d.className = 'organ'; d.setAttribute('aria-labelledby', 'organ-title');
    const head = document.createElement('div'); head.className = 'organ-head';
    const h = document.createElement('h2'); h.id = 'organ-title'; h.className = 'organ-title'; h.tabIndex = -1;
    const tools = document.createElement('div'); tools.className = 'organ-tools';
    tools.appendChild(_organButton('icon-btn', 'dice', 'Dice: a random neighbour', 'organ-dice'));
    const hb = _organButton('icon-btn', 'history', 'History', 'organ-hist'); hb.setAttribute('aria-expanded', 'false'); hb.setAttribute('aria-controls', 'organ-hist-list'); hb.setAttribute('aria-haspopup', 'true');
    const hl = document.createElement('ul'); hl.id = 'organ-hist-list'; hl.className = 'organ-hist'; hl.hidden = true; hl.setAttribute('aria-label', 'History');
    tools.appendChild(hb); tools.appendChild(hl);
    tools.appendChild(_organButton('icon-btn', 'close', 'Close', 'organ-close'));
    head.appendChild(h); head.appendChild(tools);
    const stage = document.createElement('div'); stage.className = 'organ-stage';
    const left = document.createElement('ul'); left.className = 'organ-side organ-left'; left.id = 'organ-left'; left.setAttribute('aria-label', 'Lighter neighbours');
    const right = document.createElement('ul'); right.className = 'organ-side organ-right'; right.id = 'organ-right'; right.setAttribute('aria-label', 'Denser neighbours');
    const mid = document.createElement('div'); mid.className = 'organ-mid';
    const fig = document.createElement('figure'); fig.className = 'organ-centre'; fig.id = 'organ-centre'; fig.tabIndex = -1;
    const art = document.createElement('div'); art.className = 'organ-centre-art'; art.id = 'organ-centre-art';
    const cap = document.createElement('figcaption'); cap.className = 'organ-cap'; cap.id = 'organ-cap';
    fig.appendChild(art); fig.appendChild(cap);
    const nav = document.createElement('div'); nav.className = 'organ-nav';
    nav.appendChild(_organButton('icon-btn', 'chevronLeft', 'Lighter neighbour', 'organ-prev'));
    nav.appendChild(_organButton('icon-btn', 'chevronRight', 'Denser neighbour', 'organ-next'));
    const note = document.createElement('p'); note.className = 'organ-note'; note.id = 'organ-note';
    const studio = document.createElement('a'); studio.className = 'reg-btn reg-link organ-studio'; studio.id = 'organ-studio'; studio.setAttribute('target', '_blank'); studio.setAttribute('rel', 'noopener'); studio.textContent = 'Open in Studio'; studio.hidden = true;   // task 323c: the whole centre (any number of orbits) as the v2 link of the studio, like the bar
    mid.appendChild(fig); mid.appendChild(nav); mid.appendChild(studio); mid.appendChild(note);
    stage.appendChild(left); stage.appendChild(mid); stage.appendChild(right);
    const err = document.createElement('div'); err.className = 'organ-error'; err.id = 'organ-error'; err.hidden = true;
    const et = document.createElement('p'); et.id = 'organ-error-text'; et.className = 'organ-error-text';
    const eb = document.createElement('button'); eb.type = 'button'; eb.className = 'reg-btn'; eb.id = 'organ-error-back'; eb.textContent = 'Back to register';
    err.appendChild(et); err.appendChild(eb);
    const strip = document.createElement('div'); strip.className = 'organ-strip'; strip.id = 'organ-strip';
    const sg = document.createElement('div'); sg.className = 'organ-strip-fig'; sg.id = 'organ-strip-fig'; sg.setAttribute('role', 'img');
    const se = document.createElement('div'); se.className = 'organ-strip-ends'; se.id = 'organ-strip-ends'; se.setAttribute('aria-hidden', 'true');
    const sp = document.createElement('p'); sp.className = 'organ-strip-text'; sp.id = 'organ-strip-text';
    strip.appendChild(sg); strip.appendChild(se); strip.appendChild(sp);
    const lists = document.createElement('div'); lists.className = 'organ-lists'; lists.id = 'organ-lists';
    for (const side of ['lighter', 'denser']) {
        const sec = document.createElement('section'); sec.className = 'organ-sec'; sec.id = 'organ-sec-' + side; sec.setAttribute('aria-labelledby', 'organ-sec-h-' + side);
        const hh = document.createElement('h3'); hh.id = 'organ-sec-h-' + side; hh.className = 'organ-sec-h';
        const ul = document.createElement('ul'); ul.id = 'organ-list-' + side; ul.className = 'organ-list';
        sec.appendChild(hh); sec.appendChild(ul); lists.appendChild(sec);
    }
    d.appendChild(head); d.appendChild(stage); d.appendChild(strip); d.appendChild(lists); d.appendChild(err);
    document.body.appendChild(d);
    _organDlg = d;
    d.addEventListener('close', _organCleanup);   // Esc, the Close button and a second quick Esc all end here
    _organEl('organ-close').addEventListener('click', () => organClose());
    eb.addEventListener('click', () => organClose());
    _organEl('organ-prev').addEventListener('click', () => organStep(-1));
    _organEl('organ-next').addEventListener('click', () => organStep(1));
    _organEl('organ-dice').addEventListener('click', () => organRoll());
    hb.addEventListener('click', () => { if (hl.hidden) _organHistOpen(); else _organHistClose(true); });
    d.addEventListener('cancel', ev => { if (!hl.hidden) { ev.preventDefault(); _organHistClose(true); } });   // Esc closes the open history first, the next Esc the dialog
    d.addEventListener('keydown', _organKey);
    return d;
}

// the markup of one pattern (a ring tile, the centre): the same drawing as the register (regTileSVG); the pairs come with the data
function _organSvg(p, prefix) {
    const net = _regNet(_organSt.spec);
    return regTileSVG(net, { file: p.file || p.name, key: null, multi: true, conns: p.conns }, false, undefined, prefix || 'og');
}
// the line that changes (mark.conns, kind add / remove) over the centre: drawn on demand (hover / focus of a ring tile) as a second drawing over the first one, same box; the CSS makes it thick (and dashed for "add") and pulses it
function _organShowMark(x) {
    const art = _organEl('organ-centre-art');
    if (!art || !x || !x.mark || !x.mark.conns || !x.mark.conns.length) return;
    _organHideMark();
    const net = _regNet(_organSt.spec), box = document.createElement('div');
    box.className = 'organ-mark organ-mark-' + x.mark.kind; box.setAttribute('aria-hidden', 'true');
    box.innerHTML = regTileSVG(net, { file: x.name || x.file, key: null, multi: true, conns: x.mark.conns }, false, false, 'om');   // mesh = false: no grid again
    art.appendChild(box);
}
function _organHideMark() { const art = _organEl('organ-centre-art'); if (!art) return; for (const m of art.querySelectorAll('.organ-mark')) m.remove(); }
function _organTile(x, label) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'reg-tile organ-tile'; b.setAttribute('data-name', x.name || '');
    const txt = label + ': ' + (x.name || x.file) + ' · ' + organValueText(x.value);
    b.setAttribute('aria-label', txt); b.setAttribute('title', txt);
    b.innerHTML = _organSvg(x) + '<span class="reg-name organ-tile-val">' + organValueText(x.value) + '</span>';
    b.addEventListener('click', () => organGo(x, true));
    if (x.mark) {   // the ring only (the list tiles carry a mark too, but the centre shows it for the nearest ones)
        for (const ev of ['mouseenter', 'focus']) b.addEventListener(ev, () => _organShowMark(x));
        for (const ev of ['mouseleave', 'blur']) b.addEventListener(ev, _organHideMark);
    }
    li.appendChild(b);
    return li;
}
function _organSkel(n) {
    const out = [];
    for (let i = 0; i < n; i++) { const li = document.createElement('li'); li.className = 'organ-skel'; li.setAttribute('aria-hidden', 'true'); out.push(li); }
    return out;
}
function _organRenderRing() {
    const st = _organSt, L = _organEl('organ-left'), R = _organEl('organ-right');
    L.textContent = ''; R.textContent = '';
    if (st.status === 'error') return;
    if (st.status === 'loading' && !st.ring.length) { for (const li of _organSkel(ORGAN_SIDE)) L.appendChild(li); for (const li of _organSkel(ORGAN_SIDE)) R.appendChild(li); return; }
    const s = organSlots(st.ring);
    s.left.forEach(x => L.appendChild(_organTile(x, 'Lighter ' + x.rank)));
    s.right.forEach(x => R.appendChild(_organTile(x, 'Denser ' + x.rank)));
}
function _organRenderCentre() {
    const st = _organSt, art = _organEl('organ-centre-art'), cap = _organEl('organ-cap');
    if (st.status === 'error' || !st.centre) { art.innerHTML = '<div class="organ-skel organ-skel-centre" aria-hidden="true"></div>'; cap.textContent = ''; return; }
    art.innerHTML = _organSvg(st.centre, 'oc');
    cap.innerHTML = '';
    const n = document.createElement('span'); n.className = 'organ-name'; n.textContent = st.centre.name || st.centre.file;
    const v = document.createElement('span'); v.className = 'organ-val'; v.textContent = organValueText(st.centre.value) + ' line length / area';
    cap.appendChild(n); cap.appendChild(v);
}
// "Further lighter / denser": the neighbours behind the ring, nearest first, with their Messwert (page 0 of the list, 24)
function _organRenderLists() {
    const st = _organSt, box = _organEl('organ-lists');
    box.hidden = st.status === 'error';
    for (const side of ['lighter', 'denser']) {
        const h = _organEl('organ-sec-h-' + side), ul = _organEl('organ-list-' + side), items = st.further[side], tot = st.furtherTotal ? st.furtherTotal[side] : 0, bad = st.furtherError && st.furtherError[side];
        h.textContent = 'Further ' + side + (items && tot ? ' · ' + tot : '');
        ul.textContent = '';
        if (st.status !== 'ready' || (!items && !bad)) { for (const li of _organSkel(1)) { li.className = 'organ-skel organ-skel-small'; ul.appendChild(li); } continue; }
        if (bad) { const li = document.createElement('li'); li.className = 'organ-list-note'; li.textContent = 'Could not load this list.'; ul.appendChild(li); continue; }
        if (!items.length) { const li = document.createElement('li'); li.className = 'organ-list-note'; li.textContent = 'None in this net.'; ul.appendChild(li); continue; }
        for (const x of items) { const li = _organTile(x, 'Further ' + side); li.className = 'organ-small'; ul.appendChild(li); }
        if (tot > items.length) { const li = document.createElement('li'); li.className = 'organ-list-note'; li.textContent = '+ ' + (tot - items.length) + ' more'; ul.appendChild(li); }
    }
}
function _organRenderStrip() {
    const st = _organSt, box = _organEl('organ-strip'), fig = _organEl('organ-strip-fig'), ends = _organEl('organ-strip-ends'), txt = _organEl('organ-strip-text');
    box.hidden = st.status === 'error';
    fig.textContent = ''; ends.textContent = '';
    if (st.status !== 'ready') { txt.textContent = ''; fig.removeAttribute('aria-label'); return; }
    const t = organPosText(st.pos), m = organStrip(st.centre, st.ring, st.pos), X = f => (2 + f * 96).toFixed(2) + '%';
    txt.textContent = t; fig.setAttribute('aria-label', 'Position in this net: ' + t);
    if (!m) return;
    let svg = '<svg class="organ-strip-svg" width="100%" height="36" focusable="false" aria-hidden="true"><line class="organ-strip-axis" x1="2%" x2="98%" y1="18" y2="18"/>';
    for (const k of m.ticks) svg += '<line class="organ-strip-tick" x1="' + X(k.x) + '" x2="' + X(k.x) + '" y1="' + (k.dir === 'lighter' ? (k.n > 1 ? 5 : 10) : 18) + '" y2="' + (k.dir === 'lighter' ? 18 : (k.n > 1 ? 31 : 26)) + '"/>';
    svg += '<circle class="organ-strip-dot" cx="' + X(m.dot) + '" cy="18" r="5"/></svg>';
    fig.innerHTML = svg;
    const a = document.createElement('span'), b = document.createElement('span');
    a.textContent = organValueText(m.min); b.textContent = organValueText(m.max); ends.appendChild(a); ends.appendChild(b);
}
function _organRenderNav() {
    const st = _organSt, p = _organEl('organ-prev'), n = _organEl('organ-next'), ready = st.status === 'ready';
    p.setAttribute('aria-disabled', ready && st.lighter === 0 ? 'true' : 'false');
    n.setAttribute('aria-disabled', ready && st.denser === 0 ? 'true' : 'false');
}
function _organRenderStudio() {
    const st = _organSt, a = _organEl('organ-studio');
    if (!a) return;
    const ok = st.status === 'ready' && st.centre && st.centre.orbits && st.centre.orbits.length && st.centre.orbits.length <= ORGAN_STUDIO_MAX && typeof regStudioHref === 'function';
    a.hidden = !ok;
    if (ok) a.setAttribute('href', regStudioHref({ kind: 'main', grid: st.spec, tokens: st.centre.orbits }));
    else a.removeAttribute('href');
}
function _organRenderNote() { _organEl('organ-note').textContent = _organSt.note; }
function _organRender() {
    const st = _organSt, d = _organDlg;
    if (!d) return;
    _organEl('organ-title').textContent = 'Form organ · ' + regNetLabel(st.spec);
    const err = _organEl('organ-error'), stage = d.querySelector('.organ-stage');
    err.hidden = st.status !== 'error'; stage.hidden = st.status === 'error';
    _organEl('organ-error-text').textContent = st.error;
    d.setAttribute('aria-busy', st.status === 'loading' ? 'true' : 'false');
    _organRenderCentre(); _organRenderRing(); _organRenderStrip(); _organRenderLists(); _organRenderNav(); _organRenderStudio(); _organRenderNote();
}
function _organSay(text) { if (typeof regAnnounce === 'function') regAnnounce(text); }
function _organSetNote(text) { _organSt.note = text; _organRenderNote(); if (text) _organSay(text); }

// ---- steps, dice, history, keys ---------------------------------------------------------------------------------------------------------------------------------
function organStep(dir) {
    const st = _organSt, r = organNeighbour(st, dir);
    if (!r) return;
    if (r.blocked) { _organSetNote(r.blocked); return; }
    organGo(r.item, false);
}
function organRoll() {
    const st = _organSt;
    if (st.status !== 'ready') return;
    const x = organDice(st);
    if (!x) { _organSetNote('No neighbours to roll.'); return; }
    organGo(x, false);
}
function _organHistRender() {
    const st = _organSt, hl = _organEl('organ-hist-list');
    hl.textContent = '';
    st.history.forEach((e, i) => {
        const li = document.createElement('li'), b = document.createElement('button');
        b.type = 'button'; b.className = 'reg-btn organ-hist-item'; b.textContent = (e.name || e.file) + ' · ' + organValueText(e.value);
        if (i === 0) b.setAttribute('aria-current', 'true');
        b.addEventListener('click', () => { _organHistClose(false); organGo(e, true); });
        li.appendChild(b); hl.appendChild(li);
    });
    if (!st.history.length) { const li = document.createElement('li'); li.className = 'organ-hist-empty'; li.textContent = 'Nothing visited yet.'; hl.appendChild(li); }
}
function _organHistOpen() {
    _organHistRender();
    const hl = _organEl('organ-hist-list'), hb = _organEl('organ-hist');
    hl.hidden = false; hb.setAttribute('aria-expanded', 'true');
    const f = hl.querySelector('button'); if (f) f.focus();
}
function _organHistClose(refocus) {
    const hl = _organEl('organ-hist-list'), hb = _organEl('organ-hist');
    if (!hl || hl.hidden) return;
    hl.hidden = true; hb.setAttribute('aria-expanded', 'false');
    if (refocus) hb.focus();
}
// the focus trap: Tab at the last control goes to the first, Shift+Tab at the first to the last (a modal dialog would otherwise hand the focus to the browser's own controls)
function _organTrap(e) {
    const d = _organDlg, items = [...d.querySelectorAll('button, [href], input, select, textarea, [tabindex]')].filter(x => x.tabIndex >= 0 && !x.closest('[hidden]') && x.getClientRects().length);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1], a = document.activeElement;
    if (e.shiftKey && (a === first || !d.contains(a))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (a === last || !d.contains(a))) { e.preventDefault(); first.focus(); }
}
function _organKey(e) {
    if (e.key === 'Tab' && !e.altKey && !e.ctrlKey && !e.metaKey) { _organTrap(e); return; }
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const hl = _organEl('organ-hist-list'), inHist = hl && !hl.hidden && hl.contains(e.target);
    if (inHist) {
        const items = [...hl.querySelectorAll('button')], i = items.indexOf(e.target);
        if (e.key === 'ArrowDown') { e.preventDefault(); if (items.length) items[(i + 1) % items.length].focus(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); if (items.length) items[(i - 1 + items.length) % items.length].focus(); }
        else if (e.key === 'Home') { e.preventDefault(); if (items.length) items[0].focus(); }
        else if (e.key === 'End') { e.preventDefault(); if (items.length) items[items.length - 1].focus(); }
        return;   // ArrowLeft / ArrowRight in the history menu do nothing
    }
    if (e.key === 'ArrowLeft') { e.preventDefault(); organStep(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); organStep(1); }
}

// ---- the data -------------------------------------------------------------------------------------------------------------------------------------------------------
function _organClearTimers() {
    if (_organWaitTimer !== null) { clearTimeout(_organWaitTimer); _organWaitTimer = null; }
    if (_organTimeout !== null) { clearTimeout(_organTimeout); _organTimeout = null; }
}
function _organFail(res) {
    const st = _organSt;
    _organClearTimers();
    st.status = 'error'; st.error = ORGAN_MSG.error + (res && res.tooBig ? ' ' + ORGAN_MSG.noWorker : '');
    if (_organDlg) { delete _organDlg.dataset.wait; _organRender(); const b = _organEl('organ-error-back'); if (b) b.focus(); }
    _organSay(st.error);
}
// load the ring of a centre (sel = its orbits). pre = the pattern already known (a neighbour that was clicked): the centre shows at once, the ring waits
function organLoad(sel, pre) {
    const st = _organSt, gen = ++st.gen;
    _organClearTimers();
    st.status = 'loading'; st.ring = []; st.pos = null; st.further = { lighter: null, denser: null }; st.furtherTotal = { lighter: 0, denser: 0 }; st.furtherError = { lighter: false, denser: false }; st.note = '';
    if (pre) { st.centre = pre; organRemember(st, pre); }
    _organRender();
    _organWaitTimer = setTimeout(() => { _organWaitTimer = null; if (st.gen === gen && st.status === 'loading' && _organDlg) _organDlg.dataset.wait = '1'; }, ORGAN_WAIT_MS);
    _organTimeout = setTimeout(() => { _organTimeout = null; if (st.gen === gen && st.status === 'loading') _organFail(null); }, ORGAN_TIMEOUT_MS);
    _regCall('ring', [st.spec, 'main', null, sel], 'organ', res => {
        if (st.gen !== gen || !st.open) return;
        if (!res || res.tooBig || !res.ok) { _organFail(res); return; }
        _organClearTimers();
        if (_organDlg) delete _organDlg.dataset.wait;
        organRemember(st, res.centre);
        st.centre = res.centre; st.ring = res.ring; st.total = res.total; st.lighter = res.lighter; st.denser = res.denser; st.pos = res.pos; st.status = 'ready'; st.error = '';
        _organRender();
        for (const side of ['lighter', 'denser']) {
            _regCall('ringList', [st.spec, 'main', null, res.centre.sel, 0, side], side === 'lighter' ? 'organL' : 'organD', r => {
                if (st.gen !== gen || !st.open) return;
                if (!r || !r.ok) st.furtherError[side] = true; else { st.further[side] = r.items; st.furtherTotal[side] = r.total; }
                _organRenderLists();
            });
        }
        _organSay('Centre ' + (res.centre.name || res.centre.file) + ', ' + organValueText(res.centre.value) + ', ' + res.lighter + ' lighter and ' + res.denser + ' denser neighbours');
    });
}
// a neighbour becomes the new centre (a click on a tile)
function organGo(x, focusCentre) {
    const st = _organSt;
    if (!st.open) return;
    organLoad(x.sel, x);
    const a = document.activeElement, f = _organEl('organ-centre');
    if (f && (focusCentre || !a || a === document.body || !_organDlg.contains(a))) f.focus();   // the tile that had the focus is gone: the centre takes it
}

// the ring of the selection is asked for before anyone presses Play: the worker decomposes the net once (only when its queue is empty), so Play answers at once. The answer is dropped. Worker only
// (without one the same work would run on the page).
function organWarm(spec, sel) {
    if (typeof _regBk !== 'object' || _regBk.mode !== 'worker') return;
    _regCall('ring', [spec, 'main', null, sel], 'organWarm', () => {});
}

// ---- open, close ------------------------------------------------------------------------------------------------------------------------------------------------------
// opts: { sel: [{ key, h }] (the selection of the bar), returnFile (the tile to give the focus back to) }
function organOpen(opts) {
    if (_organSt.open || typeof document === 'undefined') return;
    const d = _organBuild();
    _organSt = organState();
    const st = _organSt;
    st.open = true; st.spec = regNetSpec(regState.shape, regState.order, regState.lage);
    st.returnFile = opts && opts.returnFile || null; st.scroll = typeof window !== 'undefined' ? window.scrollY : 0;
    const live = _regEl('reg-live');
    if (live) { _organLive = { el: live, parent: live.parentNode, next: live.nextSibling }; d.appendChild(live); }   // ONE live region: it moves into the dialog (everything behind is inert) and back
    delete d.dataset.wait;
    _organRender();
    _organHistClose(false);
    if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '');
    const t = _organEl('organ-title'); if (t) t.focus();
    organLoad(opts.sel, null);
}
function organClose() {
    const d = _organDlg;
    if (!_organSt.open || !d) return;
    if (typeof d.close === 'function') d.close(); else { d.removeAttribute('open'); _organCleanup(); }
}
function _organCleanup() {
    const st = _organSt;
    if (!st.open) return;
    st.open = false; st.gen++;
    _organClearTimers();
    if (_organLive && _organLive.parent) { _organLive.parent.insertBefore(_organLive.el, _organLive.next && _organLive.next.parentNode === _organLive.parent ? _organLive.next : null); }
    _organLive = null;
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') window.scrollTo(window.scrollX || 0, st.scroll || 0);
    const t = st.returnFile ? _regTileOf(st.returnFile) : null;
    if (t && typeof t.focus === 'function') t.focus({ preventScroll: true });
}

// Node: the pure part
if (typeof module !== 'undefined' && module.exports) module.exports = { organState, organValueText, organKey, organSlots, organSpan, organPosText, organStrip, organRemember, organNeighbour, organPool, organDice, ORGAN_HISTORY_MAX, ORGAN_MSG };
