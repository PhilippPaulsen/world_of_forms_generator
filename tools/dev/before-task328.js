/*
 * tools/dev/before-task328.js - task 328: core/facecolor.js as it was BEFORE newFaceAnchor() took "ia" in both views (the line `registerIndex: FACE_ANCHOR_SIMPLE_REGISTER` and the task-328 comment line).
 * The old "core unchanged against the base" tests compare core/facecolor.js with a historic tree; task 328 changed this on purpose (approved: only newFaceAnchor()), so they compare it through
 * this function. It is the FIRST step of before-task145.js (which every one of those tests already chains), so no test file needs a new line.
 */
module.exports = function beforeTask328(text) {
    return text
        .replace(/^\/\/ Task 328: [^\n]*\n/m, '')
        .replace('return { hueIndex: 1, registerIndex: FACE_ANCHOR_SIMPLE_REGISTER, neutral: true };', "return { hueIndex: 1, registerIndex: (typeof uiMode !== 'undefined' && uiMode === 'simple') ? FACE_ANCHOR_SIMPLE_REGISTER : 0, neutral: true };");
};
