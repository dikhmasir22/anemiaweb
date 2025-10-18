/**
* Template Name: MediNest
* Template URL: https://bootstrapmade.com/medinest-bootstrap-hospital-template/
* Updated: Aug 11 2025 with Bootstrap v5.3.7
* Author: BootstrapMade.com
* License: https://bootstrapmade.com/license/
*/

(function() {
  "use strict";

  /**
   * Apply .scrolled class to the body as the page is scrolled down
   */
  function toggleScrolled() {
    const selectBody = document.querySelector('body');
    const selectHeader = document.querySelector('#header');
    if (!selectHeader.classList.contains('scroll-up-sticky') && !selectHeader.classList.contains('sticky-top') && !selectHeader.classList.contains('fixed-top')) return;
    window.scrollY > 100 ? selectBody.classList.add('scrolled') : selectBody.classList.remove('scrolled');
  }

  document.addEventListener('scroll', toggleScrolled);
  window.addEventListener('load', toggleScrolled);

  /**
   * Mobile navigation
   */
  const navMenu = document.querySelector('#navmenu');
  const navToggle = document.querySelector('.mobile-nav-toggle');
  const navToggleIcon = navToggle ? navToggle.querySelector('i') : null;
  const navBackdrop = document.querySelector('.navmenu-backdrop');
  const navClose = document.querySelector('.navmenu-close');
  const navLinks = navMenu ? navMenu.querySelectorAll('a') : [];
  const bodyEl = document.body;

  const openNav = () => {
    if (!navMenu) return;
    navMenu.classList.add('is-open');
    navMenu.setAttribute('aria-hidden', 'false');
    bodyEl.classList.add('mobile-menu-open');
    if (navToggle) {
      navToggle.classList.add('is-active');
      navToggle.setAttribute('aria-expanded', 'true');
    }
    if (navToggleIcon) {
      navToggleIcon.classList.remove('bi-list');
      navToggleIcon.classList.add('bi-x-lg');
    }
    if (navBackdrop) {
      navBackdrop.classList.add('is-open');
    }
  };

  const closeNav = ({ skipFocus } = { skipFocus: false }) => {
    if (!navMenu) return;
    navMenu.classList.remove('is-open');
    navMenu.setAttribute('aria-hidden', 'true');
    bodyEl.classList.remove('mobile-menu-open');
    if (navToggle) {
      navToggle.classList.remove('is-active');
      navToggle.setAttribute('aria-expanded', 'false');
      if (!skipFocus) {
        navToggle.focus();
      }
    }
    if (navToggleIcon) {
      navToggleIcon.classList.remove('bi-x-lg');
      navToggleIcon.classList.add('bi-list');
    }
    if (navBackdrop) {
      navBackdrop.classList.remove('is-open');
    }
  };

  const toggleNav = () => {
    if (!navMenu) return;
    if (navMenu.classList.contains('is-open')) {
      closeNav();
    } else {
      openNav();
    }
  };

  if (navMenu) {
    navMenu.setAttribute('aria-hidden', 'true');
  }

  if (navToggle) {
    navToggle.addEventListener('click', toggleNav);
  }

  if (navClose) {
    navClose.addEventListener('click', () => closeNav());
  }

  if (navBackdrop) {
    navBackdrop.addEventListener('click', () => closeNav());
  }

  if (navLinks && navLinks.length) {
    navLinks.forEach((link) => {
      link.addEventListener('click', () => closeNav({ skipFocus: true }));
    });
  }

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && navMenu && navMenu.classList.contains('is-open')) {
      closeNav();
    }
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth >= 1200 && navMenu && navMenu.classList.contains('is-open')) {
      closeNav({ skipFocus: true });
    }
  });


  /**
   * Preloader
   */
  const preloader = document.querySelector('#preloader');
  if (preloader) {
    window.addEventListener('load', () => {
      preloader.remove();
    });
  }

  /**
   * Scroll top button
   */
  let scrollTop = document.querySelector('.scroll-top');

  function toggleScrollTop() {
    if (scrollTop) {
      window.scrollY > 100 ? scrollTop.classList.add('active') : scrollTop.classList.remove('active');
    }
  }
  scrollTop.addEventListener('click', (e) => {
    e.preventDefault();
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  });

  window.addEventListener('load', toggleScrollTop);
  document.addEventListener('scroll', toggleScrollTop);

  /**
   * Animation on scroll function and init
   */
  function aosInit() {
    AOS.init({
      duration: 600,
      easing: 'ease-in-out',
      once: true,
      mirror: false
    });
  }
  window.addEventListener('load', aosInit);

  /**
   * Initiate glightbox
   */
  const glightbox = GLightbox({
    selector: '.glightbox'
  });

  /**
   * Initiate Pure Counter
   */
  new PureCounter();

  /**
   * Init isotope layout and filters
   */
  document.querySelectorAll('.isotope-layout').forEach(function(isotopeItem) {
    let layout = isotopeItem.getAttribute('data-layout') ?? 'masonry';
    let filter = isotopeItem.getAttribute('data-default-filter') ?? '*';
    let sort = isotopeItem.getAttribute('data-sort') ?? 'original-order';

    let initIsotope;
    imagesLoaded(isotopeItem.querySelector('.isotope-container'), function() {
      initIsotope = new Isotope(isotopeItem.querySelector('.isotope-container'), {
        itemSelector: '.isotope-item',
        layoutMode: layout,
        filter: filter,
        sortBy: sort
      });
    });

    isotopeItem.querySelectorAll('.isotope-filters li').forEach(function(filters) {
      filters.addEventListener('click', function() {
        isotopeItem.querySelector('.isotope-filters .filter-active').classList.remove('filter-active');
        this.classList.add('filter-active');
        initIsotope.arrange({
          filter: this.getAttribute('data-filter')
        });
        if (typeof aosInit === 'function') {
          aosInit();
        }
      }, false);
    });

  });

  /**
   * Init swiper sliders
   */
  function initSwiper() {
    document.querySelectorAll(".init-swiper").forEach(function(swiperElement) {
      let config = JSON.parse(
        swiperElement.querySelector(".swiper-config").innerHTML.trim()
      );

      if (swiperElement.classList.contains("swiper-tab")) {
        initSwiperWithCustomPagination(swiperElement, config);
      } else {
        new Swiper(swiperElement, config);
      }
    });
  }

  window.addEventListener("load", initSwiper);

  /**
   * Frequently Asked Questions Toggle
   */
  document.querySelectorAll('.faq-item h3, .faq-item .faq-toggle, .faq-item .faq-header').forEach((faqItem) => {
    faqItem.addEventListener('click', () => {
      faqItem.parentNode.classList.toggle('faq-active');
    });
  });

})();