/*
 * The name field of the Download dialog (task 144): #export-name in #export-overlay. UI only; the state is the global exportName (core/state.js, raw text), saved in the session as
 * settings.exportName (core/session.js) and read by core/export.js (exportFileStem(): cleaned for the file system, empty = the old names world_of_forms.*; buildExportData(): `title`).
 *   - typing writes exportName and tells the autosave writer (a change of the name alone does not redraw);
 *   - a session restore (or anything else) that replaced the value shows in the field on the next UI tick (the field is not touched while it has the focus);
 *   - the placeholder shows the file name that an empty field gives, in the current language (the stem is the same in both).
 * Loaded after ui-rail.js (it needs UI.onSync); kept out of sketch.js on purpose (pinned by tests).
 */
(function () {
  const input = document.getElementById('export-name');
  if (!input || typeof exportName === 'undefined') return;
  let seen = exportName, phKey = null;
  function show() {
    if (document.activeElement !== input && input.value !== exportName) input.value = exportName;
    const l = (typeof window !== 'undefined' && window.uiI18n) ? window.uiI18n.lang : '', key = l;
    if (key !== phKey && typeof UI !== 'undefined' && UI.t) { phKey = key; input.setAttribute('placeholder', UI.t('export.name.placeholder')); }
  }
  input.addEventListener('input', function () {
    exportName = input.value; seen = exportName;
    try { if (window.sessionWriter) window.sessionWriter.markDirty(); } catch (e) { /* the next draw marks it anyway */ }
  });
  if (typeof UI !== 'undefined' && UI.onSync) UI.onSync(function () {
    if (exportName !== seen) { seen = exportName; }   // replaced from outside (a session restore): the field follows
    show();
  });
  show();
})();

/*
 * Task 263: the name of the current pattern, read-only (no state is written): { form, stem } or { reason } (lines, layers, net, symmetry, free, long). One function for the "Name aus Muster" button
 * below and for export-meta.js (the XMP title and identifier and the JSON field meta.signature of the Download dialog), so the rule exists once. Needs core/signature.js; never throws.
 */
function exportSignatureNow() {
  try {
    if (typeof sigFormFromConnections !== 'function') return { reason: 'free' };
    // a press on the dialog over a node starts a line in the sketch (mousePressed has no dialog guard, not ours to change): the unfinished line [id] is no line of the pattern
    const conns = Array.isArray(connections) ? connections.filter(c => Array.isArray(c) && c.length === 2) : [];
    if (conns.length === 0) return { reason: 'lines' };
    if (additionalLayers.length > 0) return { reason: 'layers' };
    const net = typeof netTransformNow === 'function' ? netTransformNow() : baseNetTransform;
    if (net || altNetSeed) return { reason: 'net' };
    const spec = baseGridSpecNow();
    if (!isMainGroupMode(spec.shape, symmetryMode) && !isRotationMode(spec.shape, symmetryMode)) return { reason: 'symmetry' };
    const form = sigFormFromConnections(spec, conns, symmetryMode);
    if (!form) return { reason: 'free' };
    const stem = sigStemOf(form);
    if (stem.length > 60) return { reason: 'long' };   // exportFileBase cuts at 60 characters
    return { form, stem };
  } catch (e) { return { reason: 'free' }; }
}
/*
 * Task 259 (P2): "Name aus Muster" under the name field. Reads the BASE sheet (never writes any state but exportName): the file form of the signature (core/signature.js, sigStemOf: a form that
 * ends in a bar gets the tail _x + check value so that exportFileBase keeps it) goes into the field, through the field's own input event (the autosave marks itself dirty as when typing).
 * No name is offered (aria-disabled, the reason in the title AND in the note) for: no lines, layers (Truchet lies in one), a net other than net type 1, a symmetry that is neither the whole main group
 * nor the pure rotation, a free endpoint or a line off the lattice, a stem over 60 characters (exportFileBase cuts there). The note also says when a field that looks like a file form differs
 * from the current name (a hint only; nothing is changed).
 */
(function () {
  const input = document.getElementById('export-name'), btn = document.getElementById('export-name-from-pattern'), note = document.getElementById('export-signature-note'), overlay = document.getElementById('export-overlay');
  const explain = document.getElementById('export-signature-explain'), more = document.getElementById('export-signature-more');   // task 291 (both optional)
  if (!input || !btn || !note || typeof exportName === 'undefined' || typeof sigFormFromConnections !== 'function') return;
  const WHY = { lines: 'export.sig.no.lines', layers: 'export.sig.no.layers', net: 'export.sig.no.net', symmetry: 'export.sig.no.symmetry', free: 'export.sig.no.free', long: 'export.sig.no.long' };
  const tr = (key, params) => (typeof UI !== 'undefined' && UI.t ? UI.t(key, params) : key);
  const current = exportSignatureNow;
  let shown = null, last = null;
  function render() {
    const c = current(), lang = (typeof window !== 'undefined' && window.uiI18n) ? window.uiI18n.lang : '';
    const key = lang + '|' + exportName + '|' + (c.stem || c.reason);
    last = c;
    if (key === shown) return;
    shown = key;
    const lines = [], facts = [], locked = !c.stem;
    // task 291: the success lines (display name, file name, scope) go into the explanation behind the "?"; the note keeps the reason of a locked button and the stale hint
    if (c.stem) { facts.push(tr('export.sig.display', { name: c.form.display })); facts.push(tr('export.sig.file', { name: c.stem })); facts.push(tr('export.sig.scope')); }
    else lines.push(tr(WHY[c.reason]));
    const field = typeof exportName === 'string' ? exportName : '', looksLikeForm = field !== '' && typeof window.formGate === 'function' && window.formGate(field) && sigParseFile(field).ok;   // task 299: the studio limit BEFORE the parser (order 99 does not come back); no gate = no file form
    if (looksLikeForm && field !== c.stem) lines.push(tr('export.sig.stale'));
    const text = lines.join('\n');
    if (note.textContent !== text) note.textContent = text;
    const state = locked ? 'locked' : 'ok';
    if (note.getAttribute('data-state') !== state) note.setAttribute('data-state', state);   // task 291: CSS hides the "?" while locked
    if (explain) {
      const ft = facts.join('\n');
      if (explain.textContent !== ft) explain.textContent = ft;
      if (locked && !explain.hasAttribute('hidden')) { explain.setAttribute('hidden', ''); if (more) more.setAttribute('aria-expanded', 'false'); }   // nothing left to explain: fold it
    }
    if (btn.getAttribute('aria-disabled') !== String(locked)) btn.setAttribute('aria-disabled', String(locked));
    if (locked) btn.setAttribute('title', tr(WHY[c.reason])); else btn.removeAttribute('title');
  }
  btn.addEventListener('click', function () {
    render();
    const c = last || current();
    if (!c.stem) return;
    input.value = c.stem;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    shown = null; render();
  });
  input.addEventListener('input', function () { shown = null; render(); });
  if (typeof UI !== 'undefined' && UI.onSync) UI.onSync(function () { if (!overlay || !overlay.classList.contains('hidden')) render(); });
  if (overlay) new MutationObserver(function () { if (!overlay.classList.contains('hidden')) { shown = null; render(); } }).observe(overlay, { attributes: true, attributeFilter: ['class'] });
  render();
})();

/*
 * Task 290: the tabs "Bild | Animation" of the Download dialog (#export-tabs, #export-panel-image, #export-panel-anim). UI only.
 *   - The tabs exist only while #export-anim is not hidden (sketch.js alone sets that; here it is only READ and observed) and the mode is not Einfach; otherwise the bar is hidden and the dialog shows the image panel as before.
 *   - The shown tab is derived: no animation -> image; an animation export running (animExportUi.running, read only) -> animation; else the tab the person chose last. The choice is kept in this page only (a variable:
 *     not in the session, not in localStorage), and the first one is the image tab.
 *   - While the export runs the tab Bild is aria-disabled with a reason (UI.setDisabled). If the animation goes away while the focus is in its panel, the focus moves to the tab Bild (or, with no bar, to PNG).
 *   - Keys: left / right arrow, Home, End move and select (automatic activation); one tab stop: only the shown tab has tabindex 0.
 */
(function () {
  const g = (id) => document.getElementById(id);
  const overlay = g('export-overlay'), bar = g('export-tabs'), tImg = g('export-tab-image'), tAnim = g('export-tab-anim'), pImg = g('export-panel-image'), pAnim = g('export-panel-anim'), anim = g('export-anim'), run = g('export-anim-run');
  if (!overlay || !bar || !tImg || !tAnim || !pImg || !pAnim || !anim) return;
  const tr = (key) => (typeof UI !== 'undefined' && UI.t ? UI.t(key) : key);
  let chosen = 'image';   // the last tab a person chose: this page only
  function running() { try { return typeof animExportUi !== 'undefined' && !!animExportUi.running; } catch (e) { return false; } }
  function available() { return !anim.hidden && document.documentElement.getAttribute('data-mode') !== 'simple'; }
  function render() {
    const avail = available(), busy = avail && running();
    const shown = !avail ? 'image' : (busy ? 'anim' : chosen);
    const hadFocusInAnim = pAnim.contains(document.activeElement);
    if (bar.hidden === avail) bar.hidden = !avail;
    tImg.setAttribute('aria-selected', String(shown === 'image')); tImg.setAttribute('tabindex', shown === 'image' ? '0' : '-1');
    tAnim.setAttribute('aria-selected', String(shown === 'anim')); tAnim.setAttribute('tabindex', shown === 'anim' ? '0' : '-1');
    if (pImg.hidden !== (shown !== 'image')) pImg.hidden = shown !== 'image';
    if (pAnim.hidden !== (shown !== 'anim')) pAnim.hidden = shown !== 'anim';
    if (typeof UI !== 'undefined' && UI.setDisabled) UI.setDisabled(tImg, busy ? tr('export.tab.busy') : '');
    else if (busy) tImg.setAttribute('aria-disabled', 'true'); else tImg.removeAttribute('aria-disabled');
    if (hadFocusInAnim && shown === 'image') { const t = bar.hidden ? g('export-png') : tImg; if (t && t.focus) t.focus(); }
  }
  function choose(which, focus) {
    if (which === 'image' && tImg.getAttribute('aria-disabled') === 'true') return;   // the export keeps the animation tab
    if (!available()) return;
    chosen = which; render();
    if (focus) (which === 'image' ? tImg : tAnim).focus();
  }
  tImg.addEventListener('click', function () { choose('image', false); });
  tAnim.addEventListener('click', function () { choose('anim', false); });
  bar.addEventListener('keydown', function (e) {
    const k = e.key;
    if (k !== 'ArrowLeft' && k !== 'ArrowRight' && k !== 'Home' && k !== 'End') return;
    e.preventDefault();
    const cur = tAnim.getAttribute('aria-selected') === 'true' ? 'anim' : 'image';
    const next = k === 'Home' ? 'image' : (k === 'End' ? 'anim' : (cur === 'image' ? 'anim' : 'image'));
    choose(next, true);
  });
  if (typeof MutationObserver !== 'undefined') {
    const mo = new MutationObserver(render);
    mo.observe(overlay, { attributes: true, attributeFilter: ['class'] });
    mo.observe(anim, { attributes: true, attributeFilter: ['hidden'] });   // read only: sketch.js owns it
    if (run) mo.observe(run, { attributes: true, attributeFilter: ['hidden'] });   // the export starts / ends (sketch.js lock())
  }
  document.addEventListener('modechange', render);
  if (typeof UI !== 'undefined' && UI.onSync) UI.onSync(render);
  render();
})();

/*
 * Task 291: the "?" buttons of the Download dialog (.export-more, aria-controls = the explanation): a click, Enter or Space toggles `hidden` of the explanation and aria-expanded; the focus stays on the button.
 * No key handler of its own: Escape is the dialog's (UI.dialog) and closes the whole dialog, there is no second step.
 * The dialog title and the label of the dialog: UI.dialog (ui.js) reads aria-label once from the title; here it follows the text after a language change (event langchange) and at load.
 */
(function () {
  const overlay = document.getElementById('export-overlay');
  if (!overlay || typeof overlay.querySelectorAll !== 'function') return;
  Array.prototype.forEach.call(overlay.querySelectorAll('.export-more'), function (b) {
    b.addEventListener('click', function () {
      const target = document.getElementById(b.getAttribute('aria-controls') || '');
      if (!target) return;
      const open = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', String(open));
      if (open) target.removeAttribute('hidden'); else target.setAttribute('hidden', '');
    });
  });
  const heading = overlay.querySelector('strong');
  function label() {
    if (!heading) return;
    const t = heading.textContent.replace(/[:\u2026]+$/, '').trim();
    if (t && overlay.getAttribute('aria-label') !== t) overlay.setAttribute('aria-label', t);
  }
  if (typeof document.addEventListener === 'function') document.addEventListener('langchange', label);
  label();
})();
