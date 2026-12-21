// The service worker: keeps a build's files on the device, so a return visit loads its code and art from disk (and
// the game plays offline once it has loaded). A build only (src/game/serviceWorker.ts registers it; dev, the
// prebuild's page, the Node core and the sims never do). vite.config.ts (serviceWorker) writes it into the build as
// sw.js, with this build's file lists in BUILD ahead of this code:
//
// - `hashed`: files whose names carry a hash of their contents (the code and fonts in assets/, the art packs'
//   atlases in packs/a/, the sound packs audio/pack-*.bin). A name never changes its contents, so they're served
//   cache-first, whichever version's page asks.
// - `pre`: the code (assets/), fetched into the cache at install, quietly, so a session can load any of it later even
//   after a deploy has taken it off the server, or offline.
// - `other`: the build's files without a hash (the packs' manifest, the single sounds, the painters' textures…):
//   network first, as without a worker (the browser's own cache rules), with the last copy kept for offline.
// - `index`: a hash of this build's index.html. The page is network first; only this build's own page is kept, at
//   install, after its code, and served only offline. A page from a newer deploy is never mixed with this build's
//   code: its own code isn't in this build's lists, so it comes from the network.
//
// One cache for the scope (a pull request's preview, under the site's path, has a scope and cache of its own; this
// worker answers nothing outside its own files). The first worker takes the page that registered it (clients.claim),
// and that page hands over what it fetched before (adopt: from the browser's cache, nothing fetched again), so the
// first return visit already loads from disk. A new build's worker installs beside the running one and takes over
// once every page of the old one has closed (no skipWaiting: an old page still open keeps its files); it then lets
// go of everything its lists don't name, so the cache holds only the current build's files. Anything that goes wrong
// (no storage, quota, a failed fetch) falls through to the network.
//
// Kept as plain JavaScript (a worker's globals aren't the page's; eslint reads it, tsc doesn't): scripts/sw/build.mjs
// writes the lists, scripts/sw/test-update.mjs tests a deploy's update path.

/* global BUILD */
const LAYOUT = 1;
const SCOPE = new URL(self.registration.scope);
const CACHE = `feetza-sw${LAYOUT} ${SCOPE.pathname}`;
const HASHED = new Set(BUILD.hashed);
const OTHER = new Set(BUILD.other);
const PAGE = SCOPE.href;
/** How long the page's request may take before a worker with a copy of its build's page serves that instead. */
const PAGE_WAIT = 5000;

/** A URL's path inside the scope ('' for the page itself), or null outside it. */
const inScope = (url) => (url.origin === SCOPE.origin && url.pathname.startsWith(SCOPE.pathname) ? url.pathname.slice(SCOPE.pathname.length) : null);
const keyOf = (path) => new URL(path, SCOPE).href;
const keep = (res) => res.status === 200 && res.type === 'basic';
/** Where this build's own page is kept: a key for each build, so an older worker still running (with a newer one
 * installed and waiting) serves its own page offline, whose code it names. */
const PAGE_KEY = keyOf(`?build=${BUILD.index.slice(0, 16)}`);
/** The cache, opened once a wake (null without storage: everything goes to the network). */
let opened = null;
const theCache = () => (opened ??= caches.open(CACHE).catch(() => null));

async function sha256(res) {
  const d = await crypto.subtle.digest('SHA-256', await res.arrayBuffer());
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Run `fn` over `items`, `n` at a time. */
async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) await fn(items[i++]);
  }));
}

// The way out (scripts/sw/build.mjs with FEETZA_SW_KILL=1 writes a build whose worker does only this): it takes over
// at once, deletes this scope's caches, unregisters and loads its pages again from the network.
if (BUILD.kill) {
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', (e) => {
    e.waitUntil((async () => {
      for (const name of await caches.keys()) if (/^feetza-sw\d+ /.test(name) && name.slice(name.indexOf(' ') + 1) === SCOPE.pathname) await caches.delete(name);
      await self.registration.unregister();
      for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
    })());
  });
}

self.addEventListener('install', (e) => {
  if (BUILD.kill) return;
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // this build's page, as the server has it now (a deploy since this worker was fetched: the install fails, and the
    // next visit installs the newer one)
    const page = await fetch(PAGE, { cache: 'no-cache' });
    if (!page.ok || (await sha256(page.clone())) !== BUILD.index) throw new Error('the page is another build');
    // its code, but what the cache has already (another build's unchanged files)
    const want = [];
    for (const p of BUILD.pre) if (!(await cache.match(keyOf(p)))) want.push(p);
    await pool(want, 4, async (p) => {
      const res = await fetch(keyOf(p), { priority: 'low', cache: 'force-cache' });
      if (!keep(res)) throw new Error(`${p}: ${res.status}`);
      await cache.put(keyOf(p), res);
    });
    // (the page last: kept only with all its code)
    await cache.put(PAGE_KEY, page);
  })());
});

self.addEventListener('activate', (e) => {
  if (BUILD.kill) return;
  e.waitUntil((async () => {
    // only what this build names stays, and its own page
    const cache = await caches.open(CACHE);
    for (const req of await cache.keys()) {
      const p = inScope(new URL(req.url));
      if (p === '' ? req.url !== PAGE_KEY : !HASHED.has(p) && !OTHER.has(p)) await cache.delete(req);
    }
    // and an older layout's cache for this scope
    for (const name of await caches.keys()) if (name !== CACHE && /^feetza-sw\d+ /.test(name) && name.slice(name.indexOf(' ') + 1) === SCOPE.pathname) await caches.delete(name);
    // the pages open now (a first visit's) go through it from here on. Safe for any build's page: a hashed name is
    // the same file whoever asks, and the rest is the network's (an older build's page never sees this one activate:
    // without skipWaiting it waits for them to close)
    await self.clients.claim();
  })());
});

// A first visit's page hands over what it fetched before the worker was there: the hashed files this build names,
// taken from the browser's cache only (nothing is fetched again).
self.addEventListener('message', (e) => {
  // A waiting worker asked by this build's own page (its entry script), the only page open: it takes over now (a
  // reloaded tab never leaves its old worker otherwise). Never with another page open: it may be an older build's.
  if (e.data?.skip) {
    e.waitUntil((async () => {
      const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      if (e.data.skip === BUILD.entry && all.length === 1 && all[0].id === e.source?.id) await self.skipWaiting();
    })().catch(() => {}));
    return;
  }
  const urls = e.data?.adopt;
  if (!Array.isArray(urls)) return;
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const want = new Set();
    for (const u of urls) {
      let p = null;
      try {
        p = inScope(new URL(u));
      } catch {
        /* not a URL */
      }
      if (p && HASHED.has(p)) want.add(p);
    }
    await pool([...want], 4, async (p) => {
      if (await cache.match(keyOf(p))) return;
      const res = await fetch(keyOf(p), { cache: 'only-if-cached', mode: 'same-origin' }).catch(() => null);
      if (res && keep(res)) await cache.put(keyOf(p), res).catch(() => {});
    });
  })().catch(() => {}));
});

self.addEventListener('fetch', (e) => {
  if (BUILD.kill) return;
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  const p = inScope(url);
  if (req.mode === 'navigate') {
    // (another page under the scope, a preview's: the network's, as without a worker)
    if (p === '' || p === 'index.html') e.respondWith(page(e));
    return;
  }
  if (p === null) return;
  // (anything the worker gets wrong falls through to the network, as without it)
  if (HASHED.has(p)) e.respondWith(cacheFirst(e, keyOf(p)).catch(() => fetch(req)));
  else if (OTHER.has(p)) e.respondWith(networkFirst(e, keyOf(p)));
});

/** The page: the network's, always asked again (a 304 when it hasn't changed; the browser's cache could otherwise
 * give a page ten minutes old, and a deploy is picked up on the next load), this build's own copy only offline. */
async function page(e) {
  const own = () => theCache().then((c) => c?.match(PAGE_KEY)).catch(() => null);
  const net = fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' });
  // (a line that hangs, a captive portal: after PAGE_WAIT ms this build's own page, if it has one, whose code it
  // holds; the network's answer otherwise, however long it takes)
  let timer = 0;
  const late = new Promise((r) => (timer = setTimeout(() => r('late'), PAGE_WAIT)));
  try {
    const first = await Promise.race([net, late]);
    if (first === 'late') {
      const hit = await own();
      if (hit) return hit;
    }
    const res = await net;
    // (a server error, mid-deploy: this build's page if it has one)
    if (res.status >= 500) return (await own()) ?? res;
    // (a redirected answer can't stand for a navigation: the browser's own)
    return res.redirected ? fetch(e.request) : res;
  } catch (err) {
    const hit = await own();
    if (hit) return hit;
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/** A hashed file: the cache's, else the network's (kept). */
async function cacheFirst(e, key) {
  const cache = await theCache();
  const hit = await cache?.match(key).catch(() => null);
  if (hit) return hit;
  // (the browser's cached copy as it is, however old: the name is the contents)
  const res = await fetch(e.request, { cache: 'force-cache' });
  if (cache && keep(res)) e.waitUntil(cache.put(key, res.clone()).catch(() => {}));
  return res;
}

/** A file without a hash: the network's (kept), the last copy offline. */
async function networkFirst(e, key) {
  const cache = await theCache();
  try {
    const res = await fetch(e.request);
    // (kept again only when it changed: the same validator, the same file)
    if (cache && keep(res)) {
      const copy = res.clone();
      e.waitUntil((async () => {
        const tag = copy.headers.get('etag');
        const had = tag ? await cache.match(key) : null;
        if (!had || had.headers.get('etag') !== tag) await cache.put(key, copy);
        else await copy.body?.cancel();
      })().catch(() => {}));
    }
    return res;
  } catch (err) {
    const hit = await cache?.match(key).catch(() => null);
    if (hit) return hit;
    throw err;
  }
}
