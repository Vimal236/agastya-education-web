(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!prefersReducedMotion) {
    document.documentElement.classList.add('js-motion');
  }

  // =========================================================================
  // 1. Scroll-Reactive Header, Reading Progress Bar & Back-to-Top Button
  // =========================================================================
  const header = document.querySelector('.site-header');
  let progressBar = null;

  if (header) {
    progressBar = document.createElement('div');
    progressBar.className = 'scroll-progress-bar';
    progressBar.setAttribute('aria-hidden', 'true');
    header.appendChild(progressBar);
  }

  const backToTop = document.createElement('button');
  backToTop.type = 'button';
  backToTop.className = 'back-to-top';
  backToTop.setAttribute('aria-label', 'Back to top');
  backToTop.innerHTML =
    '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">' +
    '<path d="M10 15.5V4.5M10 4.5L5 9.5M10 4.5L15 9.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>';
  document.body.appendChild(backToTop);

  backToTop.addEventListener('click', () => {
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  });

  let scrollTicking = false;
  const updateScrollUI = () => {
    const scrollY = window.scrollY || window.pageYOffset || 0;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const progress = docHeight > 0 ? Math.min(1, Math.max(0, scrollY / docHeight)) : 0;

    if (header) {
      header.classList.toggle('is-scrolled', scrollY > 18);
    }
    if (progressBar) {
      progressBar.style.transform = `scaleX(${progress.toFixed(4)})`;
    }
    backToTop.classList.toggle('is-visible', scrollY > 460);
    scrollTicking = false;
  };

  window.addEventListener(
    'scroll',
    () => {
      if (!scrollTicking) {
        scrollTicking = true;
        requestAnimationFrame(updateScrollUI);
      }
    },
    { passive: true }
  );
  window.addEventListener('resize', updateScrollUI, { passive: true });
  updateScrollUI();

  // Trigger subtle masthead background settle on subpages
  const pageHero = document.querySelector('.page-hero');
  if (pageHero) {
    requestAnimationFrame(() => {
      pageHero.classList.add('is-ready');
    });
  }

  // =========================================================================
  // 2. Mobile Navigation Drawer (Animated Toggle + Focus Management)
  // =========================================================================
  const mobileToggle = document.querySelector('[data-mobile-toggle]');
  const mobileDrawer = document.querySelector('[data-mobile-drawer]');

  if (mobileToggle && mobileDrawer) {
    const menuIcon =
      '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">' +
      '<path d="M3 5.5H17M3 10H17M3 14.5H17" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' +
      '</svg>';
    const closeIcon =
      '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">' +
      '<path d="M5 5L15 15M15 5L5 15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' +
      '</svg>';

    const setDrawerOpen = (open) => {
      mobileDrawer.dataset.open = open ? 'true' : 'false';
      mobileToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      mobileToggle.innerHTML = open ? closeIcon : menuIcon;
      document.body.style.overflow = open ? 'hidden' : '';
    };

    mobileToggle.addEventListener('click', () => {
      const isOpen = mobileDrawer.dataset.open === 'true';
      setDrawerOpen(!isOpen);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && mobileDrawer.dataset.open === 'true') {
        setDrawerOpen(false);
        mobileToggle.focus();
      }
    });

    mobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setDrawerOpen(false));
    });
  }

  // =========================================================================
  // 3. Accessible About Dropdown
  // =========================================================================
  document.querySelectorAll('[data-dropdown]').forEach((dropdown) => {
    const trigger = dropdown.querySelector('[data-dropdown-trigger]');
    if (!trigger) return;

    trigger.addEventListener('click', (e) => {
      e.preventDefault();
      const isOpen = dropdown.dataset.open === 'true';
      dropdown.dataset.open = isOpen ? 'false' : 'true';
      trigger.setAttribute('aria-expanded', isOpen ? 'false' : 'true');
    });

    document.addEventListener('click', (e) => {
      if (!dropdown.contains(e.target)) {
        dropdown.dataset.open = 'false';
        trigger.setAttribute('aria-expanded', 'false');
      }
    });

    dropdown.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        dropdown.dataset.open = 'false';
        trigger.setAttribute('aria-expanded', 'false');
        trigger.focus();
      }
    });
  });

  // =========================================================================
  // 4. Home Hero Campus Switcher (Choreographed Copy + Progress + Touch)
  // =========================================================================
  const heroRoot = document.querySelector('[data-hero-slider]');
  if (heroRoot) {
    const slides = Array.from(heroRoot.querySelectorAll('[data-hero-slide]'));
    const buttons = Array.from(heroRoot.querySelectorAll('[data-hero-target]'));
    const copyBlock = heroRoot.querySelector('.hero-copy');
    const titleEl = heroRoot.querySelector('[data-hero-title]');
    const leadEl = heroRoot.querySelector('[data-hero-lead]');
    const kickerEl = heroRoot.querySelector('[data-hero-kicker]');
    let current = 0;
    let timer = null;
    let swapTimeout = null;
    const SLIDE_INTERVAL = 6500;

    const showSlide = (idx, animateCopy = true) => {
      const nextIndex = (idx + slides.length) % slides.length;
      if (nextIndex === current && animateCopy) return;
      current = nextIndex;

      slides.forEach((slide, i) => {
        slide.classList.toggle('is-active', i === current);
      });

      buttons.forEach((btn, i) => {
        const active = i === current;
        btn.classList.remove('is-active');
        if (active) {
          // Force reflow so the gold progress bar animation restarts cleanly
          void btn.offsetWidth;
          btn.classList.add('is-active');
        }
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });

      const activeSlide = slides[current];
      if (!activeSlide) return;

      const applyCopy = () => {
        if (kickerEl && activeSlide.dataset.kicker) kickerEl.textContent = activeSlide.dataset.kicker;
        if (titleEl && activeSlide.dataset.title) titleEl.textContent = activeSlide.dataset.title;
        if (leadEl && activeSlide.dataset.lead) leadEl.textContent = activeSlide.dataset.lead;
      };

      if (!animateCopy || prefersReducedMotion || !copyBlock) {
        applyCopy();
        return;
      }

      if (swapTimeout) clearTimeout(swapTimeout);
      copyBlock.classList.add('is-transitioning');
      swapTimeout = setTimeout(() => {
        applyCopy();
        requestAnimationFrame(() => {
          copyBlock.classList.remove('is-transitioning');
        });
      }, 150);
    };

    const stopTimer = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };

    const restartTimer = () => {
      stopTimer();
      heroRoot.classList.remove('is-paused');
      if (!prefersReducedMotion && slides.length > 1) {
        timer = setInterval(() => showSlide(current + 1, true), SLIDE_INTERVAL);
      }
    };

    buttons.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        const target = Number(btn.dataset.heroTarget);
        showSlide(target, true);
        restartTimer();
      });

      btn.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
          e.preventDefault();
          const next = (idx + 1) % buttons.length;
          buttons[next].focus();
          showSlide(next, true);
          restartTimer();
        } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
          e.preventDefault();
          const prev = (idx - 1 + buttons.length) % buttons.length;
          buttons[prev].focus();
          showSlide(prev, true);
          restartTimer();
        }
      });
    });

    // Pause on hover/focus
    heroRoot.addEventListener('mouseenter', () => {
      heroRoot.classList.add('is-paused');
      stopTimer();
    });
    heroRoot.addEventListener('mouseleave', restartTimer);
    heroRoot.addEventListener('focusin', () => {
      heroRoot.classList.add('is-paused');
      stopTimer();
    });
    heroRoot.addEventListener('focusout', (e) => {
      if (!heroRoot.contains(e.relatedTarget)) {
        restartTimer();
      }
    });

    // Mobile swipe gestures on Hero
    let touchStartX = 0;
    let touchStartY = 0;
    heroRoot.addEventListener(
      'touchstart',
      (e) => {
        if (!e.touches.length) return;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      },
      { passive: true }
    );
    heroRoot.addEventListener(
      'touchend',
      (e) => {
        if (!e.changedTouches.length) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        const dy = e.changedTouches[0].clientY - touchStartY;
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          showSlide(dx < 0 ? current + 1 : current - 1, true);
          restartTimer();
        }
      },
      { passive: true }
    );

    restartTimer();
  }

  // =========================================================================
  // 5. Editorial Scroll-Reveal Choreography & Numeric Metric Count-Up
  // =========================================================================
  const animateMetricCount = (el) => {
    if (el.dataset.counted === 'true') return;
    const raw = (el.textContent || '').trim();
    const match = raw.match(/^(\d+)(\+?)$/);
    if (!match) return;

    const target = parseInt(match[1], 10);
    const suffix = match[2] || '';
    if (!Number.isFinite(target) || target < 10) return;

    el.dataset.counted = 'true';
    const duration = 760;
    const start = performance.now();

    const step = (now) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const value = Math.round(target * eased);
      el.textContent = `${value}${suffix}`;
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        el.textContent = raw;
      }
    };

    requestAnimationFrame(step);
  };

  if (!prefersReducedMotion && 'IntersectionObserver' in window) {
    const revealSelectors = [
      '.utility-grid .utility-cell',
      '.section-header',
      '.split-media',
      '.split-body',
      '.metrics-row > div',
      '.editorial-quote',
      '.quote-companion',
      '.index-list .index-row',
      '.grid-3 .card',
      '.grid-2 .card',
      '.grid-4 .card',
      '.timeline .timeline-item',
      '.mission-pillar',
      '.editorial-article',
      '.contact-card',
      '.doc-row',
      '.gallery-grid .gallery-card',
    ];

    const targets = [];
    const seen = new Set();

    revealSelectors.forEach((selector) => {
      document.querySelectorAll(selector).forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        targets.push(el);
      });
    });

    // Compute per-parent stagger delays for siblings
    const parentCounters = new Map();
    targets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      const alreadyVisible = rect.top < window.innerHeight * 0.94;
      if (alreadyVisible) {
        // Zero-latency above-the-fold availability
        return;
      }

      const parent = el.parentElement;
      const count = parentCounters.get(parent) || 0;
      parentCounters.set(parent, count + 1);
      const delay = Math.min(count * 55, 240);

      el.setAttribute('data-reveal', '');
      el.style.setProperty('--reveal-delay', `${delay}ms`);
    });

    const revealElements = Array.from(document.querySelectorAll('[data-reveal]'));

    const revealNode = (node) => {
      node.classList.add('is-revealed');
      node.querySelectorAll('.metric-value').forEach(animateMetricCount);
      if (node.classList.contains('metric-value')) animateMetricCount(node);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            revealNode(entry.target);
            observer.unobserve(entry.target);
          }
        });
      },
      {
        rootMargin: '0px 0px -6% 0px',
        threshold: 0.06,
      }
    );

    revealElements.forEach((el) => observer.observe(el));

    // Also count up any metrics already visible on screen
    document.querySelectorAll('.metric-value').forEach((m) => {
      const r = m.getBoundingClientRect();
      if (r.top < window.innerHeight) {
        animateMetricCount(m);
      }
    });
  }

  // =========================================================================
  // 6. Gallery Category Filter (Gliding Indicator) & Upgraded Lightbox
  // =========================================================================
  const galleryRoot = document.querySelector('[data-gallery-root]');
  if (galleryRoot) {
    const segmented = galleryRoot.querySelector('.segmented-control');
    const filterButtons = Array.from(galleryRoot.querySelectorAll('[data-filter]'));
    const items = Array.from(galleryRoot.querySelectorAll('[data-gallery-item]'));
    const countEl = galleryRoot.querySelector('[data-gallery-count]');
    const lightbox = document.querySelector('[data-lightbox]');
    const lbImg = lightbox?.querySelector('[data-lightbox-img]');
    const lbTitle = lightbox?.querySelector('[data-lightbox-title]');
    const lbCounter = lightbox?.querySelector('[data-lightbox-counter]');
    const lbClose = lightbox?.querySelector('[data-lightbox-close]');
    const lbPrev = lightbox?.querySelector('[data-lightbox-prev]');
    const lbNext = lightbox?.querySelector('[data-lightbox-next]');

    // Gliding active tab indicator
    let glider = null;
    const positionGlider = (activeBtn) => {
      if (!segmented || !glider || !activeBtn) return;
      const segRect = segmented.getBoundingClientRect();
      const btnRect = activeBtn.getBoundingClientRect();
      // Only use glider when buttons sit on a single row
      const singleRow = Math.abs(btnRect.height - (segRect.height - 8)) < 14;
      if (!singleRow) {
        segmented.classList.remove('has-glider');
        glider.style.opacity = '0';
        return;
      }
      segmented.classList.add('has-glider');
      glider.style.opacity = '1';
      glider.style.width = `${btnRect.width}px`;
      glider.style.transform = `translateX(${btnRect.left - segRect.left}px)`;
    };

    if (segmented && filterButtons.length > 0) {
      glider = document.createElement('span');
      glider.className = 'segmented-glider';
      glider.setAttribute('aria-hidden', 'true');
      segmented.insertBefore(glider, segmented.firstChild);
      const initialActive = filterButtons.find((b) => b.classList.contains('is-active')) || filterButtons[0];
      requestAnimationFrame(() => positionGlider(initialActive));
      window.addEventListener(
        'resize',
        () => {
          const currentActive = filterButtons.find((b) => b.classList.contains('is-active')) || filterButtons[0];
          positionGlider(currentActive);
        },
        { passive: true }
      );
    }

    let visibleItems = items.slice();
    let activeIndex = 0;
    let lastFocusedCard = null;

    const applyFilter = (category) => {
      let activeBtn = null;
      filterButtons.forEach((btn) => {
        const active = btn.dataset.filter === category;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        if (active) activeBtn = btn;
      });
      positionGlider(activeBtn);

      visibleItems = [];
      let shownIdx = 0;
      items.forEach((item) => {
        const match = category === 'all' || item.dataset.category === category;
        item.hidden = !match;
        item.classList.remove('is-entering');
        if (match) {
          item.classList.add('is-revealed');
          if (!prefersReducedMotion) {
            void item.offsetWidth;
            item.style.animationDelay = `${Math.min(shownIdx * 35, 180)}ms`;
            item.classList.add('is-entering');
          }
          shownIdx += 1;
          visibleItems.push(item);
        }
      });

      if (countEl) {
        countEl.textContent = `${visibleItems.length} ${visibleItems.length === 1 ? 'photograph' : 'photographs'}`;
      }
    };

    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => applyFilter(btn.dataset.filter || 'all'));
    });

    const preloadAdjacent = (index) => {
      if (visibleItems.length < 2) return;
      [index - 1, index + 1].forEach((i) => {
        const neighbor = visibleItems[(i + visibleItems.length) % visibleItems.length];
        const src = neighbor?.dataset.full;
        if (src) {
          const img = new Image();
          img.referrerPolicy = 'no-referrer';
          img.src = src;
        }
      });
    };

    const setLightboxContent = (index, animateSwap) => {
      if (!lightbox || !lbImg || visibleItems.length === 0) return;
      activeIndex = (index + visibleItems.length) % visibleItems.length;
      const item = visibleItems[activeIndex];
      const nextSrc = item.dataset.full || item.querySelector('img')?.src || '';
      const nextAlt = item.dataset.title || 'Agastya International School Campus';

      const apply = () => {
        lbImg.src = nextSrc;
        lbImg.alt = nextAlt;
        if (lbTitle) lbTitle.textContent = `${item.dataset.title || 'Campus Photo'} — ${item.dataset.label || ''}`;
        if (lbCounter) lbCounter.textContent = `${activeIndex + 1} / ${visibleItems.length}`;
        preloadAdjacent(activeIndex);
      };

      if (!animateSwap || prefersReducedMotion) {
        apply();
        return;
      }

      lbImg.classList.add('is-swapping');
      setTimeout(() => {
        apply();
        requestAnimationFrame(() => lbImg.classList.remove('is-swapping'));
      }, 130);
    };

    const openLightbox = (index, triggerEl) => {
      if (!lightbox || !lbImg || visibleItems.length === 0) return;
      lastFocusedCard = triggerEl || document.activeElement;
      const wasOpen = lightbox.dataset.open === 'true';
      setLightboxContent(index, wasOpen);
      if (!wasOpen) {
        lightbox.dataset.open = 'true';
        document.body.style.overflow = 'hidden';
        lbClose?.focus();
      }
    };

    const closeLightbox = () => {
      if (!lightbox) return;
      lightbox.dataset.open = 'false';
      document.body.style.overflow = '';
      if (lastFocusedCard && typeof lastFocusedCard.focus === 'function') {
        lastFocusedCard.focus();
      }
    };

    items.forEach((item) => {
      item.addEventListener('click', () => {
        const idx = visibleItems.indexOf(item);
        if (idx !== -1) openLightbox(idx, item);
      });
    });

    lbClose?.addEventListener('click', closeLightbox);
    lbPrev?.addEventListener('click', () => setLightboxContent(activeIndex - 1, true));
    lbNext?.addEventListener('click', () => setLightboxContent(activeIndex + 1, true));

    lightbox?.addEventListener('click', (e) => {
      if (e.target === lightbox) closeLightbox();
    });

    // Touch swipe inside Lightbox
    let lbTouchX = 0;
    lightbox?.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length) lbTouchX = e.touches[0].clientX;
      },
      { passive: true }
    );
    lightbox?.addEventListener(
      'touchend',
      (e) => {
        if (!e.changedTouches.length || lightbox.dataset.open !== 'true') return;
        const dx = e.changedTouches[0].clientX - lbTouchX;
        if (Math.abs(dx) > 48) {
          setLightboxContent(dx < 0 ? activeIndex + 1 : activeIndex - 1, true);
        }
      },
      { passive: true }
    );

    document.addEventListener('keydown', (e) => {
      if (!lightbox || lightbox.dataset.open !== 'true') return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') setLightboxContent(activeIndex - 1, true);
      if (e.key === 'ArrowRight') setLightboxContent(activeIndex + 1, true);
    });
  }

  // =========================================================================
  // 7. Contact Form Submission Handler (Inline Validation Polish)
  // =========================================================================
  const contactForm = document.querySelector('[data-contact-form]');
  if (contactForm) {
    const statusBox = contactForm.querySelector('[data-form-status]');
    const submitBtn = contactForm.querySelector('button[type="submit"]');
    const controls = Array.from(contactForm.querySelectorAll('.form-control'));

    controls.forEach((ctrl) => {
      ctrl.addEventListener('input', () => {
        ctrl.classList.remove('is-invalid');
      });
    });

    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!statusBox || !submitBtn) return;

      controls.forEach((ctrl) => ctrl.classList.remove('is-invalid'));

      const formData = new FormData(contactForm);
      const payload = {
        subject: String(formData.get('subject') || '').trim(),
        name: String(formData.get('name') || '').trim(),
        phone: String(formData.get('phone') || '').trim(),
        email: String(formData.get('email') || '').trim(),
        message: String(formData.get('message') || '').trim(),
        privacyAccepted: formData.get('privacy') === 'on',
      };

      statusBox.className = 'form-status';

      let firstInvalid = null;
      if (!payload.name) {
        const el = contactForm.querySelector('[name="name"]');
        el?.classList.add('is-invalid');
        firstInvalid = firstInvalid || el;
      }
      if (!payload.phone && !payload.email) {
        const phoneEl = contactForm.querySelector('[name="phone"]');
        const emailEl = contactForm.querySelector('[name="email"]');
        phoneEl?.classList.add('is-invalid');
        emailEl?.classList.add('is-invalid');
        firstInvalid = firstInvalid || phoneEl;
      }
      if (!payload.message) {
        const el = contactForm.querySelector('[name="message"]');
        el?.classList.add('is-invalid');
        firstInvalid = firstInvalid || el;
      }

      if (firstInvalid) {
        statusBox.textContent = 'Please provide your name, phone or email, and a message.';
        statusBox.classList.add('is-visible', 'is-error');
        firstInvalid.focus();
        return;
      }

      if (!payload.privacyAccepted) {
        statusBox.textContent = 'Please confirm that you have read and understand the Privacy Policy.';
        statusBox.classList.add('is-visible', 'is-error');
        contactForm.querySelector('[name="privacy"]')?.focus();
        return;
      }

      const originalLabel = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending...';

      try {
        const res = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || 'Could not submit inquiry.');
        }
        statusBox.textContent = data.message || 'Thank you for reaching out. Our school office will contact you shortly.';
        statusBox.classList.add('is-visible', 'is-success');
        contactForm.reset();
      } catch (err) {
        statusBox.textContent = err.message || 'Unable to send right now. Please call +91 87338 35135.';
        statusBox.classList.add('is-visible', 'is-error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
      }
    });
  }

  // =========================================================================
  // 8. Zero-Broken-Image Policy Fallback
  // =========================================================================
  document.querySelectorAll('img').forEach((img) => {
    img.addEventListener('error', () => {
      if (img.dataset.fallbackApplied) return;
      img.dataset.fallbackApplied = 'true';
      const parent = img.parentElement;
      if (!parent) return;
      img.style.display = 'none';
      const fallback = document.createElement('div');
      fallback.className = 'img-fallback';
      fallback.textContent = img.alt || 'Agastya International School';
      parent.appendChild(fallback);
    });
  });
})();
