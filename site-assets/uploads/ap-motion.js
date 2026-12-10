/**
 * AU Roids — motion / chrome / brand swaps
 */
(function () {
  'use strict';

  var LOGO = '/site-assets/uploads/au-roids-logo.svg';
  var BRAND = 'AU Roids';
  var TAGLINE = 'Anabolic Steroids for sale in Australia';

  var styleEl = document.createElement('style');
  styleEl.id = 'ap-motion-runtime';
  styleEl.textContent =
    '#ap-hero{position:relative;overflow:hidden}' +
    '#ap-hero .ap-hero-brand{animation:arBrandIn .7s ease both}' +
    '#ap-hero .ap-hero-title{animation:arBrandIn .85s ease .08s both}' +
    '#ap-hero .ap-hero-sub,#ap-hero .ap-hero-cta{animation:arBrandIn .9s ease .16s both}' +
    '@keyframes arBrandIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}' +
    '.ar-top-notice{animation:arNotice .5s ease both}' +
    '@keyframes arNotice{from{opacity:0}to{opacity:1}}';
  document.head.appendChild(styleEl);

  function ensureThemeCss() {
    if (document.getElementById('au-roids-theme')) return;
    var link = document.createElement('link');
    link.id = 'au-roids-theme';
    link.rel = 'stylesheet';
    link.href = '/au-roids-theme.css?v=3';
    document.head.appendChild(link);
  }

  function fixImages() {
    var fallback = LOGO;
    document.querySelectorAll('img').forEach(function (img) {
      // Promote common lazy-load attributes so images show without WP JS
      var lazy =
        img.getAttribute('data-src') ||
        img.getAttribute('data-lazy-src') ||
        img.getAttribute('data-original') ||
        '';
      if ((!img.getAttribute('src') || /placeholder|data:image\/svg|blank\./i.test(img.getAttribute('src') || '')) && lazy) {
        img.setAttribute('src', lazy);
      }
      var lazySet = img.getAttribute('data-srcset') || img.getAttribute('data-lazy-srcset');
      if (lazySet && !img.getAttribute('srcset')) img.setAttribute('srcset', lazySet);
      img.removeAttribute('data-lazyloaded');
      img.classList.remove('lazyload', 'lazyloading', 'lazyload-blur');
      img.style.opacity = '1';
      img.style.visibility = 'visible';
      if (!img.getAttribute('decoding')) img.setAttribute('decoding', 'async');
      if (!img.getAttribute('loading') && !img.hasAttribute('fetchpriority')) {
        img.setAttribute('loading', 'lazy');
      }
      if (!img.onerror) {
        img.addEventListener(
          'error',
          function () {
            if (img.dataset.arFallback) return;
            img.dataset.arFallback = '1';
            img.removeAttribute('srcset');
            img.src = fallback;
            img.alt = img.alt || BRAND;
          },
          { once: true }
        );
      }
    });
  }

  function injectTopNotice() {
    if (document.querySelector('.ar-top-notice')) return;
    var bar = document.createElement('div');
    bar.className = 'ar-top-notice';
    bar.innerHTML =
      '<strong>AU Roids</strong> — Anabolic Steroids for sale in Australia · Fast AU shipping · BTC / Bank / PayID';
    var wrap = document.querySelector('.website-wrapper') || document.body;
    wrap.insertBefore(bar, wrap.firstChild);
  }

  function swapLogos() {
    document.querySelectorAll('.site-logo img, .wd-logo img, #ap-footer-brand img').forEach(function (img) {
      img.src = LOGO;
      img.srcset = '';
      img.alt = BRAND;
      img.removeAttribute('srcset');
      img.style.maxWidth = img.closest('.whb-mobile-center') ? '160px' : '220px';
    });
  }

  function buildHero() {
    var hero = document.querySelector('.elementor-element-e910896');
    if (!hero || document.getElementById('ap-hero')) return;
    if (!document.body.classList.contains('home') && location.pathname !== '/') return;
    hero.innerHTML =
      '<section id="ap-hero">' +
      '<span class="ap-hero-eyebrow">Australia\'s trusted catalogue</span>' +
      '<div class="ap-hero-brand">AU Roids</div>' +
      '<h1 class="ap-hero-title">Anabolic Steroids for sale in Australia</h1>' +
      '<p class="ap-hero-sub">Buy the best steroids in Australia — injectables, orals, PCT, HGH &amp; peptides. Sign in to shop.</p>' +
      '<div class="ap-hero-cta">' +
      '<a href="/shop/" class="ap-btn ap-btn-gold">Shop catalogue</a>' +
      '<a href="/product-category/anabolic-steroids/" class="ap-btn">Anabolic steroids</a>' +
      '</div></section>';
  }

  function upgradeFooter() {
    var col1 = document.querySelector('.footer-column-1');
    if (!col1) return;
    var existing = document.getElementById('ap-footer-brand');
    if (existing) existing.remove();
    var brand = document.createElement('div');
    brand.id = 'ap-footer-brand';
    brand.innerHTML =
      '<img src="' +
      LOGO +
      '" alt="' +
      BRAND +
      '" width="180" height="36" loading="lazy">' +
      '<p id="ap-footer-tagline">' +
      TAGLINE +
      '. Sign in to shop — cart, checkout, account, and contact run in your browser.</p>';
    col1.insertBefore(brand, col1.firstChild);

    document.querySelectorAll('.copyrights-wrapper, .min-footer').forEach(function (el) {
      el.innerHTML = el.innerHTML
        .replace(/Anabolic Pharmacy AU/gi, BRAND)
        .replace(/anabolic pharmacy au/gi, BRAND);
    });
  }

  function retitleDocument() {
    if (document.title && /Anabolic Pharmacy/i.test(document.title)) {
      document.title = document.title.replace(/Anabolic Pharmacy AU/gi, BRAND);
    }
    var metaSite = document.querySelector('meta[property="og:site_name"]');
    if (metaSite) metaSite.setAttribute('content', BRAND);
  }

  function applyReveal() {
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) {
            e.target.classList.add('ap-visible');
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    document.querySelectorAll('.products .product, li.product, .elementor-heading-title').forEach(function (el, i) {
      if (i > 48) return;
      el.classList.add('ap-reveal');
      io.observe(el);
    });
  }

  function init() {
    ensureThemeCss();
    injectTopNotice();
    swapLogos();
    fixImages();
    buildHero();
    upgradeFooter();
    retitleDocument();
    applyReveal();
    // Second pass after late lazy widgets
    setTimeout(fixImages, 400);
    setTimeout(fixImages, 1500);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
