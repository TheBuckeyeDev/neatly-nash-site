// Runs even when the app bundle never starts. CSP allows this file (script-src 'self').
// 2500 matches OPEN_WAIT_MS in src/lib/product.ts.
(function () {
  window.setTimeout(function () {
    var gate = document.querySelector("[data-opening]");
    if (!gate) return;
    var note = gate.querySelector("[data-opening-note]");
    var slow = gate.querySelector("[data-opening-slow]");
    var retry = gate.querySelector("[data-opening-retry]");
    if (note) note.hidden = true;
    if (slow) slow.hidden = false;
    if (retry) retry.hidden = false;
  }, 2500);
})();
