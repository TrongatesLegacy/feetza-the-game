// Wood-Fired's card (Epic: a window, always moving): the fire-eater (the Epic gate, WF2). A medieval fair at dusk: a
// violet-to-amber sky over far hills and a castle, striped tents with pennants on their poles, a string of ten paper
// lanterns swagged across the top, a hay-strewn floor and a water barrel. On a little wooden stage skirted with bunting
// stands the fire-eater (Barefoot Bob, his jeans leg running up out of the picture), a torch gripped in
// his toes. He puffs a small flame off it each beat, and each puff lights the next lantern along the string; on the
// tenth he winds up (the torch drawn up and back, a crouch) and whips it round, and a fireball roars up beside him,
// hangs, and flies away up over the tents, lighting the fair orange, the big red tenth lantern lit with it; the
// lanterns flash and go dark for the next round. Bob is the only foot. The fireball is the only big flame (no coals, no feathers: that's Phoenix Pact).
//
// Far to near: the sky, the tents, the lanterns' string and poles, the hay floor, the stage, the barrel and the bales:
// painted once. Live: the lanterns, the pennants, Bob and his torch, the puffs and the fireball, its light.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, solid } from '../../art/scene/kit';
import { billows, fireJet } from '../../art/scene/fx';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba, shade } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('woodfired');
/** The fire's billows: the card's own, small, warmed in prepare. */
const FLAMES = { cache: C.map<string, HTMLCanvasElement[]>(), size: 48 };
const FIRE: string[] = ['#fffbe8', '#ffe8a0', '#ffc04a', '#ff8a24', '#f0501a', '#b8240e'];
const BALL_COLS = FIRE.slice(2);

const W = 560;
const H = 300;
const LOOP = 7;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (x: number) => x * x * (3 - 2 * x);

/** The fair's ground line (the tents stand on it) and the stage. */
const GROUND = 198;
const STAGE = { x0: 196, x1: 384, top: 236, front: 262 };
/** Bob, and his torch's grip at his toes (from his sole's centre) and its length. */
const BOB = { id: 'bob', w: 104, x: 290, y: 240 };
const GRIP = { dx: 30, dy: -10 };
const TORCH_L = 96;
/** The lanterns along their string: where each hangs. */
const LANTERNS = Array.from({ length: 10 }, (_, i) => {
  const u = (i + 0.5) / 10;
  return { x: lerp(46, 514, u), y: 30 + Math.sin(u * Math.PI) * 34 };
});

/** The beats: a puff every BEAT from PUFF0 (nine of them), the wind-up, the fireball, the lanterns blown out one by
 *  one along the string from DARK (OUT_STEP apart, each fading over OUT_FADE: the last is dark before the loop point,
 *  so the relight from the left starts from a dark string with no snap). */
const PUFF0 = 0.35;
const BEAT = 0.48;
const WIND = PUFF0 + BEAT * 9;
const BALL = WIND + 0.6;
const DARK = LOOP - 0.85;
const OUT_STEP = 0.065;
const OUT_FADE = 0.2;
/** A lantern lighting: its glow and paper ramp up over IGNITE (no pop on in one frame), and it swells as it catches. */
const IGNITE = 0.1;
const STILL_T = BALL + 0.35;

// ——— the world ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, GROUND);
  g.addColorStop(0, '#2a1e52');
  g.addColorStop(0.45, '#6a3a6a');
  g.addColorStop(0.8, '#d0704a');
  g.addColorStop(1, '#f0a050');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, GROUND);
  for (let i = 0; i < 30; i++) {
    const y = r() * 60;
    ctx.fillStyle = rgba('#ffffff', 0.3 + r() * 0.5 * (1 - y / 60));
    ctx.fillRect(r() * W, y, 1.2, 1.2);
  }
  // a low sun just gone, its glow on the horizon; long thin clouds lit from under
  glowFast(ctx, 110, GROUND - 10, 160, '#ffb060', 0.45);
  for (const [x, y, cw] of [
    [80, 92, 160],
    [330, 70, 200],
    [470, 104, 130],
  ] as const) {
    ctx.fillStyle = rgba('#5a2a4a', 0.6);
    ctx.beginPath();
    ctx.ellipse(x, y, cw / 2, 5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#ffa868', 0.55);
    ctx.beginPath();
    ctx.ellipse(x - 6, y + 2.5, cw / 2 - 14, 2, 0, 0, TAU);
    ctx.fill();
  }
  // far hills and a castle on one, dark against the glow
  ctx.fillStyle = '#3a2440';
  ctx.beginPath();
  ctx.moveTo(0, GROUND);
  ctx.quadraticCurveTo(90, 150, 220, 170);
  ctx.quadraticCurveTo(330, 186, 420, 160);
  ctx.quadraticCurveTo(500, 140, W, 166);
  ctx.lineTo(W, GROUND);
  ctx.fill();
  ctx.fillStyle = '#2e1c38';
  const cx = 452;
  const cy = 148;
  ctx.fillRect(cx - 22, cy - 14, 44, 18);
  ctx.fillRect(cx - 28, cy - 30, 12, 34);
  ctx.fillRect(cx + 16, cy - 26, 12, 30);
  for (const tx of [cx - 28, cx + 16]) {
    ctx.beginPath();
    ctx.moveTo(tx - 2, cy - (tx < cx ? 30 : 26));
    ctx.lineTo(tx + 6, cy - (tx < cx ? 44 : 38));
    ctx.lineTo(tx + 14, cy - (tx < cx ? 30 : 26));
    ctx.fill();
  }
  ctx.fillStyle = rgba('#ffc060', 0.8);
  ctx.fillRect(cx - 24, cy - 22, 2, 3);
  ctx.fillRect(cx + 21, cy - 18, 2, 3);
}

/** A striped tent: a cone roof and a drum below, stripes running down, its pole and pennant (the pennant's live). */
function tent(ctx: Ctx, x: number, base: number, tw: number, th: number, a: string, b: string): void {
  const roofH = th * 0.42;
  const top = base - th;
  const wallTop = base - th + roofH;
  const body = (p: Ctx) => {
    p.moveTo(x, top);
    p.quadraticCurveTo(x + tw * 0.28, wallTop - roofH * 0.25, x + tw / 2, wallTop);
    p.lineTo(x + tw / 2 - 2, base);
    p.lineTo(x - tw / 2 + 2, base);
    p.lineTo(x - tw / 2, wallTop);
    p.quadraticCurveTo(x - tw * 0.28, wallTop - roofH * 0.25, x, top);
    p.closePath();
  };
  solid(ctx, body, { x: x - tw / 2, y: top, w: tw, h: th }, 'canvas', a, { line: 1.6, ink: '#2a1420', formSize: tw * 0.6 });
  ctx.save();
  ctx.beginPath();
  body(ctx);
  ctx.clip();
  ctx.fillStyle = b;
  const n = 8;
  for (let i = 0; i < n; i += 2) {
    const u0 = i / n;
    const u1 = (i + 1) / n;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x - tw / 2 + tw * u0, wallTop);
    ctx.lineTo(x - tw / 2 + tw * u0, base);
    ctx.lineTo(x - tw / 2 + tw * u1, base);
    ctx.lineTo(x - tw / 2 + tw * u1, wallTop);
    ctx.closePath();
    ctx.fill();
  }
  // round: shade to the right (the light's the sunset at the left), a scalloped valance at the eave
  const g = ctx.createLinearGradient(x - tw / 2, 0, x + tw / 2, 0);
  g.addColorStop(0, rgba('#ffc890', 0.25));
  g.addColorStop(0.45, rgba('#ffc890', 0));
  g.addColorStop(1, rgba('#1a0a20', 0.5));
  ctx.fillStyle = g;
  ctx.fillRect(x - tw / 2, top, tw, th);
  ctx.fillStyle = rgba('#1a0a20', 0.45);
  ctx.fillRect(x - tw / 2, base - th * 0.08, tw, th * 0.08);
  ctx.restore();
  ctx.fillStyle = shade(b, -0.1);
  ctx.strokeStyle = '#2a1420';
  ctx.lineWidth = 1;
  for (let k = 0; k < 8; k++) {
    const sx = x - tw / 2 + (k + 0.5) * (tw / 8);
    ctx.beginPath();
    ctx.arc(sx, wallTop, tw / 16, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
  }
  // its doorway: a dark flap pinned open
  ctx.fillStyle = '#1a0a14';
  ctx.beginPath();
  ctx.moveTo(x - tw * 0.1, base);
  ctx.lineTo(x, wallTop + (base - wallTop) * 0.2);
  ctx.lineTo(x + tw * 0.1, base);
  ctx.fill();
  ctx.strokeStyle = '#3a2a20';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, top);
  ctx.lineTo(x, top - 16);
  ctx.stroke();
}

/** The hay floor: trodden earth strewn with straw, the strands in perspective (finer far off). */
function hay(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, GROUND, 0, H);
  g.addColorStop(0, '#6a4a30');
  g.addColorStop(1, '#8a6038');
  ctx.fillStyle = g;
  ctx.fillRect(0, GROUND, W, H - GROUND);
  for (let i = 0; i < 1400; i++) {
    const k = r() ** 0.7;
    const y = GROUND + k * (H - GROUND);
    const x = r() * W;
    const l = 3 + k * 12;
    const a = r() * Math.PI;
    ctx.strokeStyle = rgba(['#e8c068', '#d0a048', '#f4d888', '#b88838'][Math.floor(r() * 4)], 0.55 + k * 0.4);
    ctx.lineWidth = 0.6 + k * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.3);
    ctx.stroke();
  }
  // the sunset's warmth on the far floor
  const sg = ctx.createLinearGradient(0, GROUND, 0, GROUND + 40);
  sg.addColorStop(0, rgba('#ff9a50', 0.25));
  sg.addColorStop(1, rgba('#ff9a50', 0));
  ctx.fillStyle = sg;
  ctx.fillRect(0, GROUND, W, 40);
}

/** The little stage: plank top, a skirt of red and gold bunting along its lip, a contact shadow on the hay. */
function stage(ctx: Ctx): void {
  const { x0, x1, top, front } = STAGE;
  const sg = ctx.createRadialGradient((x0 + x1) / 2, front + 4, 0, (x0 + x1) / 2, front + 4, (x1 - x0) * 0.7);
  sg.addColorStop(0, rgba('#1a0a08', 0.8));
  sg.addColorStop(1, rgba('#1a0a08', 0));
  ctx.save();
  ctx.translate(0, front + 4);
  ctx.scale(1, 0.18);
  ctx.fillStyle = sg;
  ctx.fillRect(x0 - 80, -200, x1 - x0 + 160, 400);
  ctx.restore();
  const topPath = (p: Ctx) => {
    p.moveTo(x0 + 10, top - 8);
    p.lineTo(x1 - 10, top - 8);
    p.lineTo(x1, top);
    p.lineTo(x0, top);
    p.closePath();
  };
  solid(ctx, topPath, { x: x0, y: top - 8, w: x1 - x0, h: 8 }, 'wood', '#a87040', { line: 1.4, ink: '#2a1408', formSize: 10 });
  solid(ctx, (p) => p.rect(x0, top, x1 - x0, front - top), { x: x0, y: top, w: x1 - x0, h: front - top }, 'wood', '#7a4a28', { line: 1.4, ink: '#2a1408', formSize: 30 });
  ctx.strokeStyle = rgba('#2a1408', 0.6);
  ctx.lineWidth = 1;
  for (let x = x0 + 24; x < x1; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, front);
    ctx.stroke();
  }
  // the bunting skirt
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = x0 + ((x1 - x0) * i) / n;
    const b = x0 + ((x1 - x0) * (i + 1)) / n;
    ctx.fillStyle = i % 2 ? '#e8b030' : '#c8302a';
    ctx.strokeStyle = '#3a1408';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(a, top + 1);
    ctx.lineTo(b, top + 1);
    ctx.lineTo((a + b) / 2, top + 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

/** A water barrel by the stage (the fire-eater's bucket of sense). */
function barrel(ctx: Ctx, cx: number, base: number): void {
  const bw = 40;
  const bh = 50;
  // its contact shadow on the hay
  const sg = ctx.createRadialGradient(cx + 4, base, 0, cx + 4, base, bw);
  sg.addColorStop(0, rgba('#1a0a08', 0.75));
  sg.addColorStop(1, rgba('#1a0a08', 0));
  ctx.save();
  ctx.translate(0, base);
  ctx.scale(1, 0.22);
  ctx.translate(0, -base);
  ctx.fillStyle = sg;
  ctx.fillRect(cx - bw, base - bw, bw * 2 + 8, bw * 2);
  ctx.restore();
  const body = (p: Ctx) => {
    p.moveTo(cx - bw / 2 + 3, base - bh);
    p.quadraticCurveTo(cx - bw / 2 - 4, base - bh / 2, cx - bw / 2 + 3, base);
    p.lineTo(cx + bw / 2 - 3, base);
    p.quadraticCurveTo(cx + bw / 2 + 4, base - bh / 2, cx + bw / 2 - 3, base - bh);
    p.closePath();
  };
  solid(ctx, body, { x: cx - bw / 2 - 4, y: base - bh, w: bw + 8, h: bh }, 'wood', '#8a5a30', { line: 1.4, ink: '#2a1408', formSize: bw });
  ctx.strokeStyle = '#3a3a40';
  ctx.lineWidth = 3;
  for (const v of [0.18, 0.82]) {
    ctx.beginPath();
    ctx.moveTo(cx - bw / 2 - 1, base - bh * v);
    ctx.lineTo(cx + bw / 2 + 1, base - bh * v);
    ctx.stroke();
  }
  ctx.fillStyle = '#2a4a6a';
  ctx.beginPath();
  ctx.ellipse(cx, base - bh, bw / 2 - 3, 5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#ffb070', 0.5);
  ctx.beginPath();
  ctx.ellipse(cx + 4, base - bh - 1, 8, 1.6, 0, 0, TAU);
  ctx.fill();
}

/** A hay bale: a straw block, its top face catching the sky's last light, its front lit warm from the stage's torch
 *  (to its left), two twine bands, loose straws poking out, its shadow on the hay. */
function bale(ctx: Ctx, x: number, y: number, bw: number, bh: number, seed: number, shadow = true): void {
  const top = bh * 0.3;
  if (shadow) {
    const sg = ctx.createRadialGradient(x + bw / 2 + 6, y + bh, 0, x + bw / 2 + 6, y + bh, bw * 0.7);
    sg.addColorStop(0, rgba('#1a0a08', 0.7));
    sg.addColorStop(1, rgba('#1a0a08', 0));
    ctx.save();
    ctx.translate(0, y + bh);
    ctx.scale(1, 0.2);
    ctx.translate(0, -(y + bh));
    ctx.fillStyle = sg;
    ctx.fillRect(x - bw * 0.2, y + bh - bw * 0.7, bw * 1.5, bw * 1.4);
    ctx.restore();
  }
  // the front face
  const fg = ctx.createLinearGradient(x, 0, x + bw, 0);
  fg.addColorStop(0, '#f0b862');
  fg.addColorStop(0.45, '#b8802e');
  fg.addColorStop(1, '#4a2c12');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.roundRect(x, y + top, bw, bh - top, 3);
  ctx.fill();
  // the top face
  const tg = ctx.createLinearGradient(0, y, 0, y + top);
  tg.addColorStop(0, '#b89a7a');
  tg.addColorStop(1, '#e0b878');
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(x + 2, y + top);
  ctx.lineTo(x + bw * 0.1, y);
  ctx.lineTo(x + bw * 0.96, y);
  ctx.lineTo(x + bw - 2, y + top);
  ctx.closePath();
  ctx.fill();
  // the straws: short strokes along each face
  let q = seed * 97.3;
  const rnd = () => {
    q = (q * 9301 + 49297) % 233280;
    return q / 233280;
  };
  ctx.lineWidth = 0.8;
  for (let i = 0; i < bw * 3; i++) {
    const sx = x + rnd() * bw;
    const sy = y + top + 2 + rnd() * (bh - top - 4);
    const lit = 1 - (sx - x) / bw;
    ctx.strokeStyle = rgba(rnd() < 0.5 ? '#fff0b0' : '#4a2a0a', 0.35 + lit * 0.4);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (rnd() - 0.5) * 3, sy + 3 + rnd() * 4);
    ctx.stroke();
  }
  for (let i = 0; i < bw * 0.8; i++) {
    const u = rnd();
    const sy = y + rnd() * top;
    const sx = x + bw * (0.1 - 0.08 * (sy - y) / top) + u * bw * 0.86;
    ctx.strokeStyle = rgba(rnd() < 0.5 ? '#fff4c8' : '#6a4a2a', 0.35);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 3 + rnd() * 3, sy + (rnd() - 0.5) * 1.5);
    ctx.stroke();
  }
  // the twine bands (a dark cord, its lit edge towards the torch)
  for (const [col, lw, dx] of [['#3a1a0a', 2.4, 0], ['#d87a3a', 0.9, -0.6]] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    for (const v of [0.28, 0.72]) {
      ctx.beginPath();
      ctx.moveTo(x + bw * (v * 0.92 + 0.06) + dx, y);
      ctx.lineTo(x + bw * v + dx, y + top);
      ctx.lineTo(x + bw * v + dx, y + bh);
      ctx.stroke();
    }
  }
  // loose straws off its edges
  ctx.strokeStyle = rgba('#f4d088', 0.85);
  ctx.lineWidth = 0.9;
  for (let i = 0; i < 22; i++) {
    const side = i % 3;
    const sx = side === 0 ? x : side === 1 ? x + bw : x + rnd() * bw;
    const sy = side === 2 ? y + 1 : y + top + rnd() * (bh - top);
    const a = side === 0 ? Math.PI + (rnd() - 0.5) : side === 1 ? (rnd() - 0.5) : -Math.PI / 2 + (rnd() - 0.5) * 1.4;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(a) * (4 + rnd() * 5), sy + Math.sin(a) * (4 + rnd() * 5));
    ctx.stroke();
  }
  ctx.strokeStyle = '#2a1408';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x, y + top, bw, bh - top, 3);
  ctx.moveTo(x + 2, y + top);
  ctx.lineTo(x + bw * 0.1, y);
  ctx.lineTo(x + bw * 0.96, y);
  ctx.lineTo(x + bw - 2, y + top);
  ctx.stroke();
  // the torch's warm rim down its lit edge and along its top's front
  ctx.strokeStyle = rgba('#ffb060', 0.8);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + 1.5, y + bh - 3);
  ctx.lineTo(x + 1.5, y + top + 1.5);
  ctx.lineTo(x + bw * 0.6, y + top + 1.5);
  ctx.stroke();
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  tent(ctx, 70, GROUND + 4, 130, 120, '#f0e6d0', '#c8302a');
  tent(ctx, 500, GROUND + 4, 140, 130, '#f0e6d0', '#2a5aa8');
  tent(ctx, 200, GROUND, 90, 82, '#f0e6d0', '#3a8a4a');
  tent(ctx, 372, GROUND, 96, 88, '#f0e6d0', '#e8a030');
  hay(ctx, r);
  stage(ctx);
  barrel(ctx, 142, 268);
  // hay bales stacked by the stage at the right, one at the left by the barrel
  bale(ctx, 452, 236, 90, 40, 1);
  bale(ctx, 470, 206, 70, 34, 2, false);
  bale(ctx, 24, 244, 86, 38, 3);
  // the lanterns' string between two poles
  ctx.strokeStyle = '#3a2a20';
  ctx.lineWidth = 4;
  for (const px of [18, 542]) {
    ctx.beginPath();
    ctx.moveTo(px, 10);
    ctx.lineTo(px, GROUND + 20);
    ctx.stroke();
  }
  ctx.strokeStyle = '#2a1a14';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(18, 18);
  for (let i = 0; i <= 40; i++) {
    const u = i / 40;
    ctx.lineTo(lerp(18, 542, u), 18 + Math.sin(u * Math.PI) * 42);
  }
  ctx.stroke();
}

// ——— the parts ———

const TORCHLIGHT: FootLight = {
  key: { from: [0.7, -0.5], lit: '#ffe0b0', shade: '#5a3a6a' },
  wash: '#fff0e8',
  bounce: { col: '#e8b060', a: 0.35, h: 0.35 },
  rims: [
    { from: [-0.8, -0.3], col: '#ffa860', a: 0.6, w: 2.5 },
    { from: [0.7, -0.6], col: '#ffe0a0', a: 0.5, w: 2 },
  ],
};

interface Parts {
  fay: LitFoot;
  fayUp: LitFoot;
  col: HTMLCanvasElement;
  torch: HTMLCanvasElement;
  flame: HTMLCanvasElement;
  shadow: HTMLCanvasElement;
  ball: HTMLCanvasElement[];
}

/** The torch: a wooden handle, its head bound in pitch-soaked rags, painted once along +x (its grip at 0). */
function torchSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(TORCH_L + 10, 20);
  solid(x, (p) => p.roundRect(0, 5.5, TORCH_L - 18, 9, 4), { x: 0, y: 5.5, w: TORCH_L - 18, h: 9 }, 'wood', '#8a5a30', { line: 1.3, ink: '#2a1408', formSize: 9 });
  solid(x, (p) => p.roundRect(TORCH_L - 24, 1, 28, 18, 6), { x: TORCH_L - 24, y: 1, w: 28, h: 18 }, 'canvas', '#4a3a2a', { line: 1.3, ink: '#1a0e08', formSize: 18 });
  x.strokeStyle = rgba('#1a0e08', 0.7);
  x.lineWidth = 1;
  for (let k = 0; k < 4; k++) {
    x.beginPath();
    x.moveTo(TORCH_L - 19 + k * 6, 4);
    x.lineTo(TORCH_L - 16 + k * 6, 16);
    x.stroke();
  }
  x.fillStyle = rgba('#ff8a30', 0.5);
  x.fillRect(TORCH_L - 2, 5, 4, 10);
  return c;
}

/** The fireball, painted once (two of them, turned, to swap as it tumbles): ragged tongues of red and orange round a
 *  gold core, drawn over the fair rather than added in light, so it reads as a ball of fire, not a glare. */
function ballSprite(seed: number): HTMLCanvasElement {
  const S = 100;
  const k = S / 128;
  const [c, x] = makeCanvas(S, S);
  const h = (n: number) => {
    const v = Math.sin(n * 91.7 + seed * 13.3) * 43758.5453;
    return v - Math.floor(v);
  };
  // its outer edge ragged tongues, then rolling puffs inside it, so it has volume rather than a star's outline
  const tongues = (rad: number, col: string, jag: number, n: number) => {
    x.fillStyle = col;
    x.beginPath();
    for (let i = 0; i <= n * 2; i++) {
      const a = (i / (n * 2)) * TAU;
      const r = rad * k * (i % 2 === 0 ? 1 + jag * (h(i + rad) * 1.8 - 0.4) : 1 - jag * (0.4 + h(i + rad * 3) * 0.8));
      const px = S / 2 + Math.cos(a) * r;
      const py = S / 2 + Math.sin(a) * r;
      if (i === 0) x.moveTo(px, py);
      else {
        const ca = a - (Math.PI / (n * 2)) * (0.6 + h(i * 7) * 0.8);
        x.quadraticCurveTo(S / 2 + Math.cos(ca) * rad * k * 1.05, S / 2 + Math.sin(ca) * rad * k * 1.05, px, py);
      }
    }
    x.closePath();
    x.fill();
  };
  const puffs = (rad: number, col: string, n: number, dx: number, dy: number) => {
    x.fillStyle = col;
    x.beginPath();
    x.arc(S / 2 + dx, S / 2 + dy, rad * k * 0.62, 0, TAU);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + h(i + rad) * 0.5;
      const rr = rad * k * (0.36 + h(i * 3 + rad) * 0.16);
      const cx = S / 2 + dx + Math.cos(a) * rad * k * 0.58;
      const cy = S / 2 + dy + Math.sin(a) * rad * k * 0.58;
      x.moveTo(cx + rr, cy);
      x.arc(cx, cy, rr, 0, TAU);
    }
    x.fill();
  };
  tongues(60, '#a01e0c', 0.22, 13);
  puffs(52, '#e2441a', 9, 0, 0);
  puffs(42, '#ff7a22', 8, -2, -2);
  puffs(31, '#ffaa36', 7, -4, -4);
  puffs(20, '#ffd660', 6, -5, -6);
  puffs(10, '#fff4c4', 5, -6, -7);
  // its roundness: lit at its upper left (its own heat), smouldering darker to the lower right
  x.globalCompositeOperation = 'source-atop';
  const g = x.createRadialGradient(S * 0.4, S * 0.38, S * 0.05, S * 0.5, S * 0.5, S * 0.52);
  g.addColorStop(0, rgba('#fff8d0', 0.35));
  g.addColorStop(0.55, rgba('#ffffff', 0));
  g.addColorStop(1, rgba('#4a0a04', 0.55));
  x.fillStyle = g;
  x.fillRect(0, 0, S, S);
  return c;
}

/** A torch flame, painted once: a teardrop, gold at its heart, orange at its edge. */
function flameSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(48, 96);
  const tear = (s: number) => {
    x.beginPath();
    x.moveTo(24, 92 - 86 * s);
    x.bezierCurveTo(24 + 18 * s, 92 - 50 * s, 24 + 20 * s, 88, 24, 92);
    x.bezierCurveTo(24 - 20 * s, 88, 24 - 18 * s, 92 - 50 * s, 24, 92 - 86 * s);
    x.closePath();
  };
  const g = x.createLinearGradient(0, 92, 0, 6);
  g.addColorStop(0, '#ff6a1a');
  g.addColorStop(0.45, '#ffa030');
  g.addColorStop(1, rgba('#e04010', 0.2));
  x.fillStyle = g;
  tear(1);
  x.fill();
  const g2 = x.createLinearGradient(0, 92, 0, 40);
  g2.addColorStop(0, '#ffe8a0');
  g2.addColorStop(1, '#fffbe8');
  x.fillStyle = g2;
  tear(0.55);
  x.fill();
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const fay = legTop(yield* litFootSteps(BOB.id, pose({ curl: -0.2, wiggle: [-0.3, 0.1, 0.05, 0.05, 0.1] }), BOB.w, { leg: 40, light: TORCHLIGHT }));
  yield;
  const fayUp = legTop(yield* litFootSteps(BOB.id, pose({ curl: -0.5, wiggle: [-0.6, 0.4, -0.3, 0.4, -0.4] }), BOB.w, { leg: 40, light: TORCHLIGHT }));
  const col = legColumn(fay, { col: '#2a1a3a', a: 0.18 }, 60);
  yield;
  for (const c of FIRE) {
    billows(c, false, FLAMES);
    yield;
  }
  billows('#1c1012', true, FLAMES);
  yield;
  const [shadow, sx] = makeCanvas(64, 20);
  const sg = sx.createRadialGradient(32, 10, 0, 32, 10, 32);
  sg.addColorStop(0, rgba('#1a0a08', 0.9));
  sg.addColorStop(1, rgba('#1a0a08', 0));
  sx.save();
  sx.scale(1, 20 / 64);
  sx.fillStyle = sg;
  sx.fillRect(0, 0, 64, 64);
  sx.restore();
  const ball = [ballSprite(1), ballSprite(2)];
  return (partsC.v = { fay, fayUp, col, torch: torchSprite(), flame: flameSprite(), shadow, ball });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— live ———

/** Which puff we're in and how far through it (0..1 over its first 0.35 s), or none. */
function puffAt(t: number): { k: number; u: number } | null {
  if (t < PUFF0 || t >= WIND) return null;
  const k = Math.floor((t - PUFF0) / BEAT);
  const u = (t - PUFF0 - k * BEAT) / 0.35;
  return u < 1 ? { k, u } : { k, u: 1 };
}
/** How many lanterns are lit at t (0..10). */
function litAt(t: number): number {
  if (t < PUFF0) return 0;
  if (t < WIND) return Math.floor((t - PUFF0) / BEAT) + 1;
  if (t < BALL) return 9;
  return 10;
}
/** The fireball's flight: 0 at the launch, 1 gone over the tents. */
function ballAt(t: number): number {
  return t < BALL ? -1 : (t - BALL) / 1.5;
}

/** Bob's stance and the torch's angle: a flick a puff; the wind-up (a crouch, the torch drawn back), the whip. */
function fayAt(t: number): { s: { tilt: number; sx: number; sy: number; lift: number }; ang: number; up: boolean } {
  const breathe = Math.sin(t * w(TAU * 0.5)) * 0.01;
  let ang = -0.95;
  let tilt = breathe;
  let sy = 1;
  let lift = 0;
  let up = false;
  const p = puffAt(t);
  if (p && p.u < 1) {
    const f = Math.sin(p.u * Math.PI);
    ang += f * 0.25;
    tilt += f * 0.03;
    sy -= f * 0.03;
  }
  if (t >= WIND && t < BALL) {
    const u = (t - WIND) / (BALL - WIND);
    ang = lerp(-0.95, -2.0, ease(u));
    tilt = -0.06 * ease(u);
    sy = 1 - 0.12 * ease(u);
  } else if (t >= BALL && t < BALL + 1.2) {
    const u = (t - BALL) / 1.2;
    const whip = u < 0.12 ? u / 0.12 : 1;
    ang = lerp(-2.0, -0.4, whip) + (u > 0.12 ? (1 - u) * 0.1 * Math.sin(u * 20) : 0);
    ang = lerp(ang, -0.95, ease(sat((u - 0.4) / 0.6)));
    tilt = 0.08 * (1 - u) * whip;
    sy = 1 + 0.06 * (1 - u) * whip;
    lift = 30 * Math.sin(Math.min(1, u * 2) * Math.PI) * whip;
    up = u < 0.6;
  }
  return { s: { tilt, sx: 2 - sy, sy, lift }, ang, up };
}

/** The torch's head (where its flame sits) at Bob's stance. */
function torchHead(t: number): { x: number; y: number; ang: number } {
  const { s, ang } = fayAt(t);
  const k = BOB.w / 220;
  const gx = BOB.x + GRIP.dx;
  const gy = BOB.y + GRIP.dy - s.lift * k;
  return { x: gx + Math.cos(ang) * TORCH_L, y: gy + Math.sin(ang) * TORCH_L, ang };
}

function fay(ctx: Ctx, P: Parts, t: number): void {
  const { s, ang, up } = fayAt(t);
  const f = up ? P.fayUp : P.fay;
  const k = BOB.w / 220;
  ctx.globalAlpha = 1 - sat(s.lift / 60) * 0.5;
  ctx.drawImage(P.shadow, BOB.x - BOB.w * 0.62, BOB.y - 9, BOB.w * 1.24, 18);
  ctx.globalAlpha = 1;
  drawLegColumn(ctx, f, P.col, s, BOB.x, BOB.y, BOB.w, 600);
  drawLitFoot(ctx, f, s, BOB.x, BOB.y, BOB.w);
  // the torch, gripped between his toes
  ctx.save();
  ctx.translate(BOB.x + GRIP.dx, BOB.y + GRIP.dy - s.lift * k);
  ctx.rotate(ang);
  ctx.drawImage(P.torch, -6, -10);
  ctx.restore();
}

/** The torch's flame, and the puff off it each beat. */
function torchFire(ctx: Ctx, P: Parts, t: number): void {
  const h = torchHead(t);
  const flick = 1 + Math.sin(t * w(TAU * 5)) * 0.08 + Math.sin(t * w(TAU * 11) + 1) * 0.05;
  const p = puffAt(t);
  const pf = p && p.u < 1 ? Math.sin(p.u * Math.PI) : 0;
  const wind = t >= WIND && t < BALL ? (t - WIND) / (BALL - WIND) : 0;
  glowFast(ctx, h.x, h.y - 10, 46 + pf * 30, '#ffa040', 0.5 + pf * 0.3);
  // the steady flame, leaning back off the torch as it swings
  ctx.save();
  ctx.translate(h.x, h.y + 2);
  ctx.rotate((h.ang + Math.PI / 2) * 0.25 + Math.sin(t * w(TAU * 3)) * 0.06);
  const fw = 20 * flick * (1 + wind * 0.3);
  const fh = 40 * flick * (1 + wind * 0.4);
  ctx.drawImage(P.flame, -fw / 2, -fh, fw, fh);
  ctx.restore();
  // the puff: a short burst of flame thrown up off it
  if (pf > 0.02 && p) {
    fireJet(ctx, h.x, h.y - 6, -Math.PI / 2 + (h.ang + 0.95) * 0.6, 30 + pf * 60, 14, 32, (p.u * 0.6 + p.k * 0.13) % 1, { cols: FIRE, n: 9, a: pf, stretch: 1.4, seed: p.k + 2, billows: FLAMES });
  }
}

/** The fireball: from the torch's head, swelling, roaring up and away over the tents, a comet's trail behind it. */
function fireball(ctx: Ctx, P: Parts, t: number): void {
  const b = ballAt(t);
  if (b < 0 || b > 1) return;
  const h0 = { x: BOB.x + GRIP.dx + Math.cos(-0.4) * TORCH_L, y: BOB.y + GRIP.dy + Math.sin(-0.4) * TORCH_L };
  // up to its height over the stage (slowing, swelling), a beat there, then away over the tents
  const APEX = { x: 404, y: 98 };
  const up = ease(sat(b / 0.4));
  const away = sat((b - 0.5) / 0.5) ** 1.6;
  const x = lerp(lerp(h0.x, APEX.x, up), 436, away);
  const y = lerp(lerp(h0.y, APEX.y, 1 - (1 - up) ** 2), -180, away);
  const R = 18 + ease(sat(b / 0.38)) * 40 + away * 20;
  const a = b < 0.9 ? 1 : (1 - b) / 0.1;
  // its light over the fair
  glowFast(ctx, x, y, R * 4, '#ff7a20', 0.4 * a);
  // the trail behind it, back the way it came
  const vx = away > 0 ? 436 - APEX.x : APEX.x - h0.x;
  const vy = away > 0 ? -180 - APEX.y : APEX.y - h0.y;
  const ang = Math.atan2(-vy, -vx);
  fireJet(ctx, x, y, ang, R * (1.6 + (1 - up) * 1.6 + away * 1.4), R * 1.3, R * 0.5, ((t * w(TAU * 1.7)) / TAU) % 1, { cols: BALL_COLS, n: 16, a: 0.75 * a, smoke: 0.5, stretch: 1.2, seed: 11, billows: FLAMES });
  // the ball itself, rolling a little (not spinning: its lit side stays up-left), swapping between its two shapes
  const which = Math.floor(t * 12) % 2;
  const wob = 1 + Math.sin(t * w(37)) * 0.05;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(x, y);
  ctx.rotate(Math.sin(t * w(TAU * 2)) * 0.15);
  ctx.drawImage(P.ball[which], -R * wob, -R * wob, R * 2 * wob, R * 2 * wob);
  ctx.restore();
  glowFast(ctx, x, y, R * 0.5, '#fff0b0', 0.4 * a);
}

/** The lanterns: dark paper globes on their string, each lit as its puff comes, the tenth big and red; all flashing as
 *  the fireball goes, then blown out one by one along the string (a wisp of smoke off each), dark before the next round. */
const LANTERN_COLS = Array.from({ length: 10 }, (_, i) => {
  const col = i === 9 ? '#e8302a' : ['#f0b030', '#e86a2a', '#f0d040'][i % 3];
  return { col, paper: shade(col, -0.2), unlit: shade(mix(col, '#6a5a5a', 0.4), -0.78) };
});

/** When lantern i goes out (s into the loop). */
const outAt = (i: number): number => DARK + i * OUT_STEP;

function lanterns(ctx: Ctx, t: number): void {
  const n = litAt(t);
  const flash = t >= BALL && t < BALL + 0.8 ? 0.5 + 0.5 * Math.sin((t - BALL) * 30) : 0;
  for (const [i, L] of LANTERNS.entries()) {
    const big = i === 9;
    const r = big ? 21 : 13.5;
    const sway = Math.sin(t * w(TAU * 0.5) + i) * 0.08;
    const lx = L.x + Math.sin(sway) * 10;
    const ly = L.y + 10;
    const age = i < n ? t - (i < 9 ? PUFF0 + i * BEAT : BALL) : 0;
    // (lit: ramped in as it catches, faded out as it's blown out)
    const lit = i < n ? sat(age / IGNITE) * (1 - ease(sat((t - outAt(i)) / OUT_FADE))) : 0;
    const on = lit * (1 + flash * 0.4);
    const k = age / 0.3;
    const pop = age > 0 && k < 1 ? 1 + 0.5 * Math.sin(Math.PI * k) * (1 - k * 0.5) : 1;
    const { col, paper, unlit } = LANTERN_COLS[i];
    ctx.strokeStyle = '#2a1a14';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(L.x, L.y);
    ctx.lineTo(lx, ly - r);
    ctx.stroke();
    if (on > 0) glowFast(ctx, lx, ly, r * 4.2 * pop, col, 0.9 * Math.min(1, on));
    const litCol = mix(paper, '#fff4c0', 0.45 * Math.min(1, on));
    ctx.fillStyle = lit >= 1 ? litCol : lit > 0 ? mix(unlit, litCol, lit) : unlit;
    ctx.beginPath();
    ctx.ellipse(lx, ly, r * 0.86 * pop, r * pop, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#2a1408', 0.7);
    ctx.lineWidth = 0.9;
    for (const dx of [-0.45, 0, 0.45]) {
      ctx.beginPath();
      ctx.ellipse(lx, ly, Math.abs(dx) * r * 0.86 * pop + 0.1, r * pop, 0, -Math.PI / 2, Math.PI / 2, dx < 0);
      ctx.stroke();
    }
    ctx.fillStyle = '#2a1a14';
    ctx.fillRect(lx - r * 0.4, ly - r * pop - 2, r * 0.8, 3);
    ctx.fillRect(lx - r * 0.35, ly + r * pop - 1, r * 0.7, 2.5);
    // the wisp of smoke off it once it's out, curling up off its cap and thinning (round the loop point: the last
    // lanterns' wisps run on into the next round)
    const sa = (((t - outAt(i) - OUT_FADE * 0.4) % LOOP) + LOOP) % LOOP;
    if (sa < 0.7) {
      const f = sa / 0.7;
      const a = sat(f / 0.15) * (1 - f) ** 1.3 * 0.7;
      const top = ly - r - 3 - 22 * f;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = rgba('#b8a8b0', a);
      ctx.lineWidth = 1.6 + f * 2.2;
      ctx.beginPath();
      ctx.moveTo(lx, ly - r - 2);
      ctx.bezierCurveTo(lx + 4 * Math.sin(f * 5 + i), ly - r - 8, lx - 5 * Math.sin(f * 4 + i), top + 8, lx + 3 * Math.sin(f * 6 + i), top);
      ctx.stroke();
      ctx.restore();
    }
  }
}

/** Pennants on the tents' poles, fluttering. */
function pennants(ctx: Ctx, t: number): void {
  for (const [i, [x, y, col]] of (
    [
      [70, GROUND + 4 - 120 - 16, '#e8b030'],
      [500, GROUND + 4 - 130 - 16, '#e8302a'],
      [200, GROUND - 82 - 16, '#e8302a'],
      [372, GROUND - 88 - 16, '#2a6ac8'],
    ] as const
  ).entries()) {
    const f = Math.sin(t * w(TAU * 2) + i * 1.3);
    ctx.fillStyle = col;
    ctx.strokeStyle = '#2a1420';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 9, y + 1 + f * 2, x + 18, y + 4 + f * 3);
    ctx.quadraticCurveTo(x + 9, y + 7 + f * 2, x, y + 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

/** The fireball's light washing the fair. */
function wash(ctx: Ctx, t: number): void {
  const b = ballAt(t);
  if (b < 0 || b > 1) return;
  const a = Math.sin(Math.min(1, b * 3) * Math.PI * 0.5) * (1 - b);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba('#ff7a20', 0.14 * a);
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  pennants(ctx, t);
  lanterns(ctx, t);
  fay(ctx, P, t);
  torchFire(ctx, P, t);
  fireball(ctx, P, t);
  wash(ctx, t);
}

export const WOODFIRED_CARD: CardSceneSpec = {
  id: 'woodfired',
  frame: 'window',
  motion: 'moving',
  focus: { x: 310, y: 170, r: 120 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff0e0', 0.03, { warm: '#ffb060', cool: '#5a3a8a', a: 0.14 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#12060e', 0.55),
};

registerCardScene(WOODFIRED_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* partsSteps();
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      scene(ctx, partsAt(), t);
    },
  };
});
