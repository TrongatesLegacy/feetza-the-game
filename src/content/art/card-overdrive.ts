// Overdrive's card (Epic: a window, always moving): the treadmills (the Epic gate, OD1). A bright gym in the
// afternoon: a wall of glass at the back onto the city, panel lights in the ceiling, a rubber floor in perspective, a
// rack of dumbbells by the wall. Three feet run towards us on three treadmills. At the console in front, the peel itself
// is the dial's needle: its head gripping the speed knob, it cranks round from the green into the red; the belts race,
// the runners blur, sweat flies, and the SLAM meter beside it surges full and glows; then the peel eases the dial
// back down and the meter drains, for the next round.
//
// Far to near: the city through the glass, the room, the floor, the treadmills' decks: painted once. Live: the belts,
// the runners, the sweat and speed lines, the console's dial and peel, its meter and the treadmills' read-outs.

import { PEEL_HEAD, type PeelLook, drawPeelSkin } from '../../art/peelArt';
import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate, loopTurns, stillMatched } from '../../art/scene/cardLive';
import { type R, glowFast, groundShadow, lightPool, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legTop, litFootSteps, shapedLeg } from '../../art/scene/litFoot';
import { skyFill } from '../../art/scene/sky';
import { fbm, pose, vnoise } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('overdrive');

const W = 560;
const H = 300;
const LOOP = 6;
const TAU = Math.PI * 2;
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (x: number) => x * x * (3 - 2 * x);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// ——— the room (eye at the origin, a unit its height over the floor) ———

/** (a longer lens than the room first had: the treadmills and their runners nearer and bigger in the window) */
const F = 236;
const VX = 300;
const HZ = 118;
/** The walls, the ceiling, the glass at the back. */
const UL = -3.2;
const UR = 3.3;
const CEIL = 1.25;
const ZB = 3.6;
const sx = (u: number, z: number) => VX + (u * F) / z;
const sy = (y: number, z: number) => HZ - (y * F) / z;

/** The treadmills: across at u, their decks from z0 (the motor hood, towards us) to z1. */
const MILLS = [-0.26, 0.36, 0.98];
const MZ0 = 1.62;
const MZ1 = 2.7;
const MHW = 0.24;
/** Where each runner's sole meets the belt. */
const RZ = 1.86;
/** The runners: who, how big (card units at RZ). */
const RUNNERS = [
  { id: 'tina', w: 96 },
  { id: 'sneaker', w: 98 },
  { id: 'flipflop', w: 92 },
];

/** The console in front: its dial's centre and size; the meter beside it. */
const DIAL = { x: 138, y: 146, r: 50 };
const METER = { x: 200, y: 112, w: 16, h: 88 };

// ——— the beat ———

/** The speed (0…1) through the loop: low, cranked up to the red, held, eased back down. */
function speedAt(t: number): number {
  if (t < 0.7) return 0.12;
  if (t < 2.0) return lerp(0.12, 1, ease((t - 0.7) / 1.3));
  if (t < 4.3) return 1;
  if (t < 5.5) return lerp(1, 0.12, ease((t - 4.3) / 1.2));
  return 0.12;
}
/** The peel's crank: the speed, with a small wind back before it cranks and an overshoot into the stop. */
function crankAt(t: number): number {
  let s = speedAt(t);
  if (t > 0.35 && t < 0.75) s -= Math.sin(((t - 0.35) / 0.4) * Math.PI) * 0.05;
  if (t > 2.0 && t < 2.5) s += Math.sin(((t - 2.0) / 0.5) * Math.PI) * 0.04 * (1 - (t - 2.0) / 0.5);
  return s;
}
/** The SLAM meter's charge: filling as the runners go flat out, full and glowing, draining as the dial comes back. */
function meterAt(t: number): number {
  if (t < 1.2) return 0;
  if (t < 3.6) return ease((t - 1.2) / 2.4);
  if (t < 4.5) return 1;
  if (t < 5.7) return 1 - ease((t - 4.5) / 1.2);
  return 0;
}

/** How far a thing driven at the speed has gone (in whole cycles a loop, so it loops): `lo` and `hi` cycles a second at
 *  speed 0 and 1. `every`: the cycles a loop rounded to a multiple of it, so a fraction of them (STRIDE / 4, a stride
 *  of two steps) is whole at the loop too; and at the still's moment it's where it was when they were only rounded to
 *  a whole number (stillMatched's way), so the still is as it was. */
function driven(lo: number, hi: number, every = 1): (t: number) => number {
  const N = 600;
  const cum = new Float32Array(N + 1);
  for (let i = 0; i < N; i++) cum[i + 1] = cum[i] + (lo + (hi - lo) * speedAt(((i + 0.5) / N) * LOOP)) * (LOOP / N);
  const total = every * Math.max(1, Math.round(cum[N] / every));
  const k = total / cum[N];
  /** (the scale it had: rounded to a whole number) */
  const was = Math.max(1, Math.round(cum[N])) / cum[N];
  const at = (t: number) => {
    const f = (((t % LOOP) + LOOP) % LOOP) / LOOP * N;
    const i = Math.min(N - 1, Math.floor(f));
    return cum[i] + (cum[i + 1] - cum[i]) * (f - i);
  };
  // (read at the still's moment on the first call, not here: STILL_T comes later in the module)
  let off: number | null = null;
  return (t: number) => {
    off ??= at(STILL_T) * (was - k);
    return at(t) * k + off;
  };
}
/** The runners' strides and the belts' slats, driven by the speed (STRIDE read at a quarter, BELT at a half: their
 *  cycles a loop a multiple of 4 and 2). */
const STRIDE = driven(2.2, 6.8, 4);
const BELT = driven(1.2, 6, 2);

// ——— the room, painted ———

/** The city through the glass: a summer afternoon's sky, towers far and near, their windows. */
function city(ctx: Ctx, r: R, x0: number, y0: number, x1: number, y1: number): void {
  skyFill(ctx, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, [
    [0, '#5aa0e0'],
    [0.6, '#a8d0f0'],
    [1, '#e8f0f0'],
  ]);
  // soft clouds
  for (let i = 0; i < 5; i++) {
    const cx = x0 + r() * (x1 - x0);
    const cy = y0 + 8 + r() * 30;
    for (let j = 0; j < 6; j++) {
      const g = ctx.createRadialGradient(cx + j * 7, cy - (j % 2) * 4, 0, cx + j * 7, cy - (j % 2) * 4, 12);
      g.addColorStop(0, rgba('#ffffff', 0.7));
      g.addColorStop(1, rgba('#ffffff', 0));
      ctx.fillStyle = g;
      ctx.fillRect(cx + j * 7 - 12, cy - 16, 24, 24);
    }
  }
  const base = y1;
  // three bands of towers, far (hazy) to near (crisper, darker, their windows)
  const bands: [number, number, string, number][] = [
    [0.55, 0.9, '#9ab8d0', 0],
    [0.7, 1.0, '#7090b0', 0.3],
    [0.85, 1.0, '#4a6484', 0.6],
  ];
  for (const [j, [hmin, hmax, col, win]] of bands.entries()) {
    let x = x0 - 10;
    while (x < x1) {
      const bw = 14 + r() * 26;
      const bh = (y1 - y0) * (hmin * 0.5 + r() * (hmax - hmin) * 0.6) + j * 4;
      const top = base - bh;
      const g = ctx.createLinearGradient(x, 0, x + bw, 0);
      g.addColorStop(0, mix(col, '#ffffff', 0.18));
      g.addColorStop(0.35, col);
      g.addColorStop(1, mix(col, '#203040', 0.25));
      ctx.fillStyle = g;
      ctx.fillRect(x, top, bw, bh);
      if (r() < 0.3) ctx.fillRect(x + bw * 0.35, top - 6 - r() * 8, 2, 8 + r() * 6);
      if (win > 0) {
        ctx.fillStyle = rgba('#e8f4ff', 0.25 * win);
        for (let yy = top + 3; yy < base - 2; yy += 4) for (let xx = x + 2; xx < x + bw - 2; xx += 4) if (r() < 0.6) ctx.fillRect(xx, yy, 2, 1.6);
        // the sun's light on their left faces
        ctx.fillStyle = rgba('#fff4d8', 0.18 * win);
        ctx.fillRect(x, top, bw * 0.25, bh);
      }
      x += bw + 1 + r() * 4;
    }
  }
  // the haze at the foot of the city
  const hz = ctx.createLinearGradient(0, base - 30, 0, base);
  hz.addColorStop(0, rgba('#e8f0f4', 0));
  hz.addColorStop(1, rgba('#e8f0f4', 0.55));
  ctx.fillStyle = hz;
  ctx.fillRect(x0, base - 30, x1 - x0, 30);
}

function quad(ctx: Ctx, p: [number, number][]): void {
  ctx.beginPath();
  for (const [i, [x, y]] of p.entries()) {
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
}

/** The room: the ceiling and its panel lights, the side walls, the glass wall onto the city, the rubber floor. */
function room(ctx: Ctx, r: R): void {
  const gx0 = sx(UL, ZB);
  const gx1 = sx(UR, ZB);
  const gy0 = sy(CEIL, ZB);
  const gy1 = sy(-1, ZB);
  // the ceiling: white, its panel lights in rows towards the glass
  ctx.fillStyle = '#d8dcdc';
  quad(ctx, [
    [sx(UL, 0.6), sy(CEIL, 0.6)],
    [sx(UR, 0.6), sy(CEIL, 0.6)],
    [gx1, gy0],
    [gx0, gy0],
  ]);
  ctx.fill();
  const cg = ctx.createLinearGradient(0, 0, 0, gy0);
  cg.addColorStop(0, rgba('#a0a8b0', 0.6));
  cg.addColorStop(1, rgba('#ffffff', 0.2));
  ctx.fillStyle = cg;
  ctx.fill();
  for (const z of [0.9, 1.4, 2.0, 2.7, 3.3])
    for (const u of [-1.8, -0.2, 1.4, 2.8]) {
      const p: [number, number][] = [
        [sx(u - 0.35, z), sy(CEIL, z)],
        [sx(u + 0.35, z), sy(CEIL, z)],
        [sx(u + 0.35, z + 0.25), sy(CEIL, z + 0.25)],
        [sx(u - 0.35, z + 0.25), sy(CEIL, z + 0.25)],
      ];
      quad(ctx, p);
      ctx.fillStyle = '#fbfdff';
      ctx.fill();
      ctx.strokeStyle = rgba('#8a9098', 0.6);
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  // the side walls: pale grey-blue, an orange stripe along them at waist height
  for (const [u, sign] of [
    [UL, -1],
    [UR, 1],
  ] as const) {
    const za = 0.5;
    quad(ctx, [
      [sx(u, za), sy(CEIL, za)],
      [sx(u, ZB), sy(CEIL, ZB)],
      [sx(u, ZB), sy(-1, ZB)],
      [sx(u, za), sy(-1, za)],
    ]);
    const g = ctx.createLinearGradient(sx(u, za), 0, sx(u, ZB), 0);
    g.addColorStop(0, sign < 0 ? '#9aa8b8' : '#8a98a8');
    g.addColorStop(1, '#c8d0d8');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.fillStyle = '#e8742a';
    quad(ctx, [
      [sx(u, za), sy(-0.1, za)],
      [sx(u, ZB), sy(-0.1, ZB)],
      [sx(u, ZB), sy(-0.2, ZB)],
      [sx(u, za), sy(-0.2, za)],
    ]);
    ctx.fill();
  }
  // the glass wall onto the city, its mullions and the sill
  city(ctx, r, gx0, gy0, gx1, gy1 - 6);
  ctx.fillStyle = rgba('#ffffff', 0.08);
  ctx.fillRect(gx0, gy0, gx1 - gx0, gy1 - gy0);
  ctx.fillStyle = '#3a4048';
  for (let u = UL; u <= UR + 0.01; u += (UR - UL) / 7) ctx.fillRect(sx(u, ZB) - 1.6, gy0, 3.2, gy1 - gy0);
  ctx.fillRect(gx0, gy0 + (gy1 - gy0) * 0.22, gx1 - gx0, 2.4);
  ctx.fillRect(gx0, gy0, gx1 - gx0, 3);
  ctx.fillStyle = '#5a626a';
  ctx.fillRect(gx0, gy1 - 7, gx1 - gx0, 7);
  // glass glare: two soft diagonal sheens
  ctx.save();
  ctx.beginPath();
  ctx.rect(gx0, gy0, gx1 - gx0, gy1 - gy0);
  ctx.clip();
  for (const [x, wd] of [
    [gx0 + 60, 26],
    [gx0 + 210, 14],
  ] as const) {
    const g = ctx.createLinearGradient(x, 0, x + wd, 0);
    g.addColorStop(0, rgba('#ffffff', 0));
    g.addColorStop(0.5, rgba('#ffffff', 0.18));
    g.addColorStop(1, rgba('#ffffff', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, gy0);
    ctx.lineTo(x + wd, gy0);
    ctx.lineTo(x + wd - 40, gy1);
    ctx.lineTo(x - 40, gy1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  floor(ctx, gy1);
  // the daylight off the glass across the floor
  lightPool(ctx, (gx0 + gx1) / 2, gy1 + 30, 260, 40, '#fff8e8', 0.3, 'screen');
}

/** The rubber floor: square tiles in perspective, flecked, lit by the glass behind and the panels above, shinier far off
 *  where the daylight lies along it. Pixel by pixel. */
function floor(ctx: Ctx, top: number): void {
  const k = Math.hypot(ctx.getTransform().a, ctx.getTransform().b) || 1;
  const y0 = Math.floor(top);
  const PW = Math.round(W * k);
  const PH = Math.round((H - y0) * k);
  const [c, cx] = makeCanvas(PW, PH);
  const img = cx.createImageData(PW, PH);
  for (let j = 0; j < PH; j++) {
    const y = y0 + (j + 0.5) / k;
    const z = F / Math.max(0.5, y - HZ);
    const fw = z / F / k;
    for (let i = 0; i < PW; i++) {
      const x = (i + 0.5) / k;
      const u = ((x - VX) * z) / F;
      if (u < UL || u > UR) {
        const q = (j * PW + i) * 4;
        img.data[q + 3] = 0;
        continue;
      }
      // the tiles
      const tu = u / 0.5;
      const tz = z / 0.5;
      const fu = tu - Math.floor(tu);
      const fz = tz - Math.floor(tz);
      const s = fw / 0.5;
      const seam = Math.max(sat((0.02 - Math.min(fu, 1 - fu)) / Math.max(0.01, s) + 0.5), sat((0.02 - Math.min(fz, 1 - fz)) / Math.max(0.01, s) + 0.5)) * sat(1 - s * 1.5);
      const tile = vnoise(Math.floor(tu) * 3.3, Math.floor(tz) * 5.1, 9) - 0.5;
      // flecks of colour in the rubber, fading as they fall under a pixel
      const fl = vnoise(u * 60, z * 60, 4);
      const fleck = fl > 0.86 ? sat(1 - fw * 50) * sat((z - 1.0) / 0.6) : 0;
      const n = fbm(u * 3, z * 3, 3, 17) - 0.5;
      let r0 = 52 + tile * 10 + n * 14;
      let g0 = 54 + tile * 10 + n * 14;
      let b0 = 60 + tile * 10 + n * 14;
      if (fleck) {
        const h = vnoise(u * 60 + 7, z * 60, 5);
        const fc = h < 0.33 ? [200, 90, 50] : h < 0.66 ? [80, 150, 200] : [210, 210, 200];
        r0 = lerp(r0, fc[0], fleck * 0.3);
        g0 = lerp(g0, fc[1], fleck * 0.3);
        b0 = lerp(b0, fc[2], fleck * 0.3);
      }
      r0 *= 1 - seam * 0.5;
      g0 *= 1 - seam * 0.5;
      b0 *= 1 - seam * 0.5;
      // the daylight from the glass: a sheen along the floor towards it, brighter far off
      const sheen = Math.exp(-(((u - 0.1) / 2.4) ** 2)) * sat((z - 1.2) / 2.4) ** 1.4 * 0.9;
      // the panels' pools
      let pool = 0;
      for (const pz of [1.4, 2.7]) for (const pu of [-1.8, -0.2, 1.4, 2.8]) pool += Math.exp(-(((u - pu) / 0.7) ** 2) - ((z - pz) / 0.5) ** 2) * 0.22;
      const lit = 0.9 + pool;
      const q = (j * PW + i) * 4;
      img.data[q] = r0 * lit + 200 * sheen;
      img.data[q + 1] = g0 * lit + 196 * sheen;
      img.data[q + 2] = b0 * lit + 190 * sheen;
      img.data[q + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.drawImage(c, 0, y0, W, H - y0);
}

/** A treadmill: its deck in perspective (the belt's well, the side rails), the motor hood at the front towards us with its
 *  read-out, the handrails along its sides. The belt itself and the read-out's digits are live. */
function treadmill(ctx: Ctx, u: number): void {
  const p = (uu: number, y: number, z: number): [number, number] => [sx(uu, z), sy(y, z)];
  const dh = 0.08;
  groundShadow(ctx, sx(u, (MZ0 + MZ1) / 2) + 6, sy(-1, (MZ0 + MZ1) / 2) + 2, ((MHW + 0.08) * F) / 1.9, 12, 0.6, '#14161a');
  // the deck's sides (the side towards the light catches it)
  ctx.fillStyle = '#26292e';
  quad(ctx, [p(u - MHW - 0.06, -1 + dh, MZ0), p(u - MHW - 0.06, -1 + dh, MZ1), p(u - MHW - 0.06, -1, MZ1), p(u - MHW - 0.06, -1, MZ0)]);
  ctx.fill();
  quad(ctx, [p(u + MHW + 0.06, -1 + dh, MZ0), p(u + MHW + 0.06, -1 + dh, MZ1), p(u + MHW + 0.06, -1, MZ1), p(u + MHW + 0.06, -1, MZ0)]);
  ctx.fill();
  // the deck's top: the side rails, the belt's well
  ctx.fillStyle = '#9aa0a8';
  quad(ctx, [p(u - MHW - 0.06, -1 + dh, MZ0), p(u + MHW + 0.06, -1 + dh, MZ0), p(u + MHW + 0.06, -1 + dh, MZ1), p(u - MHW - 0.06, -1 + dh, MZ1)]);
  ctx.fill();
  ctx.fillStyle = '#16181c';
  quad(ctx, [p(u - MHW, -1 + dh, MZ0), p(u + MHW, -1 + dh, MZ0), p(u + MHW, -1 + dh, MZ1), p(u - MHW, -1 + dh, MZ1)]);
  ctx.fill();
  // the back roller's end caps
  ctx.fillStyle = '#5a6068';
  ctx.fillRect(sx(u - MHW - 0.06, MZ1), sy(-1 + dh, MZ1) - 1, sx(u + MHW + 0.06, MZ1) - sx(u - MHW - 0.06, MZ1), 2);
}

/** The front of a treadmill, drawn over its belt and runner's sole: the motor hood, its read-out's panel. */
function hood(ctx: Ctx, u: number): void {
  const p = (uu: number, y: number, z: number): [number, number] => [sx(uu, z), sy(y, z)];
  const z0 = MZ0 - 0.16;
  const top = -1 + 0.2;
  // the hood: a rounded box across the front, glossy dark grey with a light along its top
  const a = p(u - MHW - 0.08, top, z0);
  const b = p(u + MHW + 0.08, -1, z0);
  const bx = { x: a[0], y: a[1], w: b[0] - a[0], h: b[1] - a[1] };
  solid(ctx, (c) => c.roundRect(bx.x, bx.y, bx.w, bx.h, 5), bx, 'plastic', '#d8dce4', { line: 1.2 });
  // its top face, going back to the belt
  ctx.fillStyle = '#b8bec8';
  quad(ctx, [p(u - MHW - 0.08, top, z0), p(u + MHW + 0.08, top, z0), p(u + MHW + 0.06, -1 + 0.08, MZ0), p(u - MHW - 0.06, -1 + 0.08, MZ0)]);
  ctx.fill();
  ctx.fillStyle = rgba('#e8f0ff', 0.55);
  ctx.fillRect(bx.x + 4, bx.y + 1, bx.w - 8, 1.2);
  // the read-out's window
  ctx.fillStyle = '#0a0c0e';
  ctx.beginPath();
  ctx.roundRect(bx.x + bx.w * 0.22, bx.y + bx.h * 0.24, bx.w * 0.56, bx.h * 0.56, 3);
  ctx.fill();
  // the uprights from the hood's sides, the crossbar and the back of the runner's panel across them, above the foot
  const ytop = 0.1;
  for (const sgn of [-1, 1]) {
    const uu = u + sgn * (MHW + 0.04);
    const [ax, ay] = p(uu, top, z0 + 0.02);
    const [, by] = p(uu, ytop, z0 + 0.02);
    const g = ctx.createLinearGradient(ax - 3, 0, ax + 3, 0);
    g.addColorStop(0, '#f4f6fa');
    g.addColorStop(0.5, '#a8aeb8');
    g.addColorStop(1, '#5a606a');
    ctx.fillStyle = g;
    ctx.fillRect(ax - 2.6, by, 5.2, ay - by);
  }
  const [cx0, cy0] = p(u - MHW - 0.06, ytop + 0.02, z0 + 0.02);
  const [cx1, cy1] = p(u + MHW + 0.06, ytop - 0.07, z0 + 0.02);
  const pb = { x: cx0, y: cy0, w: cx1 - cx0, h: cy1 - cy0 };
  solid(ctx, (c) => c.roundRect(pb.x, pb.y, pb.w, pb.h, 4), pb, 'plastic', '#4a505c', { line: 1.2 });
  ctx.fillStyle = rgba('#ffffff', 0.5);
  ctx.fillRect(pb.x + 4, pb.y + 1, pb.w - 8, 1);
  // the handrails, low along its sides, from the hood back along the deck
  ctx.strokeStyle = '#c8ccd4';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    const uu = u + s * (MHW + 0.1);
    ctx.beginPath();
    ctx.moveTo(...p(uu, -1 + 0.2, z0 + 0.04));
    ctx.lineTo(...p(uu, -1 + 0.42, z0 + 0.1));
    ctx.lineTo(...p(uu, -1 + 0.42, MZ0 + 0.45));
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.7);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(...p(uu, -1 + 0.43, z0 + 0.1));
    ctx.lineTo(...p(uu, -1 + 0.43, MZ0 + 0.45));
    ctx.stroke();
    ctx.strokeStyle = '#c8ccd4';
    ctx.lineWidth = 2.2;
  }
}

/** The rack of dumbbells against the right wall, a bench, a water bottle and a towel. */
function props(ctx: Ctx): void {
  // the rack: two rails, dumbbells in pairs, far to near
  const ru = UR - 0.25;
  for (const z of [3.2, 2.85, 2.5, 2.15]) {
    const x = sx(ru, z);
    const y = sy(-0.55, z);
    const s = 1 / z;
    ctx.fillStyle = '#2a2c30';
    ctx.fillRect(x - 30 * s, y, 60 * s, 4 * s);
    for (const dx of [-14, 14]) {
      ctx.fillStyle = '#16181a';
      ctx.beginPath();
      ctx.ellipse(x + dx * s - 8 * s, y - 6 * s, 5 * s, 8 * s, 0, 0, TAU);
      ctx.ellipse(x + dx * s + 8 * s, y - 6 * s, 5 * s, 8 * s, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#a8acb4';
      ctx.fillRect(x + dx * s - 8 * s, y - 7 * s, 16 * s, 2.4 * s);
      ctx.fillStyle = rgba('#ffffff', 0.4);
      ctx.beginPath();
      ctx.ellipse(x + dx * s - 9.5 * s, y - 9 * s, 1.6 * s, 3 * s, 0, 0, TAU);
      ctx.fill();
    }
  }
  // the rack's legs
  ctx.strokeStyle = '#2a2c30';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx(ru, 2.0), sy(-0.55, 2.0));
  ctx.lineTo(sx(ru, 2.0), sy(-1, 2.0));
  ctx.moveTo(sx(ru, 3.35), sy(-0.55, 3.35));
  ctx.lineTo(sx(ru, 3.35), sy(-1, 3.35));
  ctx.stroke();
  // a water bottle and a towel on the floor in front, between the console and the first treadmill
  const bx = sx(-0.95, 1.35);
  const by = sy(-1, 1.35);
  groundShadow(ctx, bx + 3, by, 9, 3, 0.5, '#14161a');
  const bg = ctx.createLinearGradient(bx - 6, 0, bx + 6, 0);
  bg.addColorStop(0, '#9ad8ff');
  bg.addColorStop(0.4, '#3a9ad8');
  bg.addColorStop(1, '#1a4a7a');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(bx - 6, by - 26, 12, 26, 3);
  ctx.fill();
  ctx.fillStyle = '#e8e8e8';
  ctx.fillRect(bx - 3.5, by - 31, 7, 5);
  ctx.fillStyle = rgba('#ffffff', 0.6);
  ctx.fillRect(bx - 4, by - 23, 1.6, 18);
  // the towel, folded on the hood's edge of the far treadmill
  const tx = sx(MILLS[2] + MHW + 0.1, MZ0 + 0.3);
  const ty = sy(-1 + 0.42, MZ0 + 0.3);
  ctx.fillStyle = '#e8f0f4';
  ctx.beginPath();
  ctx.moveTo(tx - 5, ty - 2);
  ctx.lineTo(tx + 5, ty - 2);
  ctx.lineTo(tx + 7, ty + 16);
  ctx.lineTo(tx - 3, ty + 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2a8ad8';
  ctx.fillRect(tx - 3, ty + 12, 9, 2);
}

/** The console: a pedestal in front, its sloped face holding the big SPEED dial (green to the red, ticks, numbers) and
 *  the SLAM meter's glass tube beside it. The peel and the meter's charge are live. */
function console_(ctx: Ctx): void {
  const { x, y, r } = DIAL;
  // the pedestal down to the floor
  const px0 = x - r - 14;
  const px1 = METER.x + METER.w + 14;
  groundShadow(ctx, (px0 + px1) / 2 + 8, H - 8, (px1 - px0) * 0.42, 8, 0.6, '#14161a');
  const pc = (px0 + px1) / 2;
  solid(ctx, (c) => c.roundRect(pc - 15, y + r - 10, 30, H - (y + r) + 20, 5), { x: pc - 15, y: y + r - 10, w: 30, h: H - (y + r) + 20 }, 'plastic', '#2e333c', { line: 1.4 });
  // its foot plate on the floor
  solid(ctx, (c) => c.ellipse(pc, H - 12, 34, 7, 0, 0, TAU), { x: pc - 34, y: H - 19, w: 68, h: 14 }, 'chrome', '#3a4048', { line: 1.2 });
  // the face: a rounded slab, brushed steel edge, dark inside
  const fb = { x: px0, y: y - r - 16, w: px1 - px0, h: r * 2 + 34 };
  solid(ctx, (c) => c.roundRect(fb.x, fb.y, fb.w, fb.h, 12), fb, 'chrome', '#8a9098', { line: 1.6 });
  ctx.fillStyle = '#16181e';
  ctx.beginPath();
  ctx.roundRect(fb.x + 6, fb.y + 6, fb.w - 12, fb.h - 12, 9);
  ctx.fill();
  // the dial's plate: a dark disc, its scale round the top from the green through yellow into the red
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, 4, x, y, r);
  g.addColorStop(0, '#3a3e48');
  g.addColorStop(1, '#14161a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#a8b0b8';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  const a0 = -Math.PI * 0.75;
  const a1 = Math.PI * 0.75;
  const ang = (k: number) => a0 + (a1 - a0) * k - Math.PI / 2;
  for (let i = 0; i < 40; i++) {
    const k0 = i / 40;
    const k1 = (i + 1) / 40;
    ctx.strokeStyle = k0 < 0.55 ? mix('#3ad870', '#f8d838', k0 / 0.55) : k0 < 0.75 ? mix('#f8d838', '#ff4a2a', (k0 - 0.55) / 0.2) : '#ff3a2a';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(x, y, r - 10, ang(k0), ang(k1) + 0.01);
    ctx.stroke();
  }
  // ticks and numbers
  ctx.strokeStyle = '#f0f0f0';
  ctx.fillStyle = '#f0f0f0';
  ctx.font = '700 9px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= 10; i++) {
    const a = ang(i / 10);
    ctx.lineWidth = i % 5 ? 1 : 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3));
    ctx.lineTo(x + Math.cos(a) * (r - (i % 5 ? 8 : 12)), y + Math.sin(a) * (r - (i % 5 ? 8 : 12)));
    ctx.stroke();
    if (i % 2 === 0) ctx.fillText(String(i), x + Math.cos(a) * (r - 22), y + Math.sin(a) * (r - 22));
  }
  ctx.font = '700 10px Fredoka, sans-serif';
  ctx.fillStyle = '#f8d838';
  ctx.fillText('SPEED', x, y + r * 0.62);
  // the meter's glass tube and its label
  const m = METER;
  ctx.fillStyle = '#0c0e12';
  ctx.beginPath();
  ctx.roundRect(m.x - 3, m.y - 3, m.w + 6, m.h + 6, 8);
  ctx.fill();
  ctx.strokeStyle = '#a8b0b8';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#f0f0f0';
  ctx.font = '700 8px Fredoka, sans-serif';
  ctx.fillText('SLAM', m.x + m.w / 2, m.y + m.h + 12);
  // the glass's sheen (drawn again over the charge, live)
}

/** A clock high on the left wall, seen at a slant, and a FEETZA FIT banner along it. */
function wallClock(ctx: Ctx): void {
  const z = 2.75;
  const x = sx(UL, z);
  const y = sy(0.85, z);
  const rr = (0.22 * F) / z;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(0.55, 1);
  ctx.fillStyle = '#2a2e36';
  ctx.beginPath();
  ctx.arc(0, 0, rr + 2.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f4f4f0';
  ctx.beginPath();
  ctx.arc(0, 0, rr, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#2a2e36';
  ctx.lineWidth = 1;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * rr * 0.8, Math.sin(a) * rr * 0.8);
    ctx.lineTo(Math.cos(a) * rr * 0.95, Math.sin(a) * rr * 0.95);
    ctx.stroke();
  }
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(rr * 0.45, -rr * 0.3);
  ctx.moveTo(0, 0);
  ctx.lineTo(-rr * 0.1, -rr * 0.75);
  ctx.stroke();
  ctx.restore();
}

function world(ctx: Ctx, r: R): void {
  room(ctx, r);
  wallClock(ctx);
  props(ctx);
  for (const u of [...MILLS].reverse()) treadmill(ctx, u);
}

// ——— the parts ———

/** The room's light on the runners: the panels overhead and a little left, the glass's cool daylight behind them. */
const GYM: FootLight = {
  key: { from: [-0.5, -0.85], lit: '#fffaf0', shade: '#5a6070' },
  wash: '#f8f8f8',
  bounce: { col: '#a8b0c0', a: 0.18, h: 0.3 },
  rims: [
    { from: [0.6, -0.8], col: '#e0f0ff', a: 0.8, w: 2.2 },
    { from: [-0.8, -0.5], col: '#fff4e0', a: 0.4, w: 1.6 },
  ],
};

/** The game's classic peel. */
const CLASSIC: PeelLook = {
  shape: 'round',
  head: ['#f4cc94', '#d9a066', '#8a5a2a'],
  handle: ['#c08a50', '#6a4220'],
  pattern: 'grain',
  patternColor: '#7a4a22',
  trail: '#f6cf94',
  seed: 'overdrivepeel',
};
const PEEL_S = 0.3;
/** The runners' legs: up out of the top of the window. */
const LEG_LEN = 180;

interface Parts {
  runners: LitFoot[];
  cols: HTMLCanvasElement[];
  peel: HTMLCanvasElement;
  /** A slat of the belt (a strip across it), its shine. */
  hoods: HTMLCanvasElement;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const runners: LitFoot[] = [];
  const cols: HTMLCanvasElement[] = [];
  for (const f of RUNNERS) {
    const lf = legTop(yield* litFootSteps(f.id, pose({ curl: 0.25, wiggle: [0.25, -0.15, 0.2, -0.15, 0.25] }), f.w, { leg: 40, light: GYM }));
    runners.push(lf);
    yield;
    cols.push(shapedLeg(lf, LEG_LEN, { key: -1, lit: '#ffffff', litA: 0.3, shade: '#101420', shadeA: 0.45, rim: { col: '#e0f0ff', a: 0.7 }, dark: { col: '#2a2e38', a: 0.2 }, calf: 0.14 }));
    yield;
  }
  const full = drawPeelSkin(CLASSIC);
  const [peel, px] = makeCanvas(Math.ceil(full.width * PEEL_S), Math.ceil(full.height * PEEL_S));
  // (a bright edge round it, baked: it reads as the game's peel against the dark plate)
  px.shadowColor = 'rgba(255,240,200,0.95)';
  px.shadowBlur = 4;
  px.drawImage(full, 0, 0, peel.width, peel.height);
  px.shadowBlur = 0;
  px.drawImage(full, 0, 0, peel.width, peel.height);
  yield;
  // the treadmills' hoods, painted once over their belts and runners' soles
  const [hoods, hx] = makeCanvas(W, H - 90);
  hx.translate(0, -90);
  for (const u of [...MILLS].reverse()) hood(hx, u);
  return (partsC.v = { runners, cols, peel, hoods });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— live ———

/** A belt's slats running towards us under its runner. */
function belt(ctx: Ctx, u: number, t: number): void {
  const off = BELT(t) % 1;
  const ys = -1 + 0.08;
  ctx.strokeStyle = rgba('#8a909c', 0.8);
  ctx.lineWidth = 1.4;
  const n = 9;
  for (let i = 0; i < n; i++) {
    // (evenly along the belt, coming towards us)
    const k = (i + off) / n;
    const z = lerp(MZ1, MZ0, k);
    ctx.beginPath();
    ctx.moveTo(sx(u - MHW, z), sy(ys, z));
    ctx.lineTo(sx(u + MHW, z), sy(ys, z));
    ctx.stroke();
  }
  // flat out, streaks of speed along the belt
  const sp = speedAt(t);
  const bl = sat((sp - 0.45) / 0.4);
  if (bl > 0) {
    ctx.strokeStyle = rgba('#eaf4ff', 0.8 * bl);
    ctx.lineWidth = 1.8;
    for (let j = 0; j < 4; j++) {
      const uu = u - MHW * 0.8 + (j / 3) * MHW * 1.6;
      const k = (BELT(t) * 0.5 + hash(j + u * 7)) % 1;
      const za = lerp(MZ1, MZ0, k);
      const zb = lerp(MZ1, MZ0, Math.min(1, k + 0.35));
      ctx.beginPath();
      ctx.moveTo(sx(uu, za), sy(ys, za));
      ctx.lineTo(sx(uu, zb), sy(ys, zb));
      ctx.stroke();
    }
  }
  // the light from the glass lying along the belt
  const g = ctx.createLinearGradient(0, sy(ys, MZ1), 0, sy(ys, MZ0));
  g.addColorStop(0, rgba('#e0ecff', 0.22));
  g.addColorStop(1, rgba('#e0ecff', 0));
  ctx.fillStyle = g;
  quad(ctx, [
    [sx(u - MHW, MZ1), sy(ys, MZ1)],
    [sx(u + MHW, MZ1), sy(ys, MZ1)],
    [sx(u + MHW, MZ0), sy(ys, MZ0)],
    [sx(u - MHW, MZ0), sy(ys, MZ0)],
  ]);
  ctx.fill();
}

/** A runner at a moment: its stride's hop (quicker with the speed), the blur of its last strides when it's flat out, its
 *  sweat and the speed lines. */
function runner(ctx: Ctx, P: Parts, i: number, t: number): void {
  const f = RUNNERS[i];
  const sp = speedAt(t);
  const ph = STRIDE(t) + i * 0.31;
  const x = sx(MILLS[i], RZ);
  const y = sy(-1 + 0.08, RZ);
  const hopAt = (p: number) => Math.abs(Math.sin(p * Math.PI));
  const lift = hopAt(ph) * (4 + sp * 22);
  const sq = 1 - hopAt(ph);
  const stance = (l: number, s: number) => ({ tilt: Math.sin(ph * Math.PI) * 0.1 * (0.4 + sp), sx: 1 + s * 0.06, sy: 1 - s * 0.08, lift: (l * 220) / f.w });
  groundShadow(ctx, x + 4, y + 1, f.w * 0.42 * (1 - lift / 40), 4, 0.55, '#0a0c10');
  // the blur: its last two strides behind it, fainter, when it's going fast
  const blur = sat((sp - 0.45) / 0.4);
  if (blur > 0) {
    for (const [d, a] of [
      [0.42, 0.3],
      [0.28, 0.42],
      [0.14, 0.55],
    ] as const) {
      const lp = hopAt(ph - d) * (4 + sp * 22);
      ctx.globalAlpha = a * blur;
      drawLitFoot(ctx, P.runners[i], stance(lp, 1 - hopAt(ph - d)), x, y, f.w);
    }
    ctx.globalAlpha = 1;
  }
  const st = stance(lift, sq);
  drawLegColumn(ctx, P.runners[i], P.cols[i], st, x, y, f.w, LEG_LEN);
  drawLitFoot(ctx, P.runners[i], st, x, y, f.w);
  if (blur > 0) {
    // speed lines either side
    ctx.strokeStyle = rgba('#3a6aa8', 0.7 * blur);
    ctx.lineWidth = 1.6;
    for (let j = 0; j < 6; j++) {
      const s = j % 2 ? 1 : -1;
      const yy = y - 6 - j * 8 - lift;
      const k = (STRIDE(t) * 0.5 + j * 0.27) % 1;
      const x0 = x + s * (f.w * 0.55 + k * 10);
      ctx.beginPath();
      ctx.moveTo(x0, yy);
      ctx.lineTo(x0 + s * (10 + 8 * blur), yy + 4);
      ctx.stroke();
    }
    // sweat flicked off, arcing out and falling
    for (let j = 0; j < 10; j++) {
      const k = (STRIDE(t) * 0.25 + j / 10 + i * 0.13) % 1;
      const s = (j + i) % 2 ? 1 : -1;
      const dx = s * (f.w * 0.2 + k * 56);
      const dy = -f.w * 0.85 - k * 50 + k * k * 80;
      const sxp = x + s * f.w * 0.25 + dx;
      const syp = y + dy - lift;
      const a = blur * (1 - k * k);
      ctx.fillStyle = rgba('#4a9ae0', 0.9 * a);
      ctx.strokeStyle = rgba('#163a6a', 0.8 * a);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(sxp, syp, 3.6, 5, s * 0.5, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = rgba('#f4fcff', 0.95 * a);
      ctx.beginPath();
      ctx.ellipse(sxp - 1, syp - 1.4, 1.4, 2, s * 0.5, 0, TAU);
      ctx.fill();
    }
  }
}

/** The read-outs on the hoods: the speed in red digits, glowing brighter as it climbs. */
function readouts(ctx: Ctx, t: number): void {
  const sp = speedAt(t);
  ctx.font = '700 13px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [i, u] of MILLS.entries()) {
    // (each its own runner's pace)
    const v = (3 + i * 0.4 + sp * (15 + [0.4, 1.6, -0.9][i])).toFixed(1);
    const z0 = MZ0 - 0.16;
    const cx = sx(u, z0);
    const cy = (sy(-0.8, z0) + sy(-1, z0)) / 2 - 0.5;
    glowFast(ctx, cx, cy, 10 + sp * 8, '#ff3a2a', 0.25 + sp * 0.3);
    ctx.fillStyle = mix('#ff8a6a', '#ffe0d0', sp);
    ctx.fillText(v, cx, cy);
  }
}

/** The dial's needle is the peel: its head gripping the knob, its handle pointing at the speed. The SLAM meter fills,
 *  glows and pulses when full. */
function consoleLive(ctx: Ctx, P: Parts, t: number): void {
  const { x, y, r } = DIAL;
  const sp = crankAt(t);
  const a = -Math.PI * 0.75 + Math.PI * 1.5 * sp;
  // the red zone lights up as the peel reaches it
  const hot = sat((sp - 0.7) / 0.3);
  if (hot > 0) {
    glowFast(ctx, x + r * 0.55, y - r * 0.2, r * 1.1, '#ff4a2a', 0.6 * hot);
    glowFast(ctx, x + r * 0.62, y - r * 0.3, r * 0.4, '#ffd0a0', 0.5 * hot);
  }
  // while it cranks, curved strokes of motion behind its handle
  const cr = t > 0.75 && t < 2.05 ? Math.sin(((t - 0.75) / 1.3) * Math.PI) : 0;
  if (cr > 0) {
    ctx.strokeStyle = rgba('#ffffff', 0.75 * cr);
    ctx.lineCap = 'round';
    for (const [rr, lw] of [
      [r + 6, 2.2],
      [r + 13, 1.4],
    ] as const) {
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(x, y, rr, a - Math.PI / 2 - 0.9, a - Math.PI / 2 - 0.12);
      ctx.stroke();
    }
  }
  // the peel: rotated about its head's centre so its handle points along a (from straight up, clockwise)
  ctx.save();
  ctx.translate(x, y);
  // its shadow on the plate
  ctx.save();
  ctx.translate(3, 4);
  ctx.rotate(a + Math.PI);
  ctx.globalAlpha = 0.45;
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(P.peel, -PEEL_HEAD.x * PEEL_S, -PEEL_HEAD.y * PEEL_S);
  ctx.restore();
  ctx.rotate(a + Math.PI);
  ctx.drawImage(P.peel, -PEEL_HEAD.x * PEEL_S, -PEEL_HEAD.y * PEEL_S);
  ctx.restore();
  // the hub's cap over the head's centre: the knob it grips
  ctx.fillStyle = '#c8ccd4';
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#5a606a';
  ctx.beginPath();
  ctx.arc(x + 1, y + 1, 3, 0, TAU);
  ctx.fill();
  // the meter: the charge rising in the glass, glowing gold; full, it pulses and a ring of light goes out
  const m = METER;
  const c = meterAt(t);
  if (c > 0) {
    const h = m.h * c;
    const g = ctx.createLinearGradient(0, m.y + m.h - h, 0, m.y + m.h);
    g.addColorStop(0, '#fff4b0');
    g.addColorStop(0.3, '#ffc83a');
    g.addColorStop(1, '#ff7a1a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(m.x, m.y + m.h - h, m.w, h, 6);
    ctx.fill();
    // bubbles of light rising in it
    for (let j = 0; j < 4; j++) {
      // (once a second, whole at the loop; at the still's moment where they were at loopRate's rad/s read as turns)
      const k = (stillMatched(t, loopTurns(LOOP, 1), loopRate(LOOP, 0.6), STILL_T) + j / 4) % 1;
      const by = m.y + m.h - k * h;
      ctx.fillStyle = rgba('#ffffff', 0.6 * (1 - k));
      ctx.beginPath();
      ctx.arc(m.x + m.w * (0.3 + 0.4 * hash(j)), by, 1.6, 0, TAU);
      ctx.fill();
    }
    glowFast(ctx, m.x + m.w / 2, m.y + m.h - h, 18 + c * 10, '#ffc83a', 0.4 * c);
    // its light on the floor in front of the console
    glowFast(ctx, (DIAL.x + m.x) / 2, H - 16, 110, '#ffb040', 0.4 * c);
  }
  const full = t > 3.6 && t < 4.5 ? Math.sin(((t - 3.6) / 0.9) * Math.PI) : 0;
  if (full > 0) {
    const pulse = 0.6 + 0.4 * Math.sin((t - 3.6) * 18);
    // the gym's lights flare with it
    glowFast(ctx, 340, 4, 230, '#fff6d8', 0.3 * full * pulse);
    glowFast(ctx, m.x + m.w / 2, m.y + m.h / 2, 60, '#ffd860', 0.5 * full * pulse);
    ctx.strokeStyle = rgba('#fff0a0', 0.8 * (1 - (t - 3.6) / 0.9));
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(m.x + m.w / 2, m.y + m.h / 2, 14 + (t - 3.6) * 80, 30 + (t - 3.6) * 90, 0, 0, TAU);
    ctx.stroke();
  }
  // the glass's sheen over it
  ctx.fillStyle = rgba('#ffffff', 0.3);
  ctx.fillRect(m.x + 3, m.y + 6, 2.4, m.h - 12);
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  for (let i = MILLS.length - 1; i >= 0; i--) {
    belt(ctx, MILLS[i], t);
    runner(ctx, P, i, t);
  }
  ctx.drawImage(P.hoods, 0, 90);
  readouts(ctx, t);
  consoleLive(ctx, P, t);
}

const STILL_T = 3.4;

export const OVERDRIVE_CARD: CardSceneSpec = {
  id: 'overdrive',
  frame: 'window',
  motion: 'moving',
  focus: { x: 282, y: 160, r: 130 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'console', draw: (ctx) => console_(ctx) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fbfbff', 0.03, { warm: '#ffd8a0', cool: '#6a8ac8', a: 0.14 }),
  shade: cardVignette({ frame: 'window' }, 0.26, '#0a0c10', 0.5),
};

registerCardScene(OVERDRIVE_CARD, (k) => {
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
