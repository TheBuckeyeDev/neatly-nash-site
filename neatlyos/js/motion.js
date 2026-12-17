/* Head script. Adds motion classes before first paint when the visitor allows motion. */
(function () {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var script = document.currentScript;
  var mode = script && script.getAttribute("data-motion");
  var root = document.documentElement;
  root.classList.add("pe-play");
  if (mode === "hero") root.classList.add("hero-play");
})();
