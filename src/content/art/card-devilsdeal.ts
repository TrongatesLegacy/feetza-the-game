// Devil's Deal's card (Legendary: full art, layered, tilting). Close up in the Devil's parlour (cardParlour.ts), lit
// from below by the fire: the Devil himself, horns curling up off his brow, slicked hair, a pointed beard, his face
// carved by the underlight (the undersides of his cheekbones, nose and brow lit orange, his eyes burning gold in deep
// sockets), grinning, in a velvet coat with a red cravat; the contract he offers hangs in the air beside him, "×2" at
// its head, the quill's signature still burning; and what it costs steps in on his other side, Magma Toes poised to
// stomp, wrapped in his red, tougher and quicker for the bargain (double damage; the feet have more health and move
// faster). Composed for the card's clear band (between its chips and its text): his horns, his face and the contract
// in it, his coat and the fire running down behind the text. Textured (texture.ts): his skin's pores wrapped round
// his head and lit as bumps by the fire below, the coat's wool twill with its folds and velvet lapels, the horns'
// ridged stone, the contract's parchment fibre. Far to near: the wall (depth 1), the Devil (a sprite: he breathes), his eyes (a sprite of light: they
// blink and burn), Magma Toes (depth 0.3), the contract and the quill (a sprite: it floats), the hellfire at the foot
// of the card (depth 0.1).
//
// Motion: the fire flickers, and its light flickers up over him (a glow from below that swells and dips); he breathes
// slowly, his head tilting into the deal; every few seconds his eyes narrow and flare; the contract floats and sways
// on the heat, its signature pulsing; embers rise through it all.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, fireLive, liveAll, twinkles, loopRate } from '../../art/scene/cardLive';
import { fireSheet } from '../../art/scene/fx';
import { type Box, type PathFn, type R, SPLIT, glowAt, glowFast, rim, solid, within } from '../../art/scene/kit';
import { type Form, sculpt } from '../../art/scene/sculpt';
import { STANCES } from '../../art/style/figure';
import { bump, texture as tex } from '../../art/scene/texture';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, jolt } from './cardBits';
import { H, W, contract, parlour, quill } from './cardParlour';
import { warmSide } from './cardShop';
import { cardCache } from '../../art/scene/cardCache';

const C = cardCache('devilsdeal');

/** The Devil, drawn in his own units (his face's middle at 0, 0, the face about 100 across), at DEVIL, K times big. */
const DEVIL = { x: 282, y: 180 };
const K = 1.45;
const DEAL = { x: 104, y: 178, w: 118, h: 150, rot: -0.12 };
const LAVA = { x: 462, y: 250, w: 140 };
const RED = '#ff3a1a';
const FIRE = '#ff8a3a';
const SKIN = '#3a0a0e';
/** The head's and the coat's carving: card units a metre, and how far above the frame's origin his face's middle is. */
const HEAD_K = 651;
const HEAD_V0 = 0.23;

const ear = (sd: 1 | -1): PathFn => (c) => {
  c.beginPath();
  c.moveTo(sd * 44, -18);
  c.bezierCurveTo(sd * 60, -26, sd * 70, -40, sd * 76, -52);
  c.bezierCurveTo(sd * 70, -28, sd * 62, -6, sd * 44, 8);
  c.closePath();
};
const horn = (sd: 1 | -1): PathFn => (c) => {
  c.beginPath();
  c.moveTo(sd * 40, -50);
  c.bezierCurveTo(sd * 76, -62, sd * 94, -92, sd * 86, -130);
  c.bezierCurveTo(sd * 82, -104, sd * 64, -84, sd * 26, -62);
  c.closePath();
};
/** The underlight: the fire below him, warm on everything's lower side, falling off upwards. */
function underlight(ctx: Ctx, y0: number, y1: number, a: number): void {
  const g = ctx.createLinearGradient(0, y1, 0, y0);
  g.addColorStop(0, rgba(FIRE, a));
  g.addColorStop(0.55, rgba(FIRE, a * 0.25));
  g.addColorStop(1, rgba('#1a0204', a * 0.9));
  ctx.fillStyle = g;
  ctx.fillRect(-220, y0, 440, y1 - y0);
}

/** His head as one carved form (sculpt.ts), in card units: the skull and the long jaw, the cheekbones and a hooked
 *  nose, a brow ridge over deep sockets, a cut for the grin, a pointed chin, the slicked hair; lit from below by the
 *  fire (a point under his chin, warm and strong), a cold rim off the top left behind him, a dim red ambient. Made once
 *  (the eyes and the grin are drawn over it). */
const carvedHead = C.slot<{ canvas: HTMLCanvasElement; box: Box }>();
function head(): { canvas: HTMLCanvasElement; box: Box } {
  if (carvedHead.v) return carvedHead.v;
  // (metres: the head about 0.21 across; k card units a metre, so the sockets land where the eyes are drawn: ±19 devil units × K)
  const k = HEAD_K;
  const v0 = HEAD_V0;
  const forms: Form[] = [
    { a: [0, 0.3], r: 0.1, ry: 0.088, w: -0.012 },
    { a: [0, 0.235], r: 0.094, ry: 0.1, w: 0, blend: 0.03 },
    { a: [0, 0.14], r: 0.068, ry: 0.062, w: 0.012, blend: 0.035 },
    { a: [0, 0.088], r: 0.028, ry: 0.026, w: 0.052, blend: 0.025, prof: 0.6 },
    { a: [-0.058, 0.212], r: 0.03, ry: 0.021, w: 0.048, blend: 0.025 },
    { a: [0.058, 0.212], r: 0.03, ry: 0.021, w: 0.048, blend: 0.025 },
    { a: [-0.074, 0.281], b: [0.074, 0.281], r: 0.017, w: 0.066, blend: 0.02 },
    { a: [0, 0.272], b: [0, 0.196], r: 0.01, r1: 0.019, w: 0.082, w1: 0.106, blend: 0.016 },
    { a: [-0.042, 0.257], r: 0.026, ry: 0.016, w: 0.074, cut: 0.024 },
    { a: [0.042, 0.257], r: 0.026, ry: 0.016, w: 0.074, cut: 0.024 },
    { a: [0, 0.146], r: 0.046, ry: 0.009, w: 0.078, cut: 0.012 },
    { a: [0, 0.335], r: 0.103, ry: 0.066, w: 0.004, mat: 'hair', blend: 0.012 },
  ];
  const ox = DEVIL.x;
  const oy = DEVIL.y + v0 * k;
  carvedHead.v = sculpt(forms, {
    k,
    x: ox,
    y: oy,
    lamps: [
      { at: [ox + 20, oy + 40, 160], col: [1.25, 0.56, 0.26], reach: 300, wrap: 0.2 },
      { dir: [-0.7, -0.6, -0.35], col: [0.34, 0.22, 0.5], wrap: 0.05 },
      { dir: [0.2, 0.9, 0.5], col: [0.3, 0.08, 0.04], wrap: 0.4 },
    ],
    ambient: [0.05, 0.012, 0.02],
    stone: [0.5, 0.13, 0.12],
    seed: 41,
    ink: 0.6,
    ao: 1.1,
    grain: 0.15,
    pits: 0,
    sheen: 0.18,
  });
  return carvedHead.v;
}

/** His coat, shirt and neck, carved (sculpt.ts) in card units in the head's frame (metres, v up from the frame's
 *  origin under his chin) and lit as his head is: the fire far below (a point under the card) and its light thrown up
 *  off the floor in front of him, a cold rim off the top left behind him, Magma Toes' glow low on his left (raking
 *  across the folds, so they stand out), the room's dim red. The coat: shoulders sloping off the collar into the upper
 *  arms with a seam along each, the chest swelling between them, deep folds dragging up from the buttoned waist and
 *  running down the sleeves, a crease down from each armpit where sleeve meets body; its V cut open on the shirt; the
 *  lapels raised over its edges (velvet, a shade darker). Made once. */
interface Carved {
  canvas: HTMLCanvasElement;
  box: Box;
}
const carvedCoat = C.slot<{ neck: Carved; shirt: Carved; coat: Carved; lapels: Carved }>();
type L3 = [number, number, number];
function coatLamps(ox: number, oy: number) {
  return [
    // the fire below the card, and its light thrown up off the floor in front of him
    { at: [ox + 30, H + 90, 260] as L3, col: [1.5, 0.62, 0.26] as L3, reach: 430, wrap: 0.25 },
    { at: [ox - 40, oy + 60, 200] as L3, col: [0.55, 0.22, 0.1] as L3, reach: 260, wrap: 0.3 },
    // the cold rim off the top left, behind him
    { dir: [-0.7, -0.6, -0.3] as L3, col: [0.62, 0.36, 0.9] as L3, wrap: 0 },
    // Magma Toes' glow off to his left (our right), low and raking: it rakes across the folds, so they stand out
    { at: [LAVA.x + 40, LAVA.y + 40, 60] as L3, col: [1.1, 0.42, 0.14] as L3, reach: 300, wrap: 0 },
  ];
}
function coatParts(): NonNullable<typeof carvedCoat.v> {
  if (carvedCoat.v) return carvedCoat.v;
  const k = HEAD_K;
  const ox = DEVIL.x;
  const oy = DEVIL.y + HEAD_V0 * k;
  const base = { k, x: ox, y: oy, lamps: coatLamps(ox, oy), seed: 43, ink: 0.55, ao: 1.2, pits: 0 };
  const neck = sculpt(
    [
      { a: [0, 0.16], b: [0, 0.02], r: 0.046, r1: 0.05, w: -0.02 },
      // (the cords of the neck either side, and the throat between)
      { a: [-0.028, 0.14], b: [-0.012, 0.04], r: 0.012, w: 0.012, blend: 0.02 },
      { a: [0.028, 0.14], b: [0.012, 0.04], r: 0.012, w: 0.012, blend: 0.02 },
    ],
    { ...base, ambient: [0.04, 0.01, 0.015], stone: [0.42, 0.1, 0.1], grain: 0.15, sheen: 0.1 },
  );
  const shirt = sculpt(
    [
      { a: [0, -0.06], r: 0.1, ry: 0.24, w: 0.02, rz: 0.05, mat: 'cloth', folds: { src: [0, 0.1], n: 2.4, amp: 0.004, seed: 3 } },
      // the collar's wings either side of the knot
      { a: [-0.045, 0.065], b: [-0.075, 0.02], r: 0.022, r1: 0.012, w: 0.07, rz: 0.01, blend: 0.006, mat: 'cloth' },
      { a: [0.045, 0.065], b: [0.075, 0.02], r: 0.022, r1: 0.012, w: 0.07, rz: 0.01, blend: 0.006, mat: 'cloth' },
    ],
    { ...base, ambient: [0.03, 0.02, 0.025], stone: [0.16, 0.13, 0.14], grain: 0.4, sheen: 0.35 },
  );
  const coat = sculpt(
    [
      // the chest and the body under it
      { a: [0, -0.3], r: 0.27, ry: 0.38, w: 0, rz: 0.11, prof: 0.6, mat: 'cloth', folds: { src: [0, -0.4], n: 3.2, amp: 0.045, seed: 5 } },
      // the shoulders, sloping off the collar
      { a: [-0.06, 0.1], b: [-0.29, -0.03], r: 0.045, r1: 0.075, w: 0, blend: 0.06, mat: 'cloth' },
      { a: [0.06, 0.1], b: [0.29, -0.03], r: 0.045, r1: 0.075, w: 0, blend: 0.06, mat: 'cloth' },
      // the upper arms hanging, the sleeves' long folds running down them
      { a: [-0.31, -0.06], b: [-0.36, -0.56], r: 0.08, r1: 0.088, w: -0.01, blend: 0.03, mat: 'cloth', folds: { src: [-0.2, 0.3], n: 4.5, amp: 0.032, seed: 11 } },
      { a: [0.31, -0.06], b: [0.36, -0.56], r: 0.08, r1: 0.088, w: -0.01, blend: 0.03, mat: 'cloth', folds: { src: [0.2, 0.3], n: 4.5, amp: 0.032, seed: 12 } },
      // where the sleeves meet the body: a deep crease down from each armpit
      { a: [-0.245, -0.1], b: [-0.275, -0.6], r: 0.016, cut: 0.03 },
      { a: [0.245, -0.1], b: [0.275, -0.6], r: 0.016, cut: 0.03 },
      // the shoulder seams, a slight ridge along the top of each shoulder
      { a: [-0.09, 0.105], b: [-0.27, 0.0], r: 0.008, w: 0.075, rz: 0.006, blend: 0.01, mat: 'cloth' },
      { a: [0.09, 0.105], b: [0.27, 0.0], r: 0.008, w: 0.075, rz: 0.006, blend: 0.01, mat: 'cloth' },
      // the collar standing up behind the neck
      { a: [-0.07, 0.08], b: [-0.05, 0.135], r: 0.022, w: 0, blend: 0.02, mat: 'cloth' },
      { a: [0.07, 0.08], b: [0.05, 0.135], r: 0.022, w: 0, blend: 0.02, mat: 'cloth' },
    ],
    { ...base, ao: 2.2, ambient: [0.03, 0.008, 0.014], stone: [0.34, 0.06, 0.085], grain: 0.35, sheen: 0.15, gloss: 7 },
  );
  // (the V cut open on the shirt: the coat's two fronts meet low on the chest)
  {
    const g = coat.canvas.getContext('2d')!;
    const vx = ox - coat.box.x;
    const vy = oy - coat.box.y;
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    g.moveTo(vx - 0.062 * k, vy - 0.1 * k);
    g.lineTo(vx + 0.062 * k, vy - 0.1 * k);
    g.lineTo(vx + 0.004 * k, vy + 0.3 * k);
    g.lineTo(vx - 0.004 * k, vy + 0.3 * k);
    g.closePath();
    g.fill();
    g.globalCompositeOperation = 'source-over';
  }
  // the lapels: rolled velvet, wide at the notch, narrowing to the button
  const lapelForms: Form[] = [];
  for (const sd of [-1, 1])
    lapelForms.push(
      { a: [sd * 0.06, 0.09], b: [sd * 0.008, -0.3], r: 0.03, r1: 0.008, w: 0.05, rz: 0.014, blend: 0.004, mat: 'cloth' },
      { a: [sd * 0.105, 0], b: [sd * 0.03, -0.18], r: 0.034, r1: 0.012, w: 0.05, rz: 0.012, blend: 0.03, mat: 'cloth' },
      // the peak, pointing up and out at the notch
      { a: [sd * 0.115, 0.035], r: 0.03, ry: 0.016, rot: sd * 0.55, w: 0.05, rz: 0.01, blend: 0.02, mat: 'cloth' },
    );
  const lapels = sculpt(lapelForms, { ...base, ambient: [0.03, 0.008, 0.016], stone: [0.2, 0.03, 0.05], grain: 0.2, sheen: 0.5 });
  carvedCoat.v = { neck, shirt, coat, lapels };
  return carvedCoat.v;
}

/** A carved piece drawn in the Devil's units (it was carved in the card's); its box in his units. */
function drawCarved(ctx: Ctx, c: Carved): Box {
  const b = { x: (c.box.x - DEVIL.x) / K, y: (c.box.y - DEVIL.y) / K, w: c.box.w / K, h: c.box.h / K };
  ctx.drawImage(c.canvas, b.x, b.y, b.w, b.h);
  return b;
}
const maskOf = (c: Carved, b: Box) => (m: Ctx) => m.drawImage(c.canvas, b.x, b.y, b.w, b.h);

/** His coat (his own units): the neck, the shirt and its cravat, the coat over them, the lapels; the wool's twill
 *  wrapped over the coat and lit as bumps by the fire below, the velvet's pile on the lapels, the satin edge of each
 *  lapel catching the fire. */
function coatPart(ctx: Ctx, r: R): void {
  const parts = coatParts();
  drawCarved(ctx, parts.neck);
  const sb = drawCarved(ctx, parts.shirt);
  tex(ctx, 'velvet', maskOf(parts.shirt, sb), sb, { alpha: 0.3, scale: 40, blend: 'soft-light' });
  // the cravat: red silk knotted at the throat, falling into the V, a sheen down its fold
  const cravat: PathFn = (c) => {
    c.beginPath();
    c.moveTo(-13, 58);
    c.quadraticCurveTo(0, 66, 13, 58);
    c.quadraticCurveTo(12, 72, 5, 77);
    c.quadraticCurveTo(13, 92, 8, 108);
    c.quadraticCurveTo(0, 114, -8, 108);
    c.quadraticCurveTo(-13, 92, -5, 77);
    c.quadraticCurveTo(-12, 74, -13, 58);
    c.closePath();
  };
  solid(ctx, cravat, { x: -14, y: 56, w: 28, h: 60 }, 'enamel', '#a01226', { line: 1.4, depth: 0, ink: '#1a0204' });
  within(ctx, cravat, () => {
    underlight(ctx, 56, 136, 0.5);
    ctx.strokeStyle = rgba('#ffc0a0', 0.35);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-2, 80);
    ctx.quadraticCurveTo(-4, 94, -2, 106);
    ctx.stroke();
    ctx.fillStyle = rgba('#2a0208', 0.5);
    ctx.fillRect(-14, 73, 28, 5);
  });
  const cb = drawCarved(ctx, parts.coat);
  const coatMask = maskOf(parts.coat, cb);
  // the wool: its twill over the whole coat, lit as bumps by the fire below
  tex(ctx, 'wool', coatMask, cb, { alpha: 0.28, scale: 70, offset: [r() * 100, r() * 100], blend: 'soft-light' });
  bump(ctx, 'wool', coatMask, cb, { alpha: 0.22, scale: 70, light: [0.1, 1], depth: 1 });
  const lb = drawCarved(ctx, parts.lapels);
  const lapelMask = maskOf(parts.lapels, lb);
  tex(ctx, 'velvet', lapelMask, lb, { alpha: 0.6, scale: 50 });
  bump(ctx, 'velvet', lapelMask, lb, { alpha: 0.3, scale: 50, light: [0, 1] });
  // the lapels' satin edges catching the fire
  ctx.save();
  ctx.lineCap = 'round';
  for (const sd of [-1, 1]) {
    ctx.strokeStyle = rgba('#ff9a6a', 0.5);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(sd * 8, 160);
    ctx.quadraticCurveTo(sd * 22, 110, sd * 34, 76);
    ctx.stroke();
  }
  ctx.restore();
}

/** His head (his own units): the ears, the face carved by the fire's light, the hair, the brows, the grin and its
 *  teeth, the beard, the horns. His eyes are their own sprite. */
function headPart(ctx: Ctx): void {
  // the ears behind the face
  for (const sd of [-1, 1] as const) {
    solid(ctx, ear(sd), { x: Math.min(sd * 44, sd * 76), y: -52, w: 32, h: 60 }, 'skin', SKIN, { line: 1.8, depth: 0, ink: '#1a0204' });
    within(ctx, ear(sd), () => underlight(ctx, -60, 10, 0.4));
  }
  // the head: one modelled form (sculpt.ts: a height field lit pixel by pixel), crimson skin lit from below by the
  // fire, a cold rim from behind; then the skin's pores over it, his brows and his grin
  const hd = head();
  const hx = (hd.box.x - DEVIL.x) / K;
  const hy = (hd.box.y - DEVIL.y) / K;
  ctx.drawImage(hd.canvas, hx, hy, hd.box.w / K, hd.box.h / K);
  const hb = { x: hx, y: hy, w: hd.box.w / K, h: hd.box.h / K };
  const skinMask = (m: Ctx) => m.drawImage(hd.canvas, hx, hy, hb.w, hb.h);
  tex(ctx, 'skin', skinMask, hb, { form: 'sphere', alpha: 0.4, scale: 60, blend: 'soft-light' });
  bump(ctx, 'skin', skinMask, hb, { alpha: 0.35, scale: 60, light: [0, 1], depth: 1, blend: 'soft-light' });
  // the brows: thick, arched up and out, wicked, lit on their undersides
  ctx.lineCap = 'round';
  for (const sd of [-1, 1]) {
    ctx.strokeStyle = rgba('#0a0204', 0.9);
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(sd * 6, -21);
    ctx.quadraticCurveTo(sd * 20, -26, sd * 38, -38);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ff8a4a', 0.35);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(sd * 7, -18.5);
    ctx.quadraticCurveTo(sd * 20, -23, sd * 37, -35);
    ctx.stroke();
  }
  // the grin: the mouth's dark, a row of teeth lit from below, the lower lip catching the fire
  const grin: PathFn = (c) => {
    c.beginPath();
    c.moveTo(-27, 36);
    c.quadraticCurveTo(0, 44, 27, 36);
    c.quadraticCurveTo(0, 58, -27, 36);
    c.closePath();
  };
  ctx.fillStyle = '#120104';
  grin(ctx);
  ctx.fill();
  within(ctx, grin, () => {
    for (let i = 0; i < 11; i++) {
      const x = -23 + i * 4.4;
      const g = ctx.createLinearGradient(0, 37, 0, 44);
      g.addColorStop(0, '#8a6a58');
      g.addColorStop(1, '#ffe6c8');
      ctx.fillStyle = g;
      ctx.fillRect(x, 37 + Math.abs(x) * 0.07, 3.6, 5.4 - Math.abs(x) * 0.09);
    }
    glowAt(ctx, 0, 56, 20, FIRE, 0.25, 0.5);
  });
  ctx.strokeStyle = rgba('#ffb080', 0.65);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-22, 44);
  ctx.quadraticCurveTo(0, 58, 22, 44);
  ctx.stroke();
  // the beard: a sharp black point off the chin, strands lit at their tips
  const beard: PathFn = (c) => {
    c.beginPath();
    c.moveTo(-14, 56);
    c.quadraticCurveTo(0, 64, 14, 56);
    c.quadraticCurveTo(10, 80, 0, 104);
    c.quadraticCurveTo(-10, 80, -14, 56);
    c.closePath();
  };
  solid(ctx, beard, { x: -14, y: 56, w: 28, h: 48 }, 'fur', '#140406', { line: 1.4, depth: 0, ink: '#000000' });
  within(ctx, beard, () => underlight(ctx, 56, 106, 0.45));
  // the horns: ridged, dark at the root to bone at the tips, the fire on their undersides, a cold rim along the top
  for (const sd of [-1, 1] as const) {
    const hb = { x: Math.min(sd * 26, sd * 94), y: -132, w: 70, h: 84 };
    solid(ctx, horn(sd), hb, 'stone', '#3a2420', { line: 1.8, depth: 0, ink: '#0a0204' });
    within(ctx, horn(sd), () => {
      const g = ctx.createLinearGradient(sd * 30, -56, sd * 86, -130);
      g.addColorStop(0, rgba('#0a0204', 0.5));
      g.addColorStop(1, rgba('#e8d4b0', 0.55));
      ctx.fillStyle = g;
      ctx.fillRect(hb.x, hb.y, hb.w, hb.h);
      // the ridges round it
      ctx.strokeStyle = rgba('#0a0204', 0.45);
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 9; i++) {
        const t = i / 9;
        const px = sd * (40 + 46 * t);
        const py = -52 - 70 * t * t;
        ctx.beginPath();
        ctx.arc(px, py, 12 - t * 8, sd > 0 ? 2.2 : -0.9, sd > 0 ? 4.6 : 1.4);
        ctx.stroke();
      }
      glowAt(ctx, sd * 50, -58, 22, FIRE, 0.4, 0.6);
      const all = (m: Ctx) => {
        horn(sd)(m);
        m.fill();
      };
      bump(ctx, 'stone', all, hb, { alpha: 0.45, scale: 60, light: [0, 1] });
    });
    rim(ctx, horn(sd), 0.4, 2.4, '#ffd0a0');
  }
}

/** The fire's sheet along the foot of the card (fx.ts fireSheet: the still paints it at phase 0, the live code burns
 *  it): a cluster of tall tongues each side, lower in the middle under his chest. */
const FIRE_SHEET = { x0: -30, x1: W + 30, y: H + 8, h: 200, n: 9, seed: 23, shape: (u: number) => 0.55 + 0.5 * Math.abs(u * 2 - 1) ** 1.3, cols: ['#a81a0c', '#ff6a1a', '#ffc85a'] as [string, string, string] };

/** The bed of coals along the foot of the card: lumps of ember lit from inside, the lava's crust over them, dark
 *  cracks between, the heat's glow lifting off them. */
function coals(ctx: Ctx, r: R): void {
  glowAt(ctx, W / 2, H + 20, 380, '#ff5a1a', 0.5, 0.3);
  const bed: [number, number, number][] = [];
  for (let i = 0; i < 46; i++) bed.push([-20 + r() * (W + 40), H - 16 + r() * 30, 10 + r() * 16]);
  bed.sort((a, b) => a[1] - b[1]);
  for (const [x, y, s] of bed) {
    // (a lump: its crust dark and cracked, its heart showing through the cracks, lit from below by the bed)
    const g = ctx.createRadialGradient(x, y + s * 0.2, 0, x, y, s);
    g.addColorStop(0, mix('#fff0a0', '#ffa02a', r()));
    g.addColorStop(0.45, '#e0480c');
    g.addColorStop(0.8, '#5a0e04');
    g.addColorStop(1, rgba('#2a0602', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * 0.62, (r() - 0.5) * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  const box = { x: -24, y: H - 40, w: W + 48, h: 64 };
  const m = (c: Ctx) => {
    const g = c.createLinearGradient(0, H - 40, 0, H - 10);
    g.addColorStop(0, rgba('#000000', 0));
    g.addColorStop(1, rgba('#000000', 1));
    c.fillStyle = g;
    c.fillRect(box.x, box.y, box.w, box.h);
  };
  const off: [number, number] = [r() * 200, r() * 200];
  tex(ctx, 'lava', m, box, { map: 'c', alpha: 0.75, scale: 140, blend: 'multiply', offset: off });
  tex(ctx, 'lava', m, box, { map: 'c', alpha: 0.35, scale: 140, blend: 'lighter', offset: off });
}

/** His eyes: gold fire in the sockets, `open` how wide (0 shut … 1). */
function eyes(ctx: Ctx, open: number): void {
  for (const sd of [-1, 1]) {
    const ex = sd * 19;
    const ey = -13;
    glowAt(ctx, ex, ey, 20, '#ff5a1a', 0.55 * open);
    ctx.fillStyle = rgba('#ffcf3a', 0.95);
    ctx.beginPath();
    ctx.moveTo(ex - sd * 10, ey - 2);
    ctx.quadraticCurveTo(ex, ey - 6 * open, ex + sd * 9, ey + 2);
    ctx.quadraticCurveTo(ex, ey + 4 * open, ex - sd * 10, ey - 2);
    ctx.fill();
    ctx.fillStyle = rgba('#1a0204', 0.9);
    ctx.beginPath();
    ctx.ellipse(ex, ey - 0.5, 1.4, 3.6 * open, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Where his head turns on his neck (card units). */
const NECK: [number, number] = [DEVIL.x, 292];
/** How far his eyes sit above the neck's pivot (card units: their line, -13 devil units, through K; negative is up). */
const EYE_RISE = DEVIL.y + -13 * K - NECK[1];
/** The box his head and horns fill (card units). */
const HEAD_BOX = { x: DEVIL.x - 150, y: -16, w: 300, h: 350 };

/** He drawn in his own units at his place in the card. */
function atDevil(ctx: Ctx, paint: () => void): void {
  ctx.save();
  ctx.translate(DEVIL.x, DEVIL.y);
  ctx.scale(K, K);
  paint();
  ctx.restore();
}

export const DEVILS_DEAL_CARD: CardSceneSpec = {
  id: 'devilsdeal',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 270, y: 182, r: 98 },
  textures: ['skin', 'wool', 'velvet', 'paper', 'stone', 'lava'],
  // (a sprite of the fire's light on him, for his face and coat to flicker with the flames: about 0.5 MB)
  budget: 6 * 1048576,
  layers: [
    {
      // the parlour's wall in the dark, the fire's glow climbing it from below
      id: 'wall',
      depth: 1,
      draw(ctx, r) {
        parlour(ctx, r, { lit: [DEVIL.x, 330], glow: '#ff5a2a', glowA: 0.3, rail: null });
        glowAt(ctx, W / 2, H + 60, 460, RED, 0.45, 0.6);
        // (the fire's glow on the wall behind his shoulders: his silhouette stands off it)
        glowAt(ctx, DEVIL.x, DEVIL.y + 150, 280, '#ff5a2a', 0.35, 0.55);
      },
    },
    {
      // his coat (a sprite: it breathes, and follows his head's turn a beat behind)
      id: 'coat',
      depth: 0.72,
      motion: 'sprite',
      box: { x: -24, y: 200, w: W + 48, h: H + 24 - 200 },
      draw(ctx, r) {
        atDevil(ctx, () => coatPart(ctx, r));
      },
    },
    {
      // his head and horns (a sprite: it turns into the deal on his neck)
      id: 'head',
      depth: 0.7,
      motion: 'sprite',
      box: HEAD_BOX,
      draw(ctx) {
        atDevil(ctx, () => headPart(ctx));
      },
    },
    {
      // his eyes (a sprite of light: they burn, narrow and flare)
      id: 'eyes',
      // (the head's depth: on a tilt they stay in their sockets)
      depth: 0.7,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: DEVIL.x - 70, y: DEVIL.y - 70, w: 140, h: 80 },
      draw(ctx) {
        atDevil(ctx, () => eyes(ctx, 1));
      },
    },
    {
      // the fire's light on him, from below (a sprite of light only the live card shows: it flickers with the flames)
      id: 'firelight',
      depth: 0.69,
      motion: 'sprite',
      liveOnly: true,
      blend: 'lighter',
      box: { x: DEVIL.x - 180, y: 150, w: 360, h: 360 },
      draw(ctx) {
        // (his head and his coat's shape, lit from below: strongest on his chest and under his chin, fading out
        // before the box's edges)
        const c = coatParts();
        // (not his head: it turns on its own; its carving is lit by the fire already)
        for (const p of [c.coat, c.lapels, c.shirt, c.neck]) ctx.drawImage(p.canvas, p.box.x, p.box.y);
        ctx.globalCompositeOperation = 'source-in';
        const g = ctx.createRadialGradient(DEVIL.x, 330, 0, DEVIL.x, 330, 178);
        g.addColorStop(0, rgba('#ff7a2a', 0.5));
        g.addColorStop(0.55, rgba('#ff5a1a', 0.28));
        g.addColorStop(1, rgba('#c8300a', 0));
        ctx.fillStyle = g;
        ctx.fillRect(DEVIL.x - 180, 150, 360, 360);
      },
    },
    {
      // Magma Toes, made tougher and quicker by the deal: poised to stomp, wrapped in the Devil's red
      id: 'lava',
      depth: 0.3,
      box: { x: LAVA.x - 140, y: -24, w: 290, h: LAVA.y + 40 },
      draw(ctx) {
        footIn(ctx, 'lava', { ...STANCES.poised, lift: 10, tilt: -0.08 }, LAVA.x, LAVA.y, LAVA.w, (c) => {
          warmSide(c, LAVA.x - 60, LAVA.y - 20, 110, 90, '#ffb070', 0.5);
          warmSide(c, LAVA.x + 70, LAVA.y - 120, 80, 140, '#120206', 0.4);
        }, { leg: 300, rim: { from: [-0.4, 1], col: '#ffa060', a: 0.85, w: 6 }, glow: { col: RED, a: 0.55, r: 18 } });
        jolt(ctx, LAVA.x + 86, LAVA.y - 140, 20, -0.15, 3, '#ff9a6a');
      },
    },
    {
      // the contract hanging in the air beside him, just signed, and the quill (a sprite: it floats on the heat)
      id: 'deal',
      depth: 0.2,
      motion: 'sprite',
      box: { x: DEAL.x - 110, y: DEAL.y - 120, w: 240, h: 250 },
      draw(ctx, r) {
        glowAt(ctx, DEAL.x, DEAL.y, 120, '#ffb060', 0.25);
        contract(ctx, r, DEAL.x, DEAL.y, DEAL.w, DEAL.h, DEAL.rot, { title: '×2', burn: 1, sig: '#ff4a1a' });
        quill(ctx, DEAL.x + 6, DEAL.y + 56, 100, -1.15, '#1a1014', RED);
      },
    },
    {
      // the bed of coals at the foot of the card
      id: 'coals',
      depth: 0.1,
      box: { x: -24, y: H - 130, w: W + 48, h: 154 },
      draw(ctx, r) {
        coals(ctx, r);
      },
    },
    {
      // the flames over them, as the still shows them (a sprite of light: the live card burns its own over the coals)
      id: 'flames',
      depth: 0.1,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: -24, y: H - 268, w: W + 48, h: 292 },
      draw(ctx) {
        ctx.filter = 'blur(3px)';
        fireSheet(ctx, FIRE_SHEET.x0, FIRE_SHEET.x1, FIRE_SHEET.y, FIRE_SHEET.h, 0, FIRE_SHEET);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.03, '#ffb090', 0.1, { ...SPLIT, cool: mix(SPLIT.cool, '#5a1a3a', 0.5) }),
  shade: cardVignette({ frame: 'full' }, 0.55, '#08020a', 0.45),
};

/** Seconds between his eyes narrowing and flaring. */
const BLINK = 4.2;
/** Seconds a breath takes. */
const BREATH = 6.3;

/** The card's loop (s): six blinks, four breaths, seven loops of the fire; every motion in it comes round exactly (seamless). */
const LOOP = 25.2;
const w = (rate: number) => loopRate(LOOP, rate);

registerCardScene(DEVILS_DEAL_CARD, (k) => {
  const coat = k.sprite('coat');
  const hd = k.sprite('head');
  const ey = k.sprite('eyes');
  const light = k.sprite('firelight');
  const deal = k.sprite('deal');
  const still = k.sprite('flames');
  coat.pivot = [DEVIL.x, H];
  hd.pivot = NECK;
  ey.pivot = NECK;
  light.pivot = [DEVIL.x, H];
  deal.pivot = [DEAL.x, DEAL.y - 60];
  let flick = 0;
  const fire = fireLive({ ...FIRE_SHEET, period: 3.6, res: 0.3, gain: () => 0.92 + flick * 0.12 });
  const fx = liveAll(
    embersLive({ x: W / 2, y: H - 20, w: W, h: 420, n: 26, wind: 6 }),
    embersLive({ x: LAVA.x, y: LAVA.y - 40, w: 120, h: 220, n: 10, col: RED }),
    twinkles({ x: DEAL.x - 20, y: DEAL.y + 56, rx: 50, ry: 12, every: [0.25, 0.5], size: [3, 6], col: '#ffd0a0' }),
  );
  // the contract on a spring: the heat lifts it, it overshoots and settles
  let dealY = 0;
  let dealV = 0;
  return {
    loop: LOOP,
    update(dt, t) {
      fx.update(dt, k.calm);
      // the fire's flicker (a few sines at odd rates, never the same beat twice), and a slow gust under it
      flick = Math.sin(t * w(7.3)) * 0.4 + Math.sin(t * w(11.9) + 1.3) * 0.3 + Math.sin(t * w(2.1)) * 0.3;
      if (k.calm) return;
      still.visible = false;
      // the fire's light on him rises and falls with the flames
      light.alpha = 0.55 + flick * 0.4;
      // his breath: the coat swells from the foot of the card (in slow, out slower), the head riding up on it a
      // moment later
      const ph = ((t % BREATH) / BREATH) * Math.PI * 2;
      const b = Math.sin(ph) + Math.sin(ph * 2) * 0.18;
      const bLag = Math.sin(ph - 0.35) + Math.sin(ph * 2 - 0.7) * 0.18;
      coat.scaleY = 1 + b * 0.02;
      coat.scaleX = 1 + b * 0.007;
      // his head leads: it tilts into the deal and back, slow and eased; the coat's shoulders follow it a beat later,
      // less
      const turn = Math.sin(t * w(0.42)) * 0.85 + Math.sin(t * w(0.17) + 1) * 0.15;
      const turnLag = Math.sin(t * w(0.42) - 0.7) * 0.85 + Math.sin(t * w(0.17) + 0.3) * 0.15;
      hd.rotation = -0.085 * turn;
      hd.x = -6 * turn;
      hd.y = -(H - NECK[1]) * 0.02 * bLag;
      coat.rotation = -0.022 * turnLag;
      light.rotation = coat.rotation;
      light.scaleY = coat.scaleY;
      // the eyes: steady, then a narrowing (eased in), a flare, back
      const u = (t % BLINK) / BLINK;
      const narrow = u > 0.82 ? Math.sin(((u - 0.82) / 0.18) * Math.PI) : 0;
      ey.alpha = 0.85 - narrow * 0.6 + Math.max(0, flick) * 0.12 + (u > 0.95 ? 0.3 : 0);
      ey.scaleY = 1 - narrow * 0.5;
      // they ride the head (its turn on the neck), but narrow about their own line, not the neck's: the squash
      // about the pivot would slide them down his face, so they're carried back up along the head's turned axis
      ey.rotation = hd.rotation;
      const back = EYE_RISE * (1 - ey.scaleY);
      ey.x = hd.x - Math.sin(ey.rotation) * back;
      ey.y = hd.y + Math.cos(ey.rotation) * back;
      // the contract: lifted on the heat's gusts, on a spring (it overshoots and settles), swaying
      const aim = Math.sin(t * w(1.1)) * 8 + Math.sin(t * w(0.37)) * 5 - Math.max(0, flick) * 3;
      const st = Math.min(dt, 0.05);
      dealV += ((aim - dealY) * 30 - dealV * 4) * st;
      dealY += dealV * st;
      deal.y = dealY;
      deal.rotation = Math.sin(t * w(0.7)) * 0.05 + dealV * 0.003;
    },
    draw(ctx, t) {
      if (!k.calm) fire.draw(ctx, t);
      // the fire's light flickering up the wall
      glowFast(ctx, W / 2, H - 40, 420, '#ff6a2a', 0.08 + (k.calm ? 0 : flick) * 0.04);
      fx.draw(ctx, t);
    },
  };
});
