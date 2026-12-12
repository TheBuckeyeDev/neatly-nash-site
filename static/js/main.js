(function () {
  'use strict';

  // Mobile nav toggle
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.querySelector('.main-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !nav.classList.contains('is-open')) return;
      nav.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.focus();
    });
    nav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        nav.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Phone-only bar with the booking button: shown once the hero's button has
  // scrolled away, hidden again while the quote form is on screen.
  var sticky = document.querySelector('[data-sticky-cta]');
  var hero = document.querySelector('.home-hero .btn');
  var quote = document.getElementById('quote');
  if (sticky && hero && quote && 'IntersectionObserver' in window) {
    var heroVisible = true;
    var quoteVisible = false;
    var update = function () {
      sticky.classList.toggle('is-visible', !heroVisible && !quoteVisible);
    };
    new IntersectionObserver(function (entries) {
      heroVisible = entries[0].isIntersecting;
      update();
    }).observe(hero);
    new IntersectionObserver(function (entries) {
      quoteVisible = entries[0].isIntersecting;
      update();
    }).observe(quote);
  }

  // Booking form: client-side validation on name + email, AJAX submit to
  // Netlify Forms, inline success state (no navigation away).
  var form = document.querySelector('form[data-booking-form]');
  if (form) {
    var successEl = document.querySelector('.form-success');
    var submitBtn = form.querySelector('button[type="submit"]');

    function fieldError(field, message) {
      clearFieldError(field);
      var err = document.createElement('div');
      err.className = 'form-error';
      err.id = field.id + '-error';
      err.textContent = message;
      field.insertAdjacentElement('afterend', err);
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', err.id);
    }
    function clearFieldError(field) {
      var next = field.nextElementSibling;
      if (next && next.classList.contains('form-error')) next.remove();
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
    }
    function clearSubmitError() {
      var next = submitBtn.nextElementSibling;
      if (next && next.classList.contains('form-error')) next.remove();
    }
    function showSubmitError(message) {
      clearSubmitError();
      var err = document.createElement('div');
      err.className = 'form-error';
      err.setAttribute('role', 'alert');
      err.textContent = message;
      submitBtn.insertAdjacentElement('afterend', err);
    }

    // Photo uploads. Netlify Forms takes one file per field and 8 MB per
    // submission, so photos are shrunk in the browser and sent as photo-1..5.
    // Without canvas support the plain photo-N inputs stay visible instead.
    var MAX_PHOTOS = 5;
    var MAX_EDGE = 1600;
    var MAX_TOTAL_BYTES = 7.5 * 1024 * 1024;
    var photos = [];
    var pending = [];
    var picker = form.querySelector('[data-photo-picker]');
    var fallback = form.querySelector('[data-photo-fallback]');
    var canShrink = picker && 'createImageBitmap' in window && 'toBlob' in HTMLCanvasElement.prototype;

    function shrink(file) {
      return createImageBitmap(file).then(function (bmp) {
        var scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
        var canvas = document.createElement('canvas');
        canvas.width = Math.round(bmp.width * scale);
        canvas.height = Math.round(bmp.height * scale);
        canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
        if (bmp.close) bmp.close();
        return new Promise(function (resolve, reject) {
          canvas.toBlob(function (blob) { blob ? resolve(blob) : reject(new Error('toBlob failed')); }, 'image/jpeg', 0.82);
        });
      }).then(function (blob) {
        return { blob: blob, name: file.name.replace(/\.[^.]+$/, '') + '.jpg' };
      }, function () {
        // Formats the browser can't draw (e.g. HEIC on desktop Chrome) go as-is if small enough.
        if (file.size <= 3 * 1024 * 1024) return { blob: file, name: file.name };
        throw new Error('too big');
      });
    }

    if (canShrink) {
      var input = picker.querySelector('input[type="file"]');
      var list = picker.querySelector('[data-photo-previews]');
      var status = picker.querySelector('[data-photo-status]');
      var pickerBtn = picker.querySelector('.photo-picker-btn');
      fallback.hidden = true;
      picker.hidden = false;

      var render = function () {
        list.innerHTML = '';
        photos.forEach(function (p, i) {
          var li = document.createElement('li');
          var img = document.createElement('img');
          img.src = p.url;
          img.alt = 'Photo ' + (i + 1);
          var remove = document.createElement('button');
          remove.type = 'button';
          remove.className = 'photo-remove';
          remove.setAttribute('aria-label', 'Remove photo ' + (i + 1));
          remove.textContent = '\u00d7';
          remove.addEventListener('click', function () {
            URL.revokeObjectURL(p.url);
            photos.splice(photos.indexOf(p), 1);
            render();
            status.textContent = 'Photo removed. ' + photos.length + ' of ' + MAX_PHOTOS + ' added.';
            input.focus();
          });
          li.appendChild(img);
          li.appendChild(remove);
          list.appendChild(li);
        });
        var full = photos.length >= MAX_PHOTOS;
        input.disabled = full;
        pickerBtn.textContent = full ? 'Five photos added' : (photos.length ? 'Add more photos' : 'Add photos');
      };

      input.addEventListener('change', function () {
        var files = Array.prototype.slice.call(input.files);
        input.value = '';
        var room = MAX_PHOTOS - photos.length;
        var skipped = Math.max(0, files.length - room);
        var job = Promise.all(files.slice(0, room).map(function (f) {
          return shrink(f).then(function (p) { p.url = URL.createObjectURL(p.blob); return p; }, function () { return null; });
        })).then(function (results) {
          var failed = 0;
          results.forEach(function (p) { if (p) { photos.push(p); } else { failed++; } });
          render();
          var msg = photos.length + ' of ' + MAX_PHOTOS + ' photos added.';
          if (skipped) msg += ' Only five fit, so the rest were left off.';
          if (failed) msg += ' ' + failed + ' couldn\u2019t be read. Try a JPG or a screenshot instead.';
          status.textContent = msg;
          if (skipped || failed) showSubmitError(msg); else clearSubmitError();
        });
        pending.push(job);
      });
    }

    function buildFormData() {
      var data = new FormData(form);
      if (!canShrink) return data;
      for (var i = 1; i <= MAX_PHOTOS; i++) data.delete('photo-' + i);
      photos.forEach(function (p, i) { data.append('photo-' + (i + 1), p.blob, p.name); });
      return data;
    }

    function totalBytes(data) {
      var total = 0;
      data.forEach(function (v) { total += typeof v === 'string' ? v.length : v.size; });
      return total;
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      clearSubmitError();

      var name = form.querySelector('#name');
      var email = form.querySelector('#email');
      var phone = form.querySelector('#phone');
      var invalid = [];

      if (!name.value.trim()) {
        fieldError(name, 'Please enter your name.');
        invalid.push(name);
      } else {
        clearFieldError(name);
      }

      var emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!email.value.trim() || !emailPattern.test(email.value.trim())) {
        fieldError(email, 'Please enter a valid email.');
        invalid.push(email);
      } else {
        clearFieldError(email);
      }

      // Phone stays optional. A filled value must look like a real number.
      if (phone) {
        var phoneDigits = phone.value.replace(/\D/g, '');
        if (phone.value.trim() !== '' && (phoneDigits.length < 10 || phoneDigits.length > 15)) {
          fieldError(phone, 'Enter a phone number with at least 10 digits, or leave it blank.');
          invalid.push(phone);
        } else {
          clearFieldError(phone);
        }
      }

      if (invalid.length) {
        invalid[0].focus();
        return;
      }

      submitBtn.disabled = true;

      Promise.all(pending)
        .then(function () {
          var data = buildFormData();
          if (totalBytes(data) > MAX_TOTAL_BYTES) {
            var tooBig = new Error('too big');
            tooBig.tooBig = true;
            throw tooBig;
          }
          // No Content-Type header: the browser sets the multipart boundary itself.
          return fetch('/', { method: 'POST', body: data });
        })
        .then(function (res) {
          if (!res.ok) throw new Error('Form submit failed: ' + res.status);
          form.classList.add('is-hidden');
          if (successEl) {
            successEl.classList.add('is-visible');
            var heading = successEl.querySelector('h3');
            heading.setAttribute('tabindex', '-1');
            heading.focus();
          }
        })
        .catch(function (err) {
          submitBtn.disabled = false;
          showSubmitError(err && err.tooBig
            ? 'Those photos are too large to send together. Please remove one or two, or email them to hello@neatlynash.com.'
            : 'Something went wrong sending this. Please email hello@neatlynash.com instead.');
        });
    });
  }
})();
