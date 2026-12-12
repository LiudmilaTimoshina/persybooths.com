// This code runs in the shared COM entry. The calculator stays in its own module.
function loadCompactNoise(doc = document) {
  const win = doc.defaultView;
  const lang = doc.documentElement.lang.toLowerCase();
  if (!['en', 'en-us'].includes(lang) || /^\/(?:de|fr|nl|gb)(?:\/|$)/i.test(win.location.pathname)) return;
  const roots = [...doc.querySelectorAll('[data-persy-compact="office-noise"]')];
  if (!roots.length) return;

  const intent = new win.AbortController();
  let observer;
  let pending;
  function start() {
    if (pending) return;
    observer?.disconnect();
    intent.abort();
    // The chunk is versioned together with the shared entry by the CDN commit pin.
    pending = import(new URL('./chunks/office-noise-compact.js', import.meta.url).href)
      .then(module => module.startCompactNoise(doc))
      .catch(error => console.error('[Persy Office Noise compact]', error));
  }
  for (const root of roots) {
    root.addEventListener('focusin', start, { signal: intent.signal });
    root.addEventListener('pointerover', start, { passive: true, signal: intent.signal });
    root.addEventListener('pointerdown', start, { passive: true, signal: intent.signal });
  }
  if (!win.IntersectionObserver) {
    start();
    return;
  }
  // The initial observer callback handles sections already visible. The buffer
  // gives lower sections time to load without competing with the page's hero.
  observer = new win.IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) start();
  }, { rootMargin: '400px 0px' });
  for (const root of roots) observer.observe(root);
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => loadCompactNoise(), { once: true });
  } else loadCompactNoise();
}
