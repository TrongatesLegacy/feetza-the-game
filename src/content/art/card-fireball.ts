// Fireball's card (Rare: a still and one idle beat; the Rare gate, FB1, the comet). A crooked hill village of slate
// roofs and timbered gables on a deep blue night, seen from up among its chimneys: a great fireball tears across the
// sky on a bold diagonal, its burning head low over the far roofs and its tail streaming back up out of the corner,
// lighting every roof's face orange. A row of the village's feet stand along the long ridge of the nearest roof to
// watch it go, dark against the sky, its fire on their rims and their tops. Every few seconds the fireball flares:
// the sky flashes orange, a shower of embers breaks off its head and the watchers hop.
//
// Far to near: the sky and the fireball, the far roofs, the near roof (painted once); the watchers (a sprite that
// hops). Live: the beat (the flare, the embers).

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { type R, glowFast, solid } from '../../art/scene/kit';
import { type FootLight, drawLitFoot, litFoot } from '../../art/scene/litFoot';
import { softly } from '../../art/scene/paint';
import { RARE_BUDGET, bump, rareLive, spring, squash } from '../../art/scene/rare';
import { skyFill, stars } from '../../art/scene/sky';
import { STANCES } from '../../art/style/figure';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
/** The fireball's head and the way it's going (its tail streams back the other way). */
const BALL = { x: 372, y: 104, r: 22, ang: 0.5 };
/** The near roof's ridge (the watchers stand on it). */
const RY = 214;
/** The watchers along the ridge, left to right. */
const CROWD = [
  { id: 'bob', x: 98, w: 30 },
  { id: 'tina', x: 138, w: 28 },
  { id: 'harold', x: 182, w: 32 },
  { id: 'patty', x: 222, w: 27 },
  { id: 'clara', x: 262, w: 30 },
  { id: 'baby', x: 296, w: 24 },
  { id: 'tony', x: 336, w: 31 },
  { id: 'dad', x: 378, w: 29 },
  { id: 'sneaker', x: 418, w: 30 },
  { id: 'stan', x: 458, w: 28 },
];

/** Against the sky: the night on their fronts, the fireball's fire on their tops and up-left edges. */
const WATCH: FootLight = {
  key: { from: [0.4, -0.9], lit: '#ffc890', shade: '#5a5a7a' },
  wash: '#a8a0c0',
  rims: [
    { from: [0.5, -0.9], col: '#ffa040', a: 1, w: 1.8 },
    { from: [-0.8, -0.3], col: '#8aa8ff', a: 0.5, w: 1.2 },
  ],
};

/** A point along the fireball's track, d units back from its head. */
const back = (d: number): [number, number] => [BALL.x - Math.cos(BALL.ang) * d, BALL.y - Math.sin(BALL.ang) * d];

// ——— the sky and the fireball ———

function sky(ctx: Ctx, r: R): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: H }, [
    [0, '#081430'],
    [0.5, '#12284a'],
    [0.8, '#2a3a5a'],
    [1, '#3a3a50'],
  ]);
  stars(ctx, r, { x: 0, y: 0, w: W, h: 170 }, 110, '#e8f0ff');
  // the fireball's light over the whole sky, strongest round its head
  glowFast(ctx, BALL.x, BALL.y, 330, '#ff7a28', 0.32);
  glowFast(ctx, BALL.x, BALL.y, 140, '#ffb050', 0.4);
  // its tail: a long streaming band back up out of the top-left corner, flame then smoke, wider as it goes
  softly(ctx, { x: -40, y: -60, w: 460, h: 220 }, (g) => {
    for (let i = 0; i < 60; i++) {
      const t = i / 60;
      const [x, y] = back(t * 520);
      const s = 14 + t * 46;
      g.fillStyle = rgba(mix('#4a3a4a', '#2a2a40', t), 0.25 * (1 - t));
      g.beginPath();
      g.arc(x + (r() - 0.5) * s * 0.6, y - s * 0.3 + (r() - 0.5) * s * 0.4, s, 0, Math.PI * 2);
      g.fill();
    }
  }, 0.35);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 70; i++) {
    const t = (i / 70) ** 1.4;
    const [x, y] = back(18 + t * 460);
    const s = BALL.r * (1 - t * 0.5) * (0.8 + r() * 0.4);
    const col = t < 0.15 ? '#ffe8a0' : t < 0.45 ? '#ff9a30' : '#d8401a';
    glowFast(ctx, x + (r() - 0.5) * s * 0.5, y + (r() - 0.5) * s * 0.5, s * 1.4, col, 0.35 * (1 - t) + 0.05);
  }
  ctx.restore();
  // sparks shed along the tail
  ctx.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const t = r() ** 1.4;
    const [x, y] = back(24 + t * 380);
    const ox = (r() - 0.5) * 40 * (0.3 + t);
    const oy = (r() - 0.3) * 40 * (0.3 + t);
    ctx.strokeStyle = rgba(r() < 0.4 ? '#fff4c0' : '#ffa040', 0.9 * (1 - t));
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x + ox, y + oy);
    ctx.lineTo(x + ox - Math.cos(BALL.ang) * 5, y + oy - Math.sin(BALL.ang) * 5);
    ctx.stroke();
  }
  // the head: a churning ball of fire, white-hot at its heart, a lobed orange skin
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rr = BALL.r * (0.55 + r() * 0.25);
    ctx.fillStyle = rgba(i % 2 ? '#ff7a20' : '#ffa030', 0.9);
    ctx.beginPath();
    ctx.arc(BALL.x + Math.cos(a) * BALL.r * 0.5, BALL.y + Math.sin(a) * BALL.r * 0.5, rr, 0, Math.PI * 2);
    ctx.fill();
  }
  glowFast(ctx, BALL.x, BALL.y, BALL.r * 1.6, '#ffd070', 0.9);
  glowFast(ctx, BALL.x - 3, BALL.y - 3, BALL.r * 0.8, '#ffffff', 1);
}

// ——— the village ———

/** A roof seen across: a slate slope from its ridge, its gable end timbered, a chimney; lit orange on the faces
 *  turned to the fireball. */
function gable(ctx: Ctx, r: R, x: number, y: number, w: number, h: number, depth: number, lit: number): void {
  const air = (c: string) => mix(c, '#1a2a4a', depth);
  // the house's front under its roof: dark timbers on pale plaster, a lit window
  solid(ctx, (p) => p.rect(x - w / 2, y, w, h), { x: x - w / 2, y, w, h }, 'stone', air('#a89a88'), { line: CARD_LINE * (1 - depth * 0.6), depth: 0.2 + depth * 0.6 });
  ctx.strokeStyle = air('#3a2a20');
  ctx.lineWidth = 2.4 * (1 - depth * 0.5);
  for (let k = 1; k < 4; k++) {
    ctx.beginPath();
    ctx.moveTo(x - w / 2 + (k * w) / 4, y);
    ctx.lineTo(x - w / 2 + (k * w) / 4, y + h);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y + h * 0.5);
  ctx.lineTo(x + w / 2, y + h * 0.5);
  ctx.stroke();
  ctx.fillStyle = mix('#ffc870', '#806050', depth * 0.6);
  ctx.fillRect(x - w * 0.12, y + h * 0.15, w * 0.12, h * 0.26);
  glowFast(ctx, x - w * 0.06, y + h * 0.28, w * 0.2, '#ffb050', 0.3 * (1 - depth));
  // the roof: a steep slate gable over it
  solid(ctx, (p) => {
    p.moveTo(x - w / 2 - 6, y + 2);
    p.lineTo(x, y - w * 0.62);
    p.lineTo(x + w / 2 + 6, y + 2);
    p.closePath();
  }, { x: x - w / 2 - 6, y: y - w * 0.62, w: w + 12, h: w * 0.62 + 2 }, 'stone', air('#4a5468'), { line: CARD_LINE * (1 - depth * 0.6), depth: 0.2 + depth * 0.6 });
  // its face to the fireball lit orange
  ctx.fillStyle = rgba('#ff8a3a', 0.35 * lit);
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 6, y + 2);
  ctx.lineTo(x, y - w * 0.62);
  ctx.lineTo(x, y + 2);
  ctx.closePath();
  ctx.fill();
  // slate courses
  ctx.strokeStyle = rgba('#1a2030', 0.35);
  ctx.lineWidth = 0.8;
  for (let k = 1; k < 5; k++) {
    const yy = y - w * 0.62 + (k / 5) * (w * 0.62);
    const hw = (k / 5) * (w / 2 + 6);
    ctx.beginPath();
    ctx.moveTo(x - hw, yy);
    ctx.lineTo(x + hw, yy);
    ctx.stroke();
  }
  // a chimney
  if (r() < 0.6) {
    const cx = x + w * (r() < 0.5 ? -0.22 : 0.22);
    const cy = y - w * 0.62 * (1 - Math.abs(cx - x) / (w / 2 + 6)) - 10;
    solid(ctx, (p) => p.rect(cx - 5, cy, 10, 18), { x: cx - 5, y: cy, w: 10, h: 18 }, 'stone', air('#8a5a48'), { line: 1, depth: 0.3 + depth * 0.5 });
  }
}

function village(ctx: Ctx, r: R): void {
  // the far roofs climbing the hill, hazy blue, lit orange on their tops
  const far: [number, number, number][] = [];
  for (let i = 0; i < 13; i++) far.push([10 + i * 44 + r() * 14, 176 + Math.sin(i * 1.3) * 8 - (i > 6 ? (i - 6) * 3 : 0), 34 + r() * 12]);
  for (const [x, y, w] of far) gable(ctx, r, x, y, w, 30, 0.6, 0.8);
  // a church spire up on the hill behind
  solid(ctx, (p) => {
    p.moveTo(500, 168);
    p.lineTo(514, 100);
    p.lineTo(528, 168);
    p.closePath();
  }, { x: 500, y: 100, w: 28, h: 68 }, 'stone', '#3a4460', { line: 1.2, depth: 0.7 });
  // the middle row, nearer and lit
  for (let i = 0; i < 8; i++) gable(ctx, r, 30 + i * 72 + r() * 10, 204 + (i % 2) * 6, 56 + r() * 10, 40, 0.3, 1);
  // the near roof: one long slate slope from its ridge down out of the picture, a dormer, a chimney stack
  const roof = (p: Path2D | CanvasRenderingContext2D) => {
    p.moveTo(-10, RY + 4);
    p.lineTo(W + 10, RY - 2);
    p.lineTo(W + 10, H + 10);
    p.lineTo(-10, H + 10);
    p.closePath();
  };
  const rp = new Path2D();
  roof(rp);
  const rg = ctx.createLinearGradient(0, RY, 0, H);
  rg.addColorStop(0, '#3e4a64');
  rg.addColorStop(1, '#222a3c');
  ctx.fillStyle = rg;
  ctx.fill(rp);
  // the slates: rows of rounded tiles, each overlapping the row below, closer together near the ridge, each its own
  // tone, a lit lower edge
  ctx.save();
  ctx.clip(rp);
  for (let k = 0; k < 12; k++) {
    const t0 = (k / 12) ** 1.35;
    const y = RY + 2 + t0 * (H - RY + 10);
    const th = 4 + k * 1.6;
    const tw = 14 + k * 3;
    for (let x = -10 + (k % 2) * (tw / 2); x < W + 10; x += tw) {
      const yy = y - (x / W) * 6;
      ctx.fillStyle = mix('#2e3850', '#4a5674', r());
      ctx.beginPath();
      ctx.roundRect(x + 0.6, yy, tw - 1.2, th, [0, 0, 3, 3]);
      ctx.fill();
      ctx.fillStyle = rgba('#141a28', 0.55);
      ctx.fillRect(x + 0.6, yy + th - 1.2, tw - 1.2, 1.2);
      ctx.fillStyle = rgba('#8aa0c8', 0.18);
      ctx.fillRect(x + 1.5, yy + 0.5, tw - 3, 1);
    }
  }
  // moss in the corners of a few slates
  for (let i = 0; i < 30; i++) {
    ctx.fillStyle = rgba('#5a6a3a', 0.3);
    ctx.beginPath();
    ctx.arc(r() * W, RY + 20 + r() * (H - RY), 2 + r() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // the fireball's light raking across the slope, fading down it
  const lg = ctx.createLinearGradient(0, RY, 0, H);
  lg.addColorStop(0, rgba('#ff9a4a', 0.35));
  lg.addColorStop(0.5, rgba('#ff9a4a', 0.08));
  lg.addColorStop(1, rgba('#ff9a4a', 0));
  ctx.fillStyle = lg;
  ctx.fillRect(0, RY - 4, W, H - RY + 4);
  // the ridge's lead capping, catching the fire
  ctx.strokeStyle = '#2a3040';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-10, RY + 3);
  ctx.lineTo(W + 10, RY - 3);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffb070', 0.8);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-10, RY + 1);
  ctx.lineTo(W + 10, RY - 5);
  ctx.stroke();
  // a chimney stack on the right end, its pots
  solid(ctx, (p) => p.rect(500, RY - 40, 40, 44), { x: 500, y: RY - 40, w: 40, h: 44 }, 'stone', '#7a4a3a', { line: CARD_LINE });
  for (const px of [506, 522]) solid(ctx, (p) => p.rect(px, RY - 52, 10, 14), { x: px, y: RY - 52, w: 10, h: 14 }, 'stone', '#b0603a', { line: 1.2 });
  ctx.fillStyle = rgba('#ff9a4a', 0.4);
  ctx.fillRect(500, RY - 40, 14, 44);
  // a dormer low on the slope, its window lit
  solid(ctx, (p) => {
    p.moveTo(70, 262);
    p.lineTo(70, 240);
    p.lineTo(100, 222);
    p.lineTo(130, 240);
    p.lineTo(130, 262);
    p.closePath();
  }, { x: 70, y: 222, w: 60, h: 40 }, 'stone', '#8a8070', { line: CARD_LINE });
  ctx.fillStyle = '#ffd080';
  ctx.fillRect(86, 242, 28, 18);
  ctx.strokeStyle = '#3a2a20';
  ctx.lineWidth = 2;
  ctx.strokeRect(86, 242, 28, 18);
  ctx.beginPath();
  ctx.moveTo(100, 242);
  ctx.lineTo(100, 260);
  ctx.stroke();
  glowFast(ctx, 100, 252, 36, '#ffb050', 0.3);
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  village(ctx, r);
}

/** The watchers along the ridge, standing on the lead, dark against the sky with the fire on them. */
function watchers(ctx: Ctx): void {
  for (const f of CROWD) {
    const y = RY + 2 - (f.x / W) * 6;
    const lf = litFoot(f.id, STANCES.awe.pose, f.w, { leg: 200, light: { ...WATCH, shin: { col: '#202040', a: 0.55, to: 420 }, fade: [440, 360] } });
    drawLitFoot(ctx, lf, { tilt: 0, sx: 1, sy: 1, lift: 0 }, f.x, y, f.w);
  }
}

export const FIREBALL_CARD: CardSceneSpec = {
  id: 'fireball',
  frame: 'window',
  motion: 'idle',
  focus: { x: 330, y: 150, r: 118 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'crowd', motion: 'sprite', box: { x: 70, y: 100, w: 420, h: 120 }, draw: (ctx) => watchers(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff0e0', 0.03, { warm: '#ffa060', cool: '#4060a0', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#040818', 0.55),
};

registerCardScene(
  FIREBALL_CARD,
  rareLive({
    loop: 5.6,
    at: 3,
    dur: 1.5,
    sprites: { crowd: 1 },
    setup(k) {
      const crowd = k.sprite('crowd');
      crowd.pivot = [280, RY];
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          // the watchers hop as it flares
          const v = Math.max(0, (u - 0.1) / 0.9);
          crowd.y = -bump(v, 0.2) * 9;
          squash(crowd, spring(v, 3, 0.05) * 0.5, 0.05);
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // the flare: the head swells white, the sky flashes orange
          const f = bump(u, 0.1);
          glowFast(ctx, BALL.x, BALL.y, 260 * f, '#ff8a30', 0.45 * f);
          glowFast(ctx, BALL.x, BALL.y, 60 * f, '#fff0c0', 0.95 * f);
          // embers breaking off the head, flung out along its way and falling
          ctx.lineCap = 'round';
          for (let i = 0; i < 26; i++) {
            const a = BALL.ang + (((i * 41) % 26) / 26 - 0.5) * 2.4;
            const sp = 50 + ((i * 17) % 7) * 18;
            const x = BALL.x + Math.cos(a) * sp * u;
            const y = BALL.y + Math.sin(a) * sp * u + 60 * u * u;
            const fa = (1 - u) ** 1.1 * Math.min(1, u / 0.05);
            glowFast(ctx, x, y, 6, '#ffa040', 0.6 * fa);
            ctx.strokeStyle = rgba(i % 3 ? '#ffd070' : '#ffffff', 0.95 * fa);
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x - Math.cos(a) * 6, y - Math.sin(a) * 6 - 2);
            ctx.stroke();
          }
        },
      };
    },
  }),
);
