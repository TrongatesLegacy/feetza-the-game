// Topping card art: the registry, the baked pieces and the live code's handle. A topping's card shows a painted
// scene (src/art/scene/card.ts) of the topping at work against the feet; until it has one, its card shows its icon.
//
// - registerCardScene(spec, live): a card's scene and, for one that moves, its live code (as registerKitScene does
//   for a place). Scenes live under src/content/art/ (card-*.ts).
// - The pieces (cardPieces): the scene's live stack baked (src/art/scene/card.ts: planCard), from the pre-built packs
//   or the art cache when they have it (a decode), painted otherwise (and saved for next time). The still is put
//   together from them.
// - cardArtProblems(): the dev audit's line, `[cards] … have no art`. Once every topping has its art, the registry
//   becomes a Record over the topping ids, so a new topping without art doesn't compile (the plan:
//   .claude/plans/topping-art.md).
//
// How a card shows it (the shop card, the STATS tip card, the Pizzeria's and the shop's topping lists, the pick
// windows) is src/ui/cardArt.ts.

import { UPGRADES } from '../content/toppingData';
import { type CardPiece, type CardSceneSpec, bakeCardPiece, cardBandProblem, cardDropped, frameOf, paintCardShade, planCard } from '../art/scene/card';
import { asCard, cardCacheBytes, releaseIdle } from '../art/scene/cardCache';
import { PAUSE_ALLOWED } from '../art/scene/pauses';
import { holdTextures, loadTextures, onlyTextures } from '../art/scene/texture';
import { makeCanvas } from '../art/util';
import { cachedArt, readArt, writeArt } from './artCache';
import { traced } from './packTrace';

/** A sprite the live code moves: drawn at its baked place, moved by x, y (card units), turned round its pivot. */
export interface CardSprite {
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  alpha: number;
  visible: boolean;
  /** 'lighter' for light that adds (a flash, a glow). */
  blend: GlobalCompositeOperation;
  /** The point it turns and scales round (card units; default its box's centre). */
  pivot: [number, number];
}

/** How far a Legendary's tilt slides a piece at depth d (card units, at a full tilt): (0.5 − d) × this across, 0.7 of
 *  it down; the live code's `top` drawing slides as the nearest (TILT_TOP). */
export const TILT_DEPTH = 26;
export const TILT_TOP: readonly [number, number] = [14, 10];

/** What a card's live code gets: its sprites by layer id, the tilt, the time. */
export interface CardLive {
  sprite(id: string): CardSprite;
  /** A sprite layer's baked image and its box (scene units), for the `top` drawing to lay down as often and wherever it
   *  likes (a set of pizzas drawn round a spiral in depth order, which sprites in a fixed stack can't do). A `liveOnly`
   *  sprite's image is never drawn by the stack itself. */
  image(id: string): { img: CanvasImageSource; box: { x: number; y: number; w: number; h: number } };
  /** Translate the `top` drawing by this to slide with the tilt as a piece at `depth` does (0 near … 1 far). */
  shift(depth: number): [number, number];
  /** The pointer's (or the phone's) tilt over the card, each −1…1 (0 when still). */
  readonly tilt: { x: number; y: number };
  /** Calm: reduced motion (fewer particles). */
  readonly calm: boolean;
}

export interface CardHooks {
  /** Work to do before the card first moves (its feet painted, its caches made), a slice a step: src/ui/cardArt.ts runs
   *  one step in each idle moment and shows the still until it's done, so cards going live never stack into one long
   *  task. Anything update or draw would make the first time it's needed belongs here. */
  prepare?(): Iterator<unknown>;
  /** The period (seconds) every moving part repeats over: a seamless loop, no jump, pop or reset anywhere in it (a
   *  particle's life aside). Checked with cartFrames (dev): the frames either side of it match; the loop audit
   *  (`npm run cardloop -- <id>`, sheet:loops) fails a card that jumps there (src/art/scene/cardLive.ts: the
   *  causes). */
  loop?: number;
  /** Each frame (dt in seconds). */
  update(dt: number, t: number): void;
  /** Draw the `top` layers (card units, over the whole stack). */
  draw?(ctx: CanvasRenderingContext2D, t: number): void;
  /** At rest at t: the frame is the same picture as the last one at rest, so the page doesn't draw it again (a Rare's
   *  idle beat, src/art/scene/rare.ts: still between its beats). */
  resting?(t: number): boolean;
  /** Its beats, [start, length] in seconds into the loop: where a big share of the picture may change at once on
   *  purpose (a flash, a strike). The loop audit's snap check (src/devCardLoop.ts) flags any other frame where it does
   *  (a reset, a pop, lights going out in one frame). A Rare's beat (rareLive) is declared for it. */
  beats?: readonly (readonly [number, number])[];
}

export type CardLiveFn = (k: CardLive) => CardHooks;

const scenes = traced('cardScenes', {} as Record<string, { spec: CardSceneSpec; live?: CardLiveFn }>);
/** ?noCardArt: every card shows its icon, as before the art (before/after timings, scripts/prebuild/measure.mjs). */
const off = typeof location !== 'undefined' && new URLSearchParams(location.search).has('noCardArt');

/** A topping's card scene, and its live code if it moves. A full card's is moved down to clear its tab and chips
 *  (cardDropped). */
export function registerCardScene(spec: CardSceneSpec, live?: CardLiveFn): void {
  scenes[spec.id] = { spec: cardDropped(spec), live };
}

export const cardScene = (id: string): CardSceneSpec | undefined => (off ? undefined : scenes[id]?.spec);
export const cardLiveFn = (id: string): CardLiveFn | undefined => scenes[id]?.live;
export const hasCardArt = (id: string): boolean => !off && !!scenes[id];
export const cardArtIds = (): string[] => Object.keys(scenes).sort();

/** The full cards whose focus isn't in the clear band between the chips and the text (cardBandProblem): the audit's
 *  `[cards] … focus outside the clear band` line. Not a failure while batches 1–4 are recomposed (the plan). */
export function cardBandAudit(): { id: string; why: string }[] {
  return Object.values(scenes)
    .map(({ spec }) => ({ id: spec.id, why: cardBandProblem(spec) }))
    .filter((x): x is { id: string; why: string } => !!x.why);
}

/** The dev audit (F.contentProblems' cards line): the toppings with no art yet, and scenes for no topping. Not a
 *  failure until every topping is drawn (the plan's step 3 turns it into a compile check). */
export function cardArtAudit(): { missing: string[]; orphans: string[]; band: { id: string; why: string }[]; line: string } {
  const ids = new Set(UPGRADES.map((u) => u.id));
  const missing = UPGRADES.filter((u) => !scenes[u.id]).map((u) => u.id);
  const orphans = Object.keys(scenes).filter((id) => !ids.has(id));
  const band = cardBandAudit();
  const bandLine = band.length ? `; ${band.length} full card${band.length === 1 ? '' : 's'} with the focus outside the clear band: ${band.map((b) => b.id).join(', ')}` : '';
  return { missing, orphans, band, line: `[cards] ${missing.length} of ${ids.size} toppings have no art${missing.length ? ` (their cards show their icon): ${missing.slice(0, 8).join(', ')}${missing.length > 8 ? ', …' : ''}` : ''}${bandLine}` };
}

/** The audit's problems (npm run check fails on these): a card scene for a topping that doesn't exist, a scene whose
 *  focus is outside its frame, a live scene with nothing to move, or a Rare that pauses and isn't on PAUSE_ALLOWED. */
export function cardArtProblems(): string[] {
  const out = cardArtAudit().orphans.map((id) => `card art for ${id}, which is no topping`);
  for (const id of Object.keys(scenes)) {
    const { spec, live } = scenes[id];
    const f = frameOf(spec);
    if (spec.focus.x < 0 || spec.focus.y < 0 || spec.focus.x > f.w || spec.focus.y > f.h) out.push(`card ${id}: its focus is outside its frame`);
    if (spec.motion !== 'still' && !live) out.push(`card ${id}: ${spec.motion} motion but no live code`);
    if (spec.motion === 'still' && live) out.push(`card ${id}: a still with live code`);
    if (spec.motion === 'tilt' && spec.frame !== 'full') out.push(`card ${id}: tilt is for full-art (Legendary) cards`);
    // (a Rare with no ambient is frozen between its beats: only the ones the animation audit listed, until each gets one)
    if (live && (live as { rarePauses?: boolean }).rarePauses && !(id in PAUSE_ALLOWED)) out.push(`card ${id}: a Rare with no ambient pauses between its beats (rareLive's ambient: src/art/scene/rare.ts)`);

  }
  return out;
}

// ——— the pieces ———

export interface CardArt {
  spec: CardSceneSpec;
  pieces: { piece: CardPiece; img: CanvasImageSource; w: number; h: number }[];
  shade: CanvasImageSource | null;
  /** Texels per card unit the pieces are baked at. */
  res: number;
  /** The still (every piece at rest, the shade over them), made on first use. */
  still(): HTMLCanvasElement;
  /** Keep only the still (made first if need be) and let the pieces go: for a card the page shows only as stills (list
   *  rows, chips). Its live pieces are gone after this: anything that wants them asks cardArt() again. */
  thin(): void;
  /** Thinned: only its still is left. */
  thinned: boolean;
  /** Its texture memory (bytes): the pieces as decoded and the still (a frame's worth, counted whether or not it's
   *  made yet: every card that shows anywhere still makes it, for its chips and list rows). */
  bytes: number;
}

/** Bump when a card's baked layout changes (what the pieces are and how they're stored). */
const CARD_FORMAT = 1;
const keyOf = (id: string) => `card:${id}`;
const ready = new Map<string, CardArt>();
const loading = new Map<string, Promise<CardArt | null>>();

/** A card's art if it's ready now (no wait). */
export const cardArtNow = (id: string): CardArt | null => ready.get(id) ?? null;

interface Stored {
  f: number;
  res: number;
  shade: boolean;
  pieces: { kind: CardPiece['kind']; id: string; box: CardPiece['box']; depth: number; blend: CardPiece['blend']; liveOnly?: boolean }[];
}

function assemble(spec: CardSceneSpec, imgs: CanvasImageSource[], sizes: [number, number][], st: Stored): CardArt {
  const { pieces: plan } = planCard(spec);
  const pieces = st.pieces.map((p, i) => {
    const q = plan.find((x) => x.id === p.id);
    return { piece: { ...p, layers: q?.layers ?? [], ...(q?.stillOnly ? { stillOnly: true } : {}) }, img: imgs[i], w: sizes[i][0], h: sizes[i][1] };
  });
  const shade = st.shade ? imgs[imgs.length - 1] : null;
  let still: HTMLCanvasElement | null = null;
  const { w: fw, h: fh } = frameOf(spec);
  const bytes = sizes.reduce((n, [w, h]) => n + w * h * 4, 0) + Math.round(fw * st.res) * Math.round(fh * st.res) * 4;
  return {
    spec,
    pieces,
    shade,
    res: st.res,
    bytes,
    thinned: false,
    still() {
      if (still) return still;
      const { w, h } = frameOf(spec);
      const [c, ctx] = makeCanvas(Math.round(w * st.res), Math.round(h * st.res));
      ctx.scale(st.res, st.res);
      for (const p of pieces) {
        if (p.piece.liveOnly) continue;
        ctx.globalCompositeOperation = p.piece.blend;
        ctx.drawImage(p.img, p.piece.box.x, p.piece.box.y, p.piece.box.w, p.piece.box.h);
      }
      ctx.globalCompositeOperation = 'source-over';
      if (shade) ctx.drawImage(shade, 0, 0, w, h);
      still = c;
      // (the still-only sprites have done their work: let them go, an empty stand-in in their place)
      for (const p of pieces) {
        if (!p.piece.stillOnly || p.w * p.h <= 1) continue;
        if (p.img instanceof ImageBitmap) p.img.close();
        this.bytes -= p.w * p.h * 4;
        p.img = makeCanvas(1, 1)[0];
        p.w = p.h = 1;
      }
      return c;
    },
    thin() {
      this.still();
      release(this);
      this.pieces = [];
      this.shade = null;
      this.bytes = Math.round(fw * st.res) * Math.round(fh * st.res) * 4;
      this.thinned = true;
    },
  };
}

/** Bake a card's pieces (and its shade), a piece a step (a generator, for idle time). */
function* paintSteps(spec: CardSceneSpec): Generator<void, { canvases: HTMLCanvasElement[]; st: Stored }> {
  const res = spec.res ?? 1;
  const { pieces } = planCard(spec);
  const canvases: HTMLCanvasElement[] = [];
  for (const p of pieces) {
    canvases.push(bakeCardPiece(spec, p, res));
    yield;
  }
  const sh = paintCardShade(spec);
  if (sh) canvases.push(sh);
  return { canvases, st: { f: CARD_FORMAT, res, shade: !!sh, pieces: pieces.map((p) => ({ kind: p.kind, id: p.id, box: p.box, depth: p.depth, blend: p.blend, ...(p.liveOnly ? { liveOnly: true } : {}) })) } };
}

const idle = (): Promise<void> =>
  new Promise((r) =>
    typeof requestIdleCallback === 'function'
      ? requestIdleCallback(() => r(), { timeout: 400 })
      : setTimeout(
          // visual-only: waits for idle time to paint a topping card's art
          r,
          16,
        ),
  );

/** A card's art: decoded from the packs or the art cache, else painted in idle time (and saved). Null for a topping
 *  with no art. */
export function cardArt(id: string): Promise<CardArt | null> {
  const have = ready.get(id);
  if (have) return Promise.resolve(have);
  const busy = loading.get(id);
  if (busy) return busy;
  const spec = scenes[id]?.spec;
  if (!spec) return Promise.resolve(null);
  const p = (async () => {
    const key = keyOf(id);
    if (cachedArt(key)) {
      const got = await readArt(key);
      const st = got?.data as Stored | undefined;
      if (got && !(st?.f === CARD_FORMAT && got.bitmaps.length === st.pieces.length + (st.shade ? 1 : 0))) got.bitmaps.forEach((b) => b.close());
      if (got && st?.f === CARD_FORMAT && got.bitmaps.length === st.pieces.length + (st.shade ? 1 : 0)) {
        // (the decoded bitmaps drawn as they are: no copy)
        return assemble(spec, got.bitmaps, got.bitmaps.map((b) => [b.width, b.height]), st);
      }
    }
    // (painted a piece at a time in idle time, never in the frame that asked; its textures first: with the packs
    // present this is never reached, so they're never downloaded)
    // (held while it paints, however long its idle steps take: a map let go halfway would leave the rest of the card,
    // and its cached copy, without it)
    const release = holdTextures();
    let r: ReturnType<ReturnType<typeof paintSteps>['next']>;
    try {
      await loadTextures(spec.textures);
      const g = paintSteps(spec);
      await idle();
      r = asCard(id, () => g.next());
      while (!r.done) {
        await idle();
        r = asCard(id, () => g.next());
      }
    } finally {
      release();
      // (what painting it kept is let go: its live code makes its own when it goes live)
      letCachesGo(id);
    }
    const { canvases, st } = r.value;
    writeArt(key, canvases, st, true);
    return assemble(spec, canvases, canvases.map((c) => [c.width, c.height]), st);
  })()
    .then((art) => {
      loading.delete(id);
      if (art) {
        ready.set(id, art);
        evict(id);
      }
      return art;
    })
    .catch((e) => {
      loading.delete(id);
      console.warn(`[cards] ${id}: art failed`, e);
      return null;
    });
  loading.set(id, p);
  return p;
}

/** Decoded cards kept whole (pieces and still) before the oldest are let go: a shop's worth and a tip card's. */
const KEEP_CARDS = 12;
/** The modes that only ever draw a card's still, and a lazy card off screen (src/ui/cardArt.ts: their elements'
 *  classes). */
const STILL_ONLY = ['cart-chip', 'cart-strip', 'cart-fill', 'cart-asleep'];

/** Close a card's decoded pieces and shade (its still, if made, stays: thin() keeps it). */
function release(a: CardArt): void {
  for (const p of a.pieces) if (p.img instanceof ImageBitmap) p.img.close();
  if (a.shade instanceof ImageBitmap) a.shade.close();
}

/**
 * Each time a card is decoded: a card the page shows only as stills (Your Toppings' rows, chips: twenty Legendaries
 * owned is twenty rows; its cards view's cards off screen) keeps just its still (thin), which is all those draw; past KEEP_CARDS, the oldest of the rest
 * that no page element shows are let go; one an element may move (a shop card, a tip card) stays whole. A thinned or
 * let-go card is decoded again (10–30 ms from the packs) when something wants it moving.
 */
function evict(keep: string): void {
  const els = [...document.querySelectorAll<HTMLElement>('[data-card-art]')];
  const onPage = new Set(els.map((e) => e.dataset.cardArt));
  const moving = new Set(els.filter((e) => !STILL_ONLY.some((c) => e.classList.contains(c))).map((e) => e.dataset.cardArt));
  for (const [id, a] of ready) {
    // (not the card just decoded: an element that will move it may not be on the page yet)
    if (id === keep || !onPage.has(id) || moving.has(id)) continue;
    ready.delete(id);
    a.thin();
    releaseIdle(id);
  }
  for (const [id, a] of ready) {
    if (ready.size <= KEEP_CARDS) break;
    // (the card just decoded stays: a shop's cards are warmed before their elements are on the page)
    if (id === keep || onPage.has(id)) continue;
    ready.delete(id);
    release(a);
    releaseIdle(id);
  }
}

/** Paint (or decode) these cards' art now, in idle time: a shop's cards as it's dealt. */
export function warmCardArt(ids: readonly string[]): void {
  for (const id of ids) if (scenes[id]) void cardArt(id);
}

/** The prebuild's painter (src/devPrebuild.ts): every piece of a card, recorded under its key. */
export async function prebuildCard(id: string): Promise<void> {
  const spec = scenes[id]?.spec;
  if (!spec) return;
  // (its textures held while they load and it paints: the maps' idle drop firing halfway would leave the rest of the
  // card without them. And only its own: one it doesn't list draws nothing, rather than whatever the cards before it
  // in its bucket left loaded. So a card's packed art never depends on how long the cards before it took)
  const release = holdTextures();
  let r: ReturnType<ReturnType<typeof paintSteps>['next']>;
  try {
    await loadTextures(spec.textures);
    const g = paintSteps(spec);
    const end = onlyTextures(spec.textures, `card ${id}`);
    try {
      r = asCard(id, () => g.next());
      while (!r.done) r = asCard(id, () => g.next());
    } finally {
      end();
    }
  } finally {
    release();
  }
  letCachesGo(id);
  writeArt(keyOf(id), r.value.canvases, r.value.st);
}

/** Let a card's module caches go, and the set's shared ones (cardBits, cardSky, the figures) unless a card is moving:
 *  made again when next wanted. */
export function letCachesGo(id: string): void {
  releaseIdle(id);
  releaseIdle('shared');
}

/** Each card's texture memory against its budget (loads them all: the prebuild's measure, scripts/prebuild/measure.mjs):
 *  its pieces and its still, and what its module caches hold once its live code has run round its loop (cardCache; a
 *  still card, or one thinned to its still, has no live code to run: its caches as they are). */
export async function cardArtMemory(): Promise<{ id: string; bytes: number; caches: number; budget: number; pieces: number; ok: boolean }[]> {
  const out = [];
  for (const id of cardArtIds()) {
    const a = await cardArt(id);
    if (!a) continue;
    // (as on the page: its still made first, which lets its still-only sprites go)
    a.still();
    const caches = liveCacheBytes(a);
    letCachesGo(id);
    const bytes = a.bytes + caches;
    out.push({ id, bytes, caches, budget: a.spec.budget, pieces: a.pieces.length, ok: bytes <= a.spec.budget });
  }
  return out;
}

/** Dev: run a card's live code round its whole loop (prepared, then a frame every 0.1 s drawn at a shop card's scale,
 *  a card unit a texel) and return what its module caches hold after. */
export function liveCacheBytes(a: CardArt): number {
  // (as the card: what it puts in the shared caches is counted as its own and let go with it)
  return asCard(a.spec.id, () => liveCacheBytesIn(a));
}
function liveCacheBytesIn(a: CardArt): number {
  const id = a.spec.id;
  const live = scenes[id]?.live;
  const own = a.pieces.map((p) => p.img);
  if (!live || a.spec.motion === 'still' || a.thinned) return cardCacheBytes(id, own);
  const F = frameOf(a.spec);
  const v = a.spec.view;
  const unview = (b: CardPiece['box']) => (v ? { x: (b.x - v.x) / v.k, y: (b.y - v.y) / v.k, w: b.w / v.k, h: b.h / v.k } : b);
  const sprites = new Map<string, CardSprite>();
  const find = (sid: string) => {
    const p = a.pieces.find((q) => q.piece.kind === 'sprite' && q.piece.id === sid);
    if (!p) throw new Error(`card ${id}: no sprite layer ${sid}`);
    return p;
  };
  const hooks = live({
    sprite(sid) {
      let sp = sprites.get(sid);
      if (!sp) {
        const p = find(sid);
        const b = unview(p.piece.box);
        sp = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, alpha: p.piece.liveOnly ? 0 : 1, visible: true, blend: p.piece.blend, pivot: [b.x + b.w / 2, b.y + b.h / 2] };
        sprites.set(sid, sp);
      }
      return sp;
    },
    image(sid) {
      const p = find(sid);
      return { img: p.img, box: unview(p.piece.box) };
    },
    shift: () => [0, 0],
    tilt: { x: 0, y: 0 },
    calm: false,
  });
  const pr = hooks.prepare?.();
  if (pr) while (!pr.next().done);
  const [, ctx] = makeCanvas(Math.round(F.w), Math.round(F.h));
  const L = hooks.loop ?? 6;
  for (let t = 0; t <= L + 1e-6; t += 0.1) {
    hooks.update(0.1, t);
    if (hooks.draw) {
      ctx.save();
      if (v) {
        ctx.translate(v.x, v.y);
        ctx.scale(v.k, v.k);
      }
      hooks.draw(ctx, t);
      ctx.restore();
    }
  }
  return cardCacheBytes(id, own);
}

/** Dev (the card loop, scripts/cardloop.mjs): paint a card's art now, in one go, never from or into a cache, and make it
 *  the one cardArt() hands out. Returns how long each piece took (ms) besides the art. */
export async function paintCardArtNow(id: string): Promise<{ art: CardArt; ms: { id: string; ms: number }[] } | null> {
  const spec = scenes[id]?.spec;
  if (!spec) return null;
  await loadTextures(spec.textures);
  const res = spec.res ?? 1;
  const { pieces } = planCard(spec);
  const ms: { id: string; ms: number }[] = [];
  const canvases: HTMLCanvasElement[] = [];
  for (const p of pieces) {
    // real-time: a dev paint timing, not gameplay
    const t0 = performance.now();
    canvases.push(bakeCardPiece(spec, p, res));
    // real-time: a dev paint timing
    ms.push({ id: p.id, ms: performance.now() - t0 });
  }
  const sh = paintCardShade(spec);
  if (sh) canvases.push(sh);
  const st: Stored = { f: CARD_FORMAT, res, shade: !!sh, pieces: pieces.map((p) => ({ kind: p.kind, id: p.id, box: p.box, depth: p.depth, blend: p.blend, ...(p.liveOnly ? { liveOnly: true } : {}) })) };
  const art = assemble(spec, canvases, canvases.map((c) => [c.width, c.height]), st);
  ready.set(id, art);
  return { art, ms };
}

/** Dev: drop what's loaded (the next show paints or decodes again). */
export function dropCardArt(): void {
  ready.clear();
}
