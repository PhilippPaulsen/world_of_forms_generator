/*
 * tools/dev/before-task184.js - task 184 (auto-fill, "background as area"): the core files as they were BEFORE it. The old "core unchanged against the base" tests compare these files with a
 * historic tree; task 184 changed them on purpose (approved: core/faces.js computeCellFaces(..., opts), and the files named in the plan), so they compare them through this function
 * (applied FIRST, before the older before-taskNNN.js steps): beforeTask184(text, file) returns the text without exactly the task-184 parts. Files not listed come back unchanged.
 * Base of the reversal: generator main 82490024 (task 183 report). The reversal is exact (string for string, no pattern that could swallow other changes): the rest of every file stays pinned in full.
 */
module.exports = function beforeTask184(text, file) {
    if (file === 'core/faces.js') {
        return text
            .replace(', highlightKey = null, sheet = null, opts = undefined) {', ', highlightKey = null, sheet = null) {')
            .replace(/^[ \t]*\/\/ task 184 \{\n[\s\S]*?^[ \t]*\/\/ task 184 \}\n/gm, '')
            .replace("    const savedWarp = activeNetWarp; activeNetWarp = null;\n    let segments;\n    try { segments = collectCellSegments(findConns, findNodes, sheet); } finally { activeNetWarp = savedWarp; }\n    let result;\n    const savedRepair184 = faceRepairCollinear;   // task 184\n    try { if (useRepair184) faceRepairCollinear = true; result = findFaces(segments, findNodes); } finally { faceRepairCollinear = savedRepair184; }   // task 184\n",
                "    const savedWarp = activeNetWarp; activeNetWarp = null;\n    let segments;\n    try { segments = collectCellSegments(connSet, gridNodes, sheet); } finally { activeNetWarp = savedWarp; }\n    const result = findFaces(segments, gridNodes);\n")
            .replace('sheetGroupElements(findNodes, sheet)', 'sheetGroupElements(gridNodes, sheet)')
            .replace('applyAssignmentsLazily(result, assignments, findNodes, sheet)', 'applyAssignmentsLazily(result, assignments, gridNodes, sheet)')
            .replace('cachedTrailsFor(result, group, findNodes, findConns)', 'cachedTrailsFor(result, group, gridNodes, connSet)');
    }
    if (file === 'core/facecolor.js') return text.replace(/^[ \t]*\/\/ task 184 \{\n[\s\S]*?^[ \t]*\/\/ task 184 \}\n/gm, '')
        .replace(", gridMatchesBase: layerGridMatchesBase(layer), ...(layer.autoFill === true ? { autoFill: true } : {}) };   // task 184: the flag travels with the sheet", ", gridMatchesBase: layerGridMatchesBase(layer) };");
    if (file === 'core/tiling.js') {
        return text
            .replace(", faceHighlightKeyFor('base'), null, autoFillOptsFor('base')) : null;   // task 184: the last two arguments", ", faceHighlightKeyFor('base')) : null;")
            .replace(" && !autoFillAnySheet()) return; // handled inside the base's own tile loop instead   // task 184: with auto-fill on any sheet every layer takes this own pass (sheet for sheet, so a background face never covers a layer drawn before it)", ") return; // handled inside the base's own tile loop instead")
            .replace(", faceSheetOverrideOfLayer(layer), autoFillOptsFor(layer));   // task 184\n", ", faceSheetOverrideOfLayer(layer));\n")
            .replace(", faceSheetOverrideOfLayer(layer), autoFillOptsFor(layer)));   // task 184\n", ", faceSheetOverrideOfLayer(layer)));\n")
            .replace(" || autoFillAnySheet()) return;   // task 184: the own pass (see _drawTessellationCore) draws every layer when any sheet has auto-fill", ") return;");
    }
    if (file === 'core/state.js') return text.replace(/^\/\/ task 184: auto-fill[^\n]*\n\/\/ A layer has `autoFill`[^\n]*\nlet baseAutoFill = false;\n/m, '');
    if (file === 'core/export.js') {
        return text
            .replace(/^    \/\/ task 184: meta\.autoFill[^\n]*\n    if \(typeof baseAutoFill[^\n]*\n/m, '')
            .replace(/^            if \(layer\.autoFill === true\) layerData\.autoFill = true;[^\n]*\n/m, '')
            .replace(", faceSheetOverrideOfLayer(layer), autoFillOptsFor(layer));   // task 184: the last argument", ", faceSheetOverrideOfLayer(layer));")
            .replace(", baseFaceAssignments, null, null, autoFillOptsFor('base'));   // task 184: the last arguments", ", baseFaceAssignments);");
    }
    if (file === 'core/session.js') {
        return text
            .replace(/^        \.\.\.\(l\.autoFill === true \? \{ autoFill: true \} : \{\}\),   \/\/ task 184[^\n]*\n/m, '')
            .replace(", _snapExportName(s.exportName), s.baseAutoFill === true ? { autoFill: true } : {}),   // task 184: settings.autoFill, only when true", ", _snapExportName(s.exportName)),")
            .replace(/^\n        \/\/ auto-fill \(task 184\)[^\n]*\n        if \(st\.autoFill === true\) settings\.autoFill = true;\n/m, '')
            .replace(",\n                ...(l.autoFill === true ? { autoFill: true } : {}) });   // task 184: only true is kept", " });");
    }
    if (file === 'core/session-apply.js') {
        return text
            .replace("'grayTones', 'baseAutoFill',\n]);", "'grayTones',\n]);")
            .replace("grayTones, baseAutoFill,\n    };\n}", "grayTones,\n    };\n}")
            .replace(" grayTones = c.grayTones; baseAutoFill = c.baseAutoFill;\n", " grayTones = c.grayTones;\n")
            .replace("exportName, grayTones, baseAutoFill,\n        connections", "exportName, grayTones,\n        connections")
            .replace(/^            \.\.\.\(l\.autoFill === true \? \{ autoFill: true \} : \{\}\),   \/\/ task 184\n/m, '')
            .replace(" grayTones = built.grayTones; baseAutoFill = st.autoFill === true;   // task 184\n", " grayTones = built.grayTones;\n");
    }
    return text;
};
