// Light / dark shared with the LiveLines app (livelines.recurrentanalytics.com) through one
// functional cookie, agreed with MAIN APP DEV and the owner (2026-11-24):
//   ra_theme=light|dark|system; Domain=.recurrentanalytics.com; Path=/; Max-Age=31536000;
//   SameSite=Lax; Secure
// It stores only the visitor's own display choice: no tracking. Quarto keeps its own copy in
// localStorage ("quarto-color-scheme": "default" = light, "alternate" = dark); this script keeps
// the two in step. Loaded in <head>, before Quarto reads localStorage.
// 2026-12-01: storage fallback, cookie sync on load, and a way back to the device setting
// (window.racTheme.followDevice, used by the phone menu in menu.js).
(function () {
  var NAME = 'ra_theme';
  var KEY = 'quarto-color-scheme';
  var onDomain = /(^|\.)recurrentanalytics\.com$/.test(location.hostname);

  // 0. Browser storage blocked (all cookies blocked in Safari or Firefox, some privacy modes):
  // reading window.localStorage throws, and so would Quarto's inline theme script, which does not
  // guard it. Put an in-memory stand-in in its place for this page, so the switch still works
  // (the choice then lasts until the page is left). Same for sessionStorage.
  function memoryStore() {
    var d = {};
    var has = function (k) { return Object.prototype.hasOwnProperty.call(d, k); };
    return {
      getItem: function (k) { k = String(k); return has(k) ? d[k] : null; },
      setItem: function (k, v) { d[String(k)] = String(v); },
      removeItem: function (k) { delete d[String(k)]; },
      clear: function () { d = {}; },
      key: function (i) { var ks = Object.keys(d); return i < ks.length ? ks[i] : null; },
      get length() { return Object.keys(d).length; }
    };
  }
  ['localStorage', 'sessionStorage'].forEach(function (name) {
    var store = null;
    try {
      store = window[name];
      var probe = '__rac_probe__';
      store.setItem(probe, '1');
      store.removeItem(probe);
      return; // works
    } catch (e) { /* blocked or full: fall through */ }
    window.racStorageFallback = true; // storm.js stays off then
    var mem = memoryStore();
    try { var v = store && store.getItem(KEY); if (v !== null && v !== undefined) mem.setItem(KEY, v); } catch (e) { /* unreadable */ }
    try { Object.defineProperty(window, name, { value: mem, configurable: true, enumerable: true, writable: true }); } catch (e) { /* cannot replace */ }
  });

  function readCookie() {
    try {
      var m = document.cookie.match(/(?:^|;\s*)ra_theme=(light|dark|system)(?:;|$)/);
      return m ? m[1] : null;
    } catch (e) { return null; }
  }
  function writeCookie(value) {
    var c = NAME + '=' + value + '; Path=/; Max-Age=31536000; SameSite=Lax';
    if (location.protocol === 'https:') c += '; Secure';
    if (onDomain) c += '; Domain=.recurrentanalytics.com';
    try { document.cookie = c; } catch (e) { /* cookies blocked: nothing to share */ }
  }
  function stored() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function forget() {
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
  }

  // 1. Before Quarto applies a scheme: take the shared choice, if there is one.
  var shared = readCookie();
  try {
    if (shared === 'light') localStorage.setItem(KEY, 'default');
    else if (shared === 'dark') localStorage.setItem(KEY, 'alternate');
    else if (shared === 'system') localStorage.removeItem(KEY);
  } catch (e) { /* storage blocked: Quarto falls back to its default */ }

  var isDark = function () { return document.body.classList.contains('quarto-dark'); };

  // Back to "follow my device": show the device's scheme now, forget the stored choice and tell
  // the app (ra_theme=system). Quarto's toggle works from the stored choice and stores one again,
  // so it runs first and the choice is removed after it; the observer below runs later still and
  // then finds no explicit choice.
  window.racTheme = {
    followsDevice: function () { return !stored(); },
    followDevice: function () {
      var wantDark = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
      if (wantDark !== isDark() && typeof window.quartoToggleColorScheme === 'function') window.quartoToggleColorScheme();
      forget();
      writeCookie('system');
    },
    // Light or Dark from the phone menu: switch if needed; if the device's scheme is shown already,
    // store it as the visitor's own choice (pinned), as a toggle would.
    choose: function (dark) {
      if (dark !== isDark()) { if (typeof window.quartoToggleColorScheme === 'function') window.quartoToggleColorScheme(); return; }
      if (stored()) return;
      try { localStorage.setItem(KEY, dark ? 'alternate' : 'default'); } catch (e) { /* ignore */ }
      writeCookie(dark ? 'dark' : 'light');
    }
  };

  document.addEventListener('DOMContentLoaded', function () {
    // 2. If Quarto had already applied the other scheme, switch once.
    if ((shared === 'light' && isDark()) || (shared === 'dark' && !isDark())) {
      if (typeof window.quartoToggleColorScheme === 'function') window.quartoToggleColorScheme();
    }
    // 3. A stored choice but no cookie (chosen before the cookie existed, or the cookie ran out):
    // share it once.
    var own = stored();
    if (!shared && (own === 'default' || own === 'alternate')) writeCookie(own === 'alternate' ? 'dark' : 'light');
    // 4. When the visitor toggles here, share the new choice with the app.
    new MutationObserver(function () {
      if (!stored()) return; // no explicit choice: leave the cookie as it is
      var now = isDark() ? 'dark' : 'light';
      if (readCookie() !== now) writeCookie(now);
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  });
})();
