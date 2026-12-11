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

  function postForm(form, fields) {
    var status = form.querySelector("[data-form-status]");
    var bot = form.querySelector("input[name=bot-field]");
    if (bot && bot.value) return;
    var body = new URLSearchParams();
    Object.keys(fields).forEach(function (key) {
      body.set(key, fields[key]);
    });
    status.textContent = "Saving.";
    fetch("/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString()
    }).then(function (res) {
      if (!res.ok) throw new Error("bad");
      form.reset();
      status.textContent = form.getAttribute("data-success");
    }).catch(function () {
      status.textContent = "That did not save. Email hello@neatlynash.com.";
    });
  }

  function bindNotify() {
    var form = document.querySelector("[data-notify-form]");
    if (!form) return;
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var address = (form.querySelector("input[type=email]") || {}).value || "";
      postForm(form, { "form-name": "notify", email: address });
    });
  }

  function bindDelete() {
    var form = document.querySelector("[data-delete-form]");
    if (!form) return;
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var who = (form.querySelector("input[name=email]") || {}).value || "";
      var note = (form.querySelector("textarea[name=note]") || {}).value || "";
      postForm(form, { "form-name": "delete", email: who, note: note });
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
