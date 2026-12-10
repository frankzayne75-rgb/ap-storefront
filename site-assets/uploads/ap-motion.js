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
    link.href = '/au-roids-theme.css?v=5';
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

  function isLikelyAuthed() {
    try {
      if (document.body && document.body.classList.contains('ap-authed')) return true;
      if (/(?:^|;\s*)ap_ar_gate=1(?:;|$)/.test(document.cookie || '')) return true;
      var raw = sessionStorage.getItem('ap_ar_sess_v3');
      if (!raw) return false;
      var s = JSON.parse(raw);
      return !!(s && s.email && (!s.exp || s.exp > Date.now()));
    } catch (e) {
      return false;
    }
  }

  function buildHero() {
    var hero = document.querySelector('.elementor-element-e910896');
    if (!hero || document.getElementById('ap-hero')) return;
    if (!document.body.classList.contains('home') && location.pathname !== '/') return;
    var sub = isLikelyAuthed()
      ? 'Buy the best steroids in Australia — injectables, orals, PCT, HGH &amp; peptides. Fast AU shipping.'
      : 'Buy the best steroids in Australia — injectables, orals, PCT, HGH &amp; peptides. Sign in to shop.';
    hero.innerHTML =
      '<section id="ap-hero">' +
      '<span class="ap-hero-eyebrow">Australia\'s trusted catalogue</span>' +
      '<div class="ap-hero-brand">AU Roids</div>' +
      '<h1 class="ap-hero-title">Anabolic Steroids for sale in Australia</h1>' +
      '<p class="ap-hero-sub">' +
      sub +
      '</p>' +
      '<div class="ap-hero-cta">' +
      '<a href="/shop/" class="ap-btn ap-btn-gold">Shop catalogue</a>' +
      '<a href="/product-category/anabolic-steroids/" class="ap-btn">Anabolic steroids</a>' +
      '</div></section>';
  }

  function upgradeFooter() {
    if (document.getElementById('ar-site-footer')) return;
    var year = new Date().getFullYear();
    var html =
      '<footer id="ar-site-footer" class="ar-footer" role="contentinfo">' +
      '<div class="ar-footer-inner">' +
      '<div class="ar-footer-brand">' +
      '<a href="/" class="ar-footer-logo"><img src="' +
      LOGO +
      '" alt="' +
      BRAND +
      '" width="168" height="36" loading="lazy" decoding="async"></a>' +
      '<p class="ar-footer-tagline">' +
      TAGLINE +
      '</p>' +
      '<a class="ar-footer-tg" href="https://t.me/anabolicpharmacys" target="_blank" rel="noopener noreferrer">Chat on Telegram</a>' +
      '</div>' +
      '<div class="ar-footer-col">' +
      '<h3>Shop</h3><ul>' +
      '<li><a href="/shop/">All products</a></li>' +
      '<li><a href="/cart/">Cart</a></li>' +
      '<li><a href="/checkout/">Checkout</a></li>' +
      '<li><a href="/my-account/">My account</a></li>' +
      '<li><a href="/contact-us/">Contact</a></li>' +
      '</ul></div>' +
      '<div class="ar-footer-col">' +
      '<h3>Categories</h3><ul>' +
      '<li><a href="/product-category/anabolic-steroids/">Anabolic steroids</a></li>' +
      '<li><a href="/product-category/injectable-steroids/">Injectables</a></li>' +
      '<li><a href="/product-category/oral-steroids/">Orals</a></li>' +
      '<li><a href="/product-category/peptides/">Peptides</a></li>' +
      '<li><a href="/product-category/sarms/">SARMs</a></li>' +
      '</ul></div>' +
      '<div class="ar-footer-col">' +
      '<h3>Payments</h3><ul class="ar-footer-pay">' +
      '<li>Bitcoin</li><li>Bank transfer</li><li>PayID</li>' +
      '</ul>' +
      '<p class="ar-footer-note">Free shipping on orders from AUD&nbsp;499.</p>' +
      '</div>' +
      '</div>' +
      '<div class="ar-footer-bar"><span>&copy; ' +
      year +
      ' ' +
      BRAND +
      '</span><span>Australia</span></div>' +
      '</footer>';

    var old =
      document.querySelector('.footer-container') ||
      document.querySelector('footer.footer-container') ||
      document.querySelector('.wd-footer');
    var copy = document.querySelector('.copyrights-wrapper');
    var mount = document.createElement('div');
    mount.innerHTML = html;
    var footer = mount.firstChild;
    if (old && old.parentNode) {
      old.parentNode.insertBefore(footer, old);
      old.parentNode.removeChild(old);
    } else {
      var wrap = document.querySelector('.website-wrapper') || document.body;
      wrap.appendChild(footer);
    }
    if (copy && copy.parentNode) copy.parentNode.removeChild(copy);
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
