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
    document.querySelectorAll("[data-support-email]").forEach(function (node) {
      if (!email) return;
      var link = document.createElement("a");
      link.href = "mailto:" + email;
      link.textContent = email;
      node.replaceWith(link);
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
        window.location.href = "mailto:" + email + "?subject=" + encodeURIComponent("Tell me when Neatly OS is in the store") + "&body=" + encodeURIComponent(address);
        status.textContent = "Your mail app should open with this address. Nothing is stored on this site.";
        return;
      }
      status.textContent = "[PLACEHOLDER: launch list] This page does not store email addresses yet.";
    });
  }

  function bindAuth() {
    var form = document.querySelector("[data-auth-form]");
    if (!form) return;
    var title = document.querySelector("[data-auth-title]");
    function setMode() {
      if (title) title.textContent = window.location.hash === "#create" ? "Create account" : "Log in";
    }
    setMode();
    window.addEventListener("hashchange", function () {
      setMode();
      var status = form.querySelector("[data-form-status]");
      if (status) status.textContent = "";
    });
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var status = form.querySelector("[data-form-status]");
      var live = (cfg.currentAppUrl || cfg.appUrl || "").trim();
      status.textContent = "Email and password are not connected. The book that is live today signs in with a username and password kept on the phone. Open it at " + live + ".";
    });
  }

  function bindDelete() {
    var form = document.querySelector("[data-delete-form]");
    if (!form) return;
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var status = form.querySelector("[data-form-status]");
      var email = (cfg.supportEmail || "").trim();
      if (!email) {
        status.textContent = "[PLACEHOLDER: delete account] There is no delete-account flow in the app, and no support address is set on this page.";
        return;
      }
      var who = (form.querySelector("input[name=email]") || {}).value || "";
      window.location.href = "mailto:" + email + "?subject=" + encodeURIComponent("Delete my Neatly OS account") + "&body=" + encodeURIComponent("Please delete the account for " + who + ".");
      status.textContent = "Your mail app should open. This site does not delete anything by itself.";
    });
  }

  ready(function () {
    fillStores();
    fillPrice();
    fillEmail();
    bindNotify();
    bindAuth();
    bindDelete();
  });
})();
