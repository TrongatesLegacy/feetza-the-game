// Lightning Storm's card (Epic: a window, always moving): the umbrellas (the Epic gate, LS2). A tram stop in heavy
// rain at dusk: a grey-green sky, the town's roofs and lit windows, the overhead wires strung across on their poles,
// a tram waiting on the far track with its headlamp glowing through the rain; on the platform six feet stand in a
// row, each under a steel umbrella hooked over its toes. Lightning: a bolt cracks down onto the first umbrella's tip,
// and leaps, a hard white-gold zigzag, tip to tip along the row, every umbrella blazing as it's hit and every foot
// jumping, toes splayed; the last one spits sparks off the end. Then the rain, the wet rails and the puddles on the
// near track mirroring the light, the umbrellas smoking a little, the tram's lamp, until it strikes again.
//
// Far to near: the street (sky, roofs, wires, the far track, the tram, the platform, the near track and its puddles:
// painted once). Live: the rain, the tram's lamp and its streaks in the rails, the feet and their umbrellas (rain
// splashing off them; struck, jumping), the bolt and the zaps, the flashes and their light in the puddles, sparks,
// smoke.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('storm');

const W = 560;
const H = 300;
const LOOP = 6;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
/** Whole cycles a loop, as cycles a second: for 0..1 phases that wrap at the loop. */
const cyc = (rate: number) => Math.max(1, Math.round(rate * LOOP)) / LOOP;
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const INK = '#0c1410';

/** The platform: its back edge, its front edge (the yellow strip), the near track's two rails. */
const PLAT_BACK = 172;
const PLAT_FRONT = 230;
const RAILS = [252, 284];
/** The tram's headlamp. */
const LAMP = { x: 498, y: 150 };
/** The feet in their row (id, where its sole stands, its width); each one's umbrella's tip above it. */
const FEET = ['bob', 'patty', 'baby', 'tony', 'clara', 'sneaker'].map((id, i) => {
  const x = 100 + i * 74;
  const y = 214 + (i % 2 ? 4 : 0);
  return { id, x, y, w: 68 };
});
const UMB = { r: 38, rimY: -110, tipY: -148 };
const tipOf = (i: number, lift = 0) => ({ x: FEET[i].x + 2, y: FEET[i].y + UMB.tipY - lift });
/** The beats: the bolt comes down on the first umbrella, the zap leaps along the row one gap at a time, and the whole
 *  chain holds, crackling, until a little after it reaches the end. */
const STRIKE = 1.0;
const HOP = 0.17;
const hitT = (i: number) => STRIKE + i * HOP;
const HOLD = hitT(5) + 0.35;
/** The chain's crackle while it holds (0…1, flickering), then gone. */
const holdAt = (t: number) => (t < STRIKE || t > HOLD + 0.2 ? 0 : (t > HOLD ? 1 - (t - HOLD) / 0.2 : 1) * (0.75 + 0.25 * Math.sin(t * 90)));
/** The still: the zap halfway along, two feet in the air. */
const STILL_T = hitT(4) + 0.06;

// ——— the street ———

function sky(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, 0, 0, 170);
  g.addColorStop(0, '#1e2a26');
  g.addColorStop(0.6, '#3e4e46');
  g.addColorStop(1, '#5a6a5c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 172);
  // heavy clouds: dark lumps, their bellies catching the town's glow
  for (let i = 0; i < 26; i++) {
    const cx = hash(i + 1) * W;
    const cy = 8 + hash(i + 2) * 60;
    const r = 30 + hash(i + 3) * 40;
    const cg = ctx.createRadialGradient(cx, cy + r * 0.3, 2, cx, cy, r);
    cg.addColorStop(0, rgba(i % 3 ? '#4a5a52' : '#6a786a', 0.6));
    cg.addColorStop(1, rgba('#24302a', 0));
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.fill();
  }
}

/** The town across the tracks: roofs, chimneys, lit windows, a church spire. */
function town(ctx: Ctx): void {
  let x = -10;
  let i = 0;
  while (x < W) {
    const bw = 40 + hash(i + 10) * 46;
    const top = 92 + hash(i + 11) * 34;
    ctx.fillStyle = i % 2 ? '#26302c' : '#2c3430';
    ctx.beginPath();
    ctx.moveTo(x, 160);
    ctx.lineTo(x, top);
    if (i % 3 === 0) {
      ctx.lineTo(x + bw / 2, top - 16);
      ctx.lineTo(x + bw, top);
    } else ctx.lineTo(x + bw, top);
    ctx.lineTo(x + bw, 160);
    ctx.closePath();
    ctx.fill();
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 3; c++) {
        if (hash(i * 11 + r * 3 + c) < 0.45) continue;
        const wx = x + 6 + c * ((bw - 18) / 2);
        const wy = top + 8 + r * 16;
        if (wy > 148) continue;
        ctx.fillStyle = hash(i + r * 2 + c) > 0.5 ? '#ffd890' : '#e8b060';
        ctx.fillRect(wx, wy, 7, 9);
        glowFast(ctx, wx + 3.5, wy + 4.5, 10, '#ffc870', 0.25);
      }
    x += bw + 2;
    i++;
  }
  // a spire
  ctx.fillStyle = '#222a26';
  ctx.beginPath();
  ctx.moveTo(300, 160);
  ctx.lineTo(300, 92);
  ctx.lineTo(310, 52);
  ctx.lineTo(320, 92);
  ctx.lineTo(320, 160);
  ctx.closePath();
  ctx.fill();
  // the rain's haze over it
  const hz = ctx.createLinearGradient(0, 80, 0, 170);
  hz.addColorStop(0, rgba('#6a7a6c', 0));
  hz.addColorStop(1, rgba('#6a7a6c', 0.45));
  ctx.fillStyle = hz;
  ctx.fillRect(0, 80, W, 92);
}

/** The overhead wires on their poles, sagging across the sky. */
function wires(ctx: Ctx): void {
  for (const px of [24, 536]) {
    solid(ctx, (p) => p.rect(px - 3, 18, 6, PLAT_BACK - 18), { x: px - 3, y: 18, w: 6, h: PLAT_BACK - 18 }, 'chrome', '#4a5450', { line: 1, ink: INK });
    solid(ctx, (p) => p.rect(px - 14, 24, 28, 4), { x: px - 14, y: 24, w: 28, h: 4 }, 'chrome', '#4a5450', { line: 1, ink: INK });
  }
  ctx.strokeStyle = '#141a18';
  for (const [y, sag, lw] of [
    [28, 14, 1.6],
    [36, 12, 1.2],
    [20, 10, 1],
  ] as const) {
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(10, y);
    ctx.quadraticCurveTo(W / 2, y + sag * 2, W - 10, y);
    ctx.stroke();
  }
}

/** The far track and the tram on it, its front towards us on the right, dim in the rain (its lamp is live). */
function tram(ctx: Ctx): void {
  ctx.fillStyle = '#2a302c';
  ctx.fillRect(0, 158, W, 14);
  ctx.strokeStyle = rgba('#8a9a90', 0.6);
  ctx.lineWidth = 1;
  for (const y of [162, 168]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  // the tram: a long body running off to the left behind the platform, its rounded front on the right
  const body = (p: Ctx) => {
    p.moveTo(330, 166);
    p.lineTo(330, 112);
    p.lineTo(500, 108);
    p.quadraticCurveTo(528, 110, 530, 130);
    p.lineTo(530, 166);
    p.closePath();
  };
  solid(ctx, body, { x: 330, y: 108, w: 200, h: 58 }, 'enamel', '#8a3a2a', { line: 1.4, ink: INK });
  ctx.fillStyle = '#e8d8a0';
  ctx.fillRect(330, 140, 200, 4);
  for (let k = 0; k < 5; k++) {
    ctx.fillStyle = '#ffe0a0';
    ctx.fillRect(340 + k * 30, 118, 22, 16);
    ctx.fillStyle = rgba('#3a2a1a', 0.35);
    ctx.fillRect(340 + k * 30, 118, 22, 4);
    glowFast(ctx, 351 + k * 30, 126, 18, '#ffd080', 0.25);
  }
  ctx.fillStyle = '#c8d8d0';
  ctx.beginPath();
  ctx.moveTo(500, 116);
  ctx.quadraticCurveTo(520, 118, 524, 132);
  ctx.lineTo(500, 132);
  ctx.closePath();
  ctx.fill();
  // its pantograph up to the wire
  ctx.strokeStyle = '#141a18';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(420, 108);
  ctx.lineTo(436, 70);
  ctx.lineTo(420, 38);
  ctx.stroke();
  // the rain's haze over it
  ctx.fillStyle = rgba('#6a7a6c', 0.3);
  ctx.fillRect(330, 100, 210, 72);
}

/** The platform (wet paving, the yellow edge strip, puddles) and the near track (the bed, sleepers, the rails, puddles
 *  lying between). */
function ground(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, PLAT_BACK, 0, PLAT_FRONT);
  g.addColorStop(0, '#4a524c');
  g.addColorStop(1, '#3a403c');
  ctx.fillStyle = g;
  ctx.fillRect(0, PLAT_BACK, W, PLAT_FRONT - PLAT_BACK);
  ctx.strokeStyle = rgba('#1a201c', 0.4);
  ctx.lineWidth = 1;
  for (let k = 0; k < 5; k++) {
    const y = PLAT_BACK + 6 + k * k * 2.6;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  for (let k = -12; k <= 12; k++) {
    ctx.beginPath();
    ctx.moveTo(280 + k * 30, PLAT_BACK);
    ctx.lineTo(280 + k * 48, PLAT_FRONT - 8);
    ctx.stroke();
  }
  // the wet sheen: the sky lying in the paving, and the tram's windows in it, long warm smears
  ctx.fillStyle = rgba('#8a9a8c', 0.18);
  ctx.fillRect(0, PLAT_BACK, W, PLAT_FRONT - PLAT_BACK);
  for (let k = 0; k < 5; k++) {
    const sx = 351 + k * 30;
    const sg = ctx.createLinearGradient(0, PLAT_BACK, 0, PLAT_FRONT - 8);
    sg.addColorStop(0, rgba('#ffd890', 0.35));
    sg.addColorStop(1, rgba('#ffd890', 0));
    ctx.fillStyle = sg;
    ctx.fillRect(sx - 8, PLAT_BACK, 16, PLAT_FRONT - 8 - PLAT_BACK);
  }
  // the yellow edge strip and the edge
  ctx.fillStyle = '#c8a830';
  ctx.fillRect(0, PLAT_FRONT - 8, W, 6);
  ctx.fillStyle = rgba('#fff0a0', 0.3);
  ctx.fillRect(0, PLAT_FRONT - 8, W, 1.5);
  ctx.fillStyle = '#5a605a';
  ctx.fillRect(0, PLAT_FRONT - 2, W, 4);
  ctx.fillStyle = '#1a1e1c';
  ctx.fillRect(0, PLAT_FRONT + 2, W, 6);
  // the near track: a dark wet bed
  const tg = ctx.createLinearGradient(0, PLAT_FRONT + 8, 0, H);
  tg.addColorStop(0, '#262c28');
  tg.addColorStop(1, '#141816');
  ctx.fillStyle = tg;
  ctx.fillRect(0, PLAT_FRONT + 8, W, H - PLAT_FRONT - 8);
  // sleepers
  for (let x = -10; x < W; x += 34) {
    ctx.fillStyle = '#2e2a26';
    ctx.fillRect(x, 246, 22, 46);
    ctx.fillStyle = rgba('#000000', 0.25);
    ctx.fillRect(x, 288, 22, 4);
  }
  // the puddles: the sky's grey-green lying flat in them, and the rails (drawn after)
  for (const p of PUDDLES) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, TAU);
    ctx.clip();
    const pg = ctx.createLinearGradient(0, p.y - p.ry, 0, p.y + p.ry);
    pg.addColorStop(0, '#4a5a52');
    pg.addColorStop(0.5, '#2a3430');
    pg.addColorStop(1, '#1a2220');
    ctx.fillStyle = pg;
    ctx.fillRect(p.x - p.rx, p.y - p.ry, p.rx * 2, p.ry * 2);
    ctx.restore();
    ctx.strokeStyle = rgba('#141816', 0.25);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, TAU);
    ctx.stroke();
  }
  // the rails: steel, wet, their tops bright
  for (const y of RAILS) {
    solid(ctx, (p) => p.rect(0, y - 3, W, 6), { x: 0, y: y - 3, w: W, h: 6 }, 'chrome', '#7a8480', { line: 1, ink: INK });
    ctx.fillStyle = rgba('#e8f0e8', 0.55);
    ctx.fillRect(0, y - 3, W, 1.2);
  }
  // the stop's pole and its round sign at the platform's left end
  solid(ctx, (p) => p.rect(30, 70, 5, PLAT_FRONT - 78), { x: 30, y: 70, w: 5, h: PLAT_FRONT - 78 }, 'chrome', '#8a9490', { line: 1, ink: INK });
  solid(ctx, (p) => p.arc(32.5, 70, 15, 0, TAU), { x: 17.5, y: 55, w: 30, h: 30 }, 'enamel', '#e8e4d8', { line: 1.4, ink: INK });
  ctx.fillStyle = '#2a7a4a';
  ctx.beginPath();
  ctx.arc(32.5, 70, 11, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('T', 32.5, 71);
}

const PUDDLES = [
  { x: 110, y: 268, rx: 96, ry: 13 },
  { x: 340, y: 270, rx: 120, ry: 15 },
  { x: 520, y: 266, rx: 70, ry: 11 },
  { x: 220, y: 292, rx: 90, ry: 9 },
  { x: 460, y: 293, rx: 70, ry: 8 },
  { x: 60, y: 220, rx: 40, ry: 5 },
  { x: 280, y: 223, rx: 50, ry: 5 },
  { x: 520, y: 221, rx: 34, ry: 4 },
];

function world(ctx: Ctx): void {
  sky(ctx);
  town(ctx);
  tram(ctx);
  wires(ctx);
  ground(ctx);
}

// ——— the umbrellas ———

/** A steel umbrella painted once: the canopy's panels between its ribs (lit on the left, dark on the right), its
 *  rim's points, the tip; drawn about its shaft's top, the tip at (0, tipY - rimY). */
function umbrellaSprite(): HTMLCanvasElement {
  const r = UMB.r;
  const hh = UMB.rimY - UMB.tipY;
  const [c, x] = makeCanvas(r * 2 + 12, hh + 22);
  x.translate(r + 6, hh + 10);
  const N = 8;
  for (let k = 0; k < N; k++) {
    const a0 = k / N;
    const a1 = (k + 1) / N;
    const x0 = lerp(-r, r, a0);
    const x1 = lerp(-r, r, a1);
    const lit = 1 - Math.abs(a0 + 0.5 / N - 0.3) * 1.6;
    const panel = (p: Ctx) => {
      p.moveTo(0, -hh);
      p.quadraticCurveTo(x0 * 0.85, -hh * 0.75, x0, 0);
      p.quadraticCurveTo((x0 + x1) / 2, -5, x1, 0);
      p.quadraticCurveTo(x1 * 0.85, -hh * 0.75, 0, -hh);
      p.closePath();
    };
    solid(x, panel, { x: Math.min(x0, x1), y: -hh, w: Math.abs(x1 - x0), h: hh }, 'chrome', lit > 0.5 ? '#6e7e7c' : lit > 0 ? '#4c5a58' : '#2e3a3a', { line: 1, ink: INK });
  }
  // the rim's points, the wet shine along the top
  x.strokeStyle = rgba('#f0faf6', 0.85);
  x.lineWidth = 2.2;
  x.beginPath();
  x.moveTo(-r * 0.62, -hh * 0.62);
  x.quadraticCurveTo(-r * 0.3, -hh * 0.98, 0, -hh);
  x.stroke();
  solid(x, (p) => p.rect(-1.6, -hh - 9, 3.2, 10), { x: -1.6, y: -hh - 9, w: 3.2, h: 10 }, 'chrome', '#c8d0cc', { line: 0.8, ink: INK });
  return c;
}

// ——— the parts ———

const RAIN: FootLight = {
  key: { from: [0.5, -0.6], lit: '#f6fcf2', shade: '#3a4a44' },
  wash: '#e0ece4',
  bounce: { col: '#5a6a60', a: 0.35 },
  rims: [
    { from: [0.9, -0.2], col: '#ffe8b0', a: 1, w: 3 },
    { from: [-0.8, -0.3], col: '#c8e0d8', a: 0.8, w: 2.5 },
  ],
};

interface Parts {
  rest: LitFoot[];
  zap: LitFoot[];
  col: HTMLCanvasElement[];
  umb: HTMLCanvasElement;
}

/** A leg column fading out going up (into the umbrella's shadow). */
function fadeUp(c: HTMLCanvasElement): HTMLCanvasElement {
  const x = c.getContext('2d')!;
  x.globalCompositeOperation = 'destination-in';
  const g = x.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, rgba('#000000', 0));
  g.addColorStop(0.7, rgba('#000000', 1));
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-over';
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const rest: LitFoot[] = [];
  const zap: LitFoot[] = [];
  const col: HTMLCanvasElement[] = [];
  for (const [i, f] of FEET.entries()) {
    const a = legTop(yield* litFootSteps(f.id, pose({ curl: 0.1, wiggle: [0.1, 0, 0.05, 0, 0.1 + i * 0.02] }), f.w, { leg: 30, light: RAIN }));
    yield;
    const b = legTop(yield* litFootSteps(f.id, pose({ curl: -0.6, wiggle: [-0.8, 0.7, -0.6, 0.8, -0.7] }), f.w, { leg: 30, light: RAIN }));
    yield;
    rest.push(a);
    zap.push(b);
    col.push(fadeUp(legColumn(a, { col: '#1a2420', a: 0.15 }, 40)));
  }
  const umb = umbrellaSprite();
  return (partsC.v = { rest, zap, col, umb });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— the beats ———

const since = (t: number, t0: number) => (((t - t0) % LOOP) + LOOP) % LOOP;

/** How struck foot i is (0…1…0) and its jump. */
function footStance(i: number, t: number): { tilt: number; sx: number; sy: number; lift: number; zap: boolean; glow: number } {
  const k = t - hitT(i);
  const idle = Math.sin(t * w(TAU * (0.3 + (i % 3) * 0.1)) + i * 1.3) * 0.022;
  if (k < 0 || k > 0.8) return { tilt: idle, sx: 1, sy: 1, lift: 0, zap: false, glow: 0 };
  const glow = Math.max(1 - k / 0.35, 0.45 * holdAt(t));
  if (k < 0.5) {
    const u = k / 0.5;
    const up = Math.sin(Math.PI * u);
    return { tilt: idle + up * (i % 2 ? 0.08 : -0.08), sx: 1 - up * 0.05, sy: 1 + up * 0.08, lift: up * 100, zap: k < 0.4, glow };
  }
  const sq = Math.sin((Math.PI * (k - 0.5)) / 0.3);
  return { tilt: idle, sx: 1 + sq * 0.08, sy: 1 - sq * 0.1, lift: 0, zap: false, glow };
}

/** The flash's brightness over the whole street. */
function flashAt(t: number): number {
  let f = 0;
  const k = t - STRIKE;
  if (k >= 0 && k < 0.5) f = Math.max(f, (1 - k / 0.5) ** 2 + (k > 0.1 && k < 0.16 ? 0.4 : 0));
  for (let i = 1; i < FEET.length; i++) {
    const ki = t - hitT(i);
    if (ki >= 0 && ki < 0.2) f = Math.max(f, 0.35 * (1 - ki / 0.2));
  }
  // a far sheet of lightning in the clouds later on
  const ks = since(t, 4.4);
  if (ks < 0.5) f = Math.max(f, 0.75 * (1 - ks / 0.5) * (ks > 0.08 && ks < 0.13 ? 0.4 : 1));
  return f;
}

// ——— live layers ———

/** The bolt: a hard jagged line from a point in the clouds down to the first tip, its branches, re-jagged each frame
 *  of its life (a few fixed shapes, flickering). */
function zigzag(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, n: number, amp: number, seed: number): void {
  ctx.moveTo(x0, y0);
  for (let k = 1; k < n; k++) {
    const u = k / n;
    const nx = -(y1 - y0);
    const ny = x1 - x0;
    const l = Math.hypot(nx, ny) || 1;
    const d = (hash(seed + k * 3.1) - 0.5) * 2 * amp;
    ctx.lineTo(lerp(x0, x1, u) + (nx / l) * d, lerp(y0, y1, u) + (ny / l) * d);
  }
  ctx.lineTo(x1, y1);
}

function strokeBolt(ctx: Ctx, a: number, path: () => void): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'round';
  for (const [lw, col, al] of [
    [18, '#ffd060', 0.28],
    [8, '#ffe8a0', 0.65],
    [3.4, '#ffffff', 1],
  ] as const) {
    ctx.strokeStyle = rgba(col, al * a);
    ctx.lineWidth = lw;
    ctx.beginPath();
    path();
    ctx.stroke();
  }
  ctx.restore();
}

function bolts(ctx: Ctx, t: number): void {
  // the strike from the clouds
  const k = t - STRIKE;
  if (k >= 0 && holdAt(t) > 0) {
    const a = k < 0.06 ? 1 : k < 0.1 ? 0.3 : k < 0.16 ? 0.9 : 0.7 * holdAt(t);
    const seed = Math.floor(k * 30);
    const tip = tipOf(0, footStance(0, t).lift * (FEET[0].w / 220));
    strokeBolt(ctx, a, () => {
      zigzag(ctx, 170, -10, tip.x, tip.y, 8, 18, seed);
      zigzag(ctx, 150, 20, 90, 48, 4, 8, seed + 20);
      zigzag(ctx, 140, 30, 200, 52, 4, 7, seed + 40);
    });
    glowFast(ctx, tip.x, tip.y, 34, '#fff0c0', a);
    if (k < 0.18) glowFast(ctx, tip.x, tip.y, 80, '#fff8e0', 1 - k / 0.18);
  }
  // the zaps along the row, tip to tip: each a hard zigzag over the gap, living a little after it lands
  const hold = holdAt(t);
  for (let i = 0; i < FEET.length - 1; i++) {
    const ki = t - hitT(i) - 0.03;
    if (ki < 0 || hold <= 0) continue;
    const a = ki < 0.14 ? 1 : hold;
    const p0 = tipOf(i, footStance(i, t).lift * (FEET[i].w / 220));
    const p1 = tipOf(i + 1, footStance(i + 1, t).lift * (FEET[i + 1].w / 220));
    const reach = sat(ki / 0.12);
    const seed = i * 40 + Math.floor(ki * 40);
    strokeBolt(ctx, a, () => zigzag(ctx, p0.x, p0.y, lerp(p0.x, p1.x, reach), lerp(p0.y, p1.y, reach) - Math.sin(reach * Math.PI) * 10, 6, 9, seed));
  }
  // the last one spits sparks off the end
  const kl = t - hitT(FEET.length - 1);
  if (kl >= 0 && kl < 0.6) {
    const p = tipOf(FEET.length - 1, footStance(FEET.length - 1, t).lift * (FEET[FEET.length - 1].w / 220));
    strokeBolt(ctx, (1 - kl / 0.6) * (0.6 + 0.4 * Math.sin(kl * 80)), () => {
      zigzag(ctx, p.x, p.y, p.x + 64, p.y - 22, 5, 9, 300 + Math.floor(kl * 30));
      zigzag(ctx, p.x, p.y, p.x + 46, p.y + 34, 4, 7, 340 + Math.floor(kl * 30));
      zigzag(ctx, p.x, p.y, p.x + 20, p.y - 46, 4, 6, 380 + Math.floor(kl * 30));
    });
  }
}

/** The far bolt with the sheet at 4.4 s: down behind the town, branching, behind the feet and their umbrellas. */
function farBolt(ctx: Ctx, t: number): void {
  const kf = since(t, 4.4);
  if (kf >= 0.3) return;
  const a = kf < 0.08 ? 0.9 : kf < 0.13 ? 0.25 : 0.9 * (1 - (kf - 0.13) / 0.17);
  strokeBolt(ctx, a * 0.75, () => {
    zigzag(ctx, 400, -6, 446, 112, 9, 12, 600);
    zigzag(ctx, 416, 36, 372, 84, 4, 7, 620);
    zigzag(ctx, 434, 70, 486, 100, 4, 6, 640);
  });
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba('#dce8d8', 0.3 * a);
  ctx.fillRect(0, 0, W, 150);
  ctx.restore();
}

/** Sparks: flung from each tip as it's hit, falling, going out. */
function sparks(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < FEET.length; i++) {
    const k = t - hitT(i);
    if (k < 0 || k > 0.9) continue;
    const p = tipOf(i);
    for (let q = 0; q < (i === FEET.length - 1 ? 18 : 10); q++) {
      const an = -Math.PI / 2 + (hash(i * 13 + q) - 0.5) * 3;
      const sp = 60 + hash(i * 13 + q + 1) * 90;
      const x = p.x + Math.cos(an) * sp * k;
      const y = p.y + Math.sin(an) * sp * k + 260 * k * k;
      const a = 1 - k / 0.9;
      ctx.strokeStyle = rgba('#ffe090', a);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - Math.cos(an) * 5, y - Math.sin(an) * 5 - 520 * k * 0.01);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** A foot and its umbrella: its shadow, its leg up into the umbrella's shade, it, the umbrella (its crook over the
 *  big toe, its shaft up past the leg), blazing when struck, rain bouncing off it; a wisp of smoke after. */
function foot(ctx: Ctx, P: Parts, i: number, t: number): void {
  const f = FEET[i];
  const st = footStance(i, t);
  const lf = st.zap ? P.zap[i] : P.rest[i];
  const up = st.lift * (f.w / 220);
  groundShadow(ctx, f.x + 3, f.y + 1, f.w * 0.5 * (1 - up / 70), 5, 0.55 * (1 - up / 60), '#0a100c', 1);
  drawLegColumn(ctx, lf, P.col[i], st, f.x, f.y, f.w, 44);
  drawLitFoot(ctx, lf, st, f.x, f.y, f.w);
  if (st.glow > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.45 * st.glow;
    drawLitFoot(ctx, lf, st, f.x, f.y, f.w);
    ctx.restore();
  }
  // the umbrella: the shaft from the crook (hooked over the big toe) up to the canopy
  const tx = f.x;
  const ty = f.y - up;
  ctx.strokeStyle = '#2a2a2a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(tx - f.w * 0.3, ty - f.w * 0.25);
  ctx.arc(tx - f.w * 0.3 + 6, ty - f.w * 0.25, 6, Math.PI, 0, true);
  ctx.moveTo(tx - f.w * 0.3 + 12, ty - f.w * 0.25);
  ctx.lineTo(tx + 2, ty + UMB.rimY);
  ctx.stroke();
  const u = P.umb;
  const hh = UMB.rimY - UMB.tipY;
  // (the canopy rocks a little on its shaft, with the foot's sway)
  ctx.save();
  ctx.translate(tx + 2, ty + UMB.rimY);
  ctx.rotate(st.tilt * 0.6);
  ctx.drawImage(u, -UMB.r - 6, -hh - 10);
  if (st.glow > 0.01) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.55 * st.glow;
    ctx.drawImage(u, -UMB.r - 6, -hh - 10);
  }
  ctx.restore();
  // drips running off the rim's points
  for (let q = 0; q < 2; q++) {
    const ph = (t * cyc(1.1 + q * 0.3 + i * 0.07) + hash(i * 5 + q)) % 1;
    const dx = tx + 2 + (q ? 1 : -1) * UMB.r * 0.92;
    const dy = ty + UMB.rimY + ph * ph * 60;
    ctx.fillStyle = rgba('#d8e8e0', 0.7 * (1 - ph));
    ctx.beginPath();
    ctx.ellipse(dx, dy, 1.3, 2.4, 0, 0, TAU);
    ctx.fill();
  }
  if (st.glow > 0.01) {
    glowFast(ctx, tx + 2, ty + UMB.rimY - hh - 6, 22, '#ffffff', 0.8 * st.glow);
    glowFast(ctx, tx + 2, ty + UMB.rimY - hh * 0.5, 46, '#ffe8a0', 0.4 * st.glow);
  }
  // the rain splashing off its canopy
  for (let q = 0; q < 3; q++) {
    const ph = (t * cyc(2.2 + q * 0.4) + hash(i * 7 + q)) % 1;
    const sx = tx + 2 + (hash(i * 7 + q + 1) - 0.5) * UMB.r * 1.6;
    const sy = ty + UMB.rimY - hh * (1 - Math.abs(sx - tx) / UMB.r) * 0.8;
    const a = 1 - ph;
    ctx.strokeStyle = rgba('#d8e4dc', 0.6 * a);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx - 4 * ph, sy - 6 * ph);
    ctx.lineTo(sx - 6 * ph, sy - 9 * ph);
    ctx.moveTo(sx + 4 * ph, sy - 6 * ph);
    ctx.lineTo(sx + 6 * ph, sy - 9 * ph);
    ctx.stroke();
  }
  // smoke curling off the tip after
  const ks = t - hitT(i);
  if (ks > 0.2 && ks < 2.4) {
    const tip = tipOf(i);
    ctx.lineCap = 'round';
    for (let q = 0; q < 3; q++) {
      const u2 = sat((ks - 0.2 - q * 0.25) / 1.8);
      if (u2 <= 0 || u2 >= 1) continue;
      // a thin wisp curling up off the tip and leaning away on the wind
      const len = 20 + u2 * 46;
      ctx.strokeStyle = rgba('#b8c4bc', 0.5 * Math.sin(u2 * Math.PI));
      ctx.lineWidth = 2.2 + u2 * 3;
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y - 2 - u2 * 10);
      ctx.bezierCurveTo(tip.x + 10 + q * 3, tip.y - len * 0.35, tip.x - 12 - u2 * 10, tip.y - len * 0.7, tip.x - 8 - u2 * 22 + q * 4, tip.y - len);
      ctx.stroke();
    }
  }
}

/** The rain: long grey-green streaks slanting down over everything, whole cycles a loop; ripples in the puddles. */
function rain(ctx: Ctx, t: number): void {
  ctx.strokeStyle = rgba('#b8c8bc', 0.45);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 230; i++) {
    const ph = (t * cyc(1.6 + hash(i) * 0.8) + hash(i + 1)) % 1;
    const x = hash(i + 2) * (W + 80) - ph * 80;
    const y = -20 + ph * (H + 40);
    const len = 12 + hash(i + 3) * 10;
    ctx.moveTo(x, y);
    ctx.lineTo(x - len * 0.3, y + len);
  }
  ctx.stroke();
  // a nearer layer: fewer, longer, brighter
  ctx.strokeStyle = rgba('#d8e4dc', 0.5);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 36; i++) {
    const ph = (t * cyc(2.6 + hash(i + 500) * 0.6) + hash(i + 501)) % 1;
    const x = hash(i + 502) * (W + 120) - ph * 120;
    const y = -40 + ph * (H + 80);
    ctx.moveTo(x, y);
    ctx.lineTo(x - 10, y + 34);
  }
  ctx.stroke();
  for (const [n, p] of PUDDLES.entries()) {
    for (let q = 0; q < 4; q++) {
      const ph = (t * cyc(0.9 + q * 0.2) + hash(n * 9 + q)) % 1;
      const x = p.x + (hash(n * 9 + q + 1) - 0.5) * p.rx * 1.4;
      const y = p.y + (hash(n * 9 + q + 2) - 0.5) * p.ry;
      ctx.strokeStyle = rgba('#c8d8cc', 0.5 * (1 - ph));
      ctx.beginPath();
      ctx.ellipse(x, y, 2 + ph * 12, 0.8 + ph * 3, 0, 0, TAU);
      ctx.stroke();
    }
  }
}

/** The tram's lamp: glowing through the rain, its long streaks lying in the wet rails and the puddles. */
function lamp(ctx: Ctx, t: number): void {
  const fl = 0.9 + Math.sin(t * w(TAU * 0.5)) * 0.05;
  glowFast(ctx, LAMP.x, LAMP.y, 70, '#fff0c0', 0.35 * fl);
  glowFast(ctx, LAMP.x, LAMP.y, 16, '#ffffff', 0.95);
  glowFast(ctx, LAMP.x - 18, LAMP.y, 8, '#ffe8b0', 0.7);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const y of RAILS) {
    const g = ctx.createLinearGradient(LAMP.x - 260, 0, LAMP.x + 60, 0);
    g.addColorStop(0, rgba('#fff0c0', 0));
    g.addColorStop(0.8, rgba('#fff0c0', 0.5 * fl));
    g.addColorStop(1, rgba('#fff0c0', 0));
    ctx.fillStyle = g;
    ctx.fillRect(LAMP.x - 260, y - 3, 320, 2);
  }
  ctx.restore();
}

/** A soft vertical streak of one colour (bright down its middle, nothing at its sides), painted once, stretched to
 *  size. */
const streaksC = C.slot<Map<string, HTMLCanvasElement>>();
function streakOf(col: string): HTMLCanvasElement {
  const m = (streaksC.v ??= new Map());
  let c = m.get(col);
  if (!c) {
    const [cv, x] = makeCanvas(32, 1);
    const g = x.createLinearGradient(0, 0, 32, 0);
    g.addColorStop(0, rgba(col, 0));
    g.addColorStop(0.5, rgba(col, 1));
    g.addColorStop(1, rgba(col, 0));
    x.fillStyle = g;
    x.fillRect(0, 0, 32, 1);
    m.set(col, (c = cv));
  }
  return c;
}

/** The lights lying in the puddles: the tram's lamp a long warm streak, each umbrella's blaze as it's struck. */
function puddleLights(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of PUDDLES) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, TAU);
    ctx.clip();
    const streak = (x: number, col: string, a: number, wd: number) => {
      if (a < 0.01 || x < p.x - p.rx - wd || x > p.x + p.rx + wd) return;
      ctx.globalAlpha = a;
      ctx.drawImage(streakOf(col), x - wd, p.y - p.ry, wd * 2, p.ry * 2);
      ctx.globalAlpha = 1;
    };
    streak(LAMP.x + Math.sin(t * w(TAU * 1.5) + p.x) * 2, '#ffe8b0', 0.75, 10);
    for (let i = 0; i < FEET.length; i++) streak(FEET[i].x, '#fff0b0', 0.8 * footStance(i, t).glow, 22);
    // and the town's lit windows, a few warm flecks wobbling
    for (let q = 0; q < 4; q++) {
      const x = p.x + (hash(p.x + q) - 0.5) * p.rx * 1.6;
      streak(x + Math.sin(t * w(TAU) + q) * 1.5, '#ffc870', 0.2, 3);
    }
    ctx.restore();
  }
  ctx.restore();
}

/** The puddles and rails lit by the flashes: the sky's white in them, the bolt mirrored. */
function puddleFlash(ctx: Ctx, t: number): void {
  const fl = flashAt(t);
  if (fl < 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of PUDDLES) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, TAU);
    ctx.clip();
    ctx.fillStyle = rgba('#f0f4e0', 0.3 * fl);
    ctx.fillRect(p.x - p.rx, p.y - p.ry, p.rx * 2, p.ry * 2);
    ctx.restore();
  }
  for (const y of RAILS) {
    ctx.fillStyle = rgba('#fff8e0', 0.8 * fl);
    ctx.fillRect(0, y - 3, W, 2);
  }
  ctx.restore();
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  lamp(ctx, t);
  const fl = flashAt(t);
  if (fl > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba('#e8eed8', 0.3 * fl);
    ctx.fillRect(0, 0, W, PLAT_BACK);
    ctx.fillStyle = rgba('#e8eed8', 0.12 * fl);
    ctx.fillRect(0, PLAT_BACK, W, H - PLAT_BACK);
    ctx.restore();
  }
  puddleFlash(ctx, t);
  puddleLights(ctx, t);
  farBolt(ctx, t);
  for (let i = 0; i < FEET.length; i++) foot(ctx, P, i, t);
  bolts(ctx, t);
  sparks(ctx, t);
  rain(ctx, t);
}

export const STORM_CARD: CardSceneSpec = {
  id: 'storm',
  frame: 'window',
  motion: 'moving',
  focus: { x: 280, y: 150, r: 130 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#eef4e8', 0.03, { warm: '#ffd890', cool: '#3a5a50', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.32, '#060a08', 0.55),
};

registerCardScene(STORM_CARD, (k) => {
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
