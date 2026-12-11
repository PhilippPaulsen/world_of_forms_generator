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
    const lines = [], locked = !c.stem;
    if (c.stem) { lines.push(tr('export.sig.display', { name: c.form.display })); lines.push(tr('export.sig.file', { name: c.stem })); lines.push(tr('export.sig.scope')); }
    else lines.push(tr(WHY[c.reason]));
    const field = typeof exportName === 'string' ? exportName : '', looksLikeForm = field !== '' && sigParseFile(field).ok;
    if (looksLikeForm && field !== c.stem) lines.push(tr('export.sig.stale'));
    const text = lines.join('\n');
    if (note.textContent !== text) note.textContent = text;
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
