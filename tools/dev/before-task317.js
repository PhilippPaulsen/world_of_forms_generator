/*
 * tools/dev/before-task317.js - task 317 (background as area also for link and paste): sketch.js as it was BEFORE it (generator main 740e62cc).
 * The old "unchanged" pins compare sketch.js with a historic tree; task 317 changed it on purpose at three places (approved by Philipp, 2026-12-15: sketch.js:2332 the condition,
 * sketch.js:132 addLayer({ autoFill: false }), and the comments at :2331, :132, :2820). It is applied FIRST: before-task306.js calls it before its own hunk, so every pin that goes through
 * before-task199.js sees sketch.js without tasks 317, 306, 296, 206, 200 and 199. beforeTask317(text, file) returns the text without exactly the task-317 hunks; files other than
 * sketch.js come back unchanged. Exact, no pattern: every hunk is a pair of literal texts; a hunk that is not found exactly once THROWS (a later change in the same place must re-derive it).
 */
const HUNKS = {
 "sketch.js": [
  {
   "a": "    addLayer();   // task 317: the layer inherits the auto-fill flag like a hand-made one (task 184 kept catalog patterns off)\n",
   "b": "    addLayer({ autoFill: false });   // task 184: catalog patterns stay as they were (no background)\n"
  },
  {
   "a": "    // task 184 / 317: a NEW sheet (blank, \"Neu anfangen\", or a catalog / ?form= link) has the background as area on. A restored session sets the flag itself (apply writes it, absent = off).\n    baseAutoFill = true;\n",
   "b": "    // task 184: a NEW blank sheet (no catalog link; \"Neu anfangen\" ends here too) has the background as area on. A restored session sets the flag itself (apply writes it, absent = off), a catalog link leaves it off.\n    if (!catalogUrlPattern) baseAutoFill = true;\n"
  },
  {
   "a": "    // task 184: a NEW layer takes the auto-fill flag of its predecessor (the last ordinary layer, else the base); written only when on. Task 317: a catalog / paste pattern layer inherits too (no caller passes opts.autoFill === false any more).\n",
   "b": "    // task 184: a NEW layer takes the auto-fill flag of its predecessor (the last ordinary layer, else the base); written only when on. A catalog / paste pattern layer stays off (opts.autoFill === false).\n"
  }
 ]
};
function beforeTask317(text, file) {
    const hunks = HUNKS[file];
    if (!hunks) return text;
    let t = text;
    for (const h of hunks) {
        const n = t.split(h.a).length - 1;
        if (n !== 1) throw new Error('beforeTask317: a task-317 hunk of ' + file + ' is found ' + n + ' times (expected once): ' + JSON.stringify(h.a.slice(0, 80)));
        t = t.replace(h.a, () => h.b);
    }
    return t;
}
module.exports = beforeTask317;
module.exports.HUNKS = HUNKS;
