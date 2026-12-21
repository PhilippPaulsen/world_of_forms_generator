/*
 * ui-open-file.js - task 283 (P3d-2): open a session from a PNG (the writer is export-meta.js, the reader ui-session-open.js, plan 268). Surface only: it reads no p5 object and writes no global itself.
 * Every global it touches goes through the public functions of core/session*.js: collectSessionState, buildSessionSnapshot, serializeSession, parseSession, planSessionRestore, applySessionSnapshot.
 *
 * THREE ENTRANCES, ONE FUNCTION (openFile): the button "Datei wählen" of the Öffnen dialog (task 329: #btn-open in the rail, Form tab, both views, opens #open-overlay; the hidden #open-session-input lives in it),
 * a drop anywhere on the document (only when dataTransfer.types holds "Files"; always preventDefault, or the browser would replace the page by the picture; the hint is the class
 * .open-drop-target on #canvas-container alone) and a paste on the document (only when clipboardData.files holds a PNG, the target is no field and no dialog is open; text: task 295, below). Drop and paste work
 * in both modes; the button of the rail is in both views too (task 329). One load at a time (busy), also while the question is open.
 *
 * ORDER (nothing about the work changes before the last step; every failure is a message and the end):
 *   size (file.size) -> bytes -> sessionOpenRead -> planSessionRestore -> the old state as TEXT (undo) -> the question (timelineConfirm, always) -> on "Laden": the download dialog closes, the
 *   snapshot's settings.uiMode and settings.exportName become the person's own (the snapshot is the validated COPY, never the parsed object), planSessionRestore again, applySessionSnapshot with an
 *   onFailure that only warns (the startup path files the autosave session in the quarantine: never here), resyncFailed -> the writer flushes and the page loads once more (as the startup path does).
 * Task 286 (P3d-3): r.view (the position of ui-session-open.js) is set after a successful apply only: timeline.elapsedMs, stopped, then the hooks timeline() and finish(); an undo (applyText) passes no view, so it
 * comes back at the start of the timeline (the text snapshot holds no clock).
 * UNDO: one step, in memory, lost by a reload (deliberately: no second sessionStorage key). The notice "Sitzung geladen." carries the action "Rückgängig"; if the work differs from what the load
 * produced (compared as session text with uiMode, name and savedAt left out) a second question asks first. No keyboard shortcut (Strg/Cmd+Z means #btn-undo, the last line).
 * Messages: keys open.* of ui-i18n.js, kind "error", textContent only (UI.notify), never the file name, never a detail of the file; the details go to console.warn.
 * window.sessionOpenFile = { open(file), undo(), canUndo(), busy() } is the seam of the tests and of the browser check.
 *
 * Task 329: the Öffnen dialog also takes a FORM NAME in its field (Enter or "Laden"): the same gate and the same texts as a pasted name (pasteFormCandidate -> pasteForm); a text without the form head is
 * form.err.syntax; a failure is a line in the dialog (role=alert) and the notice, a success closes the dialog. The button "Paste Pattern" is gone from index.html (its handler in sketch.js stays, unused: select() finds nothing).
 *
 * Task 295 (P3e-1): the SAME paste listener also takes a FORM NAME (core/signature.js, the file form "3q1_4s_21a_32g") as text and puts it on a NEW LAYER (plan 294).
 * GATE (pasteFormCandidate): trim, at most 512 characters, at most ONE ending .png / .json / .svg cut off, then the head /^([1-9]\d{0,2})([dqs])([12])_([346])([sr])_/; a text that does not pass is ignored
 * without preventDefault (ordinary pasting stays untouched); the field, the open dialog and the busy lock are left alone as for the PNG. From the gate on every failure is a message (keys form.err.*).
 * Task 299: window.formGate(text) = head + studio limit, no parsing; the name field of the Download dialog (ui-export.js) asks it before sigParseFile.
 * STUDIO LIMIT BEFORE THE PARSER: validateGridSpec(spec, { enforceMax: true }) runs BEFORE sigParseFile (core/signature.js lets the order go up to 399: "99q1_4s_21a" would freeze the tab).
 * Resolution: sigParseFile -> (main form: parseTransportV2; pure rotation form (...r_...), task 296: symmetryMode 'rotation6' and the pairs of sigParseFile itself) -> applyCatalogPatternToNewLayer (sketch.js, called only) -> layerApi.select(activeLayer), updateCrossLayerStatus(), updatePatternNameStatus(),
 * the sequence of the button "Paste Pattern"; no layer field is written from here. Task 296 (P3e-2): window.formPaste.tryText(text) is the entrance of the button "Paste Pattern" (sketch.js): true = handled as a form (also with an error message), false = anything else.
 * UNDO: NOTE_KEY 'paste-form' (apart from 'open-session'); the object of the layer and a print of its pairs are kept; the layer is found again by indexOf. Unchanged and no timeline keyframe: removed at once;
 * changed or a keyframe: the question (timelineConfirm); already gone: the action disappears. window.formPaste = { tryText(text), paste(text), undo(), canUndo() } is the seam of the tests.
 */
(function (root) {
    'use strict';
    if (typeof document === 'undefined' || !root.UI || typeof root.UI.notify !== 'function') return;
    const UI = root.UI;
    const NOTE_KEY = 'open-session';
    const ERR = {   // the code of ui-session-open.js / planSessionRestore / applySessionSnapshot -> the key of its text
        'file-too-large': 'open.err.fileTooLarge', 'json-file': 'open.err.jsonFile', 'not-png': 'open.err.notPng', 'chunk-corrupt': 'open.err.chunkCorrupt', 'no-session': 'open.err.noSession',
        'session-too-large': 'open.err.sessionTooLarge', 'no-inflate': 'open.err.noInflate', 'invalid': 'open.err.invalid', 'error': 'open.err.error',
        'grid-mismatch': 'open.err.gridMismatch', 'canvas-mismatch': 'open.err.canvasMismatch', 'plan-error': 'open.err.planError', 'apply-failed': 'open.err.applyFailed',
    };
    let busy = false;
    let undoStore = null;   // { undoText, loadedKey }: ONE step

    function t(key, params) { return UI.t(key, params); }
    function warn(msg) { try { console.warn('[session] load from image: ' + msg); } catch (e) { /* no console */ } }
    function haveCore() {
        return typeof sessionOpenRead === 'function' && typeof sessionOpenSizeOk === 'function' && typeof planSessionRestore === 'function' && typeof applySessionSnapshot === 'function'
            && typeof collectSessionState === 'function' && typeof buildSessionSnapshot === 'function' && typeof serializeSession === 'function' && typeof parseSession === 'function';
    }
    function liveCanvas() { return { canvasW: typeof canvasW !== 'undefined' ? canvasW : undefined, canvasH: typeof canvasH !== 'undefined' ? canvasH : undefined }; }

    // ---- messages --------------------------------------------------------------------------------------------------------------------------------
    function messageFor(code, info) {
        if (code === 'foreign-schema') {
            let which = 'other';
            const found = info && typeof info.foundSchema === 'number' ? info.foundSchema : null;
            const mine = info && info.parseCode === 'trail-key-version' ? (typeof SESSION_TRAIL_KEY_VERSION === 'number' ? SESSION_TRAIL_KEY_VERSION : null) : (typeof SESSION_SCHEMA_VERSION === 'number' ? SESSION_SCHEMA_VERSION : null);
            if (found !== null && mine !== null && found !== mine) which = found > mine ? 'newer' : 'older';
            return t('open.err.foreignSchema.' + which);
        }
        return t(ERR[code] || ERR.error);
    }
    function fail(code, info, action) {
        warn(code + (info && typeof info.detail === 'string' ? ': ' + info.detail : ''));
        UI.notify(messageFor(code, info), { kind: 'error', sticky: !!action, action: action });
        return { ok: false, code: code };
    }

    // ---- the work as text ------------------------------------------------------------------------------------------------------------------------
    // neutral = the comparison form: no uiMode, no name, no savedAt (the person's own, kept on a load and on an undo). null = it could not be written.
    function snapshotText(neutral) {
        try {
            const st = collectSessionState(root.symmetryUi, { buildSizes: true });
            if (neutral) { st.uiMode = 'advanced'; st.exportName = ''; }
            const ser = serializeSession(buildSessionSnapshot(st, neutral ? 0 : Date.now()));
            return ser.ok ? ser.text : null;
        } catch (e) { return null; }
    }
    function restorable(text) {   // the same check the writer makes: a text that cannot be read back again is no undo
        try {
            const p = parseSession(text);
            if (!p.ok) return false;
            return planSessionRestore(p.snapshot, liveCanvas()).ok === true;
        } catch (e) { return false; }
    }

    // ---- applying --------------------------------------------------------------------------------------------------------------------------------
    function closeDownloadDialogs() {
        const o = document.getElementById('export-overlay');
        if (o && o.classList && !o.classList.contains('hidden')) o.classList.add('hidden');
    }
    // the validated snapshot (a copy) -> applied with the person's own uiMode and name. -> { ok: true } | { ok: false, code, info }
    // task 286 (P3d-3): the timeline position of the PNG, set after a successful apply: the clock is stopped, the hooks redraw (applyTimelineFrame, then the finish hook). Never throws.
    function setTimelineView(view) {
        try {
            if (!view || typeof timeline === 'undefined' || !timeline || typeof timeline.elapsedMs !== 'number') return;
            if (!(view.timelineMs >= 0 && view.timelineMs <= timeline.segmentDurationsMs.reduce(function (a, b) { return a + b; }, 0))) return;
            timeline.elapsedMs = view.timelineMs; timeline.playing = false;
            const h = root.sessionUi;
            if (h && typeof h.timeline === 'function') h.timeline();
            if (h && typeof h.finish === 'function') h.finish();   // its redraw shows the frame (a plain redraw() call is not allowed in this file)
        } catch (e) { warn('the timeline position could not be set'); }
    }
    function applyValidated(snapshot, view) {
        const planned = planSessionRestore(snapshot, liveCanvas());
        if (!planned.ok) return { ok: false, code: planned.code, info: planned };
        snapshot.settings.uiMode = typeof uiMode !== 'undefined' ? uiMode : snapshot.settings.uiMode;
        snapshot.settings.exportName = typeof exportName !== 'undefined' ? exportName : snapshot.settings.exportName;
        const applied = applySessionSnapshot(snapshot, planned.plan, root.sessionUi, {
            onFailure: function (error, info) { warn('apply-failed: ' + info.step + ': ' + info.detail); },   // NEVER the quarantine: the autosave session is the person's own work
        });
        if (applied.ok) { if (view) setTimelineView(view); return { ok: true }; }
        if (applied.resyncFailed) {   // the globals are back, the controls could not be set: flush the (old) state and load the page again, as the startup does
            try { if (root.sessionWriter) root.sessionWriter.flush(); } catch (e) { /* the reload happens anyway */ }
            try { root.location.reload(); } catch (e) { /* no reload possible */ }
        }
        return { ok: false, code: 'apply-failed', info: applied };
    }
    function applyText(text) {
        const p = parseSession(text);
        if (!p.ok) return { ok: false, code: 'invalid', info: p };
        return applyValidated(p.snapshot);
    }

    // the one confirmation dialog is shared (ui-timeline.js): while another question is open a second one would replace it
    function otherQuestionOpen() {
        const o = document.getElementById('timeline-confirm-overlay');
        return !!(o && o.classList && !o.classList.contains('hidden'));
    }

    // ---- the focus -------------------------------------------------------------------------------------------------------------------------------
    function focusBack(el) {
        try {
            if (el && el.isConnected !== false && !el.disabled && !el.hidden && typeof el.focus === 'function' && el !== document.body) el.focus();
        } catch (e) { /* the focus is a courtesy */ }
    }
    const input = document.getElementById('open-session-input');
    function release(origin) {
        busy = false;
        if (input) input.value = '';   // the same file can be chosen again
        focusBack(origin);
    }

    // ---- loading ---------------------------------------------------------------------------------------------------------------------------------
    function describe(snapshot) {
        const shape = snapshot && snapshot.settings ? snapshot.settings.shape : '';
        return t('open.confirm.what', {
            shape: shape === 'hex' || shape === 'square' || shape === 'triangle' ? t('shape.' + shape) : '?',
            layers: snapshot && Array.isArray(snapshot.layers) ? snapshot.layers.length : 0,
            timeline: snapshot && snapshot.timeline ? t('open.confirm.yes') : t('open.confirm.no'),
        });
    }
    function afterLoad(oldText) {
        undoStore = oldText ? { undoText: oldText, loadedKey: snapshotText(true) } : null;
        if (undoStore && undoStore.loadedKey === null) undoStore = null;
        UI.notifyClear(NOTE_KEY);
        UI.notify(t('open.done'), { key: NOTE_KEY, kind: 'info', sticky: !!undoStore, action: undoStore ? { label: t('open.undo'), onClick: undo } : undefined });
    }
    // -> a promise of { ok, code } (the answer of the question is not awaited: the busy lock lives until it is answered)
    async function openFile(file, from) {
        if (busy || otherQuestionOpen()) { UI.notify(t('open.busy'), { kind: 'info' }); return { ok: false, code: 'busy' }; }
        busy = true;
        closeOpenDialog();   // task 329: a drop or a paste while the Öffnen dialog is open: the dialog goes, the question comes
        const origin = from || document.activeElement;
        let waiting = false;
        try {
            if (!file) return { ok: false, code: 'error' };
            if (!haveCore()) return fail('error', { detail: 'the session files are not loaded' });
            if (!sessionOpenSizeOk(file.size)) return fail('file-too-large', { detail: 'file.size' });
            let bytes;
            try { bytes = new Uint8Array(await file.arrayBuffer()); } catch (e) { return fail('error', { detail: 'the file could not be read' }); }
            const r = await sessionOpenRead(bytes, { name: file.name, size: file.size });
            if (!r.ok) return fail(r.code, r);
            if (r.warnings && r.warnings.length) warn('the view chunk is not valid and is ignored (' + r.warnings.join(', ') + ')');
            const planned = planSessionRestore(r.snapshot, liveCanvas());
            if (!planned.ok) return fail(planned.code, planned);
            const oldText = snapshotText(false);
            const canUndo = oldText !== null && restorable(oldText);
            if (typeof root.timelineConfirm !== 'function') return fail('error', { detail: 'no confirmation dialog' }, undefined);
            waiting = true;
            let confirmed = false;
            root.timelineConfirm({
                title: t('open.confirm.title'),
                text: t(canUndo ? 'open.confirm.text' : 'open.confirm.text.noundo', { what: describe(r.snapshot) }),
                confirmLabel: t('open.confirm.go'),
                onConfirm: function () {
                    confirmed = true;
                    try {
                        closeDownloadDialogs();
                        const done = applyValidated(r.snapshot, r.view);
                        if (done.ok) afterLoad(canUndo ? oldText : null); else fail(done.code, done.info);
                    } catch (e) { fail('apply-failed', { detail: e && e.message }); }
                    release(origin);
                },
                onCancel: function () { if (!confirmed) release(origin); },
                returnFocus: function () { focusBack(origin); },
            });
            return { ok: true, code: 'asked' };
        } catch (e) {
            return fail('error', { detail: e && e.message ? String(e.message).slice(0, 200) : 'unexpected failure' });
        } finally {
            if (!waiting) release(origin);
        }
    }

    // ---- undo ------------------------------------------------------------------------------------------------------------------------------------
    function undo() {
        if (busy || otherQuestionOpen()) { UI.notify(t('open.busy'), { kind: 'info' }); return false; }
        if (!undoStore || !haveCore()) return false;
        busy = true;
        const origin = document.activeElement;
        const store = undoStore;
        function run() {
            let ok = false;
            try {
                closeDownloadDialogs();
                const done = applyText(store.undoText);
                if (done.ok) { ok = true; undoStore = null; UI.notifyClear(NOTE_KEY); UI.notify(t('open.undone'), { key: NOTE_KEY, kind: 'info' }); }
                else fail(done.code, done.info, { label: t('open.undo'), onClick: undo });   // the apply rolled back: the step stays, the notice offers it again
            } catch (e) { fail('apply-failed', { detail: e && e.message }, { label: t('open.undo'), onClick: undo }); }
            release(origin);
            return ok;
        }
        const now = snapshotText(true);
        if (now !== null && now === store.loadedKey) return run();
        if (typeof root.timelineConfirm !== 'function') { release(origin); fail('error', { detail: 'no confirmation dialog' }); return false; }
        let confirmed = false;
        root.timelineConfirm({
            title: t('open.undo.title'), text: t('open.undo.text'), confirmLabel: t('open.undo.go'),
            onConfirm: function () { confirmed = true; run(); },
            onCancel: function () { if (!confirmed) release(origin); },
            returnFocus: function () { focusBack(origin); },
        });
        return true;
    }

    // ---- task 295 (P3e-1): a form name pasted as text -> a new layer -----------------------------------------------------------------------------
    const PASTE_KEY = 'paste-form';
    const FORM_EXT = /\.(png|json|svg)$/i;
    const FORM_HEAD = /^([1-9]\d{0,2})([dqs])([12])_([346])([sr])_/;
    const FORM_ERR = { syntax: 'form.err.syntax', tooBig: 'form.err.tooBig', group: 'form.err.group', token: 'form.err.token', check: 'form.err.check', tooMany: 'form.err.tooMany', error: 'form.err.error' };
    let pasteStore = null;   // { layer, print }: ONE step
    function pasteFormCandidate(raw) {
        if (typeof raw !== 'string') return null;
        const s = raw.trim();
        if (s.length === 0 || s.length > 512) return null;
        const name = s.replace(FORM_EXT, '');
        const m = FORM_HEAD.exec(name);
        if (!m) return null;
        return { name: name, order: +m[1], shape: m[2] === 'd' ? 'triangle' : m[2] === 'q' ? 'square' : 'hex', lage: +m[3], group: m[4] + '*', rotation: m[5] === 'r' };
    }
    function formWarn(msg) { try { console.warn('[form] paste: ' + msg); } catch (e) { /* no console */ } }
    function formFail(code, detail) {
        formWarn(code + (detail ? ': ' + String(detail).slice(0, 200) : ''));
        UI.notify(t(FORM_ERR[code] || FORM_ERR.error), { kind: 'error' });
        return { ok: false, code: code };
    }
    function reasonCode(reason) {   // the reason of sigParseFile -> the code of its message
        const r = typeof reason === 'string' ? reason : '';
        if (/^(head|grid|not a string)$/.test(r)) return 'syntax';
        if (/^group/.test(r)) return 'group';
        if (/^check value/.test(r)) return 'check';
        if (/^unexpected/.test(r)) return 'error';
        return 'token';   // characters outside, too few parts, a token that does not exist, not the canonical spelling ("name (1)" of a browser copy too)
    }
    function layerPrint(layer) { try { return JSON.stringify(layer.connections); } catch (e) { return null; } }
    function formCoreReady() {
        return typeof validateGridSpec === 'function' && typeof sigParseFile === 'function' && typeof parseTransportV2 === 'function' && typeof mainGroupSpec === 'function'
            && typeof applyCatalogPatternToNewLayer === 'function' && !!root.layerApi && typeof root.layerApi.select === 'function' && typeof additionalLayers !== 'undefined';
    }
    function syncAfterLayer() {
        try {
            if (typeof activeLayer !== 'undefined' && root.layerApi && typeof root.layerApi.select === 'function') root.layerApi.select(activeLayer);
            if (typeof updateCrossLayerStatus === 'function') updateCrossLayerStatus();
            if (typeof updatePatternNameStatus === 'function') updatePatternNameStatus();
        } catch (e) { formWarn('the views could not be synchronised: ' + (e && e.message)); }
    }
    // task 306: the pattern of a form name, shared by the paste and the link ?form=. cand = the result of pasteFormCandidate. -> { ok: true, pattern, display } | { ok: false, code, detail }; no notice, no layer
    function buildFormPattern(cand) {
        const bad = function (code, detail) { return { ok: false, code: code, detail: detail }; };
        if (!(typeof validateGridSpec === 'function' && typeof sigParseFile === 'function' && typeof parseTransportV2 === 'function' && typeof mainGroupSpec === 'function')) return bad('error', 'the form files are not loaded');
        // the studio limit FIRST: the parser of the core has no ceiling of its own (order 99 would not come back)
        const gate = validateGridSpec({ shape: cand.shape, ordnung: cand.order, lage: cand.lage }, { enforceMax: true });
        if (!gate.ok) return bad('tooBig', gate.error);
        if (mainGroupSpec(cand.shape).name !== cand.group) return bad('group', 'the group does not belong to the net');
        const r = sigParseFile(cand.name);
        if (!r.ok) return bad(reasonCode(r.reason), r.reason);
        let pattern;
        if (r.kind === 'rotation') {
            // task 296 (P3e-2): a pure rotation form. The pairs are the ones of sigParseFile (the handedness is in them); the transport path would give a representative of the wrong hand in some cases
            if (!Array.isArray(r.connections) || r.connections.length === 0) return bad('error', 'a rotation form without pairs');
            pattern = { v2: true, shape: r.grid.shape, spec: { shape: r.grid.shape, ordnung: r.grid.ordnung, lage: r.grid.lage }, order: typeof toLegacy === 'function' ? toLegacy(r.grid) : r.grid.ordnung, symmetryMode: 'rotation6', group: mainGroupSpec(r.grid.shape).name, connections: r.connections.map(function (c) { return [c[0], c[1]]; }) };
        } else if (r.kind === 'main') {
            const tp = parseTransportV2({ shape: r.grid.shape, ordnung: r.grid.ordnung, lage: r.grid.lage, group: mainGroupSpec(r.grid.shape).name, lines: r.form.tokens });
            if (!tp.ok) return bad(/^lines must be/.test(tp.detail || '') ? 'tooMany' : 'error', tp.detail);
            pattern = tp.pattern;
        } else return bad('error', 'kind ' + r.kind);
        return { ok: true, pattern: pattern, display: r.form.display };
    }
    // task 306: the link ?form=<name> (sketch.js parseCatalogUrlParams): a pattern for the base, or null (a warning in the console only)
    function formUrlPattern(name) {
        try {
            const cand = pasteFormCandidate(name);
            if (!cand) { formWarn('link: not a form name'); return null; }
            const b = buildFormPattern(cand);
            if (!b.ok) { formWarn('link: ' + b.code + (b.detail ? ': ' + String(b.detail).slice(0, 200) : '')); return null; }
            return b.pattern;
        } catch (e) { formWarn('link: ' + (e && e.message)); return null; }
    }
    // cand = the result of pasteFormCandidate. -> { ok, code }
    function pasteForm(cand) {
        if (busy || otherQuestionOpen()) { UI.notify(t('form.busy'), { kind: 'info' }); return { ok: false, code: 'busy' }; }
        const origin = document.activeElement;
        try {
            if (!formCoreReady()) return formFail('error', 'the form files are not loaded');
            const built = buildFormPattern(cand);
            if (!built.ok) return formFail(built.code, built.detail);
            const pattern = built.pattern;
            const before = additionalLayers.length;
            const done = applyCatalogPatternToNewLayer(pattern);
            const layer = done && additionalLayers.length === before + 1 ? additionalLayers[additionalLayers.length - 1] : null;
            syncAfterLayer();
            focusBack(origin);
            if (!layer) return formFail('error', 'the layer could not be built');
            const simple = typeof uiMode !== 'undefined' && uiMode === 'simple';
            pasteStore = { layer: layer, print: layerPrint(layer), text: t(simple ? 'form.done.simple' : 'form.done', { name: built.display }) };
            offerUndo();
            return { ok: true, code: 'done' };
        } catch (e) {
            return formFail('error', e && e.message);
        }
    }
    // the notice with the action; a press closes it (ui.js), so every way that keeps the step offers it again
    function offerUndo() {
        if (!pasteStore) return;
        UI.notifyClear(PASTE_KEY);   // ui.js shows a keyed notice that left only after notifyClear(key)
        UI.notify(pasteStore.text, { key: PASTE_KEY, kind: 'info', sticky: true, action: { label: t('form.undo'), onClick: undoPaste } });
    }
    function undoPaste() {
        if (busy || otherQuestionOpen()) { UI.notify(t('form.busy'), { kind: 'info' }); return false; }
        const st = pasteStore;
        if (!st) return false;
        const find = function () { return typeof additionalLayers !== 'undefined' ? additionalLayers.indexOf(st.layer) : -1; };
        if (find() < 0) { pasteStore = null; UI.notifyClear(PASTE_KEY); return false; }   // gone already: the action goes too
        const origin = document.activeElement;
        function run() {
            const idx = find();
            if (idx < 0 || !root.layerApi || typeof root.layerApi.remove !== 'function') { pasteStore = null; UI.notifyClear(PASTE_KEY); return false; }
            try {
                root.layerApi.remove(idx);
                if (typeof updateCrossLayerStatus === 'function') updateCrossLayerStatus();
                if (typeof updatePatternNameStatus === 'function') updatePatternNameStatus();
            } catch (e) { formWarn('undo failed: ' + (e && e.message)); offerUndo(); return false; }
            pasteStore = null;
            UI.notifyClear(PASTE_KEY);
            UI.notify(t('form.undone'), { key: PASTE_KEY, kind: 'info' });
            return true;
        }
        const idx0 = find();
        const keyframe = typeof timeline !== 'undefined' && !!timeline && ((Array.isArray(timeline.keyframeLayerIds) && timeline.keyframeLayerIds.indexOf(idx0) >= 0) || timeline.playbackLayerIndex === idx0);
        if (!keyframe && layerPrint(st.layer) === st.print) { const ok = run(); focusBack(origin); return ok; }
        if (typeof root.timelineConfirm !== 'function') { formFail('error', 'no confirmation dialog'); return false; }
        busy = true;
        let confirmed = false;
        root.timelineConfirm({
            title: t('form.undo.title'), text: t('form.undo.text'), confirmLabel: t('form.undo.go'),
            onConfirm: function () { confirmed = true; run(); release(origin); },
            onCancel: function () { if (!confirmed) { release(origin); offerUndo(); } },
            returnFocus: function () { focusBack(origin); },
        });
        return true;
    }

    // ---- the entrances ---------------------------------------------------------------------------------------------------------------------------
    // ---- task 329: the Öffnen dialog (index.html #open-overlay), opened by the rail button #btn-open (Form tab, both views) -----------------------------------------------
    // "Datei wählen" (the hidden #open-session-input, then openFile: the whole state) and a form name field (pasteFormCandidate -> pasteForm: one new layer, the same gate and the same
    // texts form.err.* as a pasted name). UI.dialog (ui.js) gives the focus in, Escape (a click on Cancel), the Tab trap and the focus back to the button; a press on the backdrop closes too.
    // The field is a focus stop through tabindex="0". On a coarse pointer the field takes no focus on opening (the keyboard would cover "Datei wählen"). A failure stays in the dialog as a
    // line (role="alert") AND as the notice pasteForm shows; a success closes the dialog.
    const btn = document.getElementById('btn-open');
    const overlay = document.getElementById('open-overlay');
    const fileBtn = document.getElementById('open-dialog-file');
    const nameInput = document.getElementById('open-dialog-name');
    const goBtn = document.getElementById('open-dialog-go');
    const errEl = document.getElementById('open-dialog-error');
    const cancelBtn = document.getElementById('open-dialog-cancel');
    function dialogIsOpen() { return !!(overlay && overlay.classList && !overlay.classList.contains('hidden')); }
    // on the phone the rail button lives in the closed "Mehr" sheet: UI.dialog's focus back to it finds nothing, so the Mehr button takes the focus (as ui-rail.js does for the other sheet buttons)
    function closeOpenDialog() {
        if (!dialogIsOpen()) return;
        overlay.classList.add('hidden');
        Promise.resolve().then(function () {
            const more = document.getElementById('btn-more-rail');
            if (btn && btn.offsetParent === null && more && more.offsetParent !== null && (document.activeElement === document.body || !document.activeElement)) focusBack(more);
        });
    }
    function showError(text) { if (errEl) errEl.textContent = text || ''; }
    function syncGo() { if (goBtn && nameInput) goBtn.setAttribute('aria-disabled', String(nameInput.value.trim().length === 0)); }
    function coarsePointer() { try { return !!(root.matchMedia && root.matchMedia('(pointer: coarse)').matches); } catch (e) { return false; } }
    function errorText(code) { return code === 'busy' ? t('form.busy') : t(FORM_ERR[code] || FORM_ERR.error); }
    function openDialog() {
        if (!overlay || !nameInput) return;
        if (busy || otherQuestionOpen()) { UI.notify(t('open.busy'), { kind: 'info' }); return; }
        nameInput.value = ''; showError(''); syncGo();
        overlay.classList.remove('hidden');
        // UI.dialog's observer puts the focus on the first control after this; on a fine pointer the person pastes or types a name next, so the field takes it afterwards
        // On the phone the click that opens it also closes the "Mehr" sheet, whose close gives the focus to the Mehr button AFTER UI.dialog's: so the dialog takes it back (the file button on a coarse pointer)
        setTimeout(function () {
            if (!dialogIsOpen()) return;
            if (!coarsePointer()) { if (typeof nameInput.focus === 'function') nameInput.focus(); }
            else if (typeof overlay.contains === 'function' && !overlay.contains(document.activeElement) && fileBtn && typeof fileBtn.focus === 'function') fileBtn.focus();
        }, 0);
    }
    function submitName() {
        if (!nameInput) return { ok: false, code: 'empty' };
        const text = nameInput.value.trim();
        if (text.length === 0) return { ok: false, code: 'empty' };
        const cand = pasteFormCandidate(text);
        if (!cand) { showError(t(FORM_ERR.syntax)); return { ok: false, code: 'syntax' }; }   // "no form name": form.err.syntax
        const r = pasteForm(cand);
        if (r.ok) { showError(''); closeOpenDialog(); } else showError(errorText(r.code));
        return r;
    }
    if (btn && overlay) {
        if (typeof UI.dialog === 'function' && cancelBtn) UI.dialog(overlay, btn, cancelBtn);
        btn.addEventListener('click', openDialog);
        if (cancelBtn) cancelBtn.addEventListener('click', closeOpenDialog);
        overlay.addEventListener('click', function (e) { if (e.target === overlay) closeOpenDialog(); });
        if (fileBtn && input) fileBtn.addEventListener('click', function () {
            if (busy) { UI.notify(t('open.busy'), { kind: 'info' }); return; }
            input.value = '';
            input.click();   // the dialog stays open until a file is chosen: a cancelled file dialog leaves it as it was
        });
        if (nameInput) {
            nameInput.addEventListener('input', function () { showError(''); syncGo(); });
            nameInput.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); submitName(); } });
        }
        if (goBtn) goBtn.addEventListener('click', submitName);
    }
    if (input) {
        input.addEventListener('change', function () {
            const f = input.files && input.files[0];
            if (f) { closeOpenDialog(); openFile(f, btn || undefined); }
        });
    }
    function hasFiles(dt) {
        if (!dt || !dt.types) return false;
        for (let i = 0; i < dt.types.length; i++) if (dt.types[i] === 'Files') return true;
        return false;
    }
    const zone = document.getElementById('canvas-container');
    function hint(on) { if (zone && zone.classList) { if (on) zone.classList.add('open-drop-target'); else zone.classList.remove('open-drop-target'); } }
    function over(e) {
        if (!hasFiles(e.dataTransfer)) return;
        e.preventDefault();
        try { e.dataTransfer.dropEffect = 'copy'; } catch (x) { /* read-only in some browsers */ }
        hint(true);
    }
    document.addEventListener('dragenter', over);
    document.addEventListener('dragover', over);
    document.addEventListener('dragleave', function (e) { if (!e.relatedTarget) hint(false); });
    document.addEventListener('dragend', function () { hint(false); });
    document.addEventListener('drop', function (e) {
        if (!hasFiles(e.dataTransfer)) return;
        e.preventDefault();
        hint(false);
        const f = e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) openFile(f);
    });
    function isField(el) {
        if (!el || !el.tagName) return false;
        const tag = String(el.tagName).toUpperCase();
        return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable === true;
    }
    function dialogOpen() { return !!document.querySelector('.dialog-overlay:not(.hidden)'); }
    document.addEventListener('paste', function (e) {
        const cd = e.clipboardData;
        const files = cd && cd.files;
        if (files && files.length) {
            let png = null;
            for (let i = 0; i < files.length && !png; i++) if (files[i] && files[i].type === 'image/png') png = files[i];
            if (!png) return;
            if (isField(e.target) || dialogOpen()) return;
            e.preventDefault();
            openFile(png);
            return;
        }
        if (!cd || typeof cd.getData !== 'function') return;   // task 295: text; the stubs of the old tests have no getData
        if (isField(e.target) || dialogOpen()) return;
        let text;
        try { text = cd.getData('text/plain'); } catch (x) { return; }
        const cand = pasteFormCandidate(text);
        if (!cand) return;   // anything else is ordinary pasting: untouched
        e.preventDefault();
        pasteForm(cand);
    });

    // task 299: the gate for every text that might be a file form, WITHOUT parsing: the head, then the studio limit. ui-export.js (name field) asks this before sigParseFile; true = the parser may run
    function formGate(text) {
        if (typeof text !== 'string' || typeof validateGridSpec !== 'function') return false;
        const m = FORM_HEAD.exec(text);
        if (!m) return false;
        try { return validateGridSpec({ shape: m[2] === 'd' ? 'triangle' : m[2] === 'q' ? 'square' : 'hex', ordnung: +m[1], lage: +m[3] }, { enforceMax: true }).ok === true; } catch (e) { return false; }
    }
    root.formGate = formGate;
    root.formUrlPattern = formUrlPattern;
    root.formPaste = { tryText: function (text) { const c = pasteFormCandidate(text); if (!c) return false; pasteForm(c); return true; }, paste: function (text) { const c = pasteFormCandidate(text); return c ? pasteForm(c) : { ok: false, code: 'ignored' }; }, undo: undoPaste, canUndo: function () { return !!pasteStore; }, candidate: pasteFormCandidate };
    root.sessionOpenFile = { open: openFile, undo: undo, canUndo: function () { return !!undoStore; }, busy: function () { return busy; } };
})(typeof window !== 'undefined' ? window : globalThis);
