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

  function bindLogin() {
    var live = (cfg.currentAppUrl || "https://app.neatlyos.com").trim();
    document.querySelectorAll("[data-login-form]").forEach(function (form) {
      form.action = live;
    });
    document.querySelectorAll("[data-open-login]").forEach(function (node) {
      node.addEventListener("click", function (event) {
        if (document.querySelector("main [data-login-form]")) return;
        event.preventDefault();
        var panel = document.getElementById("login-panel");
        if (!panel) {
          panel = document.createElement("dialog");
          panel.id = "login-panel";
          panel.className = "login-panel";
          panel.setAttribute("aria-labelledby", "login-title");
          panel.innerHTML =
            '<form method="get" data-login-form>' +
            '<h2 id="login-title">Log in</h2>' +
            '<p>Your password stays in the app. This page does not take it. Continue opens the app with your username filled in.</p>' +
            '<label>Username<input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required maxlength="40"></label>' +
            '<div class="cta-row"><button type="submit">Continue</button><button class="button-quiet" type="button" data-close-login>Close</button></div>' +
            "</form>";
          document.body.appendChild(panel);
          panel.querySelector("[data-login-form]").action = live;
          panel.querySelector("[data-close-login]").addEventListener("click", function () {
            panel.close();
          });
        }
        if (panel.showModal) panel.showModal();
      });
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
    bindLogin();
    bindNotify();
    bindDelete();
  });
})();
