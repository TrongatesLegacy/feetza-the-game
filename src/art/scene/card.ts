// A topping card's art as a scene: the location kit's layer model at a card's size. Every card scene is painted in its
// own small frame (not the 1920×1080 screen): a window (Common, Rare and Epic cards show their art in a framed window
// the same size on every card) or the whole card (Legendary: full art, the name, text and button on a plaque over it).
// The kit's painters work as they do on the screen (the one light, materials, air, shadows); their line widths are in
// the card's units, so pass thinner lines than a backdrop would (`CARD_LINE`).
//
// A scene is a stack of layers painted far to near, as a location's (layers.ts): still layers, `sprite` layers the
// live code moves, `top` layers the live code draws itself. Legendary scenes give each layer a `depth` (0 near … 1
// far): the card tilts with the pointer and each depth slides its own way. The registry (registerCardScene) and the
// live code are in src/game/cardArt.ts; how a card shows its art, in src/ui/cardArt.ts.
//
// Rules for a card scene:
// - The topping at work against real roster feet (src/art/style/figure.ts: footFigure, at a card stance), front-on, in
//   a place of its own world: `kitCrop` paints a corner of a location as the backdrop.
// - Keep what matters inside `safe` (clear of the frame; on a Legendary card, clear of the plaque) and name the
//   `focus`: the part that reads at chip size (STATS chips, the topping list): small sizes crop to it.
// - Motion follows rarity (cardMotion): Common is a still; Rare one idle loop every few seconds; Epic always moving;
//   Legendary layered, tilting with the pointer or a finger.

import type { Box } from './kit';
import { H, W, gradeAll, type Split } from './kit';
import type { SceneLayer, SceneSpec } from './layers';
import { paintCropSteps } from './layers';
import { type Ctx, hashStr, makeCanvas, rgba, rng } from '../util';
import type { TextureName } from './textureLib';

/** The frames a card scene is painted in (card units). The shop's cards change width with how many it deals (three
 * wide ones to a scrolling row of narrow ones) while the art window keeps its height, so a window's art is painted
 * at about 1.9:1 and shown covering windows from about 1.3:1 (a scrolling row) to 2.4:1 (a wide card, its window
 * capped); the full card's covers cards from about 0.6:1 to 1.2:1. Keep the subject inside CARD_SAFE: it shows in
 * every one of them. */
export const CARD_FRAME = {
  window: { w: 560, h: 300 },
  full: { w: 560, h: 600 },
} as const;
export type CardFrame = keyof typeof CARD_FRAME;

/** Outline width at card scale: a backdrop's props are outlined at ~4 px on the 1920 screen; a card is shown about a
 * quarter of that, so its props take a thinner line to read as the same ink. */
export const CARD_LINE = 2.2;

/** The full card's clear band, in frame units (Tron, 2026-12-10): under its rarity tab and row of chips (PERMANENT,
 * NEW, a deal: they end 40–73 units down on every shop card and the STATS pop-up) and above the text's scrim (it starts
 * 289–360 units down: the name, text and BUY over the art from there). A full card's subject, above all a face, its
 * eyes and mouth, and the topping's focal action, sits in this band; what's below it runs on behind the text. */
export const CARD_TOP = 80;
export const CARD_BOTTOM = 290;

/** Where a card scene's subject must stay: what every card shape shows, clear of the window's frame, and on the full
 * card the clear band (CARD_TOP to CARD_BOTTOM). In frame units. */
export const CARD_SAFE: Record<CardFrame, Box> = {
  window: { x: 90, y: 36, w: 380, h: 228 },
  full: { x: 130, y: CARD_TOP, w: 300, h: CARD_BOTTOM - CARD_TOP },
};

/** A full card's scene moved down as far as its focus needs to clear the tab and chips (its focus circle's top at
 * CARD_TOP; registerCardScene does it to every full card): its layers through its view, its focus with them. The band
 * left at the top is its first layer mirrored, so the backdrop carries on. A scene composed for the band moves 0. */
export function cardDropped(spec: CardSceneSpec): CardSceneSpec {
  if (spec.frame !== 'full' || spec.drop !== undefined) return spec;
  const drop = Math.max(0, Math.round(CARD_TOP - (spec.focus.y - spec.focus.r)));
  if (!drop) return { ...spec, drop: 0 };
  const v = spec.view ?? { x: 0, y: 0, k: 1 };
  return { ...spec, drop, view: { ...v, y: v.y + drop }, focus: { ...spec.focus, y: spec.focus.y + drop }, ...(spec.row ? { row: { ...spec.row, y: spec.row.y + drop } } : {}) };
}

/** A full card whose focus isn't in the clear band (the content check's line): its centre outside it, or its circle's
 *  middle half reaching under the chips or into the text. */
export function cardBandProblem(spec: CardSceneSpec): string | null {
  if (spec.frame !== 'full') return null;
  const { y, r } = spec.focus;
  if (y < CARD_TOP || y > CARD_BOTTOM) return `its focus (y ${Math.round(y)}) is outside the clear band (${CARD_TOP}–${CARD_BOTTOM})`;
  if (y - r / 2 < CARD_TOP) return `its focus reaches under the tab and chips (top ${Math.round(y - r / 2)} < ${CARD_TOP})`;
  if (y + r / 2 > CARD_BOTTOM) return `its focus reaches into the text (bottom ${Math.round(y + r / 2)} > ${CARD_BOTTOM})`;
  return null;
}

export interface CardLayer extends Omit<SceneLayer, 'motion' | 'liveOnly' | 'stillOnly'> {
  /** A sprite only the still has (the moment a moving card holds when it doesn't move: reduced motion, a list row): the
   * live stack never draws it, and its pixels are let go once the still is made (src/game/cardArt.ts). The live code
   * may still ask for its sprite (its `visible` does nothing), never its image. */
  stillOnly?: boolean;
  /** A sprite only the live stack has (a flash): left out of the still, and hidden (alpha 0) until the live code
   * shows it. */
  liveOnly?: boolean;
  /** 'sprite': baked alone, moved by the live code; 'top': not painted, drawn by the live code over everything. */
  motion?: 'sprite' | 'top';
  /** Legendary cards: how far back it sits (0 near … 1 far); the tilt slides each depth its own way. Default 0.5. */
  depth?: number;
  /** A sprite of light that adds (a bolt, a glow): drawn 'lighter' over what's under it, in the still and live. */
  blend?: GlobalCompositeOperation;
}

/** The motion a rarity's art has (the plan's table): a still, an idle loop, always moving, or layered with tilt. */
export type CardMotion = 'still' | 'idle' | 'moving' | 'tilt';

export interface CardSceneSpec {
  /** The topping's id. */
  id: string;
  frame: CardFrame;
  motion: CardMotion;
  layers: CardLayer[];
  /** The part that reads at chip size (card units): its centre and a radius that holds it. */
  focus: { x: number; y: number; r: number };
  /** A Legendary's Your Toppings row (rowCrop): the box (frame units, as `focus`) the row's clear part shows whole, its
   *  subject at a row's height, where the focus circle cuts it (a pair of legs, a train, a crate under its chute). By
   *  default the focus circle's square. */
  row?: Box;
  /** Texture memory its pieces and its still may take, in bytes (checked by scripts/prebuild/measure.mjs). */
  budget: number;
  /** The colour grade over everything (pixel-local: every baked piece gets it too). Use cardGrade. */
  grade?(ctx: Ctx): void;
  /** Darkening over everything, with plain alpha (a vignette): laid over the live stack as one small texture. */
  shade?(ctx: Ctx): void;
  /** Painted at this many texels per card unit (default 1: a window is 560 px, about twice a desktop card's). */
  res?: number;
  /**
   * The layers are laid out in units of their own, drawn into the frame scaled by k and moved by (x, y) (a scene
   * reframed for a new window without moving each thing it paints). Layer boxes, the live code's sprite pivots and
   * offsets and its `top` drawing are in those units too; `focus` is in the frame's.
   */
  view?: { x: number; y: number; k: number };
  /** How far it was moved down for the full card's tab and chips (cardDropped: set by the registry, not by a scene). */
  drop?: number;
  /** The image textures its painters use (src/art/scene/texture.ts): loaded before it's painted. */
  textures?: TextureName[];
  /** A full card whose art is bright behind its text: how much darker its text's scrim is than every card's (a
   * multiplier, 1 by default; the full card's scrim is light, the text carrying its own contrast). */
  scrim?: number;
}

/** A box in a scene's layout units, in its frame's. */
export function toFrame(spec: Pick<CardSceneSpec, 'view'>, b: Box): Box {
  const v = spec.view;
  return v ? { x: b.x * v.k + v.x, y: b.y * v.k + v.y, w: b.w * v.k, h: b.h * v.k } : b;
}

export const frameOf = (spec: Pick<CardSceneSpec, 'frame'>) => CARD_FRAME[spec.frame];
const FULL = (spec: CardSceneSpec): Box => ({ x: 0, y: 0, ...frameOf(spec) });
const boxOf = (spec: CardSceneSpec, l: CardLayer): Box => (l.box && !(spec.drop && l === spec.layers[0]) ? toFrame(spec, l.box) : FULL(spec));

/** A layer's own random stream (the same alone as in the still). */
export const cardLayerRng = (spec: CardSceneSpec, l: CardLayer) => rng(hashStr(`card:${spec.id}:${l.id}`));

function paintLayer(ctx: Ctx, spec: CardSceneSpec, l: CardLayer): void {
  // (a dropped card's first layer, its backdrop, also fills the band the drop leaves at the top: mirrored at the
  // band's edge, so it carries on without a seam)
  if (spec.drop && l === spec.layers[0] && !l.motion && !l.liveOnly) {
    const v = spec.view!;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, frameOf(spec).w, v.y + 0.5);
    ctx.clip();
    ctx.translate(v.x, v.y);
    ctx.scale(v.k, -v.k);
    l.draw(ctx, cardLayerRng(spec, l));
    ctx.restore();
  }
  ctx.save();
  if (spec.view) {
    ctx.translate(spec.view.x, spec.view.y);
    ctx.scale(spec.view.k, spec.view.k);
  }
  l.draw(ctx, cardLayerRng(spec, l));
  ctx.restore();
}

/** The colour grade for a card (gradeAll in the card's frame: the warm/cool split runs across the card). */
export function cardGrade(spec: Pick<CardSceneSpec, 'frame'>, desat: number, tint?: string, tintA = 0, split?: Split): (ctx: Ctx) => void {
  return (ctx) => gradeAll(ctx, desat, tint, tintA, split, frameOf(spec));
}

/** A soft vignette for a card's shade: the edges and corners fall into `col` (plain alpha). */
export function cardVignette(spec: Pick<CardSceneSpec, 'frame'>, a: number, col = '#0a0604', inner = 0.45): (ctx: Ctx) => void {
  const { w, h } = frameOf(spec);
  return (ctx) => {
    ctx.save();
    ctx.translate(w / 2, h * 0.46);
    ctx.scale(w / Math.max(w, h), h / Math.max(w, h));
    const R = Math.max(w, h) * 0.62;
    const g = ctx.createRadialGradient(0, 0, R * inner, 0, 0, R * 1.05);
    g.addColorStop(0, rgba(col, 0));
    g.addColorStop(0.6, rgba(col, a * 0.35));
    g.addColorStop(1, rgba(col, a));
    ctx.fillStyle = g;
    ctx.fillRect(-R * 2, -R * 2, R * 4, R * 4);
    ctx.restore();
  };
}

/**
 * A corner of a location painted as a card's backdrop: the screen box `crop` of the place's still (kitSpec), drawn
 * into `dst` (card units). Its own colour grade comes with it; nothing of its live layer. `blur` (card units) puts it
 * out of focus behind the subject (depth of field: the subject in front stays sharp). `only` paints just those layers
 * and `clear` leaves the rest transparent (a place's skyline over a sky of the card's own).
 */
export function kitCrop(ctx: Ctx, spec: SceneSpec | undefined, crop: Box, dst: Box, o: { blur?: number; skip?: string[]; only?: string[]; clear?: boolean } = {}): void {
  if (!spec) return;
  const k = ctx.getTransform().a || 1;
  const px = Math.max(16, Math.round(dst.w * k));
  const g = paintCropSteps(spec, crop, px, { skip: o.skip ? new Set(o.skip) : undefined, only: o.only ? new Set(o.only) : undefined, clear: o.clear });
  let r = g.next();
  while (!r.done) r = g.next();
  ctx.save();
  ctx.imageSmoothingQuality = 'high';
  // (the blur in card units, as the canvas's filter takes device pixels; drawn a little larger so the edges stay full)
  const b = (o.blur ?? 0) * k;
  if (b > 0) ctx.filter = `blur(${b.toFixed(2)}px)`;
  const m = o.blur ? o.blur * 2 : 0;
  ctx.drawImage(r.value, dst.x - m, dst.y - m, dst.w + m * 2, dst.h + m * 2);
  ctx.restore();
}

// ——— the still and the live pieces ———

/** The still: every layer but the live code's own, then the grade and the shade, at `res` texels per card unit. */
export function paintCardStill(spec: CardSceneSpec, res = spec.res ?? 1): HTMLCanvasElement {
  const { w, h } = frameOf(spec);
  const [c, ctx] = makeCanvas(Math.round(w * res), Math.round(h * res));
  ctx.scale(res, res);
  for (const l of spec.layers) {
    if (l.motion === 'top' || l.liveOnly) continue;
    if (l.blend && l.motion === 'sprite') {
      // (as live: baked alone, then laid over with its blend)
      const [b, bx] = makeCanvas(ctx.canvas.width, ctx.canvas.height);
      bx.scale(res, res);
      paintLayer(bx, spec, l);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = l.blend;
      ctx.drawImage(b, 0, 0);
      ctx.restore();
    } else paintLayer(ctx, spec, l);
  }
  run(ctx, spec.grade);
  run(ctx, spec.shade);
  return c;
}

function run(ctx: Ctx, fn?: (ctx: Ctx) => void): void {
  if (!fn) return;
  ctx.save();
  fn(ctx);
  ctx.restore();
}

/** One piece of a card's live stack, bottom to top: still layers of one depth painted together, or a sprite. */
export interface CardPiece {
  kind: 'flat' | 'sprite';
  /** The sprite's layer id, or the flat piece's first layer's. */
  id: string;
  layers: CardLayer[];
  box: Box;
  depth: number;
  /** How it's laid over the pieces under it (a sprite's blend; source-over for the rest). */
  blend: GlobalCompositeOperation;
  /** Not in the still; hidden until the live code shows it. */
  liveOnly?: boolean;
  /** Only in the still: never drawn live, let go once the still is made. */
  stillOnly?: boolean;
}

/** The live plan: consecutive still layers at the same depth share one flat piece; each sprite is a piece of its
 * own; `top` layers are the live code's. */
export function planCard(spec: CardSceneSpec): { pieces: CardPiece[]; tops: CardLayer[] } {
  const pieces: CardPiece[] = [];
  const tops: CardLayer[] = [];
  const tilt = spec.motion === 'tilt';
  for (const l of spec.layers) {
    if (l.motion === 'top') {
      tops.push(l);
      continue;
    }
    const depth = tilt ? (l.depth ?? 0.5) : 0;
    const b = boxOf(spec, l);
    const last = pieces[pieces.length - 1];
    if (!l.motion && last?.kind === 'flat' && last.depth === depth) {
      last.layers.push(l);
      last.box = union(last.box, b);
      continue;
    }
    pieces.push({ kind: l.motion ? 'sprite' : 'flat', id: l.id, layers: [l], box: { ...b }, depth, blend: (l.motion && l.blend) || 'source-over', ...(l.liveOnly ? { liveOnly: true } : {}), ...(l.stillOnly && l.motion === 'sprite' ? { stillOnly: true } : {}) });
  }
  // (a piece's box inside the frame, on whole card units)
  const F = FULL(spec);
  for (const p of pieces) p.box = clip(p.box, F);
  return { pieces, tops };
}

const union = (a: Box, b: Box): Box => {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
};
const clip = (a: Box, f: Box): Box => {
  const x = Math.max(f.x, Math.floor(a.x));
  const y = Math.max(f.y, Math.floor(a.y));
  return { x, y, w: Math.max(1, Math.min(f.x + f.w, Math.ceil(a.x + a.w)) - x), h: Math.max(1, Math.min(f.y + f.h, Math.ceil(a.y + a.h)) - y) };
};

/** A piece baked on a canvas of its box (graded, as in the still). The first piece is the base: it fills the frame. */
export function bakeCardPiece(spec: CardSceneSpec, p: CardPiece, res = spec.res ?? 1): HTMLCanvasElement {
  const b = p.box;
  const [c, ctx] = makeCanvas(Math.max(1, Math.round(b.w * res)), Math.max(1, Math.round(b.h * res)));
  ctx.scale(res, res);
  ctx.translate(-b.x, -b.y);
  for (const l of p.layers) paintLayer(ctx, spec, l);
  if (spec.grade) {
    ctx.save();
    spec.grade(ctx);
    ctx.restore();
  }
  return c;
}

/** The shade alone, small (1/k of the frame), for the live code to stretch over its stack. */
export function paintCardShade(spec: CardSceneSpec, k = 4): HTMLCanvasElement | null {
  if (!spec.shade) return null;
  const { w, h } = frameOf(spec);
  const [c, ctx] = makeCanvas(Math.ceil(w / k), Math.ceil(h / k));
  ctx.scale(1 / k, 1 / k);
  run(ctx, spec.shade);
  return c;
}

// ——— small sizes ———

/** The box (card units) a small size shows: `aspect` (w/h) round the scene's focus, as big as its radius needs and
 * no bigger than the frame, moved inside the frame. The focus sits `lead` of the way across (½: centred). */
export function focusCrop(spec: CardSceneSpec, aspect: number, lead = 0.5): Box {
  const F = frameOf(spec);
  const { x, y, r } = spec.focus;
  // the radius fits the crop's short side
  let h = aspect >= 1 ? r * 2 : (r * 2) / aspect;
  let w = h * aspect;
  const k = Math.min(1, F.w / w, F.h / h);
  w *= k;
  h *= k;
  return { x: Math.max(0, Math.min(F.w - w, x - w * lead)), y: Math.max(0, Math.min(F.h - h, y - h / 2)), w, h };
}

/** Where a strip's focus sits across it: centred on a strip up to about 1.6:1; further left the wider it is, to about
 * 0.3 of the way on a banner of 2.3:1 or more (a banner fades out to its right, under the text beside it). */
export const stripLead = (aspect: number): number => Math.max(0.3, Math.min(0.5, 0.5 - (aspect - 1.6) * 0.3));

/** A strip or a banner at a list row's full height (any aspect): the focus's height, widened sideways as the aspect
 * allows (more of the scene round the focus, not a closer crop), the focus where stripLead puts it. */
export const stripCrop = (spec: CardSceneSpec, aspect: number): Box => focusCrop(spec, aspect, stripLead(aspect));

/** What a Legendary's list row keeps whole (CardSceneSpec.row, else the focus circle's square). */
export function rowBox(spec: CardSceneSpec): Box {
  if (spec.row) return spec.row;
  const { x, y, r } = spec.focus;
  return { x: x - r, y: y - r, w: r * 2, h: r * 2 };
}

/** The box (card units) a full-art list row's clear part shows, `aspect` (w/h) the part left of its plaque: the row box
 * whole with a little air round it (`air` of its size each side), centred on it, as big as that needs (no bigger than
 * the frame), moved inside the frame. */
export function rowCrop(spec: CardSceneSpec, aspect: number, air = 0.06): Box {
  const F = frameOf(spec);
  const b = rowBox(spec);
  let h = Math.max(b.h, b.w / aspect) * (1 + air * 2);
  let w = h * aspect;
  const k = Math.min(1, F.w / w, F.h / h);
  w *= k;
  h *= k;
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  return { x: Math.max(0, Math.min(F.w - w, cx - w / 2)), y: Math.max(0, Math.min(F.h - h, cy - h / 2)), w, h };
}

/** The screen's size (for a scene painted in screen space and cropped into a card: kitCrop's boxes). */
export const SCREEN = { w: W, h: H } as const;
