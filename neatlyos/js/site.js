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

  function postForm(form, fields, endpoint) {
    var status = form.querySelector("[data-form-status]");
    var bot = form.querySelector("input[name=bot-field]");
    if (bot && bot.value) return;
    var body = new URLSearchParams();
    Object.keys(fields).forEach(function (key) {
      body.set(key, fields[key]);
    });
    if (bot) body.set("bot-field", bot.value || "");
    var url = endpoint || form.getAttribute("action") || "/";
    status.textContent = "Saving.";
    fetch(url, {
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

  function bindNav() {
    document.querySelectorAll(".nav-toggle").forEach(function (btn) {
      var nav = document.getElementById(btn.getAttribute("aria-controls"));
      if (!nav) return;
      btn.addEventListener("click", function () {
        var open = btn.getAttribute("aria-expanded") === "true";
        btn.setAttribute("aria-expanded", open ? "false" : "true");
        btn.textContent = open ? "Menu" : "Close";
        nav.classList.toggle("is-open", !open);
      });
    });
  }

  function bindNotify() {
    document.querySelectorAll("[data-notify-open]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var targetId = btn.getAttribute("aria-controls");
        var form = targetId ? document.getElementById(targetId) : btn.parentElement.querySelector("[data-notify-form]");
        if (!form) return;
        form.classList.add("is-open");
        btn.setAttribute("aria-expanded", "true");
        var input = form.querySelector("input[type=email]");
        if (input) input.focus();
      });
    });
    document.querySelectorAll("[data-notify-form]").forEach(function (form) {
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        var address = (form.querySelector("input[type=email]") || {}).value || "";
        postForm(form, {
          "form-name": "notify",
          email: address,
          page: location.pathname || "/"
        }, "/api/notify");
      });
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

  function bindReveal() {
    if (!document.documentElement.classList.contains("motion")) return;
    var nodes = document.querySelectorAll("[data-reveal]");
    if (!nodes.length) return;
    if (!("IntersectionObserver" in window)) {
      nodes.forEach(function (node) { node.classList.add("is-in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        io.unobserve(entry.target);
      });
    }, { threshold: 0, rootMargin: "0px 0px -32px 0px" });
    nodes.forEach(function (node) { io.observe(node); });
  }

  function mountLottie(slot, src) {
    var box = document.createElement("div");
    box.className = "motion-lottie";
    function run(lottie) {
      slot.appendChild(box);
      slot.classList.add("is-ready");
      slot.removeAttribute("aria-hidden");
      lottie.loadAnimation({
        container: box,
        renderer: "svg",
        loop: true,
        autoplay: true,
        path: src
      });
    }
    if (window.lottie) {
      run(window.lottie);
      return;
    }
    var script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/lottie-web@5.12.2/build/player/lottie_light.min.js";
    script.onload = function () {
      if (window.lottie) run(window.lottie);
    };
    script.onerror = function () {
      slot.classList.remove("is-ready");
    };
    document.head.appendChild(script);
  }

  function bindMotion() {
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function srcOf(slot) {
      return (slot.getAttribute("data-src") || "").trim();
    }
    function mount(slot) {
      if (slot.dataset.mounted) return;
      var src = srcOf(slot);
      if (!src) return;
      slot.dataset.mounted = "1";
      var poster = (slot.getAttribute("data-poster") || "").trim();
      var alt = slot.getAttribute("data-alt") || "";
      if (reduce) {
        if (!poster) return;
        var still = document.createElement("img");
        still.className = "motion-poster";
        still.alt = alt;
        still.src = poster;
        slot.appendChild(still);
        slot.classList.add("is-ready");
        slot.removeAttribute("aria-hidden");
        return;
      }
      var path = src.split("?")[0].toLowerCase();
      if (path.endsWith(".json") || path.endsWith(".lottie")) {
        mountLottie(slot, src);
        return;
      }
      var video = document.createElement("video");
      video.muted = true;
      video.defaultMuted = true;
      video.loop = true;
      video.playsInline = true;
      video.setAttribute("muted", "");
      video.setAttribute("playsinline", "");
      video.preload = slot.hasAttribute("data-eager") ? "auto" : "none";
      if (poster) video.poster = poster;
      if (alt) video.setAttribute("aria-label", alt);
      var source = document.createElement("source");
      source.src = src;
      video.appendChild(source);
      slot.appendChild(video);
      slot.classList.add("is-ready");
      slot.removeAttribute("aria-hidden");
      var play = function () {
        var pending = video.play();
        if (pending && pending.catch) pending.catch(function () {});
      };
      if (slot.hasAttribute("data-eager")) {
        play();
        return;
      }
      if (!("IntersectionObserver" in window)) {
        play();
        return;
      }
      var playIo = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) play();
          else video.pause();
        });
      }, { rootMargin: "160px" });
      playIo.observe(slot);
    }
    function arm(slot) {
      if (!srcOf(slot) || slot.dataset.mounted) return;
      var host = slot.closest("section") || slot;
      if (slot.hasAttribute("data-eager") || !("IntersectionObserver" in window)) {
        mount(slot);
        return;
      }
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          mount(slot);
          io.unobserve(host);
        });
      }, { rootMargin: "200px" });
      io.observe(host);
    }
    var slots = document.querySelectorAll(".motion-slot");
    slots.forEach(arm);
    if (!("MutationObserver" in window)) return;
    var mo = new MutationObserver(function (records) {
      records.forEach(function (record) {
        if (record.attributeName === "data-src") arm(record.target);
      });
    });
    slots.forEach(function (slot) {
      mo.observe(slot, { attributes: true, attributeFilter: ["data-src"] });
    });
  }

  function bindDelete() {
    var form = document.querySelector("[data-delete-form]");
    if (!form) return;
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var who = (form.querySelector("input[name=email]") || {}).value || "";
      var note = (form.querySelector("textarea[name=note]") || {}).value || "";
      postForm(form, { email: who, note: note });
    });
  }

  ready(function () {
    bindReveal();
    bindMotion();
    fillStores();
    fillPrice();
    fillEmail();
    fillAppLinks();
    bindLogin();
    bindNav();
    bindNotify();
    bindDelete();
  });
})();
