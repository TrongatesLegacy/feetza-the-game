// Image textures for the painters: real surface detail (skin, sharkskin, leather, velvet, wool, paper, wood, stone,
// brushed and worn metal, lava, caustics, smoke) laid into a painted shape, so a material reads as that material and
// not as a flat fill. The library is public/art/textures/ (CC0, credited in public/art/CREDITS.md; made by
// scripts/textures/run.mjs, listed in textureLib.ts).
//
// A texture modulates what the painter has already painted, under the scene's own light; it never replaces the
// painting. Each comes as up to three maps:
// - 'd' detail: grey grain centred on mid grey (the albedo's large-scale light taken out). `texture()` lays it over a
//   shape with 'overlay' (or 'soft-light'): mid grey changes nothing, so the painted colour and shading stay.
// - 'h' height: for lit bumps. `bump()` turns it into light and shade from the scene's light direction (LIGHT.dir, or
//   the card's own: a fire below) and lays that over the shape: pores, a weave, grain that catch the light.
// - 'c' colour (paper, wood, lava): the albedo itself, for a surface whose colour varies ('multiply' or 'overlay').
//
// Mapped to the shape's form: tiling, a scale (the tile's size in the painter's units), a rotation and an offset, and
// `form` wraps the texture round a cylinder or a sphere inside `box` (the grain crowds towards the edges as the
// surface turns away). The mask is the shape: a Path2D, a function that paints the mask (any fill: its alpha is the
// texture's strength there, so a soft mask fades it), or 'alpha' (what the layer has painted so far: paint a sprite,
// then texture it).
//
// Loading: textures load before painting (loadTextures, awaited by the card painter for its spec's `textures`, in the
// prebuild's Chrome and in the live fallback). With the packs present nothing is painted, so nothing is downloaded.
// If a texture is missing (not loaded, offline), texture() and bump() draw nothing and return false: the painter's
// own look stands. The maps are let go a few seconds after the last paint (they are only needed while painting).
// Nothing here is random: a painter that wants a texture placed differently per card passes an offset from its own
// layer stream.

import { LIGHT } from '../style/kit';
import { type Box, type Ctx } from './kit';
import { TEXTURE_LIB, type TextureName } from './textureLib';

export { TEXTURE_LIB, type TextureName };
export type TexMap = 'd' | 'h' | 'c';

const SUFFIX: Record<TexMap, string> = { d: '', h: '-h', c: '-c' };
const imgs = new Map<string, ImageBitmap>();
const loading = new Map<string, Promise<void>>();
/** The bump shading made from a height map for one light direction (keyed by map and quantised angle). */
const shades = new Map<string, HTMLCanvasElement>();
let dropTimer: ReturnType<typeof setTimeout> | null = null;
/** How long the maps stay after the last paint that used them. */
const KEEP_MS = 8000;

const key = (n: TextureName, m: TexMap) => `${n}${SUFFIX[m]}`;
const hasMap = (n: TextureName, m: TexMap) => (TEXTURE_LIB[n].maps as readonly string[]).includes(m);

/** The URL of a texture's map (relative to the page, as the game's other public files: works under any base). */
export const textureUrl = (n: TextureName, m: TexMap = 'd'): string => `art/textures/${key(n, m)}.webp?v=${TEXTURE_LIB[n].v}`;

/** Downloads so far (the performance check: with the packs present it stays 0). */
export const textureStats = { fetched: 0, failed: 0 };

/** Load these textures (every map each has) before painting with them. Resolves when they're in, or have failed (a
 *  missing texture is no error: the painter falls back to its own look). */
export function loadTextures(names: readonly TextureName[] | undefined): Promise<void> {
  if (!names?.length) return Promise.resolve();
  touch();
  const jobs: Promise<void>[] = [];
  for (const n of names) {
    if (!TEXTURE_LIB[n]) continue;
    for (const m of TEXTURE_LIB[n].maps as readonly TexMap[]) {
      const k = key(n, m);
      if (imgs.has(k)) continue;
      let p = loading.get(k);
      if (!p) {
        p = (async () => {
          try {
            const r = await fetch(textureUrl(n, m));
            if (!r.ok) throw new Error(String(r.status));
            textureStats.fetched++;
            imgs.set(k, await createImageBitmap(await r.blob()));
            // (a map that came in after a drop is let go in its turn)
            touch();
          } catch (e) {
            textureStats.failed++;
            console.warn(`[textures] ${k} didn't load (painting without it)`, e);
          } finally {
            loading.delete(k);
          }
        })();
        loading.set(k, p);
      }
      jobs.push(p);
    }
  }
  return Promise.all(jobs).then(() => undefined);
}

/** While the prebuild paints a card (onlyTextures): the textures its spec lists, and the card. */
let only: { names: ReadonlySet<string>; who: string; told: Set<string> } | null = null;

/** The prebuild's card painter (prebuildCard): until the returned function is called, a texture `names` doesn't list
 *  draws nothing, with an error naming it. A card painted in a bucket would otherwise use whatever maps the cards
 *  before it left loaded, so its packed art would depend on the order and timing of the cards painted before it. For
 *  a synchronous paint only (nothing else paints in between). */
export function onlyTextures(names: readonly TextureName[] | undefined, who: string): () => void {
  only = { names: new Set(names ?? []), who, told: new Set() };
  return () => {
    only = null;
  };
}

/** A texture's map if it's loaded (else null: draw without it). */
export function texImage(n: TextureName, m: TexMap = 'd'): ImageBitmap | null {
  touch();
  if (only && !only.names.has(n)) {
    if (!only.told.has(n)) console.error(`[textures] ${only.who} paints with '${n}' but its spec doesn't list it in textures: drawn without it`);
    only.told.add(n);
    return null;
  }
  return imgs.get(key(n, m)) ?? null;
}

/** Painters at work that hold the maps (holdTextures): while any does, the maps stay, however long it idles. */
let holds = 0;

/** Keep the maps while a paint spread over idle time runs (the card painter's live fallback); call what it returns
 *  when done. */
export function holdTextures(): () => void {
  holds++;
  let done = false;
  return () => {
    if (done) return;
    done = true;
    holds--;
    touch();
  };
}

/** Let the maps go now (they're loaded again if something paints with them), and the scratch canvases with them;
 *  not while a painter holds them. */
export function dropTextures(): void {
  if (dropTimer) clearTimeout(dropTimer);
  dropTimer = null;
  if (holds > 0) return touch();
  for (const b of imgs.values()) b.close();
  imgs.clear();
  shades.clear();
  scratchA = null;
  scratchB = null;
}

function touch(): void {
  if (typeof setTimeout !== 'function') return;
  if (dropTimer) clearTimeout(dropTimer);
  // (decoded maps are ~1 MB each: kept only while something is painting)
  dropTimer = setTimeout(dropTextures, KEEP_MS);
}

// ——— laying a texture into a shape ———

/** A shape to texture: a path, a function painting the mask (its alpha is the strength), or 'alpha' (the layer's
 *  own pixels so far). */
export type TexMask = Path2D | ((m: Ctx) => void) | 'alpha';

/** How a texture is mapped onto its shape. */
export interface TexMapping {
  /** The tile's size in the painter's units (default 160). */
  scale?: number;
  /** Turned by this much (radians): the grain's direction (wood along a plank, brushing across a plate). */
  rot?: number;
  /** Where the tiling starts (painter's units): pass one from the layer's stream to place it differently per card. */
  offset?: [number, number];
  /** Wrapped round a form inside the texture's box: 'cyl' (a limb, a body, a candle: round across its width, its
   *  axis turned by `axis` radians from upright) or 'sphere' (a head, a dome). Flat by default. */
  form?: 'cyl' | 'sphere';
  /** A cylinder's axis, radians from upright (a body lying along a diagonal). */
  axis?: number;
}

export interface TexOpts extends TexMapping {
  /** Which map (default 'd'). */
  map?: TexMap;
  /** How it's laid over the painting: 'overlay' (default for detail and height), 'soft-light' (gentler),
   *  'multiply' (default for colour), 'screen' or 'lighter' (light: caustics, embers). */
  blend?: GlobalCompositeOperation;
  /** Strength (0…1, default 0.6). */
  alpha?: number;
  /** Tint the map before laying it (a colour multiplied into it: red embers, blue caustics). */
  tint?: string;
}

/**
 * Lay texture `n` into a shape: `box` (painter's units) holds the shape; `mask` cuts it. Respects the canvas's
 * transform (a card's view and res). Returns false, having drawn nothing, if the texture isn't loaded.
 */
export function texture(ctx: Ctx, n: TextureName, mask: TexMask, box: Box, o: TexOpts = {}): boolean {
  const m = o.map ?? 'd';
  if (!hasMap(n, m)) return false;
  const img = texImage(n, m);
  if (!img) return false;
  return lay(ctx, img, mask, box, o, o.blend ?? (m === 'c' ? 'multiply' : 'overlay'), o.alpha ?? 0.6, o.tint);
}

export interface BumpOpts extends TexMapping {
  /** Direction the light comes from (towards it, in the canvas's frame: the card's, however the painter has turned its units; default the scene's LIGHT.dir, from the top left). */
  light?: readonly [number, number];
  /** How deep the bumps read (default 1: about a third of the height map's range as slope). */
  depth?: number;
  /** Strength (0…1, default 0.5). */
  alpha?: number;
  /** 'overlay' (default) or 'soft-light'. */
  blend?: GlobalCompositeOperation;
}

/**
 * Lit bumps from texture `n`'s height map (or its detail map if it has none): each bump lit on the side towards the
 * light and shaded on the far side, laid over the shape. The light is in the painter's units; a rotated texture's
 * shading is worked out for its own turn, so the light stays where the scene's is.
 */
export function bump(ctx: Ctx, n: TextureName, mask: TexMask, box: Box, o: BumpOpts = {}): boolean {
  const m: TexMap = hasMap(n, 'h') ? 'h' : 'd';
  const img = texImage(n, m);
  if (!img) return false;
  const [lx, ly] = o.light ?? LIGHT.dir;
  // (the light in the texture's own frame: turned back by its rotation; a form's warp is left out, as small)
  const ang = Math.atan2(ly, lx) - (o.rot ?? 0) - (ctx.getTransform().b !== 0 ? Math.atan2(ctx.getTransform().b, ctx.getTransform().a) : 0);
  const q = Math.round((ang / (Math.PI * 2)) * 32);
  const depth = o.depth ?? 1;
  const k = `${key(n, m)}|${q}|${depth}`;
  let sh = shades.get(k);
  if (!sh) {
    sh = shadeFromHeight(img, (q / 32) * Math.PI * 2, depth);
    shades.set(k, sh);
  }
  return lay(ctx, sh, mask, box, o, o.blend ?? 'overlay', o.alpha ?? 0.5);
}

/** Light and shade (mid grey: flat) from a height map lit from angle `a`. */
function shadeFromHeight(img: ImageBitmap, a: number, depth: number): HTMLCanvasElement {
  const w = img.width;
  const h = img.height;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(img, 0, 0);
  const src = x.getImageData(0, 0, w, h);
  const d = src.data;
  const hgt = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) hgt[i] = d[i * 4] / 255;
  const lx = Math.cos(a);
  const ly = Math.sin(a);
  const out = x.createImageData(w, h);
  const s = depth * 3.2;
  for (let y = 0; y < h; y++) {
    for (let xx = 0; xx < w; xx++) {
      // (central differences, wrapping: the tile stays seamless)
      const gx = hgt[y * w + ((xx + 1) % w)] - hgt[y * w + ((xx - 1 + w) % w)];
      const gy = hgt[((y + 1) % h) * w + xx] - hgt[((y - 1 + h) % h) * w + xx];
      // the normal (−gx·s, −gy·s, 1), lit from (lx, ly) raised 40°: its brightness against a flat surface's
      const nx = -gx * s;
      const ny = -gy * s;
      const nl = 1 / Math.hypot(nx, ny, 1);
      const dot = (nx * lx * 0.77 + ny * ly * 0.77 + 0.64) * nl;
      const v = Math.max(0, Math.min(255, 128 + (dot - 0.64) * 300));
      const i = (y * w + xx) * 4;
      out.data[i] = out.data[i + 1] = out.data[i + 2] = v;
      out.data[i + 3] = 255;
    }
  }
  x.putImageData(out, 0, 0);
  return c;
}

/** The scratch canvases (reused: one texture laid at a time). */
let scratchA: [HTMLCanvasElement, Ctx] | null = null;
let scratchB: [HTMLCanvasElement, Ctx] | null = null;
function scratch(which: 'a' | 'b', w: number, h: number): [HTMLCanvasElement, Ctx] {
  let s = which === 'a' ? scratchA : scratchB;
  if (!s) {
    const c = document.createElement('canvas');
    s = [c, c.getContext('2d')!];
    if (which === 'a') scratchA = s;
    else scratchB = s;
  }
  const [c, x] = s;
  if (c.width < w || c.height < h) {
    c.width = Math.max(c.width, w);
    c.height = Math.max(c.height, h);
  }
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'source-over';
  x.globalAlpha = 1;
  x.filter = 'none';
  x.clearRect(0, 0, w, h);
  return s;
}

/** The device-pixel rectangle `box` covers under the canvas's transform (clipped to the canvas). */
function deviceRect(ctx: Ctx, b: Box): { x: number; y: number; w: number; h: number } | null {
  const t = ctx.getTransform();
  const xs: number[] = [];
  const ys: number[] = [];
  for (const [px, py] of [
    [b.x, b.y],
    [b.x + b.w, b.y],
    [b.x, b.y + b.h],
    [b.x + b.w, b.y + b.h],
  ]) {
    xs.push(t.a * px + t.c * py + t.e);
    ys.push(t.b * px + t.d * py + t.f);
  }
  const x0 = Math.max(0, Math.floor(Math.min(...xs)));
  const y0 = Math.max(0, Math.floor(Math.min(...ys)));
  const x1 = Math.min(ctx.canvas.width, Math.ceil(Math.max(...xs)));
  const y1 = Math.min(ctx.canvas.height, Math.ceil(Math.max(...ys)));
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

function lay(ctx: Ctx, img: CanvasImageSource & { width: number; height: number }, mask: TexMask, box: Box, o: TexMapping, blend: GlobalCompositeOperation, alpha: number, tint?: string): boolean {
  const r = deviceRect(ctx, box);
  if (!r) return true;
  const t = ctx.getTransform();
  const [ac, a] = scratch('a', r.w, r.h);
  // 1. the texture, mapped, in the painter's units (the canvas's transform, moved to the rectangle)
  a.setTransform(t.a, t.b, t.c, t.d, t.e - r.x, t.f - r.y);
  if (o.form) paintWrapped(a, img, box, o);
  else {
    const pat = a.createPattern(img, 'repeat')!;
    pat.setTransform(tileMatrix(img, box, o));
    a.fillStyle = pat;
    a.fillRect(box.x, box.y, box.w, box.h);
  }
  if (tint) {
    a.globalCompositeOperation = 'multiply';
    a.fillStyle = tint;
    a.fillRect(box.x, box.y, box.w, box.h);
  }
  // 2. cut to the shape
  a.globalCompositeOperation = 'destination-in';
  if (mask === 'alpha') {
    a.setTransform(1, 0, 0, 1, 0, 0);
    a.drawImage(ctx.canvas, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
  } else if (mask instanceof Path2D) {
    a.fillStyle = '#000';
    a.fill(mask);
  } else {
    // (the mask painted on its own canvas: its fills may be any colour, only their alpha counts)
    const [mc, mx] = scratch('b', r.w, r.h);
    mx.setTransform(t.a, t.b, t.c, t.d, t.e - r.x, t.f - r.y);
    mask(mx);
    a.setTransform(1, 0, 0, 1, 0, 0);
    a.drawImage(mc, 0, 0, r.w, r.h, 0, 0, r.w, r.h);
  }
  // 3. laid over the painting
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = blend;
  ctx.drawImage(ac, 0, 0, r.w, r.h, r.x, r.y, r.w, r.h);
  ctx.restore();
  return true;
}

/** The pattern's matrix: one tile `scale` units across, turned by `rot` round the box's centre, offset. */
function tileMatrix(img: { width: number }, box: Box, o: TexMapping): DOMMatrix {
  const s = (o.scale ?? 160) / img.width;
  const [ox, oy] = o.offset ?? [0, 0];
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  return new DOMMatrix()
    .translate(cx, cy)
    .rotate(((o.rot ?? 0) * 180) / Math.PI)
    .translate(-cx + box.x + ox, -cy + box.y + oy)
    .scale(s, s);
}

/** The texture wrapped round a cylinder (or a sphere) filling `box`: drawn flat first, then laid back strip by strip,
 *  each strip taking the part of the flat texture its slice of the round surface covers (the grain crowds at the
 *  edges). The axis is upright, turned by `axis`. */
function paintWrapped(a: Ctx, img: CanvasImageSource & { width: number }, box: Box, o: TexMapping): void {
  const t = a.getTransform();
  // the flat texture over the box, in the box's own frame (upright, its axis along y), as big as the box on screen
  const k = Math.hypot(t.a, t.b) || 1;
  const fw = Math.max(8, Math.ceil(box.w * k));
  const fh = Math.max(8, Math.ceil(box.h * k));
  const flat = document.createElement('canvas');
  flat.width = fw;
  flat.height = fh;
  const f = flat.getContext('2d')!;
  f.scale(k, k);
  f.translate(-box.x, -box.y);
  const pat = f.createPattern(img, 'repeat')!;
  // (the surface is wider round than across: π/2 of it shows across the box, so the tile is drawn that much smaller)
  pat.setTransform(tileMatrix(img, box, { ...o, scale: (o.scale ?? 160) / (Math.PI / 2) }));
  f.fillStyle = pat;
  f.fillRect(box.x, box.y, box.w, box.h);
  const strips = 28;
  const warp = (src: HTMLCanvasElement, horiz: boolean): HTMLCanvasElement => {
    const out = document.createElement('canvas');
    out.width = fw;
    out.height = fh;
    const g = out.getContext('2d')!;
    const n = horiz ? fw : fh;
    for (let i = 0; i < strips; i++) {
      const u0 = i / strips;
      const u1 = (i + 1) / strips;
      // where on the round surface this slice of the silhouette is (an arc from −90° to 90°), as a share of the flat
      const s0 = (Math.asin(u0 * 2 - 1) / Math.PI + 0.5) * n;
      const s1 = (Math.asin(u1 * 2 - 1) / Math.PI + 0.5) * n;
      const d0 = u0 * n;
      const d1 = Math.ceil(u1 * n + 0.5);
      if (horiz) g.drawImage(src, s0, 0, Math.max(0.5, s1 - s0), fh, d0, 0, d1 - d0, fh);
      else g.drawImage(src, 0, s0, fw, Math.max(0.5, s1 - s0), 0, d0, fw, d1 - d0);
    }
    return out;
  };
  let w = warp(flat, true);
  if (o.form === 'sphere') w = warp(w, false);
  a.save();
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  a.translate(cx, cy);
  a.rotate(o.axis ?? 0);
  a.drawImage(w, -box.w / 2, -box.h / 2, box.w, box.h);
  a.restore();
}
