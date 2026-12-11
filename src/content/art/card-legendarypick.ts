// Legendary Pick's card (Legendary: full art, layered, tilting): inside the riffle (run 13's concept gate, LP2). We're
// tiny, down among a deck of giant cards being riffle-shuffled: the two halves of the deck arch up on either side of us
// and over, red backs tooled in gold, and cards peel off their tips where they meet high overhead in a dazzle of light
// and fall, flipping, interleaving into the pile, big ones tumbling past right in front of us out of focus. Barefoot Bob
// stands braced on the bottom card. Three cards turn face out of the cascade and snap into a fan round him, each a
// Legendary's face (a crown, a flame, a dragon); he reaches up and plucks one with his toes (pick one of three); the
// shuffle takes the other two back; his card shines and is gone into the run. Far to near: the room's dark (depth 1),
// the arch of the two halves (0.7), the pile (0.55), the cascade, the fan, Bob and his card, the cards falling in front
// of us (the top drawing).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { type R, SPLIT, glowAt, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { twinkle } from '../../art/scene/treasure';
import { ribbon } from '../../art/scene/warp';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('picklegendary');

const W = 560;
const H = 600;
const LOOP = 7;
const TAU = Math.PI * 2;
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Ease out with a little overshoot (a card snapping into place). */
const back = (x: number) => {
  const t = sat(x) - 1;
  return 1 + t * t * (2.6 * t + 1.6);
};

/** Where the halves meet overhead (the cards peel off there), Bob on the bottom card, the pile's top. */
const APEX = { x: 282, y: 46 };
const FOOT_ID = 'bob';
const BOB = { x: 296, y: 300, w: 104 };
const PILE = 304;
/** A card's size in the fan. */
const CW = 92;
const CH = 128;

// ——— the beats (seconds into the 7 s loop) ———
const T = { fan0: 1.5, fan1: 2.0, pluck0: 2.9, pluck1: 3.5, away0: 4.2, away1: 4.9, gone0: 5.9, gone1: 6.6 };

// ——— the cards ———

const RED = '#8e1a22';
const RED_DK = '#4a0a12';
const GOLD = '#e8b84a';
const CREAM = '#f6ecd4';

/** A card's back at w × h (painted into x at 0,0): deep red, a gold frame, a lattice of gold diamonds, a medallion. */
function paintBack(x: Ctx, w: number, h: number): void {
  const rr = Math.min(w, h) * 0.07;
  x.save();
  x.beginPath();
  x.roundRect(0, 0, w, h, rr);
  x.clip();
  const g = x.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#b02a30');
  g.addColorStop(0.5, RED);
  g.addColorStop(1, '#5a0e16');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
  // the lattice
  const s = w / 7;
  x.strokeStyle = rgba(GOLD, 0.45);
  x.lineWidth = Math.max(0.6, w * 0.012);
  x.beginPath();
  for (let i = -10; i < 20; i++) {
    x.moveTo(i * s, 0);
    x.lineTo(i * s + h, h);
    x.moveTo(i * s + h, 0);
    x.lineTo(i * s, h);
  }
  x.stroke();
  // the frame
  x.strokeStyle = GOLD;
  x.lineWidth = Math.max(1, w * 0.035);
  x.strokeRect(w * 0.07, w * 0.07, w - w * 0.14, h - w * 0.14);
  x.lineWidth = Math.max(0.5, w * 0.012);
  x.strokeRect(w * 0.12, w * 0.12, w - w * 0.24, h - w * 0.24);
  // the medallion: a gold ring with a star
  x.fillStyle = RED_DK;
  x.beginPath();
  x.ellipse(w / 2, h / 2, w * 0.2, w * 0.2, 0, 0, TAU);
  x.fill();
  x.strokeStyle = GOLD;
  x.lineWidth = Math.max(1, w * 0.03);
  x.stroke();
  x.fillStyle = GOLD;
  star(x, w / 2, h / 2, w * 0.13, w * 0.055);
  // a sheen across it
  const sg = x.createLinearGradient(0, 0, w, h * 0.6);
  sg.addColorStop(0, rgba('#ffffff', 0.18));
  sg.addColorStop(0.4, rgba('#ffffff', 0));
  x.fillStyle = sg;
  x.fillRect(0, 0, w, h);
  x.restore();
  x.strokeStyle = rgba('#2a0408', 0.8);
  x.lineWidth = Math.max(0.6, w * 0.012);
  x.beginPath();
  x.roundRect(0.5, 0.5, w - 1, h - 1, rr);
  x.stroke();
}

function star(x: Ctx, cx: number, cy: number, r0: number, r1: number): void {
  x.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? r1 : r0;
    x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  x.closePath();
  x.fill();
}

/** The glyphs: one bold shape each, in a 100-unit box centred on 0,0. */
function glyph(x: Ctx, kind: number): void {
  x.beginPath();
  if (kind === 0) {
    // a crown: a band, three points with jewels
    x.moveTo(-34, 22);
    x.lineTo(-38, -18);
    x.lineTo(-18, 2);
    x.lineTo(0, -32);
    x.lineTo(18, 2);
    x.lineTo(38, -18);
    x.lineTo(34, 22);
    x.closePath();
  } else if (kind === 1) {
    // a flame: a tall tongue with a second inside it
    x.moveTo(0, 34);
    x.bezierCurveTo(-30, 34, -34, 6, -20, -10);
    x.bezierCurveTo(-14, -18, -12, -28, -4, -38);
    x.bezierCurveTo(-2, -24, 8, -20, 12, -12);
    x.bezierCurveTo(16, -20, 14, -26, 16, -30);
    x.bezierCurveTo(32, -12, 34, 10, 26, 22);
    x.bezierCurveTo(20, 32, 10, 34, 0, 34);
    x.closePath();
  } else {
    // a dragon's head in profile, looking left: horns, a crest of spikes, open jaws
    x.moveTo(36, 30);
    x.lineTo(26, 6);
    x.lineTo(40, -6);
    x.lineTo(24, -12);
    x.lineTo(34, -32);
    x.lineTo(14, -20);
    x.lineTo(6, -30);
    x.lineTo(-2, -16);
    x.bezierCurveTo(-18, -16, -32, -10, -40, -4);
    x.lineTo(-22, 0);
    x.lineTo(-38, 8);
    x.lineTo(-18, 12);
    x.bezierCurveTo(-6, 14, 4, 22, 8, 32);
    x.closePath();
  }
  x.fill();
  // (the inner detail: a jewel row on the crown, the flame's core, the dragon's eye)
  x.save();
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = rgba('#ffffff', 0.35);
  if (kind === 0) {
    for (const cx of [-20, 0, 20]) {
      x.beginPath();
      x.arc(cx, 12, 5, 0, TAU);
      x.fill();
    }
  } else if (kind === 1) {
    x.beginPath();
    x.moveTo(0, 30);
    x.bezierCurveTo(-14, 30, -16, 14, -6, 2);
    x.bezierCurveTo(-2, 12, 8, 10, 6, -2);
    x.bezierCurveTo(16, 10, 14, 30, 0, 30);
    x.fill();
  } else {
    x.fillStyle = '#fff4c0';
    x.beginPath();
    x.ellipse(-6, -8, 4, 3, -0.2, 0, TAU);
    x.fill();
  }
  x.restore();
}

/** A Legendary's face at CW × CH (at twice that for detail): cream, a gold frame and corner stars, its glyph big and
 *  bold in the colour of its kind, the gold glow of a Legendary round it. */
const facesC = C.map<number, HTMLCanvasElement>();
function faceImg(kind: number): HTMLCanvasElement {
  const got = facesC.get(kind);
  if (got) return got;
  const S = 1;
  const pad = 14;
  const [c, x] = makeCanvas((CW + pad * 2) * S, (CH + pad * 2) * S);
  x.scale(S, S);
  x.translate(pad, pad);
  // its shadow on what's behind it, then its glow
  x.save();
  x.shadowColor = rgba('#1a0204', 0.8);
  x.shadowBlur = 8;
  x.shadowOffsetX = 3;
  x.shadowOffsetY = 6;
  x.fillStyle = CREAM;
  x.beginPath();
  x.roundRect(0, 0, CW, CH, 7);
  x.fill();
  x.restore();
  x.save();
  x.globalCompositeOperation = 'source-over';
  x.shadowColor = rgba('#ffd060', 0.9);
  x.shadowBlur = 14;
  x.fillStyle = CREAM;
  x.beginPath();
  x.roundRect(0, 0, CW, CH, 7);
  x.fill();
  x.restore();
  const g = x.createLinearGradient(0, 0, CW, CH);
  g.addColorStop(0, '#fffaf0');
  g.addColorStop(1, '#e8d8b4');
  x.fillStyle = g;
  x.beginPath();
  x.roundRect(0, 0, CW, CH, 7);
  x.fill();
  x.strokeStyle = GOLD;
  x.lineWidth = 3;
  x.strokeRect(6, 6, CW - 12, CH - 12);
  x.lineWidth = 1;
  x.strokeRect(10, 10, CW - 20, CH - 20);
  x.fillStyle = GOLD;
  for (const [sx, sy] of [
    [16, 17],
    [CW - 16, CH - 17],
  ]) {
    star(x, sx, sy, 6, 2.6);
  }
  x.save();
  x.translate(CW / 2, CH / 2 + 2);
  x.scale(0.82, 0.82);
  x.fillStyle = ['#d8a020', '#e0461a', '#2a7a3a'][kind];
  glyph(x, kind);
  x.restore();
  x.strokeStyle = rgba('#5a3a10', 0.7);
  x.lineWidth = 1;
  x.beginPath();
  x.roundRect(0.5, 0.5, CW - 1, CH - 1, 7);
  x.stroke();
  // the dazzle's light along its top edge
  const rg = x.createLinearGradient(0, 0, 0, 14);
  rg.addColorStop(0, rgba('#fff4d0', 0.7));
  rg.addColorStop(1, rgba('#fff4d0', 0));
  x.fillStyle = rg;
  x.beginPath();
  x.roundRect(1, 1, CW - 2, 14, 6);
  x.fill();
  facesC.set(kind, c);
  return c;
}
const FACE_PAD = 14;
function drawFace(ctx: Ctx, kind: number, x: number, y: number, rot: number, s: number, flip = 1): void {
  const img = faceImg(kind);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s * flip, s);
  ctx.drawImage(img, -(CW / 2 + FACE_PAD), -(CH / 2 + FACE_PAD), CW + FACE_PAD * 2, CH + FACE_PAD * 2);
  ctx.restore();
}

/** A card's back for the cascade (painted once at a texel a unit of its biggest size), and a soft copy for the ones
 *  falling past us out of focus. */
const backC = C.slot<{ sharp: HTMLCanvasElement; soft: HTMLCanvasElement }>();
function backImg(): { sharp: HTMLCanvasElement; soft: HTMLCanvasElement } {
  if (backC.v) return backC.v;
  const [sharp, sx] = makeCanvas(CW, CH);
  paintBack(sx, CW, CH);
  const [soft, fx] = makeCanvas(CW / 2 + 16, CH / 2 + 16);
  fx.filter = 'blur(3px)';
  fx.drawImage(sharp, 8, 8, CW / 2, CH / 2);
  return (backC.v = { sharp, soft });
}

// ——— the room, the arch, the pile ———

/** The room beyond: dark, warm, lamps out of focus. */
function room(ctx: Ctx, r: R): void {
  const g = ctx.createRadialGradient(APEX.x, APEX.y + 40, 10, APEX.x, 200, 520);
  g.addColorStop(0, '#5a2a1a');
  g.addColorStop(0.4, '#2a1010');
  g.addColorStop(1, '#0c0406');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 22; i++) {
    const x = r() * W;
    const y = 60 + r() * 240;
    glowAt(ctx, x, y, 10 + r() * 22, r() < 0.7 ? '#ffb060' : '#ff6a40', 0.1 + r() * 0.12);
  }
  ctx.restore();
}

/** One half of the deck bent up in an arch, as a long picture to lay along its curve: the top card's back across its
 *  inner face (the lattice drawn out along it), the stack's edges in cream lines along its rim, lit towards its tip. */
const HALF = { w: 160, h: 520 };
function halfImg(): HTMLCanvasElement {
  const [c, x] = makeCanvas(HALF.w, HALF.h);
  // the face: the back's red and lattice, long
  const g = x.createLinearGradient(0, 0, HALF.w, 0);
  g.addColorStop(0, '#5a0e16');
  g.addColorStop(0.55, RED);
  g.addColorStop(1, '#a82830');
  x.fillStyle = g;
  x.fillRect(0, 0, HALF.w, HALF.h);
  const s = 22;
  x.strokeStyle = rgba(GOLD, 0.4);
  x.lineWidth = 1.2;
  x.beginPath();
  for (let i = -30; i < 40; i++) {
    x.moveTo(0, i * s);
    x.lineTo(HALF.w, i * s + HALF.w * 0.6);
    x.moveTo(0, i * s + HALF.w * 0.6);
    x.lineTo(HALF.w, i * s);
  }
  x.stroke();
  // shingled: each card overlapping the next, its edge lit and its shadow on the one under it, a medallion showing
  for (let y = 18; y < HALF.h; y += 46) {
    x.fillStyle = rgba(((y * 7) % 3) === 0 ? '#ffd0a0' : '#2a0408', 0.08 + ((y * 13) % 5) * 0.02);
    x.fillRect(0, y, HALF.w, 46);
    const sg = x.createLinearGradient(0, y, 0, y + 10);
    sg.addColorStop(0, rgba('#1a0206', 0.7));
    sg.addColorStop(1, rgba('#1a0206', 0));
    x.fillStyle = sg;
    x.fillRect(0, y, HALF.w, 10);
    x.fillStyle = rgba('#ffd8a0', 0.55);
    x.fillRect(0, y - 1.5, HALF.w, 1.5);
    x.fillStyle = RED_DK;
    x.beginPath();
    x.ellipse(HALF.w * 0.45, y + 26, 11, 11, 0, 0, TAU);
    x.fill();
    x.strokeStyle = GOLD;
    x.lineWidth = 1.5;
    x.stroke();
    x.fillStyle = GOLD;
    star(x, HALF.w * 0.45, y + 26, 7, 3);
  }
  // the gold border of the top card, along both its long sides
  x.fillStyle = GOLD;
  x.fillRect(HALF.w * 0.1, 0, 4, HALF.h);
  x.fillRect(HALF.w * 0.8, 0, 3, HALF.h);
  // the stack's edges: fine cream and shadow lines along the rim (its inner side, the right of the picture)
  for (let i = 0; i < 16; i++) {
    const xx = HALF.w - 1 - i * 1.6;
    x.fillStyle = i % 2 ? rgba(CREAM, 0.9) : rgba('#3a1010', 0.8);
    x.fillRect(xx, 0, 1.2, HALF.h);
  }
  // lit towards its tip (the top of the picture), dark at its foot
  const lg = x.createLinearGradient(0, 0, 0, HALF.h);
  lg.addColorStop(0, rgba('#ffe0a0', 0.3));
  lg.addColorStop(0.35, rgba('#ffe0a0', 0));
  lg.addColorStop(0.7, rgba('#0a0204', 0.25));
  lg.addColorStop(1, rgba('#0a0204', 0.7));
  x.fillStyle = lg;
  x.fillRect(0, 0, HALF.w, HALF.h);
  return c;
}

/** The curve each half follows, from its foot (near us, low at the card's side) up and over to its tip by the apex. */
function halfPath(side: number): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 24; i++) {
    const s = i / 24;
    // (a quarter ellipse: up the side, bending over towards the middle)
    const a = s * Math.PI * 0.5;
    const x = 280 + side * (300 - (1 - Math.cos(a)) * 270);
    const y = 640 - Math.sin(a) * 590;
    pts.push([x, Math.max(APEX.y - 6, y)]);
  }
  return pts;
}

function arch(ctx: Ctx, r: R): void {
  const img = halfImg();
  for (const side of [-1, 1]) {
    const path = halfPath(side);
    ctx.save();
    if (side > 0) {
      // (the right half: the picture mirrored, its edges on its inner side too)
      ctx.translate(W, 0);
      ctx.scale(-1, 1);
      const p2 = path.map(([x, y]) => [W - x, y] as [number, number]);
      ribbon(ctx, img, { x: 0, y: 0, w: HALF.w, h: HALF.h }, p2, { width: (s) => 190 - s * 120, bleed: 0.05 });
    } else {
      ribbon(ctx, img, { x: 0, y: 0, w: HALF.w, h: HALF.h }, path, { width: (s) => 190 - s * 120, bleed: 0.05 });
    }
    ctx.restore();
  }
  void r;
  // the dazzle where they meet: light pouring through the gap between the tips
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, APEX.x, APEX.y + 6, 190, '#ffd890', 0.55);
  glowAt(ctx, APEX.x, APEX.y + 10, 80, '#fff0c8', 0.6);
  glowAt(ctx, APEX.x, APEX.y + 4, 40, '#fff8e0', 0.8);
  // its rays down through the cascade
  for (let i = -3; i <= 3; i++) {
    ctx.save();
    ctx.translate(APEX.x, APEX.y);
    ctx.rotate(Math.PI / 2 + i * 0.16);
    const g = ctx.createLinearGradient(0, 0, 300, 0);
    g.addColorStop(0, rgba('#ffe8b0', 0.16));
    g.addColorStop(1, rgba('#ffe8b0', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(300, -16);
    ctx.lineTo(300, 16);
    ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/** The pile they fall into: a long low heap of card edges between the halves' feet, the bottom card face up across
 *  the middle where Bob stands, the dazzle's light on its top. */
function pile(ctx: Ctx, r: R): void {
  // the bottom card, face up, seen nearly edge on: a thin cream strip under him, its gold frame, its far edge lit
  ctx.fillStyle = rgba('#c8a888', 0.32);
  ctx.beginPath();
  ctx.moveTo(196, PILE - 4);
  ctx.lineTo(392, PILE - 4);
  ctx.lineTo(402, PILE + 4);
  ctx.lineTo(186, PILE + 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(GOLD, 0.35);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(204, PILE - 1.5);
  ctx.lineTo(386, PILE - 1.5);
  ctx.stroke();
  void r;
}

/** Below him: the heap the cascade falls into, going down out of focus, card backs every way, dark red, lit only along
 *  its top by the dazzle. */
function depth(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, PILE - 20, 0, H);
  g.addColorStop(0, rgba('#3a0e12', 0));
  g.addColorStop(0.12, rgba('#300a10', 0.85));
  g.addColorStop(0.3, '#240609');
  g.addColorStop(1, '#0e0204');
  ctx.fillStyle = g;
  ctx.fillRect(0, PILE - 20, W, H - PILE + 20);
  const [bc, bx] = makeCanvas(CW, CH);
  paintBack(bx, CW, CH);
  for (let i = 0; i < 26; i++) {
    const v = i / 26;
    const y = PILE + 6 + v * (H - PILE + 40);
    const x = r() * W;
    const s = 0.7 + v * 1.6;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((r() - 0.5) * 2.4);
    ctx.scale(s, s * (0.35 + r() * 0.4));
    ctx.filter = `blur(${(1 + v * 4).toFixed(1)}px)`;
    ctx.globalAlpha = 0.26 - v * 0.1;
    ctx.drawImage(bc, -CW / 2, -CH / 2);
    ctx.restore();
  }
  // the dazzle's light along the heap's top, the rest falling into the dark
  const lg = ctx.createLinearGradient(0, PILE - 10, 0, H);
  lg.addColorStop(0, rgba('#ffc880', 0.16));
  lg.addColorStop(0.18, rgba('#ffc880', 0));
  lg.addColorStop(0.5, rgba('#0a0204', 0.25));
  lg.addColorStop(1, rgba('#0a0204', 0.72));
  ctx.fillStyle = lg;
  ctx.fillRect(0, PILE - 10, W, H - PILE + 10);
}

// ——— Bob ———

/** The dazzle overhead: his top lit warm, his front in the red of the cards, a gold rim off the faces round him. */
const LIGHT_DAZZLE: FootLight = {
  key: { from: [-0.3, -1], lit: '#fff0d8', shade: '#7a4250' },
  bounce: { col: '#ff5a4a', a: 0.3, h: 0.35 },
  rims: [
    { from: [-0.2, -1], col: '#ffe8b0', w: 8, soft: 1.6, a: 1 },
    { from: [1, -0.2], col: '#ffc060', w: 3, soft: 1.2, a: 0.6 },
  ],
  fade: [230, 160],
};
const feetC = C.map<string, LitFoot>();
function* footSteps(stance: 'rest' | 'awe'): Generator<void, LitFoot> {
  const got = feetC.get(stance);
  if (got) return got;
  const f = yield* litFootSteps(FOOT_ID, STANCES[stance].pose, BOB.w, { leg: 230, light: LIGHT_DAZZLE });
  feetC.set(stance, f);
  return f;
}
function footOf(stance: 'rest' | 'awe'): LitFoot {
  const g = footSteps(stance);
  let s = g.next();
  while (!s.done) s = g.next();
  return s.value;
}

// ——— the live scene ———

/** The cascade: cards peeling off the tips and falling, flipping, alternately from each side, into the pile behind him.
 *  Each card falls once in its own share of the loop (seamless). */
const CASCADE = Array.from({ length: 22 }, (_, i) => {
  const r = rng(200 + i);
  return { ph: i / 22, side: i % 2 ? 1 : -1, land: 120 + r() * 320, spin: (r() - 0.5) * 3, flip: 1 + Math.floor(r() * 2), s: 0.42 + r() * 0.22 };
});
function cascade(ctx: Ctx, t: number): void {
  const { sharp } = backImg();
  const FALL = 1.4;
  for (const c of CASCADE) {
    const u = ((t / LOOP + c.ph) % 1) * LOOP;
    const k = (u % (LOOP / 3)) / FALL;
    if (k > 1) continue;
    const x0 = APEX.x + c.side * 26;
    const y0 = APEX.y + 10;
    const x = x0 + (c.land - x0) * k + Math.sin(k * Math.PI) * c.side * 50;
    const y = y0 + (PILE - 10 - y0) * k * k;
    const flip = Math.cos(k * Math.PI * c.flip);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(c.spin * k + c.side * 0.4);
    ctx.scale(flip * c.s, c.s);
    ctx.globalAlpha = sat(k * 6) * sat((1 - k) * 8);
    ctx.drawImage(sharp, -CW / 2, -CH / 2);
    ctx.restore();
  }
}

/** The fan: three face cards turning out of the cascade and snapping into place round him; the one he takes, and the
 *  other two swept back up into the shuffle. */
const FAN = [
  { kind: 0, a: -0.5 },
  { kind: 1, a: 0 },
  { kind: 2, a: 0.5 },
];
const FAN_PIVOT = { x: BOB.x, y: 330 };
const FAN_R = 150;
const TAKEN = 1;
function fanAt(i: number, t: number): { x: number; y: number; rot: number; s: number; flip: number; a: number } | null {
  const f = FAN[i];
  const home = { x: FAN_PIVOT.x + Math.sin(f.a) * FAN_R, y: FAN_PIVOT.y - Math.cos(f.a) * FAN_R };
  const k = (t - T.fan0 - i * 0.08) / (T.fan1 - T.fan0);
  if (k < 0) return null;
  // snapping in from the apex, flipping face out
  const e = back(k);
  const x = APEX.x + (home.x - APEX.x) * e;
  let y = APEX.y + (home.y - APEX.y) * e;
  let rot = f.a * e;
  let s = (0.45 + 0.3 * sat(k * 1.3)) * (i === 1 ? 1.05 : 0.95);
  const flip = Math.cos(Math.PI * (1 - sat(k * 1.6)));
  let a = 1;
  if (i === TAKEN) {
    // plucked: down to his toes
    const p = sstep(T.pluck0, T.pluck1, t);
    const toe = { x: BOB.x - BOB.w * 0.2, y: BOB.y - 34 };
    const px = x + (toe.x - x) * p;
    y = y + (toe.y - y) * p;
    rot = rot + (-0.18 - rot) * p;
    s = s * (1 - 0.25 * p);
    // shining and gone into the run at the end
    a = 1 - sstep(T.gone0 + 0.3, T.gone1, t);
    return { x: px, y, rot, s, flip, a };
  }
  // the others swept back up into the cascade
  const w = sstep(T.away0, T.away1, t);
  if (w > 0) {
    const side = i === 0 ? -1 : 1;
    return { x: x + (APEX.x + side * 30 - x) * w, y: y + (APEX.y - y) * w, rot: rot + side * 2 * w, s: s * (1 - 0.5 * w), flip: Math.cos(Math.PI * w), a: 1 - sstep(0.7, 1, w) };
  }
  return { x, y, rot, s, flip, a };
}

function drawFan(ctx: Ctx, t: number, which: 'others' | 'taken'): void {
  for (let i = 0; i < FAN.length; i++) {
    if ((i === TAKEN) !== (which === 'taken')) continue;
    const p = fanAt(i, t);
    if (!p || p.a <= 0.01) continue;
    ctx.save();
    ctx.globalAlpha = p.a;
    if (p.flip >= 0) drawFace(ctx, FAN[i].kind, p.x, p.y, p.rot, p.s, Math.max(0.05, p.flip));
    else {
      const { sharp } = backImg();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(-p.flip * p.s, p.s);
      ctx.drawImage(sharp, -CW / 2, -CH / 2);
    }
    ctx.restore();
  }
  // the snap: a ring of light as each lands
  if (which === 'others') {
    const k = (t - T.fan1) / 0.5;
    if (k > 0 && k < 1) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glowFast(ctx, FAN_PIVOT.x, FAN_PIVOT.y - FAN_R, 140 * (0.5 + k), '#ffd890', 0.6 * (1 - k));
      ctx.restore();
    }
  }
}

/** Bob: braced, rocking as the fan lands, toes up for his card, holding it. */
function bob(ctx: Ctx, t: number): void {
  const reach = sstep(T.pluck0 - 0.3, T.pluck0, t) * (1 - sstep(T.gone1, LOOP, t));
  const awe = sstep(T.fan0, T.fan1, t) * (1 - sstep(T.pluck0 - 0.4, T.pluck0, t));
  const f = reach > 0.5 ? footOf('awe') : awe > 0.5 ? footOf('awe') : footOf('rest');
  groundShadow(ctx, BOB.x + 2, BOB.y + 1, BOB.w * 0.52, 5, 0.75, '#1a0204', 1);
  const bounce = Math.abs(Math.sin((t / LOOP) * TAU * 7)) * 1.5 * (1 - awe);
  drawLitFoot(ctx, f, { tilt: -0.06 * awe, sx: 1, sy: 1 + 0.03 * awe, lift: bounce }, BOB.x, BOB.y, BOB.w);
}

/** His card at his toes, with his toes over its foot (gripped), shining as it goes. */
function taken(ctx: Ctx, t: number): void {
  const p = fanAt(TAKEN, t);
  if (!p || p.a <= 0.01) return;
  const held = sstep(T.pluck1 - 0.1, T.pluck1, t);
  drawFan(ctx, t, 'taken');
  if (held > 0.01) {
    // his toes over the card's bottom edge
    ctx.save();
    ctx.beginPath();
    ctx.rect(BOB.x - BOB.w * 0.5, BOB.y - BOB.w * 0.17, BOB.w * 0.62, BOB.w * 0.2);
    ctx.clip();
    ctx.globalAlpha = held * p.a;
    drawLitFoot(ctx, footOf('awe'), STANCES.rest, BOB.x, BOB.y, BOB.w);
    ctx.restore();
  }
  const shine = sstep(T.pluck1, T.pluck1 + 0.4, t) * p.a;
  if (shine > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // (its light on his toes)
    ctx.save();
    ctx.translate(BOB.x - BOB.w * 0.1, BOB.y - 8);
    ctx.scale(1.6, 0.5);
    glowFast(ctx, 0, 0, 30, '#ffc870', 0.35 * shine);
    ctx.restore();
    glowFast(ctx, p.x, p.y, 70, '#ffd890', 0.3 * shine + 0.5 * sstep(T.gone0, T.gone1, t) * p.a);
    ctx.restore();
    const tw = (t * 3) % 1;
    twinkle(ctx, p.x + 24, p.y - 46, 14 * Math.sin(tw * Math.PI), shine);
  }
  // gone into the run: a burst of sparkles rising
  const g = (t - T.gone0) / (T.gone1 - T.gone0 + 0.3);
  if (g > 0 && g < 1) {
    const r = rng(9);
    for (let i = 0; i < 16; i++) {
      const a = r() * TAU;
      const d = g * (30 + r() * 60);
      twinkle(ctx, p.x + Math.cos(a) * d, p.y - 30 + Math.sin(a) * d - g * 40, 8 * (1 - g), 1 - g);
    }
  }
}

/** Cards falling past right in front of us, big and out of focus, slow, over the lower card. */
const NEAR = Array.from({ length: 8 }, (_, i) => {
  const r = rng(400 + i);
  return { ph: i / 8, x: 30 + ((i * 131) % 500), spin: (r() - 0.5) * 2, s: 1.6 + r() * 1.8, flip: 1 + (i % 2) };
});
function nearCards(ctx: Ctx, t: number): void {
  const { soft } = backImg();
  for (const c of NEAR) {
    const k = (t / LOOP + c.ph) % 1;
    const y = PILE - 40 + k * (H - PILE + 220);
    const flip = Math.cos(k * TAU * c.flip);
    ctx.save();
    ctx.translate(c.x + Math.sin(k * TAU) * 30, y);
    ctx.rotate(c.spin * k + 0.3);
    ctx.scale(flip * c.s, c.s);
    ctx.globalAlpha = 0.38 * sat(k * 5) * sat((1 - k) * 5);
    ctx.drawImage(soft, -soft.width / 2, -soft.height / 2);
    ctx.restore();
  }
}

function scene(ctx: Ctx, t: number): void {
  cascade(ctx, t);
  drawFan(ctx, t, 'others');
  bob(ctx, t);
  taken(ctx, t);
  nearCards(ctx, t);
}

/** The still: the pluck, his card in his toes, the other two still fanned round him. */
const STILL_T = 3.9;

export const LEGENDARY_PICK_CARD: CardSceneSpec = {
  id: 'picklegendary',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 284, y: 206, r: 118 },
  // (5.25 MB: its three faces, three stances of Bob and the card backs live, 0.63 MB of caches)
  budget: 5.25 * 1048576,
  layers: [
    { id: 'room', depth: 1, draw: (ctx, r) => room(ctx, r) },
    { id: 'arch', depth: 0.7, draw: (ctx, r) => arch(ctx, r) },
    { id: 'pile', depth: 0.55, box: { x: 0, y: PILE - 20, w: W, h: H - PILE + 20 }, draw: (ctx, r) => { depth(ctx, r); pile(ctx, r); } },
    { id: 'moment', stillOnly: true, depth: 0.45, motion: 'sprite', box: { x: 0, y: 0, w: W, h: H }, draw: (ctx) => scene(ctx, STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#ffb890', 0.04, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.58, '#0a0204', 0.42),
};

registerCardScene(LEGENDARY_PICK_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* footSteps('rest');
      yield* footSteps('awe');
      backImg();
      yield;
      for (let i = 0; i < 3; i++) {
        faceImg(i);
        yield;
      }
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      ctx.save();
      ctx.translate(...k.shift(0.45));
      scene(ctx, t);
      ctx.restore();
    },
  };
});
