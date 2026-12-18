/*
 * ui-icons.js - task 319a: the icons of the studio as one object, for pages that build their buttons in JavaScript (the register, from task 319b on).
 *
 * UI_ICONS.<name> is the markup of ONE icon: an <svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"> with no title (the name sits on the
 * button: aria-label and title). Stroke and size come from .ico in style.css (stroke currentColor, no fill), so a button's colour is the icon's colour.
 *   - The first ten are COPIES of the markup in index.html (path data not redrawn): tools/ui/test-ui-icons.js compares each with the page (whitespace and attribute order
 *     do not matter). If the studio icon changes, change it here too; the test names the icon that differs.
 *   - The last six are new in the same style (viewBox 0 0 24 24, stroke currentColor, no fill); the test checks the style.
 * order, size and net carry the class stepper-icon as in the page (they sit in a .stepper there); the others are plain .ico.
 * Plain global script, no ES module. gallery.html loads it from task 319b on; Node can require() it (module.exports) for the test.
 */
'use strict';
var UI_ICONS = {
    // index.html, the Dreieck button of #nav-shapes (data-shape="triangle")
    triangle: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5 L21 19.5 H3 Z"/></svg>',
    // index.html, the Quadrat button of #nav-shapes (data-shape="square")
    square: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="4.5" width="15" height="15"/></svg>',
    // index.html, the Sechseck button of #nav-shapes (data-shape="hex")
    hex: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 L20 7.5 V16.5 L12 21 L4 16.5 V7.5 Z"/></svg>',
    // index.html, the icon of the Ordnung stepper #nav-node-stepper (nine dots)
    order: '<svg class="ico stepper-icon" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor" stroke="none"><circle cx="6" cy="6" r="1.5"/><circle cx="6" cy="12" r="1.5"/><circle cx="6" cy="18" r="1.5"/><circle cx="12" cy="6" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="18" r="1.5"/><circle cx="18" cy="6" r="1.5"/><circle cx="18" cy="12" r="1.5"/><circle cx="18" cy="18" r="1.5"/></g></svg>',
    // index.html, the up chevron of the Ordnung stepper (button title "Ordnung höher")
    chevronUp: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15 L12 9 L18 15"/></svg>',
    // index.html, the down chevron of the Ordnung stepper (button title "Ordnung niedriger")
    chevronDown: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9 L12 15 L18 9"/></svg>',
    // index.html, #btn-sym-rotation (arc with arrow: Drehung)
    symRotation: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 12 A7.5 7.5 0 1 1 17.3 6.7"/><path d="M19.5 4.5 V8.7 H15.3"/></svg>',
    // index.html, #btn-sym-mirror (dashed axis, two triangles: Spiegelung)
    symMirror: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 V21" stroke-dasharray="2 3"/><path d="M9 7 L3.5 12 L9 17 Z"/><path d="M15 7 L20.5 12 L15 17 Z"/></svg>',
    // index.html, the icon of the Größe stepper #nav-size-stepper (corners)
    size: '<svg class="ico stepper-icon" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9 V4 H9 M15 4 H20 V9 M20 15 V20 H15 M9 20 H4 V15"/></svg>',
    // index.html, the icon of the Netzart stepper #net-art-stepper (square with a cross)
    net: '<svg class="ico stepper-icon" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4 H20 V20 H4 Z M4 12 H20 M12 4 V20"/></svg>',
    // search (Lupe): new in task 319a, in the .ico style; circle cx 11 cy 11 r 6 and the handle
    search: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="M16 16 L20 20"/></svg>',
    // mirror-equal (Spiegelgleich): new in task 319a; the dashed axis of symMirror with ONE triangle standing on it
    mirrorEqual: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 V21" stroke-dasharray="2 3"/><path d="M7 17 L12 7 L17 17 Z"/></svg>',
    // one per picture (task 320c): two squares of the same picture, one behind the other: only the front one is drawn whole. Plain .ico style: paths only, no fill, no stroke attribute
    onePerPicture: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9 H16 V20 H4 Z"/><path d="M8 9 V4 H20 V15 H16"/></svg>',
    // length, short (Länge 1 of 3): new in task 319a; a horizontal line of 6 units
    length1: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 12 H15"/></svg>',
    // length, medium (Länge 2 of 3): new in task 319a; a horizontal line of 12 units
    length2: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12 H18"/></svg>',
    // length, long (Länge 3 of 3): new in task 319a; a horizontal line of 18 units
    length3: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12 H21"/></svg>',
    // mesh edge (Netzrand): new in task 319c; the square with a cross of the net icon, as a plain .ico (no stepper-icon class) for a button
    mesh: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4 H20 V20 H4 Z M4 12 H20 M12 4 V20"/></svg>',
    // close (task 319f): the cross of a notice (ui.js NOTICE_X), for the close button of the search message field
    close: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6 L18 18 M18 6 L6 18"/></svg>',
    // Formorgel (task 323b): play (triangle to the right), dice (rounded square, three eyes on the diagonal), history (clock with a turn-back arrow), chevronLeft / chevronRight (the mirror of chevronUp's family)
    play: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5 L19 12 L8 19 Z"/></svg>',
    dice: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5 H17 A2.5 2.5 0 0 1 19.5 7 V17 A2.5 2.5 0 0 1 17 19.5 H7 A2.5 2.5 0 0 1 4.5 17 V7 A2.5 2.5 0 0 1 7 4.5 Z"/><circle cx="9" cy="9" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="15" cy="15" r="1"/></svg>',
    history: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="13" cy="12" r="7"/><path d="M13 8 V12 L16 14"/><path d="M3 5 V9 H7"/></svg>',
    chevronLeft: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6 L9 12 L15 18"/></svg>',
    chevronRight: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6 L15 12 L9 18"/></svg>',
    // task 323c: the four criteria of the Form organ. Square frames are paths (M4.5 4.5 H19.5 V19.5 H4.5 Z), as everywhere in this file: only path and circle, no fill, no stroke attribute
    // Closed: a closed loop (a rhombus) with one node on it, no open end
    critClosed: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5 L19.5 12 L12 19.5 L4.5 12 Z"/><circle cx="19.5" cy="12" r="1.5"/></svg>',
    // Touches edge: the frame and one line that ends on it
    critEdge: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 4.5 H19.5 V19.5 H4.5 Z"/><path d="M8 16 L19.5 8.5"/></svg>',
    // Centre dense: the frame and many lines crossing in the middle
    critCentreDense: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 4.5 H19.5 V19.5 H4.5 Z"/><path d="M12 7.5 V16.5 M7.5 12 H16.5 M8.8 8.8 L15.2 15.2 M15.2 8.8 L8.8 15.2"/></svg>',
    // Centre open: the frame and lines only in the corners, the middle stays empty
    critCentreOpen: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 4.5 H19.5 V19.5 H4.5 Z"/><path d="M4.5 9 L9 4.5 M19.5 9 L15 4.5 M4.5 15 L9 19.5 M19.5 15 L15 19.5"/></svg>',
    // task 323d: the criteria about the ADDED line. No frame (the frame marks the criteria about the cell). Family: two nodes joined by two lines (one straight, one bent): two lines between the same node numbers
    critFamily: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="14" r="1.5"/><circle cx="18" cy="14" r="1.5"/><path d="M7.5 14 H16.5"/><path d="M7 12.5 Q12 4 17 12.5"/></svg>',
    // Shares a node: two lines that meet in one node
    critNode: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9" r="1.5"/><path d="M5 19 L11 10.2 M13 10.2 L19 19"/></svg>',
    // Parallel: two parallel diagonals, the short one half as long as the long one, side by side (a line beside a line; no frame, no node)
    critParallel: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12 L10 6"/><path d="M8 20 L20 8"/></svg>',
    // Same turn: four bent wings from one point that all bend the same way (a pinwheel); no frame, no arrow head (symRotation has one), the strokes are curves (Q), not the straight strokes of critCentreDense
    critTurn: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12 Q12 5 18 5"/><path d="M12 12 Q12 19 6 19"/><path d="M12 12 Q19 12 19 18"/><path d="M12 12 Q5 12 5 6"/></svg>',
};
if (typeof module !== 'undefined' && module.exports) module.exports = UI_ICONS;
