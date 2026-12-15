/**
 * gallery-register-worker.js - task 319d: the web worker of the register (gallery.html). It loads the core files of the signature (the same list as tools/signature/load.js) and
 * gallery-register.js, then hands the messages to regWorkerMain (gallery-register.js). It computes nothing of its own: the register asks for a page, a found form or the form of a
 * selection (regViewPage, regFindPlain, regSelPlain) and gets plain data back, so no net is built on the main thread.
 * The cache name (?v=) of its own URL (data-worker of the script tag in gallery.html) is given to every file it loads.
 */
'use strict';
(function () {
    const v = /^\?v=[0-9a-z]+$/.test(self.location.search) ? self.location.search : '';
    // the few p5 names the core reads when a function runs (as the sandbox of tools/signature/load.js)
    self.radians = d => d * Math.PI / 180; self.degrees = r => r * 180 / Math.PI;
    self.cos = Math.cos; self.sin = Math.sin; self.sqrt = Math.sqrt; self.atan2 = Math.atan2; self.abs = Math.abs; self.PI = Math.PI;
    self.dist = (a, b, c, d) => Math.hypot(c - a, d - b);
    importScripts('core/forms.js' + v, 'core/symmetry.js' + v, 'core/orbits.js' + v, 'core/catalog.js' + v, 'core/export.js' + v, 'core/signature.js' + v, 'gallery-register.js' + v);   // REG_WORKER_FILES
    regWorkerMain(self);
})();
