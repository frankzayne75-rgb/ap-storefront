/**
 * ap-boot.js — earliest paint helpers for AU Roids
 * Instant auth gate without blocking logged-in DB sessions
 * (HttpOnly session cookies are invisible to document.cookie).
 */
(function () {
  'use strict';

  function loadFonts() {
    try {
      if (document.getElementById('ar-poppins')) return;
      var pre = document.createElement('link');
      pre.rel = 'preload';
      pre.as = 'font';
      pre.type = 'font/woff2';
      pre.href = '/site-assets/uploads/fonts/poppins-latin-400.woff2';
      pre.crossOrigin = 'anonymous';
      document.head.appendChild(pre);
      var link = document.createElement('link');
      link.id = 'ar-poppins';
      link.rel = 'stylesheet';
      link.href = '/site-assets/uploads/fonts/poppins.css?v=1';
      document.head.appendChild(link);
    } catch (e) {}
  }

  function hasLocalSession() {
    try {
      var raw = sessionStorage.getItem('ap_ar_sess_v3');
      if (!raw) return false;
      var s = JSON.parse(raw);
      return !!(s && s.email && (!s.exp || s.exp > Date.now()));
    } catch (e) {
      return false;
    }
  }

  function hasGateCookie() {
    return /(?:^|;\s*)ap_ar_gate=1(?:;|$)/.test(document.cookie || '');
  }

  function isAuthPage() {
    return /\/my-account\/?$/i.test(location.pathname || '/');
  }

  function bounce() {
    var next = encodeURIComponent((location.pathname || '/') + (location.search || ''));
    location.replace('/my-account/?next=' + next);
  }

  loadFonts();

  try {
    if (isAuthPage()) return;
    if (hasLocalSession() || hasGateCookie()) return;

    // Unknown auth state (API uses HttpOnly cookie). Probe /api/me briefly.
    var style = document.createElement('style');
    style.id = 'ar-boot-hide';
    style.textContent = 'html.ar-booting body{visibility:hidden}';
    document.documentElement.classList.add('ar-booting');
    document.head.appendChild(style);

    var settled = false;
    function allow() {
      if (settled) return;
      settled = true;
      document.documentElement.classList.remove('ar-booting');
      var hide = document.getElementById('ar-boot-hide');
      if (hide && hide.parentNode) hide.parentNode.removeChild(hide);
    }
    function deny() {
      if (settled) return;
      settled = true;
      bounce();
    }

    var timer = setTimeout(deny, 800);
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var opts = { credentials: 'same-origin', headers: { Accept: 'application/json' } };
    if (ctrl) opts.signal = ctrl.signal;
    fetch('/api/me', opts)
      .then(function (res) {
        return res.json().then(function (data) {
          return { ok: res.ok, data: data };
        });
      })
      .then(function (result) {
        clearTimeout(timer);
        if (result && result.data && result.data.user) allow();
        else deny();
      })
      .catch(function () {
        clearTimeout(timer);
        deny();
      });
  } catch (e) {}
})();
