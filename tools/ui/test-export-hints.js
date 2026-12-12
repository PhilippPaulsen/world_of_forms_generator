/*
 * tools/ui/test-export-hints.js - task 291: the "?" explanations of the Download dialog, the translated title / Close, the animation block's name.
 *   1. markup, ARIA, keys (de/en), CSS (no html.ph, no <details>);  2. the "?" buttons driven by the REAL ui-export.js in a stub DOM: open / close, aria-expanded, the focus stays, no key handler (Escape stays the dialog's),
 *   the dialog's aria-label follows the language
 *   node tools/ui/test-export-hints.js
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
const html = read('index.html'), css = read('style.css').replace(/\/\*[\s\S]*?\*\//g, ''), src = read('ui-export.js');
const tag = (re) => (re.exec(html) || [''])[0];

console.log('== 1. markup, keys, CSS ==');
{
    const ov = html.slice(html.indexOf('id="export-overlay"'), html.indexOf('id="close-export"') + 120);
    for (const [id, ctl, key, de] of [['export-session-more', 'export-session-explain', 'export.session.more', 'Mehr zur Sitzung im PNG'], ['export-signature-more', 'export-signature-explain', 'export.sig.more', 'Mehr zum Namen aus Muster']]) {
        const b = tag(new RegExp('<button[^>]*id="' + id + '"[^>]*>')), ex = tag(new RegExp('<[a-z]+[^>]*id="' + ctl + '"[^>]*>'));
        check(id + ': type=button, class export-more, aria-expanded="false", aria-controls ' + ctl + ', title and aria-label the same text, data-i18n-label ' + key, /type="button"/.test(b) && /class="export-more"/.test(b) && /aria-expanded="false"/.test(b) && b.includes('aria-controls="' + ctl + '"') && b.includes('title="' + de + '"') && b.includes('aria-label="' + de + '"') && b.includes('data-i18n-label="' + key + '"'));
        check(ctl + ' exists once and is hidden at the start', (html.match(new RegExp('id="' + ctl + '"', 'g')) || []).length === 1 && /\shidden[\s>]/.test(ex));
        check('key ' + key + ' in de and en, the German equals the markup', !!dict[key] && dict[key].de === de && !!dict[key].en);
    }
    check('the session hint text is now the explanation (key export.session.note, no own line any more), the visible note #export-session-note stays an aria-live region', /id="export-session-explain" class="export-session-hint" hidden data-i18n="export\.session\.note"/.test(html) && /<p id="export-session-note" class="export-session-note" aria-live="polite"><\/p>/.test(html));
    check('the "?" of the session sits in the switch row, after the label', /<p class="export-meta-row export-session-row"><label for="export-session">[\s\S]*?<\/label>\s*<button type="button" id="export-session-more"/.test(html));
    check('the stable ids exist once each', ['export-name-from-pattern', 'export-signature-note', 'export-session', 'export-session-note', 'export-meta'].every(i => (html.match(new RegExp('id="' + i + '"', 'g')) || []).length === 1));
    check('no <details> or <summary> in the dialog', !/<details|<summary/.test(ov));
    check('title and Close carry the keys export.title / export.close, German as authored; de and en exist', /<strong data-i18n="export\.title">Exportieren als…<\/strong>/.test(html) && /id="close-export" data-i18n="export\.close">Schließen</.test(html) && dict['export.title'].de === 'Exportieren als…' && dict['export.title'].en === 'Export as…' && dict['export.close'].de === 'Schließen' && dict['export.close'].en === 'Close');
    const anim = tag(/<div id="export-anim"[^>]*>/), title = tag(/<p id="export-anim-title"[^>]*>/);
    check('#export-anim keeps its name: role="group", aria-labelledby the title; the title element and the key export.anim.title stay', /role="group"/.test(anim) && /aria-labelledby="export-anim-title"/.test(anim) && /data-i18n="export\.anim\.title"/.test(title) && !!dict['export.anim.title']);
    check('CSS: the animation title is not displayed (display: none), the "?" is 44 px, the session row is a flex row; none of it names html.ph', /\.export-anim-title \{ display: none; \}/.test(css) && /\.export-more \{[^}]*min-width: 44px; min-height: 44px/.test(css) && /\.export-session-row \{ display: flex/.test(css) && !/html\.ph[^{]*export-(more|session|anim-title)/.test(css));
    check('the CSS rules of 291 sit above the phone block', css.indexOf('.export-more') > 0 && css.indexOf('.export-more') < css.indexOf('html.ph'));
}

console.log('\n== 2. the "?" buttons, driven by the real ui-export.js ==');
function makeEl(id, attrs0) {
    const attrs = Object.assign({}, attrs0), handlers = {};
    return { id, textContent: '', _focus: 0, getAttribute(k) { return k in attrs ? attrs[k] : null; }, setAttribute(k, v) { attrs[k] = String(v); }, removeAttribute(k) { delete attrs[k]; }, hasAttribute(k) { return k in attrs; },
        addEventListener(t, f) { (handlers[t] = handlers[t] || []).push(f); }, fire(t, ev) { (handlers[t] || []).forEach(f => f(ev || {})); }, handlers, focus() { env.active = this; }, _attrs: attrs };
}
const env = { active: null };
function build() {
    const mb = makeEl('export-session-more', { 'aria-expanded': 'false', 'aria-controls': 'export-session-explain' }), sb = makeEl('export-signature-more', { 'aria-expanded': 'false', 'aria-controls': 'export-signature-explain' });
    const ex1 = makeEl('export-session-explain', { hidden: '' }), ex2 = makeEl('export-signature-explain', { hidden: '' });
    const heading = makeEl('h'); heading.textContent = 'Exportieren als…';
    const overlay = makeEl('export-overlay'); overlay.querySelectorAll = sel => (sel === '.export-more' ? [mb, sb] : []); overlay.querySelector = sel => (sel === 'strong' ? heading : null);
    const els = { 'export-overlay': overlay, 'export-session-more': mb, 'export-signature-more': sb, 'export-session-explain': ex1, 'export-signature-explain': ex2 }, docH = {};
    const doc = { getElementById: i => els[i] || null, addEventListener(t, f) { (docH[t] = docH[t] || []).push(f); }, documentElement: { getAttribute() { return 'advanced'; } } };
    const ctx = { document: doc, window: {}, console };
    vm.createContext(ctx); vm.runInContext(src, ctx);
    return { mb, sb, ex1, ex2, heading, overlay, fire: t => (docH[t] || []).forEach(f => f({})) };
}
{
    const w = build();
    check('start: both explanations hidden, both buttons aria-expanded="false"', w.ex1.hasAttribute('hidden') && w.ex2.hasAttribute('hidden') && w.mb.getAttribute('aria-expanded') === 'false' && w.sb.getAttribute('aria-expanded') === 'false');
    w.mb.focus(); w.mb.fire('click');
    check('a click opens the session explanation (hidden removed, aria-expanded="true"); the focus stays on the "?"; the other one is untouched', !w.ex1.hasAttribute('hidden') && w.mb.getAttribute('aria-expanded') === 'true' && env.active === w.mb && w.ex2.hasAttribute('hidden') && w.sb.getAttribute('aria-expanded') === 'false');
    w.mb.fire('click');
    check('a second click folds it again', w.ex1.hasAttribute('hidden') && w.mb.getAttribute('aria-expanded') === 'false' && env.active === w.mb);
    w.sb.focus(); w.sb.fire('click');
    check('the signature "?" opens its own explanation', !w.ex2.hasAttribute('hidden') && w.sb.getAttribute('aria-expanded') === 'true' && env.active === w.sb);
    check('the "?" buttons have no key handler of their own (Enter and Space are the native click; Escape reaches UI.dialog and closes the dialog): only click listeners', Object.keys(w.mb.handlers).join() === 'click' && Object.keys(w.sb.handlers).join() === 'click');
    check('the source of the hints holds no Escape handling', !/Escape/.test(src.slice(src.lastIndexOf('/*', src.indexOf('Task 291: the "?" buttons'))).replace(/\/\*[\s\S]*?\*\//g, '')));
    check('start: the dialog aria-label is the title without the ellipsis', w.overlay.getAttribute('aria-label') === 'Exportieren als');
    w.heading.textContent = 'Export as…'; w.fire('langchange');
    check('after a language change the aria-label follows the title (event langchange)', w.overlay.getAttribute('aria-label') === 'Export as');
}
console.log(`\n${checks - failures}/${checks} checks passed`);
console.log(failures === 0 ? 'PASS' : 'FAIL');
process.exit(failures === 0 ? 0 : 1);
