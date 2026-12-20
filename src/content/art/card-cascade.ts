// Cascade's card (Epic: a window, always moving): the neon sign (the Epic gate, CA1). A roadside diner at dusk, the sky
// deep blue going violet at the horizon: the diner long and low at the back, its windows warm, chrome down its side,
// blue neon along its roof. In the middle, its tall sign on a pole: DINER stacked down a blade in red neon, a blue tube
// round it, a star on top, an EAT box hung under it with chasing bulbs. A chrome-nosed car is parked at the front left,
// its headlight on, and the car park is wet, the puddle under the sign holding the neon.
// The sign shorts: a crackle, then the star blows in a blue flash, and a fizzing fuse of sparks runs down the letters,
// each flaring and dying as it passes, and down the EAT box; a shower pours off its corner onto the foot below, which
// yelps and jumps, and bounces on from foot to foot down towards us, each yelping; the last ones fizzle out in the
// puddle in front. Then the sign buzzes back on, letter by letter.
//
// Far to near: the sky, the diner, the car park (pixel by pixel: wet asphalt, lines, puddles): painted once. Painted
// once and drawn live (the far foot stands behind the pole): the sign, the car. Live: the neon (each letter's light,
// the bulbs), the light it throws, its reflection, the fuse, the sparks, the feet.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate, stillMatched } from '../../art/scene/cardLive';
import { type R, glowFast, groundShadow, lightPool, solid, within } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legTop, litFootSteps, shapedLeg } from '../../art/scene/litFoot';
import { skyFill } from '../../art/scene/sky';
import { fbm, pose, vnoise } from '../../art/style/kit';
import { type Ctx, hashStr, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('cascade');

const W = 560;
const H = 300;
const LOOP = 6;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
/** A sine's phase at t: `x` times a second, moved to a whole number of times a loop (back where it started at LOOP),
 *  and the same at the still's moment as when it ran at `was` rad/s (loopRate's rate times TAU again, which didn't
 *  come round whole), so the still is as it was. */
const phase = (t: number, x: number, was: number) => stillMatched(t, w(x * TAU), was, STILL_T);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const bump = (t: number, a: number, b: number) => (t > a && t < b ? Math.sin(((t - a) / (b - a)) * Math.PI) : 0);

// ——— the lot (eye at the origin, a unit its height over the ground) ———

const F = 170;
const VX = 300;
const HZ = 168;
const sx = (u: number, z: number) => VX + (u * F) / z;
const sy = (y: number, z: number) => HZ - (y * F) / z;

/** The sign: its blade (screen), the letters down it, the star on top, the EAT box hung under it, the pole's foot. */
/** (big enough that its letters and sparks still read in a phone's shop) */
const SIGN = { x: 214, y: 14, w: 84, h: 150 };
const LETTERS = ['D', 'I', 'N', 'E', 'R'];
const letterY = (i: number) => SIGN.y + 20 + i * 27.5;
const STAR = { x: SIGN.x + SIGN.w / 2, y: SIGN.y - 2 };
const EATB = { x: SIGN.x + 7, y: SIGN.y + SIGN.h + 10, w: SIGN.w - 14, h: 22 };
const POLE = { x: SIGN.x + SIGN.w / 2, foot: sy(-1, 3.4) };
/** The sign's sprite: its box on the card. */
const SIGN_BOX = { x: SIGN.x - 30, y: 0, w: SIGN.w + 60, h: Math.ceil(POLE.foot) + 6 };

/** The puddles (in u, z). */
const PUDS = [
  { u: -0.15, z: 1.45, ru: 0.5, rz: 0.2 },
  { u: -0.3, z: 2.3, ru: 0.45, rz: 0.3 },
  { u: 1.25, z: 1.7, ru: 0.4, rz: 0.2 },
  { u: -1.5, z: 2.6, ru: 0.5, rz: 0.4 },
];
/** Where the sign's neon shows in the puddles (screen). */
const RB = { x: 190, y: 228, w: 172, h: 72 };
const wetAt = (u: number, z: number) => {
  let m = 0;
  for (const p of PUDS) {
    const d = Math.hypot((u - p.u) / p.ru, (z - p.z) / p.rz);
    const edge = 1 + (fbm(u * 4, z * 4, 3, 7) - 0.5) * 0.9;
    m = Math.max(m, sat((edge - d) * 5));
  }
  return m;
};

/** The feet, down the cascade: who, where (screen: the sole's middle), how big. */
const FEET = [
  { id: 'ketchup', x: 314, y: 206, w: 44 },
  { id: 'waffle', x: 392, y: 236, w: 62 },
  { id: 'clara', x: 150, y: 258, w: 62 },
  { id: 'patty', x: 452, y: 286, w: 74 },
];

// ——— the beat ———
// 0.9 the star blows; 1.05–2.15 the sparks run down the letters (each flares and dies); 2.3 they pour off the EAT box;
// they land on each foot in turn (HIT), bouncing on to the next; 4.0 they fizzle in a puddle; 4.2–5.6 the sign buzzes
// back on, letter by letter.

/** The sparks' gravity (units/s²). */
const G = 820;
const BLOW = 0.9;
const RUN0 = 1.05;
const RUN_DT = 0.22;
const POUR = 2.3;
/** Where they pour off the EAT box. */
const POUR_X = EATB.x + EATB.w - 4;
const HIT = [2.55, 2.95, 3.35, 3.75];
const FIZZ = 4.1;
const ON0 = 4.3;

/** A letter's light (0 dead … 1 lit, more as it flares) at t. */
function letterLight(i: number, t: number): number {
  const off = RUN0 + i * RUN_DT;
  const on = ON0 + i * 0.26;
  if (t < off) return 1 + 0.06 * Math.sin(t * 50 + i * 2) * sat(t / 0.4) * (t > BLOW - 0.3 ? 1 : 0.3);
  if (t < off + 0.12) return 1.8;
  if (t < on) return 0;
  // buzzing back on: a stutter, then steady
  const k = t - on;
  if (k < 0.3) return hash(Math.floor(k * 40) + i * 17) > 0.45 ? 0.9 : 0.1;
  return 1;
}
/** The star's light, the EAT box's. */
const starLight = (t: number) => (t < BLOW ? 1 : t < BLOW + 0.1 ? 2.4 : t < ON0 - 0.2 ? 0 : sat((t - ON0 + 0.2) / 0.2));
const eatLight = (t: number) => (t < POUR ? 1 : t < POUR + 0.12 ? 1.8 : t < ON0 + 5 * 0.26 ? 0 : sat((t - ON0 - 1.3) / 0.15));

// ——— the world ———

function sky(ctx: Ctx, r: R): void {
  skyFill(
    ctx,
    { x: 0, y: 0, w: W, h: HZ + 4 },
    [
      [0, '#0a1234'],
      [0.5, '#1c2c68'],
      [0.85, '#4a4c8c'],
      [1, '#8a6a9a'],
    ],
    0.05,
  );
  // the first stars
  for (let i = 0; i < 40; i++) {
    const x = r() * W;
    const y = r() * HZ * 0.6;
    ctx.fillStyle = rgba('#f0f4ff', 0.3 + r() * 0.5);
    ctx.fillRect(x, y, 1, 1);
  }
  // trees and the low hills along the horizon, a town's lights far off
  ctx.fillStyle = '#141a3a';
  ctx.beginPath();
  ctx.moveTo(0, HZ + 2);
  for (let x = 0; x <= W; x += 5) ctx.lineTo(x, HZ - 6 - 6 * vnoise(x * 0.05, 1, 3) - (vnoise(x * 0.3, 2, 4) > 0.6 ? 8 * vnoise(x * 0.4, 3, 5) : 0));
  ctx.lineTo(W, HZ + 2);
  ctx.fill();
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = rgba(r() < 0.5 ? '#ffd890' : '#ffe8c0', 0.7);
    ctx.fillRect(r() * W, HZ - 3 - r() * 4, 1.2, 1.2);
  }
}

/** The diner at the back on the right: a long low streamline box, its windows warm, chrome bands, blue neon along the
 *  roof, a door at the end with steps; a glow spilling out on the lot. */
function diner(ctx: Ctx, r: R): void {
  const z = 5.2;
  const x0 = sx(-0.2, z);
  const x1 = W + 4;
  const base = sy(-1, z);
  const top = sy(0.6, z);
  const body = { x: x0, y: top, w: x1 - x0, h: base - top };
  solid(ctx, (c) => c.roundRect(body.x, body.y, body.w, body.h, 6), body, 'chrome', '#7a8aa0', { line: 1.4, texA: 0.3 });
  // the roof
  ctx.fillStyle = '#1a2040';
  ctx.fillRect(x0 - 3, top - 5, x1 - x0 + 6, 6);
  // the windows: a long run, warm, figures of booths and a counter in them
  const wy0 = top + body.h * 0.22;
  const wy1 = top + body.h * 0.62;
  for (let x = x0 + 10; x < x1 - 12; x += 22) {
    const g = ctx.createLinearGradient(0, wy0, 0, wy1);
    g.addColorStop(0, '#ffe2a0');
    g.addColorStop(1, '#ffb860');
    ctx.fillStyle = g;
    ctx.fillRect(x, wy0, 18, wy1 - wy0);
    // booths and heads inside
    ctx.fillStyle = rgba('#8a3a2a', 0.6);
    ctx.fillRect(x + 2, wy1 - 6, 14, 6);
    if (r() < 0.5) {
      ctx.fillStyle = rgba('#5a2a2a', 0.5);
      ctx.beginPath();
      ctx.arc(x + 6 + r() * 6, wy1 - 9, 2.6, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = rgba('#ffffff', 0.35);
    ctx.fillRect(x + 1, wy0 + 1, 3, wy1 - wy0 - 2);
  }
  glowFast(ctx, (x0 + x1) / 2, (wy0 + wy1) / 2, 160, '#ffc070', 0.22);
  // the chrome bands under them
  for (const k of [0.72, 0.82]) {
    ctx.fillStyle = '#d8e4f0';
    ctx.fillRect(x0 + 2, top + body.h * k, x1 - x0, 1.4);
    ctx.fillStyle = '#4a5468';
    ctx.fillRect(x0 + 2, top + body.h * k + 1.4, x1 - x0, 1);
  }
  // the red band at its foot
  ctx.fillStyle = '#a82a30';
  ctx.fillRect(x0 + 2, base - 5, x1 - x0, 5);
  // its door at the near end, lit
  ctx.fillStyle = '#ffe8b8';
  ctx.fillRect(x0 + 4, top + 6, 10, base - top - 8);
  ctx.fillStyle = rgba('#2a2a3a', 0.6);
  ctx.fillRect(x0 + 8, top + 8, 1, base - top - 10);
  // the light spilling out across the lot
  lightPool(ctx, (x0 + x1) / 2, base + 8, 220, 12, '#ffc070', 0.25, 'screen');
}

/** The diner's blue roof neon (live: it hums). */
function dinerNeon(ctx: Ctx, t: number): void {
  const z = 5.2;
  const x0 = sx(-0.2, z);
  const top = sy(0.6, z) - 7;
  const hum = 0.85 + 0.15 * Math.sin(phase(t, 3, w(3) * TAU));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#3a8aff', 0.45 * hum);
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x0, top);
  ctx.lineTo(W, top);
  ctx.stroke();
  ctx.strokeStyle = rgba('#d8f0ff', 0.9 * hum);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

/** The sign's body, its pole and its arrow, unlit: the cream blade, the steel can round it, the dead tubes. */
function signBody(ctx: Ctx, r: R): void {
  // the pole, down to its foot
  const pg = ctx.createLinearGradient(POLE.x - 5, 0, POLE.x + 5, 0);
  pg.addColorStop(0, '#6a7a9a');
  pg.addColorStop(0.4, '#2a3050');
  pg.addColorStop(1, '#10142a');
  ctx.fillStyle = pg;
  ctx.fillRect(POLE.x - 4.5, SIGN.y + 10, 9, POLE.foot - SIGN.y - 10);
  groundShadow(ctx, POLE.x + 6, POLE.foot, 14, 3, 0.6, '#04050c');
  // the EAT box hung under the blade on two short chains: blue enamel, bulb sockets round its edge
  ctx.strokeStyle = '#2a3050';
  ctx.lineWidth = 1.2;
  for (const x of [EATB.x + 8, EATB.x + EATB.w - 8]) {
    ctx.beginPath();
    ctx.moveTo(x, SIGN.y + SIGN.h + 4);
    ctx.lineTo(x, EATB.y);
    ctx.stroke();
  }
  solid(ctx, (c) => c.roundRect(EATB.x, EATB.y, EATB.w, EATB.h, 5), EATB, 'enamel', '#2a5aa8', { line: 1.6 });
  for (const [x, y] of eatBulbs()) {
    ctx.fillStyle = '#141828';
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, TAU);
    ctx.fill();
  }
  // the blade: a steel can, the cream face
  const can = { x: SIGN.x - 6, y: SIGN.y - 6, w: SIGN.w + 12, h: SIGN.h + 12 };
  solid(ctx, (c) => c.roundRect(can.x, can.y, can.w, can.h, 10), can, 'enamel', '#c83a3a', { line: 1.8 });
  const face = (c: Ctx) => c.roundRect(SIGN.x, SIGN.y, SIGN.w, SIGN.h, 6);
  solid(ctx, face, SIGN, 'enamel', '#7a6e72', { line: 1.2, texA: 0.25 });
  within(ctx, face, () => {
    // dusk on its face, a little grime
    const g = ctx.createLinearGradient(SIGN.x, 0, SIGN.x + SIGN.w, 0);
    g.addColorStop(0, rgba('#ffffff', 0.05));
    g.addColorStop(1, rgba('#1a2050', 0.4));
    ctx.fillStyle = g;
    ctx.fillRect(SIGN.x, SIGN.y, SIGN.w, SIGN.h);
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = rgba('#6a5a4a', 0.08);
      ctx.fillRect(SIGN.x + r() * SIGN.w, SIGN.y + r() * SIGN.h, 1 + r() * 2, 4 + r() * 14);
    }
  });
  // the dead tubes: the letters in dark red glass, the border's blue
  letters(ctx, '#8a2a34', 2.2, '#3a1418');
  ctx.strokeStyle = '#1a2a50';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(SIGN.x + 4, SIGN.y + 4, SIGN.w - 8, SIGN.h - 8, 4);
  ctx.stroke();
  // the star on top: a steel star, its bulbs dead
  starPath(ctx, STAR.x, STAR.y, 18);
  ctx.fillStyle = '#c8a030';
  ctx.fill();
  ctx.strokeStyle = '#3a2a10';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // EAT on the box, its dead tubes
  ctx.font = '700 13px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = '#10204a';
  ctx.lineWidth = 1.6;
  ctx.strokeText('EAT', EATB.x + EATB.w / 2, EATB.y + EATB.h / 2 + 1);
  // brackets holding the blade to the pole
  ctx.fillStyle = '#3a4058';
  ctx.fillRect(POLE.x - 10, SIGN.y + SIGN.h + 2, 20, 4);
}

/** The bulbs round the EAT box's edge. */
function eatBulbs(): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < 7; i++) out.push([EATB.x + 4 + (i * (EATB.w - 8)) / 6, EATB.y + 3.5]);
  for (let i = 6; i >= 0; i--) out.push([EATB.x + 4 + (i * (EATB.w - 8)) / 6, EATB.y + EATB.h - 3.5]);
  return out;
}

function starPath(ctx: Ctx, x: number, y: number, rad: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? rad * 0.45 : rad;
    if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
}

/** The letters as tubes, stroked (their outlines, as neon follows a letter's edge). */
function letters(ctx: Ctx, col: string, lw: number, under?: string, only?: number): void {
  ctx.font = '700 28px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (let i = 0; i < LETTERS.length; i++) {
    if (only !== undefined && i !== only) continue;
    const x = SIGN.x + SIGN.w / 2;
    const y = letterY(i);
    if (under) {
      ctx.strokeStyle = under;
      ctx.lineWidth = lw + 1.6;
      ctx.strokeText(LETTERS[i], x + 1, y + 1.5);
    }
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.strokeText(LETTERS[i], x, y);
  }
}

/** The car park: wet asphalt, its painted lines running back, patches, puddles holding the dusk. Pixel by pixel. */
function lot(ctx: Ctx): void {
  const k = Math.hypot(ctx.getTransform().a, ctx.getTransform().b) || 1;
  const y0 = HZ;
  const PW = Math.round(W * k);
  const PH = Math.round((H - y0) * k);
  const [c, cx] = makeCanvas(PW, PH);
  const img = cx.createImageData(PW, PH);
  for (let j = 0; j < PH; j++) {
    const y = y0 + (j + 0.5) / k;
    const z = F / Math.max(0.5, y - HZ);
    const fw = z / F / k;
    // (what the puddles hold: the sky above the horizon, mirrored)
    const ry = sat((y - HZ) / HZ);
    const ref = [lerp(138, 20, ry ** 0.5), lerp(106, 36, ry ** 0.5), lerp(154, 100, ry ** 0.5)];
    for (let i = 0; i < PW; i++) {
      const x = (i + 0.5) / k;
      const u = ((x - VX) * z) / F;
      const n = fbm(u * 2, z * 2, 3, 3) - 0.5;
      const grit = sat(1 - fw * 50) * (vnoise(u * 60, z * 60, 9) - 0.5);
      const patch = vnoise(u * 1.3 + 4, z * 1.3, 5) > 0.62 ? 0.85 : 1;
      let r0 = (56 + n * 20 + grit * 22) * patch;
      let g0 = (58 + n * 20 + grit * 22) * patch;
      let b0 = (76 + n * 22 + grit * 24) * patch;
      // the bays' lines, running back, a little worn
      const bay = (u + 3) / 1.4;
      const fu = bay - Math.floor(bay);
      const line = sat((0.025 - Math.min(fu, 1 - fu) * 1.4) / Math.max(0.004, fw) + 0.5) * (z < 5 ? 1 : 0) * (0.6 + 0.4 * vnoise(u * 8, z * 20, 4));
      r0 = lerp(r0, 220, line * 0.75);
      g0 = lerp(g0, 216, line * 0.75);
      b0 = lerp(b0, 200, line * 0.75);
      // wet all over: a sheen of the sky's violet at the horizon
      const sheen = sat((z - 2.5) / 6) * 0.35;
      r0 = lerp(r0, ref[0], sheen);
      g0 = lerp(g0, ref[1], sheen);
      b0 = lerp(b0, ref[2], sheen);
      const wet = wetAt(u, z);
      if (wet > 0) {
        const rip = (vnoise(u * 20, z * 34, 13) - 0.5) * 0.14;
        r0 = lerp(r0, ref[0] * (0.7 + rip), wet);
        g0 = lerp(g0, ref[1] * (0.7 + rip), wet);
        b0 = lerp(b0, ref[2] * (0.7 + rip), wet);
      }
      const q = (j * PW + i) * 4;
      img.data[q] = r0;
      img.data[q + 1] = g0;
      img.data[q + 2] = b0;
      img.data[q + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.drawImage(c, 0, y0, W, H - y0);
}

/** The car at the front left: a fifties nose, mint enamel, a heavy chrome bumper and grille, its headlights on. */
function car(ctx: Ctx): void {
  const by = 286;
  groundShadow(ctx, 92, by + 4, 120, 10, 0.7, '#05060e', 1.2);
  // the body: the hood going back and right, the fender's round front
  const body = (c: Ctx) => {
    c.moveTo(-6, 210);
    c.quadraticCurveTo(40, 196, 120, 200);
    c.quadraticCurveTo(170, 204, 190, 222);
    c.quadraticCurveTo(200, 240, 196, 262);
    c.lineTo(-6, 272);
    c.closePath();
  };
  solid(ctx, body, { x: -6, y: 196, w: 204, h: 76 }, 'enamel', '#6ac8b8', { line: 2 });
  within(ctx, body, () => {
    // the sign's red light along the hood, the dusk's blue down its side
    const g = ctx.createLinearGradient(0, 196, 0, 272);
    g.addColorStop(0, rgba('#ff8a98', 0.4));
    g.addColorStop(0.3, rgba('#ffffff', 0));
    g.addColorStop(1, rgba('#0a1430', 0.55));
    ctx.fillStyle = g;
    ctx.fillRect(-6, 196, 210, 80);
    // the hood's crease and its long highlight
    ctx.strokeStyle = rgba('#ffffff', 0.6);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 214);
    ctx.quadraticCurveTo(80, 202, 168, 214);
    ctx.stroke();
    ctx.strokeStyle = rgba('#1a4a48', 0.5);
    ctx.beginPath();
    ctx.moveTo(0, 222);
    ctx.quadraticCurveTo(80, 212, 172, 226);
    ctx.stroke();
  });
  // the windscreen's corner at the left edge, holding the sign
  ctx.fillStyle = '#1a2450';
  ctx.beginPath();
  ctx.moveTo(-6, 196);
  ctx.lineTo(30, 186);
  ctx.lineTo(44, 200);
  ctx.lineTo(-6, 208);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba('#ff6a7a', 0.35);
  ctx.fillRect(6, 192, 4, 12);
  // the headlight: a chrome ring, the lamp lit
  solid(ctx, (c) => c.ellipse(170, 238, 18, 17, 0, 0, TAU), { x: 152, y: 221, w: 36, h: 34 }, 'chrome', '#c8d4e0', { line: 1.6 });
  const hg = ctx.createRadialGradient(168, 236, 2, 170, 238, 13);
  hg.addColorStop(0, '#ffffff');
  hg.addColorStop(0.6, '#fff4d0');
  hg.addColorStop(1, '#e8c880');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.ellipse(170, 238, 13, 12.5, 0, 0, TAU);
  ctx.fill();
  // the grille: chrome bars under the hood's nose
  const gr = { x: 60, y: 238, w: 90, h: 20 };
  solid(ctx, (c) => c.roundRect(gr.x, gr.y, gr.w, gr.h, 8), gr, 'chrome', '#9aa8b8', { line: 1.4 });
  ctx.fillStyle = '#10142a';
  for (let i = 0; i < 7; i++) ctx.fillRect(gr.x + 8 + i * 11.5, gr.y + 4, 6, gr.h - 8);
  // the bumper: a big chrome bar with its bullet guards
  const bp = (c: Ctx) => {
    c.moveTo(-6, 262);
    c.quadraticCurveTo(100, 254, 200, 258);
    c.quadraticCurveTo(212, 266, 204, 276);
    c.quadraticCurveTo(100, 282, -6, 284);
    c.closePath();
  };
  solid(ctx, bp, { x: -6, y: 254, w: 214, h: 30 }, 'chrome', '#d0dae6', { line: 1.8 });
  within(ctx, bp, () => {
    // the sky in its chrome, the lot below, the sign's red
    const g = ctx.createLinearGradient(0, 254, 0, 284);
    g.addColorStop(0, rgba('#a8b8e8', 0.6));
    g.addColorStop(0.45, rgba('#ffffff', 0.7));
    g.addColorStop(0.55, rgba('#2a3048', 0.7));
    g.addColorStop(1, rgba('#4a3a5a', 0.5));
    ctx.fillStyle = g;
    ctx.fillRect(-6, 254, 214, 30);
    ctx.fillStyle = rgba('#ff5a6a', 0.5);
    ctx.fillRect(20, 262, 30, 2);
  });
  for (const gx of [80, 136]) {
    solid(ctx, (c) => c.ellipse(gx, 266, 8, 9, 0, 0, TAU), { x: gx - 8, y: 257, w: 16, h: 18 }, 'chrome', '#e0e8f0', { line: 1.2 });
  }
  // the hood ornament
  ctx.fillStyle = '#e0e8f0';
  ctx.beginPath();
  ctx.moveTo(120, 200);
  ctx.lineTo(150, 196);
  ctx.lineTo(124, 194);
  ctx.closePath();
  ctx.fill();
  // the headlight's beam on the wet lot
  lightPool(ctx, 300, 282, 150, 16, '#fff0c8', 0.25, 'screen');
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  lot(ctx);
  diner(ctx, r);
}

// ——— the parts ———

/** The sign's light on the feet: from up on the left, neon pink; the shade the dusk's blue; the diner's blue behind. */
const NEON: FootLight = {
  key: { from: [-0.8, -0.6], lit: '#ffd8e0', shade: '#2a3470' },
  wash: '#d8d4ee',
  bounce: { col: '#4a4a7a', a: 0.25, h: 0.3 },
  rims: [
    { from: [0.8, -0.5], col: '#7ab8ff', a: 0.8, w: 2 },
    { from: [-0.8, -0.6], col: '#ff8a9a', a: 0.5, w: 1.6 },
  ],
};

interface Parts {
  feet: LitFoot[];
  cols: HTMLCanvasElement[];
  lit: HTMLCanvasElement[];
  car: HTMLCanvasElement;
  sign: HTMLCanvasElement;
  mask: HTMLCanvasElement;
  buf: HTMLCanvasElement;
}

/** A letter lit: its glow and its hot tube, on a sprite the sign's size. */
function litLetter(i: number): HTMLCanvasElement {
  const [c, x] = makeCanvas(SIGN.w + 40, 48);
  x.translate(-(SIGN.x - 20), -(letterY(i) - 24));
  x.save();
  x.filter = 'blur(3px)';
  x.globalAlpha = 0.7;
  letters(x, '#e8102a', 6, undefined, i);
  x.restore();
  letters(x, '#ff3a4a', 3, undefined, i);
  letters(x, '#ffd8dc', 1.1, undefined, i);
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const feet: LitFoot[] = [];
  const cols: HTMLCanvasElement[] = [];
  for (const f of FEET) {
    const lf = legTop(yield* litFootSteps(f.id, pose({ curl: 0.15, wiggle: [0.1, -0.1, 0.1, -0.1, 0.1] }), f.w, { leg: 60, light: NEON }));
    feet.push(lf);
    yield;
    // (a round leg: the neon's pink down its left, the dusk's blue rim on its right)
    cols.push(shapedLeg(lf, f.y + 40, { key: -1, lit: '#ff9aa8', litA: 0.32, shade: '#0a1030', shadeA: 0.45, rim: { col: '#4a8aff', a: 0.5 }, dark: { col: '#0a0c1e', a: 0.35 }, calf: 0.14 }));
    yield;
  }
  const lit: HTMLCanvasElement[] = [];
  for (let i = 0; i < LETTERS.length; i++) lit.push(litLetter(i));
  yield;
  // the car, painted once (it sits over the sparks' fall and the lot)
  const [carC, cx] = makeCanvas(214, 110);
  cx.translate(6, -186);
  car(cx);
  yield;
  // the sign, painted once: drawn over the far foot behind its pole
  const [sign, sgx] = makeCanvas(SIGN_BOX.w, SIGN_BOX.h);
  sgx.translate(-SIGN_BOX.x, -SIGN_BOX.y);
  signBody(sgx, rng(hashStr('cascade:sign')));
  yield;
  const mask = puddleMask();
  const [buf] = makeCanvas(RB.w, RB.h);
  return (partsC.v = { feet, cols, lit, car: carC, sign, mask, buf });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— live ———

/** The neon: each letter's light, the border's, the star's bulbs, the EAT box's chasing bulbs and EAT. `refl`: as the
 *  puddles hold it (no flash, no light thrown on the lot). */
function neon(ctx: Ctx, P: Parts, t: number, refl = false): void {
  const total = LETTERS.reduce((s, _, i) => s + Math.min(1, letterLight(i, t)), 0) / LETTERS.length;
  // the light it throws round it
  glowFast(ctx, SIGN.x + SIGN.w / 2, SIGN.y + SIGN.h / 2, 140, '#ff2a4a', 0.16 * total);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < LETTERS.length; i++) {
    const l = letterLight(i, t);
    // (a dead letter keeps a faint glow in its tubes, so the sign never goes flat grey)
    ctx.globalAlpha = Math.max(0.14, Math.min(1, l));
    if (l <= 0) {
      if (!refl) ctx.drawImage(P.lit[i], SIGN.x - 20, letterY(i) - 24);
      continue;
    }
    ctx.drawImage(P.lit[i], SIGN.x - 20, letterY(i) - 24);
    if (l > 1) glowFast(ctx, SIGN.x + SIGN.w / 2, letterY(i), 40, '#fff0f0', 0.5 * (l - 1));
  }
  ctx.globalAlpha = 1;
  // the border's blue tube (it stays on: it's another circuit)
  const hum = 0.85 + 0.15 * Math.sin(phase(t, 5, w(5) * TAU));
  ctx.strokeStyle = rgba('#3a7aff', 0.5 * hum);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(SIGN.x + 4, SIGN.y + 4, SIGN.w - 8, SIGN.h - 8, 4);
  ctx.stroke();
  ctx.strokeStyle = rgba('#d8ecff', 0.9 * hum);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // the star's bulbs
  const sl = starLight(t);
  if (sl > 0) {
    glowFast(ctx, STAR.x, STAR.y, 30, '#ffd860', 0.35 * Math.min(1, sl));
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * TAU) / 5;
      // (4 blinks a second: 24 a loop, even, so each bulb is as it was at the loop point)
      const on = (Math.floor(t * 4 + 0.5) + i) % 2 ? 1 : 0.5;
      ctx.fillStyle = rgba('#fff4c0', Math.min(1, sl) * on);
      ctx.beginPath();
      ctx.arc(STAR.x + Math.cos(a) * 13, STAR.y + Math.sin(a) * 13, 2, 0, TAU);
      ctx.fill();
    }
  }
  // the EAT box's bulbs, chasing round it; EAT
  const al = eatLight(t);
  if (al > 0) {
    // (8 steps a second: 48 a loop, a whole number of rounds of three)
    const ph = Math.floor(t * 8 + 0.5);
    for (const [i, [x, y]] of eatBulbs().entries()) {
      const on = (i - ph + 300) % 3 === 0 ? 1 : 0.35;
      glowFast(ctx, x, y, 6, '#ffd860', 0.5 * on * Math.min(1, al));
      ctx.fillStyle = rgba('#fff8d8', on * Math.min(1, al));
      ctx.beginPath();
      ctx.arc(x, y, 1.8, 0, TAU);
      ctx.fill();
    }
    ctx.font = '700 13px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = rgba('#3a8aff', 0.6 * Math.min(1, al));
    ctx.lineWidth = 4;
    ctx.strokeText('EAT', EATB.x + EATB.w / 2, EATB.y + EATB.h / 2 + 1);
    ctx.strokeStyle = rgba('#e8f4ff', Math.min(1, al));
    ctx.lineWidth = 1.3;
    ctx.strokeText('EAT', EATB.x + EATB.w / 2, EATB.y + EATB.h / 2 + 1);
  }
  ctx.restore();
  if (refl) return;
  // the short: a blue-white flash at the star (and a crackle of warning before it)
  const fl = bump(t, BLOW - 0.02, BLOW + 0.25) + 0.4 * bump(t, 0.42, 0.52);
  if (fl > 0) {
    glowFast(ctx, STAR.x, STAR.y, 110, '#a8d0ff', 0.7 * fl);
    glowFast(ctx, STAR.x, STAR.y, 30, '#ffffff', fl);
    // a crackle of arcs off it
    ctx.strokeStyle = rgba('#e0f0ff', fl);
    ctx.lineWidth = 1.4;
    for (let j = 0; j < 4; j++) {
      const a = hash(j + 3) * TAU;
      ctx.beginPath();
      ctx.moveTo(STAR.x, STAR.y);
      let px = STAR.x;
      let py = STAR.y;
      for (let s = 1; s <= 4; s++) {
        px += Math.cos(a) * 7 + (hash(j * 7 + s) - 0.5) * 8;
        py += Math.sin(a) * 7 + (hash(j * 5 + s) - 0.5) * 8;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }
  // its light lying on the lot, as bright as the sign is lit, a red streak down the wet
  lightPool(ctx, POLE.x, 236, 220, 34, '#ff4a6a', 0.2 * total, 'screen');
  const g = ctx.createLinearGradient(0, POLE.foot, 0, H);
  g.addColorStop(0, rgba('#ff3a5a', 0));
  g.addColorStop(0.3, rgba('#ff3a5a', 0.24 * total));
  g.addColorStop(1, rgba('#ff3a5a', 0.1 * total));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = g;
  ctx.fillRect(POLE.x - 34, POLE.foot, 68, H - POLE.foot);
  ctx.restore();
}

/** The fuse: a fizzing head of sparks running from the star down the letters and along the arrow to its tip. */
function fuseAt(t: number): [number, number] {
  const k = sat((t - RUN0) / (POUR - RUN0));
  // (down the blade to its foot by 0.75, then along the arrow)
  // (down the blade, then down the EAT box to its bottom corner)
  if (k < 0.8) return [SIGN.x + SIGN.w / 2 + Math.sin(k * 40) * 8, lerp(STAR.y + 14, SIGN.y + SIGN.h, k / 0.8)];
  return [lerp(SIGN.x + SIGN.w / 2, POUR_X, (k - 0.8) / 0.2), lerp(SIGN.y + SIGN.h, EATB.y + EATB.h, (k - 0.8) / 0.2)];
}

function fuse(ctx: Ctx, t: number): void {
  if (t < RUN0 || t > POUR + 0.05) return;
  const [x, y] = fuseAt(t);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, x, y, 16, '#ffb040', 0.45);
  glowFast(ctx, x, y, 6, '#ffffff', 0.7);
  ctx.strokeStyle = rgba('#fff4d0', 0.9);
  ctx.lineWidth = 1.4;
  for (let j = 0; j < 8; j++) {
    const a = hash(j + Math.floor(t * 30) * 13) * TAU;
    const l = 6 + hash(j * 3 + Math.floor(t * 30)) * 10;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
  ctx.restore();
}

interface Spark {
  t0: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  hot: number;
}

/** Every spark in the loop, made once: the star's burst, each letter's, the pour off the arrow and the bounces from
 *  foot to foot, the fizzle. Each flies on its own from when it's made. */
const SPARKS: Spark[] = (() => {
  const out: Spark[] = [];
  let n = 0;
  const h = () => hash(++n * 1.37);
  const burst = (t0: number, x: number, y: number, count: number, sp: number, up: number, life: number) => {
    for (let i = 0; i < count; i++) {
      const a = h() * TAU;
      const v = sp * (0.3 + h() * 0.7);
      out.push({ t0: t0 + h() * 0.06, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, life: life * (0.6 + h() * 0.5), hot: 0.7 + h() * 0.3 });
    }
  };
  burst(0.44, STAR.x, STAR.y, 6, 70, 30, 0.5);
  burst(BLOW, STAR.x, STAR.y, 40, 130, 40, 0.9);
  // a loose letter sputtering after it's come back on
  burst(5.2, SIGN.x + SIGN.w / 2 + 12, letterY(2), 8, 60, 10, 0.45);
  for (let i = 0; i < LETTERS.length; i++) burst(RUN0 + i * RUN_DT, SIGN.x + SIGN.w / 2 + (h() - 0.5) * 20, letterY(i), 20, 80, 10, 0.8);
  // the pour off the arrow's tip, and the bounces: each a bundle of sparks flying from one place to the next
  const hop = (t0: number, x0: number, y0: number, x1: number, y1: number, dt: number, count: number) => {
    const g = G;
    for (let i = 0; i < count; i++) {
      const tt = dt * (0.85 + h() * 0.3);
      const tx = x1 + (h() - 0.5) * 24;
      const ty = y1 + (h() - 0.5) * 10;
      out.push({ t0: t0 + h() * 0.08, x: x0, y: y0, vx: (tx - x0) / tt, vy: (ty - y0 - 0.5 * g * tt * tt) / tt, life: tt + 0.05, hot: 0.8 + h() * 0.2 });
    }
  };
  const top = (i: number) => [FEET[i].x, FEET[i].y - FEET[i].w * 0.95] as const;
  hop(POUR, POUR_X, EATB.y + EATB.h, ...top(0), HIT[0] - POUR, 26);
  for (let i = 0; i < 3; i++) hop(HIT[i], ...top(i), ...top(i + 1), HIT[i + 1] - HIT[i], 22);
  // the fuse running down the sign: sparks dripping off it all the way
  for (let q = RUN0; q < POUR; q += 0.04) {
    const [fx, fy] = fuseAt(q);
    for (let m = 0; m < 3; m++) {
      const a = -Math.PI / 2 + (h() - 0.5) * 2.4;
      const v = 30 + h() * 60;
      out.push({ t0: q, x: fx + (h() - 0.5) * 10, y: fy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + h() * 0.4, hot: 0.6 + h() * 0.4 });
    }
  }
  // off the last foot into the puddle in front
  hop(HIT[3], ...top(3), 300, 290, FIZZ - HIT[3], 14);
  // at each landing, a splash of little ones
  for (let i = 0; i < 4; i++) burst(HIT[i], top(i)[0], top(i)[1], 20, 120, 70, 0.5);
  return out;
})();

function sparks(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const s of SPARKS) {
    const d = t - s.t0;
    if (d < 0 || d > s.life) continue;
    const x = s.x + s.vx * d;
    const y = s.y + s.vy * d + 0.5 * G * d * d;
    const k = d / s.life;
    // its streak: back along its path
    const pd = Math.max(0, d - 0.035);
    const px = s.x + s.vx * pd;
    const py = s.y + s.vy * pd + 0.5 * G * pd * pd;
    const a = (1 - k * k) * s.hot;
    ctx.strokeStyle = rgba(mix('#ff8a2a', '#ffe8a0', 1 - k), 0.9 * a);
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(x, y);
    ctx.stroke();
    glowFast(ctx, x, y, 14, '#ffa040', 0.6 * a);
    ctx.fillStyle = rgba('#f4f8ff', a);
    ctx.beginPath();
    ctx.arc(x, y, 3.2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** A foot: still, then yelping as the sparks land on it (a jump, its toes flung up), smoking a little after. */
function foot(ctx: Ctx, P: Parts, i: number, t: number): void {
  const f = FEET[i];
  const d = t - HIT[i];
  const jump = d > 0 && d < 0.4 ? Math.sin((d / 0.4) * Math.PI) : 0;
  const land = d > 0.36 && d < 0.5 ? Math.sin(((d - 0.36) / 0.14) * Math.PI) : 0;
  const shake = d > 0 && d < 0.5 ? Math.sin(d * 50) * 0.08 * (1 - d / 0.5) : 0;
  // (before: shifting their weight, waiting for a table)
  const idle = Math.sin(phase(t, 1, w(1 / 2) * TAU) + i * 1.7) * 0.03;
  const stance = { tilt: idle + shake, sx: 1 + land * 0.1 - jump * 0.06, sy: 1 - land * 0.12 + jump * 0.1, lift: jump * 0.5 * 220 };
  groundShadow(ctx, f.x + f.w * 0.08, f.y + 1, f.w * 0.55 * (1 - jump * 0.3), Math.max(2.5, f.w * 0.08), 0.85 * (1 - jump * 0.4), '#02030a', 1.3);
  drawLegColumn(ctx, P.feet[i], P.cols[i], stance, f.x, f.y, f.w, f.y + 40);
  drawLitFoot(ctx, P.feet[i], stance, f.x, f.y, f.w);
  // the yelp: lines of alarm round it
  const ye = bump(d, 0, 0.6);
  if (ye > 0) {
    ctx.strokeStyle = rgba('#ffffff', 0.9 * ye);
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    const cy = f.y - f.w * 0.75 - jump * 0.5 * f.w;
    for (const a of [-2.6, -2.1, -1.0, -0.5]) {
      const r0 = f.w * 0.62;
      const r1 = f.w * (0.78 + 0.1 * ye);
      ctx.beginPath();
      ctx.moveTo(f.x + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.7);
      ctx.lineTo(f.x + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.7);
      ctx.stroke();
    }
  }
  // and a '!' popping up over it
  const ex = bump(d, 0.02, 1.0);
  if (ex > 0) {
    const s = (0.5 + 0.5 * Math.min(1, ex * 2)) * (14 + f.w * 0.22);
    ctx.save();
    ctx.translate(f.x + f.w * 0.42, f.y - f.w * 1.05 - jump * 0.5 * f.w - ex * 8);
    ctx.rotate(0.15);
    ctx.font = `700 ${s.toFixed(1)}px Fredoka, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = Math.min(1, ex * 2);
    ctx.strokeStyle = '#1a1030';
    ctx.lineWidth = 3;
    ctx.strokeText('!', 0, 0);
    ctx.fillStyle = '#ffe860';
    ctx.fillText('!', 0, 0);
    ctx.restore();
  }
  // a wisp of smoke after
  const sm = d > 0.2 && d < 1.6 ? (d - 0.2) / 1.4 : -1;
  if (sm >= 0) {
    ctx.fillStyle = rgba('#a8a8c8', 0.3 * (1 - sm));
    ctx.beginPath();
    ctx.arc(f.x + Math.sin(sm * 6) * 4, f.y - f.w * 0.9 - sm * 30, 3 + sm * 8, 0, TAU);
    ctx.fill();
  }
  // the sparks' light on it as they land
  const gl = bump(d, -0.05, 0.3);
  if (gl > 0) glowFast(ctx, f.x, f.y - f.w * 0.8 - jump * 0.5 * f.w, f.w * 1.2, '#ffb050', 0.6 * gl);
}

/** The puddles' mask in the reflections' box. */
function puddleMask(): HTMLCanvasElement {
  const [c, cx] = makeCanvas(RB.w, RB.h);
  const img = cx.createImageData(RB.w, RB.h);
  for (let j = 0; j < RB.h; j++) {
    const y = RB.y + j + 0.5;
    const z = F / Math.max(0.5, y - HZ);
    for (let i = 0; i < RB.w; i++) {
      const u = ((RB.x + i + 0.5 - VX) * z) / F;
      const q = (j * RB.w + i) * 4;
      img.data[q] = img.data[q + 1] = img.data[q + 2] = 255;
      img.data[q + 3] = 255 * (0.18 + 0.82 * wetAt(u, z)) * sat(Math.min(i, RB.w - i) / 30);
    }
  }
  cx.putImageData(img, 0, 0);
  return c;
}

/** The sign's neon in the puddles: drawn upside down about the pole's foot (squashed, as the wet lies back from us),
 *  kept to the wet. */
function reflections(ctx: Ctx, P: Parts, t: number): void {
  const b = P.buf.getContext('2d')!;
  b.setTransform(1, 0, 0, 1, 0, 0);
  b.globalCompositeOperation = 'source-over';
  b.globalAlpha = 1;
  b.clearRect(0, 0, RB.w, RB.h);
  b.save();
  b.translate(-RB.x, -RB.y + POLE.foot);
  b.scale(1, -0.5);
  b.translate(0, -POLE.foot);
  neon(b, P, t, true);
  b.restore();
  b.globalCompositeOperation = 'destination-in';
  b.drawImage(P.mask, 0, 0);
  b.globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(P.buf, RB.x, RB.y);
  ctx.restore();
}

/** The fizzle: the last sparks hiss out in the puddle in front, a puff of steam, rings. */
function fizzle(ctx: Ctx, t: number): void {
  const d = t - FIZZ;
  if (d < 0 || d > 1.2) return;
  const k = d / 1.2;
  ctx.strokeStyle = rgba('#c8d8ff', 0.6 * (1 - k));
  ctx.lineWidth = 1.2;
  for (const s of [0, 0.3]) {
    const kk = k - s;
    if (kk <= 0) continue;
    ctx.beginPath();
    ctx.ellipse(300, 290, 10 + kk * 50, 2 + kk * 8, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.fillStyle = rgba('#d8dce8', 0.35 * (1 - k));
  for (let j = 0; j < 3; j++) {
    ctx.beginPath();
    ctx.arc(292 + j * 9, 282 - k * 30 - j * 4, 4 + k * 10, 0, TAU);
    ctx.fill();
  }
}

/** Glints on the car's chrome as the sparks pass over it. */
function chrome(ctx: Ctx, t: number): void {
  for (const [t0, x, y] of [
    [BLOW + 0.1, 107, 279],
    [RUN0 + 0.6, 62, 282],
    [POUR + 0.1, 130, 255],
    [HIT[2], 32, 285],
  ] as const) {
    const g = bump(t, t0, t0 + 0.4);
    if (g <= 0) continue;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x, y, 20 * g, '#ffe8c0', 0.9 * g);
    ctx.strokeStyle = rgba('#ffffff', g);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x - 10 * g, y);
    ctx.lineTo(x + 10 * g, y);
    ctx.moveTo(x, y - 7 * g);
    ctx.lineTo(x, y + 7 * g);
    ctx.stroke();
    ctx.restore();
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  dinerNeon(ctx, t);
  reflections(ctx, P, t);
  // the far foot behind the sign's pole, then the sign, then the nearer feet
  foot(ctx, P, 0, t);
  ctx.drawImage(P.sign, SIGN_BOX.x, SIGN_BOX.y);
  neon(ctx, P, t);
  for (let i = 1; i < FEET.length; i++) foot(ctx, P, i, t);
  ctx.drawImage(P.car, -2, 222, P.car.width * 0.75, P.car.height * 0.75);
  chrome(ctx, t);
  fizzle(ctx, t);
  fuse(ctx, t);
  sparks(ctx, t);
}

const STILL_T = 1.22;

export const CASCADE_CARD: CardSceneSpec = {
  id: 'cascade',
  frame: 'window',
  motion: 'moving',
  focus: { x: 280, y: 150, r: 130 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#e8ecff', 0.03, { warm: '#ff9aa8', cool: '#3a5aa8', a: 0.14 }),
  shade: cardVignette({ frame: 'window' }, 0.32, '#04060e', 0.5),
};

registerCardScene(CASCADE_CARD, (k) => {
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
