// Task 319a: the building blocks of the studio look for pages that are not the studio (the register, from 319b on). A Node test of the source tree: no browser.
//   node tools/ui/test-ui-icons.js
//   UI_ICONS_JS=... STYLE_CSS=... INDEX_HTML=... node tools/ui/test-ui-icons.js        (sabotage runs: another file in place of the real one)
//
//  1. ui-icons.js: UI_ICONS holds the eighteen named icons (task 320c: onePerPicture); every icon is ONE <svg class="ico" ... aria-hidden="true"> with no title.
//  2. The ten studio icons are the markup of index.html (compared normalised: no matter the white space, the attribute order, <path/> or <path></path>); the path data is not redrawn.
//  3. The six new icons follow the .ico style: viewBox 0 0 24 24, no fill / stroke attribute (stroke currentColor and fill none come from .ico in style.css, which is checked), no title.
//  4. style.css: the block between 319a-icon-btn-begin / -end holds the same rules, with the same declarations, as the inline <style> of index.html (.icon-btn, the hover rule, .icon-btn svg,
//     .icon-btn.active). It is the base the studio keeps winning with its inline copy; neither mentions html.ph or a .ph- class (the phone block is test-phone-config.js's).
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const read = (env, rel) => fs.readFileSync(process.env[env] || path.join(ROOT, rel), 'utf8');
const HTML = read('INDEX_HTML', 'index.html'), CSS = read('STYLE_CSS', 'style.css');
const UI_ICONS = require(path.resolve(process.env.UI_ICONS_JS || path.join(ROOT, 'ui-icons.js')));

let failures = 0, checks = 0;
const check = (name, ok, detail) => { checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); };
const T = (name, fn) => { try { fn(); } catch (e) { check(name, false, 'threw: ' + String(e && e.stack).slice(0, 300)); } };

// ---- the normal form of a piece of SVG: every element as <name sorted attributes> ... </name>; <x/> and <x></x> are the same ----------------------------------------------------------------------
function normal(svg) {
    const out = [];
    svg.replace(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g, (all, close, name, attrs, self) => {
        if (close) { out.push('</' + name + '>'); return all; }
        const list = [];
        attrs.replace(/([A-Za-z:-]+)\s*=\s*"([^"]*)"/g, (m, k, v) => { list.push(k + '="' + v.replace(/\s+/g, ' ').trim() + '"'); return m; });
        out.push('<' + name + (list.length ? ' ' + list.sort().join(' ') : '') + '>');
        if (self) out.push('</' + name + '>');
        return all;
    });
    return out.join('');
}
// the page's markup of an icon: the first <svg ...</svg> after the anchor; the three shape buttons are looked for inside #nav-shapes (the layer rows hold the same data-shape names)
function pageSvg(anchor) {
    const from = /^data-shape/.test(anchor) ? HTML.indexOf('id="nav-shapes"') : 0;
    const i = HTML.indexOf(anchor, from);
    if (i < 0) throw Error('anchor not in index.html: ' + anchor);
    const a = HTML.indexOf('<svg', i), b = HTML.indexOf('</svg>', a);
    return HTML.slice(a, b + 6);
}
const STUDIO = { triangle: 'data-shape="triangle"', square: 'data-shape="square"', hex: 'data-shape="hex"', order: 'id="nav-node-stepper"', chevronUp: 'title="Ordnung höher"', chevronDown: 'title="Ordnung niedriger"',
    symRotation: 'id="btn-sym-rotation"', symMirror: 'id="btn-sym-mirror"', size: 'id="nav-size-stepper"', net: 'id="net-art-stepper"' };
const NEW = ['search', 'mirrorEqual', 'length1', 'length2', 'length3', 'mesh', 'close', 'onePerPicture', 'play', 'dice', 'history', 'chevronLeft', 'chevronRight', 'critClosed', 'critEdge', 'critCentreDense', 'critCentreOpen', 'critFamily', 'critNode', 'critParallel', 'critTurn'];

T('names', () => {
    const want = Object.keys(STUDIO).concat(NEW), have = Object.keys(UI_ICONS);
    check('UI_ICONS has exactly the 31 icons (ten of the studio, twenty-one new; task 319f: close, task 320c: onePerPicture, task 323b: play, dice, history, chevronLeft, chevronRight, task 323c: critClosed, critEdge, critCentreDense, critCentreOpen, task 323d: critFamily, critNode, critParallel, critTurn), in no other names', want.length === have.length && want.every(n => have.includes(n)), have.join(','));
    check('every icon is ONE <svg class="ico" ...> element with aria-hidden="true", no <title>, no id, no script', have.every(n => { const s = UI_ICONS[n]; return typeof s === 'string' && /^<svg class="ico( stepper-icon)?" /.test(s) && /<\/svg>$/.test(s) && (s.match(/<svg/g) || []).length === 1 && /aria-hidden="true"/.test(s) && !/<title|\sid=|<script/.test(s); }));
});

T('studio icons', () => {
    for (const [name, anchor] of Object.entries(STUDIO)) {
        const mine = UI_ICONS[name] || '', page = pageSvg(anchor);
        check(`${name}: the markup is the one of index.html (${anchor})`, normal(mine) === normal(page), normal(mine) === normal(page) ? undefined : '\n    ui-icons: ' + normal(mine) + '\n    index   : ' + normal(page));
    }
});

T('new icons', () => {
    check('task 323b: play is the triangle M8 5 L19 12 L8 19 Z; chevronLeft M15 6 L9 12 L15 18 and chevronRight M9 6 L15 12 L9 18 are mirror images; the dice has three eyes (circles) and a rounded-square path; history has a circle and the clock hands',
        /d="M8 5 L19 12 L8 19 Z"/.test(UI_ICONS.play || '') && /d="M15 6 L9 12 L15 18"/.test(UI_ICONS.chevronLeft || '') && /d="M9 6 L15 12 L9 18"/.test(UI_ICONS.chevronRight || '')
        && (UI_ICONS.dice.match(/<circle/g) || []).length === 3 && /<path d="M7 4.5 H17 A2.5/.test(UI_ICONS.dice) && /<circle cx="13" cy="12" r="7"\/>/.test(UI_ICONS.history) && /M13 8 V12 L16 14/.test(UI_ICONS.history));
    check('task 323c: the criteria icons: critClosed is a closed rhombus (ends in Z) with one node (one circle); critEdge, critCentreDense and critCentreOpen share the square frame, critEdge has a line ending ON the frame (x 19.5), critCentreDense has four strokes crossing in the middle (12,12), critCentreOpen has four corner strokes and nothing at 12,12',
        /M12 4\.5 L19\.5 12 L12 19\.5 L4\.5 12 Z/.test(UI_ICONS.critClosed) && (UI_ICONS.critClosed.match(/<circle/g) || []).length === 1
        && ['critEdge', 'critCentreDense', 'critCentreOpen'].every(n => /d="M4\.5 4\.5 H19\.5 V19\.5 H4\.5 Z"/.test(UI_ICONS[n])) && /M8 16 L19\.5 8\.5/.test(UI_ICONS.critEdge)
        && /M12 7\.5 V16\.5 M7\.5 12 H16\.5/.test(UI_ICONS.critCentreDense) && /M4\.5 9 L9 4\.5/.test(UI_ICONS.critCentreOpen) && !/12 7\.5|7\.5 12/.test(UI_ICONS.critCentreOpen));
    check('task 323d: the line criteria carry NO frame (the frame marks the cell criteria); critFamily is two nodes (circles) joined by a straight line and a bent one (Q), critNode is one node (circle) and two lines meeting under it',
        ['critFamily', 'critNode'].every(n => !/4\.5 4\.5 H19\.5/.test(UI_ICONS[n])) && (UI_ICONS.critFamily.match(/<circle/g) || []).length === 2 && /M8 14 H16/.test(UI_ICONS.critFamily) && /Q12 4 17 12"/.test(UI_ICONS.critFamily) && (UI_ICONS.critFamily.match(/r="2"/g) || []).length === 2
        && (UI_ICONS.critNode.match(/<circle/g) || []).length === 1 && /M5 19 L11 10\.2 M13 10\.2 L19 19/.test(UI_ICONS.critNode));
    check('task 323d: critParallel is two parallel diagonals, the second twice as long as the first, no frame and no node',
        !/4\.5 4\.5 H19\.5/.test(UI_ICONS.critParallel) && (UI_ICONS.critParallel.match(/<path/g) || []).length === 2 && !/<circle/.test(UI_ICONS.critParallel) && /M4 12 L10 6/.test(UI_ICONS.critParallel) && /M8 20 L20 8/.test(UI_ICONS.critParallel));
    check('task 323d: critTurn is four bent wings (Q) from the point 12,12, no frame, no circle, no straight stroke and no arrow head',
        !/4\.5 4\.5 H19\.5/.test(UI_ICONS.critTurn) && (UI_ICONS.critTurn.match(/<path d="M12 12 Q/g) || []).length === 4 && (UI_ICONS.critTurn.match(/<path/g) || []).length === 4 && !/<circle| L| H| V/.test(UI_ICONS.critTurn.replace(/^<svg[^>]*>/, '')));
    check('mesh (task 319c) is the square with a cross of the net icon (M4 4 H20 V20 H4 Z M4 12 H20 M12 4 V20) as a plain .ico: no stepper-icon class', /d="M4 4 H20 V20 H4 Z M4 12 H20 M12 4 V20"/.test(UI_ICONS.mesh || '') && !/stepper-icon/.test(UI_ICONS.mesh || ''));
    for (const name of NEW) {
        const s = UI_ICONS[name] || '', head = (/^<svg[^>]*>/.exec(s) || [''])[0];
        check(`${name}: viewBox 0 0 24 24, no fill and no stroke attribute on any element (the colour is the button's: stroke currentColor from .ico), only path / circle shapes`, /viewBox="0 0 24 24"/.test(head) && !/\sfill=|\sstroke=/.test(s) && /^(<(path|circle)\b[^>]*\/>)+$/.test(s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')), s);
    }
    const ico = /(?:^|\n)\.ico\s*\{([^}]*)\}/.exec(CSS);
    check('.ico in style.css: fill none and stroke currentColor (what the new icons rely on)', !!ico && /fill:\s*none/.test(ico[1]) && /stroke:\s*currentColor/.test(ico[1]));
    check('search is circle cx 11 cy 11 r 6 plus M16 16 L20 20; the three lengths are M9 12 H15, M6 12 H18, M3 12 H21; mirrorEqual is the dashed axis M12 3 V21 and the triangle M7 17 L12 7 L17 17 Z',
        /<circle cx="11" cy="11" r="6"\/>/.test(UI_ICONS.search || '') && /d="M16 16 L20 20"/.test(UI_ICONS.search || '') && /d="M9 12 H15"/.test(UI_ICONS.length1 || '') && /d="M6 12 H18"/.test(UI_ICONS.length2 || '') && /d="M3 12 H21"/.test(UI_ICONS.length3 || '')
        && /d="M12 3 V21"/.test(UI_ICONS.mirrorEqual || '') && /stroke-dasharray=/.test(UI_ICONS.mirrorEqual || '') && /d="M7 17 L12 7 L17 17 Z"/.test(UI_ICONS.mirrorEqual || ''));
});

// ---- CSS ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
// A small reader: rules and one level of @media; returns [{media, selector, decl: {prop: value}}] in source order.
function rules(text) {
    text = text.replace(/\/\*[\s\S]*?\*\//g, '');
    const out = [];
    const body = (s, media) => {
        let i = 0;
        while (i < s.length) {
            const o = s.indexOf('{', i); if (o < 0) break;
            const head = s.slice(i, o).trim();
            let depth = 1, j = o + 1; while (j < s.length && depth) { if (s[j] === '{') depth++; else if (s[j] === '}') depth--; j++; }
            const inner = s.slice(o + 1, j - 1);
            if (/^@media/.test(head)) body(inner, head.replace(/\s+/g, ' ')); else if (!/^@/.test(head)) {
                const decl = {}; inner.split(';').forEach(d => { const k = d.indexOf(':'); if (k > 0) decl[d.slice(0, k).trim()] = d.slice(k + 1).trim().replace(/\s+/g, ' '); });
                out.push({ media, selector: head.replace(/\s+/g, ' '), decl });
            }
            i = j;
        }
    };
    body(text, '');
    return out;
}
const KEYS = [['', '.icon-btn'], ['@media (hover: hover)', '.icon-btn:hover'], ['', '.icon-btn svg'], ['', '.icon-btn.active']];

T('icon-btn', () => {
    const inline = rules((HTML.match(/<style[^>]*>([\s\S]*?)<\/style>/g) || []).join('\n').replace(/<\/?style[^>]*>/g, ''));
    const m = /\/\* 319a-icon-btn-begin \*\/([\s\S]*?)\/\* 319a-icon-btn-end \*\//.exec(CSS);
    check('style.css has the block 319a-icon-btn-begin ... 319a-icon-btn-end', !!m);
    const mine = rules(m ? m[1] : '');
    for (const [media, sel] of KEYS) {
        const a = inline.filter(r => r.media === media && r.selector === sel), b = mine.filter(r => r.media === media && r.selector === sel);
        check(`${sel}${media ? ' in ' + media : ''}: one rule in index.html's <style> and one in the style.css block, with the same properties and values`, a.length === 1 && b.length === 1 && JSON.stringify(Object.entries(a[0].decl).sort()) === JSON.stringify(Object.entries(b[0].decl).sort()),
            a.length + '/' + b.length + (a.length === 1 && b.length === 1 ? ' ' + Object.keys(Object.assign({}, a[0].decl, b[0].decl)).filter(k => a[0].decl[k] !== b[0].decl[k]).map(k => k + ': ' + a[0].decl[k] + ' vs ' + b[0].decl[k]).join('; ') : ''));
    }
    check('the style.css block holds those four rules and nothing else', mine.length === KEYS.length);
    check('the block mentions neither html.ph nor a .ph- class (the phone rules stay in the phone block of style.css)', !!m && !/html\.ph|\.ph-/.test(m[1]));
});

console.log(`\n${checks - failures}/${checks} checks passed`);
console.log(failures ? 'FAIL' : 'PASS');
process.exit(failures ? 1 : 0);
