(function () {
  var cfg = window.NEATLYOS || {};

  function ready(fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn);
    else fn();
  }

  function fillStores() {
    var stores = document.querySelectorAll("[data-store]");
    var anyMissing = false;
    stores.forEach(function (node) {
      var key = node.getAttribute("data-store");
      var url = (cfg[key] || "").trim();
      if (!url) {
        anyMissing = true;
        var soon = document.createElement("span");
        soon.className = "store store-soon";
        soon.textContent = node.getAttribute("data-label") + ". Coming soon";
        node.replaceWith(soon);
        return;
      }
      node.href = url;
      node.rel = "noopener";
    });
    var notify = document.querySelector("[data-notify]");
    if (notify) notify.hidden = !anyMissing && stores.length > 0;
  }

  function fillPrice() {
    var price = document.querySelector("[data-plan-price]");
    var name = document.querySelector("[data-plan-name]");
    var note = document.querySelector("[data-plan-note]");
    var plan = cfg.pricing || {};
    if (name && plan.name) name.textContent = plan.name;
    if (price && plan.price) {
      price.textContent = plan.period ? plan.price + " " + plan.period : plan.price;
    }
    if (note && plan.note) note.textContent = plan.note;
  }

  function fillEmail() {
    var email = (cfg.supportEmail || "").trim();
    if (!email) return;
    document.querySelectorAll("[data-support-email]").forEach(function (node) {
      if (node.tagName === "A") {
        node.href = "mailto:" + email;
        node.textContent = email;
        return;
      }
      var link = document.createElement("a");
      link.href = "mailto:" + email;
      link.textContent = email;
      node.replaceWith(link);
    });
  }

  function fillAppLinks() {
    var live = (cfg.currentAppUrl || "").trim();
    if (!live) return;
    document.querySelectorAll("[data-app-link]").forEach(function (node) {
      node.href = live;
    });
  }

  function bindNotify() {
    var form = document.querySelector("[data-notify-form]");
    if (!form) return;
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var status = form.querySelector("[data-form-status]");
      var address = (form.querySelector("input[type=email]") || {}).value || "";
      var endpoint = (cfg.notifyEndpoint || "").trim();
      var email = (cfg.supportEmail || "").trim();
      if (endpoint) {
        status.textContent = "This form is set to post to " + endpoint + ". That connection is not built on this page yet.";
        return;
      }
      if (email && address) {
        window.location.href = "mailto:" + email + "?subject=" + encodeURIComponent("Tell me when Neatly OS is in the App Store") + "&body=" + encodeURIComponent(address);
        status.textContent = "Your mail app should open with this address. Nothing is stored on this site.";
        return;
      }
      status.textContent = "This page does not store email addresses. Use the support address when you want a note at launch.";
    });
  }

  function bindDelete() {
    var form = document.querySelector("[data-delete-form]");
    if (!form) return;
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var status = form.querySelector("[data-form-status]");
      var email = (cfg.supportEmail || "").trim();
      var who = (form.querySelector("input[name=email]") || {}).value || "";
      var note = (form.querySelector("textarea[name=note]") || {}).value || "";
      if (!email) {
        status.textContent = "No support address is set. On iPhone, delete the app to remove what is stored on that phone. This site does not delete anything by itself.";
        return;
      }
      window.location.href = "mailto:" + email + "?subject=" + encodeURIComponent("Delete my Neatly OS account") + "&body=" + encodeURIComponent(note + "\n\nAccount email: " + who);
      status.textContent = "Your mail app should open. This site does not delete anything by itself.";
    });
  }

  ready(function () {
    fillStores();
    fillPrice();
    fillEmail();
    fillAppLinks();
    bindNotify();
    bindDelete();
  });
})();
