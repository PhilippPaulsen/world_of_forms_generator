/*
 * tools/dev/before-task306.js - task 306 (the link ?form=, Pfad A part 3): sketch.js as it was BEFORE it (generator main b9c717b5).
 * The old "unchanged" pins compare sketch.js with a historic tree; task 306 added ONE line on purpose (approved by Philipp, 2026-12-14: parseCatalogUrlParams, the line
 * "if (params.has('form')) ..." before "if (params.has('v'))"). It is applied FIRST: before-task296.js calls it before its own hunks, so every pin that goes through
 * before-task199.js / before-task206.js sees sketch.js without task 306, 296, 206, 200 and 199. beforeTask306(text, file) returns the text without that line; files other than
 * sketch.js come back unchanged. Exact: a pair of literal texts; a hunk that is not found exactly once THROWS (a later change in the same place must re-derive it).
 */
const HUNKS = {
 "sketch.js": [
  {
   "a": "    if (params.has('form')) return typeof window.formUrlPattern === 'function' ? window.formUrlPattern(params.get('form')) : null;\n    if (params.has('v')) return parseCatalogUrlV2(params);\n",
   "b": "    if (params.has('v')) return parseCatalogUrlV2(params);\n"
  }
 ]
};
function beforeTask306(text, file) {
    const hunks = HUNKS[file];
    if (!hunks) return text;
    let t = text;
    for (const h of hunks) {
        const n = t.split(h.a).length - 1;
        if (n !== 1) throw new Error('beforeTask306: the task-306 hunk of ' + file + ' is found ' + n + ' times (expected once): ' + JSON.stringify(h.a.slice(0, 80)));
        t = t.replace(h.a, () => h.b);
    }
    return t;
}
module.exports = beforeTask306;
module.exports.HUNKS = HUNKS;
