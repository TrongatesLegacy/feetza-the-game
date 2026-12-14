// Rush Order's card (Rare: a still and one idle beat; the Rare gate, RO1, the rocket). A suburban back garden at a
// violet dusk, seen from the far end by the shed: a pizza box strapped with parcel tape to a big firework rocket has
// just roared off its launch stand in the middle of the lawn, and climbs away up the sky on a fizzing gold trail of
// sparks that curls down to the stand in a cloud of smoke lit orange. Three small feet on the lawn lean away from the
// blast with their toes curled. Every few seconds the rocket's motor stutters and kicks: a jolt up, a fat flare at its
// tail and a spit of sparks.
//
// Far to near: the sky, the rooftops and the garden, the trail and the smoke (painted once), the feet (painted
// once); the rocket (a sprite that jolts). Live: the beat (the flare and the sparks).

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { type R, glowFast, groundShadow, lightPool, solid } from '../../art/scene/kit';
import { softly } from '../../art/scene/paint';
import { type FootLight, drawLitFoot, farFoot, litFoot } from '../../art/scene/litFoot';
import { RARE_BUDGET, bump, rareLive, spring } from '../../art/scene/rare';
import { skyFill, stars } from '../../art/scene/sky';
import { STANCES } from '../../art/style/figure';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
/** The lawn's far edge (the fence's foot). */
const GY = 196;
/** The launch stand on the lawn, and the rocket climbing away (its tail, its heading). */
const STAND = { x: 236, y: 238 };
const ROCKET = { x: 350, y: 112, ang: -1.18, len: 92 };
/** The trail from the stand up to the rocket's tail: a curve (the rocket swung right as it left). */
const TRAIL: [number, number][] = [
  [STAND.x, STAND.y - 26],
  [STAND.x + 8, 170],
  [STAND.x + 56, 128],
  [ROCKET.x - 10, ROCKET.y + 34],
];
const FEET = [
  { id: 'tina', x: 108, y: 258, w: 40, flip: false, tilt: -0.16 },
  { id: 'harold', x: 410, y: 232, w: 34, flip: true, tilt: 0.16 },
  { id: 'baby', x: 470, y: 268, w: 38, flip: true, tilt: 0.2 },
];

/** The dusk's violet from above, the rocket's fire on their fronts. */
const DUSK: FootLight = {
  key: { from: [0.2, -0.7], lit: '#ffd8a8', shade: '#6a5a90' },
  wash: '#e8d8f0',
  bounce: { col: '#ff9a40', a: 0.35, h: 0.4 },
  rims: [{ from: [-0.8, -0.4], col: '#c8a0ff', a: 0.7, w: 1.4 }],
};

/** A point along the trail's curve (a cubic through its four points), t 0 at the stand … 1 at the rocket. */
function trailAt(t: number): [number, number] {
  const [a, b, c, d] = TRAIL;
  const m = 1 - t;
  return [m ** 3 * a[0] + 3 * m * m * t * b[0] + 3 * m * t * t * c[0] + t ** 3 * d[0], m ** 3 * a[1] + 3 * m * m * t * b[1] + 3 * m * t * t * c[1] + t ** 3 * d[1]];
}

// ——— the garden ———

function world(ctx: Ctx, r: R): void {
  // a violet dusk: deep indigo overhead to violet, a rose band low down
  skyFill(ctx, { x: 0, y: 0, w: W, h: GY }, [
    [0, '#1e1442'],
    [0.45, '#4a2a72'],
    [0.78, '#8a4a8a'],
    [1, '#e88aa8'],
  ]);
  stars(ctx, r, { x: 0, y: 0, w: W, h: 90 }, 40, '#f0e8ff');
  // a thin moon
  ctx.fillStyle = '#fff4e0';
  ctx.beginPath();
  ctx.arc(96, 46, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a1a4a';
  ctx.beginPath();
  ctx.arc(102, 42, 11, 0, Math.PI * 2);
  ctx.fill();
  glowFast(ctx, 92, 48, 30, '#f0e0ff', 0.25);
  // the rooftops across the back: dark violet, chimneys and a TV aerial, warm windows lit
  ctx.fillStyle = '#2a1c3a';
  ctx.beginPath();
  ctx.moveTo(0, GY);
  const roofs: [number, number, number][] = [
    [0, 150, 70],
    [70, 136, 90],
    [160, 158, 70],
    [300, 142, 96],
    [396, 154, 60],
    [456, 132, 104],
  ];
  for (const [x, y, w] of roofs) {
    ctx.lineTo(x, y + 18);
    ctx.lineTo(x + w * 0.5, y);
    ctx.lineTo(x + w, y + 18);
  }
  ctx.lineTo(W, GY);
  ctx.closePath();
  ctx.fill();
  for (const [x, y, w] of roofs) {
    ctx.fillStyle = '#2a1c3a';
    ctx.fillRect(x + w * 0.7, y + 2, 8, 14);
    ctx.fillStyle = rgba('#ffc870', 0.9);
    ctx.fillRect(x + w * 0.25, y + 30, 9, 8);
    if (w > 80) ctx.fillRect(x + w * 0.62, y + 32, 9, 8);
    glowFast(ctx, x + w * 0.25 + 4, y + 34, 10, '#ffb050', 0.3);
  }
  ctx.strokeStyle = '#2a1c3a';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(352, 142);
  ctx.lineTo(352, 118);
  ctx.moveTo(340, 124);
  ctx.lineTo(364, 124);
  ctx.moveTo(343, 118);
  ctx.lineTo(361, 118);
  ctx.stroke();
  // a tree's dark crown on the left over the fence
  ctx.fillStyle = '#22183a';
  for (let i = 0; i < 14; i++) {
    ctx.beginPath();
    ctx.arc(20 + r() * 70, 120 + r() * 50, 16 + r() * 14, 0, Math.PI * 2);
    ctx.fill();
  }
  // the fence across the back: lapped boards catching the last of the sky
  solid(ctx, (p) => p.rect(-4, GY - 34, W + 8, 36), { x: -4, y: GY - 34, w: W + 8, h: 36 }, 'wood', '#5a4058', { line: CARD_LINE * 0.6, depth: 0.5 });
  ctx.strokeStyle = rgba('#1e1428', 0.6);
  ctx.lineWidth = 1;
  for (let x = 6; x < W; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, GY - 33);
    ctx.lineTo(x, GY);
    ctx.stroke();
  }
  ctx.fillStyle = rgba('#e8a0c0', 0.25);
  ctx.fillRect(0, GY - 34, W, 2);
  // the shed on the right: its window lit, a watering can by its door
  solid(ctx, (p) => {
    p.moveTo(470, GY + 6);
    p.lineTo(470, GY - 50);
    p.lineTo(520, GY - 76);
    p.lineTo(570, GY - 50);
    p.lineTo(570, GY + 6);
    p.closePath();
  }, { x: 470, y: GY - 76, w: 100, h: 82 }, 'wood', '#4a5a48', { line: CARD_LINE * 0.7, depth: 0.4 });
  ctx.fillStyle = '#ffd890';
  ctx.fillRect(488, GY - 40, 20, 16);
  ctx.strokeStyle = '#3a3028';
  ctx.lineWidth = 2;
  ctx.strokeRect(488, GY - 40, 20, 16);
  glowFast(ctx, 498, GY - 32, 24, '#ffc060', 0.35);
  // the lawn: deep blue-green in the dusk, stripes from the mower, lit orange round the stand
  const lg = ctx.createLinearGradient(0, GY, 0, H);
  lg.addColorStop(0, '#2a3a40');
  lg.addColorStop(1, '#1e3428');
  ctx.fillStyle = lg;
  ctx.fillRect(0, GY, W, H - GY);
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = rgba(i % 2 ? '#4a6a50' : '#14281e', 0.25);
    ctx.beginPath();
    ctx.moveTo(W / 2 + (i - 3.5) * 30, GY);
    ctx.lineTo(W / 2 + (i - 2.5) * 30, GY);
    ctx.lineTo(W / 2 + (i - 2.5) * 170, H);
    ctx.lineTo(W / 2 + (i - 3.5) * 170, H);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 160; i++) {
    const y = GY + r() * (H - GY);
    const x = r() * W;
    ctx.strokeStyle = rgba(r() < 0.5 ? '#5a7a5a' : '#0e2018', 0.2);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (r() - 0.5) * 3, y - 1.5 - ((y - GY) / (H - GY)) * 2.5);
    ctx.stroke();
  }
  lightPool(ctx, STAND.x, STAND.y, 170, 46, '#ff9a40', 0.45);
  lightPool(ctx, STAND.x + 40, GY - 10, 220, 60, '#ffb060', 0.2);
  // a flowerbed along the fence: dark mounds with a few pale blooms
  for (let i = 0; i < 26; i++) {
    const x = r() * W;
    ctx.fillStyle = '#1a2a24';
    ctx.beginPath();
    ctx.arc(x, GY + 2, 8 + r() * 8, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = rgba(r() < 0.5 ? '#f0d0e8' : '#ffe0a0', 0.7);
    ctx.beginPath();
    ctx.arc(x + (r() - 0.5) * 8, GY - 4 - r() * 6, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  stand(ctx);
  trail(ctx, r);
  feet(ctx);
}

/** The launch stand: a wooden A-frame with a steel tube, scorched, in its own smoke. */
function stand(ctx: Ctx): void {
  const { x, y } = STAND;
  groundShadow(ctx, x, y + 2, 26, 5, 0.5, '#0a0a10');
  ctx.strokeStyle = '#3a2618';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 18, y);
  ctx.lineTo(x, y - 34);
  ctx.lineTo(x + 18, y);
  ctx.stroke();
  ctx.strokeStyle = '#c08048';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x - 17, y - 1);
  ctx.lineTo(x - 1, y - 32);
  ctx.stroke();
  solid(ctx, (p) => p.rect(x - 3, y - 44, 6, 30), { x: x - 3, y: y - 44, w: 6, h: 30 }, 'chrome', '#8a8a98', { line: 1.2 });
}

/** The trail: smoke billowing off the stand, lit orange from inside, a gold river of sparks curving up to the rocket. */
function trail(ctx: Ctx, r: R): void {
  softly(ctx, { x: 120, y: 60, w: 320, h: 200 }, (g) => smoke(g, r), 0.4);
  sparks(ctx, r);
}

/** The smoke off the stand and along the trail. */
function smoke(ctx: Ctx, r: R): void {
  // smoke: lobes along the trail, thick at the stand, thinning up the sky; lit from the fire, violet on top
  for (let i = 0; i < 40; i++) {
    const t = (i / 40) ** 1.3;
    const [x, y] = trailAt(t);
    const s = (1 - t) * 30 + 6 + r() * 8;
    const ox = (r() - 0.5) * s * 1.2;
    const oy = (r() - 0.5) * s * 0.6;
    ctx.fillStyle = rgba(mix('#8a6a8a', '#5a4a7a', t), 0.35 * (1 - t * 0.6));
    ctx.beginPath();
    ctx.arc(x + ox, y + oy, s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba('#ffb070', 0.22 * (1 - t));
    ctx.beginPath();
    ctx.arc(x + ox - s * 0.15, y + oy + s * 0.25, s * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  // a big smoke heap round the stand's foot
  for (let i = 0; i < 12; i++) {
    const a = Math.PI + (i / 11) * Math.PI;
    const s = 14 + r() * 12;
    const x = STAND.x + Math.cos(a) * 34;
    const y = STAND.y - 6 + Math.sin(a) * 14;
    ctx.fillStyle = rgba('#7a6080', 0.5);
    ctx.beginPath();
    ctx.arc(x, y, s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba('#ffa860', 0.35);
    ctx.beginPath();
    ctx.arc(x, y + s * 0.3, s * 0.65, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The spark river. */
function sparks(ctx: Ctx, r: R): void {
  // the spark river: a glow along the curve, then sparks flung off it, brightest near the rocket
  for (let i = 0; i <= 50; i++) {
    const t = i / 50;
    const [x, y] = trailAt(t);
    glowFast(ctx, x, y, 10 + t * 14, '#ffb040', 0.12 + t * 0.2);
  }
  ctx.lineCap = 'round';
  for (let i = 0; i < 220; i++) {
    const t = r() ** 0.7;
    const [x, y] = trailAt(t);
    const a = r() * Math.PI * 2;
    const d = r() * (6 + (1 - t) * 18);
    const sx = x + Math.cos(a) * d;
    const sy = y + Math.sin(a) * d + (1 - t) * r() * 10;
    const l = 2 + r() * 5;
    ctx.strokeStyle = rgba(r() < 0.3 ? '#ffffff' : r() < 0.6 ? '#ffe070' : '#ff9a30', 0.5 + t * 0.5);
    ctx.lineWidth = 0.8 + t * 1.2;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(a) * l * 0.3, sy + l);
    ctx.stroke();
  }
  // the core of the trail: a hot thread up to the tail
  ctx.strokeStyle = rgba('#fff0b0', 0.8);
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 30; i <= 60; i++) {
    const [x, y] = trailAt(i / 60);
    if (i === 30) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

/** The three feet on the lawn, leaning away from the blast, toes curled. */
function feet(ctx: Ctx): void {
  for (const f of FEET) {
    groundShadow(ctx, f.x + (f.flip ? 6 : -6), f.y + 1, f.w * 0.5, 4, 0.5, '#0a0a14');
    const lf = litFoot(f.id, STANCES.flinch.pose, f.w, { ...farFoot(DUSK, { shin: '#3a2a60' }), flip: f.flip });
    drawLitFoot(ctx, lf, { tilt: f.tilt, sx: 1, sy: 1, lift: 0 }, f.x, f.y, f.w);
  }
}

// ——— the rocket ———

/** The firework rocket: a red and white tube with a gold cone, its stick trailing, a pizza box taped to its side,
 *  the motor's flame out of its tail. Drawn along its heading from its tail at the origin. */
function rocket(ctx: Ctx): void {
  const { x, y, ang, len } = ROCKET;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  // the flame out of the tail: a hot white core in a gold and orange jet
  for (const [l, w, col, a] of [
    [56, 18, '#ff6a1a', 0.55],
    [40, 12, '#ffc040', 0.8],
    [22, 6, '#ffffff', 0.95],
  ] as const) {
    const g = ctx.createLinearGradient(0, 0, -l, 0);
    g.addColorStop(0, rgba(col, a));
    g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(2, -w / 2);
    ctx.quadraticCurveTo(-l * 0.6, -w * 0.6, -l, 0);
    ctx.quadraticCurveTo(-l * 0.6, w * 0.6, 2, w / 2);
    ctx.closePath();
    ctx.fill();
  }
  // the stick, trailing back along the flame's side
  ctx.strokeStyle = '#6a4a2a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(len * 0.3, 11);
  ctx.lineTo(-len * 0.5, 13);
  ctx.stroke();
  // the tube: red with white bands, round-lit
  const tube = (p: Path2D | CanvasRenderingContext2D) => p.roundRect(0, -10, len * 0.72, 20, 3);
  solid(ctx, tube, { x: 0, y: -10, w: len * 0.72, h: 20 }, 'plastic', '#d82a2a', { line: CARD_LINE * 0.8 });
  ctx.fillStyle = '#f4ece0';
  for (const bx of [14, 34, 54]) ctx.fillRect(bx, -9, 7, 18);
  const sh = ctx.createLinearGradient(0, -10, 0, 10);
  sh.addColorStop(0, rgba('#ffe0c0', 0.5));
  sh.addColorStop(0.4, rgba('#ffffff', 0));
  sh.addColorStop(1, rgba('#2a0a20', 0.45));
  ctx.fillStyle = sh;
  ctx.fillRect(0, -10, len * 0.72, 20);
  // the cone
  solid(ctx, (p) => {
    p.moveTo(len * 0.72, -11);
    p.quadraticCurveTo(len * 0.92, -6, len, 0);
    p.quadraticCurveTo(len * 0.92, 6, len * 0.72, 11);
    p.closePath();
  }, { x: len * 0.72, y: -11, w: len * 0.28, h: 22 }, 'chrome', '#e8b840', { line: CARD_LINE * 0.8 });
  // the pizza box taped flat to its side (towards us): brown card, a red lid stripe, PIZZA, the tape across
  ctx.save();
  ctx.translate(len * 0.36, 0);
  ctx.rotate(-ang - 0.12);
  const bw = 46;
  const bh = 46;
  solid(ctx, (p) => p.rect(-bw / 2, -bh / 2, bw, bh), { x: -bw / 2, y: -bh / 2, w: bw, h: bh }, 'canvas', '#d8a868', { line: CARD_LINE * 0.8 });
  ctx.fillStyle = '#c82a20';
  ctx.fillRect(-bw / 2 + 4, -bh / 2 + 4, bw - 8, 8);
  ctx.fillStyle = '#7a2a18';
  ctx.font = 'bold 9px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PIZZA', 0, 6);
  ctx.strokeStyle = rgba('#7a5030', 0.6);
  ctx.lineWidth = 1;
  ctx.strokeRect(-bw / 2 + 3, -bh / 2 + 3, bw - 6, bh - 6);
  // the parcel tape: two shiny bands round box and rocket
  ctx.fillStyle = rgba('#e8c880', 0.85);
  ctx.fillRect(-bw / 2 - 4, -12, bw + 8, 6);
  ctx.fillRect(-bw / 2 - 4, 8, bw + 8, 6);
  ctx.fillStyle = rgba('#ffffff', 0.5);
  ctx.fillRect(-bw / 2 - 4, -12, bw + 8, 1.4);
  ctx.fillRect(-bw / 2 - 4, 8, bw + 8, 1.4);
  ctx.restore();
  ctx.restore();
  // its fire lighting the air round its tail
  glowFast(ctx, x, y, 44, '#ffb050', 0.5);
  glowFast(ctx, x, y, 14, '#ffffff', 0.8);
}

export const RUSHORDER_CARD: CardSceneSpec = {
  id: 'rushorder',
  frame: 'window',
  motion: 'idle',
  focus: { x: 330, y: 130, r: 116 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'rocket', motion: 'sprite', box: { x: 286, y: 0, w: 150, h: 180 }, draw: (ctx) => rocket(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#f8e8ff', 0.04, { warm: '#ffb070', cool: '#6a50b0', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.32, '#0a0418', 0.55),
};

registerCardScene(
  RUSHORDER_CARD,
  rareLive({
    loop: 5,
    at: 2.6,
    dur: 1.4,
    sprites: { rocket: 1 },
    setup(k) {
      const rk = k.sprite('rocket');
      rk.pivot = [ROCKET.x, ROCKET.y];
      const ca = Math.cos(ROCKET.ang);
      const sa = Math.sin(ROCKET.ang);
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          // the motor stutters (a shiver), then kicks: a jolt along its heading and a wobble back
          const sh = u < 0.25 ? Math.sin(u * 160) * 1.4 * (u / 0.25) : 0;
          const kick = bump(Math.max(0, (u - 0.25) / 0.75), 0.15) * 16;
          rk.x = ca * kick - sa * sh;
          rk.y = sa * kick + ca * sh;
          rk.rotation = spring(Math.max(0, (u - 0.25) / 0.75), 3, 0.05) * 0.06;
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0 || u < 0.25) return;
          const v = (u - 0.25) / 0.75;
          // the flare at its tail as it kicks
          const tx = ROCKET.x + rk.x;
          const ty = ROCKET.y + rk.y;
          const f = bump(v, 0.12);
          glowFast(ctx, tx, ty, 70 * f, '#ffc060', 0.75 * f);
          glowFast(ctx, tx, ty, 26 * f, '#ffffff', f);
          // a spit of sparks thrown back off the tail, falling as they go
          ctx.lineCap = 'round';
          for (let i = 0; i < 22; i++) {
            const a = ROCKET.ang + Math.PI + (((i * 37) % 22) / 22 - 0.5) * 1.6;
            const sp = 60 + ((i * 53) % 9) * 14;
            const x = tx + Math.cos(a) * sp * v;
            const y = ty + Math.sin(a) * sp * v + 70 * v * v;
            const fa = (1 - v) ** 1.2;
            ctx.strokeStyle = rgba(i % 3 ? '#ffe070' : '#ffffff', 0.95 * fa);
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x - Math.cos(a) * 5, y - Math.sin(a) * 5 - 3 * v);
            ctx.stroke();
          }
        },
      };
    },
  }),
);
