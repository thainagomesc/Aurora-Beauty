/* fix: emojis protocolos, img primeiro card produtos, init on-view testimonials */
(function () {
  const body = document.body;
  const topbar = document.querySelector('.topbar');
  const navToggle = document.querySelector('.nav-toggle');
  const menu = document.querySelector('.menu');
  const navLinks = menu ? Array.from(menu.querySelectorAll('a[href^="#"]')) : [];
  const scrollTriggers = Array.from(document.querySelectorAll('[data-scroll-to]'));

  function setMenuState(open) {
    if (!menu || !navToggle) return;
    menu.classList.toggle('is-open', open);
    navToggle.classList.toggle('active', open);
    navToggle.setAttribute('aria-expanded', String(open));
    body.classList.toggle('menu-open', open);
  }

  navToggle?.addEventListener('click', () => {
    const isOpen = menu?.classList.contains('is-open');
    setMenuState(!(isOpen ?? false));
  });

  navLinks.forEach((link) => {
    link.addEventListener('click', () => setMenuState(false));
  });

  const breakpoint = window.matchMedia('(min-width: 821px)');
  breakpoint.addEventListener('change', (event) => {
    if (event.matches) {
      setMenuState(false);
    }
  });

  function makeFocusable(element) {
    if (element.tabIndex >= 0) {
      return () => {};
    }
    element.setAttribute('tabindex', '-1');
    return () => {
      if (element.getAttribute('tabindex') === '-1') {
        element.removeAttribute('tabindex');
      }
    };
  }

  function scrollWithOffset(target) {
    if (!target) return;
    const headerHeight = topbar?.offsetHeight ?? 0;
    const offsetTop = target.getBoundingClientRect().top + window.scrollY - headerHeight - 24;
    window.scrollTo({ top: Math.max(offsetTop, 0), behavior: 'smooth' });
    if (typeof target.focus === 'function') {
      const cleanup = makeFocusable(target);
      target.focus({ preventScroll: true });
      target.addEventListener('blur', cleanup, { once: true });
    }
  }

  scrollTriggers.forEach((trigger) => {
    const selector = trigger.getAttribute('data-scroll-to');
    if (!selector) return;
    trigger.addEventListener('click', (event) => {
      event.preventDefault();
      const target = document.querySelector(selector);
      scrollWithOffset(target);
    });
  });

  const internalAnchors = Array.from(document.querySelectorAll('a[href^="#"]'));
  internalAnchors.forEach((anchor) => {
    anchor.addEventListener('click', (event) => {
      const hash = anchor.getAttribute('href');
      if (!hash || hash === '#') return;
      const target = document.querySelector(hash);
      if (!target) return;
      event.preventDefault();
      scrollWithOffset(target);
      if (history.replaceState) {
        history.replaceState(null, '', hash);
      }
    });
  });

  const animatedElements = Array.from(document.querySelectorAll('[data-animate]'));
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      {
        root: null,
        threshold: 0.25,
        rootMargin: '0px 0px -80px 0px',
      }
    );

    animatedElements.forEach((el) => observer.observe(el));
  } else {
    animatedElements.forEach((el) => el.classList.add('is-visible'));
  }

  const sections = Array.from(document.querySelectorAll('main section[id]'));
  const menuAnchors = navLinks;
  let activeSectionId = null;
  let ticking = false;

  function setActiveLink() {
    const scrollY = window.scrollY + (topbar?.offsetHeight ?? 0) + 120;
    let currentId = sections[0]?.id ?? null;

    for (const section of sections) {
      if (scrollY >= section.offsetTop) {
        currentId = section.id;
      }
    }

    if (currentId === activeSectionId) return;
    activeSectionId = currentId;

    menuAnchors.forEach((anchor) => {
      const href = anchor.getAttribute('href');
      anchor.classList.toggle('active', href === `#${currentId}`);
    });
  }

  window.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(() => {
        setActiveLink();
        ticking = false;
      });
      ticking = true;
    }
  });

  window.addEventListener('resize', () => {
    setActiveLink();
  });

  setActiveLink();

  // --- fix: testimonials static (do not touch other features) ---
  (function () {
    const root = document.querySelector('.section.testimonials');
    if (!root) return;

    if (window._testimonialsTimer) { clearInterval(window._testimonialsTimer); }
    if (window._testimonialsRAF) { cancelAnimationFrame(window._testimonialsRAF); }

    const track = root.querySelector('.testimonials-track');
    if (track) {
      track.style.transform = 'none';
      track.style.willChange = 'auto';
    }

    window.DISABLE_TESTIMONIALS_SLIDER = true;
  })();
  if (!window.DISABLE_TESTIMONIALS_SLIDER) {
    const testimonialsSection = document.querySelector('[data-section="testimonials"]') ?? document.querySelector('.section.testimonials');

    const initTestimonialsCarousel = () => {
      if (!testimonialsSection || testimonialsSection.dataset.ready === '1') return;

      const track = testimonialsSection.querySelector('.testimonials-track');
      const shell = testimonialsSection.querySelector('.testimonials-shell');
      const prevBtn = testimonialsSection.querySelector('.slider-control.prev');
      const nextBtn = testimonialsSection.querySelector('.slider-control.next');
      const cards = track ? Array.from(track.children) : [];

      if (!track || cards.length === 0) return;

      testimonialsSection.dataset.ready = '1';

      const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      let sliderIndex = 0;
      let autoplayId;

      const getSlideMetrics = () => {
        if (!cards.length) return { width: 0, gap: 0 };
        const slideRect = cards[0].getBoundingClientRect();
        const gap = parseFloat(getComputedStyle(track).gap || '0');
        return { width: slideRect.width, gap };
      };

      const updateSlider = () => {
        if (!track || !cards.length) return;
        const { width, gap } = getSlideMetrics();
        const offset = sliderIndex * (width + gap);
        track.style.transform = `translateX(-${offset}px)`;
      };

      const goToSlide = (targetIndex) => {
        if (!cards.length) return;
        sliderIndex = (targetIndex + cards.length) % cards.length;
        updateSlider();
      };

      const stopAutoplay = () => {
        if (!autoplayId) return;
        window.clearInterval(autoplayId);
        autoplayId = undefined;
      };

      const startAutoplay = () => {
        if (mediaQuery.matches || cards.length <= 1) return;
        stopAutoplay();
        autoplayId = window.setInterval(() => {
          goToSlide(sliderIndex + 1);
        }, 7000);
      };

      const handleResize = () => {
        sliderIndex = Math.min(sliderIndex, cards.length - 1);
        updateSlider();
      };

      const handlePrefersReducedMotionChange = () => {
        if (mediaQuery.matches) {
          stopAutoplay();
        } else {
          startAutoplay();
        }
      };

      prevBtn?.addEventListener('click', () => {
        goToSlide(sliderIndex - 1);
        startAutoplay();
      });

      nextBtn?.addEventListener('click', () => {
        goToSlide(sliderIndex + 1);
        startAutoplay();
      });

      shell?.addEventListener('mouseenter', stopAutoplay);
      shell?.addEventListener('mouseleave', startAutoplay);
      window.addEventListener('resize', handleResize, { passive: true });

      if (typeof mediaQuery.addEventListener === 'function') {
        mediaQuery.addEventListener('change', handlePrefersReducedMotionChange);
      } else if (typeof mediaQuery.addListener === 'function') {
        mediaQuery.addListener(handlePrefersReducedMotionChange);
      }

      updateSlider();
      startAutoplay();
    };

    const observeTestimonials = () => {
      if (!testimonialsSection) return;

      if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver((entries, io) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              initTestimonialsCarousel();
              io.unobserve(entry.target);
            }
          });
        }, { root: null, rootMargin: '0px', threshold: 0.2 });

        observer.observe(testimonialsSection);
      } else {
        initTestimonialsCarousel();
      }
    };

    observeTestimonials();
  }


  function attachFormHandler(form, message) {
    if (!form) return;

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const feedback = form.querySelector('.form-feedback') ?? (() => {
        const msg = document.createElement('p');
        msg.className = 'form-feedback';
        msg.setAttribute('role', 'status');
        msg.setAttribute('aria-live', 'polite');
        form.insertAdjacentElement('afterbegin', msg);
        return msg;
      })();

      feedback.textContent = message;
      form.reset();
    });
  }

  attachFormHandler(document.querySelector('.consult-form'), 'Recebemos sua solicitação. Nossa concierge retornará em até 48 horas.');
  attachFormHandler(document.querySelector('.newsletter-form'), 'Inscrição confirmada! Prepare-se para receber novidades Aurora Beauty.');
})();











