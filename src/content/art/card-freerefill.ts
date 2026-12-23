// Free Refill's card (Rare: a still and one idle beat; the gate's RF1, the die, with the pilot's re-check: no thrower,
// the die its own light; painted in Rare batch 9, 2026-12-15). The card gives a free reroll each shop, so the die rolls
// again: a big wooden die tumbles down an old-town stepped lane at night, mid-bounce on a worn step's nose, its pips
// glowing warm from inside as if the roll had been refilled, a blur of the tumble it came down in behind it. No foot.
// Every few seconds it bounces again: it hops, turns, its pips flare and its blur trails it.
//
// Lit with the kit's lighting pass (keyLight): the die is the one light, its pips amber-gold (there is no lantern to
// outshine it); the lane's stone steps and the house walls fall away from it into a navy night, a moon over the arch at
// the top the cool fill. The die is traced pixel by pixel as a solid: a rounded cube of oak, its grain running along
// it (end grain on two faces), its bevelled edges glowing as the light inside leaks through the thin wood, its pips
// sunk and burning. The steps and walls are shaded pixel by pixel too: worn limestone treads and risers in blocks, the
// noses rounded and bright, the treads dished, grit and lichen, the plaster walls lit by the die.
//
// Far to near: the night and the moon over an arch at the lane's top, the walls, the steps, the die's light on them,
// its tumble blur (all still); the die (a sprite). Live: the bounce (the die), its pips' flare and its blur (top).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast, lightPool } from '../../art/scene/kit';
import { RARE_BUDGET, type RareAmbient, bump, flash, rareLive, spring } from '../../art/scene/rare';
import { twinkle } from '../../art/scene/treasure';
import { pxPerUnit } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;

/** The die: its centre on screen, its half-size and the rounding of its edges (card units), and how it is turned. */
const DIE = { x: 312, y: 153, a: 78, r: 16, yaw: 0.62, pitch: -0.5, roll: 0.3 };
/** The step whose nose the die is bouncing on. */
const LANDING = 1;
/** The lane's vanishing point (the steps climb away to it) and its edges at the frame's foot. */
const VP = { x: 292, y: -60 };
const LANE = { l: 36, r: 548 };
/** The steps' noses (screen y), near to far. */
const NOSES = [286, 254, 222, 196, 175, 158, 144, 132, 122, 113, 106];
/** The arch over the lane's top: below it the steps, above and through it the night. */
const ARCH = { y: 100, top: 52 };
/** The moon over the arch: the cool fill. */
const MOON = { x: 218, y: 34, r: 11 };

/** The one light: the die's glowing pips, amber-gold. */
const L = keyLight({ x: DIE.x, y: DIE.y + 10, col: '#ffa83a', reach: 250, dark: '#05060f', fill: '#283262', hot: '#fff3d0', rimCol: '#ffd890' });

// ——— noise ———

function hash(i: number, j: number): number {
  let n = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x: number, y: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(i, j);
  const b = hash(i + 1, j);
  const c = hash(i, j + 1);
  const d = hash(i + 1, j + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
const fbm = (x: number, y: number): number => vnoise(x, y) * 0.5 + vnoise(x * 2.03 + 5, y * 2.03 + 1) * 0.3 + vnoise(x * 4.1 + 3, y * 4.1 + 7) * 0.2;
const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number): number => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const hex = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** The die's light reaching a point on screen: warm, falling off from the die's heart. */
function dieLight(x: number, y: number, reach = 150): number {
  const d = Math.hypot(x - DIE.x, (y - DIE.y) * 1.15);
  return 1 / (1 + (d / reach) ** 2);
}

// ——— the die ———

type V3 = [number, number, number];
/** The die's turn as a matrix (local → view; view: x right, y down, z away from us). */
function turn(yaw: number, pitch: number, roll: number): number[] {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  // R = Rz(roll) · Rx(pitch) · Ry(yaw)
  const ry = [cy, 0, sy, 0, 1, 0, -sy, 0, cy];
  const rx = [1, 0, 0, 0, cp, -sp, 0, sp, cp];
  const rz = [cr, -sr, 0, sr, cr, 0, 0, 0, 1];
  const mul = (a: number[], b: number[]) => {
    const o = new Array<number>(9);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
    return o;
  };
  return mul(rz, mul(rx, ry));
}

/** The pips on each face: the face's normal axis and sign, and the pips' places on it (in −1…1 of the face). Opposite
 *  faces add to seven. */
const O = 0.5;
const PIPS: Record<string, [number, number][]> = {
  1: [[0, 0]],
  2: [[-O, -O], [O, O]],
  3: [[-O, -O], [0, 0], [O, O]],
  4: [[-O, -O], [O, -O], [-O, O], [O, O]],
  5: [[-O, -O], [O, -O], [0, 0], [-O, O], [O, O]],
  6: [[-O, -O], [O, -O], [-O, 0], [O, 0], [-O, O], [O, O]],
};
/** Which number each face carries: [axis, sign] → pips (−y is up in the die's own frame). */
function faceOf(axis: number, sign: number): number {
  if (axis === 1) return sign < 0 ? 5 : 2;
  if (axis === 0) return sign > 0 ? 3 : 4;
  return sign < 0 ? 6 : 1;
}

/**
 * The die traced pixel by pixel into a canvas `side` units square centred on it, at `k` texels a unit: a rounded cube of
 * oak, turned `rot`. Its light: the pips burning amber-gold in their sunk dishes and spilling onto the wood round them;
 * the bevelled edges glowing where the light inside comes through the thin wood; the moon's cool light from the upper
 * left with a varnish highlight; the steps' warm bounce on its underside; a warm fresnel rim. `glow` (0…1+) scales the
 * light inside (the beat's flare is drawn over it instead, so the sprite stays the still).
 */
function traceDie(side: number, k: number, rot = turn(DIE.yaw, DIE.pitch, DIE.roll), ss = 2): HTMLCanvasElement {
  const n = Math.ceil(side * k);
  const [out, og] = makeCanvas(n, n);
  const img = og.createImageData(n, n);
  const d = img.data;
  const A = DIE.a;
  const R = DIE.r;
  const C = A - R;
  // the view → local turn is the transpose
  const T = [rot[0], rot[3], rot[6], rot[1], rot[4], rot[7], rot[2], rot[5], rot[8]];
  const toLocal = (v: V3): V3 => [T[0] * v[0] + T[1] * v[1] + T[2] * v[2], T[3] * v[0] + T[4] * v[1] + T[5] * v[2], T[6] * v[0] + T[7] * v[1] + T[8] * v[2]];
  const toView = (v: V3): V3 => [rot[0] * v[0] + rot[1] * v[1] + rot[2] * v[2], rot[3] * v[0] + rot[4] * v[1] + rot[5] * v[2], rot[6] * v[0] + rot[7] * v[1] + rot[8] * v[2]];
  const dir = toLocal([0, 0, 1]);
  const sdf = (x: number, y: number, z: number): number => {
    const qx = Math.abs(x) - C;
    const qy = Math.abs(y) - C;
    const qz = Math.abs(z) - C;
    const ox = Math.max(qx, 0);
    const oy = Math.max(qy, 0);
    const oz = Math.max(qz, 0);
    return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0) - R;
  };
  // lights, in view space: the moon from the upper left and a little in front; the view; the bounce from below
  const moonV: V3 = [-0.55, -0.62, -0.56];
  const half: V3 = (() => {
    const h: V3 = [moonV[0], moonV[1], moonV[2] - 1];
    const l = Math.hypot(...h);
    return [h[0] / l, h[1] / l, h[2] / l];
  })();
  const pipR = A * 0.17;
  const oak: [V3, V3] = [hex('#d9a05c'), hex('#8c5528')];
  const cool = hex('#8ea6ec');
  const warm = hex('#ffa43a');
  const half2 = side / 2;
  const sub = 1 / ss;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      let ar = 0;
      let ag = 0;
      let ab = 0;
      let aa = 0;
      for (let sj = 0; sj < ss; sj++) {
        for (let si = 0; si < ss; si++) {
          const vx = (i + (si + 0.5) * sub) / k - half2;
          const vy = (j + (sj + 0.5) * sub) / k - half2;
          if (vx * vx + vy * vy > (A * 1.8) ** 2) continue;
          let p = toLocal([vx, vy, -A * 2]);
          let t = 0;
          let hit = false;
          for (let s = 0; s < 48; s++) {
            const dd = sdf(p[0] + dir[0] * t, p[1] + dir[1] * t, p[2] + dir[2] * t);
            if (dd < 0.05) {
              hit = true;
              break;
            }
            t += dd;
            if (t > A * 4) break;
          }
          if (!hit) continue;
          p = [p[0] + dir[0] * t, p[1] + dir[1] * t, p[2] + dir[2] * t];
          // the normal: from the rounded box's core to the point
          const qx = Math.max(-C, Math.min(C, p[0]));
          const qy = Math.max(-C, Math.min(C, p[1]));
          const qz = Math.max(-C, Math.min(C, p[2]));
          let nl: V3 = [p[0] - qx, p[1] - qy, p[2] - qz];
          const nlen = Math.hypot(...nl) || 1;
          nl = [nl[0] / nlen, nl[1] / nlen, nl[2] / nlen];
          const nv = toView(nl);
          // the face it is on (if on a flat face) and how far into the bevel
          const ax = Math.abs(nl[0]) > Math.abs(nl[1]) ? (Math.abs(nl[0]) > Math.abs(nl[2]) ? 0 : 2) : Math.abs(nl[1]) > Math.abs(nl[2]) ? 1 : 2;
          const flat = Math.abs(nl[ax]);
          const bevel = 1 - smooth(0.82, 0.995, flat);
          // the wood: oak, its grain running along the die's x, the rings round an axis well off the die (so they cross
          // the faces as broad arcs and stripes)
          const ry = p[1] + 210;
          const rz = p[2] - 160;
          const rho = Math.sqrt(ry * ry + rz * rz);
          const wob = fbm(p[0] * 0.012 + 3, rho * 0.02) * 9 + fbm(p[1] * 0.05, p[2] * 0.05) * 2;
          const ring = (rho + wob) * 0.16;
          const rf = ring - Math.floor(ring);
          const late = smooth(0.55, 0.8, rf) * (1 - smooth(0.85, 1, rf));
          const fibre = vnoise(p[0] * 0.07 + ax * 9, rho * 1.3) * 0.5 + vnoise(p[0] * 0.02, rho * 4) * 0.5;
          const tone = sat(0.18 + late * 0.62 + (fibre - 0.5) * 0.35);
          let br = oak[0][0] + (oak[1][0] - oak[0][0]) * tone;
          let bg = oak[0][1] + (oak[1][1] - oak[0][1]) * tone;
          let bb = oak[0][2] + (oak[1][2] - oak[0][2]) * tone;
          // the pips: sunk dishes burning from inside, their glow spilling onto the wood round them
          let emit = 0;
          let pipCore = -1;
          let lip = 0;
          if (flat > 0.9) {
            const sign = Math.sign(nl[ax]);
            const face = PIPS[faceOf(ax, sign)];
            const u0 = ax === 0 ? p[1] : p[0];
            const v0 = ax === 2 ? p[1] : p[2];
            for (const [pu, pv] of face) {
              const du = u0 - pu * C;
              const dv = v0 - pv * C;
              const dist = Math.hypot(du, dv);
              if (dist < pipR) {
                pipCore = dist / pipR;
                // the dish's lip: the side nearer the moon in shadow, the far side lit by the burn
                lip = (du * 0.6 + dv * 0.8) / (dist || 1);
              } else emit += Math.max(0, 1 - (dist - pipR) / (pipR * 1.6)) ** 2;
            }
          }
          // light on the wood
          const ndm = Math.max(0, nv[0] * moonV[0] + nv[1] * moonV[1] + nv[2] * moonV[2]);
          const bounce = Math.max(0, nv[1] * 0.9 - nv[2] * 0.2);
          const amb = 0.13;
          const lr = amb + ndm * 0.42 * (cool[0] / 255) + bounce * 0.48 * (warm[0] / 255) + emit * 0.75 + bevel * 0.45;
          const lg = amb + ndm * 0.42 * (cool[1] / 255) + bounce * 0.48 * (warm[1] / 255) + emit * 0.55 + bevel * 0.28;
          const lb = amb + ndm * 0.42 * (cool[2] / 255) + bounce * 0.48 * (warm[2] / 255) + emit * 0.22 + bevel * 0.1;
          br *= lr;
          bg *= lg;
          bb *= lb;
          // the varnish: the moon's highlight, broken by the grain; a warm fresnel rim from the glow round it
          const ndh = Math.max(0, nv[0] * half[0] + nv[1] * half[1] + nv[2] * half[2]);
          const spec = ndh ** 90 * (0.35 + fibre * 0.4) * 255;
          const fres = (1 - Math.abs(nv[2])) ** 3;
          // the moon's cool rim on the edges turned to it, the warm one on the rest
          const toMoon = sat((nv[0] * moonV[0] + nv[1] * moonV[1]) / 0.6);
          br += spec * 0.85 + fres * (90 * (1 - toMoon) + 70 * toMoon);
          bg += spec * 0.92 + fres * (62 * (1 - toMoon) + 100 * toMoon);
          bb += spec + fres * (26 * (1 - toMoon) + 170 * toMoon);
          // the night sky's cool rim along the top edges of the faces turned away from the moon
          // (the top edges and the right-hand edge, so the dark side keeps its silhouette against the wall)
          const sky = fres * Math.max(sat(-nv[1] * 1.4), sat(nv[0] * 1.3) * 0.8) * (1 - toMoon);
          br += sky * 60;
          bg += sky * 95;
          bb += sky * 170;
          // the light inside coming through the edges: warm, hottest along the bevel's crest
          const leak = bevel * (0.6 + 0.4 * Math.sin(bevel * Math.PI));
          br += leak * 95;
          bg += leak * 58;
          bb += leak * 18;
          if (pipCore >= 0) {
            // inside a pip: the burn, white-gold at its heart through amber to a darker dish edge, the lip catching it
            const c = pipCore;
            // the burning floor of the dish: white-yellow at its heart, through gold to amber at its wall
            const heat = 1 - smooth(0.05, 0.7, c);
            br = 255;
            bg = 165 + 90 * heat;
            bb = 60 + 170 * heat;
            // the dish's wall: dark on the near side (it faces away from the burn), lit on the far side
            if (c > 0.66) {
              const e = smooth(0.66, 0.9, c);
              const s = lip > 0 ? 1 - e * 0.45 : 1 - e * 0.85;
              br *= s;
              bg *= s * 0.85;
              bb *= s * 0.7;
            }
            // and its lip: a thin bevelled ring of wood catching the glow
            if (c > 0.9) {
              const e = smooth(0.9, 1, c) * (1 - smooth(0.97, 1, c) * 0.4);
              br += (230 - br) * e * 0.8;
              bg += (150 - bg) * e * 0.8;
              bb += (70 - bb) * e * 0.8;
            }
          }
          ar += br > 255 ? 255 : br;
          ag += bg > 255 ? 255 : bg;
          ab += bb > 255 ? 255 : bb;
          aa++;
        }
      }
      if (!aa) continue;
      const q = (j * n + i) * 4;
      d[q] = ar / aa;
      d[q + 1] = ag / aa;
      d[q + 2] = ab / aa;
      d[q + 3] = (aa / (ss * ss)) * 255;
    }
  }
  og.putImageData(img, 0, 0);
  return out;
}

/** The die's sprite box: the die as turned for the still (its projected half-extents are about 113 by 103; the hop and
 *  turn move the whole sprite, so they need no room in it). The tumble's echoes, turned further, trace in a larger one. */
const DIE_SIDE = 236;
const ECHO_SIDE = 280;
const DIE_BOX = { x: DIE.x - DIE_SIDE / 2, y: DIE.y - DIE_SIDE / 2, w: DIE_SIDE, h: DIE_SIDE };

function die(ctx: Ctx): void {
  const k = Math.min(2, pxPerUnit(ctx));
  const c = traceDie(DIE_SIDE, k);
  ctx.drawImage(c, DIE_BOX.x, DIE_BOX.y, DIE_SIDE, DIE_SIDE);
  c.width = c.height = 0;
}

// ——— the lane ———

/** The lane's edge (left or right) at screen y: the walls' feet, converging up the steps. */
function laneX(left: boolean, y: number): number {
  const t = (y - VP.y) / (H - VP.y);
  return VP.x + ((left ? LANE.l : LANE.r) - VP.x) * t;
}

/** What is at a point of the steps: 'riser' or 'tread', the step's index, how far down it (0 top … 1 bottom). */
function stepAt(y: number): { kind: 'riser' | 'tread'; i: number; f: number } | null {
  for (let i = 0; i < NOSES.length; i++) {
    const below = NOSES[i];
    const above = NOSES[i + 1] ?? ARCH.y;
    if (y >= below) {
      if (i === 0) return { kind: 'riser', i: 0, f: (y - below) / (H - below) };
      continue;
    }
    if (y < above) continue;
    // between the nose above (the upper step's) and this one: the upper step's riser, then this step's tread
    const span = below - above;
    const riser = span * 0.6;
    if (y < above + riser) return { kind: 'riser', i: i + 1, f: (y - above) / riser };
    return { kind: 'tread', i, f: (y - above - riser) / (span - riser) };
  }
  return null;
}

/**
 * The steps and the walls, pixel by pixel: worn limestone in blocks (joints running to the vanishing point), the risers
 * facing us, the treads dished where feet wear them, the noses rounded and bright, grit and lichen, damp in the corners;
 * the plaster walls either side with their stone footings; everything lit by the die (warm, falling off from it) over the
 * night's cool fill.
 */
function lane(ctx: Ctx): void {
  const k = Math.min(2, pxPerUnit(ctx));
  const y0 = ARCH.y - 6;
  const w = Math.ceil(W * k);
  const h = Math.ceil((H - y0) * k);
  const [cv, cg] = makeCanvas(w, h);
  const img = cg.createImageData(w, h);
  const d = img.data;
  const stone = hex('#a89a86');
  const plaster = hex('#8a7c78');
  const fill = hex('#4a5aa8');
  const warm = hex('#ffb460');
  for (let j = 0; j < h; j++) {
    const y = y0 + (j + 0.5) / k;
    const xl = laneX(true, y);
    const xr = laneX(false, y);
    const scale = (y - VP.y) / (H - VP.y);
    const st = stepAt(y);
    for (let i = 0; i < w; i++) {
      const x = (i + 0.5) / k;
      let r: number;
      let g: number;
      let b: number;
      let lit: number;
      let moon = 0;
      // above the top step, inside the lane: the arch and the night show through
      if (!st && x >= xl && x <= xr) continue;
      if (x < xl || x > xr || !st) {
        // a wall: plaster over a stone footing, lit by the die from across the lane
        const left = x < xl;
        const wx = left ? xl - x : x - xr;
        const n1 = fbm(x * 0.04, y * 0.04);
        const n2 = vnoise(x * 0.3, y * 0.3);
        const patch = smooth(0.55, 0.62, fbm(x * 0.015 + 7, y * 0.02 + 3));
        r = plaster[0] * (0.8 + n1 * 0.35) * (1 - patch * 0.3);
        g = plaster[1] * (0.8 + n1 * 0.35) * (1 - patch * 0.25);
        b = plaster[2] * (0.8 + n1 * 0.3) * (1 - patch * 0.15);
        // where plaster has fallen, the brick under it
        if (patch > 0.5) {
          const by = Math.floor(y / 7);
          const bx = Math.floor((wx / scale + (by % 2) * 9) / 18);
          const jy = (y / 7) % 1;
          const jx = ((wx / scale + (by % 2) * 9) / 18) % 1;
          const joint = jy < 0.14 || jx < 0.06 ? 0.45 : 1;
          const tint = 0.75 + hash(bx, by) * 0.3;
          r = 150 * tint * joint;
          g = 82 * tint * joint;
          b = 60 * tint * joint;
        }
        const grain = 0.92 + n2 * 0.16;
        r *= grain;
        g *= grain;
        b *= grain;
        // damp and grime low on the wall
        const damp = 1 - smooth(0, 60, laneTop(left, x) - y);
        r *= 1 - damp * 0.35;
        g *= 1 - damp * 0.3;
        b *= 1 - damp * 0.2;
        // the wall faces across the lane: lit by the die, more on the wall nearer it
        lit = dieLight(x, y, 115) * (0.5 + 0.5 * sat(1 - wx / 120));
        moon = 0.1;
        // the corner where the wall meets the steps, dark
        const corner = 1 - 0.55 * (1 - sat(wx / 10));
        r *= corner;
        g *= corner;
        b *= corner;
      } else {
        // the steps: limestone blocks, the joints running up the lane to its vanishing point
        const lx = (x - VP.x) / scale;
        const off = st.i * 37.3;
        const bw = 120;
        const bi = Math.floor((lx + off) / bw);
        const bf = ((lx + off) / bw) % 1;
        const bfp = bf < 0 ? bf + 1 : bf;
        const tint = 0.85 + hash(bi, st.i) * 0.25;
        const n1 = fbm(lx * 0.06 + st.i * 13, y * 0.18);
        const n2 = vnoise(lx * 0.5, y * 1.4 + st.i * 7);
        r = stone[0] * tint * (0.82 + n1 * 0.32);
        g = stone[1] * tint * (0.82 + n1 * 0.32);
        b = stone[2] * tint * (0.8 + n1 * 0.3);
        // grit, pits and lichen
        const grit = n2 > 0.82 ? 0.75 : n2 < 0.12 ? 1.12 : 1;
        r *= grit;
        g *= grit;
        b *= grit;
        const lichen = smooth(0.62, 0.75, fbm(lx * 0.03 + 40, y * 0.09 + st.i * 3)) * 0.5;
        r += (110 - r) * lichen * 0.4;
        g += (118 - g) * lichen * 0.4;
        b += (70 - b) * lichen * 0.4;
        // cracks: thin dark veins wandering through the stone
        const cr = Math.abs(fbm(lx * 0.025 + st.i * 5, y * 0.12) - 0.5);
        if (cr < 0.012) {
          const e = 1 - cr / 0.012;
          r *= 1 - e * 0.45;
          g *= 1 - e * 0.45;
          b *= 1 - e * 0.4;
        }
        // the joints between blocks: dark, a little lit along one lip
        const jw = 0.012 / Math.max(0.3, scale);
        if (bfp < jw || bfp > 1 - jw * 0.6) {
          r *= 0.4;
          g *= 0.4;
          b *= 0.42;
        } else if (bfp < jw * 2.2) {
          r *= 1.12;
          g *= 1.1;
          b *= 1.06;
        }
        if (st.kind === 'riser') {
          // a riser faces us: darker under the nose's overhang, its foot damp where it meets the tread below
          const shade = 0.6 - 0.32 * (smooth(0.05, 0.12, st.f) * (1 - smooth(0.12, 0.4, st.f))) - 0.25 * smooth(0.75, 1, st.f);
          r *= shade;
          g *= shade;
          b *= shade;
          // the nose: the top of the riser rounded over, bright
          if (st.f < 0.08) {
            const e = 1 - st.f / 0.08;
            r += 80 * e;
            g += 70 * e;
            b += 52 * e;
          }
          lit = dieLight(x, y, 125) * (y > DIE.y ? 0.75 : 0.95);
        } else {
          // a tread faces up: lit from above, worn smooth and dished along the middle of the lane, chipped at the nose
          const mid = 1 - Math.abs(x - (xl + xr) / 2) / ((xr - xl) / 2);
          const worn = smooth(0.2, 0.9, mid);
          r = r * (1 - worn * 0.15) + 18 * worn;
          g = g * (1 - worn * 0.15) + 16 * worn;
          b = b * (1 - worn * 0.15) + 14 * worn;
          const dish = Math.sin(st.f * Math.PI) * worn * 0.12;
          r *= 1 - dish;
          g *= 1 - dish;
          b *= 1 - dish;
          // the nose's rounded edge: bright, then the shadow line where it turns down
          if (st.f > 0.7) {
            const e = smooth(0.7, 0.98, st.f);
            r += 95 * e;
            g += 84 * e;
            b += 64 * e;
          }
          lit = dieLight(x, y, 125) * (y > DIE.y ? 1.6 : 1.25);
          moon = 0.22;
        }
      }
      // the night's cool fill and the die's warm light
      const fk = 0.36;
      const lr = fk * (fill[0] / 255) + lit * 1.15 * (warm[0] / 255) + moon * 0.38;
      const lg = fk * (fill[1] / 255) + lit * 1.15 * (warm[1] / 255) + moon * 0.5;
      const lb = fk * (fill[2] / 255) + lit * 1.15 * (warm[2] / 255) + moon * 0.75;
      const q = (j * w + i) * 4;
      d[q] = Math.min(255, r * lr);
      d[q + 1] = Math.min(255, g * lg);
      d[q + 2] = Math.min(255, b * lb);
      d[q + 3] = 255;
    }
  }
  cg.putImageData(img, 0, 0);
  ctx.drawImage(cv, 0, y0, W, H - y0);
}

/** Where a wall's foot meets the steps at x (for its damp line): the lane's edge, solved for y. */
function laneTop(left: boolean, x: number): number {
  const edge = left ? LANE.l : LANE.r;
  return VP.y + ((x - VP.x) / (edge - VP.x)) * (H - VP.y);
}

/** A point on a wall's plane: `t` across it (0 at the frame's edge … 1 at its far end by the arch) and `h` up it
 *  (units of height at the frame's foot). */
function onWall(left: boolean, t: number, h: number): [number, number] {
  const x = left ? t * laneX(true, ARCH.y) : W - t * (W - laneX(false, ARCH.y));
  const foot = laneTop(left, x);
  const k = (foot - VP.y) / (H - VP.y);
  return [x, foot - h * k];
}
function quad(ctx: Ctx, left: boolean, t0: number, t1: number, h0: number, h1: number): void {
  ctx.beginPath();
  ctx.moveTo(...onWall(left, t0, h0));
  ctx.lineTo(...onWall(left, t1, h0));
  ctx.lineTo(...onWall(left, t1, h1));
  ctx.lineTo(...onWall(left, t0, h1));
  ctx.closePath();
}

/** The houses' fronts along the lane: on the left a deep doorway (a plank door in a stone frame, an iron bracket over
 *  it, unlit: the die is the light) and a pot of basil on its step; on the right a shuttered window with its sill.
 *  Their near edges catch the die's light, their far ones the moon's. */
function fronts(ctx: Ctx): void {
  // the doorway on the left
  quad(ctx, true, 0.1, 0.42, 0, 200);
  ctx.fillStyle = '#4a4240';
  ctx.fill();
  quad(ctx, true, 0.15, 0.38, 0, 185);
  const dg = ctx.createLinearGradient(...onWall(true, 0.15, 90), ...onWall(true, 0.38, 90));
  dg.addColorStop(0, '#20140e');
  dg.addColorStop(1, '#3a2416');
  ctx.fillStyle = dg;
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let i = 1; i < 6; i++) {
    const t = 0.15 + (i / 6) * 0.23;
    ctx.strokeStyle = rgba('#0a0604', 0.7);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(...onWall(true, t, 0));
    ctx.lineTo(...onWall(true, t, 185));
    ctx.stroke();
  }
  // its iron studs and ring, caught by the die
  for (const [t, hh] of [[0.33, 95], [0.2, 140], [0.2, 50], [0.33, 140], [0.33, 50]] as const) {
    const [x, y] = onWall(true, t, hh);
    ctx.fillStyle = rgba('#ffb060', 0.6);
    ctx.beginPath();
    ctx.arc(x, y, 1.6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // the frame's inner edge lit by the die (it faces across the lane, towards it)
  ctx.strokeStyle = rgba('#ffb060', 0.45);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(...onWall(true, 0.38, 0));
  ctx.lineTo(...onWall(true, 0.38, 185));
  ctx.lineTo(...onWall(true, 0.15, 185));
  ctx.stroke();
  // the bracket over it
  const [bx, by] = onWall(true, 0.27, 215);
  ctx.strokeStyle = '#0c0a10';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(bx - 10, by);
  ctx.lineTo(bx + 14, by + 3);
  ctx.moveTo(bx - 10, by + 12);
  ctx.quadraticCurveTo(bx, by + 4, bx + 14, by + 3);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffb060', 0.4);
  ctx.lineWidth = 1;
  ctx.stroke();
  // the window on the right: a stone surround, green shutters closed, a sill
  quad(ctx, false, 0.08, 0.4, 120, 230);
  ctx.fillStyle = '#4a4448';
  ctx.fill();
  for (const [t0, t1] of [[0.11, 0.24], [0.24, 0.37]] as const) {
    quad(ctx, false, t0, t1, 128, 222);
    ctx.fillStyle = '#1e3a30';
    ctx.fill();
    ctx.save();
    ctx.clip();
    for (let i = 0; i < 12; i++) {
      const hh = 132 + i * 7.5;
      ctx.strokeStyle = rgba('#0a1612', 0.8);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(...onWall(false, t0, hh));
      ctx.lineTo(...onWall(false, t1, hh));
      ctx.stroke();
      ctx.strokeStyle = rgba('#ffb060', 0.25);
      ctx.beginPath();
      ctx.moveTo(...onWall(false, t0, hh + 1.6));
      ctx.lineTo(...onWall(false, t1, hh + 1.6));
      ctx.stroke();
    }
    ctx.restore();
  }
  quad(ctx, false, 0.06, 0.42, 112, 120);
  ctx.fillStyle = '#6a6062';
  ctx.fill();
  ctx.strokeStyle = rgba('#ffc070', 0.5);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(...onWall(false, 0.42, 120));
  ctx.lineTo(...onWall(false, 0.06, 120));
  ctx.stroke();
  // the basil in its terracotta pot, on the step by the door
  const px = 104;
  const py = 252;
  L.contact(ctx, px + 2, py, 20, 4, 0.8);
  ctx.beginPath();
  ctx.moveTo(px - 15, py - 26);
  ctx.lineTo(px + 15, py - 26);
  ctx.lineTo(px + 11, py);
  ctx.lineTo(px - 11, py);
  ctx.closePath();
  const pg = ctx.createLinearGradient(px - 15, 0, px + 15, 0);
  pg.addColorStop(0, '#5a2a1a');
  pg.addColorStop(0.7, '#a85a34');
  pg.addColorStop(1, '#e09050');
  ctx.fillStyle = pg;
  ctx.fill();
  ctx.fillStyle = '#c87444';
  ctx.fillRect(px - 17, py - 30, 34, 5);
  ctx.fillStyle = rgba('#ffc080', 0.6);
  ctx.fillRect(px - 17, py - 30, 34, 1.2);
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI + (i / 15) * Math.PI + (hash(i, 9) - 0.5) * 0.3;
    const rr = 10 + hash(i, 8) * 9;
    const lx = px + Math.cos(a) * rr;
    const ly = py - 32 + Math.sin(a) * rr * 0.9;
    const lit = sat((lx - px) / 18 + 0.4);
    ctx.fillStyle = mix('#14381a', '#6ab040', lit * 0.8);
    ctx.beginPath();
    ctx.ellipse(lx, ly, 6, 3.6, a + 0.6, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#ffd090', 0.45 * lit);
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
}

/** The night over the lane's top: the sky, its stars and the moon. */
function night(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, 0, 0, ARCH.y + 10);
  g.addColorStop(0, '#060a22');
  g.addColorStop(1, '#1c2856');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, ARCH.y + 10);
  for (let i = 0; i < 40; i++) {
    const x = hash(i, 3) * W;
    const y = hash(i, 4) * (ARCH.y - 10);
    ctx.fillStyle = rgba('#e8eeff', 0.3 + hash(i, 5) * 0.5);
    ctx.fillRect(x, y, 1.2, 1.2);
  }
  glowAt(ctx, MOON.x, MOON.y, 60, '#8aa4f0', 0.35);
  ctx.fillStyle = '#e8eeff';
  ctx.beginPath();
  ctx.arc(MOON.x, MOON.y, MOON.r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#b8c4e8', 0.5);
  ctx.beginPath();
  ctx.arc(MOON.x + 3, MOON.y - 2, 3, 0, TAU);
  ctx.arc(MOON.x - 4, MOON.y + 3, 2, 0, TAU);
  ctx.fill();
}

/** The arch at the lane's top and the house fronts' upper storeys: dark shapes against the sky, the arch's curve
 *  cool-rimmed by the moon. */
function arch(ctx: Ctx): void {
  const xl = laneX(true, ARCH.y);
  const xr = laneX(false, ARCH.y);
  // the house fronts above the lane's walls, up to their eaves
  ctx.fillStyle = '#121626';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, H);
  ctx.lineTo(laneX(true, H), H);
  ctx.lineTo(xl, ARCH.y);
  ctx.lineTo(xl - 6, 8);
  ctx.lineTo(xl - 40, 0);
  ctx.closePath();
  ctx.moveTo(W, 0);
  ctx.lineTo(W, H);
  ctx.lineTo(laneX(false, H), H);
  ctx.lineTo(xr, ARCH.y);
  ctx.lineTo(xr + 6, 14);
  ctx.lineTo(xr + 50, 0);
  ctx.closePath();
  ctx.fill();
  // the arch: a stone span over the lane, the night through it
  ctx.beginPath();
  ctx.rect(xl - 8, ARCH.top - 14, xr - xl + 16, ARCH.y - ARCH.top + 16);
  ctx.moveTo(xl + 2, ARCH.y + 2);
  ctx.lineTo(xl + 2, ARCH.top + 22);
  ctx.quadraticCurveTo((xl + xr) / 2, ARCH.top - 14, xr - 2, ARCH.top + 22);
  ctx.lineTo(xr - 2, ARCH.y + 2);
  ctx.closePath();
  ctx.fillStyle = '#262a3a';
  ctx.fill('evenodd');
  // the moon's cool rim along the arch's curve and the eaves
  ctx.strokeStyle = rgba('#9ab0f0', 0.55);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(xl + 2, ARCH.top + 22);
  ctx.quadraticCurveTo((xl + xr) / 2, ARCH.top - 14, xr - 2, ARCH.top + 22);
  ctx.stroke();
}

/** The die's light on the lane: a warm pool on the steps under it, the bounce up the risers, and its contact: a hard
 *  dark core where its corner strikes the nose of the step, a chip of grit flying. */
function dieOnLane(ctx: Ctx): void {
  const nose = NOSES[LANDING];
  L.pool(ctx, DIE.x, nose + 6, 150, 24, 0.45);
  lightPool(ctx, DIE.x, nose - 6, 120, 22, '#ffb860', 0.35);
  // its shadow on the tread behind it (thrown up the steps, away from us and from the moon)
  lightPool(ctx, DIE.x + 30, nose - 14, 90, 9, '#2a2440', 0.9, 'multiply');
  L.contact(ctx, DIE.x + 6, nose + 1, 48, 6, 1);
  // a puff of grit and dust kicked off the nose, lit warm by the die
  for (let i = 0; i < 14; i++) {
    const a = Math.PI + 0.15 + hash(i, 21) * (Math.PI - 0.3);
    const dd = 30 + hash(i, 22) * 70;
    const x = DIE.x + Math.cos(a) * dd * 1.3;
    const y = nose - 2 + Math.sin(a) * dd * 0.35;
    glowAt(ctx, x, y, 6 + hash(i, 23) * 10, '#ffc080', 0.14);
    ctx.fillStyle = rgba('#ffd8a0', 0.7);
    ctx.fillRect(x, y, 1.6, 1.6);
  }
}

/** The tumble it came down in: three faint, soft copies of the die up the steps behind it, turned back along its roll,
 *  and speed lines along the path it bounced down. */
function blur(ctx: Ctx): void {
  const k = Math.min(1, pxPerUnit(ctx));
  for (const [dx, dy, a, s, turnBy] of [
    [132, -84, 0.16, 0.7, -0.8],
    [86, -54, 0.22, 0.82, -0.52],
    [44, -26, 0.3, 0.92, -0.26],
  ] as const) {
    // traced at half a texel a unit, so drawn up it is already soft (no blur filter)
    const c = traceDie(ECHO_SIDE, k * 0.5, turn(DIE.yaw + turnBy, DIE.pitch + turnBy * 0.6, DIE.roll + turnBy), 1);
    ctx.save();
    ctx.globalAlpha = a;
    const sz = ECHO_SIDE * s;
    ctx.drawImage(c, DIE.x + dx - sz / 2, DIE.y + dy - sz / 2, sz, sz);
    ctx.restore();
    c.width = c.height = 0;
  }
  // the arc of its bounce: a streak of light from the upper steps down to it
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  // speed lines along its path, short and tapering towards it
  for (const [off, al] of [[-34, 0.22], [-12, 0.3], [14, 0.26], [36, 0.18]] as const) {
    const g = ctx.createLinearGradient(DIE.x + 230, DIE.y - 150, DIE.x + 80, DIE.y - 50);
    g.addColorStop(0, rgba('#ffb050', 0));
    g.addColorStop(1, rgba('#ffd090', al));
    ctx.strokeStyle = g;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(DIE.x + 230 + off * 0.5, DIE.y - 150 + off);
    ctx.quadraticCurveTo(DIE.x + 150 + off * 0.5, DIE.y - 120 + off, DIE.x + 92 + off * 0.6, DIE.y - 62 + off * 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

function world(ctx: Ctx): void {
  night(ctx);
  arch(ctx);
  lane(ctx);
  fronts(ctx);
  dieOnLane(ctx);
  blur(ctx);
  L.surround(ctx, 0.8);
  // the die's glow round it (behind it: the die is its own sprite, laid over)
  L.bloom(ctx, 0.55, 100);
}

export const FREEREFILL_CARD: CardSceneSpec = {
  id: 'freerefill',
  frame: 'window',
  motion: 'idle',
  focus: { x: 306, y: 150, r: 140 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'die', motion: 'sprite', box: DIE_BOX, draw: (ctx) => die(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.2 }),
  shade: L.shade({ w: W, h: H }, 0.5, 0.3),
};

/** The pips' places on screen in the still (for the flare): the visible faces' pips projected. */
function pipsOnScreen(): [number, number][] {
  const rot = turn(DIE.yaw, DIE.pitch, DIE.roll);
  const C = DIE.a - DIE.r;
  const out: [number, number][] = [];
  for (let ax = 0; ax < 3; ax++) {
    for (const sign of [-1, 1]) {
      const nl: V3 = [0, 0, 0];
      nl[ax] = sign;
      const nz = rot[6] * nl[0] + rot[7] * nl[1] + rot[8] * nl[2];
      if (nz > -0.2) continue;
      for (const [pu, pv] of PIPS[faceOf(ax, sign)]) {
        const p: V3 = [0, 0, 0];
        p[ax] = sign * DIE.a;
        if (ax === 0) {
          p[1] = pu * C;
          p[2] = pv * C;
        } else if (ax === 1) {
          p[0] = pu * C;
          p[2] = pv * C;
        } else {
          p[0] = pu * C;
          p[1] = pv * C;
        }
        out.push([DIE.x + rot[0] * p[0] + rot[1] * p[1] + rot[2] * p[2], DIE.y + rot[3] * p[0] + rot[4] * p[1] + rot[5] * p[2]]);
      }
    }
  }
  return out;
}

/** The die's outline in the still: the hull of its eight corners on screen (a little outside its rounded edges). */
function dieHull(): [number, number][] {
  const rot = turn(DIE.yaw, DIE.pitch, DIE.roll);
  const A = DIE.a;
  const pts: [number, number][] = [];
  for (const x of [-A, A]) for (const y of [-A, A]) for (const z of [-A, A]) pts.push([DIE.x + rot[0] * x + rot[1] * y + rot[2] * z, DIE.y + rot[3] * x + rot[4] * y + rot[5] * z]);
  // (the convex hull, by the monotone chain)
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: [number, number][]) => {
    const h: [number, number][] = [];
    for (const q of list) {
      while (h.length >= 2 && cr(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop();
      h.push(q);
    }
    h.pop();
    return h;
  };
  return [...half(pts), ...half([...pts].reverse())];
}

/** Whether (x, y) is open night sky in the still: between the house fronts, above the arch or through it. */
function inSky(x: number, y: number): boolean {
  if (y >= ARCH.y) return false;
  const xl = laneX(true, ARCH.y);
  const xr = laneX(false, ARCH.y);
  const left = y < 8 ? xl - 40 + 34 * (y / 8) : xl - 6 + (6 * (y - 8)) / (ARCH.y - 8);
  const right = y < 14 ? xr + 50 - 44 * (y / 14) : xr + 6 - (6 * (y - 14)) / (ARCH.y - 14);
  if (x < left + 2 || x > right - 2) return false;
  if (y < ARCH.top - 16) return true;
  // the arch's span: only through its opening, under the curve
  if (x < xl + 4 || x > xr - 4) return false;
  const t = (x - xl - 2) / (xr - xl - 4);
  return y > (1 - t) ** 2 * (ARCH.top + 22) + 2 * t * (1 - t) * (ARCH.top - 14) + t * t * (ARCH.top + 22) + 3;
}

/** The ambient (all loop, under the beat): the pips burning like embers, each flickering on its own over a slow swell
 *  the whole die breathes with, and its warm light on the steps swelling with it; the stars over the lane's top
 *  twinkling, a few at a time, in the open sky. */
function refillAmbient(k: CardLive): RareAmbient {
  const s = k.sprite('die');
  const pips = pipsOnScreen().map(([x, y], i) => ({ x, y, ph: hash(i, 41), f: 5 + Math.floor(hash(i, 42) * 4) }));
  const hull = dieHull();
  const stars = Array.from({ length: 40 }, (_, i) => ({ x: hash(i, 3) * W, y: hash(i, 4) * (ARCH.y - 10), b: 0.3 + hash(i, 5) * 0.5, c: 1 + (i % 3), ph: hash(i, 43) }))
    // (not the moon's, nor behind the tumble's faint copies of the die up the steps, nor its speed lines)
    .filter((st) => inSky(st.x, st.y) && Math.hypot(st.x - MOON.x, st.y - MOON.y) > MOON.r + 6 && st.x < DIE.x + 30);
  return {
    draw(ctx, p) {
      // the swell: three times a loop, the light inside the die rising and falling
      const sw = 0.5 + 0.5 * Math.sin(TAU * 3 * p);
      // its light on the steps round its foot, and the stars (both kept off the die, which stands in front of them)
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      const cr = Math.cos(s.rotation);
      const sr = Math.sin(s.rotation);
      const at = (x: number, y: number): [number, number] => [DIE.x + (x - DIE.x) * cr - (y - DIE.y) * sr + s.x, DIE.y + (x - DIE.x) * sr + (y - DIE.y) * cr + s.y];
      hull.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(...at(x, y)) : ctx.lineTo(...at(x, y))));
      ctx.closePath();
      ctx.clip('evenodd');
      for (const st of stars) {
        const a = Math.max(0, Math.sin(TAU * (st.c * p + st.ph))) ** 6;
        if (a > 0.03) twinkle(ctx, st.x + 0.6, st.y + 0.6, 3 + 3 * st.b, a * (0.5 + st.b * 0.6), 0, '#e8eeff');
      }
      ctx.translate(DIE.x, NOSES[LANDING] + 2);
      ctx.scale(1, 0.22);
      glowFast(ctx, 0, 0, 190, '#ffa83a', 0.08 + 0.22 * sw);
      ctx.restore();
      // the pips, each an ember: a flicker of its own on the swell (turned and moved with the die)
      for (const q of pips) {
        const e = 0.25 + sw * 0.3 + 0.45 * (0.5 + 0.5 * Math.sin(TAU * (q.f * p + q.ph))) * (0.7 + 0.3 * Math.sin(TAU * (13 * p + q.ph * 3)));
        const [x, y] = at(q.x, q.y);
        glowFast(ctx, x, y, 15, '#ff9a30', 0.5 * e);
        glowFast(ctx, x, y, 6.5, '#fff0c0', 0.7 * e * e);
      }
    },
  };
}

/** The beat's blur: copies of the die trailing it, each a little behind in the hop (its lag) and fainter. */
/** When in the beat (0…1) the die lands again. */
const LAND = 0.7;
const TRAIL = [
  [0.1, 0.22],
  [0.2, 0.12],
] as const;

registerCardScene(
  FREEREFILL_CARD,
  rareLive({
    loop: 5,
    at: 1.4,
    dur: 1.6,
    sprites: { die: 1 },
    ambient: refillAmbient,
    setup(k) {
      const s = k.sprite('die');
      const dieImg = k.image('die');
      const pips = pipsOnScreen();
      /** The hop: up off the nose and back down onto it by u = LAND. */
      const hopAt = (u: number) => bump(u / LAND, 0.45);
      return {
        beat(u) {
          // it bounces again: a hop off the nose with a turn, and a small rock as it settles after landing
          const hop = hopAt(u);
          s.y = -26 * hop;
          s.x = -6 * hop;
          s.rotation = -0.22 * hop + 0.05 * spring((u - LAND) / (1 - LAND), 2, 0.1);
        },
        draw(ctx, u) {
          const hop = hopAt(u);
          // its tumble blur: two fading copies trailing it as it rises and turns
          for (const [lag, a] of TRAIL) {
            const h2 = hopAt(Math.max(0, u - lag));
            if (h2 <= 0) continue;
            ctx.save();
            ctx.globalAlpha = a * hop;
            ctx.translate(DIE.x - 6 * h2, DIE.y - 26 * h2);
            ctx.rotate(-0.22 * h2 + 0.12);
            const b = dieImg.box;
            ctx.drawImage(dieImg.img, -b.w / 2, -b.h / 2, b.w, b.h);
            ctx.restore();
          }
          // its pips flare as it lands again, and its light flares on the step
          const f = flash(Math.max(0, u - LAND + 0.02), 0.28);
          const g = Math.max(f, hop * 0.4);
          glowFast(ctx, DIE.x + s.x, DIE.y + s.y, 170, '#ffa83a', 0.4 * g);
          // (each pip turned with the die about its centre, then moved with it)
          const cr = Math.cos(s.rotation);
          const sr = Math.sin(s.rotation);
          for (const [px, py] of pips) {
            const ox = px - DIE.x;
            const oy = py - DIE.y;
            glowFast(ctx, DIE.x + ox * cr - oy * sr + s.x, DIE.y + ox * sr + oy * cr + s.y, 18, '#fff0c0', 0.75 * g);
          }
          glowFast(ctx, DIE.x, NOSES[LANDING] + 6, 150, '#ffb050', 0.35 * f);
          if (f > 0) twinkle(ctx, DIE.x - 40, NOSES[LANDING] - 4, 18 * f, f, u * 3);
        },
      };
    },
  }),
);
