// A roster foot as a figure in a picture (a topping card's scene, src/art/scene/card.ts): its leg and its foot at a
// stance, drawn at any size. A stance is the rig's Pose (the toes: curled in a flinch, splayed on a landing) with
// what the whole foot does at card scale: leaning, squashed on a stomp, lifted when it's thrown back. The foot is
// the game's own art (its style's draw at that pose), front-on as always: nothing here is a new drawing.

import { FOOT_BY_ID, type FootType } from '../../data/feet';
import { FOOT_FRAME, drawFoot, styledCanvas, styledLegTex } from '../feetArt';
import { type Ctx, makeCanvas } from '../util';
import { type Pose, pose } from './kit';
import { styleFor } from './registry';
import { cardCache } from '../scene/cardCache';

export interface Stance {
  /** The toes (the rig's pose). */
  pose: Pose;
  /** Lean (radians, + clockwise), round the sole's contact point. */
  tilt: number;
  /** Squash and stretch round the contact point (a stomp: wider and shorter). */
  sx: number;
  sy: number;
  /** Lifted off its contact point (design units): thrown back, flinching up. */
  lift: number;
}

/** The stances a card shows feet in. */
export const STANCES = {
  /** Hanging over the pizza, waiting. */
  rest: { pose: pose({}), tilt: 0, sx: 1, sy: 1, lift: 0 },
  /** Coming down hard: toes splayed on the landing, squashed. */
  stomp: { pose: pose({ curl: -0.7, wiggle: [0.2, -0.1, 0.1, -0.1, 0.15] }), tilt: 0, sx: 1.07, sy: 0.93, lift: 0 },
  /** Stung: toes curled tight, the foot jerking up and away. */
  flinch: { pose: pose({ curl: 0.85, wiggle: [0.6, -0.4, 0.5, -0.5, 0.4] }), tilt: -0.1, sx: 0.96, sy: 1.05, lift: 18 },
  /** Hit (a bolt, a smack): rigid, toes spread, knocked a little aside. */
  struck: { pose: pose({ curl: -0.35, wiggle: [-0.8, 0.7, -0.6, 0.8, -0.7] }), tilt: 0.14, sx: 1.03, sy: 0.98, lift: 8 },
  /** Blown away: leaning hard, toes flung open, off its feet. */
  thrown: { pose: pose({ curl: -0.9, wiggle: [0.9, -0.6, 0.7, -0.8, 0.6] }), tilt: 0.42, sx: 0.97, sy: 1.04, lift: 40 },
  /** Amazed (at a prize, a feast, a pile of gold): rocked back, toes lifted and spread, a little stretched. */
  awe: { pose: pose({ curl: -0.5, wiggle: [0.5, 0.2, -0.2, 0.3, -0.4] }), tilt: -0.08, sx: 0.97, sy: 1.04, lift: 10 },
  /** Sneaking up on something: leaning in, on the tips of its toes, toes gripping. */
  sneak: { pose: pose({ curl: 0.45, wiggle: [0.2, 0.1, -0.1, 0.15, -0.2] }), tilt: 0.2, sx: 0.98, sy: 1.02, lift: 6 },
  /** About to stomp: raised high over its target, toes spread wide and pointing down, stretched with the wind-up. */
  poised: { pose: pose({ curl: -0.6, wiggle: [0.5, -0.3, 0.3, -0.3, 0.45] }), tilt: 0, sx: 0.96, sy: 1.06, lift: 36 },
} satisfies Record<string, Stance>;
export type StanceId = keyof typeof STANCES;

export interface Figure {
  canvas: HTMLCanvasElement;
  /** The sole's contact point (canvas px). */
  ox: number;
  oy: number;
  /** Texels per design unit. */
  s: number;
  /** Its leg tile's width (texels), centred on the canvas: the leg's section without reading the canvas back. */
  legW?: number;
}

/** Dev (the feet sheet, src/devFeetSheet.ts): `on` records each figure asked for and caches none; `mask` paints them
 *  (or only `maskId`) flat magenta, so a card's still painted both ways shows where its feet are. */
export const figureDev = { on: false, mask: false, maskId: '', seen: [] as string[] };

/** (Kept with the topping cards' shared caches, src/art/scene/cardCache.ts: let go when no card moves and after a card
 *  is painted; made again when next wanted.) */
const made = cardCache('shared').map<string, Figure>();

/**
 * A foot and `leg` design units of its leg, at a pose, `s` texels per design unit (the foot is about 220 units wide
 * and 270 tall, its sole's contact at design y 260). Kept with the cards' shared caches (`keep`: false for a one-off,
 * like the hero foot's source).
 */
export function footFigure(id: string, p: Pose, s: number, leg = 160, keep = true): Figure {
  const g = footFigureSteps(id, p, s, leg, keep);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** footFigure a stage at a time (its leg, its foot at the pose, the two put together), for a card's `prepare`: a
 *  page's first foot pays the style kit's warm-up, too long for one slice. */
export function* footFigureSteps(id: string, p: Pose, s: number, leg = 160, keep = true): Generator<void, Figure> {
  const key = `${id}|${JSON.stringify(p)}|${s.toFixed(3)}|${leg}`;
  if (figureDev.on) {
    figureDev.seen.push(id);
    keep = false;
  }
  const have = !figureDev.on && made.get(key);
  if (have) return have;
  const type = FOOT_BY_ID[id] as FootType | undefined;
  if (!type) throw new Error(`footFigure: no foot ${id}`);
  const { padX, padY, w: DW, h: DH } = FOOT_FRAME;
  const style = styleFor(id);
  // its textures at this size: the leg tile and cuff (drawFoot's, without painting its foot at rest for a styled
  // foot), the foot at the pose from its style
  const res = s / type.scale;
  const tex = (style && styledLegTex(type, res)) || drawFoot(type, res);
  yield;
  const foot = style ? styledCanvas(type, p, { live: false }, undefined, s) : (tex as ReturnType<typeof drawFoot>).foot;
  yield;
  const [c, ctx] = makeCanvas(Math.ceil(DW * s), Math.ceil((leg + DH) * s));
  const legH = leg * s;
  const legEnd = tex.legEnd ?? 14;
  // the leg: its tile repeated from the top down into the foot
  ctx.save();
  ctx.translate((c.width - tex.leg.width) / 2, 0);
  const pat = ctx.createPattern(tex.leg, 'repeat');
  if (pat) {
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, tex.leg.width, legH + (padY + legEnd) * s);
  }
  ctx.restore();
  ctx.drawImage(foot, 0, legH);
  if (tex.cuff) ctx.drawImage(tex.cuff, (c.width - tex.cuff.width) / 2, tex.cuffTop !== undefined ? legH + (padY + tex.cuffTop) * s : legH - 6 * s);
  // (the contact point: design x 110, the style's contact y)
  const cy = style?.contactY ?? 260;
  if (figureDev.mask && (!figureDev.maskId || figureDev.maskId === id)) {
    // (dev: the feet sheet finds a card's feet by painting them flat)
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#ff00ff';
    ctx.fillRect(0, 0, c.width, c.height);
  }
  const f: Figure = { canvas: c, ox: (110 + padX) * s, oy: legH + (cy + padY) * s, s, legW: tex.leg.width };
  if (keep) made.set(key, f);
  return f;
}

/**
 * Draw a foot at a stance with its sole's contact point at (x, y) (in the context's units), `width` across (the
 * foot's design width, 220 units, maps to it). The leg runs up off the top of the picture: give it `leg` design units
 * (enough to leave the frame).
 */
export function drawFigure(ctx: Ctx, id: string, stance: Stance, x: number, y: number, width: number, o: { leg?: number; px?: number } = {}): void {
  // texels per design unit: the size it's shown at, times the canvas's own scale (crisp at any bake resolution)
  const k = width / 220;
  const m = ctx.getTransform();
  const px = (o.px ?? Math.hypot(m.a, m.b)) || 1;
  const f = footFigure(id, stance.pose, Math.min(3, k * px), o.leg ?? 160);
  ctx.save();
  ctx.translate(x, y - stance.lift * k);
  ctx.rotate(stance.tilt);
  ctx.scale(stance.sx, stance.sy);
  const d = k / f.s;
  ctx.drawImage(f.canvas, -f.ox * d, -f.oy * d, f.canvas.width * d, f.canvas.height * d);
  ctx.restore();
}
