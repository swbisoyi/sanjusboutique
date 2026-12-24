(function () {
  // Offers with an end date (data-until="YYYY-MM-DD", India time): once that day is over the poster is
  // removed, or swapped for the data-after picture, so the site never shows an expired offer
  const now = Date.now();
  document.querySelectorAll('[data-until]').forEach((el) => {
    if (now <= new Date(el.dataset.until + 'T23:59:59+05:30').getTime()) return;
    if (el.dataset.after) el.style.backgroundImage = "url('" + el.dataset.after + "')";
    else el.remove();
  });
  document.querySelectorAll('#lightbox-gallery .gallery__item').forEach((btn, i) => { btn.dataset.index = String(i); });

  // Google Analytics events (does nothing until the Analytics tag is on the page): which buttons people tap
  const track = (name, params) => { if (typeof window.gtag === 'function') window.gtag('event', name, params || {}); };
  document.addEventListener('click', (e) => {
    const el = e.target.closest('a, button');
    if (!el) return;
    const href = el.getAttribute('href') || '';
    const place = el.closest('.action-bar') ? 'bottom_bar' : (el.closest('section, header, footer') || {}).id || el.closest('footer') && 'footer' || 'page';
    if (href.startsWith('tel:')) track('call_click', { place });
    else if (href.includes('wa.me/')) track('whatsapp_click', { place });
    else if (href.includes('google.com/maps')) track('directions_click', { place });
    else if (href.includes('youtube.com')) track('youtube_click', { place });
    else if (el.id === 'catalogue-btn') track('catalogue_open', { place });
    else if (el.id === 'upi-qr') track('upi_qr_open', { place });
    else if (el.dataset.video) track('video_play', { video: el.dataset.video.split('/').pop() });
    else if (el.dataset.service) track('enquire_click', { service: el.dataset.service });
  });

  // "Enquire" on a collection card picks that collection in the enquiry form
  const serviceSelect = document.getElementById('f-service');
  document.querySelectorAll('[data-service]').forEach((link) => {
    link.addEventListener('click', () => { if (serviceSelect) serviceSelect.value = link.dataset.service; });
  });

  // Sticky nav shadow + mobile menu
  const nav = document.getElementById('site-nav');
  const navToggle = document.getElementById('nav-toggle');
  const navLinks = document.getElementById('nav-links');

  if (nav) {
    const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  if (navToggle && navLinks) {
    navToggle.addEventListener('click', () => {
      const open = navLinks.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', String(open));
    });
    navLinks.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        navLinks.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // In-page links (#services, #contact...). The browser's own jump also
  // scrolls every scrollable box around the page - inside the builder's
  // preview that pushed the preview frame (and the builder) out of place.
  // Scrolling the window ourselves moves only this page.
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = e.target.closest && e.target.closest('a[href^="#"]');
    if (!link) return;
    const id = decodeURIComponent(link.getAttribute('href').slice(1));
    const target = id ? document.getElementById(id) : document.documentElement;
    if (!target) return;
    e.preventDefault();
    const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const top = id === 'top' || !id ? 0 : target.getBoundingClientRect().top + window.scrollY - pad;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    if (window.parent === window && id) history.replaceState(null, '', '#' + id);
  });

  // Arriving from another page with a section in the address (/#prices): go straight to it once everything has loaded
  window.addEventListener('load', () => {
    let target = null;
    try { target = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (err) { /* odd hash: stay at the top */ }
    if (target) target.scrollIntoView({ behavior: 'instant', block: 'start' });
  });

  // Reveal-on-scroll
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && revealEls.length) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  // Lightbox: every photo (top photos + gallery) opens full size, with prev/next across all of them
  const lightbox = document.getElementById('lightbox');
  if (lightbox) {
    const lightboxImage = document.getElementById('lightbox-image');
    const heroTiles = Array.from(document.querySelectorAll('#top .hero__tile:not(.hero__tile--video)'));
    const lightboxVideo = document.getElementById('lightbox-video');
    const urlOf = (el) => { const m = (el.style.backgroundImage || '').match(/url\(["']?(.*?)["']?\)/); return m ? m[1] : null; };
    const heroImages = heroTiles.map(urlOf);
    const galleryRoot = document.getElementById('lightbox-gallery');
    const galleryImages = galleryRoot ? Array.from(galleryRoot.querySelectorAll('img')).map((img) => img.src) : [];
    const images = heroImages.filter(Boolean).concat(galleryImages);
    let currentIndex = 0;

    let single = false; // true while one stand-alone image (the catalogue) is shown, no prev/next
    const navButtons = lightbox.querySelectorAll('.lightbox__nav');
    const setSingle = (on) => { single = on; navButtons.forEach((b) => { b.hidden = on; }); };
    const show = (index) => {
      if (single) return;
      currentIndex = (index + images.length) % images.length;
      lightboxImage.src = images[currentIndex];
      lightboxImage.alt = '';
    };
    const open = (index) => {
      setSingle(false);
      show(index);
      lightbox.hidden = false;
      document.body.style.overflow = 'hidden';
    };
    const openSingle = (src, alt) => {
      setSingle(true);
      lightboxImage.src = src;
      lightboxImage.alt = alt || '';
      lightbox.hidden = false;
      document.body.style.overflow = 'hidden';
    };
    const catalogueBtn = document.getElementById('catalogue-btn');
    if (catalogueBtn) {
      catalogueBtn.addEventListener('click', (e) => { e.preventDefault(); openSingle(catalogueBtn.getAttribute('href'), catalogueBtn.dataset.alt); });
      // sanjusboutique.com/#catalogue (ad sitelink) opens the price list straight away
      if (location.hash === '#catalogue') openSingle(catalogueBtn.getAttribute('href'), catalogueBtn.dataset.alt);
    }

    // Hero video tiles play in the lightbox (the file loads only on tap)
    const openVideo = (src, label) => {
      if (!lightboxVideo) return;
      setSingle(true);
      lightboxImage.hidden = true;
      lightboxVideo.hidden = false;
      lightboxVideo.src = src;
      lightboxVideo.setAttribute('aria-label', label || '');
      lightbox.hidden = false;
      document.body.style.overflow = 'hidden';
      const p = lightboxVideo.play();
      if (p && p.catch) p.catch(() => {});
    };
    document.querySelectorAll('#top .hero__tile--video').forEach((tile) => {
      tile.addEventListener('click', (e) => { e.preventDefault(); openVideo(tile.dataset.video, tile.getAttribute('aria-label')); });
    });

    const upiQr = document.getElementById('upi-qr');
    if (upiQr) upiQr.addEventListener('click', (e) => { e.preventDefault(); openSingle(upiQr.getAttribute('href'), upiQr.dataset.alt); });

    let heroIndex = 0;
    heroTiles.forEach((tile, i) => {
      if (!heroImages[i]) return;
      const idx = heroIndex++;
      tile.addEventListener('click', (e) => { e.preventDefault(); open(idx); });
      tile.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(idx); } });
    });
    const offset = heroIndex;
    if (galleryRoot) {
      galleryRoot.querySelectorAll('.gallery__item').forEach((btn) => {
        btn.addEventListener('click', () => open(offset + Number(btn.dataset.index)));
      });
    }

    const close = () => {
      if (lightboxVideo && !lightboxVideo.hidden) {
        lightboxVideo.pause();
        lightboxVideo.removeAttribute('src');
        lightboxVideo.load();
        lightboxVideo.hidden = true;
        lightboxImage.hidden = false;
      }
      lightbox.hidden = true;
      document.body.style.overflow = '';
    };

    document.getElementById('lightbox-close').addEventListener('click', close);
    document.getElementById('lightbox-prev').addEventListener('click', () => show(currentIndex - 1));
    document.getElementById('lightbox-next').addEventListener('click', () => show(currentIndex + 1));
    lightbox.addEventListener('click', (e) => { if (e.target === lightbox) close(); });
    document.addEventListener('keydown', (e) => {
      if (lightbox.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') show(currentIndex - 1);
      if (e.key === 'ArrowRight') show(currentIndex + 1);
    });
  }

  // Horizontal scroll carousels (reviews, offers)
  function setupCarousel(trackId) {
    const track = document.getElementById(trackId);
    if (!track) return;
    const navButtons = document.querySelectorAll(`.reviews-nav__btn[data-track="${trackId}"]`);
    if (!navButtons.length) return;
    const cardGap = 20;

    const updateNavState = () => {
      const atStart = track.scrollLeft <= 4;
      const atEnd = track.scrollLeft >= track.scrollWidth - track.clientWidth - 4;
      navButtons.forEach((btn) => {
        const dir = Number(btn.dataset.dir);
        btn.disabled = (dir < 0 && atStart) || (dir > 0 && atEnd);
      });
    };

    navButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const card = track.firstElementChild;
        const step = card ? card.offsetWidth + cardGap : 320;
        track.scrollBy({ left: Number(btn.dataset.dir) * step, behavior: 'smooth' });
      });
    });

    track.addEventListener('scroll', updateNavState, { passive: true });
    updateNavState();
  }

  setupCarousel('reviews-track');
  setupCarousel('offers-track');

  // Form validation. Same rules as src/services/validate.js on the server.
  function normalizeMobile(value) {
    let digits = String(value || '').replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
    else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
    return /^[6-9]\d{9}$/.test(digits) ? digits : '';
  }
  const EMAIL_RE = /^[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

  const scheduleOf = (form) => { try { return JSON.parse(form.dataset.hours || '[]'); } catch { return []; } };

  function fieldError(input) {
    const value = input.value.trim();
    const kind = input.dataset.validate;
    if (!value) {
      if (!input.required) return '';
      if (kind === 'mobile') return 'Enter your mobile number.';
      if (input.name === 'name') return 'Please enter your name.';
      if (input.type === 'date' || kind === 'booking-date') return 'Pick a preferred date.';
      if (input.type === 'time' || kind === 'booking-time') return 'Pick a preferred time.';
      if (input.name === 'guests') return 'How many guests?';
      return 'This field is required.';
    }
    if (kind === 'person-name') {
      // Same rule as checkName() in src/services/validate.js.
      const name = value.replace(/\s+/g, ' ');
      if (/\d/.test(name)) return "Names can't contain numbers. Please enter a valid name.";
      if (!/^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u.test(name)) return "Please enter a valid name. Use letters, spaces and . ' - only.";
      if ((name.match(/\p{L}/gu) || []).length < 2) return 'Please enter a valid name (at least 2 letters).';
      if (name.length > 50) return 'Keep your name under 50 characters.';
    }
    if (kind === 'mobile' && !normalizeMobile(value)) {
      const digits = value.replace(/\D/g, '');
      if (/[^\d\s+()-]/.test(value)) return 'Use digits only.';
      if (digits.length < 10) return `Mobile number needs 10 digits (you entered ${digits.length}).`;
      if (digits.length > 10 && !/^(91|0)/.test(digits)) return 'Mobile number has too many digits.';
      return 'Enter a valid Indian mobile number starting with 6, 7, 8 or 9.';
    }
    if (kind === 'email' && (!EMAIL_RE.test(value) || value.includes('..'))) {
      if (!value.includes('@')) return 'Email is missing the "@".';
      return 'Enter a valid email address, like name@example.com.';
    }
    if (input.type === 'number' && input.validity && !input.validity.valid) {
      return `Enter a number between ${input.min || 1} and ${input.max || 500}.`;
    }
    if (kind === 'booking-date' && window.JDBooking) {
      const err = JDBooking.checkDate(scheduleOf(input.form), value);
      return err ? err.message : '';
    }
    if (kind === 'booking-time' && window.JDBooking) {
      const date = input.form.elements.date;
      if (!date || !date.value) return 'Pick a date first.';
      const err = JDBooking.checkBooking(scheduleOf(input.form), date.value, value);
      return err && err.field === 'time' ? err.message : '';
    }
    return '';
  }

  function errorSlot(input) {
    const field = input.closest('.field') || input.parentElement;
    let slot = field.querySelector('.field__error');
    if (!slot) {
      slot = document.createElement('span');
      slot.className = 'field__error';
      slot.setAttribute('aria-live', 'polite');
      field.appendChild(slot);
    }
    if (!slot.id && input.id) slot.id = input.id + '-error';
    if (slot.id) input.setAttribute('aria-describedby', slot.id);
    return slot;
  }

  function showError(input, message) {
    const slot = errorSlot(input);
    slot.textContent = message || '';
    const field = input.closest('.field');
    if (field) field.classList.toggle('has-error', !!message);
    if (message) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }

  function validatedInputs(form) {
    return Array.from(form.querySelectorAll('input, select, textarea'))
      .filter((i) => i.required || i.dataset.validate || i.type === 'number' || i.type === 'date');
  }

  function validateForm(form) {
    let first = null;
    validatedInputs(form).forEach((input) => {
      const msg = fieldError(input);
      showError(input, msg);
      if (msg && !first) first = input;
    });
    return first;
  }

  function setupValidation(form) {
    validatedInputs(form).forEach((input) => {
      // Only show an error after the visitor leaves the field; once shown,
      // re-check as they type so it clears the moment it is fixed.
      input.addEventListener('blur', () => { if (input.value.trim() || input.dataset.touched) showError(input, fieldError(input)); input.dataset.touched = '1'; });
      input.addEventListener('input', () => {
        if (input.dataset.validate === 'mobile') {
          const cleaned = input.value.replace(/[^\d\s+()-]/g, '');
          if (cleaned !== input.value) input.value = cleaned;
        }
        if (input.getAttribute('aria-invalid')) showError(input, fieldError(input));
      });
    });
  }

  // CTA forms
  function handleFormSubmit(form) {
    setupValidation(form);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const status = form.querySelector('.form-status');
      const invalid = validateForm(form);
      if (invalid) {
        status.textContent = 'Please fix the highlighted fields.';
        status.className = 'form-status error';
        invalid.focus();
        return;
      }
      if (form.dataset.whatsapp) {
        const f = Object.fromEntries(new FormData(form).entries());
        const lines = ['Hi, I would like to enquire.'];
        if (f.name) lines.push('Name: ' + f.name.replace(/\s+/g, ' ').trim());
        if (f.phone) lines.push('Phone: ' + normalizeMobile(f.phone));
        if (f.email) lines.push('Email: ' + f.email.trim());
        if (f.service) lines.push('Interested in: ' + f.service);
        if (f.message) lines.push('Message: ' + f.message.trim());
        track('generate_lead', { method: 'whatsapp_form', service: f.service || '' });
        window.open('https://wa.me/' + form.dataset.whatsapp + '?text=' + encodeURIComponent(lines.join('\n')), '_blank', 'noopener');
        status.textContent = 'Opening WhatsApp to send your enquiry...';
        status.className = 'form-status success';
        return;
      }
      const submitBtn = form.querySelector('button[type="submit"]');
      const label = submitBtn.querySelector('.btn__label');
      const spinner = submitBtn.querySelector('.btn__spinner');
      const endpoint = form.dataset.endpoint;
      const body = Object.fromEntries(new FormData(form).entries());
      if (body.phone) body.phone = normalizeMobile(body.phone);
      if (body.name) body.name = body.name.replace(/\s+/g, ' ').trim();
      if (body.email) body.email = body.email.trim();

      submitBtn.disabled = true;
      if (spinner) spinner.hidden = false;
      status.textContent = '';
      status.className = 'form-status';

      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = await res.json();

        if (res.ok && data.ok) {
          status.textContent = "Thanks! We'll get back to you shortly.";
          status.className = 'form-status success';
          form.reset();
          validatedInputs(form).forEach((input) => { showError(input, ''); delete input.dataset.touched; });
        } else {
          if (data.errors) {
            Object.entries(data.errors).forEach(([name, msg]) => {
              const input = form.elements[name];
              if (input && input.nodeType) showError(input, msg);
            });
          }
          status.textContent = data.error || 'Something went wrong. Please try again.';
          status.className = 'form-status error';
        }
      } catch (err) {
        status.textContent = 'Network error. Please try again.';
        status.className = 'form-status error';
      } finally {
        submitBtn.disabled = false;
        if (spinner) spinner.hidden = true;
      }
    });
  }

  document.querySelectorAll('#cta-form, #lead-form, #appointment-form').forEach(handleFormSubmit);

  // Booking date and time: only dates inside the booking window, and only
  // times inside the opening hours of the chosen day (rules in booking.js).
  function setupBooking(form) {
    const date = form.querySelector('[data-validate="booking-date"]');
    const time = form.querySelector('[data-validate="booking-time"]');
    if (!date || !time || !window.JDBooking) return;
    const B = window.JDBooking;
    const schedule = scheduleOf(form);
    const dateHint = form.querySelector('#f-date-hint');
    const timeHint = form.querySelector('#f-time-hint');

    date.min = B.firstBookableDate(schedule);
    date.max = B.lastDate();
    const closed = B.closedDays(schedule);
    if (dateHint) {
      dateHint.textContent = closed.length && closed.length < 7
        ? `Closed on ${closed.map((d) => B.DAY_PLURAL[d]).join(', ').replace(/, ([^,]*)$/, ' and $1')}`
        : '';
    }

    function fillTimes() {
      const previous = time.value;
      const err = date.value ? B.checkDate(schedule, date.value) : null;
      time.innerHTML = '';
      const placeholder = document.createElement('option');
      placeholder.value = '';
      if (!date.value || err) {
        placeholder.textContent = date.value ? 'Pick another date' : 'Pick a date first';
        time.appendChild(placeholder);
        time.disabled = true;
        if (timeHint) timeHint.textContent = '';
        return;
      }
      placeholder.textContent = 'Select a time';
      time.appendChild(placeholder);
      B.slotsFor(schedule, date.value).forEach((slot) => {
        const opt = document.createElement('option');
        opt.value = slot.value;
        opt.textContent = slot.label;
        if (slot.value === previous) opt.selected = true;
        time.appendChild(opt);
      });
      time.disabled = false;
      if (timeHint) timeHint.textContent = B.hasHours(schedule) ? `Open ${B.hoursLabel(schedule, date.value)}` : '';
      if (previous && time.value !== previous) showError(time, '');
    }

    const onDate = () => {
      fillTimes();
      if (date.value) { showError(date, fieldError(date)); date.dataset.touched = '1'; }
    };
    date.addEventListener('change', onDate);
    date.addEventListener('input', onDate);
    time.addEventListener('change', () => showError(time, fieldError(time)));
    form.addEventListener('reset', () => setTimeout(fillTimes, 0));
    fillTimes();
  }
  document.querySelectorAll('#cta-form, #appointment-form').forEach(setupBooking);
})();
