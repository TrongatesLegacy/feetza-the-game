// Apex Predator's card (Legendary: full art, layered, tilting). Inside the Devil's shark tank, the whole card one
// scene: dark open air over the water (a lamp's warm haze far up to the left, mist drifting), the sea below, bright
// under its surface and falling away into the deep behind the text. A great white rises straight up out of it at us,
// jaws gaping, going for the healthiest foot in the room: Toe-Sock Tina, dangling down over the water and snatching
// her toes up (much more damage to healthy feet and to bosses; the feet are a quarter tougher). We look into its mouth:
// the snout's point at the top, the upper jaw's arch with its serrated teeth hanging down off the pink gum, a second
// row behind them, the dark gullet going back and down, the palate's ridges and the floor of the mouth wet and lit by
// the water's blue, the lower jaw's narrower teeth standing up; the black eyes far out on either side. The head is one
// carved.v form (sculpt.ts: a height field lit pixel by pixel): the lamp's warm key from the top left with a hard wet
// highlight, the sea's blue light up from below, a cold rim; the slate back and white belly meeting in a soft line
// past the corners of the mouth; sharkskin's pebble and the skin's pores wrapped over it and lit as bumps, water
// sheeting off it in runs and beads. The carving carries the relief (a domed snout and its ridge, brow ridges over
// the eyes, the lip rolled over the upper gum, the cheeks, the jaw muscles) and the colour (its countershading is the
// carving's albedo, so the light and the wet glints, a broad sheen and a pin-sharp highlight, stay bright over it); the
// ampullae's pores pepper the snout's underside. Where it leaves the water the sea heaps up round its throat in a foaming collar;
// below that its body and fins go down into the deep, seen through the water (bent and softened by the surface, its blue, the caustics over
// it). Far to near: the air and the sea (depth 1), the shark's head and body (a sprite), its lower jaw (a sprite: it
// drops and snaps), its upper jaw's gum and teeth (a sprite, over the lower when they close), the water over what's
// under the surface, the caustics (two sprites of light), the collar and the splash (a sprite), Tina (a sprite).
//
// Motion: every few seconds it sinks back, gathering (anticipation), drives up at her (eased in, fast), its jaw
// dropping wide and snapping half shut at the top, and settles back with an overshoot; she snatches her foot up as it
// comes and her leg bounces on a spring after; spray leaps off it at each lunge and falls under gravity, rings spread
// on the surface, the collar swells with the drive, the caustics drift and breathe. Reduced motion: the still.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { type LiveFx, liveAll, motesLive, loopRate } from '../../art/scene/cardLive';
import { type Box, type R, SPLIT, glowAt, glowFast } from '../../art/scene/kit';
import { foamLace } from '../../art/scene/materials';
import { type Form, type Lamp, sculpt } from '../../art/scene/sculpt';
import { bump, texture as tex } from '../../art/scene/texture';
import { STANCES } from '../../art/style/figure';
import { vnoise } from '../../art/style/kit';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { crand } from '../../systems/cosmeticRandom';
import { footIn, jolt, refractBelow, sweatDrop } from './cardBits';
import { H, W } from './cardParlour';
import { warmSide } from './cardShop';
import { cardCache } from '../../art/scene/cardCache';

const C = cardCache('apex');

/** The water's surface. */
const SURF = 322;
/** The head's middle (card units) and the carving's scale (card units a metre). */
const HC = { x: 270, y: 228 };
const KS = 340;
const TINA = { x: 372, y: 150, w: 134 };
/** The mouth (card units): its corners, the top of the upper jaw's arch, the bottom of the lower's. */
const MOUTH = { l: 156, r: 384, y: 238, top: 180, bot: 302 };

/** A point of the carving's frame (metres: u across, v up from the head's middle) in card units. */
const at = (u: number, v: number): [number, number] => [HC.x + u * KS, HC.y - v * KS];

/** The lamps on the shark: the lamp's warm key high to the left (its hard wet highlight), the sea's blue light up from
 *  below, a cold rim off the right behind it. */
const LAMPS: Lamp[] = [
  { dir: [-0.62, -0.62, 0.48], col: [1.05, 0.92, 0.78], wrap: 0.05 },
  { dir: [0.1, 0.95, 0.3], col: [0.16, 0.4, 0.62], wrap: 0.2 },
  { dir: [0.85, -0.25, -0.2], col: [0.42, 0.62, 0.9], wrap: 0.02 },
];

const SLATE: [number, number, number] = [0.33, 0.41, 0.47];
const BELLY: [number, number, number] = [0.92, 0.93, 0.94];
const SHADE: [number, number, number] = [0, 0, 0];
/** The great white's colours (its frame, m): slate over the back and the top of the snout, white under, meeting in its
 *  ragged line, just above the upper lip in the middle and dipping under the eyes along the flanks. */
function countershade(u: number, v: number): [number, number, number] {
  const au = Math.abs(u);
  const line = 0.15 - 0.42 * au + (vnoise(u * 14, v * 3, 5) - 0.5) * 0.05 + Math.sin(au * 38) * 0.008;
  const k = Math.max(0, Math.min(1, (v - line) / 0.07 + 0.5));
  // (darkest down the snout's ridge, lightening as the back rounds away)
  const d = k * (1 - 0.18 * Math.max(0, 1 - au / 0.15) * Math.min(1, Math.max(0, (v - 0.2) / 0.15)));
  // (into one scratch colour: sculpt reads it straight away, and it's called for every pixel)
  SHADE[0] = BELLY[0] + (SLATE[0] - BELLY[0]) * d;
  SHADE[1] = BELLY[1] + (SLATE[1] - BELLY[1]) * d;
  SHADE[2] = BELLY[2] + (SLATE[2] - BELLY[2]) * d;
  return SHADE;
}

interface Carved {
  canvas: HTMLCanvasElement;
  box: Box;
}
const carved = C.slot<{ head: Carved; jaw: Carved }>();
/** The head and body, and the lower jaw (its chin), carved.v once. */
function carvings(): { head: Carved; jaw: Carved } {
  if (carved.v) return carved.v;
  const o = { k: KS, x: HC.x, y: HC.y, lamps: LAMPS, albedo: countershade, ambient: [0.04, 0.06, 0.09] as [number, number, number], stone: [0.86, 0.88, 0.9] as [number, number, number], seed: 61, ink: 0.5, ao: 1.8, grain: 0.2, pits: 0, sheen: 0.32, gloss: 7, wet: [0.75, 520] as [number, number] };
  const head: Form[] = [
    // the skull behind the jaws: wide, its sides rounding away
    { a: [0, -0.02], r: 0.42, ry: 0.25, w: 0, rz: 0.3 },
    // the snout: a cone coming at us and up, from a rounded point to the width of the head
    { a: [0, 0.37], b: [0, 0.1], r: 0.1, r1: 0.22, w: 0.22, w1: 0.12, rz: 0.15, blend: 0.1 },
    // its dome: the top of the snout swelling up and round, the lamp's light lying on it
    { a: [0, 0.25], r: 0.21, ry: 0.17, w: 0.14, rz: 0.17, prof: 0.6, blend: 0.08 },
    // the head's wedge: from the snout out and down to the corners of the jaw
    { a: [-0.08, 0.25], b: [-0.35, -0.02], r: 0.13, r1: 0.16, w: 0.13, w1: 0.04, blend: 0.12 },
    { a: [0.08, 0.25], b: [0.35, -0.02], r: 0.13, r1: 0.16, w: 0.13, w1: 0.04, blend: 0.12 },
    // the brows over the eyes, a ridge each side running back from the snout
    { a: [-0.16, 0.2], b: [-0.33, 0.12], r: 0.045, r1: 0.05, w: 0.16, w1: 0.1, rz: 0.04, blend: 0.05 },
    { a: [0.16, 0.2], b: [0.33, 0.12], r: 0.045, r1: 0.05, w: 0.16, w1: 0.1, rz: 0.04, blend: 0.05 },
    // the eye sockets under them
    { a: [-0.34, 0.07], r: 0.045, ry: 0.04, cut: 0.012 },
    { a: [0.34, 0.07], r: 0.045, ry: 0.04, cut: 0.012 },
    // the lip: the snout's skin rolling over the upper gum, a fold along the top of the mouth
    { a: [-0.3, 0.02], b: [0, 0.16], r: 0.035, w: 0.15, rz: 0.03, blend: 0.03 },
    { a: [0.3, 0.02], b: [0, 0.16], r: 0.035, w: 0.15, rz: 0.03, blend: 0.03 },
    // the jaw muscles swelling either side behind the corners of the mouth
    { a: [-0.37, -0.1], r: 0.13, ry: 0.16, w: 0.04, rz: 0.1, blend: 0.07 },
    { a: [0.37, -0.1], r: 0.13, ry: 0.16, w: 0.04, rz: 0.1, blend: 0.07 },
    // the throat and the body going down into the deep
    { a: [0, -0.14], b: [0, -1.1], r: 0.44, r1: 0.18, w: -0.12, w1: -0.4, blend: 0.08 },
    // the pectoral fins, out and down under the water
    { a: [-0.38, -0.46], b: [-0.76, -0.78], r: 0.09, r1: 0.02, w: -0.1, rz: 0.03, blend: 0.04 },
    { a: [0.38, -0.46], b: [0.76, -0.78], r: 0.09, r1: 0.02, w: -0.1, rz: 0.03, blend: 0.04 },
    // the nostrils: two short slits under the point of the snout
    { a: [-0.075, 0.28], r: 0.03, ry: 0.008, rot: 0.4, w: 0.3, cut: 0.025 },
    { a: [0.075, 0.28], r: 0.03, ry: 0.008, rot: -0.4, w: 0.3, cut: 0.025 },
  ];
  const jaw: Form[] = [
    // the chin: the lower jaw's arch, white, rounded under
    { a: [0, -0.21], r: 0.3, ry: 0.12, w: 0.1, rz: 0.12 },
    { a: [-0.22, -0.12], b: [-0.31, 0.0], r: 0.06, w: 0.06, blend: 0.05 },
    { a: [0.22, -0.12], b: [0.31, 0.0], r: 0.06, w: 0.06, blend: 0.05 },
  ];
  carved.v = { head: sculpt(head, o), jaw: sculpt(jaw, { ...o, seed: 62, albedo: undefined, stone: [0.9, 0.9, 0.9] }) };
  return carved.v;
}

/** Sharkskin over a carved.v piece: slate on its back and white on its belly (multiplied, so its light stays), the
 *  denticles' pebble and the skin's pores wrapped over it and lit as bumps from the lamp, its wet gloss. */
function skin(ctx: Ctx, r: R, c: Carved): void {
  const mask = (m: Ctx) => m.drawImage(c.canvas, c.box.x, c.box.y);
  ctx.drawImage(c.canvas, c.box.x, c.box.y);
  tex(ctx, 'neoprene', mask, c.box, { scale: 40, alpha: 0.04, blend: 'soft-light', offset: [r() * 100, r() * 100] });
  bump(ctx, 'neoprene', mask, c.box, { scale: 40, alpha: 0.08, depth: 0.6, light: [-0.6, -0.8], blend: 'soft-light' });
  bump(ctx, 'skin', mask, c.box, { scale: 130, alpha: 0.2, light: [-0.6, -0.8], blend: 'soft-light' });
}

/** The mouth's opening (card units): the upper arch from corner to corner over the top, the lower under. */
function upperArch(t: number): [number, number] {
  // (t 0 at the left corner, 1 at the right)
  const x = MOUTH.l + (MOUTH.r - MOUTH.l) * t;
  const s = Math.sin(Math.PI * t);
  return [x, MOUTH.y - (MOUTH.y - MOUTH.top) * Math.pow(s, 0.8)];
}
function lowerArch(t: number, drop = 0): [number, number] {
  const x = MOUTH.l + 8 + (MOUTH.r - MOUTH.l - 16) * t;
  const s = Math.sin(Math.PI * t);
  return [x, MOUTH.y + 4 + (MOUTH.bot + drop - MOUTH.y - 4) * Math.pow(s, 0.75)];
}
function mouthPath(ctx: Ctx, drop = 0): void {
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) ctx.lineTo(...upperArch(i / 24));
  for (let i = 24; i >= 0; i--) ctx.lineTo(...lowerArch(i / 24, drop));
  ctx.closePath();
}

/** The inside of the mouth: the gullet going back into the dark, the palate's ridges under the upper jaw, the floor of
 *  the mouth wet and pink, lit by the water's blue from below. Painted deeper than the lower jaw's arch at rest, so the
 *  jaw dropping shows more of it. */
function gullet(ctx: Ctx): void {
  ctx.save();
  mouthPath(ctx, 34);
  ctx.clip();
  const cx = (MOUTH.l + MOUTH.r) / 2;
  const g = ctx.createRadialGradient(cx, MOUTH.y + 6, 4, cx, MOUTH.y, 110);
  g.addColorStop(0, '#0a0204');
  g.addColorStop(0.16, '#2e080e');
  g.addColorStop(0.45, '#6e1e28');
  g.addColorStop(0.8, '#a4404a');
  g.addColorStop(1, '#c0606a');
  ctx.fillStyle = g;
  ctx.fillRect(MOUTH.l - 10, MOUTH.top - 10, MOUTH.r - MOUTH.l + 20, MOUTH.bot - MOUTH.top + 60);
  // the palate: ridges arching under the upper jaw, each lit on its upper lip
  for (let i = 0; i < 5; i++) {
    const k = 0.86 - i * 0.12;
    ctx.strokeStyle = rgba('#f0a0a8', 0.5 - i * 0.07);
    ctx.lineWidth = 2.4 - i * 0.3;
    ctx.beginPath();
    for (let j = 0; j <= 16; j++) {
      const [x, y] = upperArch(0.5 + (j / 16 - 0.5) * k);
      ctx.lineTo(cx + (x - cx) * k, y + 10 + i * 7);
    }
    ctx.stroke();
    ctx.strokeStyle = rgba('#200408', 0.4);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let j = 0; j <= 16; j++) {
      const [x, y] = upperArch(0.5 + (j / 16 - 0.5) * k);
      ctx.lineTo(cx + (x - cx) * k, y + 13 + i * 7);
    }
    ctx.stroke();
  }
  // the floor of the mouth: a wet pink mound rising to the lower jaw, the water's blue on it
  const fl = ctx.createRadialGradient(cx, MOUTH.bot + 30, 10, cx, MOUTH.bot + 20, 80);
  fl.addColorStop(0, '#c8707a');
  fl.addColorStop(0.5, rgba('#8a2a36', 0.9));
  fl.addColorStop(1, rgba('#3a0a12', 0));
  ctx.fillStyle = fl;
  ctx.beginPath();
  ctx.ellipse(cx, MOUTH.bot + 18, 82, 44, 0, 0, Math.PI * 2);
  ctx.fill();
  glowAt(ctx, cx, MOUTH.bot + 30, 60, '#5ab8f0', 0.25, 0.5);
  // its wet glints
  ctx.fillStyle = rgba('#ffe8ee', 0.6);
  for (const [x, y, w] of [
    [cx - 26, MOUTH.bot - 14, 7],
    [cx + 18, MOUTH.bot - 10, 5],
    [cx - 52, MOUTH.y + 8, 4],
  ] as const) {
    ctx.beginPath();
    ctx.ellipse(x, y, w, w * 0.35, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Teeth along an arch (card units, `arch(t)` for t 0…1 corner to corner), rooted on its gum and pointing `dir` (+1
 * down, the upper jaw's, hanging; −1 up, the lower's, standing): triangles with serrated edges, biggest at the front
 * of the jaw and turned away from us towards the corners (narrower there), white enamel from an ivory root to a
 * translucent tip, lit from the lamp on the left; `back`: the row behind, smaller and in the mouth's shadow.
 */
function teeth(ctx: Ctx, r: R, arch: (t: number) => [number, number], n: number, dir: 1 | -1, size: number, o: { back?: boolean; narrow?: number } = {}): void {
  const back = !!o.back;
  for (let i = 0; i < n; i++) {
    const t = 0.06 + (0.88 * (i + 0.5)) / n;
    const [bx0, by0] = arch(t);
    // (towards the corners the jaw turns away: the teeth are seen side on, narrower and shorter)
    const face = Math.sin(Math.PI * t);
    const s = size * (0.55 + 0.45 * face) * (0.88 + r() * 0.24) * (back ? 0.72 : 1);
    const w = s * (o.narrow ?? 0.44) * (0.45 + 0.55 * face);
    // (they lean in towards the mouth's middle a little)
    const lean = (t - 0.5) * -0.5 * dir;
    const bx = bx0;
    const by = by0 + (back ? dir * 5 : 0);
    const tip: [number, number] = [bx + lean * s, by + dir * s];
    const ux = 1;
    const uy = 0;
    const tooth = new Path2D();
    tooth.moveTo(bx - ux * w, by - uy * w);
    // serrated: small notches up each edge
    for (let k = 1; k <= 4; k++) {
      const f = k / 5;
      const ex = bx - w * (1 - f) + (tip[0] - bx) * f;
      const ey = by + (tip[1] - by) * f;
      tooth.lineTo(ex - 0.9, ey - dir * 0.5);
      tooth.lineTo(ex, ey);
    }
    tooth.lineTo(...tip);
    for (let k = 4; k >= 1; k--) {
      const f = k / 5;
      const ex = bx + w * (1 - f) + (tip[0] - bx) * f;
      const ey = by + (tip[1] - by) * f;
      tooth.lineTo(ex, ey);
      tooth.lineTo(ex + 0.9, ey - dir * 0.5);
    }
    tooth.lineTo(bx + w, by);
    tooth.closePath();
    const g = ctx.createLinearGradient(bx - w, by, bx + w, by + dir * s * 0.3);
    g.addColorStop(0, back ? '#8a7a74' : '#fffaf0');
    g.addColorStop(0.55, back ? '#6a5a58' : '#e8e0d0');
    g.addColorStop(1, back ? '#3a2a2a' : '#a89a8c');
    ctx.fillStyle = g;
    ctx.fill(tooth);
    // the root: ivory going into the gum; the tip: translucent, the mouth's dark showing through
    const rg = ctx.createLinearGradient(bx, by, ...tip);
    rg.addColorStop(0, rgba('#d8b8a0', back ? 0.2 : 0.5));
    rg.addColorStop(0.25, rgba('#d8b8a0', 0));
    rg.addColorStop(0.8, rgba('#000000', 0));
    rg.addColorStop(1, rgba('#3a2a3a', back ? 0.3 : 0.35));
    ctx.fillStyle = rg;
    ctx.fill(tooth);
    // its form: a flattened cone, its face to the lamp lit, the far face turned into shadow, a ridge down its middle
    const cg = ctx.createLinearGradient(bx - w, by, bx + w, by);
    cg.addColorStop(0, rgba('#ffffff', back ? 0.05 : 0.25));
    cg.addColorStop(0.42, rgba('#ffffff', 0));
    cg.addColorStop(0.5, rgba('#4a3a40', back ? 0.1 : 0.22));
    cg.addColorStop(1, rgba('#2a1a24', back ? 0.35 : 0.5));
    ctx.fillStyle = cg;
    ctx.fill(tooth);
    // the gum's shadow on its root
    const sg = ctx.createLinearGradient(bx, by, bx, by + dir * s * 0.3);
    sg.addColorStop(0, rgba('#5a1a24', 0.55));
    sg.addColorStop(1, rgba('#5a1a24', 0));
    ctx.fillStyle = sg;
    ctx.fill(tooth);
    ctx.strokeStyle = rgba('#2a1418', back ? 0.45 : 0.7);
    ctx.lineWidth = 0.7;
    ctx.stroke(tooth);
    if (!back) {
      // its lit edge (the lamp on the left) and a wet glint
      ctx.strokeStyle = rgba('#ffffff', 0.85);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(bx - w * 0.55, by + dir * s * 0.12);
      ctx.lineTo(tip[0] - 0.5, tip[1] - dir * 1.2);
      ctx.stroke();
      ctx.fillStyle = rgba('#ffffff', 0.9);
      ctx.beginPath();
      ctx.ellipse(bx - w * 0.2 + (tip[0] - bx) * 0.35, by + dir * s * 0.35, w * 0.16, s * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** A gum along an arch: a wet pink band, darker where it meets the teeth, its edge catching the light. */
function gum(ctx: Ctx, arch: (t: number) => [number, number], dir: 1 | -1, w: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const line = (off: number) => {
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const [x, y] = arch(0.03 + (0.94 * i) / 24);
      ctx.lineTo(x, y + off);
    }
  };
  ctx.strokeStyle = '#8a3a46';
  ctx.lineWidth = w;
  line(dir * w * 0.2);
  ctx.stroke();
  ctx.strokeStyle = '#c86a76';
  ctx.lineWidth = w * 0.6;
  line(-dir * w * 0.05);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffd8de', 0.55);
  ctx.lineWidth = 1;
  line(-dir * w * 0.3);
  ctx.stroke();
  ctx.restore();
}

/** The head and body (card units): the carving with its sharkskin, the gullet in the open mouth, the eyes, the gills,
 *  water running off it and beading on it, then the water over the part under the surface. */
function sharkHead(ctx: Ctx, r: R): void {
  const { head } = carvings();
  skin(ctx, r, head);
  // the shadow the head throws down its throat, under the corners of the mouth
  gullet(ctx);
  // the lip: the snout's skin turning in over the upper gum, in its own shadow
  ctx.save();
  ctx.strokeStyle = rgba('#1a2630', 0.55);
  ctx.lineWidth = 5;
  ctx.filter = 'blur(2px)';
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const [x, y] = upperArch(i / 24);
    ctx.lineTo(x, y - 3);
  }
  ctx.stroke();
  ctx.restore();
  // the eyes: black and glossy, far out on either side, the lamp in each
  for (const sd of [-1, 1]) {
    const [ex, ey] = at(sd * 0.34, 0.07);
    const sg = ctx.createRadialGradient(ex, ey, 0, ex, ey, 20);
    sg.addColorStop(0, rgba('#05080c', 0.55));
    sg.addColorStop(1, rgba('#05080c', 0));
    ctx.fillStyle = sg;
    ctx.fillRect(ex - 22, ey - 22, 44, 44);
    ctx.fillStyle = '#030508';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 7, 8.5, sd * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba('#9ab4c4', 0.5);
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = rgba('#ffffff', 0.95);
    ctx.beginPath();
    ctx.ellipse(ex - 2.4, ey - 3, 2.2, 1.6, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba('#7ac8ff', 0.55);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ex, ey, 5, 0.4, 1.6);
    ctx.stroke();
  }
  // the gills: five slits down each side of the throat, each a dark cut with a lit lip over it
  for (const sd of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const [gx, gy] = at(sd * (0.4 + i * 0.006), -0.06 - i * 0.05);
      ctx.strokeStyle = rgba('#0a121a', 0.75);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(gx - sd * 4, gy - 10);
      ctx.quadraticCurveTo(gx + sd * 6, gy, gx - sd * 2, gy + 12);
      ctx.stroke();
      ctx.strokeStyle = rgba('#e0eef4', 0.4);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(gx - sd * 6, gy - 10);
      ctx.quadraticCurveTo(gx + sd * 4, gy - 1, gx - sd * 4, gy + 11);
      ctx.stroke();
    }
  }
  // the ampullae: rows of dark pores peppering the snout's underside and round its point, each a pit with the light
  // caught on its lower lip
  for (let i = 0; i < 46; i++) {
    const sd = i % 2 ? 1 : -1;
    // (in loose rows along the snout's underside, over the lip)
    const row = Math.floor(r() * 3);
    const u = sd * (0.05 + r() * 0.2);
    const v = 0.17 + row * 0.035 + (r() - 0.5) * 0.012 - u * u * 1.2;
    const [px, py] = at(u, v);
    const s2 = 0.6 + r() * 0.6;
    ctx.fillStyle = rgba('#0a1218', 0.4);
    ctx.beginPath();
    ctx.ellipse(px, py, s2, s2 * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba('#d8e8f0', 0.25);
    ctx.beginPath();
    ctx.ellipse(px + 0.3, py + s2 * 0.9, s2 * 0.8, s2 * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  wet(ctx, r, head.box, MOUTH.y - 20);
}

/** Water on its skin: runs sheeting down off the snout and the head, beads standing on it, each lit on top with a dark
 *  edge under (only where it's out of the water: above `y1`). */
function wet(ctx: Ctx, r: R, b: Box, y1: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    const x = b.x + 30 + r() * (b.w - 60);
    const y = b.y + 30 + r() * (y1 - b.y - 40);
    const len = 14 + r() * 40;
    ctx.strokeStyle = rgba('#eaf8ff', 0.12 + r() * 0.2);
    ctx.lineWidth = 1 + r() * 2.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (r() - 0.5) * 6, y + len * 0.5, x + (r() - 0.5) * 4, y + len);
    ctx.stroke();
  }
  for (let i = 0; i < 26; i++) {
    const x = b.x + 20 + r() * (b.w - 40);
    const y = b.y + 20 + r() * (y1 - b.y - 20);
    const s = 0.6 + r() * 1.5;
    ctx.fillStyle = rgba('#0a1a24', 0.3);
    ctx.beginPath();
    ctx.ellipse(x + 0.6, y + 0.9, s, s * 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba('#e8f6ff', 0.5);
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.95);
    ctx.beginPath();
    ctx.arc(x - s * 0.35, y - s * 0.4, s * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The lower jaw (card units): the chin's white skin, the lower gum and its narrow standing teeth. */
function lowerJaw(ctx: Ctx, r: R): void {
  const { jaw } = carvings();
  // (its arch lies just under the mouth's bottom edge: the chin's skin below, the gum along the top)
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const [x, y] = lowerArch(i / 24);
    ctx.lineTo(x, y - 6);
  }
  ctx.lineTo(MOUTH.r + 40, MOUTH.bot + 80);
  ctx.lineTo(MOUTH.l - 40, MOUTH.bot + 80);
  ctx.closePath();
  ctx.clip();
  skin(ctx, r, jaw);
  wet(ctx, r, jaw.box, MOUTH.bot + 20);
  ctx.restore();
  gum(ctx, (t) => lowerArch(t), -1, 7);
  teeth(ctx, r, (t) => lowerArch(t), 9, -1, 20, { back: true, narrow: 0.3 });
  teeth(ctx, r, (t) => lowerArch(t), 11, -1, 24, { narrow: 0.32 });
}

/** The upper jaw's gum and its teeth hanging down off it, the row behind first. */
function upperJaw(ctx: Ctx, r: R): void {
  teeth(ctx, r, upperArch, 11, 1, 22, { back: true });
  gum(ctx, upperArch, 1, 8);
  teeth(ctx, r, upperArch, 13, 1, 30);
}

/** The air over the water and the sea: one place top to bottom. Dark air with a lamp's warm haze far up to the left
 *  and mist drifting in it, the water's glow lifting off the surface; under the surface bright blue falling into the
 *  deep, light shafts, weed at the bottom (under the text). */
function sea(ctx: Ctx, r: R): void {
  // (the surface's sheet last, over the far sea)
  const air = ctx.createLinearGradient(0, 0, 0, SURF);
  air.addColorStop(0, '#0a0c12');
  air.addColorStop(0.55, '#10202c');
  air.addColorStop(1, '#1e4a5c');
  ctx.fillStyle = air;
  ctx.fillRect(-24, -24, W + 48, SURF + 24);
  glowAt(ctx, 40, 10, 400, '#ffb070', 0.42, 0.8);
  glowAt(ctx, HC.x, SURF, 320, '#3aa8e0', 0.28, 0.4);
  // mist hanging over the water, lit by both
  tex(ctx, 'smoke', (m) => {
    const g = m.createLinearGradient(0, 30, 0, SURF);
    g.addColorStop(0, rgba('#000000', 0));
    g.addColorStop(0.7, rgba('#000000', 0.8));
    g.addColorStop(1, rgba('#000000', 0.3));
    m.fillStyle = g;
    m.fillRect(-24, 0, W + 48, SURF);
  }, { x: -24, y: 0, w: W + 48, h: SURF }, { blend: 'screen', alpha: 0.42, tint: '#5a8094', scale: 420, offset: [r() * 300, r() * 300] });
  // the far sea's surface: the air's light in long glints towards the horizon of the tank
  const g = ctx.createLinearGradient(0, SURF, 0, H);
  g.addColorStop(0, '#8ad8f4');
  g.addColorStop(0.1, '#3a9ad4');
  g.addColorStop(0.45, '#145082');
  g.addColorStop(1, '#04101e');
  ctx.fillStyle = g;
  ctx.fillRect(-24, SURF, W + 48, H - SURF + 24);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.filter = 'blur(6px)';
  for (let i = 0; i < 12; i++) {
    const sx = -20 + r() * (W + 40);
    ctx.fillStyle = rgba('#8ad8ff', 0.07);
    ctx.beginPath();
    ctx.moveTo(sx, SURF);
    ctx.lineTo(sx + 18, SURF);
    ctx.lineTo(sx + 80, H);
    ctx.lineTo(sx + 16, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // weed swaying far down in the deep, lost in the water's blue
  ctx.save();
  ctx.filter = 'blur(2.5px)';
  for (let i = 0; i < 12; i++) {
    const sx = 10 + r() * (W - 20);
    ctx.strokeStyle = rgba(mix('#1a5a3a', '#06182e', 0.5 + r() * 0.3), 0.3 + r() * 0.2);
    ctx.lineWidth = 4 + r() * 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, H);
    ctx.quadraticCurveTo(sx + 10 + r() * 14, H - 50, sx - 12 + r() * 12, H - 70 - r() * 70);
    ctx.stroke();
  }
  ctx.restore();
  surfaceSheet(ctx, r);
}

/** The water over what's painted under the surface in a sprite of the shark (only its own pixels): the water's blue
 *  deepening down over its throat, body and fins, so they go down into the deep. (In the sprite, not over it: the
 *  collar covers the waterline as it lunges.) */
function underWater(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const g = ctx.createLinearGradient(0, SURF, 0, H);
  g.addColorStop(0, rgba('#2a8ac0', 0.5));
  g.addColorStop(0.1, rgba('#1a6aa8', 0.7));
  g.addColorStop(0.35, rgba('#0c3a6a', 0.9));
  g.addColorStop(1, rgba('#04101e', 0.94));
  ctx.fillStyle = g;
  ctx.fillRect(-24, SURF, W + 48, H - SURF + 24);
  // (lost in the deep well before the card's foot, so its lunge never lifts a cut edge into view)
  ctx.globalCompositeOperation = 'destination-out';
  const f = ctx.createLinearGradient(0, H - 170, 0, H - 50);
  f.addColorStop(0, rgba('#000000', 0));
  f.addColorStop(1, rgba('#000000', 1));
  ctx.fillStyle = f;
  ctx.fillRect(-24, H - 170, W + 48, 200);
  ctx.restore();
}

/** The sea's surface from just above: a bright sheet with long glints on it, its near edge a line of light. */
function surfaceSheet(ctx: Ctx, r: R): void {
  // the surface seen from just above: a bright sheet with long glints on it, its near edge a line of light
  const sheet = ctx.createLinearGradient(0, SURF - 6, 0, SURF + 8);
  sheet.addColorStop(0, rgba('#c8f0ff', 0));
  sheet.addColorStop(0.45, rgba('#c8f0ff', 0.45));
  sheet.addColorStop(1, rgba('#5ab0d4', 0));
  ctx.fillStyle = sheet;
  ctx.fillRect(-24, SURF - 6, W + 48, 14);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 40; i++) {
    const x = -20 + r() * (W + 40);
    ctx.strokeStyle = rgba('#e8f8ff', 0.12 + r() * 0.3);
    ctx.lineWidth = 0.8 + r() * 1.2;
    ctx.beginPath();
    const y = SURF - 2 + r() * 6;
    ctx.moveTo(x, y);
    ctx.lineTo(x + 8 + r() * 26, y);
    ctx.stroke();
  }
  ctx.restore();
}

/** Where its throat leaves the water: the sea heaped round it in a collar (displaced water, clear and lit on its crest),
 *  foam laced along the crest and streaming off, sheets of water falling back off its jaw. */
function collar(ctx: Ctx, r: R): void {
  const x0 = HC.x - 0.52 * KS;
  const x1 = HC.x + 0.52 * KS;
  // (heaped highest round the sides of its throat, dipping in front where the chin rides up out of it)
  const crest = (x: number) => {
    const u = (x - x0) / (x1 - x0);
    return SURF - 2 - 30 * Math.pow(Math.sin(u * Math.PI), 0.6) * (1 - 0.62 * Math.exp(-(((x - HC.x) / 62) ** 2))) - 2.5 * Math.sin(x * 0.11);
  };
  const body = (c: Ctx) => {
    c.beginPath();
    c.moveTo(x0 - 50, SURF + 8);
    for (let x = x0 - 50; x <= x1 + 50; x += 4) c.lineTo(x, x < x0 || x > x1 ? SURF - 2 + Math.sin(x * 0.2) : crest(x));
    c.lineTo(x1 + 50, SURF + 12);
    c.lineTo(x0 - 50, SURF + 12);
    c.closePath();
  };
  // the heaped water: clear, deepening from its lit crest to the sea's blue at its foot, the throat's white seen
  // through it
  body(ctx);
  const g = ctx.createLinearGradient(0, SURF - 30, 0, SURF + 10);
  g.addColorStop(0, rgba('#c8f0ff', 0.55));
  g.addColorStop(0.35, rgba('#5ab8e4', 0.5));
  g.addColorStop(1, rgba('#1a70a8', 0.7));
  ctx.fillStyle = g;
  ctx.fill();
  // its rounded face: the lamp's warm light along its left shoulder, the sea's cold light on the right, a band of
  // shadow under the crest where it curls over
  ctx.save();
  body(ctx);
  ctx.clip();
  const side = ctx.createLinearGradient(x0, 0, x1, 0);
  side.addColorStop(0, rgba('#ffe0b8', 0.3));
  side.addColorStop(0.45, rgba('#ffffff', 0.05));
  side.addColorStop(1, rgba('#8ad0ff', 0.25));
  ctx.fillStyle = side;
  ctx.fillRect(x0 - 50, SURF - 40, x1 - x0 + 100, 60);
  ctx.strokeStyle = rgba('#0a4a7a', 0.35);
  ctx.lineWidth = 5;
  ctx.filter = 'blur(2.5px)';
  ctx.beginPath();
  for (let x = x0; x <= x1; x += 4) ctx.lineTo(x, crest(x) + 7);
  ctx.stroke();
  ctx.restore();
  // the crest catching the light: a bright wet line, warm on the lamp's side
  ctx.save();
  ctx.lineCap = 'round';
  ctx.globalCompositeOperation = 'lighter';
  for (const [w, al] of [
    [3.5, 0.18],
    [1.2, 0.55],
  ] as const) {
    ctx.lineWidth = w;
    ctx.beginPath();
    for (let x = x0 + 6; x <= x1 - 6; x += 4) ctx.lineTo(x, crest(x) + 1.5);
    const lg = ctx.createLinearGradient(x0, 0, x1, 0);
    lg.addColorStop(0, rgba('#fff0d8', al));
    lg.addColorStop(1, rgba('#c8ecff', al * 0.7));
    ctx.strokeStyle = lg;
    ctx.stroke();
  }
  ctx.restore();
  foamLace(ctx, r, crest, x0, x1, 14, { a: 0.7, col: '#f4fcff', shadow: '#1a5a8a', seed: 13 });
  // foam heaped in clumps along the crest and where the water's torn off its jaw: soft white lumps, lit on top
  for (let i = 0; i < 46; i++) {
    const nearJaw = i % 3 === 0;
    const x = nearJaw ? HC.x + (r() < 0.5 ? -1 : 1) * (0.3 + r() * 0.16) * KS : x0 + r() * (x1 - x0);
    const y = crest(x) - 1 + r() * 5;
    const sz = 2 + r() * (nearJaw ? 5 : 3.5);
    ctx.fillStyle = rgba('#5a8aa8', 0.35);
    ctx.beginPath();
    ctx.ellipse(x + 0.6, y + sz * 0.5, sz, sz * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba('#f4fcff', 0.75);
    ctx.beginPath();
    ctx.ellipse(x, y, sz, sz * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.9);
    ctx.beginPath();
    ctx.ellipse(x - sz * 0.25, y - sz * 0.25, sz * 0.45, sz * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // sheets of water pouring off the sides of its jaw into the collar: tapered, clear, lit down one edge
  for (const sd of [-1, 1]) {
    const sx = HC.x + sd * 0.38 * KS;
    for (let i = 0; i < 4; i++) {
      const x = sx + sd * (r() * 16 - 4);
      const y0 = MOUTH.y + 14 + r() * 26;
      const xe = x + sd * (10 + r() * 10);
      const ye = crest(xe) + 2;
      const w = 2.5 + r() * 3.5;
      const sheet = ctx.createLinearGradient(0, y0, 0, ye);
      sheet.addColorStop(0, rgba('#dff4ff', 0));
      sheet.addColorStop(0.3, rgba('#dff4ff', 0.35));
      sheet.addColorStop(1, rgba('#dff4ff', 0.55));
      ctx.fillStyle = sheet;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.3, y0);
      ctx.quadraticCurveTo(x + sd * 8 - w, (y0 + ye) / 2, xe - w, ye);
      ctx.lineTo(xe + w, ye);
      ctx.quadraticCurveTo(x + sd * 8 + w, (y0 + ye) / 2, x + w * 0.3, y0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rgba('#ffffff', 0.5);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.2, y0 + 4);
      ctx.quadraticCurveTo(x + sd * 8 - w * 0.6, (y0 + ye) / 2, xe - w * 0.6, ye);
      ctx.stroke();
    }
  }
  // drops thrown up round it, hanging in the air (the live spray falls)
  for (let i = 0; i < 30; i++) {
    const x = x0 - 40 + r() * (x1 - x0 + 80);
    const y = SURF - 14 - r() * 110 * (1 - Math.abs(x - HC.x) / 240);
    const sz = 1.2 + r() * 2.6;
    ctx.fillStyle = rgba('#d8f0ff', 0.55 + r() * 0.3);
    ctx.beginPath();
    ctx.ellipse(x, y, sz, sz * 1.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.9);
    ctx.beginPath();
    ctx.arc(x - sz * 0.3, y - sz * 0.3, sz * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

export const APEX_CARD: CardSceneSpec = {
  id: 'apex',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 300, y: 196, r: 104 },
  textures: ['neoprene', 'skin', 'caustics', 'smoke'],
  // (two sprites of caustic light over the water: about 1.1 MB of it)
  budget: 6 * 1048576,
  layers: [
    {
      // the air over the water and the sea, the whole card: one place
      id: 'sea',
      depth: 1,
      draw(ctx, r) {
        sea(ctx, r);
      },
    },
    {
      // the shark's head and body (a sprite: it lunges)
      id: 'shark',
      depth: 0.5,
      motion: 'sprite',
      box: { x: 20, y: 30, w: 520, h: H - 30 + 24 },
      draw(ctx, r) {
        sharkHead(ctx, r);
        refractBelow(ctx, SURF + 6, { amp: 2.5, wave: 44, blur: 2 });
        underWater(ctx);
      },
    },
    {
      // its lower jaw (a sprite: it drops and snaps)
      id: 'jaw',
      depth: 0.49,
      motion: 'sprite',
      box: { x: MOUTH.l - 60, y: MOUTH.y - 10, w: MOUTH.r - MOUTH.l + 120, h: 140 },
      draw(ctx, r) {
        lowerJaw(ctx, r);
        underWater(ctx);
      },
    },
    {
      // its upper jaw's gum and teeth (a sprite with the head: over the lower teeth as they close)
      id: 'upper',
      depth: 0.48,
      motion: 'sprite',
      box: { x: MOUTH.l - 10, y: MOUTH.top - 10, w: MOUTH.r - MOUTH.l + 20, h: MOUTH.y - MOUTH.top + 50 },
      draw(ctx, r) {
        upperJaw(ctx, r);
      },
    },
    // the light through the surface playing over everything under it: two nets of caustics, drifting apart (sprites
    // of light)
    ...(['caustA', 'caustB'] as const).map((id, i) => ({
      id,
      depth: 0.45,
      motion: 'sprite' as const,
      blend: 'lighter' as GlobalCompositeOperation,
      box: { x: -40, y: SURF + 2, w: W + 80, h: 170 },
      draw(ctx: Ctx, r: R) {
        const fade = (m: Ctx) => {
          const g = m.createLinearGradient(0, SURF, 0, SURF + 170);
          g.addColorStop(0, rgba('#000000', 0));
          g.addColorStop(0.06, rgba('#000000', 0.9));
          g.addColorStop(0.35, rgba('#000000', 0.45));
          g.addColorStop(1, rgba('#000000', 0));
          m.fillStyle = g;
          m.fillRect(-40, SURF + 2, W + 80, 170);
        };
        tex(ctx, 'caustics', fade, { x: -40, y: SURF + 2, w: W + 80, h: 170 }, { blend: 'source-over', alpha: i ? 0.22 : 0.3, tint: i ? '#5ab8f0' : '#9ae4ff', scale: i ? 170 : 230, rot: i ? 0.5 : -0.2, offset: [r() * 200, r() * 200] });
      },
    })),
    {
      // where it broke the surface: the sea heaped round its throat in a foaming collar, drops thrown up (a sprite: it
      // swells with the lunge)
      id: 'splash',
      depth: 0.42,
      motion: 'sprite',
      box: { x: -24, y: MOUTH.y - 20, w: W + 48, h: SURF - MOUTH.y + 40 },
      draw(ctx, r) {
        glowAt(ctx, HC.x, SURF, 180, '#8ad0ff', 0.18, 0.4);
        collar(ctx, r);
      },
    },
    {
      // Toe-Sock Tina, dangling down over the water, snatching her toes up (a sprite)
      id: 'tina',
      depth: 0.3,
      motion: 'sprite',
      box: { x: TINA.x - 130, y: -24, w: 290, h: TINA.y + 50 },
      draw(ctx) {
        footIn(ctx, 'tina', { ...STANCES.flinch, tilt: 0.12, lift: 10 }, TINA.x, TINA.y, TINA.w, (c) => {
          // the sea's blue light from under her, her far side and her ankle in shadow, the lamp's light on her near side
          warmSide(c, TINA.x - 30, TINA.y, 120, 60, '#a8dcff', 0.5);
          warmSide(c, TINA.x + 70, TINA.y - 90, 90, 150, '#06060e', 0.55);
          warmSide(c, TINA.x, TINA.y - 190, 110, 90, '#06060e', 0.45);
          warmSide(c, TINA.x - 60, TINA.y - 110, 60, 80, '#fff2d8', 0.22);
        }, { leg: 240, rim: { from: [-0.4, 1], col: '#c8ecff', a: 0.8, w: 6 } });
        jolt(ctx, TINA.x + 92, TINA.y - 100, 20, -0.2, 3, '#e0f4ff');
        sweatDrop(ctx, TINA.x + 80, TINA.y - 140, 5, -0.6);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.03, '#d0e8ff', 0.06, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.55, '#04060a', 0.45),
};

/** Seconds a lunge takes. */
const PERIOD = 3.4;
const ease = (u: number) => u * u * (3 - 2 * u);

/** Spray thrown off at each lunge, falling under gravity: drops of every size, lit on top. */
function sprayLive(): LiveFx & { burst(n: number): void } {
  let ps: { x: number; y: number; vx: number; vy: number; s: number; life: number; age: number }[] = [];
  return {
    burst(n) {
      for (let i = 0; i < n; i++) {
        const a = -Math.PI * (0.12 + crand() * 0.76);
        const v = 120 + crand() * 220;
        ps.push({ x: HC.x - 150 + crand() * 300, y: SURF - 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: 1.4 + crand() * 3.2, life: 0.9 + crand() * 0.6, age: 0 });
      }
    },
    update(dt) {
      for (const p of ps) {
        p.age += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 520 * dt;
      }
      if (ps.some((p) => p.age > p.life || p.y > SURF + 30)) ps = ps.filter((p) => p.age <= p.life && p.y <= SURF + 30);
    },
    draw(ctx) {
      for (const p of ps) {
        const a = Math.min(1, (p.life - p.age) * 3);
        const ang = Math.atan2(p.vy, p.vx);
        ctx.fillStyle = rgba('#cfeeff', 0.75 * a);
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.s * 1.4, p.s, ang, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = rgba('#ffffff', 0.9 * a);
        ctx.beginPath();
        ctx.arc(p.x - p.s * 0.3, p.y - p.s * 0.3, p.s * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
    },
  };
}

/** Rings spreading on the surface from where it broke through. */
function ringsLive(): LiveFx & { start(): void } {
  const rings: number[] = [];
  return {
    start() {
      rings.push(0);
    },
    update(dt) {
      for (let i = 0; i < rings.length; i++) rings[i] += dt;
      while (rings.length && rings[0] > 2.4) rings.shift();
    },
    draw(ctx) {
      for (const t of rings) {
        const rx = 190 + t * 110;
        ctx.strokeStyle = rgba('#e8f8ff', 0.45 * (1 - t / 2.4));
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(HC.x, SURF + 2, rx, rx * 0.06, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    },
  };
}

/** The card's loop (s): four lunges; every motion in it comes round exactly (seamless). */
const LOOP = 13.6;
const w = (rate: number) => loopRate(LOOP, rate);

registerCardScene(APEX_CARD, (k) => {
  const sh = k.sprite('shark');
  const jw = k.sprite('jaw');
  const up = k.sprite('upper');
  const sp = k.sprite('splash');
  const ti = k.sprite('tina');
  const ca = k.sprite('caustA');
  const cb = k.sprite('caustB');
  // (the shark turns a little round a point deep in its body; its jaws ride with it)
  const PIV: [number, number] = [HC.x, SURF + 160];
  sh.pivot = PIV;
  up.pivot = PIV;
  jw.pivot = PIV;
  sp.pivot = [HC.x, SURF];
  ti.pivot = [TINA.x, -24];
  const spray = sprayLive();
  const rings = ringsLive();
  const fx = liveAll(spray, rings, motesLive({ box: { x: 0, y: SURF + 20, w: W, h: H - SURF - 20 }, n: 24, v: [14, 30], size: 2, col: '#d8f4ff', a: 0.6 }));
  let last = 0;
  let drive = 0;
  // Tina's leg: a damped spring on the lift, so she overshoots and settles after the snatch (follow-through)
  let legY = 0;
  let legV = 0;
  // the jaw: a stiff spring towards its gape, so it snaps and shudders
  let gape = 0;
  let gapeV = 0;
  return {
    loop: LOOP,
    update(dt, t) {
      fx.update(dt, k.calm);
      if (k.calm) return;
      const st = Math.min(dt, 0.05);
      // the caustics drift apart and back, at their own speeds (a loop of the light on everything under the surface)
      ca.x = Math.sin(t * w(0.42)) * 16;
      ca.y = Math.cos(t * w(0.31)) * 5;
      cb.x = Math.sin(t * w(0.29) + 2) * -20;
      cb.y = Math.sin(t * w(0.37) + 1) * 6;
      ca.alpha = 0.85 + Math.sin(t * w(1.7)) * 0.15;
      cb.alpha = 0.8 + Math.sin(t * w(1.3) + 1) * 0.2;
      const u = (t % PERIOD) / PERIOD;
      // the lunge: sink back and gather (0–0.3), drive up fast (0.3–0.42), hold and snap (to 0.55), settle back with
      // an overshoot (to 1)
      if (u < 0.3) drive = -ease(u / 0.3) * 0.4;
      else if (u < 0.42) drive = -0.4 + ease((u - 0.3) / 0.12) * 1.4;
      else if (u < 0.55) drive = 1;
      else {
        const v = (u - 0.55) / 0.45;
        drive = 1 - ease(v) + Math.sin(v * Math.PI * 2) * 0.12 * (1 - v);
      }
      const rot = Math.sin(t * w(0.8)) * 0.012 + drive * 0.02;
      const dy = -drive * 56;
      for (const s of [sh, up, jw]) {
        s.rotation = rot;
        s.y = dy;
        s.x = drive * 6;
      }
      // the jaw: dropping wide as it drives, snapping half shut at the top, on a stiff spring
      const snap = u > 0.42 && u < 0.55 ? Math.sin(((u - 0.42) / 0.13) * Math.PI) : 0;
      const aim = Math.max(0, drive) * 24 - snap * 28 + Math.min(0, drive) * 6;
      gapeV += ((aim - gape) * 260 - gapeV * 16) * st;
      gape += gapeV * st;
      jw.y = dy + gape;
      jw.scaleY = 1 + gape * 0.004;
      // the splash swells as it drives up
      sp.scaleY = 0.82 + Math.max(0, drive) * 0.45;
      sp.scaleX = 0.95 + Math.max(0, drive) * 0.09;
      sp.alpha = 0.75 + Math.max(0, drive) * 0.25;
      // Tina snatches her foot up as it comes, then swings back down after it
      const lift = u > 0.32 ? Math.max(0, Math.sin(Math.min(1, (u - 0.32) / 0.5) * Math.PI)) : 0;
      // (she yanks it up; the spring carries it past and lets it down with a bounce)
      const la = -lift * 46;
      legV += ((la - legY) * 90 - legV * 9) * st;
      legY += legV * st;
      ti.y = legY;
      ti.rotation = legY * 0.0024 + Math.sin(t * w(1.3)) * 0.012;
      // a burst of spray and a ring at the moment it drives
      if (last < 0.3 && u >= 0.3) {
        spray.burst(44);
        rings.start();
      }
      last = u;
    },
    draw(ctx, t) {
      // the splash's light in the air over the tank, swelling with the drive
      glowFast(ctx, HC.x, SURF - 20, 180, '#8ad0ff', 0.05 + Math.max(0, drive) * 0.08);
      fx.draw(ctx, t);
    },
  };
});
