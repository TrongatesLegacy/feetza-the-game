// The page's side of the service worker (src/sw.js: what it keeps and how it serves it). A build registers it once
// a run's needs are in and the warmer has gone quiet (BootScene), so its install (the code not loaded yet, quietly)
// never shares the line with a first visit's loading. Dev, the prebuild's page, the sims and the Node core register
// none (a build only, and only where the browser has service workers).

const on = import.meta.env.PROD && typeof navigator !== 'undefined' && 'serviceWorker' in navigator && typeof window !== 'undefined' && window.isSecureContext;
/** Was this page loaded through the worker? (A first visit's isn't: what it fetched before the worker came is
 * handed over to it once it's running, from the browser's cache: adopt.) */
const controlled = on && !!navigator.serviceWorker.controller;
// (the files fetched so far are listed for the worker: more than the browser's default 250)
if (on && !controlled) performance.setResourceTimingBufferSize(3000);

let asked = false;

export function registerServiceWorker(): void {
  if (!on || asked) return;
  asked = true;
  const base = (import.meta.env.BASE_URL || './').replace(/\/?$/, '/');
  void navigator.serviceWorker
    .register(`${base}sw.js`, { scope: base })
    .then(() => navigator.serviceWorker.ready)
    .then((reg) => {
      if (controlled) return;
      // the files this page fetched before the worker was there (it keeps the ones it names, from the browser's
      // cache only: nothing is fetched again)
      const urls = performance.getEntriesByType('resource').map((e) => e.name);
      reg.active?.postMessage({ adopt: urls });
    })
    .catch(() => {});
}
