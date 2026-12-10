/**
 * ap-boot.js — earliest paint helpers for AU Roids
 * Runs in <head>: instant auth redirect + font preload hints.
 * Avoids downloading a full catalogue page only to bounce to login.
 */
(function () {
  'use strict';
  try {
    var path = location.pathname || '/';
    var isAuth = /\/my-account\/?$/i.test(path);
    if (!isAuth) {
      var hasCookie = document.cookie.indexOf('ap_ar_sess=') !== -1;
      var hasLocal = false;
      try {
        var raw = sessionStorage.getItem('ap_ar_sess_v3');
        if (raw) {
          var s = JSON.parse(raw);
          hasLocal = !!(s && s.email && (!s.exp || s.exp > Date.now()));
        }
      } catch (e) {}
      if (!hasCookie && !hasLocal) {
        var next = encodeURIComponent(path + (location.search || ''));
        location.replace('/my-account/?next=' + next);
        return;
      }
    }
  } catch (e) {}

  // Local Poppins — no Google Fonts round-trip
  try {
    if (!document.getElementById('ar-poppins')) {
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
    }
  } catch (e2) {}
})();
