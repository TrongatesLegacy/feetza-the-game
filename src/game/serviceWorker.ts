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

// ?nosw: the way out on one device: every worker of this site's scope unregistered and its caches deleted (the page
// then loads as without one)
if (on && new URLSearchParams(location.search).has('nosw')) {
  void navigator.serviceWorker.getRegistrations().then((rs) => Promise.all(rs.map((r) => r.unregister())));
  void caches.keys().then((ns) => Promise.all(ns.filter((n) => n.startsWith('feetza-sw')).map((n) => caches.delete(n))));
}

export function registerServiceWorker(): void {
  if (!on || asked || new URLSearchParams(location.search).has('nosw')) return;
  asked = true;
  const base = (import.meta.env.BASE_URL || './').replace(/\/?$/, '/');
  void navigator.serviceWorker
    .register(`${base}sw.js`, { scope: base })
    .then(() => navigator.serviceWorker.ready)
    .then((reg) => {
      // a newer build's worker waiting (this page is its build's: a reload keeps the old worker otherwise): it may
      // take over if this is the only page open (src/sw.js)
      const entry = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src;
      const skip = (w: ServiceWorker | null) => entry && w?.postMessage({ skip: new URL(entry).pathname.split('/').slice(-2).join('/') });
      skip(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        w?.addEventListener('statechange', () => w.state === 'installed' && skip(w));
      });
      if (controlled) return;
      // the files this page fetched before the worker was there (it keeps the ones it names, from the browser's
      // cache only: nothing is fetched again)
      const urls = performance.getEntriesByType('resource').map((e) => e.name);
      reg.active?.postMessage({ adopt: urls });
    })
    .catch(() => {});
}
