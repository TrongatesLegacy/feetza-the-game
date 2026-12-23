// Shiny Hunter's card (Epic: a window, always moving): the red carpet (the Epic gate, SH3). A film premiere at night: an
// old picture palace at the carpet's far end (its marquee's bulbs chasing round PREMIERE TONIGHT, a blade sign, glass
// doors glowing white), searchlights sweeping the sky over it, the press wall (a white step-and-repeat) standing on
// the left. The red carpet runs away down the middle between brass stanchions and velvet ropes, over a floor of
// polished black marble that mirrors everything on it. Behind the right rope the paparazzi, cameras up; behind the
// left one, under the press wall, a film light on its tripod trained on the carpet. In the middle of the carpet,
// centre-left, the shiny one: Stiletto Sasha, glowing white-gold. She dips and strikes a pose, the cameras go off,
// FLASH, FLASH, and she answers with a pulse of prismatic sparkle that sweeps over her and showers off her; the cameras
// go wild, and she relaxes until the next time.
//
// Far to near: the night and its skyline, the picture palace, the press wall and the film light, the floor (the carpet and the marble,
// painted pixel by pixel in their own perspective, the facade's light lying in the gloss). Live: the searchlights,
// the marquee's chase, the paparazzi (and their mirror images in the marble), the stanchions and ropes,
// Sasha (her glow, her reflection in the carpet's sheen, the shine sweeping over her), the flashes, the sparkles.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { skyFill, stars } from '../../art/scene/sky';
import { texture } from '../../art/scene/texture';
import { type Ground, groundShade } from '../../art/scene/world';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('shinyhunter');

const W = 560;
const H = 300;
const LOOP = 6;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
/** Whole cycles a loop, as cycles a second: for 0..1 phases that wrap at the loop. */
const cyc = (rate: number) => Math.max(1, Math.round(rate * LOOP)) / LOOP;
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** The time since a beat at t0, wrapped round the loop (−LOOP/2 … LOOP/2), so a beat near the loop's end carries on
 *  over the wrap. */
const since = (t: number, t0: number) => ((((t - t0 + LOOP / 2) % LOOP) + LOOP) % LOOP) - LOOP / 2;
const INK = '#0a0a12';

/** The floor: the horizon (the palace's doors), the vanishing point, the frame's foot. */
const G: Ground = { horizon: 150, vx: 250, foot: 300, w: W };
const FOCAL = W * 0.9;
/** Screen x and y of a point on the floor X across (units at the frame's foot) and z deep (1 at the foot). */
const sx = (X: number, z: number) => G.vx + X / z;
const sy = (z: number) => G.horizon + (G.foot - G.horizon) / z;
/** The carpet's half width and where the ropes run (X). */
const CARPET = 160;
const ROPE_X = 188;
/** The stanchions' depths along each rope. */
const POSTS = [1.02, 1.38, 1.9, 2.6, 3.6, 5.2];
/** The palace's front: where it meets the floor, its doors. */
const FRONT = 168;
/** The blade sign's left edge (it stands on the marquee, over the doors' right). */
const BLADE = 279;
/** Sasha: her sole on the carpet, her width. */
const STAR = { x: 172, y: 262, w: 76 };
const STAR_ID = 'sasha';
/** The paparazzi behind the right rope (X across, z deep, width), cameras aimed at her. */
const PAPS = [
  { id: 'sneaker', X: 232, z: 2.5, w: 34 },
  { id: 'tony', X: 246, z: 1.72, w: 48 },
  { id: 'stan', X: 262, z: 1.24, w: 66 },
];
/** The beats: the dip and the pose, the flashes (which camera, when, how big), the sparkle pulse, the pose let go. */
const B = { dip0: 0.42, dip1: 0.74, pose0: 0.74, pose1: 0.9, pulse0: 2.4, pulse1: 3.5, off0: 4.3, off1: 4.85 };
const FLASHES = [
  { p: 1, t: 1.15, big: 1 },
  { p: 2, t: 1.6, big: 1 },
  { p: 0, t: 2.12, big: 0.7 },
  { p: 1, t: 2.72, big: 0.6 },
  { p: 2, t: 3.1, big: 0.55 },
  { p: 2, t: 4.45, big: 0.5 },
  { p: 0, t: 5.15, big: 0.45 },
];
/** The still: posed, the pulse's sparkles out, a camera going off. */
const STILL_T = 3.22;

// ——— the night ———

/** The skyline either side of the palace and its roofline (x, y), left to right: what the searchlights stay above. */
const ROOF: [number, number][] = [
  [0, 118],
  [26, 118],
  [26, 104],
  [58, 104],
  [58, 124],
  [100, 124],
  [100, 96],
  [128, 96],
  [128, 60],
  [150, 60],
  [150, 44],
  [279, 44],
  [279, 12],
  [311, 12],
  [311, 44],
  [350, 44],
  [350, 60],
  [372, 60],
  [372, 110],
  [410, 110],
  [410, 92],
  [452, 92],
  [452, 120],
  [500, 120],
  [500, 100],
  [530, 100],
  [530, 126],
  [W, 126],
];

function sky(ctx: Ctx, r: R): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: G.horizon + 2 }, [
    [0, '#04050c'],
    [0.5, '#0a0d1e'],
    [0.85, '#161a32'],
    [1, '#22264a'],
  ]);
  stars(ctx, r, { x: 0, y: 0, w: W, h: 70 }, 26, '#e8ecff');
  // the city's glow low down
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(0, 70, 0, 150);
  g.addColorStop(0, rgba('#3a4a8a', 0));
  g.addColorStop(1, rgba('#9aa8e0', 0.24));
  ctx.fillStyle = g;
  ctx.fillRect(0, 70, W, 80);
  ctx.restore();
}

/** The town behind: dark blocks with a few lit windows, either side of the palace. */
function skyline(ctx: Ctx, r: R): void {
  const blocks: [number, number, number][] = [
    [0, 26, 118],
    [26, 58, 104],
    [58, 100, 124],
    [100, 128, 96],
    [372, 410, 110],
    [410, 452, 92],
    [452, 500, 120],
    [500, 530, 100],
    [530, W, 126],
  ];
  for (const [x0, x1, top] of blocks) {
    const g = ctx.createLinearGradient(0, top, 0, FRONT);
    g.addColorStop(0, '#141830');
    g.addColorStop(1, '#0c0e1c');
    ctx.fillStyle = g;
    ctx.fillRect(x0, top, x1 - x0, FRONT - top + 2);
    ctx.fillStyle = rgba('#8a9ad8', 0.35);
    ctx.fillRect(x0, top, x1 - x0, 1);
    for (let y = top + 6; y < FRONT - 8; y += 9)
      for (let x = x0 + 4; x < x1 - 5; x += 8)
        if (r() < 0.22) {
          ctx.fillStyle = r() < 0.7 ? '#f4e6c0' : '#c8d8ff';
          ctx.globalAlpha = 0.45 + r() * 0.4;
          ctx.fillRect(x, y, 3, 4);
        }
    ctx.globalAlpha = 1;
  }
}

/** The picture palace: an art-deco front at the carpet's end, its stepped top and fins, a blade sign, the marquee (its
 *  face lit white, PREMIERE TONIGHT, a row of bulbs round it), poster cases and glass doors glowing white. */
function palace(ctx: Ctx, r: R): void {
  const x0 = 128;
  const x1 = 372;
  // the body, stepped up to the middle
  const body = (p: Ctx) => {
    p.moveTo(x0, FRONT);
    p.lineTo(x0, 60);
    p.lineTo(150, 60);
    p.lineTo(150, 44);
    p.lineTo(350, 44);
    p.lineTo(350, 60);
    p.lineTo(x1, 60);
    p.lineTo(x1, FRONT);
    p.closePath();
  };
  solid(ctx, body, { x: x0, y: 44, w: x1 - x0, h: FRONT - 44 }, 'stone', '#48465e', { line: 1.4, ink: INK });
  texture(ctx, 'stone', body, { x: x0, y: 44, w: x1 - x0, h: FRONT - 44 }, { scale: 30, alpha: 0.3 });
  // fins and the stepped crown's edges, catching the marquee's light from below
  for (const fx of [140, 162, 184, 316, 338, 360]) {
    const g = ctx.createLinearGradient(fx - 3, 0, fx + 3, 0);
    g.addColorStop(0, '#3a3848');
    g.addColorStop(0.5, '#5a5870');
    g.addColorStop(1, '#22202c');
    ctx.fillStyle = g;
    ctx.fillRect(fx - 3, fx < 200 ? 62 : 62, 6, 30);
  }
  ctx.fillStyle = rgba('#c8d0ff', 0.4);
  ctx.fillRect(150, 44, 200, 1.2);
  ctx.fillRect(x0, 60, 22, 1.2);
  ctx.fillRect(350, 60, 22, 1.2);
  // the blade sign: a tall fin up the middle with FEETZA down it
  // the facade washed with light from the marquee's top, up the crown
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const up = ctx.createLinearGradient(0, 92, 0, 44);
  up.addColorStop(0, rgba('#e8ecff', 0.28));
  up.addColorStop(1, rgba('#e8ecff', 0));
  ctx.fillStyle = up;
  ctx.fillRect(196, 44, 176, 48);
  ctx.restore();
  const bx = BLADE;
  const bw = 32;
  const blade = (p: Ctx) => {
    p.moveTo(bx, 92);
    p.lineTo(bx, 18);
    p.quadraticCurveTo(bx + bw / 2, 6, bx + bw, 18);
    p.lineTo(bx + bw, 92);
    p.closePath();
  };
  solid(ctx, blade, { x: bx, y: 6, w: bw, h: 88 }, 'enamel', '#22243a', { line: 1.2, ink: INK });
  ctx.font = 'bold 13px "Fredoka", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [i, ch] of [...'FEETZA'].entries()) {
    const y = 26 + i * 12;
    glowFast(ctx, bx + bw / 2, y, 11, '#e8f0ff', 0.45);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(ch, bx + bw / 2, y + 0.5);
  }
  // the marquee: its box sticking out, its lit face, the letters
  const mx0 = 224;
  const mx1 = 366;
  const my0 = 94;
  const my1 = 118;
  ctx.fillStyle = '#16161e';
  ctx.fillRect(mx0 - 6, my0 - 6, mx1 - mx0 + 12, my1 - my0 + 14);
  const face = ctx.createLinearGradient(0, my0, 0, my1);
  face.addColorStop(0, '#fffdf4');
  face.addColorStop(1, '#e4e2d8');
  ctx.fillStyle = face;
  ctx.fillRect(mx0, my0, mx1 - mx0, my1 - my0);
  ctx.font = 'bold 12px "Fredoka", sans-serif';
  ctx.fillStyle = '#14142a';
  ctx.fillText('PREMIERE TONIGHT', (mx0 + mx1) / 2, (my0 + my1) / 2 + 1);
  // its soffit lit underneath, throwing light down the front
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const under = ctx.createLinearGradient(0, my1 + 8, 0, FRONT);
  under.addColorStop(0, rgba('#fff4e0', 0.35));
  under.addColorStop(1, rgba('#fff4e0', 0.05));
  ctx.fillStyle = under;
  ctx.fillRect(mx0 - 6, my1 + 8, mx1 - mx0 + 12, FRONT - my1 - 8);
  ctx.restore();
  // the poster cases either side of the doors
  for (const px of [160, 300]) {
    ctx.fillStyle = '#c8b070';
    ctx.fillRect(px - 2, 128, 44, 34);
    const pg = ctx.createLinearGradient(0, 130, 0, 160);
    pg.addColorStop(0, '#1a1e48');
    pg.addColorStop(1, '#5a1a3a');
    ctx.fillStyle = pg;
    ctx.fillRect(px, 130, 40, 30);
    // a pizza on the poster, and a spotlight on it
    ctx.fillStyle = '#f0b040';
    ctx.beginPath();
    ctx.arc(px + 20, 148, 8, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#c83a2a';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(px + 20 + Math.cos(i * 1.7) * 4, 148 + Math.sin(i * 1.7) * 4, 1.6, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = rgba('#ffffff', 0.85);
    ctx.fillRect(px + 6, 134, 28, 3);
    ctx.fillStyle = rgba('#ffffff', 0.22);
    ctx.fillRect(px + 2, 131, 8, 28);
  }
  // the doors: tall glass, white light behind
  const d0 = 214;
  const d1 = 286;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, 250, FRONT - 14, 70, '#e8eeff', 0.35);
  ctx.restore();
  const dg = ctx.createLinearGradient(0, 124, 0, FRONT);
  dg.addColorStop(0, '#fffaf0');
  dg.addColorStop(1, '#e8e0d0');
  ctx.fillStyle = dg;
  ctx.fillRect(d0, 124, d1 - d0, FRONT - 124);
  ctx.strokeStyle = '#8a7040';
  ctx.lineWidth = 2;
  for (let x = d0; x <= d1; x += (d1 - d0) / 4) {
    ctx.beginPath();
    ctx.moveTo(x, 124);
    ctx.lineTo(x, FRONT);
    ctx.stroke();
  }
  ctx.strokeRect(d0, 124, d1 - d0, FRONT - 124);
  // figures inside, a chandelier's glow
  ctx.fillStyle = rgba('#8a8090', 0.5);
  for (let i = 0; i < 5; i++) {
    const fx = d0 + 8 + r() * (d1 - d0 - 16);
    ctx.fillRect(fx, 146 + r() * 6, 4, 20);
  }
  glowFast(ctx, 250, 132, 16, '#fff0c0', 0.6);
}

/** The press wall on the left: a white step-and-repeat on a silver truss, its logos (a star and a pizza slice) in rows,
 *  lit from above. */
function pressWall(ctx: Ctx): void {
  const x0 = 62;
  const x1 = 232;
  const y0 = 64;
  const y1 = 192;
  // its shadow on the floor
  groundShadow(ctx, (x0 + x1) / 2, y1 + 2, (x1 - x0) * 0.55, 6, 0.6, '#04040a', 1);
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, '#f6f6fa');
  g.addColorStop(0.6, '#d8dae4');
  g.addColorStop(1, '#a8acbc');
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  // the logos, in offset rows (soft, so they don't fight her)
  ctx.globalAlpha = 0.6;
  for (let row = 0; row < 8; row++)
    for (let col = 0; col < 7; col++) {
      const x = x0 + 12 + col * 26 + (row % 2) * 13;
      const y = y0 + 10 + row * 16;
      if (x > x1 - 8) continue;
      if ((row + col) % 2) {
        // a star
        ctx.fillStyle = '#1a2050';
        ctx.beginPath();
        for (let j = 0; j < 10; j++) {
          const an = -Math.PI / 2 + (j / 10) * TAU;
          const rr = j % 2 ? 2.4 : 5.4;
          ctx.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        // a slice
        ctx.fillStyle = '#9aa0b4';
        ctx.beginPath();
        ctx.moveTo(x - 5, y - 4);
        ctx.lineTo(x + 5, y - 4);
        ctx.lineTo(x, y + 5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#c8ccd8';
        ctx.fillRect(x - 5, y - 5, 10, 2);
      }
    }
  ctx.globalAlpha = 1;
  // its folds and the light falling off down it
  for (let i = 0; i < 6; i++) {
    const fx = x0 + 18 + i * 30;
    const fg = ctx.createLinearGradient(fx - 8, 0, fx + 8, 0);
    fg.addColorStop(0, rgba('#000010', 0));
    fg.addColorStop(0.5, rgba('#000010', 0.08));
    fg.addColorStop(1, rgba('#000010', 0));
    ctx.fillStyle = fg;
    ctx.fillRect(fx - 8, y0, 16, y1 - y0);
  }
  const fall = ctx.createLinearGradient(0, y0, 0, y1);
  fall.addColorStop(0, rgba('#0a0c1c', 0));
  fall.addColorStop(1, rgba('#0a0c1c', 0.35));
  ctx.fillStyle = fall;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  // the truss: silver tubes up its sides and along its top, feet
  for (const tx of [x0 - 3, x1 + 1]) {
    const tg = ctx.createLinearGradient(tx, 0, tx + 3, 0);
    tg.addColorStop(0, '#e8ecf4');
    tg.addColorStop(1, '#6a7080');
    ctx.fillStyle = tg;
    ctx.fillRect(tx, y0 - 4, 3, y1 - y0 + 6);
    ctx.fillStyle = '#2a2c36';
    ctx.fillRect(tx - 8, y1, 19, 3);
  }
  ctx.fillStyle = '#c8ccd8';
  ctx.fillRect(x0 - 3, y0 - 5, x1 - x0 + 7, 3);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  // a spot on a stand at its top, lighting it
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, x0 + 60, y0 + 20, 70, '#ffffff', 0.18);
  ctx.restore();
}

/** The floor as a ground shader: the red carpet down the middle (a deep velvet pile, its nap catching the doors' light
 *  in a sheen down its middle, a darker edge with a fine braid), polished black marble either side (veined, laid in
 *  big slabs, the palace's white light lying in its gloss). */
function floorShader(X: number, Z: number, fw: number): [number, number, number, number] {
  const ax = Math.abs(X);
  const z = Z / FOCAL;
  if (ax < CARPET) {
    // the pile: fine streaks along the carpet, a mottle, both fading with distance
    const fine = 1 - sstep(1.5, 5, fw);
    const nap = (Math.sin(X * 1.7 + Math.sin(Z * 0.07) * 2) * 0.5 + 0.5) * fine;
    const mot = Math.sin(X * 0.11 + Z * 0.031) * Math.sin(Z * 0.017 - X * 0.07);
    let c: [number, number, number] = [134 + nap * 14 + mot * 8, 16 + nap * 3, 34 + nap * 4];
    // the sheen: the doors' light lying down its middle (a satin pile), and the near spot's
    const sheen = Math.exp(-((X / (60 + 30 * z)) ** 2)) * sstep(1, 6, z) * 0.55 + Math.exp(-(((X + 30) / 120) ** 2)) * (1 - sstep(1, 2.5, z)) * 0.25;
    c = [lerp(c[0], 255, sheen * 0.4), lerp(c[1], 120, sheen * 0.3), lerp(c[2], 130, sheen * 0.3)];
    // its edge: darker, a fine gold braid line
    const edge = sstep(CARPET - 14, CARPET - 4, ax);
    c = [c[0] * (1 - edge * 0.45), c[1] * (1 - edge * 0.45), c[2] * (1 - edge * 0.4)];
    const braid = Math.exp(-(((ax - (CARPET - 8)) / Math.max(1.2, fw)) ** 2)) * 0.6;
    c = [lerp(c[0], 220, braid), lerp(c[1], 170, braid), lerp(c[2], 90, braid)];
    return [c[0], c[1], c[2], 0];
  }
  // the marble: black, veined, in slabs
  const v = Math.sin(X * 0.023 + Math.sin(Z * 0.011) * 3 + Math.sin(X * 0.051 + Z * 0.007) * 1.5);
  const vein = Math.exp(-((v / 0.06) ** 2)) * (1 - sstep(2, 8, fw)) * 0.5;
  let c: [number, number, number] = [16 + vein * 70, 16 + vein * 72, 24 + vein * 80];
  const sx0 = ((X % 130) + 130) % 130;
  const sz0 = ((Z % 150) + 150) % 150;
  const joint = (Math.exp(-((Math.min(sx0, 130 - sx0) / Math.max(0.8, fw)) ** 2)) + Math.exp(-((Math.min(sz0, 150 - sz0) / Math.max(0.8, fw)) ** 2))) * (1 - sstep(3, 9, fw)) * 0.5;
  c = [c[0] + joint * 26, c[1] + joint * 26, c[2] + joint * 32];
  // the gloss: the palace's light and the sky lying in it, strongest far off
  const gl = sstep(1.5, 7, z) * 0.5 * Math.exp(-((X / (220 * Math.max(1, z / 3))) ** 2));
  c = [lerp(c[0], 200, gl * 0.4), lerp(c[1], 206, gl * 0.4), lerp(c[2], 240, gl * 0.45)];
  // the carpet's red glowing in the marble beside it
  const red = Math.exp(-(((ax - CARPET) / 30) ** 2)) * 0.25;
  c = [lerp(c[0], 120, red), lerp(c[1], 10, red), lerp(c[2], 20, red)];
  return [c[0], c[1], c[2], 0];
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  skyline(ctx, r);
  groundShade(ctx, { x: 0, y: G.horizon, w: W, h: H - G.horizon }, G, { color: '#1a1c34', far: 0.55 }, floorShader, { bloom: 0 });
  palace(ctx, r);
  // the palace's doors mirrored in the floor, a streak of white down the carpet's far end
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(0, FRONT, 0, FRONT + 40);
  g.addColorStop(0, rgba('#f0f0ff', 0.4));
  g.addColorStop(1, rgba('#f0f0ff', 0));
  ctx.fillStyle = g;
  ctx.fillRect(214, FRONT, 72, 40);
  ctx.restore();
  pressWall(ctx);
  filmLight(ctx);
}

/** The film light behind the left rope: a black can on a chrome tripod with its barn doors open, aimed in at the
 *  carpet, its lens a warm white disc; the tripod's feet and the lens mirrored in the marble. */
function filmLight(ctx: Ctx): void {
  const x = 38;
  const base = 240;
  const head = { x: x + 4, y: 158 };
  const aim = 0.5;
  // its beam: a soft warm cone out of the lens down to a pool on the carpet by her
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const lx = head.x + Math.cos(aim) * 16;
  const ly = head.y + Math.sin(aim) * 16;
  const tx = 196;
  const ty = 246;
  const bg = ctx.createLinearGradient(lx, ly, tx, ty);
  bg.addColorStop(0, rgba('#fff2d8', 0.2));
  bg.addColorStop(1, rgba('#fff2d8', 0.03));
  ctx.fillStyle = bg;
  const nx = -(ty - ly);
  const ny = tx - lx;
  const nl = Math.hypot(nx, ny);
  ctx.beginPath();
  ctx.moveTo(lx + (nx / nl) * 9, ly + (ny / nl) * 9);
  ctx.lineTo(tx + (nx / nl) * 46, ty + (ny / nl) * 46);
  ctx.lineTo(tx - (nx / nl) * 46, ty - (ny / nl) * 46);
  ctx.lineTo(lx - (nx / nl) * 9, ly - (ny / nl) * 9);
  ctx.closePath();
  ctx.fill();
  ctx.translate(tx, ty);
  ctx.scale(1, 0.32);
  glowFast(ctx, 0, 0, 70, '#ffe8c8', 0.22);
  ctx.restore();
  // its mirror image in the marble first: the legs and a smear of the lens's light, faint
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.strokeStyle = '#c8ccd8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, base + 30);
  ctx.lineTo(x, base);
  ctx.stroke();
  ctx.restore();
  glowFast(ctx, head.x + 14, base + (base - head.y) * 0.9, 22, '#fff2d8', 0.18);
  // the tripod: three legs from the hub down to the floor, the column up to the head
  const hub = base - 30;
  ctx.strokeStyle = '#1a1a22';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  for (const dx of [-22, 3, 24]) {
    ctx.moveTo(x, hub);
    ctx.lineTo(x + dx, base + (dx === 3 ? 4 : 0));
  }
  ctx.moveTo(x, hub);
  ctx.lineTo(head.x - 2, head.y + 14);
  ctx.stroke();
  ctx.strokeStyle = rgba('#e8eeff', 0.7);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const dx of [-22, 3, 24]) {
    ctx.moveTo(x + 0.8, hub);
    ctx.lineTo(x + dx + 0.8, base + (dx === 3 ? 4 : 0));
  }
  ctx.moveTo(x + 1.2, hub);
  ctx.lineTo(head.x - 0.8, head.y + 14);
  ctx.stroke();
  // the feet's contact on the marble
  for (const dx of [-22, 3, 24]) groundShadow(ctx, x + dx + 2, base + (dx === 3 ? 4 : 0) + 1, 5, 1.6, 0.7, '#000008');
  // the yoke and the can, turned in to the right towards the carpet
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.scale(1.2, 1.2);
  ctx.rotate(aim);
  ctx.strokeStyle = '#2a2a34';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-4, 16);
  ctx.lineTo(-14, 2);
  ctx.moveTo(-4, 16);
  ctx.lineTo(6, 2);
  ctx.stroke();
  solid(ctx, (p) => p.roundRect(-18, -12, 30, 24, 4), { x: -18, y: -12, w: 30, h: 24 }, 'enamel', '#22222c', { line: 1.2, ink: '#05050a' });
  // the vents on its back
  ctx.strokeStyle = rgba('#8a8ea8', 0.6);
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-14 + i * 5, -8);
    ctx.lineTo(-14 + i * 5, 8);
    ctx.stroke();
  }
  // the barn doors, open
  ctx.fillStyle = '#16161e';
  ctx.strokeStyle = rgba('#c8ccdc', 0.6);
  ctx.lineWidth = 0.8;
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(12, sd * 12);
    ctx.lineTo(24, sd * 19);
    ctx.lineTo(25, sd * 14);
    ctx.lineTo(13, sd * 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // the lens: warm white, a bloom off it
  ctx.fillStyle = '#fff6e0';
  ctx.beginPath();
  ctx.ellipse(13, 0, 3.4, 10, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  const gx = head.x + Math.cos(aim) * 17;
  const gy = head.y + Math.sin(aim) * 17;
  glowFast(ctx, gx, gy, 48, '#fff2d8', 0.6);
  glowFast(ctx, gx, gy, 16, '#ffffff', 0.9);
}

// ——— the parts ———

/** The premiere's light: white spots from the front right (the press side), a cool white rim off the doors and the
 *  press wall behind, the carpet's red coming up from under. */
const PREMIERE: FootLight = {
  key: { from: [0.7, -0.5], lit: '#fff8f4', shade: '#5a5274' },
  wash: '#f4f2ff',
  bounce: { col: '#c02838', a: 0.3 },
  rims: [
    { from: [-0.8, -0.4], col: '#e8eeff', a: 0.9, w: 3 },
    { from: [0.85, -0.3], col: '#fff2c0', a: 1, w: 3.5 },
  ],
};
const PRESS_LIGHT: FootLight = {
  key: { from: [0.6, -0.5], lit: '#e8e8f4', shade: '#3a3654' },
  wash: '#c8c8e0',
  bounce: { col: '#2a2a40', a: 0.25 },
  rims: [{ from: [0.8, -0.3], col: '#e8eeff', a: 0.95, w: 2.4 }],
};

interface Star {
  rest: LitFoot;
  posed: LitFoot;
  col: HTMLCanvasElement;
  colP: HTMLCanvasElement;
  /** Its glow (the shiny's halo), for each stance. */
  halo: HTMLCanvasElement;
  haloP: HTMLCanvasElement;
  /** Points on its outline (posed), where the sparkles fly off from. */
  edge: { x: number; y: number; nx: number; ny: number }[];
}
interface Parts {
  star: Star;
  paps: LitFoot[];
  camera: HTMLCanvasElement;
  /** A canvas the size of the star's for the prismatic sweep, laid fresh each frame. */
  sweep: HTMLCanvasElement;
}

/** A lit foot's silhouette in one colour. */
function silhouette(f: LitFoot, col: string): HTMLCanvasElement {
  const [c, x] = makeCanvas(f.canvas.width, f.canvas.height);
  x.drawImage(f.canvas, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = col;
  x.fillRect(0, 0, c.width, c.height);
  return c;
}

/** The shiny's halo: its silhouette blurred out into a white-gold glow (the game's shiny glow), with room round it. */
function haloOf(f: LitFoot): HTMLCanvasElement {
  // (at half the foot's resolution: it's a blur)
  const pad = 12;
  const [c, x] = makeCanvas(Math.ceil(f.canvas.width / 2) + pad * 2, Math.ceil(f.canvas.height / 2) + pad * 2);
  x.filter = 'blur(5px)';
  x.drawImage(silhouette(f, '#fff2c0'), pad, pad, f.canvas.width / 2, f.canvas.height / 2);
  x.filter = 'none';
  return c;
}

/** Points round a lit foot's outline (its sides and the top of its toes), with the way out from it. */
function edgeOf(f: LitFoot): Star['edge'] {
  const cw = f.canvas.width;
  const ch = f.canvas.height;
  const d = f.canvas.getContext('2d')!.getImageData(0, 0, cw, ch).data;
  const a = (x: number, y: number) => (x < 0 || y < 0 || x >= cw || y >= ch ? 0 : d[(y * cw + x) * 4 + 3]);
  const pts: Star['edge'] = [];
  const top = Math.max(8, (f.legRow ?? 0) + Math.round(f.oy * 0.3));
  for (let y = top; y < f.oy - 6; y += 6) {
    let l = -1;
    let rr = -1;
    for (let x = 0; x < cw; x++)
      if (a(x, y) > 128) {
        if (l < 0) l = x;
        rr = x;
      }
    if (l < 0) continue;
    pts.push({ x: l, y, nx: -1, ny: -0.3 }, { x: rr, y, nx: 1, ny: -0.3 });
  }
  for (let x = 4; x < cw - 4; x += 6)
    for (let y = Math.round(f.oy * 0.5); y < f.oy; y++)
      if (a(x, y) > 128 && a(x, y - 3) < 64) {
        pts.push({ x, y, nx: (x / cw - 0.5) * 0.8, ny: -1 });
        break;
      }
  return pts;
}

/** A press camera seen side on, aimed left: a black body and grip, a long lens with a blue glint in its glass, a flash
 *  gun on top (its face to the left, where the burst comes from). Drawn at 2 texels a unit, 36 × 28 units. */
function cameraCanvas(): HTMLCanvasElement {
  const [c, x] = makeCanvas(72, 56);
  x.scale(2, 2);
  // the flash gun: a stalk and a head
  solid(x, (p) => p.rect(22, 6, 5, 9), { x: 22, y: 6, w: 5, h: 9 }, 'plastic', '#1c1c24', { line: 0.8, ink: INK });
  solid(x, (p) => p.roundRect(16, 0, 16, 7, 1.5), { x: 16, y: 0, w: 16, h: 7 }, 'plastic', '#26262e', { line: 0.8, ink: INK });
  x.fillStyle = '#f4f4f8';
  x.fillRect(16.5, 1, 2.5, 5);
  // the body and grip
  solid(x, (p) => p.roundRect(12, 13, 22, 13, 2.5), { x: 12, y: 13, w: 22, h: 13 }, 'plastic', '#1a1a20', { line: 0.9, ink: INK });
  solid(x, (p) => p.roundRect(28, 12, 7, 15, 2), { x: 28, y: 12, w: 7, h: 15 }, 'leather', '#22201e', { line: 0.8, ink: INK });
  // the lens, pointing left
  solid(x, (p) => p.roundRect(0, 15, 14, 9, 1.5), { x: 0, y: 15, w: 14, h: 9 }, 'plastic', '#121216', { line: 0.9, ink: INK });
  x.fillStyle = '#c8302a';
  x.fillRect(9, 15.2, 1.2, 8.6);
  const lg = x.createLinearGradient(0, 15, 0, 24);
  lg.addColorStop(0, '#6a8ad8');
  lg.addColorStop(1, '#1a2048');
  x.fillStyle = lg;
  x.fillRect(0, 16, 1.8, 7);
  // a glint on the body
  x.fillStyle = rgba('#ffffff', 0.35);
  x.fillRect(13, 14, 18, 1);
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const rest = legTop(yield* litFootSteps(STAR_ID, pose({ curl: 0.05, wiggle: [0.05, 0, 0.05, 0, 0.05] }), STAR.w, { leg: 130, light: PREMIERE }));
  yield;
  const posed = legTop(yield* litFootSteps(STAR_ID, pose({ curl: -0.55, wiggle: [0.5, -0.3, 0.35, -0.3, 0.55] }), STAR.w, { leg: 130, light: PREMIERE }));
  yield;
  const dark = { col: '#0a0a18', a: 0.04 };
  const col = legColumn(rest, dark);
  const colP = legColumn(posed, dark);
  yield;
  const halo = haloOf(rest);
  yield;
  const haloP = haloOf(posed);
  yield;
  const edge = edgeOf(posed);
  yield;
  const star: Star = { rest, posed, col, colP, halo, haloP, edge };
  const paps: LitFoot[] = [];
  for (const [i, p] of PAPS.entries()) {
    paps.push(legTop(yield* litFootSteps(p.id, pose({ curl: 0.2, wiggle: [0.1, 0, 0.1, 0, 0.1 * i] }), p.w, { leg: 120, light: PRESS_LIGHT })));
    yield;
  }
  const [sweep] = makeCanvas(posed.canvas.width, posed.canvas.height);
  return (partsC.v = { star, paps, camera: cameraCanvas(), sweep });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— the beats ———

/** How posed she is (0 standing … 1 struck). */
const posedAt = (t: number) => sstep(B.pose0, B.pose1, t) * (1 - sstep(B.off0, B.off1, t));
/** The dip before the pose (0…1…0). */
const dipAt = (t: number) => Math.sin(sstep(B.dip0, B.dip1 + 0.08, t) * Math.PI) * (t < B.dip1 + 0.08 ? 1 : 0);
/** The sparkle pulse (0…1…0). */
const pulseAt = (t: number) => sstep(B.pulse0, B.pulse0 + 0.3, t) * (1 - sstep(B.pulse1 - 0.5, B.pulse1, t));
/** How bright the flashes are now, all together (for the light they throw on everything). */
function flashLight(t: number): number {
  let s = 0;
  for (const f of FLASHES) {
    const k = since(t, f.t);
    if (k >= 0 && k < 0.3) s += f.big * (1 - k / 0.3) ** 2;
  }
  return Math.min(1.2, s);
}

// ——— live layers ———

/** The searchlights: two white beams from behind the palace sweeping the sky, crossing now and then; kept above the
 *  roofs. */
function searchlights(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (const [x, y] of ROOF) ctx.lineTo(x, y);
  ctx.lineTo(W, 0);
  ctx.closePath();
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  for (const [i, bx] of [176, 330].entries()) {
    const an = -Math.PI / 2 + (i ? 0.35 : -0.35) + Math.sin(t * w(0.9) + i * 2.2) * 0.42;
    const len = 380;
    const spread = 0.07;
    const ex = bx + Math.cos(an) * len;
    const ey = 50 + Math.sin(an) * len;
    const g = ctx.createLinearGradient(bx, 50, ex, ey);
    g.addColorStop(0, rgba('#eef2ff', 0.24));
    g.addColorStop(0.5, rgba('#dfe6ff', 0.1));
    g.addColorStop(1, rgba('#dfe6ff', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(bx - 3, 50);
    ctx.lineTo(bx + Math.cos(an - spread) * len, 50 + Math.sin(an - spread) * len);
    ctx.lineTo(bx + Math.cos(an + spread) * len, 50 + Math.sin(an + spread) * len);
    ctx.lineTo(bx + 3, 50);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** The marquee's bulbs chasing round its edge, and the palace's doors breathing. */
function marquee(ctx: Ctx, t: number): void {
  const x0 = 220;
  const x1 = 370;
  const y0 = 90;
  const y1 = 122;
  const n = 28;
  const step = Math.floor(t * (36 / LOOP) + 0.5);
  for (let i = 0; i < n; i++) {
    const top = i < n / 2;
    const u = (i % (n / 2)) / (n / 2 - 1);
    const x = lerp(x0, x1, top ? u : 1 - u);
    const y = top ? y0 : y1;
    const on = (i + step) % 3 === 0;
    ctx.fillStyle = on ? '#fffbe8' : '#8a8070';
    ctx.beginPath();
    ctx.arc(x, y, 1.7, 0, TAU);
    ctx.fill();
    if (on) glowFast(ctx, x, y, 6, '#fff4d0', 0.5);
  }
}

/** A plain foot standing on the marble (with its mirror image in it) at a stance; `lean` tips it. */
function standing(ctx: Ctx, f: LitFoot, x: number, y: number, wd: number, lift: number, lean: number, sy = 1, lit = 0): void {
  const st = { tilt: lean, sx: 1, sy, lift };
  // its reflection: upside down under it, faint
  ctx.save();
  ctx.globalAlpha = 0.15;
  ctx.translate(x, y);
  ctx.scale(1, -0.8);
  ctx.translate(-x, -y);
  drawLitFoot(ctx, f, { ...st, lift: -lift }, x, y, wd);
  ctx.restore();
  groundShadow(ctx, x, y + 1, wd * 0.5, wd * 0.07, 0.6 * (1 - Math.min(1, lift / 40)), '#020206', 1);
  drawLitFoot(ctx, f, st, x, y, wd);
  // a flash going off lights it up
  if (lit > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(0.6, lit);
    drawLitFoot(ctx, f, st, x, y, wd);
    ctx.restore();
  }
}

/** How far a paparazzo's camera is up (0 resting … 1 to the eye) and its kick, from its flashes. */
function camAt(p: number, t: number): { up: number; kick: number } {
  let up = 0.35 + Math.sin(t * w(TAU * 0.5) + p) * 0.05;
  let kick = 0;
  for (const f of FLASHES) {
    if (f.p !== p) continue;
    const k = since(t, f.t);
    up = Math.max(up, sstep(-0.45, -0.15, k) * (1 - sstep(0.35, 0.7, k)));
    if (k >= 0 && k < 0.3) kick = Math.max(kick, Math.sin((k / 0.3) * Math.PI) * f.big);
  }
  return { up, kick };
}

/** Where a paparazzo's flash gun is (its face), for the burst. */
function flashAt(p: number, t: number): [number, number] {
  const c = PAPS[p];
  const x = sx(c.X, c.z);
  const y = sy(c.z);
  const { up, kick } = camAt(p, t);
  const s = c.w / 60;
  const cx = x - c.w * 0.2;
  const cy = y - c.w * (0.55 + up * 0.45) - kick * 4 * s;
  return [cx - 4 * s, cy - 13 * s];
}

/** The paparazzi behind the right rope, leaning in, cameras coming up to fire and kicking as they go off. */
function paparazzi(ctx: Ctx, P: Parts, t: number): void {
  for (const [i, c] of PAPS.entries()) {
    const x = sx(c.X, c.z);
    const y = sy(c.z);
    const { up, kick } = camAt(i, t);
    const lean = -0.1 - up * 0.05 + Math.sin(t * w(TAU * 0.7) + i * 2) * 0.015;
    standing(ctx, P.paps[i], x, y, c.w, up * 6, lean, 1, kick * 0.5 + flashLight(t) * 0.15);
    // the camera, held up at the toes, aimed at her
    const s = c.w / 60;
    const cx = x - c.w * 0.2;
    const cy = y - c.w * (0.55 + up * 0.45) - kick * 4 * s;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.06 - kick * 0.12);
    ctx.drawImage(P.camera, -18 * s, -14 * s, 36 * s, 28 * s);
    ctx.restore();
  }
}

/** The stanchions and the velvet ropes on one side (far to near): brass posts with ball tops, the ropes sagging
 *  between, their sheen; and the posts' gleam in the marble. */
function ropes(ctx: Ctx, side: number, t: number): void {
  const X = side * ROPE_X;
  const tops: [number, number, number][] = [];
  for (let i = POSTS.length - 1; i >= 0; i--) {
    const z = POSTS[i];
    const x = sx(X, z);
    const y = sy(z);
    const hgt = 46 / z;
    const r = 2.6 / z + 0.6;
    // its gleam in the marble
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rg = ctx.createLinearGradient(0, y, 0, y + hgt * 0.8);
    rg.addColorStop(0, rgba('#e8c070', 0.3));
    rg.addColorStop(1, rgba('#e8c070', 0));
    ctx.fillStyle = rg;
    ctx.fillRect(x - r, y, r * 2, hgt * 0.8);
    ctx.restore();
    // the base, the post, the ball
    ctx.fillStyle = '#6a5020';
    ctx.beginPath();
    ctx.ellipse(x, y, r * 3.2, r * 1, 0, 0, TAU);
    ctx.fill();
    const pg = ctx.createLinearGradient(x - r, 0, x + r, 0);
    pg.addColorStop(0, '#fff0b8');
    pg.addColorStop(0.4, '#d8a840');
    pg.addColorStop(1, '#5a3a10');
    ctx.fillStyle = pg;
    ctx.fillRect(x - r, y - hgt, r * 2, hgt);
    const bg = ctx.createRadialGradient(x - r * 0.5, y - hgt - r * 0.6, 0.3, x, y - hgt, r * 1.7);
    bg.addColorStop(0, '#fff8d8');
    bg.addColorStop(0.5, '#d8a840');
    bg.addColorStop(1, '#5a3a10');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(x, y - hgt - r * 0.8, r * 1.6, 0, TAU);
    ctx.fill();
    tops.push([x, y - hgt + r * 1.2, z]);
  }
  // the ropes, sagging between the posts (a slow sway)
  for (let i = 0; i < tops.length - 1; i++) {
    const [ax, ay, az] = tops[i];
    const [bx, by, bz] = tops[i + 1];
    const zz = (az + bz) / 2;
    const sag = 9 / zz + Math.sin(t * w(TAU * 0.5) + i) * 0.6 / zz;
    const lw = 3.4 / zz + 0.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#4a0610';
    ctx.lineWidth = lw + 1;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + sag * 2, bx, by);
    ctx.stroke();
    ctx.strokeStyle = '#a01428';
    ctx.lineWidth = lw;
    ctx.stroke();
    ctx.strokeStyle = rgba('#ff8a9a', 0.55);
    ctx.lineWidth = Math.max(0.6, lw * 0.3);
    ctx.beginPath();
    ctx.moveTo(ax, ay - lw * 0.25);
    ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + sag * 2 - lw * 0.25, bx, by - lw * 0.25);
    ctx.stroke();
  }
}

/** Sasha's stance now: the dip, the snap into the pose (a spring after), lifted a little on the pulse, settling back. */
function starStance(t: number): { lf: 'rest' | 'posed'; tilt: number; sx: number; sy: number; lift: number } {
  const on = posedAt(t);
  const dip = dipAt(t);
  const k = t - B.pose1;
  const spring = k > 0 && k < 1.4 ? Math.exp(-k * 5) * Math.sin(k * 22) * 0.05 : 0;
  const kOff = t - B.off1;
  const settle = kOff > 0 && kOff < 1 ? Math.exp(-kOff * 6) * Math.sin(kOff * 18) * 0.03 : 0;
  const pu = pulseAt(t);
  const idle = Math.sin(t * w(TAU * 0.5)) * 0.012;
  // after the pulse, a preen: a sway one way and back, as if flicking her hair
  const pk = sat((t - B.pulse1 + 0.1) / 0.8);
  const preen = Math.sin(pk * TAU) * Math.sin(pk * Math.PI) * 0.07;
  return {
    lf: on > 0.5 ? 'posed' : 'rest',
    tilt: idle + dip * 0.08 - on * 0.13 + spring * 1.6 + settle + preen,
    sx: 1 + dip * 0.06 - on * 0.02,
    sy: 1 - dip * 0.1 + on * 0.04 + pu * 0.03,
    lift: on * 8 + Math.sin(sstep(B.pose0, B.pose1 + 0.3, t) * Math.PI) * 22 + pu * 14,
  };
}

/** Draw a canvas the size of a lit foot's in the foot's place at a stance (its silhouette, its sweep), padded by `pad`
 *  texels round it. */
function overFoot(ctx: Ctx, f: LitFoot, img: HTMLCanvasElement, st: { tilt: number; sx: number; sy: number; lift: number }, x: number, y: number, wd: number, pad = 0, res = 1): void {
  const d = 1 / f.k / res;
  ctx.save();
  ctx.translate(x, y - st.lift * (wd / 220));
  ctx.rotate(st.tilt);
  ctx.scale(st.sx, st.sy);
  ctx.drawImage(img, (-f.ox * res - pad) * d, (-f.oy * res - pad) * d, img.width * d, img.height * d);
  ctx.restore();
}

/** Sasha: her white-gold glow, her reflection in the carpet's sheen, her leg and foot, the shine sweeping over her (a
 *  faint one now and then, a prismatic one on the pulse), the flashes' white on her. */
function star(ctx: Ctx, P: Parts, t: number): void {
  const S = P.star;
  const st = starStance(t);
  const posed = st.lf === 'posed';
  const lf = posed ? S.posed : S.rest;
  const pu = pulseAt(t);
  const fl = flashLight(t);
  const { x, y, w: wd } = STAR;
  // her reflection in the carpet: upside down, squashed, fading in bands
  for (let b = 0; b < 4; b++) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - wd, y + b * 11, wd * 2, 11);
    ctx.clip();
    ctx.globalAlpha = (0.45 + fl * 0.25 + pu * 0.15) * (1 - b / 4);
    ctx.translate(x, y);
    ctx.scale(1, -0.55);
    ctx.translate(-x, -y);
    drawLitFoot(ctx, lf, { ...st, lift: -st.lift }, x, y, wd);
    ctx.restore();
  }
  groundShadow(ctx, x + 6, y + 2, wd * 0.52, 8, 0.7 * (1 - Math.min(0.6, st.lift / 30)), '#14020a', 1.3);
  // the flashes throw her shadow away from the press, long across the carpet
  if (fl > 0.01) groundShadow(ctx, x - wd * 0.7, y + 3, wd * 0.95, 7, Math.min(0.55, fl * 0.5), '#14020a', 1);
  // the halo: the shiny's glow, breathing, swelling on the pulse
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.8 + Math.sin(t * w(TAU)) * 0.15 + pu * 0.3;
  overFoot(ctx, lf, posed ? S.haloP : S.halo, st, x, y, wd, 12, 0.5);
  ctx.restore();
  drawLegColumn(ctx, lf, posed ? S.colP : S.col, st, x, y, wd, 300);
  drawLitFoot(ctx, lf, st, x, y, wd);
  // the shine: a band sweeping over her, rainbow on the pulse, faint white otherwise (whole sweeps a loop)
  const amb = (t * cyc(0.34)) % 1;
  const strong = sstep(B.pulse0, B.pulse0 + 0.75, t);
  const sweeping = pu > 0.01 && strong < 1;
  const u = sweeping ? strong : amb;
  const sc = P.sweep.getContext('2d')!;
  const cw = P.sweep.width;
  const ch = P.sweep.height;
  sc.globalCompositeOperation = 'source-over';
  sc.clearRect(0, 0, cw, ch);
  const along = -0.6 + u * 2.2;
  const g = sc.createLinearGradient(cw * along, ch * (along - 0.3), cw * (along + 0.5), ch * (along + 0.2));
  if (sweeping) {
    const hues = ['#ff5a7a', '#ffb84a', '#fff27a', '#7aff9a', '#6ad8ff', '#a87aff'];
    g.addColorStop(0, rgba('#ffffff', 0));
    for (const [i, h] of hues.entries()) g.addColorStop(0.15 + (i / (hues.length - 1)) * 0.7, rgba(h, 0.85));
    g.addColorStop(1, rgba('#ffffff', 0));
  } else {
    g.addColorStop(0.35, rgba('#ffffff', 0));
    g.addColorStop(0.5, rgba('#ffffff', 0.55));
    g.addColorStop(0.65, rgba('#ffffff', 0));
  }
  sc.fillStyle = g;
  sc.fillRect(0, 0, cw, ch);
  sc.globalCompositeOperation = 'destination-in';
  sc.drawImage(lf.canvas, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = sweeping ? 0.8 * pu : 0.45;
  overFoot(ctx, lf, P.sweep, st, x, y, wd);
  ctx.restore();
  // the pulse's prismatic bloom: soft lights in every colour wheeling round her
  if (pu > 0.01) {
    const cy = y - st.lift * (wd / 220) - wd * 0.5;
    for (let i = 0; i < 7; i++) {
      const an = (i / 7) * TAU + t * w(TAU * 0.5);
      glowFast(ctx, x + Math.cos(an) * wd * 0.62, cy + Math.sin(an) * wd * 0.42, wd * 0.5, PRISM[i], 0.32 * pu);
    }
  }
  // the flashes' white on her
  if (fl > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(0.5, fl * 0.35);
    drawLitFoot(ctx, lf, st, x, y, wd);
    ctx.restore();
  }
}

/** A four-pointed twinkle: a cross of tapered rays and a bright core. */
function twinkle(ctx: Ctx, x: number, y: number, r: number, a: number, col: string, rot = 0): void {
  if (a <= 0.01 || r <= 0.3) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = a;
  ctx.fillStyle = col;
  ctx.beginPath();
  for (let j = 0; j < 8; j++) {
    const an = (j / 8) * TAU;
    const rr = j % 2 ? r * 0.18 : r;
    ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.2, 0, TAU);
  ctx.fill();
  ctx.restore();
  glowFast(ctx, x, y, r * 1.6, col, a * 0.45);
}

const PRISM = ['#ff6a8a', '#ffc04a', '#fff27a', '#8aff9a', '#7ad8ff', '#b88aff', '#ffffff'];

/** The sparkles: a few always twinkling on her (she's shiny), and on the pulse a shower of prismatic ones flung off her
 *  outline, turning, drifting down, going out. */
function sparkles(ctx: Ctx, P: Parts, t: number): void {
  const st = starStance(t);
  const lf = st.lf === 'posed' ? P.star.posed : P.star.rest;
  const { x, y, w: wd } = STAR;
  const d = 1 / lf.k;
  const toScreen = (px: number, py: number): [number, number] => {
    const lx = (px - lf.ox) * d * st.sx;
    const ly = (py - lf.oy) * d * st.sy;
    const c = Math.cos(st.tilt);
    const s = Math.sin(st.tilt);
    return [x + lx * c - ly * s, y - st.lift * (wd / 220) + lx * s + ly * c];
  };
  // the twinkles on her, each on its own beat
  for (let i = 0; i < 7; i++) {
    const ph = (t * cyc(0.5 + hash(i) * 0.6) + hash(i + 3)) % 1;
    const a = Math.sin(ph * Math.PI) ** 4;
    const e = P.star.edge[Math.floor(hash(i + 9) * P.star.edge.length)];
    const [ex, ey] = toScreen(e.x - e.nx * 6, e.y - e.ny * 6);
    twinkle(ctx, ex, ey, 7 + hash(i + 5) * 5, a, '#fff6d8', ph * 1.2);
  }
  // a wink off her toe as she settles from the preen
  const kw = t - 3.95;
  if (kw > 0 && kw < 0.5) {
    const [wx, wy] = toScreen(lf.ox + wd * 0.3 * lf.k, lf.oy - wd * 0.42 * lf.k);
    const a = Math.sin((kw / 0.5) * Math.PI);
    twinkle(ctx, wx, wy, 26 * a, a, '#ffffff', kw * 2);
  }
  // the pulse's shower
  const n = 24;
  for (let i = 0; i < n; i++) {
    const born = B.pulse0 + 0.08 + hash(i + 40) * 0.5;
    const k = t - born;
    const life = 0.9 + hash(i + 41) * 0.6;
    if (k < 0 || k > life) continue;
    const e = P.star.edge[Math.floor(hash(i + 42) * P.star.edge.length)];
    const [ex, ey] = toScreen(e.x, e.y);
    const sp = 40 + hash(i + 43) * 60;
    const kk = k / life;
    const out = 1 - (1 - kk) ** 2;
    const px = ex + e.nx * sp * out * 0.9 + (hash(i + 44) - 0.5) * 20 * out;
    const py = ey + e.ny * sp * out * 0.7 - 16 * out + kk * kk * 30;
    const a = Math.min(1, k * 10) * (1 - kk) ** 0.7;
    twinkle(ctx, px, py, (8 + hash(i + 45) * 9) * (1 - kk * 0.4), a, i % 2 ? '#fff2c0' : PRISM[(i >> 1) % PRISM.length], k * 3 + i);
  }
}

/** A flash's streak: a soft horizontal strip, white in its middle, fading to a cold blue at its ends, painted once
 *  and stretched to size. */
const stripC = C.slot<HTMLCanvasElement>();
function flashStrip(): HTMLCanvasElement {
  if (stripC.v) return stripC.v;
  const [c, x] = makeCanvas(64, 1);
  const g = x.createLinearGradient(0, 0, 64, 0);
  g.addColorStop(0, rgba('#cfe0ff', 0));
  g.addColorStop(0.5, '#ffffff');
  g.addColorStop(1, rgba('#cfe0ff', 0));
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 1);
  return (stripC.v = c);
}

/** The flashes: each a burst at its camera's flash gun (a white core, a cross of rays, a long streak across the lens),
 *  its gleam in the marble under it, and the whole night lit white for an instant. */
function flashes(ctx: Ctx, t: number): void {
  for (const f of FLASHES) {
    const k = since(t, f.t);
    if (k < 0 || k > 0.32) continue;
    const a = (1 - k / 0.32) ** 1.5;
    const [fx, fy] = flashAt(f.p, t);
    const s = PAPS[f.p].w / 60;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, fx, fy, (60 + f.big * 70) * s, '#dfe8ff', 0.55 * a);
    glowFast(ctx, fx, fy, (18 + f.big * 20) * s, '#ffffff', a);
    // the streak across, and the cross
    const strip = flashStrip();
    for (const [len, th, al] of [
      [190 * f.big * s, 2.2 * s, 0.7],
      [60 * f.big * s, 1.4 * s, 0.9],
    ] as const) {
      ctx.globalAlpha = al * a;
      ctx.drawImage(strip, fx - len, fy - th / 2, len * 2, th);
    }
    const vl = 46 * f.big * s;
    ctx.globalAlpha = 0.8 * a;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(strip, -vl, -1, vl * 2, 2);
    ctx.restore();
    ctx.globalAlpha = 1;
    // its gleam in the marble, straight down under it
    const c = PAPS[f.p];
    const gy = sy(c.z) + (sy(c.z) - fy) * 0.8;
    ctx.translate(fx, gy);
    ctx.scale(0.4, 1.4);
    glowFast(ctx, 0, 0, 30 * s * f.big, '#e8eeff', 0.45 * a);
    ctx.restore();
  }
  // the night lit white
  const fl = flashLight(t);
  if (fl > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba('#c8d4ff', Math.min(0.16, fl * 0.12));
    ctx.fillRect(0, 0, W, H);
    // and the carpet's sheen catching it
    ctx.translate(STAR.x + 40, STAR.y + 10);
    ctx.scale(2.4, 0.5);
    glowFast(ctx, 0, 0, 70, '#ff8a9a', Math.min(0.4, fl * 0.3));
    ctx.restore();
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  searchlights(ctx, t);
  marquee(ctx, t);
  ropes(ctx, -1, t);
  paparazzi(ctx, P, t);
  ropes(ctx, 1, t);
  star(ctx, P, t);
  flashes(ctx, t);
  sparkles(ctx, P, t);
}

export const SHINYHUNTER_CARD: CardSceneSpec = {
  id: 'shinyhunter',
  frame: 'window',
  motion: 'moving',
  focus: { x: 220, y: 170, r: 110 },
  budget: 2.25 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#f0f2ff', 0.03, { warm: '#ffb0b8', cool: '#5a6ac8', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.32, '#04040c', 0.55),
};

registerCardScene(SHINYHUNTER_CARD, (k) => {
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
