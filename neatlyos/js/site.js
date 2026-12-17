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

  function withStartCreate(url) {
    try {
      var parsed = new URL(url, window.location.origin);
      if (!parsed.searchParams.get("start")) parsed.searchParams.set("start", "create");
      return parsed.toString();
    } catch (err) {
      return url;
    }
  }

  function fillAppLinks() {
    var live = (cfg.currentAppUrl || "").trim();
    if (live) {
      var startUrl = withStartCreate(live);
      document.querySelectorAll("[data-app-link]").forEach(function (node) {
        node.href = startUrl;
      });
    }
    document.querySelectorAll("a.header-cta, a.hero-cta, a.button").forEach(function (node) {
      if ((node.textContent || "").trim() !== "Try it free") return;
      var href = node.getAttribute("href") || "";
      if (!/app\.neatlyos\.com/i.test(href)) return;
      node.href = withStartCreate(href);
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
      status.textContent = "That did not save. Email hello@neatlyos.com.";
    });
  }

  function bindNav() {
    document.querySelectorAll(".nav-toggle").forEach(function (btn) {
      var nav = document.getElementById(btn.getAttribute("aria-controls"));
      if (!nav) return;

      function setOpen(open) {
        btn.setAttribute("aria-expanded", open ? "true" : "false");
        btn.textContent = open ? "Close" : "Menu";
        nav.classList.toggle("is-open", open);
      }

      function isOpen() {
        return btn.getAttribute("aria-expanded") === "true";
      }

      btn.addEventListener("click", function (event) {
        event.stopPropagation();
        setOpen(!isOpen());
      });

      nav.addEventListener("click", function (event) {
        if (event.target.closest("a")) setOpen(false);
      });

      document.addEventListener("click", function (event) {
        if (!isOpen()) return;
        if (nav.contains(event.target) || btn.contains(event.target)) return;
        setOpen(false);
      });

      document.addEventListener("keydown", function (event) {
        if (event.key !== "Escape") return;
        if (!isOpen()) return;
        setOpen(false);
        btn.focus();
      });

      function onFocusLeave(event) {
        if (!isOpen()) return;
        var next = event.relatedTarget;
        if (next && (nav.contains(next) || btn.contains(next))) return;
        setTimeout(function () {
          if (!isOpen()) return;
          var active = document.activeElement;
          if (active && (nav.contains(active) || btn.contains(active))) return;
          setOpen(false);
        }, 0);
      }

      btn.addEventListener("focusout", onFocusLeave);
      nav.addEventListener("focusout", onFocusLeave);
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
        var listInput = form.querySelector("input[name=list]");
        var formNameInput = form.querySelector("input[name=form-name]");
        var fields = {
          "form-name": (formNameInput && formNameInput.value) || form.getAttribute("name") || "notify",
          email: address,
          page: location.pathname || "/"
        };
        if (listInput && listInput.value) fields.list = listInput.value;
        postForm(form, fields, "/api/notify");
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


  var PE_LEVELS = {
    "pretty-neat": { label: "Pretty neat", price: 600, hours: "About 8 hours, 1 day", supplies: false, range: false },
    normal: { label: "Normal", price: 750, hours: "About 10 hours, 1¼ days", supplies: false, range: false },
    messy: { label: "Messy", price: 1200, hours: "About 16 hours, 2 days", supplies: false, range: false },
    stuffed: { label: "Stuffed", price: 1350, hours: "About 18 hours, 2¼ of your days", supplies: "+ about $90 supplies", range: "$1,200 to $1,350" }
  };

  function formatDollars(n) {
    return "$" + n.toLocaleString("en-US");
  }

  function bindPhotoEstimate() {
    var roots = document.querySelectorAll("[data-photo-estimate]");
    if (!roots.length) return;
    var pePlay = document.documentElement.classList.contains("pe-play");
    var mobile = window.matchMedia("(max-width: 859px)").matches;

    roots.forEach(function (section) {
      var root = section.querySelector(".photo-estimate");
      if (!root) return;
      var pair = root.querySelector("[data-pe-pair]");
      var photo = root.querySelector("[data-pe-photo]");
      var card = root.querySelector("[data-pe-card]");
      var ladder = root.querySelector("[data-pe-ladder]");
      var list = root.querySelector(".photo-ladder");
      var cells = list ? Array.prototype.slice.call(list.querySelectorAll('[role="radio"]')) : [];
      var priceEl = root.querySelector("[data-pe-price]");
      var roomEl = root.querySelector("[data-pe-room]");
      var suppliesEl = root.querySelector("[data-pe-supplies]");
      var hoursEl = root.querySelector("[data-pe-hours]");
      var rangeEl = root.querySelector("[data-pe-range]");
      var result = root.querySelector("[data-pe-result]");
      var send = root.querySelector("[data-pe-send]");
      var timers = [];
      var raf = 0;
      var cancelled = false;
      var finished = false;
      var current = "stuffed";

      function clearTimers() {
        timers.forEach(function (id) { clearTimeout(id); });
        timers = [];
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
      }

      function later(ms, fn) {
        timers.push(setTimeout(fn, ms));
      }

      function holdHero(on) {
        if (!document.body.classList.contains("home")) return;
        var stage = document.querySelector("[data-hero-loop]");
        if (!stage) return;
        stage.classList.toggle("is-held-photo", on);
      }

      function setFinalVisual() {
        root.classList.add("pe-done");
        root.classList.remove("pe-run", "pe-stage-photo", "pe-stage-card", "pe-stage-ladder");
        if (send) send.classList.remove("pe-press");
        holdHero(false);
      }

      function tweenPrice(from, to, ms, done) {
        if (!priceEl) { if (done) done(); return; }
        if (!pePlay || ms <= 0) {
          priceEl.textContent = formatDollars(to);
          if (done) done();
          return;
        }
        var start = performance.now();
        function frame(now) {
          var t = Math.min(1, (now - start) / ms);
          var eased = 1 - Math.pow(1 - t, 3);
          priceEl.textContent = formatDollars(Math.round(from + (to - from) * eased));
          if (t < 1) raf = requestAnimationFrame(frame);
          else if (done) done();
        }
        raf = requestAnimationFrame(frame);
      }

      function applyLevel(level, instant) {
        var data = PE_LEVELS[level];
        if (!data) return;
        var prev = PE_LEVELS[current] ? PE_LEVELS[current].price : data.price;
        current = level;
        cells.forEach(function (cell) {
          var on = cell.getAttribute("data-level") === level;
          cell.setAttribute("aria-checked", on ? "true" : "false");
          cell.tabIndex = on ? 0 : -1;
          cell.classList.toggle("is-selected", on);
        });
        function write() {
          if (roomEl) roomEl.textContent = "Pantry · " + data.label;
          if (hoursEl) hoursEl.textContent = data.hours;
          if (result) result.classList.toggle("is-muted-extra", !data.supplies);
          if (suppliesEl) suppliesEl.textContent = data.supplies || "+ about $90 supplies";
          if (rangeEl) rangeEl.textContent = data.range || "$1,200 to $1,350";
          if (result) {
            result.setAttribute(
              "aria-label",
              "Pantry, " + data.label.toLowerCase() + ". " + data.hours + ". " + formatDollars(data.price) + " from your day rate" + (data.supplies ? ", plus about $90 supplies." : ".")
            );
          }
        }
        if (instant || !pePlay) {
          write();
          if (priceEl) priceEl.textContent = formatDollars(data.price);
          return;
        }
        if (result) result.classList.add("is-swap");
        later(140, function () {
          write();
          if (result) result.classList.remove("is-swap");
          tweenPrice(prev, data.price, 350);
        });
      }

      function finishIntro() {
        if (finished) return;
        finished = true;
        clearTimers();
        setFinalVisual();
        applyLevel(current, true);
      }

      function cancelIntro() {
        if (finished) return;
        cancelled = true;
        finishIntro();
      }

      function startDesktop() {
        if (cancelled || finished) return;
        root.classList.add("pe-run");
        if (priceEl) priceEl.textContent = formatDollars(0);
        holdHero(true);
        later(3600, function () { holdHero(false); });
        later(1350, function () {
          if (cancelled) return;
          tweenPrice(0, 1350, 800);
        });
        later(3500, function () {
          if (send) send.classList.add("pe-press");
        });
        later(3800, finishIntro);
      }

      function startStage(name, onStart) {
        if (cancelled || finished) return;
        // Keep stage classes until pe-done so revealed pieces stay visible
        // after their intro animation ends (mobile bug fix).
        root.classList.add(name);
        if (onStart) onStart();
      }

      function arm() {
        if (!pePlay) {
          root.classList.add("pe-done");
          applyLevel("stuffed", true);
          bindLadder();
          return;
        }
        if (!("IntersectionObserver" in window)) {
          startDesktop();
          bindLadder();
          return;
        }

        // If the section is scrolled past before the intro finishes, lock the final state.
        var pastIo = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (finished || cancelled) return;
            if (entry.isIntersecting) return;
            if (entry.boundingClientRect.bottom < 0) finishIntro();
          });
        }, { threshold: 0 });
        pastIo.observe(section);

        if (!mobile) {
          var once = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
              if (!entry.isIntersecting || finished || cancelled) return;
              once.disconnect();
              startDesktop();
            });
          }, { threshold: 0.35 });
          /* Prefer the visible flow/root — a hidden data-pe-pair never intersects. */
          var observeEl = root;
          if (pair && !pair.hasAttribute("hidden") && pair.getAttribute("aria-hidden") !== "true") {
            observeEl = pair;
          }
          once.observe(observeEl);
        } else {
          var stages = [
            { el: photo, name: "pe-stage-photo", start: function () { holdHero(true); later(3600, function () { holdHero(false); }); } },
            {
              el: card,
              name: "pe-stage-card",
              start: function () {
                // Jumping straight to the card must still reveal the photo.
                if (!root.classList.contains("pe-stage-photo")) startStage("pe-stage-photo");
                later(420, function () { if (!cancelled) tweenPrice(0, 1350, 800); });
              }
            },
            {
              el: ladder,
              name: "pe-stage-ladder",
              start: function () {
                if (!root.classList.contains("pe-stage-photo")) startStage("pe-stage-photo");
                if (!root.classList.contains("pe-stage-card")) startStage("pe-stage-card");
                later(1500, function () { if (send) send.classList.add("pe-press"); });
                later(1900, finishIntro);
              }
            }
          ];
          stages.forEach(function (stage) {
            if (!stage.el) return;
            var io = new IntersectionObserver(function (entries) {
              entries.forEach(function (entry) {
                if (!entry.isIntersecting || cancelled || finished) return;
                if (root.classList.contains(stage.name)) return;
                io.disconnect();
                startStage(stage.name, stage.start);
              });
            }, { threshold: 0.35 });
            io.observe(stage.el);
          });
        }
        bindLadder();
      }

      function bindLadder() {
        if (!cells.length) return;
        cells.forEach(function (cell, index) {
          cell.addEventListener("click", function () {
            cancelIntro();
            applyLevel(cell.getAttribute("data-level"), false);
            cell.focus();
          });
          cell.addEventListener("keydown", function (event) {
            var key = event.key;
            if (key === " " || key === "Enter") {
              event.preventDefault();
              cancelIntro();
              applyLevel(cell.getAttribute("data-level"), false);
              return;
            }
            if (key !== "ArrowRight" && key !== "ArrowLeft" && key !== "ArrowDown" && key !== "ArrowUp") return;
            event.preventDefault();
            var dir = (key === "ArrowRight" || key === "ArrowDown") ? 1 : -1;
            var next = cells[(index + dir + cells.length) % cells.length];
            cancelIntro();
            applyLevel(next.getAttribute("data-level"), false);
            next.focus();
          });
        });
      }

      applyLevel("stuffed", true);
      arm();
    });
  }

  function bindHeroOnce() {
    var stage = document.querySelector("[data-hero-once]");
    if (!stage) return;
    var sheet = stage.querySelector(".hero-sheet");
    var img = stage.querySelector("img");
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    var started = false;
    var finished = false;
    var settleTimer = 0;

    function showBook() {
      if (finished) return;
      finished = true;
      if (settleTimer) clearTimeout(settleTimer);
      stage.classList.add("is-book");
      stage.classList.remove("is-run");
    }

    function start() {
      if (started || finished) return;
      started = true;
      if (reduce.matches) {
        showBook();
        return;
      }
      stage.classList.add("is-run");
      if (sheet) {
        sheet.addEventListener("animationend", function (event) {
          if (event.target !== sheet || event.animationName !== "hero-sheet-in") return;
          showBook();
        });
      }
      settleTimer = setTimeout(showBook, 1700);
    }

    function arm() {
      if (document.hidden) {
        document.addEventListener("visibilitychange", function onVis() {
          if (document.hidden) return;
          document.removeEventListener("visibilitychange", onVis);
          start();
        });
        return;
      }
      start();
    }

    function afterPaint(fn) {
      if (typeof requestAnimationFrame !== "function") {
        fn();
        return;
      }
      requestAnimationFrame(function () {
        requestAnimationFrame(fn);
      });
    }

    if (reduce.matches) {
      showBook();
      return;
    }
    if (reduce.addEventListener) {
      reduce.addEventListener("change", function (event) {
        if (event.matches) showBook();
      });
    }

    var fallback = setTimeout(function () {
      afterPaint(arm);
    }, 800);

    function fromImage() {
      clearTimeout(fallback);
      afterPaint(arm);
    }

    if (!img) {
      fromImage();
      return;
    }
    if (img.complete && img.naturalWidth) {
      if (img.decode) img.decode().then(fromImage, fromImage);
      else fromImage();
      return;
    }
    img.addEventListener("load", function () {
      if (img.decode) img.decode().then(fromImage, fromImage);
      else fromImage();
    }, { once: true });
    img.addEventListener("error", fromImage, { once: true });
  }

  function bindBeforeAfter() {
    document.querySelectorAll("[data-ba-slider]").forEach(function (slider) {
      var input = slider.querySelector("input[type=range]");
      if (!input) return;
      function paint() {
        slider.style.setProperty("--ba", input.value + "%");
      }
      input.addEventListener("input", paint);
      paint();
    });
  }

  function bindPhoneSwipe() {
    document.querySelectorAll("[data-phone-swipe]").forEach(function (scroller) {
      var phones = Array.prototype.slice.call(scroller.querySelectorAll(".device"));
      if (phones.length < 2) return;
      var pager = document.querySelector("[data-phone-swipe-pager][data-for='" + (scroller.id || "does-phones") + "']")
        || scroller.parentElement.querySelector("[data-phone-swipe-pager]");
      var dots = scroller.parentElement.querySelector("[data-phone-swipe-dots]");
      var dotBtns = dots ? Array.prototype.slice.call(dots.querySelectorAll("button")) : [];

      function indexOf() {
        var left = scroller.scrollLeft;
        var best = 0;
        var bestDist = Infinity;
        phones.forEach(function (phone, i) {
          var dist = Math.abs(phone.offsetLeft - left);
          if (dist < bestDist) {
            bestDist = dist;
            best = i;
          }
        });
        return best;
      }

      function sync() {
        var i = indexOf();
        if (pager) pager.textContent = (i + 1) + " of " + phones.length;
        dotBtns.forEach(function (btn, di) {
          btn.setAttribute("aria-current", di === i ? "true" : "false");
        });
      }

      scroller.addEventListener("scroll", function () {
        window.requestAnimationFrame(sync);
      }, { passive: true });

      dotBtns.forEach(function (btn, di) {
        btn.addEventListener("click", function () {
          phones[di].scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
        });
      });

      if (!scroller.hasAttribute("tabindex")) scroller.setAttribute("tabindex", "0");
      if (!scroller.getAttribute("aria-label")) {
        scroller.setAttribute("aria-label", "Sample phones. Arrow keys move between them.");
      }
      scroller.addEventListener("keydown", function (event) {
        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
        if (scroller.scrollWidth <= scroller.clientWidth + 4) return;
        var i = indexOf();
        var next = event.key === "ArrowRight" ? Math.min(phones.length - 1, i + 1) : Math.max(0, i - 1);
        if (next === i) return;
        event.preventDefault();
        phones[next].scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
      });

      sync();
    });
  }

  ready(function () {
    bindHeroOnce();
    bindReveal();
    bindMotion();
    bindPhotoEstimate();
    fillStores();
    fillPrice();
    fillEmail();
    fillAppLinks();
    bindLogin();
    bindNav();
    bindNotify();
    bindDelete();
    bindPhoneSwipe();
    bindBeforeAfter();
  });
})();
