/*
 * tools/dev/before-task184.js - task 184 (auto-fill, "background as area"): the core files as they were BEFORE it. The old "core unchanged against the base" tests compare these files with a
 * historic tree; task 184 changed them on purpose (approved: core/faces.js computeCellFaces(..., opts), and the files named in the plan), so they compare them through this function
 * (applied FIRST, before the older before-taskNNN.js steps): beforeTask184(text, file) returns the text without exactly the task-184 parts. Files not listed come back unchanged.
 */
module.exports = function beforeTask184(text, file) {
    if (file === 'core/faces.js') {
        return text
            .replace(', highlightKey = null, sheet = null, opts = null) {', ', highlightKey = null, sheet = null) {')
            .replace(/^[ \t]*\/\/ task 184 \{\n[\s\S]*?^[ \t]*\/\/ task 184 \}\n/gm, '')
            .replace("    const savedWarp = activeNetWarp; activeNetWarp = null;\n    let segments;\n    try { segments = collectCellSegments(findConns, findNodes, sheet); } finally { activeNetWarp = savedWarp; }\n    let result;\n    const savedRepair184 = faceRepairCollinear;   // task 184\n    try { if (useRepair184) faceRepairCollinear = true; result = findFaces(segments, findNodes); } finally { faceRepairCollinear = savedRepair184; }   // task 184\n",
                "    const savedWarp = activeNetWarp; activeNetWarp = null;\n    let segments;\n    try { segments = collectCellSegments(connSet, gridNodes, sheet); } finally { activeNetWarp = savedWarp; }\n    const result = findFaces(segments, gridNodes);\n")
            .replace('sheetGroupElements(findNodes, sheet)', 'sheetGroupElements(gridNodes, sheet)')
            .replace('applyAssignmentsLazily(result, assignments, findNodes, sheet)', 'applyAssignmentsLazily(result, assignments, gridNodes, sheet)')
            .replace('cachedTrailsFor(result, group, findNodes, findConns)', 'cachedTrailsFor(result, group, gridNodes, connSet)');
    }
    return text;
};
