/* Pre-hydration theme bootstrap: applies the persisted preference's resolved
 * theme as data-theme on <html> before first paint (no theme flash).
 * Keep the storage key in sync with THEME_STORAGE_KEY in src/lib/theme/theme.ts.
 * A classic external script, because the production CSP forbids inline scripts. */
(function () {
  try {
    var stored = window.localStorage.getItem('beadazzled.theme');
    var dark =
      stored === 'dark' ||
      (stored !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (dark) {
      document.documentElement.setAttribute('data-theme', 'dark');
      document.documentElement.style.colorScheme = 'dark';
    }
  } catch (error) {
    // Unreadable storage: ThemeProvider applies the default after hydration.
  }
})();
