/*
 * gallery-organ.js - task 323c: the Form organ of the register as a tool to COMBINE patterns (desktop). A modal <dialog> over the register: the workspace in the middle (the big combination, its name small),
 * on the left the chosen patterns as building blocks (one tile per orbit of the combination, a click removes it), on the right the candidates (a click adds the orbit), a flowing grid that scrolls.
 * The four criteria (Closed, Touches edge, Centre dense, Centre open) are icon toggles in the head; none chosen = everything, several = AND; never stored.
 * The DATA come from the worker op `ringList` with opts { mode: 'add', filter } of gallery-register.js (task 323c): the centre (its orbits, the pairs to draw) and the candidates page by page, already filtered and in the
 * internal order (closed first, the added line touches the edge, the Messwert ascending, the register order). No Messwert, no density word and no rank is shown anywhere.
 * Plain global script (no ES module), loaded after gallery-register.js. The state machine (organState, organToggle, organRemoveCheck, organCursor, organDice, organRemember, ...) is pure and has no DOM:
 * Node can require() it for tools/gallery/test-register-organ.js. Everything that touches the page is below the line "the page".
 */
'use strict';
const ORGAN_WAIT_MS = 100;         // the skeleton shows only when the answer takes longer than this (no flicker for a fast one)
const ORGAN_TIMEOUT_MS = 10000;    // no answer after this long: the error state
const ORGAN_HISTORY_MAX = 30;      // the last combinations visited, the session only (never stored)
const ORGAN_PAGES_MAX = 10;        // pages of candidates that are loaded at most (10 x 48 tiles); then "Narrow with the criteria."
const ORGAN_SKEL = 24;             // tiles of the skeleton of the grid
const ORGAN_STUDIO_MAX = typeof TRANSPORT_V2_MAX_LINES === 'number' ? TRANSPORT_V2_MAX_LINES : 500;   // orbits the studio takes in one link (core/orbits.js), read not copied
const ORGAN_MSG = {
    error: 'Could not compute neighbours.',
    lastStays: 'The last orbit stays.',
    noMatch: 'No form matches.',
    narrow: 'Narrow with the criteria.',
    noWorker: 'Large nets need a browser with web workers.',
    tooMany: 'At most ' + ORGAN_STUDIO_MAX + ' orbits.',
};
// the criteria, in the order of the head, two groups (the result | the added line, a hairline between). Texts as the tooltips of the buttons (title + aria-label).
const ORGAN_CRITS = [
    { id: 'closed', icon: 'critClosed', group: 'result', name: 'Closed: no loose ends' },
    { id: 'centreDense', icon: 'critCentreDense', group: 'result', name: 'Centre dense: lines gather towards the centre' },
    { id: 'centreOpen', icon: 'critCentreOpen', group: 'result', name: 'Centre open: the centre stays empty' },
    { id: 'edge', icon: 'critEdge', group: 'line', name: 'Touches edge: the added line reaches the cell edge' },
    { id: 'family', icon: 'critFamily', group: 'line', name: 'Same family: the added line joins the same node numbers as a chosen orbit' },
    { id: 'node', icon: 'critNode', group: 'line', name: 'Shares a node: the added line shares a node number with a chosen orbit' },
    { id: 'parallel', icon: 'critParallel', group: 'line', name: 'Parallel: the added line runs beside a chosen line, half or two thirds as long' },
    { id: 'turn', icon: 'critTurn', group: 'line', name: 'Same turn: the added line swings the same way as the chosen lines' },
];

// ---- the state machine (pure) ---------------------------------------------------------------------------------------------------------------------------------------
function organFilter() { return { closed: false, edge: false, centreDense: false, centreOpen: false, family: false, node: false, parallel: false, turn: false }; }
function organState() {
    return { open: false, spec: null, centre: null, orbits: [], filter: organFilter(), items: [], total: 0, totalAll: 0, pageCount: 1, pagesLoaded: 0, cursor: -1, status: 'idle', gen: 0, history: [], note: '', error: '' };
}
// a criterion toggled: a new filter. Centre dense and Centre open exclude each other (one click releases the other)
function organToggle(f, id) {
    const g = Object.assign(organFilter(), f);
    if (!(id in g)) return g;
    g[id] = !g[id];
    if (g[id] && id === 'centreDense') g.centreOpen = false;
    if (g[id] && id === 'centreOpen') g.centreDense = false;
    return g;
}
function organFilterOn(f) { return !!f && Object.keys(organFilter()).some(k => f[k]); }
// the identity of a combination in the history: its picture (the decomposed name), else its orbits
function organKey(p) { return p ? (p.name || (p.orbits || []).join('+')) : ''; }
// the history: the last ORGAN_HISTORY_MAX combinations visited, the newest first, one entry per picture (a revisit moves it to the top). The session only, never stored
function organRemember(st, p) {
    if (!p || !(p.orbits || []).length) return;
    const k = organKey(p), e = { key: k, orbits: p.orbits, name: p.name, display: p.display, file: p.file, conns: p.conns };
    st.history = [e].concat(st.history.filter(x => x.key !== k)).slice(0, ORGAN_HISTORY_MAX);
}
// Remove: the orbit `tok` leaves the combination. The last one stays. -> { blocked: text } | { orbits: the others (same order), index: its place }
function organRemoveCheck(orbits, tok) {
    const i = orbits.indexOf(tok);
    if (i < 0) return { blocked: '' };
    if (orbits.length <= 1) return { blocked: ORGAN_MSG.lastStays };
    return { orbits: orbits.filter(t => t !== tok), index: i };
}
// the building blocks of a centre: one per orbit, with the pair that draws it
function organBlocks(centre) { return centre && centre.orbits ? centre.orbits.map((t, i) => ({ token: t, conns: [centre.conns[i]] })) : []; }
// the cursor of the grid (← / →): one step, it stops at both ends (no wrap, no text). -> the new index (-1 without candidates)
function organCursor(st, dir) {
    const n = st.items.length;
    if (!n) return -1;
    return st.cursor < 0 ? 0 : Math.min(n - 1, Math.max(0, st.cursor + dir));
}
// more pages to load? (a page is behind the loaded ones and the limit of pages is not reached)
function organNeedsMore(st) { return st.status === 'ready' && st.pagesLoaded < st.pageCount && st.pagesLoaded < ORGAN_PAGES_MAX; }
function organNarrow(st) { return st.status === 'ready' && st.pagesLoaded < st.pageCount && st.pagesLoaded >= ORGAN_PAGES_MAX; }
// what the dice may pick: the candidates that are loaded (and so visible under the criteria), never anything else
function organPool(st) { return st.items || []; }
function organDice(st, rnd) {
    const pool = organPool(st);
    return pool.length ? pool[Math.min(pool.length - 1, Math.floor((rnd || Math.random)() * pool.length))] : null;
}
function organAddText(x) { return 'Added ' + (x.add || x.name || x.file); }
function organRemoveText(tok, same) { return 'Removed ' + tok + (same ? '. The picture stays the same.' : ''); }

// ---- the page -------------------------------------------------------------------------------------------------------------------------------------------------------
// (the DOM below needs gallery-register.js: _regCall, regNetSpec, regState, _regNet, regTileSVG, regNetLabel, regAnnounce, _regIcon, _regEl, _regTileOf, _regPressed, regStudioHref)
let _organSt = organState();
let _organDlg = null, _organWaitTimer = null, _organTimeout = null, _organLive = null;
const _organEl = id => document.getElementById(id);

function _organButton(cls, icon, name, id) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = cls; if (id) b.id = id; b.innerHTML = _regIcon(icon);
    b.setAttribute('title', name); b.setAttribute('aria-label', name);
    return b;
}
function _organTouchScreen() { return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches; }
function _organBuild() {
    if (_organDlg) return _organDlg;
    const mk = (tag, cls, id) => { const e = document.createElement(tag); if (cls) e.className = cls; if (id) e.id = id; return e; };
    const d = mk('dialog', 'organ', 'organ'); d.setAttribute('aria-labelledby', 'organ-title');
    const head = mk('div', 'organ-head');
    const h = mk('h2', 'organ-title', 'organ-title'); h.tabIndex = -1;
    const crit = mk('div', 'organ-crit', 'organ-crit'); crit.setAttribute('role', 'group'); crit.setAttribute('aria-label', 'Criteria');
    let lastGroup = null;
    for (const c of ORGAN_CRITS) { if (lastGroup && c.group !== lastGroup) { const sep = mk('span', 'organ-crit-sep'); sep.setAttribute('aria-hidden', 'true'); crit.appendChild(sep); } lastGroup = c.group; const b = _organButton('icon-btn', c.icon, c.name, 'organ-crit-' + c.id); b.setAttribute('data-crit', c.id); b.setAttribute('aria-pressed', 'false'); crit.appendChild(b); }
    const tools = mk('div', 'organ-tools');
    tools.appendChild(_organButton('icon-btn', 'dice', 'Dice: add a random candidate', 'organ-dice'));
    const hb = _organButton('icon-btn', 'history', 'History', 'organ-hist'); hb.setAttribute('aria-expanded', 'false'); hb.setAttribute('aria-controls', 'organ-hist-list'); hb.setAttribute('aria-haspopup', 'true');
    const hl = mk('ul', 'organ-hist', 'organ-hist-list'); hl.hidden = true; hl.setAttribute('aria-label', 'History');
    tools.appendChild(hb); tools.appendChild(hl);
    tools.appendChild(_organButton('icon-btn', 'close', 'Close', 'organ-close'));
    head.appendChild(h); head.appendChild(crit); head.appendChild(mk('span', 'organ-gap')); head.appendChild(tools);
    const body = mk('div', 'organ-body', 'organ-body');
    const c1 = mk('section', 'organ-col'); c1.setAttribute('aria-labelledby', 'organ-h-chosen');
    const h1 = mk('h3', 'organ-h', 'organ-h-chosen'); h1.textContent = 'Chosen';
    const chosen = mk('ul', 'organ-chosen', 'organ-chosen'); chosen.setAttribute('aria-labelledby', 'organ-h-chosen');
    c1.appendChild(h1); c1.appendChild(chosen);
    const c2 = mk('section', 'organ-col organ-mid'); c2.setAttribute('aria-label', 'Workspace');
    const fig = mk('figure', 'organ-centre', 'organ-centre'); fig.tabIndex = -1;
    const art = mk('div', 'organ-centre-art', 'organ-centre-art'), cap = mk('figcaption', 'organ-cap', 'organ-cap');
    fig.appendChild(art); fig.appendChild(cap);
    const nav = mk('div', 'organ-nav');
    nav.appendChild(_organButton('icon-btn', 'chevronLeft', 'Previous candidate', 'organ-prev'));
    nav.appendChild(_organButton('icon-btn', 'chevronRight', 'Next candidate', 'organ-next'));
    const studio = mk('a', 'reg-btn reg-link organ-studio', 'organ-studio'); studio.setAttribute('target', '_blank'); studio.setAttribute('rel', 'noopener'); studio.textContent = 'Open in Studio'; studio.hidden = true;   // the whole combination as the v2 link of the studio, like the bar
    // task 323g (B3): the combination opened in the studio goes into "Recently viewed" like a form opened from the bar (the same list, the same key wof-register-recent). Its file name is a name that `find` accepts (checked in 323g: "Found 4q1/4* 21a+41a"); regRecentAdd keeps its own gate
    studio.addEventListener('click', () => { const c = _organSt.centre; if (c && c.file && c.display && typeof regRecentAdd === 'function') regRecentAdd(c.file, c.display); });
    const note = mk('p', 'organ-note', 'organ-note');
    const spacer = mk('p', 'organ-spacer'); spacer.setAttribute('aria-hidden', 'true'); spacer.innerHTML = '&nbsp;';   // task 323d: the heading line the middle column does not have: the drawing starts at the height of the first tile of Chosen and Add
    c2.appendChild(spacer); c2.appendChild(fig); c2.appendChild(nav); c2.appendChild(studio); c2.appendChild(note);
    const c3 = mk('section', 'organ-col'); c3.setAttribute('aria-labelledby', 'organ-h-add');
    const h3 = mk('h3', 'organ-h', 'organ-h-add'); h3.textContent = 'Add';
    const empty = mk('p', 'organ-empty', 'organ-empty');
    const grid = mk('ul', 'organ-grid', 'organ-grid'); grid.setAttribute('aria-labelledby', 'organ-h-add');
    const narrow = mk('p', 'organ-narrow', 'organ-narrow');
    c3.appendChild(h3); c3.appendChild(empty); c3.appendChild(grid); c3.appendChild(narrow);
    body.appendChild(c1); body.appendChild(c2); body.appendChild(c3);
    const err = mk('div', 'organ-error', 'organ-error'); err.hidden = true;
    const et = mk('p', 'organ-error-text', 'organ-error-text');
    const eb = mk('button', 'reg-btn', 'organ-error-back'); eb.type = 'button'; eb.textContent = 'Back to register';
    err.appendChild(et); err.appendChild(eb);
    d.appendChild(head); d.appendChild(body); d.appendChild(err);
    document.body.appendChild(d);
    _organDlg = d;
    d.addEventListener('close', _organCleanup);   // Esc, the Close button and a second quick Esc all end here
    _organEl('organ-close').addEventListener('click', () => organClose());
    eb.addEventListener('click', () => organClose());
    _organEl('organ-prev').addEventListener('click', () => organStep(-1));
    _organEl('organ-next').addEventListener('click', () => organStep(1));
    _organEl('organ-dice').addEventListener('click', () => organRoll());
    for (const b of crit.querySelectorAll('button')) b.addEventListener('click', () => organCrit(b.getAttribute('data-crit')));
    hb.addEventListener('click', () => { if (hl.hidden) _organHistOpen(); else _organHistClose(true); });
    d.addEventListener('cancel', ev => { if (!hl.hidden) { ev.preventDefault(); _organHistClose(true); } });   // Esc closes the open history first, the next Esc the dialog
    d.addEventListener('keydown', _organKey);
    // task 323g (B1): on a touch screen (primary pointer coarse) a tap on the dimmed backdrop closes the dialog (no Esc there). The press AND the release must be on the backdrop (a drag that ends there closes nothing); an open history closes first, like Esc. With a mouse the backdrop still does not close (323c)
    let _downOnBackdrop = false;
    d.addEventListener('pointerdown', ev => { _downOnBackdrop = ev.target === d && _organTouchScreen(); });
    d.addEventListener('click', ev => { const hit = _downOnBackdrop && ev.target === d; _downOnBackdrop = false; if (!hit) return; if (!hl.hidden) _organHistClose(true); else organClose(); });
    grid.addEventListener('scroll', _organFillCheck);
    return d;
}

// the markup of one pattern (a tile, the centre): the same drawing as the register (regTileSVG); the pairs come with the data
function _organSvg(p, prefix, conns) {
    const net = _regNet(_organSt.spec);
    return regTileSVG(net, { file: p.file || p.name || (p.orbits || []).join('+'), key: null, multi: true, conns: conns || p.conns }, false, undefined, prefix || 'og');
}
// the line that changes (mark.conns, kind add / remove) over the centre: drawn on demand (hover / focus of a candidate or a building block) as a second drawing over the first one, same box; the CSS makes it thick (dashed for "add") and pulses it
function _organShowMark(kind, conns, file) {
    const art = _organEl('organ-centre-art');
    if (!art || !conns || !conns.length) return;
    _organHideMark();
    const net = _regNet(_organSt.spec), box = document.createElement('div');
    box.className = 'organ-mark organ-mark-' + kind; box.setAttribute('aria-hidden', 'true');
    box.innerHTML = regTileSVG(net, { file: file, key: null, multi: true, conns: conns }, false, false, 'om');   // mesh = false: no grid again
    art.appendChild(box);
}
function _organHideMark() { const art = _organEl('organ-centre-art'); if (!art) return; for (const m of art.querySelectorAll('.organ-mark')) m.remove(); }
function _organTileButton(cls, label, svg) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'reg-tile organ-tile ' + cls;
    b.setAttribute('aria-label', label); b.setAttribute('title', label);
    b.innerHTML = svg;
    return b;
}
function _organCand(x, i) {
    const li = document.createElement('li'), b = _organTileButton('organ-cand', 'Add ' + x.add, _organSvg(x));
    b.setAttribute('data-add', x.add); b.tabIndex = -1;
    b.addEventListener('click', () => organAdd(x));
    b.addEventListener('focus', () => { _organSt.cursor = _organSt.items.indexOf(x); _organRove(); if (x.mark) _organShowMark('add', x.mark.conns, 'm-' + x.add); });
    b.addEventListener('mouseenter', () => { if (x.mark) _organShowMark('add', x.mark.conns, 'm-' + x.add); });
    for (const ev of ['mouseleave', 'blur']) b.addEventListener(ev, _organHideMark);
    li.appendChild(b);
    return li;
}
function _organSkel(n, cls) {
    const out = [];
    for (let i = 0; i < n; i++) { const li = document.createElement('li'); li.className = 'organ-skel' + (cls ? ' ' + cls : ''); li.setAttribute('aria-hidden', 'true'); out.push(li); }
    return out;
}
function _organRenderChosen() {
    const st = _organSt, ul = _organEl('organ-chosen');
    ul.textContent = '';
    if (st.status === 'error' || !st.centre) return;
    const blocks = organBlocks(st.centre), last = blocks.length <= 1;
    blocks.forEach(bl => {
        const li = document.createElement('li'), b = _organTileButton('organ-block', last ? ORGAN_MSG.lastStays : 'Remove ' + bl.token, _organSvg(st.centre, 'ob', bl.conns));
        if (last) b.setAttribute('aria-label', 'Remove ' + bl.token + '. ' + ORGAN_MSG.lastStays);
        b.setAttribute('data-token', bl.token);
        if (last) b.setAttribute('aria-disabled', 'true');
        b.addEventListener('click', () => organRemove(bl.token));
        for (const ev of ['mouseenter', 'focus']) b.addEventListener(ev, () => _organShowMark('remove', bl.conns, 'r-' + bl.token));
        for (const ev of ['mouseleave', 'blur']) b.addEventListener(ev, _organHideMark);
        li.appendChild(b); ul.appendChild(li);
    });
}
function _organRenderCentre() {
    const st = _organSt, art = _organEl('organ-centre-art'), cap = _organEl('organ-cap');
    if (st.status === 'error' || !st.centre) { art.innerHTML = '<div class="organ-skel organ-skel-centre" aria-hidden="true"></div>'; cap.textContent = ''; return; }
    art.innerHTML = _organSvg(st.centre, 'oc');
    cap.textContent = '';
    const n = document.createElement('span'); n.className = 'organ-name'; n.textContent = st.centre.display || '';
    cap.appendChild(n);
}
// the grid: all loaded candidates (rebuilt with `from` = 0, or the new ones appended from `from`); a skeleton while there is nothing yet
function _organRenderGrid(from) {
    const st = _organSt, ul = _organEl('organ-grid');
    if (!ul) return;
    ul.setAttribute('aria-busy', st.status === 'loading' ? 'true' : 'false');
    if (!from) ul.textContent = '';
    if (st.status === 'error') return;
    if (st.status === 'loading' && !st.items.length) { for (const li of _organSkel(ORGAN_SKEL)) ul.appendChild(li); return; }
    for (let i = from || 0; i < st.items.length; i++) ul.appendChild(_organCand(st.items[i], i));
    _organRove();
    const empty = st.status === 'ready' && !st.items.length;
    _organEl('organ-empty').textContent = empty ? ORGAN_MSG.noMatch : '';
    _organEl('organ-narrow').textContent = organNarrow(st) ? ORGAN_MSG.narrow : '';
}
// roving tabindex: ONE tab stop in the grid, on the cursor (or the first candidate)
function _organRove() {
    const st = _organSt, ul = _organEl('organ-grid');
    if (!ul) return;
    const tiles = ul.querySelectorAll('.organ-cand'), at = Math.max(0, st.cursor);
    tiles.forEach((b, i) => b.tabIndex = i === at ? 0 : -1);
}
function _organCandAt(i) { const ul = _organEl('organ-grid'), t = ul ? ul.querySelectorAll('.organ-cand') : []; return t[i] || null; }
function _organRenderCrit() {
    const st = _organSt;
    for (const c of ORGAN_CRITS) { const b = _organEl('organ-crit-' + c.id); if (b) _regPressed(b, !!st.filter[c.id]); }
}
function _organRenderNav() {
    const st = _organSt, ready = st.status === 'ready' && st.items.length > 0;
    _organEl('organ-prev').setAttribute('aria-disabled', ready && st.cursor > 0 ? 'false' : 'true');
    _organEl('organ-next').setAttribute('aria-disabled', ready && st.cursor < st.items.length - 1 ? 'false' : 'true');
}
function _organRenderStudio() {
    const st = _organSt, a = _organEl('organ-studio');
    if (!a) return;
    const n = st.centre && st.centre.orbits ? st.centre.orbits.length : 0, ok = st.status !== 'error' && n > 0 && n <= ORGAN_STUDIO_MAX && typeof regStudioHref === 'function';
    a.hidden = !ok;
    if (ok) a.setAttribute('href', regStudioHref({ kind: 'main', grid: st.spec, tokens: st.centre.orbits })); else a.removeAttribute('href');
}
function _organRenderNote() { _organEl('organ-note').textContent = _organSt.note; }
function _organRender() {
    const st = _organSt, d = _organDlg;
    if (!d) return;
    _organEl('organ-title').textContent = 'Form organ · ' + regNetLabel(st.spec);
    const err = _organEl('organ-error'), body = _organEl('organ-body');
    err.hidden = st.status !== 'error'; body.hidden = st.status === 'error';
    _organEl('organ-error-text').textContent = st.error;
    d.setAttribute('aria-busy', st.status === 'loading' ? 'true' : 'false');
    _organRenderCentre(); _organRenderChosen(); _organRenderGrid(0); _organRenderCrit(); _organRenderNav(); _organRenderStudio(); _organRenderNote();
}
function _organSay(text) { if (typeof regAnnounce === 'function') regAnnounce(text); }
function _organSetNote(text) { _organSt.note = text; _organRenderNote(); if (text) _organSay(text); }

// ---- steps ------------------------------------------------------------------------------------------------------------------------------------------------------------
// task 323g (B2a): the meaning of an icon is not findable on a touch screen (no tooltip, a long press only toggles): a toggle writes the name of the criterion and its state into the note under the picture. Silent (the button says aria-pressed; the live region keeps its own texts)
function organCritNote(id, on) { const c = ORGAN_CRITS.find(x => x.id === id); return c ? c.name + (on ? ' (on)' : ' (off)') : ''; }
function organCrit(id) {
    const st = _organSt;
    if (!st.open || st.status === 'error') return;
    st.filter = organToggle(st.filter, id);
    organLoad(st.orbits, { filterChange: true });   // clears the note, so the text comes after it
    st.note = organCritNote(id, !!st.filter[id]); _organRenderNote();
}
function organAdd(x) {
    const st = _organSt;
    if (!st.open || st.status !== 'ready' || !x || !x.orbits) return;
    if (x.orbits.length > ORGAN_STUDIO_MAX) { _organSetNote(ORGAN_MSG.tooMany); return; }
    _organSay(organAddText(x));
    organLoad(x.orbits, { pre: x });
}
function organRemove(tok) {
    const st = _organSt;
    if (!st.open || st.status === 'error' || !st.centre) return;
    const r = organRemoveCheck(st.orbits, tok);
    if (r.blocked !== undefined && !r.orbits) { if (r.blocked) _organSetNote(r.blocked); return; }
    const c = st.centre, pre = { orbits: r.orbits, conns: c.orbits.map((t, i) => c.conns[i]).filter((cn, i) => c.orbits[i] !== tok), name: null, display: '', file: null };
    organLoad(r.orbits, { pre, removed: tok, prevName: c.name, block: r.index });
}
function organStep(dir) {
    const st = _organSt;
    if (st.status !== 'ready') return;
    const i = organCursor(st, dir);
    if (i < 0) return;
    st.cursor = i;
    const b = _organCandAt(i);
    if (b) { b.focus(); if (typeof b.scrollIntoView === 'function') b.scrollIntoView({ block: 'nearest' }); }
    if (i >= st.items.length - 1) organMore();
    _organRenderNav();
}
function organRoll() {
    const st = _organSt;
    if (st.status !== 'ready') return;
    const x = organDice(st);
    if (!x) { _organSetNote(ORGAN_MSG.noMatch); return; }
    organAdd(x);
    const f = _organEl('organ-centre'); if (f) f.focus();
}
function _organHistRender() {
    const st = _organSt, hl = _organEl('organ-hist-list');
    hl.textContent = '';
    st.history.forEach((e, i) => {
        const li = document.createElement('li'), b = document.createElement('button');
        b.type = 'button'; b.className = 'reg-btn organ-hist-item'; b.textContent = e.display || e.name || e.orbits.join('+');
        if (i === 0) b.setAttribute('aria-current', 'true');
        b.addEventListener('click', () => { _organHistClose(false); organLoad(e.orbits, { pre: e }); const f = _organEl('organ-centre'); if (f) f.focus(); });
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
    // ← / → move the cursor over the candidates (Enter or Space on the focused candidate adds it, as a button does)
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
// load the centre and the first page of candidates. sel = the orbits of the combination (tokens, or { key } items of the bar). o: pre = the pattern already known (the centre shows at once, the grid waits),
// filterChange, removed / prevName / block (a Remove: what to say and where the focus goes)
function organLoad(sel, o) {
    o = o || {};
    const st = _organSt, gen = ++st.gen, grid = _organEl('organ-grid');
    const keepGrid = !!(grid && typeof document !== 'undefined' && grid.contains(document.activeElement)), oldCursor = st.cursor;
    _organClearTimers(); _organHideMark();
    st.status = 'loading'; st.note = ''; st.moreBusy = false;
    if (o.pre) { st.centre = o.pre; st.orbits = o.pre.orbits.slice(); organRemember(st, o.pre); }
    _organRender();
    _organWaitTimer = setTimeout(() => { _organWaitTimer = null; if (st.gen === gen && st.status === 'loading' && _organDlg) _organDlg.dataset.wait = '1'; }, ORGAN_WAIT_MS);
    _organTimeout = setTimeout(() => { _organTimeout = null; if (st.gen === gen && st.status === 'loading') _organFail(null); }, ORGAN_TIMEOUT_MS);
    _regCall('ringList', [st.spec, 'main', null, sel, 0, null, { mode: 'add', filter: Object.assign({}, st.filter) }], 'organ', res => {
        if (st.gen !== gen || !st.open) return;
        if (!res || res.tooBig || !res.ok) { _organFail(res); return; }
        _organClearTimers();
        if (_organDlg) delete _organDlg.dataset.wait;
        st.centre = res.centre; st.orbits = res.centre.orbits.slice(); organRemember(st, res.centre);
        st.items = res.items; st.total = res.total; st.totalAll = res.totalAll; st.pageCount = res.pageCount; st.pagesLoaded = 1;
        st.cursor = o.filterChange || !keepGrid ? -1 : Math.min(oldCursor, st.items.length - 1);
        st.status = 'ready'; st.error = '';
        _organRender();
        const g = _organEl('organ-grid');
        if (o.filterChange && g) g.scrollTop = 0;
        if (o.removed) _organSay(organRemoveText(o.removed, !!o.prevName && o.prevName === res.centre.name));
        else if (!st.items.length) _organSay(ORGAN_MSG.noMatch);
        if (o.first) _organSay('Form organ, ' + (res.centre.display || res.centre.file));
        if (o.removed && o.block !== undefined) { const bs = _organDlg.querySelectorAll('.organ-block'), b = bs[Math.min(o.block, bs.length - 1)]; if (b) b.focus(); }
        else if (keepGrid && st.items.length) { const b = _organCandAt(Math.max(0, st.cursor)); if (b) { st.cursor = Math.max(0, st.cursor); b.focus(); } }
        _organFillCheck();
    });
}
// the next page of candidates (the grid reached its end)
function organMore() {
    const st = _organSt;
    if (!organNeedsMore(st) || st.moreBusy) return;
    const gen = st.gen, page = st.pagesLoaded;
    st.moreBusy = true;
    _regCall('ringList', [st.spec, 'main', null, st.orbits, page, null, { mode: 'add', filter: Object.assign({}, st.filter) }], 'organM', res => {
        if (st.gen !== gen || !st.open) return;
        st.moreBusy = false;
        if (!res || !res.ok) return;
        const from = st.items.length;
        st.items = st.items.concat(res.items); st.pagesLoaded = page + 1; st.pageCount = res.pageCount;
        _organRenderGrid(from); _organRenderNav();
        _organFillCheck();
    });
}
// the grid scrolled near its end, or it is not full yet: load the next page
function _organFillCheck() {
    const g = _organEl('organ-grid'), st = _organSt;
    if (!g || !organNeedsMore(st) || st.moreBusy) return;
    if (g.scrollHeight <= g.clientHeight + 1 || g.scrollTop + g.clientHeight >= g.scrollHeight - 160) organMore();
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
    organLoad(opts.sel, { first: true });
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
if (typeof module !== 'undefined' && module.exports) module.exports = { organState, organFilter, organToggle, organFilterOn, organKey, organRemember, organRemoveCheck, organBlocks, organCursor, organNeedsMore, organNarrow, organPool, organDice, organAddText, organRemoveText, ORGAN_HISTORY_MAX, ORGAN_PAGES_MAX, ORGAN_MSG, ORGAN_CRITS };
