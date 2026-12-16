// Runs in <head> before the page paints, so there is no flash of the wrong
// theme. Keep it a classic script (not a module) and keep it tiny.
(function () {
  var root = document.documentElement;
  var saved = null;
  try {
    saved = localStorage.getItem('rgs-theme');
  } catch (error) {
    // Storage can be blocked (private mode, strict settings). Use the system theme.
  }
  var dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  root.setAttribute('data-theme', dark ? 'dark' : 'light');
  root.classList.add('js');
})();
