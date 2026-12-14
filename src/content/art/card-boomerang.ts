// Boomerang Peel's card (Rare: a still and one idle beat; the Rare gate, BP1, the outback). The red centre at
// sunset, seen from far off across the spinifex: a great red rock blazing in the last sun under a deep blue sky, a
// ghost gum white on the plain before it. A wooden pizza peel, thrown like a boomerang, has swung its long way round:
// its bright trail sweeps out over the rock, round behind the gum's trunk and back in low, to where it's whirling in
// on two small feet standing in the red dirt. Every few seconds it lands: BONK, a white flash and a ring of stars,
// both feet squash and hop, and the stars spin round them.
//
// Far to near: the sky, the rock, the plain, the trail's far sweep, the gum, the trail's near sweep (painted once);
// the peel (painted once, whirling); the feet (a sprite that squashes). Live: the beat (the bonk, the stars).

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { dizzy } from '../../art/scene/fx';
import { type R, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, drawLitFoot, farFoot, litFoot } from '../../art/scene/litFoot';
import { RARE_BUDGET, bump, rareLive, spring, squash } from '../../art/scene/rare';
import { skyFill, stars } from '../../art/scene/sky';
import { STANCES } from '../../art/style/figure';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
/** The plain's horizon (the rock's foot). */
const HY = 176;
/** The gum's trunk. */
const GUM = { x: 128, y: 262 };
/** The peel, whirling in, and the two feet it's coming for. */
const PEEL = { x: 354, y: 196, ang: -0.5 };
const FEET = [
  { id: 'dad', x: 410, y: 240, w: 50 },
  { id: 'tina', x: 466, y: 232, w: 44 },
];
/** Where it hits: between their tops. */
const BONK = { x: 432, y: 186 };
/** The trail: a far sweep out over the rock and round behind the gum, a near sweep back in low to the peel. */
const FAR: [number, number][] = [
  [560, 70],
  [340, 30],
  [120, 70],
  [92, 150],
];
const NEAR: [number, number][] = [
  [92, 150],
  [70, 214],
  [230, 226],
  [PEEL.x - 26, PEEL.y + 6],
];

/** The low sun from the left, the deep sky's blue in their shade. */
const SUNSET: FootLight = {
  key: { from: [-1, -0.3], lit: '#ffd0a0', shade: '#6a5a90' },
  wash: '#fff0e0',
  bounce: { col: '#e86a3a', a: 0.35, h: 0.35 },
  rims: [{ from: [-1, -0.2], col: '#ffb060', a: 0.9, w: 1.6 }],
};

const bez = (p: [number, number][], t: number): [number, number] => {
  const m = 1 - t;
  return [m ** 3 * p[0][0] + 3 * m * m * t * p[1][0] + 3 * m * t * t * p[2][0] + t ** 3 * p[3][0], m ** 3 * p[0][1] + 3 * m * m * t * p[1][1] + 3 * m * t * t * p[2][1] + t ** 3 * p[3][1]];
};

/** A stretch of the trail: a soft gold ribbon, brighter and wider towards the peel, sparkles along it. */
function trail(ctx: Ctx, r: R, p: [number, number][], a0: number, a1: number): void {
  ctx.lineCap = 'round';
  for (const [w, col, a] of [
    [12, '#ffb050', 0.18],
    [6, '#ffe0a0', 0.4],
    [2.2, '#ffffff', 0.85],
  ] as const) {
    for (let i = 0; i < 40; i++) {
      const [x0, y0] = bez(p, i / 40);
      const [x1, y1] = bez(p, (i + 1) / 40);
      const k = a0 + (a1 - a0) * (i / 40);
      ctx.strokeStyle = rgba(col, a * k);
      ctx.lineWidth = w * (0.5 + k * 0.7);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
  }
  for (let i = 0; i < 26; i++) {
    const t = r();
    const [x, y] = bez(p, t);
    const k = a0 + (a1 - a0) * t;
    glowFast(ctx, x + (r() - 0.5) * 10, y + (r() - 0.5) * 10, 3 + k * 3, '#fff4d0', 0.7 * k);
  }
}

function world(ctx: Ctx, r: R): void {
  // the sky: deep blue overhead going down to a gold-orange glow at the horizon
  skyFill(ctx, { x: 0, y: 0, w: W, h: HY + 4 }, [
    [0, '#0e1a48'],
    [0.45, '#2a3a78'],
    [0.8, '#8a6a8a'],
    [1, '#f0a060'],
  ]);
  stars(ctx, r, { x: 0, y: 0, w: W, h: 70 }, 30, '#e8eeff');
  // the great rock: a long red dome with sheer flanks and gullies, blazing on its sunlit face, plum in its shade
  const rock = (p: Path2D | CanvasRenderingContext2D) => {
    p.moveTo(150, HY + 2);
    p.bezierCurveTo(160, 120, 190, 98, 250, 96);
    p.bezierCurveTo(330, 90, 430, 92, 476, 104);
    p.bezierCurveTo(508, 114, 520, 150, 532, HY + 2);
    p.closePath();
  };
  solid(ctx, rock, { x: 150, y: 90, w: 382, h: HY - 88 }, 'stone', '#d0502a', { line: CARD_LINE * 0.8, depth: 0.3 });
  const rp = new Path2D();
  rock(rp);
  ctx.save();
  ctx.clip(rp);
  const lg = ctx.createLinearGradient(150, 0, 532, 0);
  lg.addColorStop(0, rgba('#ffb060', 0.5));
  lg.addColorStop(0.5, rgba('#ff7a3a', 0.1));
  lg.addColorStop(1, rgba('#5a1a3a', 0.55));
  ctx.fillStyle = lg;
  ctx.fillRect(150, 88, 382, HY - 86);
  // gullies down its flanks: dark streaks, lit edges, a few caves
  for (let i = 0; i < 22; i++) {
    const x = 170 + i * 16 + r() * 8;
    const top = 98 + Math.abs(x - 330) * 0.06 + r() * 10;
    ctx.strokeStyle = rgba('#5a1a1a', 0.45);
    ctx.lineWidth = 2 + r() * 2;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.quadraticCurveTo(x + (r() - 0.5) * 10, (top + HY) / 2, x + (r() - 0.5) * 6, HY);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffc890', 0.25);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 2, top + 2);
    ctx.lineTo(x - 3, HY);
    ctx.stroke();
  }
  for (const [x, y, w] of [[230, 150, 16], [300, 158, 10], [420, 146, 18], [470, 160, 12]] as const) {
    ctx.fillStyle = rgba('#3a0e1a', 0.7);
    ctx.beginPath();
    ctx.ellipse(x, y, w, w * 0.45, 0, Math.PI, 0);
    ctx.fill();
  }
  ctx.restore();
  // the plain: red dirt in the last light, the rock's long shadow, spinifex tufts, stones
  const pg = ctx.createLinearGradient(0, HY, 0, H);
  pg.addColorStop(0, '#c8603a');
  pg.addColorStop(0.4, '#9a3e28');
  pg.addColorStop(1, '#5a2420');
  ctx.fillStyle = pg;
  ctx.fillRect(0, HY, W, H - HY);
  ctx.fillStyle = rgba('#3a1a2a', 0.3);
  ctx.fillRect(0, HY, W, 10);
  for (let i = 0; i < 70; i++) {
    const y = HY + 6 + r() ** 1.4 * (H - HY);
    const k = (y - HY) / (H - HY);
    const x = r() * W;
    const s = 3 + k * 14;
    groundShadow(ctx, x + s * 0.9, y + 1, s * 1.2, s * 0.25, 0.35, '#3a1018');
    ctx.strokeStyle = mix('#c8b060', '#7a8a4a', r());
    ctx.lineWidth = 0.8 + k;
    ctx.beginPath();
    for (let j = 0; j < 9; j++) {
      const a = -Math.PI / 2 + (j - 4) * 0.22;
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * s * 1.1, y + Math.sin(a) * s);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 40; i++) {
    const y = HY + 8 + r() * (H - HY);
    ctx.fillStyle = rgba('#e8a070', 0.5);
    ctx.fillRect(r() * W, y, 2, 1.2);
  }
  // the trail's far sweep (the gum stands in front of it)
  trail(ctx, r, FAR, 0.35, 0.6);
  gum(ctx, r);
  // the near sweep, in front of the gum, back in low to the peel
  trail(ctx, r, NEAR, 0.6, 1);
  peel(ctx);
}

/** The ghost gum: a white trunk forking up, lit gold on its sunward side, olive leaf clouds, its shadow on the dirt. */
function gum(ctx: Ctx, r: R): void {
  const { x, y } = GUM;
  groundShadow(ctx, x + 50, y + 2, 70, 6, 0.4, '#3a1018');
  // its limbs: smooth white bark tapering up, the sun's gold down their left, the sky's blue down their right
  const limb = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w0: number, w1: number) => {
    const n = 14;
    for (const [dx, col, k] of [
      [0, '#3a3040', 1.25],
      [0, '#e8e0d4', 1],
      [-0.45, '#ffc880', 0.35],
      [0.5, '#8a90b8', 0.3],
    ] as const) {
      for (let i = 0; i < n; i++) {
        const t0 = i / n;
        const t1 = (i + 1) / n;
        const q = (t: number) => [(1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1];
        const [ax, ay] = q(t0);
        const [bx, by] = q(t1);
        const w = (w0 + (w1 - w0) * t0) * 2;
        ctx.strokeStyle = col;
        ctx.lineWidth = w * k;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ax + dx * w, ay);
        ctx.lineTo(bx + dx * w, by);
        ctx.stroke();
      }
    }
  };
  limb(x, y, x - 6, 200, x - 2, 150, 8, 6);
  limb(x - 2, 154, x - 10, 110, x - 40, 78, 5.5, 2.5);
  limb(x - 2, 154, x + 10, 104, x + 32, 70, 5.5, 2.5);
  limb(x + 18, 104, x + 40, 84, x + 66, 70, 3, 1.5);
  // leaf clouds: olive clumps, lit gold on top
  for (const [cx, cy, s] of [[x - 44, 70, 30], [x + 36, 58, 34], [x + 70, 66, 22], [x - 10, 50, 26], [x + 6, 84, 20]] as const) {
    for (let i = 0; i < 9; i++) {
      const lx = cx + (r() - 0.5) * s * 1.4;
      const ly = cy + (r() - 0.5) * s * 0.6;
      ctx.fillStyle = mix('#3a5a3a', '#6a7a4a', r());
      ctx.beginPath();
      ctx.ellipse(lx, ly, s * 0.4, s * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba('#e8c070', 0.35);
      ctx.beginPath();
      ctx.ellipse(lx - s * 0.08, ly - s * 0.1, s * 0.28, s * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** The peel whirling: a wooden pizza peel (paddle and handle) mid-spin, blurred arcs round it. */
function peel(ctx: Ctx): void {
  const { x, y, ang } = PEEL;
  // its whirl: faint arcs round its middle
  ctx.strokeStyle = rgba('#fff0d0', 0.5);
  ctx.lineWidth = 2;
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.ellipse(x, y, 40 - k * 6, 15 - k * 2, ang * 0.3, -0.4 + k * 2.1, 1.0 + k * 2.1);
    ctx.stroke();
  }
  glowFast(ctx, x, y, 40, '#ffd080', 0.3);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(1, 0.62);
  // the handle
  solid(ctx, (p) => p.roundRect(-40, -3.5, 34, 7, 3), { x: -40, y: -3.5, w: 34, h: 7 }, 'wood', '#a8743a', { line: 1.6 });
  // the paddle: wide, square-shouldered, a rounded front
  solid(ctx, (p) => {
    p.moveTo(-8, -6);
    p.lineTo(4, -18);
    p.lineTo(34, -18);
    p.quadraticCurveTo(44, -18, 44, -8);
    p.lineTo(44, 8);
    p.quadraticCurveTo(44, 18, 34, 18);
    p.lineTo(4, 18);
    p.lineTo(-8, 6);
    p.closePath();
  }, { x: -8, y: -18, w: 52, h: 36 }, 'wood', '#d8a060', { line: 1.8 });
  ctx.strokeStyle = rgba('#7a4a20', 0.4);
  ctx.lineWidth = 0.8;
  for (const gy of [-10, -2, 6, 13]) {
    ctx.beginPath();
    ctx.moveTo(6, gy);
    ctx.lineTo(42, gy + 1);
    ctx.stroke();
  }
  ctx.fillStyle = rgba('#3a1a0a', 0.3);
  ctx.beginPath();
  ctx.arc(26, 2, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The two feet in the dirt, looking up at it coming. */
function feet(ctx: Ctx): void {
  for (const f of FEET) {
    groundShadow(ctx, f.x + 14, f.y + 1, f.w * 0.55, 4, 0.5, '#3a1018');
    const lf = litFoot(f.id, STANCES.awe.pose, f.w, farFoot(SUNSET, { shin: '#4a3a6a' }));
    drawLitFoot(ctx, lf, { tilt: 0, sx: 1, sy: 1, lift: 0 }, f.x, f.y, f.w);
  }
}

export const BOOMERANG_CARD: CardSceneSpec = {
  id: 'boomerang',
  frame: 'window',
  motion: 'idle',
  focus: { x: 380, y: 190, r: 100 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'feet', motion: 'sprite', box: { x: 370, y: 120, w: 130, h: 126 }, draw: (ctx) => feet(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff0e0', 0.03, { warm: '#ffa060', cool: '#4050a0', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#0a0610', 0.55),
};

registerCardScene(
  BOOMERANG_CARD,
  rareLive({
    loop: 5.2,
    at: 2.6,
    dur: 1.8,
    sprites: { feet: 1 },
    setup(k) {
      const ft = k.sprite('feet');
      ft.pivot = [438, 240];
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          // BONK: squashed down, then a hop, then a wobble
          const v = Math.max(0, (u - 0.08) / 0.92);
          squash(ft, u < 0.08 ? 0 : spring(v, 4, 0.03), 0.14);
          ft.y = -bump(Math.max(0, (v - 0.12) / 0.88), 0.3) * 14;
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // the bonk: a white flash and a starburst of lines, then the stars spinning round their heads
          const f = bump(u, 0.06);
          glowFast(ctx, BONK.x, BONK.y, 50 * f, '#ffffff', 0.9 * f);
          ctx.strokeStyle = rgba('#fff8e0', f);
          ctx.lineWidth = 2.2;
          ctx.lineCap = 'round';
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(BONK.x + Math.cos(a) * 12, BONK.y + Math.sin(a) * 12);
            ctx.lineTo(BONK.x + Math.cos(a) * (18 + 16 * f), BONK.y + Math.sin(a) * (18 + 16 * f));
            ctx.stroke();
          }
          const sa = Math.min(1, u / 0.12) * Math.min(1, (1 - u) / 0.25);
          ctx.globalAlpha = sa;
          dizzy(ctx, 412, 176 + ft.y, 24, 3, u * 2.5, '#ffe066');
          dizzy(ctx, 466, 170 + ft.y, 20, 3, u * 2.5 + 0.5, '#ffe066');
          ctx.globalAlpha = 1;
        },
      };
    },
  }),
);
