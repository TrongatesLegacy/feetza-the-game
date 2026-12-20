// Gold Rain's card (Epic: a window, always moving): the busker (the Epic gate, GR2). A subway platform late in the
// evening, looking down its length: cream tiles with a green band running away on the left, a line of strip lamps down
// the ceiling between green girders, riveted columns along the platform's edge, the track bed with its rails running
// into the tunnel mouth at the far end, where a train's headlight glows; posters on the far wall, a puddle on the
// platform. Tattoo Tony busks at the left, playing a keyboard laid on the floor with his toes, his case open on the
// velvet beside him. Commuters walk down the platform towards us, and as each passes, gold rains down on it out of the
// dark: the coins ping off its toes (it flinches) and bounce away into Tony's case.
//
// Far to near: the station (one picture, ray-cast pixel by pixel: walls, floor, ceiling, track bed, the far end lit
// by its lamps, the puddle's wet shine), its columns and lamps, the keyboard, the case: painted once. Live: the
// commuters, Tony and his keys, the coins, the notes, the headlight, a flickering tube.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, groundShadow, lightPool } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { coin, twinkle } from '../../art/scene/treasure';
import { fbm, pose, vnoise } from '../../art/style/kit';
import { type Ctx, hashStr, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('goldrain');

const W = 560;
const H = 300;
const LOOP = 6;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (x: number) => x * x * (3 - 2 * x);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// ——— the station's geometry (eye at the origin, a unit its height over the floor) ———

/** The focal length (px a unit at depth 1), the vanishing point. */
const F = 182;
const VX = 290;
const HZ = 118;
/** The left wall, the platform's edge, the far wall over the tracks, the ceiling, the track bed's drop, the far end. */
const UL = -1.3;
const EDGE = 0.9;
const UR = 2.5;
const CEIL = 1.5;
const DROP = 0.6;
const ZE = 16;
/** The strip lamps down the ceiling: across at LU, from each z for LLEN. */
const LU = -0.22;
const LZ = [0.6, 3.0, 5.4, 7.8, 10.2, 12.6];
const LLEN = 1.3;
/** The columns along the edge. */
const COL_U = 0.76;
const COL_Z = [1.55, 3.4, 5.25, 7.1, 8.95, 10.8, 12.65];

const sx = (u: number, z: number) => VX + (u * F) / z;
const sy = (y: number, z: number) => HZ - (y * F) / z;

/** The puddle on the platform (in u, z): a soft blob of wet. */
const PUD = { u: 0.42, z: 1.6, ru: 0.38, rz: 0.4 };
const wetAt = (u: number, z: number) => {
  const d = Math.hypot((u - PUD.u) / PUD.ru, (z - PUD.z) / PUD.rz);
  const edge = 1 + (fbm(u * 5, z * 3, 3, 7) - 0.5) * 0.7;
  return sat((edge - d) * 6);
};

// ——— the station, ray-cast ———

type V3 = [number, number, number];
const TILE = { cream: [222, 210, 182] as V3, grout: [150, 140, 120] as V3, green: [38, 92, 70] as V3, maroon: [118, 40, 34] as V3, dado: [120, 92, 62] as V3 };

/** A tiled wall's colour at (a, y): a along the wall, y up it. `fw` the pixel's footprint (units). */
function wallTile(a: number, y: number, fw: number, seed: number): V3 {
  // the band: maroon pinstripes round a green mosaic, at about eye height
  if (y > 0.02 && y < 0.2) {
    if (y < 0.04 || y > 0.18) return TILE.maroon;
    const mi = Math.floor(a / 0.035);
    const mj = Math.floor(y / 0.035);
    const v = vnoise(mi * 1.7, mj * 2.3, seed) * 0.35;
    const gx = Math.abs(((a / 0.035) % 1) - 0.5) * 2;
    const g = sat((gx - (1 - (fw / 0.035) * 1.5 - 0.12)) * 6);
    const col: V3 = [TILE.green[0] * (0.8 + v), TILE.green[1] * (0.85 + v), TILE.green[2] * (0.85 + v)];
    return mixV(col, [30, 40, 34], g * 0.5);
  }
  // a dado of brown tiles along the floor
  const dado = y < -0.72;
  const th = 0.075;
  const tw = 0.15;
  const row = Math.floor(y / th);
  const off = row % 2 ? tw / 2 : 0;
  const ta = (a + off) / tw;
  const ty = y / th;
  const ci = Math.floor(ta);
  const fx = ta - ci;
  const fy = ty - row;
  // the grout lines, softened as they fall under a pixel
  const lw = 0.08;
  const sa = fw / tw;
  const sb = fw / th;
  const gx = sat((lw - Math.min(fx, 1 - fx)) / Math.max(0.02, sa) + 0.5);
  const gy = sat((lw - Math.min(fy, 1 - fy)) / Math.max(0.02, sb) + 0.5);
  const grout = Math.max(gx, gy) * sat(1 - Math.max(sa, sb) * 0.9);
  const v = vnoise(ci * 3.1, row * 5.7, seed) - 0.5;
  const base = dado ? TILE.dado : TILE.cream;
  // the glaze: each tile a touch lighter up its face (its pillow), a crazed tile here and there
  const pillow = (0.5 - Math.abs(fy - 0.5)) * 0.12 + (0.5 - Math.abs(fx - 0.5)) * 0.06;
  const k = 1 + v * 0.14 + pillow;
  const col: V3 = [base[0] * k, base[1] * k, base[2] * k];
  return mixV(col, dado ? [70, 54, 40] : TILE.grout, grout);
}

function mixV(a: V3, b: V3, t: number): V3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

interface Hit {
  kind: 'floor' | 'bed' | 'ceil' | 'wallL' | 'wallR' | 'end' | 'tunnel' | 'exit';
  u: number;
  y: number;
  z: number;
  n: V3;
}

/** What a ray (dx, dy) through the picture meets first. */
function cast(dx: number, dy: number): Hit {
  let best: Hit | null = null;
  let bz = ZE;
  const take = (h: Hit) => {
    if (h.z > 0.05 && h.z < bz) {
      bz = h.z;
      best = h;
    }
  };
  if (dy > 0) {
    const z = 1 / dy;
    const u = dx * z;
    if (u >= UL && u <= EDGE) take({ kind: 'floor', u, y: -1, z, n: [0, 1, 0] });
    const zb = (1 + DROP) / dy;
    const ub = dx * zb;
    if (ub > EDGE && ub <= UR) take({ kind: 'bed', u: ub, y: -1 - DROP, z: zb, n: [0, 1, 0] });
  }
  if (dy < 0) {
    const z = CEIL / -dy;
    const u = dx * z;
    if (u >= UL && u <= UR) take({ kind: 'ceil', u, y: CEIL, z, n: [0, -1, 0] });
  }
  if (dx < 0) {
    const z = UL / dx;
    const y = -dy * z;
    if (y >= -1 && y <= CEIL) take({ kind: 'wallL', u: UL, y, z, n: [1, 0, 0] });
  }
  if (dx > 0) {
    const z = UR / dx;
    const y = -dy * z;
    if (y >= -1 - DROP && y <= CEIL) take({ kind: 'wallR', u: UR, y, z, n: [-1, 0, 0] });
  }
  if (best) return best;
  // the far end: the tunnel's mouth over the tracks, the way out at the platform's end
  const u = dx * ZE;
  const y = -dy * ZE;
  const tc = (EDGE + 0.1 + UR - 0.1) / 2;
  const tr = (UR - EDGE - 0.2) / 2;
  const top = -0.35 + Math.sqrt(Math.max(0, 1 - ((u - tc) / tr) ** 2)) * 0.6;
  if (u > EDGE + 0.1 && u < UR - 0.1 && y < top) return { kind: 'tunnel', u, y, z: ZE, n: [0, 0, -1] };
  if (u > -0.95 && u < -0.35 && y < -0.05 && y > -1) return { kind: 'exit', u, y, z: ZE, n: [0, 0, -1] };
  return { kind: 'end', u, y, z: ZE, n: [0, 0, -1] };
}

/** The base colour at a hit, before the light. */
function albedo(h: Hit, fw: number): V3 {
  switch (h.kind) {
    case 'wallL':
      return wallTile(h.z, h.y, fw, 3);
    case 'wallR':
      return wallTile(h.z, h.y, fw, 5);
    case 'end':
      return wallTile(h.u, h.y, fw, 9);
    case 'ceil': {
      // painted steel: a girder across every 1.2, the panels between darker, soot towards the tunnel
      const g = h.z / 1.2;
      const f = g - Math.floor(g);
      const girder = f < 0.1;
      const soot = sat((h.u - 0.6) / 1.6) * 0.35;
      const n = fbm(h.u * 3, h.z * 1.2, 3, 11) - 0.5;
      const base: V3 = girder ? [62, 96, 80] : [40, 48, 44];
      const k = (1 + n * 0.3) * (1 - soot);
      return [base[0] * k, base[1] * k, base[2] * k];
    }
    case 'floor': {
      // concrete slabs, their joints, the yellow strip and the white coping along the edge, grime, gum
      const su = h.u / 0.45;
      const sz = h.z / 0.45;
      const fu = su - Math.floor(su);
      const fz = sz - Math.floor(sz);
      const s = fw / 0.45;
      const j = Math.max(sat((0.025 - Math.min(fu, 1 - fu)) / Math.max(0.01, s) + 0.5), sat((0.025 - Math.min(fz, 1 - fz)) / Math.max(0.01, s) + 0.5)) * sat(1 - s * 1.2);
      const n = fbm(h.u * 4, h.z * 4, 4, 21);
      const slab = vnoise(Math.floor(su) * 2.3, Math.floor(sz) * 4.1, 5) - 0.5;
      let col: V3 = [92 + n * 40 + slab * 14, 86 + n * 36 + slab * 12, 80 + n * 30 + slab * 10];
      col = mixV(col, [52, 46, 42], j * 0.8);
      if (h.u > EDGE - 0.16 && h.u < EDGE - 0.05) {
        // the yellow strip, its raised dots
        const du = ((h.u - (EDGE - 0.16)) / 0.11) * 3;
        const dz = h.z / 0.04;
        const dd = Math.hypot(du - Math.floor(du) - 0.5, dz - Math.floor(dz) - 0.5);
        const dot = sat((0.3 - dd) / Math.max(0.05, fw / 0.04) + 0.5) * sat(1 - fw * 12);
        col = mixV([226, 176, 40], [250, 210, 90], dot * 0.6);
      } else if (h.u >= EDGE - 0.05) col = [196, 188, 170];
      // gum spots and a worn path down the middle
      const gum = sat((vnoise(h.u * 22, h.z * 22, 13) - 0.86) * 12) * sat(1 - fw * 20);
      col = mixV(col, [40, 36, 34], gum * 0.7);
      const worn = Math.exp(-(((h.u - 0.2) / 0.5) ** 2)) * 0.12;
      return [col[0] * (1 + worn), col[1] * (1 + worn), col[2] * (1 + worn)];
    }
    case 'bed': {
      // ballast, sleepers, two rails and the third rail's cover
      const n = fbm(h.u * 14, h.z * 6, 3, 31);
      let col: V3 = [44 + n * 34, 40 + n * 30, 36 + n * 26];
      const sl = h.z / 0.42;
      const fs = sl - Math.floor(sl);
      if (h.u > 1.12 && h.u < 2.15 && fs < 0.32) col = mixV([64, 46, 32], col, sat(fw * 8));
      for (const ru of [1.35, 1.92]) {
        const d = Math.abs(h.u - ru);
        if (d < 0.04) col = d < 0.018 ? [178, 172, 168] : [70, 62, 58];
      }
      if (h.u > 2.22 && h.u < 2.36) col = [104, 84, 54];
      return col;
    }
    case 'tunnel': {
      // the mouth: black, a ring of brick round it
      return [10, 9, 10];
    }
    case 'exit':
      return [255, 210, 150];
  }
}

const LAMP_I = 0.95;

/** The light at a hit from the strip lamps (each a short line of points), and its shine off a wet floor. */
function lightAt(h: Hit): { d: number; s: number } {
  let d = 0;
  let s = 0;
  const wet = h.kind === 'floor' ? wetAt(h.u, h.z) : 0;
  const ex = h.kind === 'floor' ? 0.12 + wet * 0.88 : h.kind === 'bed' ? 0.04 : 0;
  const pl = Math.hypot(h.u, h.y, h.z);
  const vx = -h.u / pl;
  const vy = -h.y / pl;
  const vz = -h.z / pl;
  for (const z0 of LZ)
    for (let i = 0; i < 3; i++) {
      const lx = LU - h.u;
      const ly = CEIL - 0.06 - h.y;
      const lz = z0 + (i + 0.5) * (LLEN / 3) - h.z;
      const dd = lx * lx + ly * ly + lz * lz;
      const l = Math.sqrt(dd);
      const nl = (h.n[0] * lx + h.n[1] * ly + h.n[2] * lz) / l;
      if (nl <= 0) continue;
      d += (nl * LAMP_I) / 3 / (dd * 0.55 + 0.35);
      if (ex > 0) {
        // Blinn: a sharp streak on the wet, a broad sheen on dry concrete
        const hx = lx / l + vx;
        const hy = ly / l + vy;
        const hz = lz / l + vz;
        const hl = Math.hypot(hx, hy, hz);
        const nh = (h.n[0] * hx + h.n[1] * hy + h.n[2] * hz) / hl;
        const pw = wet > 0.5 ? 260 : 40;
        s += (nh ** pw * ex * (wet > 0.5 ? 3.2 : 0.5)) / (dd * 0.2 + 0.6);
      }
    }
  return { d, s };
}

/** The air down the platform: warm, dusty, thickening towards the far end. */
const AIR: V3 = [86, 74, 62];

function stationPx(x: number, y: number): V3 {
  const dx = (x - VX) / F;
  const dy = (y - HZ) / F;
  const h = cast(dx, dy);
  const fw = h.z / F;
  const a = albedo(h, fw);
  if (h.kind === 'exit') {
    // the way out at the far end: warm light from the stairs
    const k = 0.75 + sat((h.y + 0.6) * 1.2) * 0.25;
    return [a[0] * k, a[1] * k, a[2] * k];
  }
  if (h.kind === 'tunnel') {
    // the headlight's glow inside the mouth
    const g = Math.exp(-(((h.u - 1.65) / 0.5) ** 2) - ((h.y + 1.05) / 0.4) ** 2) * 0.6;
    return [a[0] + 255 * g, a[1] + 230 * g, a[2] + 180 * g];
  }
  const L = lightAt(h);
  const amb = 0.22;
  const k = amb + L.d * 1.15;
  // the lamps' warm white, cooler in the shade
  let col: V3 = [a[0] * k * 1.04, a[1] * k * 1.0, a[2] * k * 0.92];
  col = [col[0] + 255 * L.s, col[1] + 236 * L.s, col[2] + 200 * L.s];
  if (h.kind === 'floor') {
    // the wet: darker, and the lamps' line laid in it
    const wet = wetAt(h.u, h.z);
    col = mixV(col, [col[0] * 0.42, col[1] * 0.44, col[2] * 0.52], wet * 0.9 * (1 - sat(L.s)));
  }
  if (h.kind === 'bed') {
    // the headlight's shine along the rails towards the tunnel
    for (const ru of [1.35, 1.92]) {
      const d = Math.abs(h.u - ru);
      if (d < 0.018) {
        const g = sat((h.z - 3) / 13) ** 1.5 * 0.8;
        col = [col[0] + 255 * g, col[1] + 230 * g, col[2] + 190 * g];
      }
    }
    // the bed sits in the platform's shadow near the edge
    const sh = sat(1 - (h.u - EDGE) / 0.35) * 0.45;
    col = [col[0] * (1 - sh), col[1] * (1 - sh), col[2] * (1 - sh)];
  }
  // occlusion where surfaces meet: the floor along the wall, the wall along the floor, the corners of the ceiling
  let ao = 0;
  if (h.kind === 'floor') ao = Math.exp(-(h.u - UL) / 0.08) * 0.5;
  if (h.kind === 'wallL') ao = Math.exp(-(h.y + 1) / 0.08) * 0.45 + Math.exp(-(CEIL - h.y) / 0.12) * 0.4;
  if (h.kind === 'wallR') ao = Math.exp(-(h.y + 1 + DROP) / 0.1) * 0.5 + Math.exp(-(CEIL - h.y) / 0.12) * 0.4;
  if (h.kind === 'ceil') ao = Math.exp(-(h.u - UL) / 0.15) * 0.4 + Math.exp(-(UR - h.u) / 0.15) * 0.4;
  col = [col[0] * (1 - ao), col[1] * (1 - ao), col[2] * (1 - ao)];
  // the air
  const air = sat((h.z - 1.5) / 16) ** 0.9 * 0.7;
  return mixV(col, AIR, air);
}

function station(ctx: Ctx): void {
  const k = Math.hypot(ctx.getTransform().a, ctx.getTransform().b) || 1;
  const PW = Math.round(W * k);
  const PH = Math.round(H * k);
  const [c, cx] = makeCanvas(PW, PH);
  const img = cx.createImageData(PW, PH);
  // two samples a pixel each way where the picture is fine (the far end, the tiles), one elsewhere
  for (let j = 0; j < PH; j++)
    for (let i = 0; i < PW; i++) {
      const x = (i + 0.5) / k;
      const y = (j + 0.5) / k;
      const far = Math.abs(y - HZ) < 60;
      let r = 0;
      let g = 0;
      let b = 0;
      const n = far ? 2 : 1;
      for (let a = 0; a < n; a++)
        for (let bb = 0; bb < n; bb++) {
          const p = stationPx((i + (a + 0.5) / n) / k, (j + (bb + 0.5) / n) / k);
          r += p[0];
          g += p[1];
          b += p[2];
        }
      const q = (j * PW + i) * 4;
      const m = n * n;
      img.data[q] = r / m;
      img.data[q + 1] = g / m;
      img.data[q + 2] = b / m;
      img.data[q + 3] = 255;
      void x;
    }
  cx.putImageData(img, 0, 0);
  ctx.drawImage(c, 0, 0, W, H);
}

// ——— what stands in it ———

/** A strip lamp: its housing and tube along the ceiling, the glow round it. */
function lamps(ctx: Ctx): void {
  for (const z0 of [...LZ].reverse()) {
    const z1 = z0 + LLEN;
    const y0 = sy(CEIL - 0.04, z0);
    const y1 = sy(CEIL - 0.04, z1);
    const yb0 = sy(CEIL - 0.1, z0);
    const yb1 = sy(CEIL - 0.1, z1);
    const xa0 = sx(LU - 0.06, z0);
    const xb0 = sx(LU + 0.06, z0);
    const xa1 = sx(LU - 0.06, z1);
    const xb1 = sx(LU + 0.06, z1);
    if (y0 < -40) continue;
    // the housing's underside, the tube in it
    ctx.fillStyle = '#3a3c36';
    ctx.beginPath();
    ctx.moveTo(xa0, yb0);
    ctx.lineTo(xb0, yb0);
    ctx.lineTo(xb1, yb1);
    ctx.lineTo(xa1, yb1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff8e4';
    ctx.beginPath();
    ctx.moveTo(sx(LU - 0.03, z0), sy(CEIL - 0.1, z0) + 1);
    ctx.lineTo(sx(LU + 0.03, z0), sy(CEIL - 0.1, z0) + 1);
    ctx.lineTo(sx(LU + 0.03, z1), sy(CEIL - 0.1, z1) + 0.5);
    ctx.lineTo(sx(LU - 0.03, z1), sy(CEIL - 0.1, z1) + 0.5);
    ctx.closePath();
    ctx.fill();
    // its drop rods
    ctx.strokeStyle = '#2a2c28';
    ctx.lineWidth = Math.max(0.6, 2 / z0);
    for (const zz of [z0 + 0.15, z1 - 0.15]) {
      ctx.beginPath();
      ctx.moveTo(sx(LU, zz), sy(CEIL, zz));
      ctx.lineTo(sx(LU, zz), sy(CEIL - 0.04, zz));
      ctx.stroke();
    }
    const mx = sx(LU, z0 + LLEN / 2);
    const my = sy(CEIL - 0.1, z0 + LLEN / 2);
    lightPool(ctx, mx, my + 6 / z0, 90 / z0 + 10, 30 / z0 + 4, '#fff0d0', 0.35, 'lighter');
    void y0;
    void y1;
  }
}

/** The columns along the edge: riveted steel, painted green, lit on the side towards the lamps. */
function columns(ctx: Ctx): void {
  for (const z of [...COL_Z].reverse()) {
    const x = sx(COL_U, z);
    const hw = (0.055 * F) / z;
    const top = sy(CEIL, z);
    const bot = sy(-1, z);
    groundShadow(ctx, x + hw * 0.6, bot, hw * 2.4, hw * 0.5, 0.45, '#1a1410');
    const g = ctx.createLinearGradient(x - hw, 0, x + hw, 0);
    g.addColorStop(0, '#9ac0a8');
    g.addColorStop(0.25, '#4e7a62');
    g.addColorStop(0.6, '#2e4c3c');
    g.addColorStop(1, '#16241c');
    ctx.fillStyle = g;
    ctx.fillRect(x - hw, top, hw * 2, bot - top);
    // its flanges: a lit edge, a dark one
    ctx.fillStyle = rgba('#d8f0e0', 0.5);
    ctx.fillRect(x - hw, top, Math.max(0.6, hw * 0.18), bot - top);
    ctx.fillStyle = rgba('#0a120c', 0.6);
    ctx.fillRect(x + hw * 0.82, top, Math.max(0.6, hw * 0.18), bot - top);
    // rivets down it
    if (z < 6) {
      ctx.fillStyle = rgba('#c8e0d0', 0.55);
      for (let yy = top + 8; yy < bot - 8; yy += 18 / z) {
        ctx.beginPath();
        ctx.arc(x - hw * 0.55, yy, Math.max(0.5, 1.1 / z), 0, TAU);
        ctx.arc(x + hw * 0.1, yy, Math.max(0.5, 1.1 / z), 0, TAU);
        ctx.fill();
      }
    }
    // a capital where it meets the girder, a plinth at its foot
    ctx.fillStyle = '#2a4034';
    ctx.fillRect(x - hw * 1.5, bot - (0.12 * F) / z, hw * 3, (0.12 * F) / z);
    ctx.fillStyle = rgba('#b8d8c4', 0.4);
    ctx.fillRect(x - hw * 1.5, bot - (0.12 * F) / z, hw * 3, Math.max(0.6, 0.012 * F / z));
  }
}

/** The station's name, hung over the platform from the ceiling on two rods. */
function sign(ctx: Ctx): void {
  const z = 2.4;
  const x0 = sx(-0.72, z);
  const x1 = sx(0.12, z);
  const y0 = sy(1.04, z);
  const y1 = sy(0.76, z);
  ctx.strokeStyle = '#1e201c';
  ctx.lineWidth = 1.4;
  for (const xx of [x0 + 8, x1 - 8]) {
    ctx.beginPath();
    ctx.moveTo(xx, sy(CEIL, z));
    ctx.lineTo(xx, y0);
    ctx.stroke();
  }
  ctx.fillStyle = '#141614';
  ctx.beginPath();
  ctx.roundRect(x0, y0, x1 - x0, y1 - y0, 2);
  ctx.fill();
  ctx.strokeStyle = '#d8d0b8';
  ctx.lineWidth = 1;
  ctx.strokeRect(x0 + 2, y0 + 2, x1 - x0 - 4, y1 - y0 - 4);
  ctx.fillStyle = '#f4ecd4';
  ctx.font = `700 ${Math.round((y1 - y0) * 0.56)}px Fredoka, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FEETZA ST', (x0 + x1) / 2, (y0 + y1) / 2 + 1);
  // the lamps' light along its top edge
  ctx.fillStyle = rgba('#fff4d8', 0.35);
  ctx.fillRect(x0 + 1, y0, x1 - x0 - 2, 1.2);
  // a green line roundel beside it
  const rx = x1 - 10;
  const ry = (y0 + y1) / 2;
  void rx;
  void ry;
}

/** A poster on the far wall over the tracks: an advert painted flat, laid on the wall in perspective slice by slice. */
function poster(ctx: Ctx, z0: number, z1: number, y0: number, y1: number, art: HTMLCanvasElement): void {
  const n = 40;
  for (let i = 0; i < n; i++) {
    const za = lerp(z0, z1, i / n);
    const zb = lerp(z0, z1, (i + 1) / n);
    const xa = sx(UR, za);
    const xb = sx(UR, zb);
    const ya = sy(y1, za);
    const yb = sy(y0, za);
    ctx.drawImage(art, (1 - (i + 1) / n) * art.width, 0, art.width / n + 0.5, art.height, Math.min(xa, xb), ya, Math.abs(xb - xa) + 0.4, yb - ya);
  }
}

/** The line's map: cream, coloured lines snaking across with their stops, a key in the corner. */
function routeMap(): HTMLCanvasElement {
  const [c, x] = makeCanvas(120, 80);
  x.fillStyle = '#1e1a16';
  x.fillRect(0, 0, 120, 80);
  x.fillStyle = '#efe6d0';
  x.fillRect(4, 4, 112, 72);
  x.lineCap = 'round';
  x.lineJoin = 'round';
  const lines: [string, [number, number][]][] = [
    ['#2a8a4a', [[10, 20], [40, 20], [55, 35], [90, 35], [110, 50]]],
    ['#d8402a', [[10, 60], [35, 60], [50, 45], [80, 45], [100, 25]]],
    ['#e8a820', [[30, 10], [30, 40], [60, 70]]],
    ['#2a5ab8', [[70, 10], [70, 60], [110, 66]]],
  ];
  for (const [col, pts] of lines) {
    x.strokeStyle = col;
    x.lineWidth = 3.2;
    x.beginPath();
    for (const [i, [px, py]] of pts.entries()) {
      if (i) x.lineTo(px, py);
      else x.moveTo(px, py);
    }
    x.stroke();
    x.fillStyle = '#ffffff';
    x.strokeStyle = '#1a1a1a';
    x.lineWidth = 1;
    for (const [px, py] of pts) {
      x.beginPath();
      x.arc(px, py, 2.4, 0, TAU);
      x.fill();
      x.stroke();
    }
  }
  x.fillStyle = '#1a1a1a';
  x.font = '700 8px Fredoka, sans-serif';
  x.fillText('FEETZA LINES', 64, 76);
  return c;
}

/** A gig poster: blue, a keyboard and stars. */
function gigAd(): HTMLCanvasElement {
  const [c, x] = makeCanvas(90, 80);
  x.fillStyle = '#1e1a16';
  x.fillRect(0, 0, 90, 80);
  const g = x.createLinearGradient(0, 0, 0, 80);
  g.addColorStop(0, '#2a5ab8');
  g.addColorStop(1, '#1a2a6a');
  x.fillStyle = g;
  x.fillRect(4, 4, 82, 72);
  x.fillStyle = '#f4e080';
  for (let i = 0; i < 6; i++) {
    x.beginPath();
    x.arc(14 + i * 12, 16 + (i % 2) * 6, 2.4, 0, TAU);
    x.fill();
  }
  x.fillStyle = '#f8f4ec';
  x.fillRect(12, 46, 66, 18);
  x.fillStyle = '#141414';
  for (let i = 0; i < 6; i++) x.fillRect(19 + i * 10, 46, 5, 10);
  x.fillStyle = '#f8f4ec';
  x.font = '700 12px Fredoka, sans-serif';
  x.fillText('LIVE', 30, 38);
  return c;
}

// ——— the busker's corner ———

/** Tony: where he stands, how big. His keyboard on the floor in front of him, his open case to his right. */
const TONY = { id: 'tony', u: -0.86, z: 1.36, w: 0.66 };
const tonyX = sx(TONY.u, TONY.z);
const tonyY = sy(-1, TONY.z);
const tonyW = (TONY.w * F) / TONY.z;
const KEYS = { u0: -1.26, u1: -0.42, z0: 1.2, z1: 1.5, n: 16 };
/** The guitar case: across the floor (u0 its body's end, u1 its head's), centred at depth zc, d deep. */
const CASE = { u0: -0.62, u1: 0.4, zc: 1.92, d: 0.5 };

/** The floor point (u, z) on screen. */
const fp = (u: number, z: number): [number, number] => [sx(u, z), sy(-1, z)];

function quad(ctx: Ctx, a: [number, number], b: [number, number], c: [number, number], d: [number, number]): void {
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.lineTo(c[0], c[1]);
  ctx.lineTo(d[0], d[1]);
  ctx.closePath();
}

/** The keyboard on the floor: its body, white keys and black, a little panel of knobs at the back. `lit` the key
 *  pressed (−1 none) and how far. */
function keyboard(ctx: Ctx, lit = -1, press = 0): void {
  const { u0, u1, z0, z1, n } = KEYS;
  const th = 0.05;
  // its shadow, its body's front face (towards us) and top
  groundShadow(ctx, (sx(u0, z0) + sx(u1, z0)) / 2 + 4, sy(-1, z0) + 1, (sx(u1, z0) - sx(u0, z0)) * 0.6, 4, 0.6, '#100c08');
  ctx.fillStyle = '#18181a';
  quad(ctx, [sx(u0, z0), sy(-1 + th, z0)], [sx(u1, z0), sy(-1 + th, z0)], [sx(u1, z0), sy(-1, z0)], [sx(u0, z0), sy(-1, z0)]);
  ctx.fill();
  ctx.fillStyle = '#26272a';
  quad(ctx, [sx(u0, z0), sy(-1 + th, z0)], [sx(u1, z0), sy(-1 + th, z0)], [sx(u1, z1), sy(-1 + th, z1)], [sx(u0, z1), sy(-1 + th, z1)]);
  ctx.fill();
  const ky = -1 + th + 0.005;
  const kz0 = z0 + 0.012;
  const kz1 = z0 + (z1 - z0) * 0.7;
  for (let i = 0; i < n; i++) {
    const a = lerp(u0 + 0.02, u1 - 0.02, i / n);
    const b = lerp(u0 + 0.02, u1 - 0.02, (i + 1) / n) - 0.004;
    const down = i === lit ? press : 0;
    const col = down > 0 ? mix('#f4f0e6', '#ffd860', down) : i % 2 ? '#ece6da' : '#f6f2ea';
    ctx.fillStyle = col;
    quad(ctx, [sx(a, kz0), sy(ky - down * 0.012, kz0)], [sx(b, kz0), sy(ky - down * 0.012, kz0)], [sx(b, kz1), sy(ky, kz1)], [sx(a, kz1), sy(ky, kz1)]);
    ctx.fill();
    ctx.strokeStyle = rgba('#5a544a', 0.8);
    ctx.lineWidth = 0.6;
    ctx.stroke();
    // the key's front lip, catching the lamps
    ctx.fillStyle = rgba('#ffffff', 0.5);
    ctx.fillRect(sx(a, kz0), sy(ky, kz0) - 0.6, sx(b, kz0) - sx(a, kz0), 0.8);
  }
  // the black keys, at the back of the whites
  const pat = [1, 1, 0, 1, 1, 1, 0];
  for (let i = 0; i < n - 1; i++) {
    if (!pat[i % 7]) continue;
    const m = lerp(u0 + 0.02, u1 - 0.02, (i + 1) / n);
    const hw = ((u1 - u0) / n) * 0.3;
    const bz0 = kz0 + (kz1 - kz0) * 0.45;
    ctx.fillStyle = '#121214';
    quad(ctx, [sx(m - hw, bz0), sy(ky + 0.012, bz0)], [sx(m + hw, bz0), sy(ky + 0.012, bz0)], [sx(m + hw, kz1), sy(ky + 0.012, kz1)], [sx(m - hw, kz1), sy(ky + 0.012, kz1)]);
    ctx.fill();
    ctx.fillStyle = rgba('#8a8a90', 0.6);
    ctx.fillRect(sx(m - hw, bz0), sy(ky + 0.012, bz0) - 0.4, sx(m + hw, bz0) - sx(m - hw, bz0), 0.7);
  }
  // the panel at the back: a red light and two knobs
  const pz = (kz1 + z1) / 2;
  ctx.fillStyle = '#ff3a2a';
  ctx.beginPath();
  ctx.arc(sx(u1 - 0.06, pz), sy(ky, pz), 1.1, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#8a8a8e';
  for (const uu of [u0 + 0.06, u0 + 0.12]) {
    ctx.beginPath();
    ctx.ellipse(sx(uu, pz), sy(ky, pz), 2, 1, 0, 0, TAU);
    ctx.fill();
  }
}

/** A guitar case's half-width along its length (a: 0 the body's end, 1 the headstock's): the lower bout, the waist,
 *  the upper bout, the neck, the head. */
function caseHalf(a: number): number {
  const ell = (c: number, r: number, h: number) => (Math.abs(a - c) < r ? h * Math.sqrt(1 - ((a - c) / r) ** 2) : 0);
  // the lower bout, the upper bout (a waist where they meet), the neck, the head
  const body = Math.max(ell(0.19, 0.19, 1), ell(0.46, 0.15, 0.8));
  const neck = a > 0.5 && a < 0.9 ? 0.3 : 0;
  const head = a >= 0.88 ? ell(0.94, 0.06, 0.42) + 0.12 : 0;
  return Math.max(0.06, body, neck, head);
}

/** The case's outline on the floor (its rim at height y) or its lid standing up at its back (`lid`): points along
 *  each side. */
function casePts(lid: boolean, y: number, inset = 0): [number, number][] {
  const { u0, u1, zc, d } = CASE;
  const n = 48;
  const top: [number, number][] = [];
  const bot: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = i / n;
    const u = lerp(u0, u1, a);
    const hw = Math.max(0.02, caseHalf(a) * (d / 2) - inset);
    if (lid) {
      // standing up behind the body, hinged along its back: the same shape upright, facing us
      const zb = zc + d / 2;
      const yc = y + d / 2;
      top.push([sx(u, zb), sy(yc + hw, zb)]);
      bot.push([sx(u, zb), sy(yc - hw, zb)]);
    } else {
      top.push([sx(u, zc + hw), sy(y, zc + hw)]);
      bot.push([sx(u, zc - hw), sy(y, zc - hw)]);
    }
  }
  return [...top, ...bot.reverse()];
}

function poly(ctx: Ctx, pts: [number, number][]): void {
  ctx.beginPath();
  for (const [i, [x, y]] of pts.entries()) {
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
}

/** The open guitar case on the floor: black, stitched, its lid propped up behind it, plum velvet inside, coins. */
function openCase(ctx: Ctx, r: R): void {
  const { u0, u1, zc, d } = CASE;
  const th = 0.08;
  const [mx, my] = fp((u0 + u1) / 2, zc);
  groundShadow(ctx, mx + 8, my + 3, (sx(u1, zc) - sx(u0, zc)) * 0.6, 8, 0.65, '#0c0806');
  // the lid's shadow on the floor behind it
  groundShadow(ctx, mx + 4, sy(-1, zc + d / 2) - 1, (sx(u1, zc) - sx(u0, zc)) * 0.5, 4, 0.55, '#0c0806');
  // the lid: its black shell's edge, the velvet lining facing us, a soft light down it from the lamps
  poly(ctx, casePts(true, -1 + th));
  ctx.fillStyle = '#121012';
  ctx.fill();
  const lin = casePts(true, -1 + th, 0.022);
  poly(ctx, lin);
  const ly0 = Math.min(...lin.map((p) => p[1]));
  const ly1 = Math.max(...lin.map((p) => p[1]));
  const lg = ctx.createLinearGradient(0, ly0, 0, ly1);
  lg.addColorStop(0, '#b05ad0');
  lg.addColorStop(0.45, '#7a3098');
  lg.addColorStop(1, '#3a1050');
  ctx.fillStyle = lg;
  ctx.fill();
  // the lining's quilting and the pocket at the neck
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = rgba('#200828', 0.35);
  ctx.lineWidth = 0.7;
  for (let i = 0; i < 14; i++) {
    const x = lerp(sx(u0, zc + d / 2), sx(u1, zc + d / 2), i / 14);
    ctx.beginPath();
    ctx.moveTo(x - 8, ly0);
    ctx.lineTo(x + 8, ly1);
    ctx.moveTo(x + 8, ly0);
    ctx.lineTo(x - 8, ly1);
    ctx.stroke();
  }
  ctx.fillStyle = rgba('#ffd8ff', 0.16);
  ctx.fillRect(sx(u0, zc), ly0, sx(u1, zc) - sx(u0, zc), (ly1 - ly0) * 0.3);
  ctx.restore();
  // the body: the shell's side towards us, its rim, the velvet well
  poly(ctx, casePts(false, -1));
  ctx.fillStyle = '#0e0c0e';
  ctx.fill();
  poly(ctx, casePts(false, -1 + th));
  ctx.fillStyle = '#1c1a1e';
  ctx.fill();
  ctx.strokeStyle = rgba('#d8c8a8', 0.55);
  ctx.lineWidth = 0.8;
  ctx.setLineDash([2, 2]);
  poly(ctx, casePts(false, -1 + th, 0.01));
  ctx.stroke();
  ctx.setLineDash([]);
  const well = casePts(false, -1 + th, 0.026);
  poly(ctx, well);
  const wy0 = Math.min(...well.map((p) => p[1]));
  const wy1 = Math.max(...well.map((p) => p[1]));
  const vg = ctx.createLinearGradient(0, wy0, 0, wy1);
  vg.addColorStop(0, '#3a1050');
  vg.addColorStop(1, '#7a3298');
  ctx.fillStyle = vg;
  ctx.fill();
  // the coins in it: heaped in the lower bout, the top ones catching the lamps
  ctx.save();
  poly(ctx, well);
  ctx.clip();
  // (a mound of gold first, so the gaps between the coins read as more gold under them)
  const [hx0, hy0] = fp(lerp(u0, u1, 0.22), zc);
  const hgr = ctx.createRadialGradient(hx0, hy0 - 6, 2, hx0, hy0 - 4, 34);
  hgr.addColorStop(0, rgba('#ffd860', 0.9));
  hgr.addColorStop(0.6, rgba('#c88a10', 0.7));
  hgr.addColorStop(1, rgba('#7a4a08', 0));
  ctx.fillStyle = hgr;
  ctx.beginPath();
  ctx.ellipse(hx0, hy0 - 3, 36, 11, 0, 0, TAU);
  ctx.fill();
  for (let i = 0; i < 70; i++) {
    const a = 0.04 + r() ** 1.3 * 0.55;
    const hw = caseHalf(a) * (d / 2) * 0.8;
    const u = lerp(u0, u1, a);
    const z = zc + (r() - 0.5) * 2 * hw;
    const heap = Math.max(0, 1 - Math.abs(a - 0.22) * 3) * 0.07 * (1 - Math.abs(z - zc) / (d / 2));
    coin(ctx, sx(u, z), sy(-1 + th + heap, z), 5.2, { turn: 1.0 + r() * 0.3, rot: (r() - 0.5) * 0.6, glint: r() < 0.35 ? 1 : 0.3 });
  }
  ctx.restore();
  // its latches and handle on the side towards us
  ctx.fillStyle = '#c8b070';
  for (const a of [0.12, 0.4, 0.75]) {
    const z = zc - caseHalf(a) * (d / 2);
    ctx.fillRect(sx(lerp(u0, u1, a), z) - 2, sy(-1 + th * 0.6, z) - 1.2, 4, 2.4);
  }
  // the lamps' line along the lid's top edge
  ctx.strokeStyle = rgba('#fff0e0', 0.5);
  ctx.lineWidth = 1;
  ctx.beginPath();
  const lidPts = casePts(true, -1 + th);
  for (let i = 0; i <= 48; i++) {
    const [x, y] = lidPts[i];
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.stroke();
}

/** Odds and ends on the platform: a paper cup, a newspaper, a bin by a column. */
function litter(ctx: Ctx): void {
  // a newspaper, splayed on the floor
  ctx.save();
  const [nx, ny] = fp(0.62, 1.25);
  ctx.translate(nx, ny);
  ctx.scale(1, 0.32);
  ctx.rotate(0.4);
  ctx.fillStyle = '#c8c0ae';
  ctx.fillRect(-16, -12, 32, 24);
  ctx.fillStyle = rgba('#5a544a', 0.6);
  for (let i = 0; i < 5; i++) ctx.fillRect(-13, -9 + i * 4.5, 26, 1.4);
  ctx.restore();
  // a paper cup on its side
  const [cx, cy] = fp(0.05, 1.75);
  ctx.save();
  ctx.translate(cx, cy - 2);
  ctx.rotate(-0.25);
  ctx.fillStyle = '#e8e0d0';
  ctx.beginPath();
  ctx.moveTo(-5, -3);
  ctx.lineTo(5, -2);
  ctx.lineTo(5, 2);
  ctx.lineTo(-5, 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b8281a';
  ctx.fillRect(-1, -2.5, 2.4, 5);
  ctx.restore();
  // a bin beside the second column
  const bz = COL_Z[1] - 0.25;
  const bx = sx(COL_U - 0.18, bz);
  const by = sy(-1, bz);
  const bw = (0.13 * F) / bz;
  const bh = (0.32 * F) / bz;
  groundShadow(ctx, bx + 2, by, bw * 0.9, 2, 0.5, '#100c08');
  const g = ctx.createLinearGradient(bx - bw / 2, 0, bx + bw / 2, 0);
  g.addColorStop(0, '#6a7068');
  g.addColorStop(0.4, '#3a403a');
  g.addColorStop(1, '#1a1e1a');
  ctx.fillStyle = g;
  ctx.fillRect(bx - bw / 2, by - bh, bw, bh);
  ctx.fillStyle = '#121412';
  ctx.beginPath();
  ctx.ellipse(bx, by - bh, bw / 2, bw * 0.16, 0, 0, TAU);
  ctx.fill();
}

function world(ctx: Ctx, r: R): void {
  station(ctx);
  poster(ctx, 2.7, 3.7, -0.55, 0.35, routeMap());
  poster(ctx, 4.6, 5.5, -0.55, 0.35, gigAd());
  lamps(ctx);
  sign(ctx);
  columns(ctx);
  litter(ctx);
  // the headlight's haze out of the tunnel mouth
  const [tx, ty] = [sx(1.65, ZE), sy(-1.05, ZE)];
  lightPool(ctx, tx, ty, 40, 18, '#fff0c8', 0.35, 'lighter');
  // the busker's corner
  lightPool(ctx, tonyX + 20, tonyY - 10, 120, 50, '#ffe8c0', 0.12, 'lighter');
  keyboard(ctx);
  void r;
}

// ——— the parts ———

/** The lamps on the feet: overhead and a little ahead, warm white; the shade a cool grey; the floor's bounce. */
const LAMPLIGHT: FootLight = {
  key: { from: [-0.45, -0.9], lit: '#fff6e6', shade: '#4a4458' },
  wash: '#fff4e4',
  bounce: { col: '#c8a880', a: 0.22, h: 0.3 },
  rims: [{ from: [0.4, -0.9], col: '#fff0d0', a: 0.55, w: 2 }],
};

/** The commuters' light: the same lamps, softer (a foot going by close under them was lit too hot for its toes to
 *  read): a warmer, dimmer lit side, a deeper shade, the rim kept. */
const WALKLIGHT: FootLight = {
  ...LAMPLIGHT,
  key: { from: [-0.45, -0.9], lit: '#f4dcc4', shade: '#3e3850' },
  wash: '#f2e2d2',
};

/** The commuters: who, when each sets off down the platform (s). */
const WALKERS = [
  { id: 'bob', start: 0 },
  { id: 'dad', start: 2 },
  { id: 'clara', start: 4 },
];
/** They're painted at their biggest (going by us) and drawn smaller far off. */
const WALK_W = 120;
/** Each commuter's lane across the platform. */
const LANE = 0.36;

interface Parts {
  tony: [LitFoot, LitFoot];
  tonyCol: HTMLCanvasElement;
  walkers: LitFoot[];
  walkerCols: HTMLCanvasElement[];
  /** The case, painted once: drawn between the commuters behind it and those in front. */
  case: { c: HTMLCanvasElement; x: number; y: number };
  coins: HTMLCanvasElement[];
}

/** A coin turning over as it falls: frames of its spin. */
function coinFrames(): HTMLCanvasElement[] {
  const out: HTMLCanvasElement[] = [];
  for (const turn of [0.2, 0.6, 1.0, 1.35, 1.5, 1.35, 1.0, 0.6]) {
    const [c, x] = makeCanvas(22, 22);
    coin(x, 11, 10, 8, { turn, rot: Math.PI / 2, glint: 1 });
    out.push(c);
  }
  return out;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const a = legTop(yield* litFootSteps(TONY.id, pose({ curl: 0.1, wiggle: [0.3, -0.2, 0.3, -0.2, 0.35] }), tonyW, { leg: 40, light: LAMPLIGHT }));
  yield;
  const b = legTop(yield* litFootSteps(TONY.id, pose({ curl: 0.25, wiggle: [-0.2, 0.35, -0.2, 0.35, -0.3] }), tonyW, { leg: 40, light: LAMPLIGHT }));
  yield;
  const tonyCol = roundLeg(legColumn(a, { col: '#1a1612', a: 0.3 }, 64));
  yield;
  const walkers: LitFoot[] = [];
  const walkerCols: HTMLCanvasElement[] = [];
  for (const f of WALKERS) {
    const lf = legTop(yield* litFootSteps(f.id, pose({ curl: 0.15, wiggle: [0.1, -0.1, 0.1, -0.1, 0.1] }), WALK_W, { leg: 60, light: WALKLIGHT }));
    walkers.push(lf);
    yield;
    // (its leg going up into the dark under the ceiling)
    walkerCols.push(roundLeg(legColumn(lf, { col: '#0e0c0a', a: 0.6 }, 64)));
    yield;
  }
  const box = { x: Math.floor(sx(CASE.u0, CASE.zc) - 16), y: Math.floor(sy(-1 + CASE.d + 0.12, CASE.zc + CASE.d / 2) - 4), w: 0, h: 0 };
  box.w = Math.ceil(sx(CASE.u1, CASE.zc) + 24 - box.x);
  box.h = Math.ceil(sy(-1, CASE.zc - CASE.d / 2) + 12 - box.y);
  const [cc, cx] = makeCanvas(box.w, box.h);
  cx.translate(-box.x, -box.y);
  openCase(cx, rng(hashStr('goldrain:case')));
  return (partsC.v = { tony: [a, b], tonyCol, walkers, walkerCols, case: { c: cc, x: box.x, y: box.y }, coins: coinFrames() });
}
/** A leg's column rounded: the lamps' light down its left side, its right falling into shade. */
function roundLeg(c: HTMLCanvasElement): HTMLCanvasElement {
  const x = c.getContext('2d')!;
  const a = c.width * 0.3;
  const b = c.width * 0.7;
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(a, 0, b, 0);
  g.addColorStop(0, rgba('#fff4e0', 0.5));
  g.addColorStop(0.12, rgba('#fff4e0', 0.18));
  g.addColorStop(0.4, rgba('#000000', 0));
  g.addColorStop(0.8, rgba('#0a0808', 0.35));
  g.addColorStop(1, rgba('#0a0808', 0.6));
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-over';
  return c;
}

function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— live ———

/** A commuter `u` (0…1) of the way down the platform: its depth (far to going by us), its place. */
function walkerAt(u: number): { z: number; x: number; y: number; w: number; hop: number } {
  // (down the platform, easing up as the gold comes down on it, then on past us)
  const iz = u < 0.55 ? 0.1 + 0.5 * (u / 0.55) ** 1.5 : u < 0.78 ? 0.6 + 0.87 * (u - 0.55) : 0.8 + 0.87 * (u - 0.78) + 27 * (u - 0.78) ** 2;
  const z = 1 / iz;
  // a step a third of a second, smaller far off
  const hop = Math.abs(Math.sin(u * LOOP * Math.PI * 1.6)) * 0.05;
  return { z, x: sx(LANE + u ** 4 + 20 * Math.max(0, u - 0.75) ** 2, z), y: sy(-1, z), w: (0.6 * F) / z, hop };
}
/** When the gold comes down on a commuter (s after it sets off), and how long the coins take to fall. */
const SHOWER = 0.6 * LOOP;
const FALL = 0.6;
/** The coins in a shower: when each lands on the foot (s after SHOWER), where on it, where it bounces to in the case. */
const DROPS = Array.from({ length: 14 }, (_, i) => ({
  dt: i * 0.055 + hash(i + 3) * 0.06,
  hx: (hash(i + 11) - 0.5) * 0.7,
  cu: lerp(CASE.u0 + 0.06, CASE.u0 + 0.5, hash(i + 21)),
  cz: CASE.zc + (hash(i + 31) - 0.5) * CASE.d * 0.5,
  fly: 1.2 + hash(i + 41) * 0.4,
}));

const local = (t: number, start: number) => (((t - start) % LOOP) + LOOP) % LOOP;

function drawWalker(ctx: Ctx, P: Parts, i: number, t: number): void {
  const s = local(t, WALKERS[i].start);
  const u = s / LOOP;
  const st = walkerAt(u);
  // the flinch when the coins hit
  const d = s - SHOWER;
  const fl = d > 0 && d < 0.7 ? Math.sin((d / 0.7) * Math.PI) * (1 - (d / 0.7) * 0.4) : 0;
  const shake = d > 0 && d < 0.7 ? Math.sin(d * 46) * 0.07 * (1 - d / 0.7) : 0;
  // (coming out of the dark at the far end)
  ctx.globalAlpha = sat(u / 0.08);
  groundShadow(ctx, st.x + st.w * 0.08, st.y, st.w * 0.48, Math.max(1, st.w * 0.06), 0.55, '#100c08');
  const stance = { tilt: shake - fl * 0.08, sx: 1 + fl * 0.12, sy: 1 - fl * 0.16, lift: ((st.hop + fl * 0.06) * F * 220) / (st.z * st.w) };
  // its leg on up out of the picture, then the foot
  drawLegColumn(ctx, P.walkers[i], P.walkerCols[i], stance, st.x, st.y, st.w, st.y + 40, WALK_W);
  drawLitFoot(ctx, P.walkers[i], stance, st.x, st.y, st.w, WALK_W);
  ctx.globalAlpha = 1;
}

/** The gold coming down on each commuter and bouncing off it into the case; the coins that landed, glinting. */
function coins(ctx: Ctx, P: Parts, t: number): void {
  for (const wk of WALKERS) {
    const s = local(t, wk.start);
    for (const [j, c] of DROPS.entries()) {
      const hitT = SHOWER + c.dt;
      // (its time from the hit, wrapped: the last coins of a shower are still settling as the commuter sets off again)
      const d = ((((s - hitT + FALL) % LOOP) + LOOP) % LOOP) - FALL;
      // (16 frames a second, 96 a loop: whole turns; a tenth of a frame on, so none changes at the loop point and the
      // still's coins, 0.8 of the way through a frame, show the frames they did)
      const spin = P.coins[Math.floor((((t * 16 + j * 3 + 0.1) % 8) + 8) % 8)];
      if (d < -FALL) continue;
      const wh = walkerAt(hitT / LOOP);
      // where it hits: the top of the foot, a little either side
      const hx = wh.x + c.hx * wh.w * 0.8;
      const hy = wh.y - wh.w * 0.42;
      const r = Math.max(9, 17 / Math.sqrt(wh.z));
      if (d < 0) {
        // falling: out of the dark above, a short streak of light behind it
        const k = 1 + d / FALL;
        const y = lerp(-20, hy, k * k);
        const x = hx + (1 - k) * 6;
        ctx.strokeStyle = rgba('#ffe890', 0.28);
        ctx.lineWidth = r * 0.35;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y - 16 - 10 * k);
        ctx.lineTo(x, y - r);
        ctx.stroke();
        glowFast(ctx, x, y, r * 1.2, '#ffd860', 0.08);
        ctx.drawImage(spin, x - r, y - r, r * 2, r * 2);
        continue;
      }
      if (d < 0.12) {
        // the ping: a flash and a little star where it struck
        const k = d / 0.12;
        glowFast(ctx, hx, hy, 9, '#fff2c0', 0.35 * (1 - k));
        twinkle(ctx, hx, hy, 10 * (1 - k * 0.5), 1 - k, 0.3);
      }
      const [cx, cy] = fp(c.cu, c.cz);
      const ty = cy - 0.08 * F / c.cz;
      if (d < c.fly) {
        // the bounce: up and over into the case
        const k = d / c.fly;
        const x = lerp(hx, cx, k * (0.8 + 0.2 * k));
        const y = lerp(hy, ty, k) - Math.sin(k * Math.PI) * (80 + j * 9);
        const rr = lerp(r, 5.5, k * k);
        glowFast(ctx, x, y, rr * 1.5, '#ffd860', 0.16 * (1 - k));
        ctx.drawImage(spin, x - rr, y - rr, rr * 2, rr * 2);
        continue;
      }
      // landed: settled in the velvet, a glint, then gone into the heap
      const e = d - c.fly;
      const fade = 1 - sat((e - 1.2) / 0.5);
      if (fade <= 0) continue;
      ctx.globalAlpha = fade;
      const bounce = e < 0.2 ? Math.sin((e / 0.2) * Math.PI) * 3 : 0;
      if (e < 0.4) glowFast(ctx, cx, ty, 16, '#ffd860', 0.5 * (1 - e / 0.4));
      coin(ctx, cx, ty - bounce, 5, { turn: 1.05, rot: (hash(j) - 0.5) * 0.5, glint: 1 });
      if (e < 0.5) twinkle(ctx, cx - 2, ty - 2, 7 * (1 - e * 2), 1 - e * 2, 0.4);
      ctx.globalAlpha = 1;
    }
  }
}

/** Tony's tune: which key his big toe is on, a note every half second. */
const TUNE = [3, 5, 7, 5, 8, 7, 5, 3, 4, 5, 7, 10];
const BEAT = LOOP / TUNE.length;

function tony(ctx: Ctx, P: Parts, t: number): { key: number; press: number } {
  // (the beat is off the loop point by a quarter, so his toes' change of pose never falls on it)
  const tb = local(t, BEAT / 2);
  const b = Math.floor(tb / BEAT) % TUNE.length;
  const k = (tb % BEAT) / BEAT;
  // he leans to each key and taps: down hard, up slow
  const press = k < 0.15 ? k / 0.15 : 1 - sat((k - 0.15) / 0.6);
  const key = TUNE[b];
  const prev = TUNE[(b + TUNE.length - 1) % TUNE.length];
  const kx = (i: number) => lerp(sx(KEYS.u0, TONY.z), sx(KEYS.u1, TONY.z), (i + 0.5) / KEYS.n);
  // (his big toe is on his left, the picture's right: he shifts so it's over the key)
  const toe = tonyW * 0.28;
  const x = lerp(kx(prev), kx(key), ease(sat(k * 4))) - toe;
  const lift = (1 - press) * 4 + Math.sin(t * w(TAU * 2)) * 0;
  const st = { tilt: (key - prev) * 0.008 * Math.sin(sat(k * 2) * Math.PI), sx: 1, sy: 1 - press * 0.04, lift: (lift * 220) / tonyW };
  groundShadow(ctx, x + 6, tonyY, tonyW * 0.5, 5, 0.5, '#100c08');
  drawLegColumn(ctx, P.tony[0], P.tonyCol, st, x, tonyY, tonyW, tonyY + 20);
  drawLitFoot(ctx, P.tony[b % 2], st, x, tonyY, tonyW);
  return { key, press };
}

/** A note: a filled head, a stem, a flag. */
function note(ctx: Ctx, x: number, y: number, s: number, a: number, rot: number, dbl: boolean): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = a;
  ctx.fillStyle = '#fff2c8';
  ctx.strokeStyle = '#fff2c8';
  ctx.lineWidth = s * 0.16;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.36, s * 0.26, -0.4, 0, TAU);
  if (dbl) ctx.ellipse(s * 0.9, -s * 0.2, s * 0.36, s * 0.26, -0.4, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(s * 0.32, -s * 0.05);
  ctx.lineTo(s * 0.32, -s * 1.2);
  if (dbl) {
    ctx.moveTo(s * 1.22, -s * 0.25);
    ctx.lineTo(s * 1.22, -s * 1.4);
    ctx.stroke();
    ctx.lineWidth = s * 0.26;
    ctx.beginPath();
    ctx.moveTo(s * 0.32, -s * 1.2);
    ctx.lineTo(s * 1.22, -s * 1.4);
  } else ctx.quadraticCurveTo(s * 0.9, -s * 0.9, s * 0.7, -s * 0.45);
  ctx.stroke();
  ctx.restore();
}

function notes(ctx: Ctx, t: number): void {
  for (let i = 0; i < TUNE.length; i++) {
    const d = local(t, i * BEAT + BEAT / 2);
    if (d > 1.6) continue;
    const k = d / 1.6;
    const kx = lerp(sx(KEYS.u0, TONY.z), sx(KEYS.u1, TONY.z), (TUNE[i] + 0.5) / KEYS.n);
    const x = kx + 10 + d * 22 + Math.sin(d * 5 + i) * 5;
    const y = tonyY - 30 - d * 46;
    note(ctx, x, y, 12 + k * 4, Math.sin(k * Math.PI) * 0.85, Math.sin(d * 3 + i) * 0.3, i % 3 === 1);
  }
}

/** The pressed key's light (the keyboard is in the world; the key's lit top and glow go over it). */
function keyLight(ctx: Ctx, key: number, press: number): void {
  if (press <= 0.02) return;
  const a = lerp(KEYS.u0 + 0.02, KEYS.u1 - 0.02, key / KEYS.n);
  const b = lerp(KEYS.u0 + 0.02, KEYS.u1 - 0.02, (key + 1) / KEYS.n);
  const z0 = KEYS.z0 + 0.012;
  const ky = -1 + 0.055;
  ctx.fillStyle = rgba('#ffd860', 0.75 * press);
  const z1 = KEYS.z0 + (KEYS.z1 - KEYS.z0) * 0.7;
  quad(ctx, [sx(a, z0), sy(ky, z0)], [sx(b, z0), sy(ky, z0)], [sx(b, z1), sy(ky, z1)], [sx(a, z1), sy(ky, z1)]);
  ctx.fill();
  glowFast(ctx, (sx(a, z0) + sx(b, z0)) / 2, sy(ky, z0), 14, '#ffe080', 0.5 * press);
}

/** The headlight in the tunnel, breathing; a tube along the ceiling that flickers now and then. */
function lights(ctx: Ctx, t: number): void {
  const p = 0.75 + 0.25 * Math.sin(t * w(TAU / 3));
  const [tx, ty] = [sx(1.5, ZE), sy(-1.05, ZE)];
  glowFast(ctx, tx, ty, 16, '#fff4d8', 0.7 * p);
  glowFast(ctx, tx + 4, ty, 16, '#fff4d8', 0.7 * p);
  glowFast(ctx, tx + 2, ty, 4, '#ffffff', 1);
  glowFast(ctx, tx + 6, ty, 4, '#ffffff', 1);
  // the fourth tube stutters twice a loop
  const f = (t % 3) / 3;
  if (f > 0.62 && f < 0.7 && Math.sin(t * 90) > 0) {
    const z = LZ[2] + LLEN / 2;
    ctx.fillStyle = rgba('#20201c', 0.75);
    ctx.fillRect(sx(LU - 0.05, LZ[2]), sy(CEIL - 0.1, LZ[2]) - 1, sx(LU + 0.05, LZ[2]) - sx(LU - 0.05, LZ[2]), sy(CEIL - 0.1, LZ[2] + LLEN) - sy(CEIL - 0.1, LZ[2]) + 3);
    void z;
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  lights(ctx, t);
  // the commuters, far ones first
  const order = WALKERS.map((wk, i) => ({ i, z: walkerAt(local(t, wk.start) / LOOP).z })).sort((a, b) => b.z - a.z);
  const near: number[] = [];
  for (const { i, z } of order) {
    if (z < CASE.zc) near.push(i);
    else drawWalker(ctx, P, i, t);
  }
  ctx.drawImage(P.case.c, P.case.x, P.case.y);
  const k = tony(ctx, P, t);
  keyLight(ctx, k.key, k.press);
  notes(ctx, t);
  for (const i of near) drawWalker(ctx, P, i, t);
  // (the gold over everything: it bounces off the toes towards us and over into the case)
  coins(ctx, P, t);
}

const STILL_T = SHOWER + 0.45;

export const GOLDRAIN_CARD: CardSceneSpec = {
  id: 'goldrain',
  frame: 'window',
  motion: 'moving',
  focus: { x: 250, y: 200, r: 110 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff2e0', 0.04, { warm: '#ffcf8a', cool: '#4a6a8a', a: 0.16 }),
  shade: cardVignette({ frame: 'window' }, 0.32, '#0a0806', 0.5),
};

registerCardScene(GOLDRAIN_CARD, (k) => {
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
