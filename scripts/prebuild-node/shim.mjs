// Experiment (roadmap item 4): the page's globals the painters use, backed by @napi-rs/canvas (Skia), so the art code
// runs in Node with no browser. Only what the paint path reaches: a canvas element, OffscreenCanvas, ImageData,
// Path2D, Image, createImageBitmap, the page's fonts, fetch of the game's public files, and enough of window /
// document / navigator for Phaser's module to load (its Math, Display and BlendModes; nothing is rendered by it).
//
//   import { installShim } from './shim.mjs';  installShim();   (before the art bundle is imported)

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const ROOT = new URL('../..', import.meta.url).pathname;
const require = createRequire(join(ROOT, 'package.json'));
const napi = require('@napi-rs/canvas');
const { createCanvas, Path2D, ImageData, Image, GlobalFonts, DOMMatrix, DOMPoint } = napi;

/** The canvas class the painters' `instanceof HTMLCanvasElement` checks and `document.createElement('canvas')` see. */
const CanvasProto = Object.getPrototypeOf(createCanvas(1, 1));
const CanvasClass = CanvasProto.constructor;

/** An ImageBitmap stand-in: a canvas (drawImage takes it; .close() is a no-op). */
function bitmapOf(src, sx, sy, sw, sh) {
  const w = sw ?? src.width;
  const h = sh ?? src.height;
  const c = createCanvas(Math.max(1, w), Math.max(1, h));
  c.getContext('2d').drawImage(src, sx ?? 0, sy ?? 0, w, h, 0, 0, w, h);
  c.close = () => {};
  return c;
}

export function installShim() {
  const g = globalThis;
  // text drawn by the OS's own renderer, as Chrome draws it (CoreText on macOS, Fontations on Linux), unless
  // PREBUILD_NODE_TEXT=portable (napi's default: FreeType, the same pixels on every OS, not Chrome's)
  napi.setTextRenderer(process.env.PREBUILD_NODE_TEXT === 'portable' ? 'portable' : 'system');
  // fonts the page loads (src/main.ts: @fontsource Lilita One 400, Fredoka 400/600/700); the rest (Arial Black,
  // Impact, Georgia, system-ui…) come from the system, as Chrome takes them
  const fs = join(ROOT, 'node_modules/@fontsource');
  GlobalFonts.registerFromPath(join(fs, 'lilita-one/files/lilita-one-latin-400-normal.woff2'), 'Lilita One');
  for (const w of [400, 600, 700]) GlobalFonts.registerFromPath(join(fs, `fredoka/files/fredoka-latin-${w}-normal.woff2`), 'Fredoka');

  g.HTMLCanvasElement = CanvasClass;
  g.OffscreenCanvas = class OffscreenCanvas {
    constructor(w, h) {
      const c = createCanvas(w, h);
      c.convertToBlob = async (o) => new Blob([c.encodeSync(o?.type === 'image/webp' ? 'webp' : 'png')], { type: o?.type ?? 'image/png' });
      c.transferToImageBitmap = () => bitmapOf(c);
      return c;
    }
  };
  CanvasProto.toBlob = function (cb, type) {
    cb(new Blob([this.encodeSync(type === 'image/webp' ? 'webp' : 'png')], { type: type ?? 'image/png' }));
  };
  if (!CanvasProto.toDataURL) CanvasProto.toDataURL = function () {
    return `data:image/png;base64,${this.encodeSync('png').toString('base64')}`;
  };
  // (Chrome's canvases have a style; Phaser and a few painters touch it)
  if (!('style' in CanvasProto)) Object.defineProperty(CanvasProto, 'style', { get() { return (this.__style ??= {}); } });
  for (const k of ['addEventListener', 'removeEventListener', 'focus', 'blur', 'setAttribute']) CanvasProto[k] ??= () => {};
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
  g.fetch = async (url, init) => {
    const s = String(url);
    if (/^[a-z]+:/i.test(s)) return realFetch(url, init);
    // (the prebuild page posts its atlases here: handed to the runner's hook)
    if (s.startsWith('/__prebuild/atlas')) return new Response(JSON.stringify(await g.__prebuildPost(new URL(s, 'http://x').searchParams.get('name'), Buffer.from(await init.body.arrayBuffer()))), { status: 200 });
    const path = join(ROOT, 'public', s.replace(/^\.?\//, '').replace(/[?#].*$/, ''));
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
  g.window = g;
  g.self = g;
  g.addEventListener = noop;
  g.removeEventListener = noop;
  g.devicePixelRatio = 1;
  g.innerWidth = 1920;
  g.innerHeight = 1080;
  g.screen = { width: 1920, height: 1080, orientation: {} };
  g.location = { search: '?dev&noArtCache&prebuild=unit', href: 'http://localhost/?dev&noArtCache&prebuild=unit', pathname: '/', hostname: 'localhost', origin: 'http://localhost' };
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

export { napi };
