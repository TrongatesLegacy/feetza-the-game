// Sizzle Plate's card (Rare: a still and one idle beat; the Rare gate, SZ2, the lava field). A field of black ropy
// lava under a smoky rose dusk, a far volcano breathing a plume on the horizon: across it runs a trail of glowing
// footprints, one foot's, hop after hop, winding up from right under us (the oldest, cooled to a dull red in the rock)
// to the newest, white-hot and steaming, where Pedicure Patty hops on far off, small against the dusk. Every few
// seconds she hops again: up off the rock and down, and the newest print flares and puffs up a gout of steam.
//
// Far to near: the sky, the volcano, the lava field and its prints (painted once); Patty (a sprite that hops). Live: the
// beat (the flare and the puff).

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { type R, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, drawLitFoot, farFoot, litFoot } from '../../art/scene/litFoot';
import { softly } from '../../art/scene/paint';
import { RARE_BUDGET, bump, rareLive, spring, squash } from '../../art/scene/rare';
import { skyFill } from '../../art/scene/sky';
import { STANCES } from '../../art/style/figure';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
/** The horizon. */
const HY = 118;
/** The prints, oldest (nearest) first: their place and their size across (the newest, last, is the hottest). */
const PRINTS: { x: number; y: number; s: number }[] = [
  { x: 150, y: 282, s: 92 },
  { x: 262, y: 246, s: 74 },
  { x: 190, y: 214, s: 60 },
  { x: 272, y: 191, s: 49 },
  { x: 226, y: 173, s: 40 },
  { x: 288, y: 160, s: 33 },
  { x: 256, y: 149, s: 27 },
];
/** Pedicure Patty, hopping on from the newest print. */
const PATTY = { id: 'patty', x: 322, y: 150, w: 66 };
const NEW = PRINTS[PRINTS.length - 1];

/** The dusk behind her, the rock's glow under her. */
const DUSK: FootLight = {
  key: { from: [-0.6, -0.6], lit: '#ffd8c8', shade: '#6a4a6a' },
  wash: '#f4e0e8',
  bounce: { col: '#ff7a2a', a: 0.6, h: 0.45 },
  rims: [{ from: [0.8, -0.4], col: '#ffb0a0', a: 0.8, w: 1.6 }],
};

function sky(ctx: Ctx, r: R): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: HY + 6 }, [
    [0, '#2a2440'],
    [0.5, '#6a3a5a'],
    [0.85, '#c8607a'],
    [1, '#f0a088'],
  ]);
  // smoke banks low across the sky, lit rose underneath
  softly(ctx, { x: 0, y: 0, w: W, h: HY }, (g) => {
    for (let i = 0; i < 26; i++) {
      const x = r() * W;
      const y = 20 + r() * 70;
      g.fillStyle = rgba('#3a2a3a', 0.25);
      g.beginPath();
      g.ellipse(x, y, 50 + r() * 60, 10 + r() * 10, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = rgba('#ff9a88', 0.12);
      g.beginPath();
      g.ellipse(x, y + 6, 40 + r() * 40, 5, 0, 0, Math.PI * 2);
      g.fill();
    }
  }, 0.3);
  // the far volcano: a dark cone on the horizon, a red glow in its crater, its plume leaning off right
  softly(ctx, { x: 360, y: 0, w: 200, h: HY }, (g) => {
    for (let i = 0; i < 16; i++) {
      const t = i / 16;
      g.fillStyle = rgba('#4a3040', 0.35 * (1 - t * 0.5));
      g.beginPath();
      g.arc(452 + t * 90, 62 - t * 60, 12 + t * 26, 0, Math.PI * 2);
      g.fill();
    }
  }, 0.35);
  solid(ctx, (p) => {
    p.moveTo(380, HY + 2);
    p.lineTo(440, 66);
    p.lineTo(466, 66);
    p.lineTo(540, HY + 2);
    p.closePath();
  }, { x: 380, y: 66, w: 160, h: HY - 64 }, 'stone', '#3a2a38', { line: CARD_LINE * 0.6, depth: 0.6 });
  glowFast(ctx, 453, 66, 26, '#ff5a2a', 0.7);
  // a thread of lava down its flank
  ctx.strokeStyle = rgba('#ff6a2a', 0.8);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(448, 68);
  ctx.quadraticCurveTo(440, 90, 430, HY);
  ctx.stroke();
}

/** The lava field: black ropy pahoehoe in perspective, its folds lit faintly by the dusk on top, a few glowing seams. */
function field(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, HY, 0, H);
  g.addColorStop(0, '#3a2a34');
  g.addColorStop(0.3, '#1e161c');
  g.addColorStop(1, '#141012');
  ctx.fillStyle = g;
  ctx.fillRect(0, HY, W, H - HY);
  // far ridges of rock along the horizon
  ctx.fillStyle = '#2a2028';
  ctx.beginPath();
  ctx.moveTo(0, HY + 4);
  for (let x = 0; x <= W; x += 10) ctx.lineTo(x, HY - 2 - Math.abs(Math.sin(x * 0.03)) * 6 - r() * 2);
  ctx.lineTo(W, HY + 6);
  ctx.closePath();
  ctx.fill();
  // the ropes: curved folds lying across the flow, smaller and closer further off, their tops catching the sky
  for (let i = 0; i < 140; i++) {
    const t = r();
    const y = HY + 4 + t ** 1.6 * (H - HY);
    const k = (y - HY) / (H - HY);
    const x = r() * W;
    const w = 8 + k * 50;
    const h = 2 + k * 8;
    ctx.strokeStyle = rgba('#0a0608', 0.7);
    ctx.lineWidth = 1 + k * 2;
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, (r() - 0.5) * 0.3, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    ctx.strokeStyle = rgba('#a87a90', 0.18 + (1 - k) * 0.12);
    ctx.lineWidth = 0.8 + k;
    ctx.beginPath();
    ctx.ellipse(x, y - 1.5, w * 0.9, h, (r() - 0.5) * 0.3, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
  // glowing seams: thin cracks with lava in them
  for (let i = 0; i < 9; i++) {
    let x = r() * W;
    let y = HY + 10 + r() ** 1.4 * (H - HY - 20);
    const k = (y - HY) / (H - HY);
    ctx.strokeStyle = rgba('#ff5a1a', 0.55);
    ctx.lineWidth = 0.8 + k * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let j = 0; j < 5; j++) {
      x += (r() - 0.3) * 30 * (0.4 + k);
      y += (r() - 0.5) * 6 * (0.4 + k);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // the dusk's sheen on the glassy rock near the horizon
  const sg = ctx.createLinearGradient(0, HY, 0, HY + 60);
  sg.addColorStop(0, rgba('#e8909a', 0.3));
  sg.addColorStop(1, rgba('#e8909a', 0));
  ctx.fillStyle = sg;
  ctx.fillRect(0, HY, W, 60);
  // the prints, oldest first
  PRINTS.forEach((p, i) => print(ctx, r, p.x, p.y, p.s, (i + 1) / PRINTS.length, i % 2 === 1));
}

/** One footprint burned into the rock, `s` across, seen in perspective; `heat` 0 cold … 1 the newest: white-gold at
 *  its heart, orange, cooling to a dull red in the black. A wisp of steam off the warm ones. */
function print(ctx: Ctx, r: R, x: number, y: number, s: number, heat: number, flip: boolean): void {
  const col = heat > 0.85 ? '#ffe8a0' : heat > 0.6 ? '#ffa040' : heat > 0.35 ? '#ff6a2a' : '#c8301a';
  const a = 0.35 + heat * 0.65;
  glowFast(ctx, x, y, s * (0.9 + heat * 0.6), col, 0.25 + heat * 0.35);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip ? -1 : 1, 0.5);
  // the sole: heel, the outer edge, the ball (a single shape), then five toes
  const sole = new Path2D();
  sole.ellipse(0, s * 0.42, s * 0.2, s * 0.22, 0, 0, Math.PI * 2);
  sole.ellipse(-s * 0.02, -s * 0.05, s * 0.3, s * 0.24, 0, 0, Math.PI * 2);
  sole.moveTo(s * 0.16, s * 0.42);
  sole.quadraticCurveTo(s * 0.26, s * 0.15, s * 0.26, -s * 0.05);
  sole.lineTo(-s * 0.1, -s * 0.02);
  sole.lineTo(-s * 0.06, s * 0.4);
  sole.closePath();
  const toes: [number, number, number][] = [
    [-s * 0.2, -s * 0.46, s * 0.1],
    [-s * 0.02, -s * 0.5, s * 0.072],
    [s * 0.12, -s * 0.47, s * 0.064],
    [s * 0.24, -s * 0.4, s * 0.056],
    [s * 0.33, -s * 0.3, s * 0.05],
  ];
  const draw = (k: number, c: string, al: number) => {
    ctx.save();
    ctx.scale(k, k);
    ctx.fillStyle = rgba(c, al);
    ctx.fill(sole, 'nonzero');
    for (const [tx, ty, tr] of toes) {
      ctx.beginPath();
      ctx.arc(tx, ty, tr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };
  // its scorched rim, its glow, a hotter heart
  draw(1.06, '#0a0404', 0.7);
  draw(1, col, a);
  draw(0.72, mix(col, '#fff8d8', 0.5), a * heat);
  ctx.restore();
  // steam rising off the warmer ones
  if (heat > 0.3) {
    for (let i = 0; i < 3; i++) {
      const sx = x + (r() - 0.5) * s * 0.5;
      ctx.strokeStyle = rgba('#f0d8d8', 0.2 * heat);
      ctx.lineWidth = 1 + s * 0.05;
      ctx.beginPath();
      ctx.moveTo(sx, y - 2);
      ctx.bezierCurveTo(sx - s * 0.2, y - s * 0.4, sx + s * 0.2, y - s * 0.6, sx, y - s * (0.8 + heat * 0.4));
      ctx.stroke();
    }
  }
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  field(ctx, r);
}

/** Patty, hopping on: one foot lifted off the rock, the rock's glow under her. */
function patty(ctx: Ctx): void {
  // the rock under her glowing from her hot sole
  glowFast(ctx, PATTY.x, PATTY.y, PATTY.w * 0.7, '#ff7a30', 0.5);
  groundShadow(ctx, PATTY.x, PATTY.y + 1, PATTY.w * 0.4, 3, 0.6, '#000000');
  const f = litFoot(PATTY.id, STANCES.awe.pose, PATTY.w, farFoot(DUSK, { leg: 90, shin: '#6a4a6a', a: 0.3 }));
  drawLitFoot(ctx, f, { tilt: 0.06, sx: 1, sy: 1, lift: 0 }, PATTY.x, PATTY.y, PATTY.w);
}

export const SIZZLE_CARD: CardSceneSpec = {
  id: 'sizzle',
  frame: 'window',
  motion: 'idle',
  focus: { x: 290, y: 170, r: 110 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'patty', motion: 'sprite', box: { x: PATTY.x - 50, y: 20, w: 100, h: 136 }, draw: (ctx) => patty(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff0f0', 0.03, { warm: '#ffa070', cool: '#604070', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#08040a', 0.55),
};

registerCardScene(
  SIZZLE_CARD,
  rareLive({
    loop: 5,
    at: 2.4,
    dur: 1.6,
    sprites: { patty: 1 },
    setup(k) {
      const s = k.sprite('patty');
      s.pivot = [PATTY.x, PATTY.y];
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          // a crouch, a hop up off the hot rock, the landing's squash
          const pre = u < 0.12 ? bump(u / 0.12, 0.5) : 0;
          const v = Math.max(0, (u - 0.12) / 0.5);
          s.y = -bump(Math.min(1, v), 0.45) * 26;
          squash(s, u < 0.12 ? pre * 0.8 : u < 0.62 ? -bump(Math.min(1, v), 0.3) * 0.5 : spring((u - 0.62) / 0.38, 3, 0.05), 0.12);
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0.55) return;
          // as she lands: the newest print flares, a gout of steam puffs up off it and drifts
          const v = (u - 0.55) / 0.45;
          const f = bump(v, 0.15);
          glowFast(ctx, NEW.x, NEW.y, 60 * f, '#ffc060', 0.8 * f);
          glowFast(ctx, NEW.x, NEW.y, 16 * f, '#ffffff', f);
          for (let i = 0; i < 7; i++) {
            const a = -Math.PI / 2 + (i - 3) * 0.32;
            const d = 6 + Math.sqrt(v) * 34 * (0.6 + (i % 3) * 0.2);
            const x = NEW.x + Math.cos(a) * d * 0.9 + v * 10;
            const y = NEW.y - 4 + Math.sin(a) * d;
            const sz = 5 + Math.sqrt(v) * 11;
            const fa = (1 - v) * Math.min(1, v / 0.08);
            ctx.fillStyle = rgba('#a89098', 0.5 * fa);
            ctx.beginPath();
            ctx.arc(x, y + 1, sz, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = rgba('#f8e8e8', 0.85 * fa);
            ctx.beginPath();
            ctx.arc(x - sz * 0.15, y - sz * 0.15, sz * 0.8, 0, Math.PI * 2);
            ctx.fill();
          }
        },
      };
    },
  }),
);
