// The Node painter's page (scripts/prebuild-node/painter.mjs): the page's globals the painters use, backed by
// @napi-rs/canvas (Skia on the CPU), so the art code runs with no browser. Only what the paint path reaches: a canvas
// element, OffscreenCanvas, ImageData, Path2D, Image, createImageBitmap, the page's fonts, fetch of the game's public
// files, and enough of window / document / navigator for Phaser's module to load (its Math, Display and BlendModes;
// nothing is rendered by it).
//
//   import { installShim } from './shim.mjs';  installShim();   (before the page's modules are imported)

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { installBoundedBlur } from './bounded.mjs';
import { installFonts, installOwnWeights } from './fonts.mjs';
import { installDom } from './dom.mjs';

const ROOT = new URL('../..', import.meta.url).pathname;
const require = createRequire(join(ROOT, 'package.json'));
const napi = require('@napi-rs/canvas');
const { Path2D, ImageData, Image, DOMMatrix, DOMPoint, createCanvas } = napi;

/** The canvas class the painters' `instanceof HTMLCanvasElement` checks and `document.createElement('canvas')` see. */
const CanvasProto = Object.getPrototypeOf(createCanvas(1, 1));
const CanvasClass = CanvasProto.constructor;

/** An ImageBitmap stand-in: a canvas (drawImage takes it; .close() is a no-op). A crop reaching outside its source is
 *  transparent there, as the browser's createImageBitmap has it (src/game/packs.ts crop puts a trimmed frame back in
 *  its margins so): only the part inside the source is drawn, 1:1. */
function bitmapOf(src, sx = 0, sy = 0, sw, sh) {
  const w = sw ?? src.width;
  const h = sh ?? src.height;
  const c = createCanvas(Math.max(1, w), Math.max(1, h));
  const [x0, y0] = [Math.max(0, sx), Math.max(0, sy)];
  const [x1, y1] = [Math.min(src.width, sx + w), Math.min(src.height, sy + h)];
  if (x1 > x0 && y1 > y0) c.getContext('2d').drawImage(src, x0, y0, x1 - x0, y1 - y0, x0 - sx, y0 - sy, x1 - x0, y1 - y0);
  c.close = () => {};
  return c;
}

/**
 * The page's globals. `search`: the page's query (location.search; the unit page's by default: ?prebuild=plan and
 * ?prebuild=check run src/devPrebuild.ts's other modes). `packs`: where `packs/…` is fetched from (the check reads the
 * packs it compares; default public/packs, as the dev server serves them).
 */
export function installShim({ search = '?dev&noArtCache&prebuild=unit', packs = null } = {}) {
  const g = globalThis;
  // text drawn by the OS's own renderer, as Chrome draws it (CoreText on macOS, Fontations on Linux; napi's default,
  // FreeType, isn't Chrome's)
  napi.setTextRenderer('system');
  // fonts the page loads (src/main.ts: @fontsource Lilita One 400, Fredoka 400/600/700); the rest (Arial Black,
  // Impact, Georgia, system-ui…) come from the system, as Chrome takes them
  const fs = join(ROOT, 'node_modules/@fontsource');
  const lilita = join(fs, 'lilita-one/files/lilita-one-latin-400-normal.woff2');
  const fredoka = [400, 600, 700].map((weight) => ({ weight, file: join(fs, `fredoka/files/fredoka-latin-${weight}-normal.woff2`) }));
  napi.GlobalFonts.registerFromPath(lilita, 'Lilita One');
  // (napi keeps one file per registered name on macOS, the last: there each Fredoka weight gets a name of its own,
  // picked by the font string's weight: fonts.mjs installOwnWeights)
  if (process.platform === 'linux') for (const f of fredoka) napi.GlobalFonts.registerFromPath(f.file, 'Fredoka');
  else installOwnWeights(napi, 'Fredoka', fredoka);
  // On Linux, the family Chrome draws each name the painters use with (Chrome takes a family it hasn't only when
  // fontconfig's substitute is metric-compatible: Liberation for Arial, Times New Roman and Courier New; otherwise
  // it moves on down the list): fonts.mjs registers each of those faces under a private name and rewrites every
  // font string's families to them, so napi never resolves a name itself (checked on the ubuntu runner).
  // PREBUILD_NODE_FONTMAP (any OS, for testing) gives Chrome's map.
  if (process.platform === 'linux' || process.env.PREBUILD_NODE_FONTMAP) installFonts(napi, shimStats);

  // (a canvas's 2d context, for its resize below)
  const CTX = Symbol('ctx');
  const getContext = CanvasProto.getContext;
  CanvasProto.getContext = function (type, ...rest) {
    const x = getContext.call(this, type, ...rest);
    if (type === '2d' && x) this[CTX] = x;
    return x;
  };
  /** bounded.mjs's reset of a context's kept state (its clip box, saved states and path), once it's installed */
  let resetBounds = null;

  // A canvas's and an ImageData's width and height kept in JS: napi's getters cross into native code (about 180 ns a
  // read, Chrome's a few), and the painters read them in pixel loops (the prebuild's own drawnBox reads c.width once a
  // pixel: 2.3 s of the live unit's 15). The native value is read once and kept, and every set goes through.
  for (const [P, keys] of [[CanvasProto, ['width', 'height']], [ImageData.prototype, ['width', 'height']]]) {
    for (const k of keys) {
      const d = Object.getOwnPropertyDescriptor(P, k);
      if (!d?.get) continue;
      const slot = Symbol(k);
      Object.defineProperty(P, k, {
        configurable: true,
        enumerable: d.enumerable,
        get() {
          const v = this[slot];
          return v === undefined ? (this[slot] = d.get.call(this)) : v;
        },
        ...(d.set
          ? {
              set(v) {
                d.set.call(this, v);
                this[slot] = d.get.call(this);
                // (setting a canvas's size, even to the same, resets its context, napi's as a browser's: the bounds'
                // state of it too)
                if (this[CTX] && resetBounds) resetBounds(this[CTX]);
              },
            }
          : {}),
      });
    }
  }

  // napi's blurs clipped to what they can touch (bounded.mjs; PREBUILD_NODE_BOUND=0 leaves them whole)
  if (process.env.PREBUILD_NODE_BOUND !== '0') resetBounds = installBoundedBlur(Object.getPrototypeOf(createCanvas(1, 1).getContext('2d')), Path2D, shimStats);

  g.HTMLCanvasElement = CanvasClass;
  // PNG at zlib level 1 with the Sub filter: lossless, about 7× faster than napi's default (level 6, every filter;
  // the prebuild's atlases go on to cwebp, so only the pixels count), and still smaller than Chrome's own PNGs
  const PNG = { compressionLevel: 1, filters: 0x10 };
  const encode = (c, type) => (type === 'image/webp' ? c.encodeSync('webp') : c.encodeSync('png', PNG));
  g.OffscreenCanvas = class OffscreenCanvas {
    constructor(w, h) {
      const c = createCanvas(w, h);
      c.convertToBlob = async (o) => new Blob([encode(c, o?.type)], { type: o?.type ?? 'image/png' });
      c.transferToImageBitmap = () => bitmapOf(c);
      return c;
    }
  };
  CanvasProto.toBlob = function (cb, type) {
    cb(new Blob([encode(this, type)], { type: type ?? 'image/png' }));
  };
  CanvasProto.toDataURL = function (type) {
    return `data:${type === 'image/webp' ? 'image/webp' : 'image/png'};base64,${encode(this, type).toString('base64')}`;
  };
  // (Chrome's canvases have a style; Phaser and a few painters touch it)
  if (!('style' in CanvasProto)) Object.defineProperty(CanvasProto, 'style', { get() { return (this.__style ??= {}); } });
  for (const k of ['addEventListener', 'removeEventListener', 'focus', 'blur', 'setAttribute']) CanvasProto[k] ??= () => {};
  // (an ImageBitmap is a canvas here, and the check closes what it reads: src/devPrebuild.ts)
  CanvasProto.close ??= () => {};
  CanvasProto.getBoundingClientRect ??= function () {
    return { left: 0, top: 0, x: 0, y: 0, width: this.width, height: this.height, right: this.width, bottom: this.height };
  };
  g.ImageData = ImageData;
  g.Path2D = Path2D;
  g.Image = Image;
  g.HTMLImageElement = Image;
  g.ImageBitmap = CanvasClass;
  g.DOMMatrix ??= DOMMatrix;
  g.DOMPoint ??= DOMPoint;
  g.CanvasRenderingContext2D = Object.getPrototypeOf(createCanvas(1, 1).getContext('2d')).constructor;
  g.createImageBitmap = async (src, ...rest) => {
    if (src instanceof Blob) {
      const img = new Image();
      img.src = Buffer.from(await src.arrayBuffer());
      await (img.decode ? img.decode() : null);
      return bitmapOf(img);
    }
    if (src instanceof ImageData) {
      const c = createCanvas(src.width, src.height);
      c.getContext('2d').putImageData(src, 0, 0);
      c.close = () => {};
      return c;
    }
    const [sx, sy, sw, sh] = typeof rest[0] === 'number' ? rest : [];
    return bitmapOf(src, sx, sy, sw, sh);
  };
  // fetch of the game's own files (relative URLs, as the page has them: art/textures/…): from public/
  const realFetch = g.fetch;
  // (each fetch of the page's own files leaves a resource timing entry, as the browser's do: the page's code observes
  // them (src/game/assets.ts notes when it last fetched), so the same code runs here while a unit paints, and the
  // deps' coverage sees it as Chrome's does)
  const timed = (s, res) => {
    const t = performance.now();
    try {
      performance.markResourceTiming?.({ startTime: t, endTime: t, finalServiceWorkerStartTime: 0, redirectStartTime: 0, redirectEndTime: 0, postRedirectStartTime: 0, finalConnectionTimingInfo: null, finalNetworkRequestStartTime: 0, finalNetworkResponseStartTime: 0, encodedBodySize: 0, decodedBodySize: 0 }, new URL(s, g.location.href).href, 'fetch', g, '', {}, res.status, '');
    } catch {
      /* (a Node without it: no entry) */
    }
    return res;
  };
  g.fetch = async (url, init) => (/^[a-z]+:/i.test(String(url)) ? realFetch(url, init) : timed(String(url), await localFetch(url, init)));
  const localFetch = async (url, init) => {
    const s = String(url);
    if (/^[a-z]+:/i.test(s)) return realFetch(url, init);
    // (the prebuild page posts its atlases here: handed to the runner's hook)
    if (s.startsWith('/__prebuild/atlas')) return new Response(JSON.stringify(await g.__prebuildPost(new URL(s, 'http://x').searchParams.get('name'), Buffer.from(await init.body.arrayBuffer()))), { status: 200 });
    const rel = s.replace(/^\.?\//, '').replace(/[?#].*$/, '');
    const path = packs && rel.startsWith('packs/') ? join(packs, rel.slice(6)) : join(ROOT, 'public', rel);
    try {
      return new Response(readFileSync(path), { status: 200 });
    } catch {
      return new Response('not found', { status: 404 });
    }
  };
  const noop = () => {};
  // (the art cache records only once the page's fonts are in: src/game/artCache.ts fontsReady)
  const faces = ['Lilita One', 'Fredoka', 'Fredoka', 'Fredoka'].map((family) => ({ family, status: 'loaded' }));
  const fonts = Object.assign(faces, { load: async () => [], check: () => true, ready: Promise.resolve(), add: noop, addEventListener: noop, status: 'loaded' });
  const rect = () => ({ left: 0, top: 0, x: 0, y: 0, width: 1920, height: 1080, right: 1920, bottom: 1080 });
  const el = () => ({ style: {}, appendChild: noop, removeChild: noop, addEventListener: noop, removeEventListener: noop, setAttribute: noop, getAttribute: () => null, getContext: () => null, classList: { add: noop, remove: noop }, getBoundingClientRect: rect, clientWidth: 1920, clientHeight: 1080, offsetWidth: 1920, offsetHeight: 1080, contains: () => false });
  g.document = {
    createElement: (tag) => (String(tag).toLowerCase() === 'canvas' ? createCanvas(300, 150) : el()),
    createElementNS: (_ns, tag) => g.document.createElement(tag),
    fonts,
    documentElement: el(),
    body: el(),
    head: el(),
    readyState: 'complete',
    addEventListener: noop,
    removeEventListener: noop,
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    visibilityState: 'visible',
    hidden: false,
  };
  // (an inert DOM over it, for the page's other modules: src/main.ts's imports and GameScene, as Chrome's page loads
  // them)
  installDom(g, g.document);
  g.window = g;
  g.self = g;
  g.addEventListener = noop;
  g.removeEventListener = noop;
  g.devicePixelRatio = 1;
  g.innerWidth = 1920;
  g.innerHeight = 1080;
  g.screen = { width: 1920, height: 1080, orientation: {} };
  g.location = { search, href: `http://localhost/${search}`, pathname: '/', hostname: 'localhost', origin: 'http://localhost' };
  try {
    Object.defineProperty(g, 'navigator', { value: { userAgent: 'Node', maxTouchPoints: 0, hardwareConcurrency: 4, language: 'en' }, configurable: true, writable: true });
  } catch {
    /* (kept) */
  }
  g.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 0);
  g.cancelAnimationFrame = (id) => clearTimeout(id);
  g.matchMedia = () => ({ matches: false, addEventListener: noop, removeEventListener: noop, addListener: noop });
  g.localStorage = (() => {
    const m = new Map();
    return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } };
  })();
  g.sessionStorage = g.localStorage;
}

export { napi, createCanvas };
/** What the shim did (bounded: blurred draws clipped). */
export const shimStats = {};
