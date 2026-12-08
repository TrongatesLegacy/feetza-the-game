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
import { type CardPiece, type CardSceneSpec, bakeCardPiece, frameOf, paintCardShade, planCard } from '../art/scene/card';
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

/** What a card's live code gets: its sprites by layer id, the tilt, the time. */
export interface CardLive {
  sprite(id: string): CardSprite;
  /** The pointer's (or the phone's) tilt over the card, each −1…1 (0 when still). */
  readonly tilt: { x: number; y: number };
  /** Calm: reduced motion (fewer particles). */
  readonly calm: boolean;
}

export interface CardHooks {
  /** Each frame (dt in seconds). */
  update(dt: number, t: number): void;
  /** Draw the `top` layers (card units, over the whole stack). */
  draw?(ctx: CanvasRenderingContext2D, t: number): void;
}

export type CardLiveFn = (k: CardLive) => CardHooks;

const scenes = traced('cardScenes', {} as Record<string, { spec: CardSceneSpec; live?: CardLiveFn }>);
/** ?noCardArt: every card shows its icon, as before the art (before/after timings, scripts/prebuild/measure.mjs). */
const off = typeof location !== 'undefined' && new URLSearchParams(location.search).has('noCardArt');

/** A topping's card scene, and its live code if it moves. */
export function registerCardScene(spec: CardSceneSpec, live?: CardLiveFn): void {
  scenes[spec.id] = { spec, live };
}

export const cardScene = (id: string): CardSceneSpec | undefined => (off ? undefined : scenes[id]?.spec);
export const cardLiveFn = (id: string): CardLiveFn | undefined => scenes[id]?.live;
export const hasCardArt = (id: string): boolean => !off && !!scenes[id];
export const cardArtIds = (): string[] => Object.keys(scenes).sort();

/** The dev audit (F.contentProblems' cards line): the toppings with no art yet, and scenes for no topping. Not a
 *  failure until every topping is drawn (the plan's step 3 turns it into a compile check). */
export function cardArtAudit(): { missing: string[]; orphans: string[]; line: string } {
  const ids = new Set(UPGRADES.map((u) => u.id));
  const missing = UPGRADES.filter((u) => !scenes[u.id]).map((u) => u.id);
  const orphans = Object.keys(scenes).filter((id) => !ids.has(id));
  return { missing, orphans, line: `[cards] ${missing.length} of ${ids.size} toppings have no art${missing.length ? ` (their cards show their icon): ${missing.slice(0, 8).join(', ')}${missing.length > 8 ? ', …' : ''}` : ''}` };
}

/** The audit's problems (npm run check fails on these): a card scene for a topping that doesn't exist, a scene whose
 *  focus is outside its frame, or a live scene with nothing to move. */
export function cardArtProblems(): string[] {
  const out = cardArtAudit().orphans.map((id) => `card art for ${id}, which is no topping`);
  for (const id of Object.keys(scenes)) {
    const { spec, live } = scenes[id];
    const f = frameOf(spec);
    if (spec.focus.x < 0 || spec.focus.y < 0 || spec.focus.x > f.w || spec.focus.y > f.h) out.push(`card ${id}: its focus is outside its frame`);
    if (spec.motion !== 'still' && !live) out.push(`card ${id}: ${spec.motion} motion but no live code`);
    if (spec.motion === 'still' && live) out.push(`card ${id}: a still with live code`);
    if (spec.motion === 'tilt' && spec.frame !== 'full') out.push(`card ${id}: tilt is for full-art (Legendary) cards`);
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
  /** Their texture memory (bytes, as decoded; the still, once made, adds a frame's worth). */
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
  const pieces = st.pieces.map((p, i) => ({ piece: { ...p, layers: plan.find((q) => q.id === p.id)?.layers ?? [] }, img: imgs[i], w: sizes[i][0], h: sizes[i][1] }));
  const shade = st.shade ? imgs[imgs.length - 1] : null;
  let still: HTMLCanvasElement | null = null;
  const bytes = sizes.reduce((n, [w, h]) => n + w * h * 4, 0);
  return {
    spec,
    pieces,
    shade,
    res: st.res,
    bytes,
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
      return c;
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
    // (painted a piece at a time in idle time, never in the frame that asked)
    const g = paintSteps(spec);
    await idle();
    let r = g.next();
    while (!r.done) {
      await idle();
      r = g.next();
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

/** Decoded cards kept beyond those on the page (a shop's worth and the lists'): the oldest go first. */
const KEEP_CARDS = 12;
/** Let go of the oldest decoded cards past KEEP_CARDS that no page element shows (src/ui/cardArt.ts draws from them). */
function evict(keep: string): void {
  if (ready.size <= KEEP_CARDS) return;
  const onPage = new Set([...document.querySelectorAll<HTMLElement>('[data-card-art]')].map((e) => e.dataset.cardArt));
  for (const [id, a] of ready) {
    if (ready.size <= KEEP_CARDS) break;
    if (id === keep || onPage.has(id)) continue;
    ready.delete(id);
    for (const p of a.pieces) if (p.img instanceof ImageBitmap) p.img.close();
    if (a.shade instanceof ImageBitmap) a.shade.close();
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
  const g = paintSteps(spec);
  let r = g.next();
  while (!r.done) r = g.next();
  writeArt(keyOf(id), r.value.canvases, r.value.st);
}

/** Each card's texture memory against its budget (loads them all: the prebuild's measure, scripts/prebuild/measure.mjs). */
export async function cardArtMemory(): Promise<{ id: string; bytes: number; budget: number; pieces: number; ok: boolean }[]> {
  const out = [];
  for (const id of cardArtIds()) {
    const a = await cardArt(id);
    if (!a) continue;
    out.push({ id, bytes: a.bytes, budget: a.spec.budget, pieces: a.pieces.length, ok: a.bytes <= a.spec.budget });
  }
  return out;
}

/** Dev: drop what's loaded (the next show paints or decodes again). */
export function dropCardArt(): void {
  ready.clear();
}
