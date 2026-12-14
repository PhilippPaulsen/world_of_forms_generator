/*
 * tools/dev/before-task296.js - task 296 (P3e-2: rotation forms and the button "Paste Pattern"): sketch.js as it was BEFORE it (generator main 10e6722d).
 * The old "unchanged" pins compare sketch.js with a historic tree; task 296 changed it on purpose at six places (approved by Philipp, 2026-12-12: resolveCatalogPatternConnections,
 * the call of window.formPaste.tryText, the four messages of the button), so they compare it through this function. It is applied FIRST: before-task206.js calls it before its own hunks,
 * so every pin that goes through before-task199.js sees sketch.js without tasks 296, 206, 200 and 199. beforeTask296(text, file) returns the text without exactly the task-296 hunks;
 * files other than sketch.js come back unchanged. Exact, no pattern: every hunk is a pair of literal texts (the changed line plus one line of context on each side, made by a generator
 * that checks that every text is found once and that the reverse gives 10e6722d byte for byte). A hunk that is not found exactly once THROWS: a later change in the same place stops
 * loudly and the pair must be re-derived. The rest of the file stays pinned.
 */
const HUNKS = {
 "sketch.js": [
  {
   "a": "function resolveCatalogPatternConnections(pattern) {\n    return Array.isArray(pattern.connections) ? pattern.connections.map(c => [c[0], c[1]]) : transportConnectionsV2(pattern);\n}\n",
   "b": "function resolveCatalogPatternConnections(pattern) {\n    return transportConnectionsV2(pattern);\n}\n"
  },
  {
   "a": "                if (!navigator.clipboard || !navigator.clipboard.readText) {\n                    say('paste', window.UI && UI.t ? UI.t('paste.err.unavailable') : 'Clipboard access is not available in this browser/context.', 'error');\n                    return;\n",
   "b": "                if (!navigator.clipboard || !navigator.clipboard.readText) {\n                    say('paste', 'Clipboard access is not available in this browser/context.', 'error');\n                    return;\n"
  },
  {
   "a": "                } catch (err) {\n                    say('paste', window.UI && UI.t ? UI.t('paste.err.denied') : \"Clipboard permission denied - check your browser's site settings.\", 'error');\n                    console.warn('Failed to read clipboard for Paste Pattern:', err.message);\n",
   "b": "                } catch (err) {\n                    say('paste', \"Clipboard permission denied - check your browser's site settings.\", 'error');\n                    console.warn('Failed to read clipboard for Paste Pattern:', err.message);\n"
  },
  {
   "a": "                }\n                if (window.formPaste && window.formPaste.tryText(text)) return;\n                const pattern = parseClipboardCatalogPattern(text);\n",
   "b": "                }\n                const pattern = parseClipboardCatalogPattern(text);\n"
  },
  {
   "a": "                if (!pattern) {\n                    say('paste', catalogTransportRejection ? catalogRejectionText(catalogTransportRejection) : (window.UI && UI.t ? UI.t('paste.err.invalid') : 'Clipboard does not contain a valid copied pattern.'), 'error');\n                    return;\n",
   "b": "                if (!pattern) {\n                    say('paste', catalogTransportRejection ? catalogRejectionText(catalogTransportRejection) : 'Clipboard does not contain a valid copied pattern.', 'error');\n                    return;\n"
  },
  {
   "a": "                } else {\n                    say('paste', window.UI && UI.t ? UI.t('paste.err.failed') : 'Failed to load the copied pattern - see console for details.', 'error');\n                }\n",
   "b": "                } else {\n                    say('paste', 'Failed to load the copied pattern - see console for details.', 'error');\n                }\n"
  }
 ]
};
function beforeTask296(text, file) {
    const hunks = HUNKS[file];
    if (!hunks) return text;
    let t = require('./before-task306.js')(text, file);   // task 306: its one line is removed first (before-task306.js)
    for (const h of hunks) {
        const n = t.split(h.a).length - 1;
        if (n !== 1) throw new Error('beforeTask296: a task-296 hunk of ' + file + ' is found ' + n + ' times (expected once): ' + JSON.stringify(h.a.slice(0, 80)));
        t = t.replace(h.a, () => h.b);
    }
    return t;
}
module.exports = beforeTask296;
module.exports.HUNKS = HUNKS;
