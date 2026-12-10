// Dragon's Breath's card (Legendary: full art, layered, tilting). The roof terrace by night (cardSky.ts), seen along
// its parapet: the coping runs away from us up the card from the lower left, and the feet stand on it in a line, the
// nearest biggest. A dragon has come down on the far end of the parapet: its head fills the top right, carved and lit
// by its own fire (crimson scales, gold plates under the jaw, bone horns swept back, a burning eye), its jaws wide, and
// its breath pours down the line of feet in one billowing torrent: Baby Toes, nearer the dragon, caught in it and
// flinching, Pedicure Patty at the front lit orange as it reaches her. The city's lights far below beyond the parapet.
// No table. Far to near: the night sky and the city (depth 1), the parapet and the terrace (0.6), Baby (0.45), Patty
// (0.3), the breath (a sprite, 0.25), the head (a sprite, 0.15).
//
// Motion: the dragon heaves with the breath, its head driving forward into it and easing back, its jaw working; the
// breath billows and roars (its fire burns live along it), sparks and embers thrown off it; smoke curls from its
// nostrils; the feet tremble in the heat. Reduced motion: the still.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, liveAll } from '../../art/scene/cardLive';
import { fireSheet, fireTrail } from '../../art/scene/fx';
import { type Box, type R, SPLIT, glowAt, glowFast, groundShadow, polyPath } from '../../art/scene/kit';
import { type Form, sculpt, sculptFrame } from '../../art/scene/sculpt';
import { bump, texture as tex } from '../../art/scene/texture';
import { STANCES } from '../../art/style/figure';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, jolt } from './cardBits';
import { H, TOP, W, nightSky, skyline } from './cardSky';
import { warmSide } from './cardShop';

/** The coping's near edge: from the lower left to the far right (it runs away from us up the card). */
const C0: [number, number] = [-30, 320];
const C1: [number, number] = [590, 232];
/** The coping's height at a point along it (its top edge at x). */
const copeY = (x: number) => C0[1] + ((x - C0[0]) / (C1[0] - C0[0])) * (C1[1] - C0[1]);
const PATTY = { x: 84, w: 140 };
const BABY = { x: 214, w: 104 };
/** The dragon's head: its carving's origin on the card, its size (card units a metre), its turn. */
const HEAD = { x: 488, y: 196, k: 340, rot: -0.22 };
const FRAME = sculptFrame(HEAD);
/** The mouth, where the breath leaves it, and the way the breath goes. */
const MOUTH: [number, number] = FRAME.at(-0.43, 0.12);
const BREATH = { ang: 3.2, len: 300, w: 112 };
const FIRE: [string, string, string] = ['#c8261a', '#ff7a1c', '#ffd36a'];

/** The head, carved (sculpt.ts) in its own frame (metres, u along it, the snout to the left, v up): the skull and its
 *  brow ridge over a deep socket, the long upper snout ending in a heavy nose, the lower jaw dropped open under it,
 *  the cheek's muscle, horns swept back, the neck going off to the top right; crimson, gold underneath, bone horns; lit
 *  by its own fire (a hot point just in front of its mouth, below), the moon's cold rim from behind on the left, a dim
 *  red ambient. Made once. */
let carved: { canvas: HTMLCanvasElement; box: Box } | null = null;
function head(): { canvas: HTMLCanvasElement; box: Box } {
  if (carved) return carved;
  const forms: Form[] = [
    // the neck, off to the top right, and the skull
    { a: [0.3, 0.32], b: [0.9, 0.7], r: 0.15, r1: 0.2, w: -0.04, w1: -0.1 },
    { a: [0.16, 0.34], r: 0.17, ry: 0.14, w: 0, blend: 0.06 },
    // the frill behind the cheek: three spines fanning back
    { a: [0.26, 0.24], b: [0.46, 0.12], r: 0.03, r1: 0.004, w: 0.02, blend: 0.03, mat: 'metal' },
    { a: [0.28, 0.3], b: [0.52, 0.26], r: 0.03, r1: 0.004, w: 0.02, blend: 0.03, mat: 'metal' },
    // the cheek's muscle behind the jaw's hinge
    { a: [0.17, 0.22], r: 0.11, ry: 0.1, w: 0.03, blend: 0.05, prof: 0.6 },
    // the upper snout, long, tapering to a heavy nose
    { a: [0.06, 0.33], b: [-0.4, 0.23], r: 0.105, r1: 0.06, w: 0.02, w1: 0.04, rz: 0.07, blend: 0.06 },
    { a: [-0.42, 0.24], r: 0.075, ry: 0.055, w: 0.045, rz: 0.06, blend: 0.035, prof: 0.6 },
    // the lip's ridge along the upper jaw, where the teeth hang
    { a: [0.08, 0.235], b: [-0.38, 0.18], r: 0.022, r1: 0.016, w: 0.06, w1: 0.06, rz: 0.02, blend: 0.02 },
    // the brow ridge, jutting over the eye, and the ridge down the snout
    { a: [0.0, 0.42], b: [0.22, 0.47], r: 0.042, r1: 0.05, w: 0.08, w1: 0.05, blend: 0.04 },
    { a: [-0.02, 0.4], b: [-0.34, 0.3], r: 0.022, r1: 0.014, w: 0.09, w1: 0.08, blend: 0.03 },
    // the lower jaw, dropped open
    { a: [0.13, 0.2], b: [-0.3, 0.02], r: 0.07, r1: 0.04, w: 0.01, w1: 0.02, rz: 0.05, blend: 0.02 },
    // the horns, swept back (bone)
    { a: [0.2, 0.46], b: [0.62, 0.72], r: 0.045, r1: 0.008, w: 0.04, w1: -0.02, blend: 0.03, mat: 'metal' },
    { a: [0.14, 0.44], b: [0.5, 0.78], r: 0.034, r1: 0.006, w: -0.06, w1: -0.1, blend: 0.03, mat: 'metal' },
    // spines down the back of the neck
    { a: [0.36, 0.46], b: [0.42, 0.56], r: 0.022, r1: 0.004, w: 0.0, blend: 0.02, mat: 'metal' },
    { a: [0.52, 0.53], b: [0.58, 0.64], r: 0.022, r1: 0.004, w: -0.02, blend: 0.02, mat: 'metal' },
    // the eye's socket under the brow, the nostril
    { a: [0.03, 0.375], r: 0.04, ry: 0.022, w: 0.1, cut: 0.03 },
    { a: [-0.44, 0.27], r: 0.02, ry: 0.012, w: 0.09, cut: 0.025 },
  ];
  const k = HEAD.k;
  const [mx, my] = MOUTH;
  carved = sculpt(forms, {
    k,
    x: HEAD.x,
    y: HEAD.y,
    rot: HEAD.rot,
    lamps: [
      // its own fire, just in front of its mouth and below
      { at: [mx - 30, my + 40, 140], col: [1.7, 0.78, 0.3], reach: 340, wrap: 0.25 },
      // the moon's cold rim from behind, on the left
      { dir: [-0.45, -0.75, -0.45], col: [0.38, 0.42, 0.75], wrap: 0 },
      // the city's glow from below
      { dir: [0, 1, 0.3], col: [0.22, 0.08, 0.06], wrap: 0.4 },
    ],
    ambient: [0.05, 0.02, 0.035],
    stone: [0.5, 0.09, 0.08],
    albedo: (u, v, m) => {
      if (m === 4) return [0.82, 0.74, 0.6];
      // gold plates under the jaw and the throat, crimson above
      const gold = Math.max(0, Math.min(1, (0.16 - v + u * 0.12) / 0.06));
      return [0.5 + gold * 0.32, 0.09 + gold * 0.42, 0.08 + gold * 0.1];
    },
    seed: 23,
    ink: 0.55,
    ao: 1.2,
    grain: 0.08,
    pits: 0,
    sheen: 0.5,
    gloss: 30,
  });
  return carved;
}

/** The head painted: its mouth's inside (lit from the fire in it) behind the carving, the carving, the scales' pebble
 *  wrapped over it and lit by the fire, the teeth, the burning eye, a curl of smoke at the nostril. */
function dragon(ctx: Ctx): void {
  const { canvas, box } = head();
  // the mouth's inside, between the jaws: dark red, the fire's white heart in it
  const ang = HEAD.rot;
  const at = FRAME.at;
  const mouth = polyPath([at(0.12, 0.25), at(-0.38, 0.19), at(-0.36, 0.1), at(-0.3, 0.03), at(0.1, 0.2)]);
  ctx.fillStyle = '#3a0604';
  mouth(ctx);
  ctx.fill();
  ctx.save();
  mouth(ctx);
  ctx.clip();
  glowAt(ctx, ...at(-0.3, 0.12), 80, '#ff8a1c', 0.9);
  glowAt(ctx, ...at(-0.34, 0.12), 34, '#fff0c0', 0.9);
  ctx.restore();
  // the carving, and the scales over it
  ctx.drawImage(canvas, box.x, box.y);
  const m = 'alpha' as const;
  tex(ctx, 'leather', m, box, { alpha: 0.18, scale: 130, offset: [12, 30], blend: 'soft-light' });
  bump(ctx, 'leather', m, box, { alpha: 0.28, scale: 130, light: [-0.5, 0.8] });
  // the teeth: down from the upper jaw, up from the lower, lit by the fire
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    tooth(ctx, at(-0.36 + t * 0.4, 0.185 + t * 0.03), 9 - t * 3 + (i === 1 ? 5 : 0), 1);
    tooth(ctx, at(-0.29 + t * 0.36, 0.035 + t * 0.15), 7 - t * 2 + (i === 0 ? 4 : 0), -1);
  }
  // the eye: burning amber in its socket, a slit pupil
  const [ex, ey] = at(0.03, 0.375);
  glowAt(ctx, ex, ey, 30, '#ffb020', 0.55);
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(ang);
  ctx.fillStyle = '#ffcc30';
  ctx.beginPath();
  ctx.ellipse(0, 0, 10, 5, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a0400';
  ctx.beginPath();
  ctx.ellipse(1, 0, 1.6, 4.6, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  glowAt(ctx, ex - 3, ey - 2, 3, '#ffffff', 0.9);
}

/** A tooth at p: a curved cone, ivory lit warm on its fire side, `l` long, pointing down (1) or up (−1) the head. */
function tooth(ctx: Ctx, p: [number, number], l: number, dir: 1 | -1): void {
  ctx.save();
  ctx.translate(p[0], p[1]);
  ctx.rotate(HEAD.rot);
  const g = ctx.createLinearGradient(-3, 0, 3, 0);
  g.addColorStop(0, '#fff2d0');
  g.addColorStop(1, '#a08050');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-3, 0);
  ctx.quadraticCurveTo(-1, l * 0.6 * dir, 1, l * dir);
  ctx.lineTo(3, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba('#3a1a0a', 0.6);
  ctx.lineWidth = 0.7;
  ctx.stroke();
  ctx.restore();
}

/** The parapet's coping running away from us up the card, its stone lit by the fire, and below it the terrace's
 *  flagstones in the dark; the city far below beyond it. */
function parapet(ctx: Ctx, r: R): void {
  const T = 22;
  const top = polyPath([C0, C1, [C1[0], C1[1] + T * 0.6], [C0[0], C0[1] + T]]);
  // the terrace below it: flagstones in the dark, the fire's light thrown on them
  const below = polyPath([[C0[0], C0[1] + T], [C1[0], C1[1] + T * 0.6], [W + 30, H + 30], [-30, H + 30]]);
  const bb: Box = { x: -30, y: C1[1], w: W + 60, h: H + 30 - C1[1] };
  ctx.fillStyle = '#1e1014';
  below(ctx);
  ctx.fill();
  ctx.save();
  below(ctx);
  ctx.clip();
  // the parapet's inner face, brick, then the floor
  ctx.strokeStyle = rgba('#0a0406', 0.6);
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 9; i++) {
    const dy = 14 + i * 13;
    ctx.beginPath();
    ctx.moveTo(C0[0], C0[1] + T + dy);
    ctx.lineTo(C1[0], C1[1] + T * 0.6 + dy * 0.62);
    ctx.stroke();
  }
  tex(ctx, 'stone', below, bb, { alpha: 0.5, scale: 160, offset: [r() * 200, r() * 200] });
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, 230, 330, 260, '#ff6a2a', 0.32, 0.6);
  ctx.restore();
  // the coping: stone slabs, their joints, lit from the fire above on their top, the moon's cold on the far edge
  ctx.fillStyle = '#7a5a50';
  top(ctx);
  ctx.fill();
  const tb: Box = { x: -30, y: C1[1], w: W + 60, h: C0[1] + T - C1[1] };
  tex(ctx, 'stone', top, tb, { alpha: 0.6, scale: 120, offset: [r() * 200, r() * 200] });
  bump(ctx, 'stone', top, tb, { alpha: 0.4, scale: 120, light: [0.4, -1] });
  ctx.save();
  top(ctx);
  ctx.clip();
  for (let x = 20; x < W; x += 74 + r() * 10) {
    const y = copeY(x);
    ctx.strokeStyle = rgba('#1a0c0a', 0.6);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + T);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, 240, 270, 240, '#ff8a3a', 0.55, 0.5);
  ctx.restore();
  // its near edge catching the moon, its underside's shadow
  ctx.strokeStyle = rgba('#c8c0e8', 0.35);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(...C0);
  ctx.lineTo(...C1);
  ctx.stroke();
}

export const DRAGON_CARD: CardSceneSpec = {
  id: 'dragon',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 300, y: 200, r: 104 },
  textures: ['stone', 'leather', 'smoke'],
  budget: 5.25 * 1048576,
  layers: [
    {
      id: 'sky',
      depth: 1,
      draw(ctx, r) {
        nightSky(ctx, r, {
          stops: [
            [0, '#06061a'],
            [0.5, '#16102e'],
            [0.82, '#34182c'],
            [1, '#6a2a24'],
          ],
          stars: 150,
          glow: '#ff7a40',
          glowA: 0.4,
          to: 330,
        });
        const all = { x: -24, y: -24, w: W + 48, h: 320 };
        tex(ctx, 'smoke', (c) => c.fillRect(all.x, all.y, all.w, all.h), all, { alpha: 0.3, scale: 300, blend: 'soft-light', offset: [r() * 300, r() * 300] });
      },
    },
    {
      // the city far below, beyond the parapet (out of focus; one piece with the sky)
      id: 'city',
      depth: 1,
      draw(ctx, r) {
        ctx.save();
        // (only above the coping: its parapet and pots are the Rooftop's own, ours is nearer)
        polyPath([[-30, -30], [W + 30, -30], [W + 30, copeY(W + 30)], [-30, copeY(-30)]])(ctx);
        ctx.clip();
        ctx.translate(0, 112);
        ctx.filter = 'blur(1px)';
        skyline(ctx, r, { tint: '#0e0816', lights: 0.9, lit: [MOUTH[0] - 60, TOP - 20, '#ff7a2a', 0.35], top: 60 });
        ctx.restore();
      },
    },
    {
      id: 'parapet',
      depth: 0.6,
      box: { x: 0, y: C1[1] - 4, w: W, h: H - C1[1] + 4 },
      draw(ctx, r) {
        parapet(ctx, r);
      },
    },
    {
      // the dragon's head (a sprite: it heaves with the breath)
      id: 'head',
      depth: 0.15,
      motion: 'sprite',
      box: { x: 200, y: -60, w: 384, h: 330 },
      draw(ctx) {
        dragon(ctx);
      },
    },
    {
      // Baby Toes, nearer the dragon, caught in the breath: flinching, toes curled, the fire's light on them
      id: 'baby',
      depth: 0.45,
      motion: 'sprite',
      box: { x: BABY.x - 110, y: 0, w: 230, h: copeY(BABY.x) + 14 },
      draw(ctx) {
        const y = copeY(BABY.x) + 6;
        groundShadow(ctx, BABY.x + 6, y - 2, BABY.w * 0.42, 5, 0.55, '#0a0406');
        footIn(ctx, 'baby', { ...STANCES.flinch, tilt: 0.18 }, BABY.x, y, BABY.w, (c) => {
          warmSide(c, BABY.x + 30, y - 110, 110, 120, '#ff8a3a', 0.6);
          warmSide(c, BABY.x - 60, y - 40, 70, 90, '#140a1c', 0.45);
        }, { rim: { from: [1, -0.6], col: '#ffc070', a: 0.8 } });
        jolt(ctx, BABY.x - 70, y - 70, 14, Math.PI + 0.3, 3, '#ffd8b0');
        // the breath licking round his instep
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        fireSheet(ctx, BABY.x - 30, BABY.x + 50, y - 34, 40, 0.4, { n: 5, cols: FIRE, seed: 6, a: 0.75 });
        ctx.restore();
      },
    },
    {
      // Pedicure Patty at the front, the breath reaching her: lit orange from above on her near side
      id: 'patty',
      depth: 0.3,
      motion: 'sprite',
      box: { x: PATTY.x - 140, y: 0, w: 300, h: copeY(PATTY.x) + 16 },
      draw(ctx) {
        const y = copeY(PATTY.x) + 8;
        groundShadow(ctx, PATTY.x + 8, y - 2, PATTY.w * 0.42, 6, 0.6, '#0a0406');
        footIn(ctx, 'patty', { ...STANCES.flinch, tilt: 0.1 }, PATTY.x, y, PATTY.w, (c) => {
          warmSide(c, PATTY.x + 50, y - 130, 130, 140, '#ffa050', 0.6);
          warmSide(c, PATTY.x - 70, y - 50, 80, 100, '#140a1c', 0.4);
        }, { rim: { from: [1, -0.8], col: '#ffc890', a: 0.8 } });
      },
    },
    {
      // the breath (a sprite: it roars and billows)
      id: 'breath',
      depth: 0.2,
      motion: 'sprite',
      box: { x: -24, y: 60, w: 380, h: 300 },
      draw(ctx, r) {
        fireTrail(ctx, r, ...MOUTH, BREATH.w, BREATH.ang, BREATH.len, { cols: FIRE, flare: true, smoke: 0 });
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffb890', 0.1, { ...SPLIT, cool: mix(SPLIT.cool, '#4a2a5a', 0.4) }),
  shade: cardVignette({ frame: 'full' }, 0.6, '#08040a', 0.42),
};

registerCardScene(DRAGON_CARD, (k) => {
  const hd = k.sprite('head');
  const br = k.sprite('breath');
  const baby = k.sprite('baby');
  const patty = k.sprite('patty');
  hd.pivot = [HEAD.x + 60, HEAD.y - 40];
  br.pivot = [...MOUTH];
  baby.pivot = [BABY.x, copeY(BABY.x)];
  patty.pivot = [PATTY.x, copeY(PATTY.x)];
  const dx = Math.cos(BREATH.ang);
  const dy = Math.sin(BREATH.ang);
  const fx = liveAll(
    embersLive({ x: 200, y: 250, w: 260, h: 200, n: 26, wind: -10 }),
    embersLive({ x: MOUTH[0] - 4, y: MOUTH[1] - 50, w: 8, h: 60, n: 5, col: '#8a6a6a' }),
  );
  let surge = 0;
  return {
    update(dt, t) {
      fx.update(dt, k.calm);
      if (k.calm) return;
      // the breath's beat: the head drives forward into it (eased), holds, eases back; the jet swells with it
      const b = (t / 2.4) % 1;
      surge = b < 0.25 ? smooth(b / 0.25) : 1 - smooth((b - 0.25) / 0.75);
      hd.x = -dx * -6 * surge + Math.sin(t * 1.1) * 1.5;
      hd.y = -dy * -6 * surge + Math.sin(t * 0.9) * 2;
      hd.rotation = -0.02 * surge + Math.sin(t * 1.3) * 0.006;
      br.x = hd.x * 0.6;
      br.y = hd.y * 0.6;
      br.scaleX = br.scaleY = 0.94 + surge * 0.08 + Math.sin(t * 11) * 0.012;
      br.alpha = 0.86 + surge * 0.14 + Math.sin(t * 17) * 0.04;
      baby.x = Math.sin(t * 21) * 0.9 * (0.5 + surge);
      baby.rotation = Math.sin(t * 15) * 0.01 * (0.5 + surge);
      patty.x = Math.sin(t * 19 + 1) * 0.6;
    },
    draw(ctx, t) {
      if (!k.calm) {
        // the breath's fire burning live along it, the light it throws pulsing
        ctx.save();
        ctx.translate(...k.shift(0.25));
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 6; i++) {
          const u = ((t * 0.9 + i / 6) % 1) ** 1.2;
          const l = 30 + u * BREATH.len * 0.85;
          const x = MOUTH[0] + dx * l + Math.sin(t * 3 + i * 2) * 8 * u;
          const y = MOUTH[1] + dy * l + Math.cos(t * 2.6 + i) * 10 * u;
          glowFast(ctx, x, y, 22 + u * 60, u < 0.3 ? '#ffe08a' : '#ff8a2a', (0.32 - u * 0.24) * (0.6 + surge * 0.6));
        }
        ctx.restore();
      }
      fx.draw(ctx, t);
    },
  };
});

const smooth = (u: number) => {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
};
