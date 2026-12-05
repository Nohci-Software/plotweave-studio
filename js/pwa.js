/* Plotweave Studio — optional PWA installation.
 *
 * The app is always usable in a normal browser tab. The service worker is
 * registered only on HTTPS/localhost so the browser can offer an install
 * prompt; the user decides whether to install the standalone app.
 */
(function () {
  'use strict';

  const secure = location.protocol === 'https:' ||
    location.hostname === 'localhost' ||
    location.hostname === '127.0.0.1';
  const supported = 'serviceWorker' in navigator && secure;

  let deferredPrompt = null;
  let installed = false;
  const listeners = [];

  function isStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;
  }

  function isIos() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function state() {
    const standalone = installed || isStandalone();
    return {
      secure: secure,
      supported: supported,
      standalone: standalone,
      canInstall: Boolean(deferredPrompt) && !standalone,
      ios: isIos()
    };
  }

  function emit() {
    const snapshot = state();
    listeners.forEach(function (fn) {
      try { fn(snapshot); } catch (error) { /* ignore */ }
    });
  }

  function promptInstall() {
    if (!deferredPrompt) return Promise.resolve({ outcome: 'unavailable' });
    const event = deferredPrompt;
    deferredPrompt = null;
    event.prompt();
    return Promise.resolve(event.userChoice).then(function (choice) {
      emit();
      return choice;
    }).catch(function () {
      emit();
      return { outcome: 'dismissed' };
    });
  }

  function register() {
    if (!supported) return;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (registration) {
        return registration.update();
      }).catch(function () {
        /* file://, private mode or blocked storage: the site still works. */
      });
    });
  }

  function init() {
    if (!supported) return;
    register();

    window.addEventListener('beforeinstallprompt', function (event) {
      event.preventDefault();
      deferredPrompt = event;
      emit();
    });

    window.addEventListener('appinstalled', function () {
      deferredPrompt = null;
      installed = true;
      emit();
    });

    const media = window.matchMedia('(display-mode: standalone)');
    if (media.addEventListener) media.addEventListener('change', emit);
  }

  window.PWA = {
    init: init,
    state: state,
    promptInstall: promptInstall,
    onChange: function (fn) { listeners.push(fn); }
  };
})();
