// Wiring guard for the touch tap path (Phase 2, B2): source text of sketch.js and index.html, no browser.
//   node tools/ui/test-touch-wiring.js
//   SKETCH_JS=/path/to/mutated/sketch.js INDEX_HTML=/path/to/mutated/index.html node tools/ui/test-touch-wiring.js    (sabotage runs)
//
// What a real touch needs, and what silently breaks it: core/pointer-tap.js loaded before sketch.js; installTapInput() called once from setup();
// a defined, empty touchStarted that does not return false (p5 1.9.0 calls mousePressed at touchstart otherwise, and a `false` would prevent the
// default and block scrolling); pointerdown in the capture phase on the canvas container and the other three on window; no preventDefault anywhere
// in the tap code; mousePressed() asking the detector about the emulated mouse FIRST and then running the unchanged mouse path through pressAt();
// pressAt() taking its coordinates as arguments (no mouseX / mouseY left in it); tapPress() mapping client pixels the way p5 does, refreshing the
// Alt-net side preview BEFORE pressAt(). B4b adds: core/pick-node.js loaded before sketch.js; the radius rule (free endpoints on: the fine radius, off: by pointer type);
// drawnHitNodes() read-only. B4c: the MOUSE resolves its node the same way (mousePressed -> nodeHit -> pressAt's `hit`), the old first-match loop is gone, and
// the red hover dot is chosen by the same pickNodeAt over the same drawnHitNodes(). The behaviour itself is tested in tools/ui/test-pointer-tap.js and checked in a browser pane.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const sketch = fs.readFileSync(process.env.SKETCH_JS || path.join(ROOT, 'sketch.js'), 'utf8');
const html = fs.readFileSync(process.env.INDEX_HTML || path.join(ROOT, 'index.html'), 'utf8');

let failures = 0, checks = 0;
const check = (name, ok, detail) => { checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); };
const count = (text, needle) => text.split(needle).length - 1;
const fn = (name) => { const m = sketch.match(new RegExp('\\nfunction ' + name + '\\(([^)]*)\\) \\{([\\s\\S]*?)\\n\\}\\n')); return m ? { args: m[1], body: m[2] } : null; };
const codeOnly = t => t.replace(/\/\/[^\n]*/g, '');

console.log('== index.html ==');
{
    const tag = /<script src="core\/pointer-tap\.js\?v=\w+"><\/script>/;
    const iTap = html.search(tag), iSketch = html.indexOf('<script src="sketch.js?v='), iWriter = html.indexOf('core/session-writer.js');
    check('core/pointer-tap.js is loaded with a ?v= (the cache-bust guard covers it)', iTap > 0);
    check('...before sketch.js (sketch.js calls createTapDetector from setup)', iTap > 0 && iSketch > iTap, `${iTap} < ${iSketch}`);
    check('...and after the session scripts, as one more core file ahead of sketch.js', iTap > iWriter && iWriter > 0);
    const iPick = html.search(/<script src="core\/pick-node\.js\?v=\w+"><\/script>/);
    check('core/pick-node.js is loaded with a ?v= (the cache-bust guard covers it)', iPick > 0);
    check('...before sketch.js (nodeHit calls pickNodeAt and hitRadius at the first press) and after pointer-tap.js', iPick > iTap && iSketch > iPick, `${iTap} < ${iPick} < ${iSketch}`);
    check('...and exactly once', count(html, 'core/pick-node.js') === 1);
    const versions = new Set([...html.matchAll(/\?v=(\d{8}[a-z]+)/g)].map(m => m[1]));
    check('one ?v= version in the whole file (the new tag is bumped with the rest)', versions.size === 1, [...versions].join());
}

console.log('\n== sketch.js: installation ==');
const inst = fn('installTapInput'), press = fn('pressAt'), mp = fn('mousePressed'), tp = fn('tapPress'), c2s = fn('clientToSketch'), dhn = fn('drawnHitNodes'), th = fn('nodeHit');
{
    check('installTapInput, pressAt, mousePressed, tapPress, clientToSketch, drawnHitNodes and nodeHit all exist', !!(inst && press && mp && tp && c2s && dhn && th));
    const setup = (sketch.match(/\nfunction setup\(\) \{([\s\S]*?)\n\}\n/) || [, ''])[1];
    check('setup() calls installTapInput() once, right after createCanvas(...).noLoop()', count(codeOnly(setup), 'installTapInput()') === 1 && /createCanvas\(canvasW, canvasH\)\.parent\('canvas-container'\);\n\s*noLoop\(\);\n\s*installTapInput\(\);/.test(setup));
    const b = inst ? codeOnly(inst.body) : '';
    check('the old behaviour stays when the script is missing: return before anything is installed', /if \(typeof createTapDetector !== 'function'\) return;/.test(b) && b.indexOf('createTapDetector') < b.indexOf('touchStarted'));
    check('the detector gets a clock: performance.now()', /createTapDetector\(\{ now: \(\) => performance\.now\(\) \}\)/.test(b));
    check('pointerdown: capture phase, on the canvas container', /box\.addEventListener\('pointerdown', e => \{ hoverOn = e\.pointerType === 'mouse'; tapDetector\.down\(e\); \}, true\);/.test(b) && /const box = document\.getElementById\('canvas-container'\);/.test(b));
    check('pointermove, pointerup and pointercancel: on window, feeding move / up / cancel', /window\.addEventListener\('pointermove', e => \{ hoverOn = e\.pointerType === 'mouse'; tapDetector\.move\(e\); \}\);/.test(b) && /window\.addEventListener\('pointerup', e => \{ const tap = tapDetector\.up\(e\); if \(tap\) tapPress\(tap\); \}\);/.test(b) && /window\.addEventListener\('pointercancel', e => \{ tapDetector\.cancel\(e\); \}\);/.test(b));
    check('touchStarted is defined, empty, and does not return false', /window\.touchStarted = function \(\) \{ \};/.test(b) && !/return false/.test(b));
    check('no touch / pointer handler of the tap code calls preventDefault (scroll and pinch stay the browser\'s)', !/preventDefault/.test(codeOnly(inst.body + tp.body + c2s.body)));
    check('no other touchStarted / touchMoved / touchEnded is defined anywhere in sketch.js', count(codeOnly(sketch), 'touchStarted') === 1 && !/function touch(Moved|Ended)|touch(Moved|Ended) =/.test(codeOnly(sketch)));
    check('the detector lives in one top-level let', count(codeOnly(sketch), 'let tapDetector = null;') === 1);
}

// I-T4 (Truchet quarter): the press paths may convert the pointer with Truchet.viewToModel, in EXACTLY these forms (the order of the old logic stays: bounds, then the conversion, then the Alt-net branch);
// drawnHitNodes may add the applied view shift to its NEW objects and still writes nothing (Truchet.appliedViewShift() only reads and returns a fresh object).
const TRU_CONV = "if \\(typeof Truchet !== 'undefined'\\) \\{ const m = Truchet\\.viewToModel\\(\\{ x, y \\}\\); x = m\\.x; y = m\\.y; \\}";
const PRESS_HEAD = new RegExp("^\\s*if \\(x < 0 \\|\\| x > width \\|\\| y < 0 \\|\\| y > height\\) return;\\n(?:\\s*" + TRU_CONV + "\\n)?\\s*if \\(altNetActive\\) \\{ handleAltNetClick\\(x, y\\); return; \\}");
const TAP_PREVIEW = /^if \(altNetActive && altNetPending && altNetPending\.q !== undefined\) altNetPending\.previewSide = sideOfLine\(altNetPending\.p, altNetPending\.q, (?:p|typeof Truchet !== 'undefined' \? Truchet\.viewToModel\(p\) : p)\);$/;
const MOUSE_PREVIEW = /if \(altNetActive && altNetPending && altNetPending\.q !== undefined\) \{\n\s*(?:altNetPending\.previewSide = sideOfLine\(altNetPending\.p, altNetPending\.q, \{ x: mouseX, y: mouseY \}\);|const pointer = typeof Truchet !== 'undefined' \? Truchet\.viewToModel\(\{ x: mouseX, y: mouseY \}\) : \{ x: mouseX, y: mouseY \};\n\s*altNetPending\.previewSide = sideOfLine\(altNetPending\.p, altNetPending\.q, pointer\);)/;
const DHN_RETURN = /return \{ id: nd\.id, (?:x: p\.x, y: p\.y|x: p\.x \+ \(shift\?\.x \|\| 0\), y: p\.y \+ \(shift\?\.y \|\| 0\)) \};/;
const PRESS_ORDER_OK = (src) => { const n = (src.match(/Truchet\.viewToModel/g) || []).length; return n === 0 || (n === 1 && src.indexOf('Truchet.viewToModel') < src.indexOf('handleAltNetClick')); };
const DHN_WRITES = /\.push\(|\.splice\(|\.sort\(|\w\.(x|y|id) =[^=]|\+\+|--/;

console.log('\n== sketch.js: the press paths ==');
{
    const m = mp ? codeOnly(mp.body).split('\n').map(l => l.trim()).filter(Boolean) : [];
    check('mousePressed(e) takes the event', mp && mp.args === 'e');
    check('mousePressed first asks whether this is the emulated mouse of the last tap (client coordinates of the event)', m[0] === 'if (tapDetector && e && tapDetector.consumeEmulatedMouse(e.clientX, e.clientY)) return;', m[0]);
    check('...then resolves the node the way a tap does and presses: pressAt(mouseX, mouseY, \'mouse\', nodeHit(mouseX, mouseY, \'mouse\')), nothing else', m.length === 2 && m[1] === "pressAt(mouseX, mouseY, 'mouse', nodeHit(mouseX, mouseY, 'mouse'));", m.join(' | '));
    const pb = press ? codeOnly(press.body) : '';
    check('pressAt(x, y, pointerType, hit) takes its coordinates as arguments and the resolved node as the fourth', press && press.args === 'x, y, pointerType, hit');
    check('pressAt contains no mouseX / mouseY (a tap would read the stale mouse position)', press && !/mouseX|mouseY/.test(pb));
    check('pressAt keeps the old logic in the old order: bounds, Alt-net, the resolved node, closed-net refusal, free endpoint, connection', press && PRESS_HEAD.test(pb) && PRESS_ORDER_OK(pb) && /let foundId = hit\.id;/.test(pb) && /netWarpInsideNet\(netWarp, \{ x: x, y: y \}\)/.test(pb) && /invertNetWarp\(netWarp, \{ x: x, y: y \}\)/.test(pb) && /clearActiveRedoStack\(\);/.test(pb) && pb.indexOf('handleAltNetClick') < pb.indexOf('hit.id') && pb.indexOf('hit.id') < pb.indexOf('freeEndpointsEnabled') && pb.indexOf('newId') < pb.indexOf('conns.push'));
    check('the only caller of pressAt with a pointer-type string for the mouse is mousePressed; tapPress passes the tap\'s own type', count(codeOnly(sketch), "pressAt(mouseX, mouseY, 'mouse', nodeHit(mouseX, mouseY, 'mouse'))") === 1 && tp && /pressAt\(p\.x, p\.y, tap\.pointerType, nodeHit\(p\.x, p\.y, tap\.pointerType\)\);/.test(codeOnly(tp.body)));
    const t = tp ? codeOnly(tp.body).split('\n').map(l => l.trim()).filter(Boolean) : [];
    check('tapPress maps client pixels to sketch units first, refreshes the Alt-net side preview with the tap\'s own point p (a point, not x and y), and only then presses', t.length === 3 && t[0] === 'const p = clientToSketch(tap.x, tap.y);' && TAP_PREVIEW.test(t[1]) && t[2] === 'pressAt(p.x, p.y, tap.pointerType, nodeHit(p.x, p.y, tap.pointerType));', t.join(' | '));
    check('...with the same condition mouseMoved() uses for the preview (there the point is { x: mouseX, y: mouseY }), so the mouse path and the tap path update the same thing', MOUSE_PREVIEW.test(sketch));
    const c = c2s ? codeOnly(c2s.body) : '';
    check('clientToSketch is p5\'s own mapping: (client - rect) / (scrollWidth / width), the canvas inside the container', /\(clientX - r\.left\) \/ sx/.test(c) && /\(clientY - r\.top\) \/ sy/.test(c) && /cv\.scrollWidth \/ width \|\| 1/.test(c) && /cv\.scrollHeight \/ height \|\| 1/.test(c) && /#canvas-container canvas/.test(c));
}

console.log('\n== sketch.js: the nearest-node pick for mouse, touch and pen (B4b, B4c) ==');
{
    const cs = codeOnly(sketch), pb = press ? codeOnly(press.body) : '';
    const draw = (sketch.match(/\nfunction draw\(\) \{([\s\S]*?)\n\}\n/) || [, ''])[1];
    check('pickNodeAt is called exactly twice in sketch.js: in nodeHit (every press) and for the hover dot in draw()', count(cs, 'pickNodeAt(') === 2 && th && count(codeOnly(th.body), 'pickNodeAt(') === 1 && count(codeOnly(draw), 'pickNodeAt(') === 1);
    check('nodeHit is called exactly twice, from mousePressed and from tapPress - never from pressAt itself', count(cs, 'nodeHit(') === 3 /* the definition and the two calls */ && tp && count(codeOnly(tp.body), 'nodeHit(') === 1 && mp && count(codeOnly(mp.body), 'nodeHit(') === 1 && !/nodeHit|pickNodeAt|hitRadius|drawnHitNodes/.test(pb));
    check('pressAt takes the resolved node from `hit`: "let foundId = hit.id;", once', count(pb, 'foundId = hit.id') === 1 && /let foundId = hit\.id;/.test(pb));
    check('the old first-match loop is gone: no "dist(x, y, p.x, p.y)", no "< 18" and no loop over the nodes in pressAt, no "dist(x, y," anywhere in sketch.js', !/dist\(x, y, p\.x, p\.y\)/.test(cs) && !/< 18\b/.test(pb) && !/for \(let \w+ of activeNodeArr\)|activeNodeArr\.forEach|activeNodeArr\.find/.test(pb));
    check('the pressAt calls: one from mousePressed, one from tapPress (4 arguments each), no others', count(cs, "pressAt(mouseX, mouseY, 'mouse', nodeHit(") === 1 && count(cs, 'pressAt(p.x, p.y, tap.pointerType, nodeHit(') === 1 && count(cs, 'pressAt(') === 3 /* the definition and the two calls */, String(count(cs, 'pressAt(')));
    const t = th ? codeOnly(th.body) : '';
    check('nodeHit has no fallback to another rule: it needs core/pick-node.js (the script tag is checked above)', !/typeof pickNodeAt|typeof hitRadius/.test(cs));
    check('the radius: free endpoints on -> the fine radius (hitRadius(\'mouse\')), off -> by pointer type (for the mouse both are 18)', /const radius = freeEndpointsEnabled \? hitRadius\('mouse', scale\) : hitRadius\(pointerType, scale\);/.test(t));
    check('the scale is the canvas\'s own css px per sketch unit, as clientToSketch measures it (scrollWidth / width)', /cv\.scrollWidth \/ width/.test(t) && /#canvas-container canvas/.test(t));
    check('the pick runs over drawnHitNodes() at the press position and returns { id } (null when none)', /pickNodeAt\(drawnHitNodes\(\), x, y, radius\)/.test(t) && /return \{ id: n \? n\.id : null \};/.test(t));
    const d = dhn ? codeOnly(dhn.body) : '';
    check('drawnHitNodes mirrors the loop of pressAt: activeNodes(), netWarpBaseNow(), the active layer, layerNodeDrawnPosition, applyNetWarp', /const arr = activeNodes\(\), netWarp = netWarpBaseNow\(\), hitLayer = activeLayer === 'base' \? null : additionalLayers\[activeLayer\];/.test(d) && /const q = hitLayer \? layerNodeDrawnPosition\(hitLayer, nd\) : nd; const p = netWarp \? applyNetWarp\(netWarp, q\) : q;/.test(d));
    check('drawnHitNodes is read-only: it maps to NEW objects { id, x, y } and writes nothing', DHN_RETURN.test(d) && !/\.push\(|\.splice\(|\.sort\(|\w\.(x|y|id) =[^=]|\+\+|--/.test(d));
    {   // negatives for the accepted Truchet forms (I-T4): every near miss is refused
        const tapLine = "if (altNetActive && altNetPending && altNetPending.q !== undefined) altNetPending.previewSide = sideOfLine(altNetPending.p, altNetPending.q, typeof Truchet !== 'undefined' ? Truchet.viewToModel(p) : p);";
        const head = "if (x < 0 || x > width || y < 0 || y > height) return;\n", conv = "if (typeof Truchet !== 'undefined') { const m = Truchet.viewToModel({ x, y }); x = m.x; y = m.y; }\n", alt = "if (altNetActive) { handleAltNetClick(x, y); return; }";
        check('negative (pressAt): the conversion AFTER the Alt-net branch, a changed conversion and a missing bounds line are refused; the exact form in the exact order is accepted', PRESS_HEAD.test(head + conv + alt) && !PRESS_ORDER_OK(head + alt + '\n' + conv) && PRESS_ORDER_OK(head + conv + alt) && !PRESS_ORDER_OK(head + conv + alt + '\n' + conv) && !PRESS_HEAD.test(head + conv.replace('{ x, y }', '{ x: y, y: x }') + alt) && !PRESS_HEAD.test(conv + alt));
        check('negative (tapPress / mouseMoved): Truchet.viewToModel(q) instead of (p), and swapped mouse coordinates, are refused', TAP_PREVIEW.test(tapLine) && !TAP_PREVIEW.test(tapLine.replace('viewToModel(p)', 'viewToModel(q)')) && !TAP_PREVIEW.test(tapLine.replace(': p);', ': m);')) && !MOUSE_PREVIEW.test(sketch.replace('Truchet.viewToModel({ x: mouseX, y: mouseY })', 'Truchet.viewToModel({ x: mouseY, y: mouseX })')) && MOUSE_PREVIEW.test(sketch));
        check('negative (drawnHitNodes): another offset in the returned object, and a write into the shift or the result, are refused (the read-only regex still catches a write)', !DHN_RETURN.test(d.replace('(shift?.x || 0)', '(shift?.x || 1)')) && DHN_WRITES.test(d + ' shift.x = 0;') && DHN_WRITES.test(d + ' p.y = 1;') && !DHN_WRITES.test(d));
    }
    const dc = codeOnly(draw);
    check('hover: ONE red dot, chosen by the same pickNodeAt over the same drawnHitNodes() as a click, at HOVER_RADIUS', /const hovered = \(hoverOn && !markerHidden\) \? pickNodeAt\(drawnHitNodes\(\), mouseX, mouseY, HOVER_RADIUS\) : null;/.test(dc) && /const hoverId = hovered \? hovered\.id : null;/.test(dc) && count(cs, 'pickNodeAt(drawnHitNodes(), ') === 2 /* the hover and nodeHit: one list, one rule */ && count(cs, 'function drawnHitNodes') === 1);
    check('...both dot loops (base and the active layer) colour red by that id; the old "every dot within 10 units" test is gone', count(dc, 'nd.id === hoverId || ') === 2 && count(dc, ' ? color(220, 0, 0) : (nd.free ? color(30, 110, 220) : color(0))') === 2 /* task 182: hover OR the start of an open line */ && !/dist\(mouseX, mouseY, p\.x, p\.y\)/.test(dc) && !/d < 10/.test(dc));
    check('...and the hover radius is the unchanged 10 units, a named constant', count(cs, 'const HOVER_RADIUS = 10;') === 1);
}

console.log(`\n${checks - failures}/${checks} checks passed`);
console.log(failures ? 'FAIL' : 'PASS');
process.exit(failures ? 1 : 0);
