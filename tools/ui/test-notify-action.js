// task 283 (P3d-2): UI.notify gets an additive option action: { label, onClick }. The REAL ui.js in a fake DOM (the El class and build() are those of test-notices.js, plus insertBefore).
//   1. the action: ONE text button between the text and the close button, label through textContent; a press closes the notice, then calls onClick; a bad action is ignored; update in place; removal
//   2. the existing calls stay exactly as they were: no button, same children, at most two visible, the phone layout one, close button, focus return, Escape, press outside
//   node tools/ui/test-notify-action.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..', '..');
const UI_SRC = fs.readFileSync(path.join(ROOT, 'ui.js'), 'utf8'), CSS = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
let failures = 0, checks = 0;
const check = (name, ok, detail) => { checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); };
const J = x => JSON.stringify(x);
const x = n => 'x'.repeat(n);
class El {
    constructor(tag) { this.tagName = tag.toUpperCase(); this.children = []; this.parent = null; this._a = {}; this.dataset = {}; this.handlers = {}; this._c = new Set(); this.style = {}; this.hidden = false; this._text = ''; this.id = ''; }
    set className(v) { this._c = new Set(String(v).split(/\s+/).filter(Boolean)); } get className() { return [...this._c].join(' '); }
    get classList() { const s = this._c; return { add: c => s.add(c), remove: c => s.delete(c), contains: c => s.has(c), toggle: (c, on) => { const w = on === undefined ? !s.has(c) : !!on; if (w) s.add(c); else s.delete(c); return w; } }; }
    setAttribute(k, v) { this._a[k] = String(v); } getAttribute(k) { return k in this._a ? this._a[k] : null; } removeAttribute(k) { delete this._a[k]; } hasAttribute(k) { return k in this._a; }
    addEventListener(t, fn) { (this.handlers[t] = this.handlers[t] || []).push(fn); }
    insertBefore(c, ref) { c.parent = this; const i = ref ? this.children.indexOf(ref) : -1; if (i < 0) this.children.push(c); else this.children.splice(i, 0, c); return c; }
    appendChild(c) { c.parent = this; this.children.push(c); return c; }
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); c.parent = null; if (this.ownerDoc && this.ownerDoc.activeElement && c.contains(this.ownerDoc.activeElement)) this.ownerDoc.activeElement = null; return c; }   // a removed focused element drops the focus (to the body), like a browser
    get parentNode() { return this.parent; }
    get isConnected() { let e = this; while (e.parent) e = e.parent; return e === this.ownerDoc.root; }
    set textContent(v) { this._text = String(v); this.children.forEach(c => { c.parent = null; }); this.children = []; } get textContent() { return this._text + this.children.map(c => c.textContent).join(''); }
    set innerHTML(v) { this._html = String(v); this.children = []; } get innerHTML() { return this._html; }
    contains(n) { for (let e = n; e; e = e.parent) if (e === this) return true; return false; }
    closest(sel) { for (let e = this; e; e = e.parent) if (sel.startsWith('.') && e._c.has(sel.slice(1))) return e; return null; }
    focus() { this.focusCount = (this.focusCount || 0) + 1; this.ownerDoc.activeElement = this; this.dispatch('focusin', {}, true); if (this.ownerDoc.fireDoc) this.ownerDoc.fireDoc('focusin', { target: this }); }
    dispatch(type, ev, bubble) { const e = Object.assign({ type, target: this, stopPropagation() { }, preventDefault() { }, detail: 1 }, ev || {}); for (let n = this; n; n = bubble === false ? null : n.parent) { (n.handlers[type] || []).forEach(h => { e.currentTarget = n; h(e); }); if (type === 'pointerenter' || type === 'pointerleave') break; } return e; }
}
function build(o) {
    o = o || {};
    o.state = o.state || { phone: !!o.phone };   // state.phone: html.ph is on (the test may flip it between two calls)
    const byId = {}, docH = {}, timers = [], clock = { t: 0, id: 0 };
    const doc = { activeElement: null, visibilityState: 'visible', documentElement: { classList: { contains: c => !!o.state.phone && c === 'ph' } }, body: null, legacy: [], createElement: tag => { const e = new El(tag); e.ownerDoc = doc; return e; }, getElementById: id => byId[id] || null,
        addEventListener(t, fn) { (docH[t] = docH[t] || []).push(fn); }, querySelector: () => null, querySelectorAll(sel) { return /\.toast/.test(sel) ? doc.legacy.filter(n => !n.hidden) : []; } };
    doc.root = doc.createElement('div'); doc.fireDoc = (type, ev) => { (docH[type] || []).forEach(h => h(Object.assign({ type, preventDefault() { }, stopPropagation() { } }, ev))); };
    const host = o.noHost ? null : doc.createElement('div'); if (host) { host.id = 'ui-notices'; host.className = 'notices'; byId['ui-notices'] = host; doc.root.appendChild(host); }
    const outside = tag => { const el = doc.createElement(tag || 'input'); doc.root.appendChild(el); return el; };   // an element outside the container, in the document
    const ctx = vm.createContext({ document: doc, console, MutationObserver: class { observe() { } }, performance: { now: () => clock.t },
        setTimeout: (fn, ms) => { const id = ++clock.id; timers.push({ id, fn, at: clock.t + (ms || 0), ms: ms || 0 }); return id; },
        clearTimeout: id => { const i = timers.findIndex(t => t.id === id); if (i >= 0) timers.splice(i, 1); } });
    ctx.window = ctx; ctx.matchMedia = q => ({ matches: !!o.state.phone && /max-width: 767px/.test(q) }); ctx.addEventListener = () => { };
    vm.runInContext(UI_SRC, ctx, { filename: 'ui.js' });
    const advance = ms => { const end = clock.t + ms; for (;;) { const due = timers.filter(t => t.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0]; if (!due) break; clock.t = due.at; timers.splice(timers.indexOf(due), 1); due.fn(); } clock.t = end; };
    const fire = (type, ev) => { const e = Object.assign({ type, target: ev && ev.target || null, preventDefault() { }, stopPropagation() { }, key: undefined }, ev || {}); (docH[type] || []).forEach(h => h(e)); return e; };
    const texts = () => (host ? host.children.map(n => n.children[0].textContent) : []);
    const legacy = (hidden) => { const n = doc.createElement('div'); n.className = 'limit-note toast'; n.hidden = !!hidden; doc.legacy.push(n); return n; };
    return { UI: ctx.UI, ctx, doc, host, timers, advance, fire, texts, legacy, clock, docH, outside, state: o.state };
}

{
    let e = build(), calls = [];
    const n = e.UI.notify('Sitzung geladen.', { key: 'k', kind: 'info', sticky: true, action: { label: 'Rückgängig', onClick: () => calls.push(1) } });
    const kids = n.children;
    check('a notice with an action: text, the action button, the close button (a sticky one has it) - in that order', kids.length === 3 && kids[0].className === 'notice-text' && kids[1].tagName === 'BUTTON' && kids[1].className === 'notice-action' && kids[2].className.includes('notice-close'), kids.map(k => k.className).join(' | '));
    check('the button is a <button type="button">, its label is the text (textContent, not HTML)', kids[1].type === 'button' && kids[1].textContent === 'Rückgängig' && kids[1]._html === undefined);
    kids[1].dispatch('click');
    check('a press closes the notice first and calls onClick once', e.host.children.length === 0 && calls.length === 1);
    e = build(); calls = [];
    const h = e.UI.notify('x', { action: { label: '<b>Undo</b>', onClick: () => { throw new Error('boom'); } } });
    check('a label with markup stays text; a throwing onClick does not escape the press', h.children[1].textContent === '<b>Undo</b>' && (() => { try { h.children[1].dispatch('click'); return true; } catch (er) { return false; } })() && e.host.children.length === 0);
    e = build();
    for (const bad of [{ label: '', onClick() { } }, { label: 'a' }, { onClick() { } }, 'x', 5, null, { label: 3, onClick() { } }]) e.UI.notify('t', { action: bad });
    check('a malformed action (no label, no function, not an object) adds no button', e.host.children.every(c => c.children.length === 1));
    e = build();
    e.UI.notify('first', { key: 'u', action: { label: 'A', onClick() { } } });
    e.UI.notify('second', { key: 'u', action: { label: 'B', onClick: () => calls.push('B') } });
    check('a keyed notice updated in place gets the new label and the new action (one button, one notice)', e.host.children.length === 1 && e.host.children[0].children.filter(c => c.tagName === 'BUTTON').length === 1 && e.host.children[0].children[1].textContent === 'B' && (e.host.children[0].children[1].dispatch('click'), calls.join() === 'B'));
    e = build();
    e.UI.notify('first', { key: 'v', action: { label: 'A', onClick() { } } }); e.UI.notify('plain', { key: 'v' });
    check('updated without an action: the button is gone again', e.host.children[0].children.every(c => c.tagName !== 'BUTTON'));
    e = build();
    const act = e.UI.notify('short', { action: { label: 'Go', onClick() { } } });
    e.advance(3999); const still = e.host.children.length; e.advance(1);
    check('without sticky a notice with an action still expires by the usual rule (4000 ms for a short text)', still === 1 && e.host.children.length === 0);
    e = build();
    e.UI.notify('keep', { sticky: true, action: { label: 'Go', onClick() { } } }); e.fire('pointerdown', { target: e.outside('div') }); e.advance(60000);
    check('a sticky notice with an action survives a press outside and any time', e.host.children.length === 1);
    e = build(); const live = e.UI.notify('keep', { sticky: true, action: { label: 'Go', onClick() { } } });
    e.fire('mousedown', { target: live.children[1], stopPropagation() { calls.push('stop'); } });
    check('a mousedown on the action is stopped before p5 sees it (the notice sits over the canvas on a phone)', calls.includes('stop'));
}
// ---- the existing calls ----
{
    let e = build({ phone: false });
    const a = e.UI.notify('plain'), b = e.UI.notify(x(80)), c = e.UI.notify('third');
    check('existing calls: no button anywhere; the 80-character one has text + close only, the short one text only', [a, b, c].every(n => n.children.every(k => k.tagName !== 'BUTTON' || k.className.includes('notice-close'))) && b.children.length === 2 && c.children.length === 1);
    check('existing calls: at most two visible (the third replaces the oldest)', J(e.texts()) === J([x(80), 'third']));
    e = build({ phone: true }); e.UI.notify('one'); e.UI.notify('two');
    check('existing calls: the phone layout shows one', J(e.texts()) === J(['two']));
    e = build(); const lng = e.UI.notify(x(80)); e.outside('input').focus(); lng.children[1].focus(); lng.children[1].dispatch('click');
    check('existing calls: the close button closes, Escape closes the newest, a press outside closes a non-sticky one', e.host.children.length === 0 && (e.UI.notify('a'), e.fire('keydown', { key: 'Escape' }), e.host.children.length === 0) && (e.UI.notify('b'), e.fire('pointerdown', { target: e.outside('div') }), e.host.children.length === 0));
    e = build(); const k1 = e.UI.notify('keyed', { key: 'q' }); e.UI.notify('keyed2', { key: 'q' });
    check('existing calls: keyed update in place and the skip after it left are unchanged', e.host.children.length === 1 && e.texts()[0] === 'keyed2' && (e.UI.notifyClear('q'), e.UI.notify('again', { key: 'q' }) !== null));
}
{
    const css = CSS, i = css.indexOf('.notice .notice-action');
    check('style.css: the rule of the action exists, carries no html.ph and sits with the notices (before the Netz row)', i > 0 && i < css.indexOf('UI rework 4c: Netz row') && !/html\.ph[^{]*notice-action/.test(css));
    check('ui.js: the header documents the option; the label goes in through textContent only', /action: \{ label, onClick \}/.test(UI_SRC) && /n\.actionBtn\.textContent = action\.label/.test(UI_SRC) && !/actionBtn\.innerHTML/.test(UI_SRC));
}
console.log(`\n${checks - failures}/${checks} passed`);
process.exit(failures ? 1 : 0);
