// Meat Cleaver's card (Rare: a still and one idle beat; the gate's MC4, the giant's toe, kept with its foot in the feet
// budget re-gate; painted in Rare batch 23, 2026-12-17). The card adds boss damage and finishes weak feet, so: at floor
// level in a boss arena, the Bigfoot's colossal big toe fills the left half of the picture, its claw-nail lying out
// across the flagstones towards us, and a cleaver as big as a door has bitten deep into the nail: the nail cracked, a
// chip of it flying off. Every few seconds the cleaver wrenches out and bites again, and another chip flies.
//
// Lit with the kit's lighting pass (keyLight): the one light is an iron brazier at the right, orange; it lights the
// side of the toe we see (the kit's hard terminator round the toe's own form, down its far side), the cleaver's steel
// (its spine, its grind and its brushed face throwing the fire back) and the flagstones in its pool; the arena past it
// falls away to black (a stone wall and its portcullis only just caught). The toe is the game's own Bigfoot, front-on
// as the roster draws it (`litFoot`), only far bigger: its big toe and the next, their claws, the fur above them running
// out of the top of the picture. The floor, the wall and the cleaver are painted pixel by pixel.
//
// Far to near: the wall, the gate and the floor, the toe, the brazier (still); the cleaver (a sprite that wrenches out
// and bites); the claw in front of the cleaver's buried edge, with the cut (still); the chip (a sprite that flies); the
// bite's flash (a sprite). Live: the bite's flash and the splinters (top).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { type FootLight, drawLitFoot, litFoot } from '../../art/scene/litFoot';
import { flameShape } from '../../art/scene/props';
import { RARE_BUDGET, flash, rareLive } from '../../art/scene/rare';
import { twinkle } from '../../art/scene/treasure';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#120a0c';

/** The horizon: where the far wall meets the floor (the camera at floor level). */
const HY = 176;
/** The camera's focal length (units) for the floor's perspective; the camera's height above the floor is 1. */
const FOC = 330;

/** The brazier: its bowl's middle and rim, its feet on the floor; the fire's heart (the one light). */
const BRZ = { x: 458, rim: 186, w: 64, foot: 266 };
const FIRE = { x: BRZ.x, y: 160 };

/** The Bigfoot: the sole's contact as drawLitFoot takes it, its width; its big toe (card units) and the next. */
const FOOT = { id: 'bigfoot', x: -24, y: 221, w: 540 };
const TOE = { x: 175, y: 135, rx: 90, ry: 86 };
const TOE2 = { x: 55, y: 139, rx: 61, ry: 71 };
/** The big toe's claw: its root's two corners and its tip. */
const CLAW = { l: [145, 158] as const, r: [217, 158] as const, tip: [140, 282] as const };

/** The one light: the brazier's fire, orange. */
const L = keyLight({ x: FIRE.x, y: FIRE.y, col: '#ff8a2a', reach: 250, dark: '#08050a', fill: '#2a2234', hot: '#fff0c4', rimCol: '#ffbe70' });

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
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash(i, j);
  const b = hash(i + 1, j);
  const c = hash(i, j + 1);
  const d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number, oct = 4): number {
  let s = 0;
  let a = 0.5;
  let f = 1;
  for (let o = 0; o < oct; o++) {
    s += a * vnoise(x * f, y * f);
    f *= 2.03;
    a *= 0.5;
  }
  return s / (1 - 0.5 ** oct);
}

const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number): number => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

type RGB = [number, number, number];

/** Paint a box pixel by pixel in the context's own resolution: `px(x, y, out)` (card units) fills out[0..3] (rgb
 *  0…255, alpha 0…1); the result is laid over what's painted. */
function pixels(ctx: Ctx, box: { x: number; y: number; w: number; h: number }, px: (x: number, y: number, out: Float32Array) => void): void {
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b) || 1;
  const I0 = Math.floor(m.e + box.x * k);
  const J0 = Math.floor(m.f + box.y * k);
  const NI = Math.ceil(box.w * k) + 2;
  const NJ = Math.ceil(box.h * k) + 2;
  const [cv, cx] = makeCanvas(NI, NJ);
  const img = cx.createImageData(NI, NJ);
  const d = img.data;
  const out = new Float32Array(4);
  for (let j = 0; j < NJ; j++) {
    const y = (J0 + j + 0.5 - m.f) / k;
    for (let i = 0; i < NI; i++) {
      const x = (I0 + i + 0.5 - m.e) / k;
      out[3] = 0;
      px(x, y, out);
      if (out[3] <= 0) continue;
      const q = (j * NI + i) * 4;
      d[q] = out[0];
      d[q + 1] = out[1];
      d[q + 2] = out[2];
      d[q + 3] = out[3] * 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, I0, J0);
  ctx.restore();
  cv.width = cv.height = 0;
}

/** The brazier's fire in the floor's world (x across, z away, y up; the camera 1 above the floor at x 0, z 0). */
const BW = (() => {
  const z = FOC / (BRZ.foot - HY);
  return { x: ((BRZ.x - W / 2) * z) / FOC, z, y: ((BRZ.foot - FIRE.y) * z) / FOC };
})();

// ——— the arena: its far wall and gate, the flagstones ———

/** The gate in the far wall (its arch's middle, half-width, its sill on the horizon, the arch's top). */
const GATE = { x: 360, hw: 46, top: 92 };

/** The far wall: courses of big dressed stone in the dark, the brazier's light only just catching the near blocks; the
 *  gate an arched mouth with its iron portcullis down, a black tunnel behind. */
function wall(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: HY + 1 }, (x, y, o) => {
    // the light on the wall: weak, falling off from the brazier
    const d = Math.hypot(x - FIRE.x, (y - FIRE.y) * 1.2);
    const li = 0.55 / (1 + (d / 120) ** 2);
    // dressed courses, each its own offset, the blocks' faces a little uneven
    const row = Math.floor((HY - y) / 17);
    const fy = ((HY - y) / 17) % 1;
    const bw = 44;
    const off = hash(row, 7) * bw;
    const col = Math.floor((x + off) / bw);
    const fx = ((x + off) / bw) % 1;
    const tone = 0.75 + 0.3 * hash(col, row) + 0.25 * (fbm(x * 0.06, y * 0.06, 3) - 0.5);
    const joint = Math.min(fx * bw, (1 - fx) * bw, fy * 17, (1 - fy) * 17);
    const mort = smooth(0.6, 2.2, joint);
    // each block's lower edge catches the light (the fire is lower than most of the wall), its top in shade
    const lip = smooth(0.82, 0.96, 1 - fy) * 0.5 - smooth(0.85, 1, fy) * 0.3;
    let v = (0.06 + li * (0.85 + lip)) * tone * (0.25 + 0.75 * mort);
    // higher up it all goes to black
    v *= 0.35 + 0.65 * smooth(20, 150, y);
    // (the stone's own cool grey-violet in the dark, the fire's orange where it reaches)
    const warm = li * tone * mort * (0.85 + lip) * (0.35 + 0.65 * smooth(20, 150, y));
    let r = 30 * v + 95 * warm + 6;
    let g = 28 * v + 44 * warm + 5;
    let b = 48 * v + 14 * warm + 11;
    // the gate: an arch, its mouth black but for the portcullis's iron, rimmed on its right edges by the fire
    const gx = (x - GATE.x) / GATE.hw;
    const archY = GATE.top + 24 * (1 - Math.sqrt(Math.max(0, 1 - gx * gx)));
    if (Math.abs(gx) < 1 && y > archY) {
      r = 6;
      g = 4;
      b = 7;
      const bx = ((x - GATE.x + 200) % 11) / 11;
      const by = ((y - GATE.top + 200) % 19) / 19;
      const vert = Math.abs(bx - 0.5) < 0.17;
      if (vert || Math.abs(by - 0.5) < 0.09) {
        const lit = vert ? smooth(0.42, 0.62, bx) : 0.5;
        const ll = li * 1.6 * (0.3 + 0.7 * lit) * smooth(GATE.top, HY, y);
        r = 18 + 200 * ll;
        g = 14 + 110 * ll;
        b = 16 + 50 * ll;
      }
    } else if (Math.abs(gx) < 1.28 && y > archY - 14) {
      // the arch's voussoirs: a ring of bigger blocks round the mouth, the right side lit
      const ring = Math.max(0, Math.abs(gx) - 1) / 0.28;
      const vv = (0.1 + li * (0.9 + 0.4 * Math.sign(gx))) * (0.8 + 0.3 * hash(Math.floor(Math.atan2(y - HY, x - GATE.x) * 9), 3)) * (0.5 + 0.5 * smooth(0, 0.15, ring));
      r = 70 * vv + 8;
      g = 54 * vv + 5;
      b = 60 * vv + 10;
    }
    o[0] = r;
    o[1] = g;
    o[2] = b;
    o[3] = 1;
  });
}

/** The floor: big flagstones laid in rows in perspective, worn; the brazier's pool warm across them, the stones' edges
 *  catching it, falling to black away from it. */
function floor(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: HY, w: W, h: H - HY }, (x, y, o) => {
    const dy = y - HY;
    if (dy <= 0.2) return;
    const z = FOC / dy;
    const X = ((x - W / 2) * z) / FOC;
    // the stones: rows along z, each row's joints offset
    const SZ = 1.1;
    const SX = 1.5;
    const row = Math.floor(z / SZ);
    const fz = (z / SZ) % 1;
    const off = hash(row, 3) * SX;
    const colI = Math.floor((X + off) / SX);
    const fx = ((((X + off) / SX) % 1) + 1) % 1;
    // the joint's width on screen (px): across, a unit of x is FOC / z px; along, a unit of z is dy² / FOC px
    const jx = Math.min(fx, 1 - fx) * SX * (FOC / z);
    const jz = Math.min(fz, 1 - fz) * SZ * ((dy * dy) / FOC);
    const mort = smooth(0.4, 1.6, Math.min(jx, jz)) * (1 - smooth(14, 4, dy)) + smooth(14, 4, dy);
    // the stone's surface: worn, a tone of its own, a little relief lit from the brazier
    const tone = 0.7 + 0.35 * hash(colI, row) + 0.3 * (fbm(X * 3, z * 3, 3) - 0.5);
    const eps = 0.02;
    const hgt = (u: number, w: number) => fbm(u * 4 + colI, w * 4 + row, 3);
    const h0 = hgt(X, z);
    const nx = -(hgt(X + eps, z) - h0) * 4;
    const nz = -(hgt(X, z + eps) - h0) * 4;
    // the light: from the brazier's fire, BW.y above the floor
    const lx = BW.x - X;
    const ly = BW.y;
    const lz = BW.z - z;
    const dl = Math.hypot(lx, ly, lz);
    const diff = Math.max(0, (ly + nx * lx + nz * lz) / dl / Math.hypot(1, nx, nz));
    const fall = 1 / (1 + (dl / 2.6) ** 2.2);
    // the joint's lip catches it
    const lip = (1 - mort) * 0.6;
    let li = diff * fall * 2.4 * (0.35 + 0.65 * mort) + lip * fall * 0.3;
    // a sheen: the fire reflected low in the worn stone under it
    const sx = x - FIRE.x;
    const sheen = Math.exp(-(sx * sx) / 900) * smooth(HY, H, y) * 0.35 * mort;
    li *= tone;
    const dark = 0.035 * tone * (0.4 + 0.6 * mort);
    const fade = smooth(0, 26, dy);
    o[0] = 255 * (dark * 1.1 + li * 0.95 + sheen * 0.9) * fade;
    o[1] = 255 * (dark * 0.85 + li * 0.52 + sheen * 0.5) * fade;
    o[2] = 255 * (dark * 1.2 + li * 0.26 + sheen * 0.2) * fade;
    o[3] = 1;
  });
}

// ——— the Bigfoot's toe ———

/** The Bigfoot in the brazier's light: the key from the right and a little from in front, the far side in a cool
 *  plum, the floor's warm bounce under the toes, the fire's rim down their right edges. */
const FOOT_LIGHT: FootLight = {
  key: { from: [0.97, -0.1], lit: '#ffeacc', shade: '#5a4a62' },
  wash: '#fff0e0',
  bounce: { col: '#ff9a48', a: 0.35, h: 0.22 },
  rims: [
    { from: [1, -0.15], col: '#ffc070', a: 1, w: 6 },
    { from: [-0.6, -0.8], col: '#8a7aa0', a: 0.35, w: 3 },
  ],
};

/** The light on the toe's form, a unit vector (x right, y down, z towards us). */
const TL = (() => {
  const v = [0.74, -0.12, 0.66];
  const n = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / n, v[1] / n, v[2] / n];
})();

/** The Bigfoot's foot as the roster draws it, at this size, lit; then the kit's hard terminator laid round each toe's
 *  own form (an ellipsoid) and down the claw's far side (a cone), with the fire's highlight on them. */
function bigfoot(res: number): { canvas: HTMLCanvasElement; draw(ctx: Ctx): void } {
  const f = litFoot(FOOT.id, STANCES.rest.pose, FOOT.w, { leg: 40, light: FOOT_LIGHT, res });
  const c = f.canvas;
  const cx = c.getContext('2d', { willReadFrequently: true })!;
  const img = cx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  const k = f.k;
  // (the canvas's texel → card units, as drawLitFoot lays it)
  const x0 = FOOT.x - f.ox / k;
  const y0 = FOOT.y - f.oy / k;
  const shadeCol: RGB = [0.46, 0.36, 0.5];
  // the claw's axis and its half-width along it
  const cTop: [number, number] = [(CLAW.l[0] + CLAW.r[0]) / 2, (CLAW.l[1] + CLAW.r[1]) / 2];
  const ax = CLAW.tip[0] - cTop[0];
  const ay = CLAW.tip[1] - cTop[1];
  const alen = Math.hypot(ax, ay);
  const ux = ax / alen;
  const uy = ay / alen;
  const half0 = (CLAW.r[0] - CLAW.l[0]) / 2;
  for (let j = 0; j < c.height; j++) {
    const y = y0 + (j + 0.5) / k;
    if (y < 30) continue;
    for (let i = 0; i < c.width; i++) {
      const q = (j * c.width + i) * 4;
      if (d[q + 3] === 0) continue;
      const x = x0 + (i + 0.5) / k;
      let nx = 0;
      let ny = 0;
      let nz = 0;
      let on = false;
      let spec = 0.4;
      let wgt = 1;
      // the claw first (it lies over the toe)
      const t = ((x - cTop[0]) * ux + (y - cTop[1]) * uy) / alen;
      if (t > -0.05 && t < 1.02) {
        const s = (x - cTop[0]) * -uy + (y - cTop[1]) * ux;
        const half = half0 * (1 - t * 0.88);
        const w = s / half;
        if (Math.abs(w) < 1.05 && y > 146) {
          const ww = Math.max(-1, Math.min(1, w));
          // across the cone: the normal turns with w (perpendicular to the axis), towards us in the middle
          nx = -uy * ww;
          ny = ux * ww - 0.25;
          nz = Math.sqrt(Math.max(0, 1 - ww * ww));
          on = true;
          spec = 0.7;
          // (faded in down from its root, where it comes out from under the toe)
          wgt = smooth(146, 166, y);
        }
      }
      if (!on) {
        for (const e of [TOE, TOE2]) {
          const ex = (x - e.x) / e.rx;
          const ey = (y - e.y) / e.ry;
          const r2 = ex * ex + ey * ey;
          if (r2 < 1.04) {
            const rr = Math.min(0.999, r2);
            const sc = Math.sqrt(rr / (r2 || 1));
            nx = ex * sc;
            ny = ey * sc;
            nz = Math.sqrt(1 - rr);
            on = true;
            // (up into the fur over it the relight fades out, so there's no seam where the ellipse ends)
            wgt = ey < 0 ? smooth(1.02, 0.6, r2) : 1;
            break;
          }
        }
      }
      if (!on) continue;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl;
      ny /= nl;
      nz /= nl;
      const dot = nx * TL[0] + ny * TL[1] + nz * TL[2];
      // the claw-nail a paler horn than the skin, so the bite reads on it
      let r0 = d[q];
      let g0 = d[q + 1];
      let b0 = d[q + 2];
      if (spec > 0.5) {
        r0 = r0 * 0.6 + 240 * 0.4;
        g0 = g0 * 0.6 + 214 * 0.4;
        b0 = b0 * 0.6 + 160 * 0.4;
      }
      // relit by the fire: the hard terminator (a flat cool shade past it, over a few texels), the lit side brighter as
      // it turns to the fire
      const lit = smooth(0.1, 0.2, dot);
      const kL = 0.84 + 0.4 * Math.max(0, dot);
      let r = r0 * (lit * kL * 1.08 + (1 - lit) * shadeCol[0] * 1.0);
      let g = g0 * (lit * kL * 0.96 + (1 - lit) * shadeCol[1] * 1.0);
      let b = b0 * (lit * kL * 0.82 + (1 - lit) * shadeCol[2] * 1.0);
      // its edge towards the fire rimmed hot; the floor's warm bounce under it
      const rimA = smooth(0.55, 0.92, nx) * (1 - smooth(0.4, 0.9, nz)) * 0.8;
      r += 255 * rimA;
      g += 150 * rimA;
      b += 60 * rimA;
      const bnc = smooth(0.25, 0.95, ny) * 0.5;
      r += 120 * bnc;
      g += 58 * bnc;
      b += 24 * bnc;
      // the fire's highlight (the eye straight in front)
      const hx = TL[0];
      const hy = TL[1];
      const hz = TL[2] + 1;
      const hn = Math.hypot(hx, hy, hz);
      const sp = Math.pow(Math.max(0, (nx * hx + ny * hy + nz * hz) / hn), 26) * spec;
      r += 255 * sp * 0.75;
      g += 200 * sp * 0.75;
      b += 140 * sp * 0.75;
      r = d[q] + (r - d[q]) * wgt;
      g = d[q + 1] + (g - d[q + 1]) * wgt;
      b = d[q + 2] + (b - d[q + 2]) * wgt;
      d[q] = r > 255 ? 255 : r;
      d[q + 1] = g > 255 ? 255 : g;
      d[q + 2] = b > 255 ? 255 : b;
    }
  }
  cx.putImageData(img, 0, 0);
  return {
    canvas: c,
    draw(ctx) {
      drawLitFoot(ctx, f, STANCES.rest, FOOT.x, FOOT.y, FOOT.w);
    },
  };
}

/** The crack in the nail: from the cut, a few branching dark lines with a lit lip. */
function nailCrack(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // each from a point on the split, running off into the nail away from the steel, jagged, a branch or two
  const lines: [number, number][][] = [];
  for (const [u0, len, bend] of [[14, 34, 0.5], [42, 46, -0.4], [74, 38, 0.6], [100, 26, -0.3]] as const) {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      pts.push(fromCl(u0 + bend * len * t * t + (i % 2 ? 3 : -2) * t, CL.bite - 1 - len * t));
    }
    lines.push(pts);
    lines.push([pts[2], fromCl(u0 + 12 + bend * 8, CL.bite - len * 0.62)]);
  }
  for (const pts of lines) {
    ctx.strokeStyle = rgba('#fff0c8', 0.8);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x + 0.9, y + 0.6) : ctx.moveTo(x + 0.9, y + 0.6)));
    ctx.stroke();
    ctx.strokeStyle = rgba('#1e0e06', 1);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the brazier ———

/** The brazier: a hammered iron bowl on three splayed legs with a ring brace, heaped with coals, the fire roaring up
 *  out of it. The bowl lit only at its lip and by the floor's bounce; the fire the brightest thing in the window. */
function brazier(ctx: Ctx): void {
  const { x, rim, w, foot } = BRZ;
  const hw = w / 2;
  // the legs: iron, splayed, lit on their right
  ctx.lineCap = 'round';
  const legs: [number, number, number, number][] = [[x - hw * 0.55, rim + 16, x - hw * 0.95, foot], [x + hw * 0.55, rim + 16, x + hw * 0.92, foot - 2], [x + 2, rim + 20, x + 4, foot - 8]];
  L.pool(ctx, x - 10, foot + 4, 120, 26, 0.35);
  L.contact(ctx, x, foot - 1, hw * 1.4, 7, 1);
  for (const [ax, ay, bx, by] of legs) {
    ctx.strokeStyle = '#140c0c';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo((ax + bx) / 2 + (bx - ax) * 0.3, (ay + by) / 2, bx, by);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ff9a50', 0.7);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ax + 2.6, ay);
    ctx.quadraticCurveTo((ax + bx) / 2 + (bx - ax) * 0.3 + 2.6, (ay + by) / 2, bx + 2.6, by);
    ctx.stroke();
    L.contact(ctx, bx + 2, by + 1, 9, 3, 1);
    // its foot: a curled scroll
    ctx.fillStyle = '#140c0c';
    ctx.beginPath();
    ctx.ellipse(bx + 2, by - 1, 7, 3.4, 0, 0, TAU);
    ctx.fill();
  }
  // the ring brace
  ctx.strokeStyle = '#1a1010';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(x, rim + 46, hw * 0.78, 4, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffa060', 0.5);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(x, rim + 45, hw * 0.78, 4, 0, -0.9, 0.9);
  ctx.stroke();
  // the bowl: hammered iron, near black, the floor's warm bounce on its belly, a rolled lip catching the fire
  pixels(ctx, { x: x - hw - 2, y: rim - 4, w: w + 4, h: 32 }, (px, py, o) => {
    const u = (px - x) / hw;
    const vv = (py - rim) / 24;
    if (Math.abs(u) > 1 || vv < -0.12) return;
    const bottom = Math.sqrt(Math.max(0, 1 - u * u));
    if (vv > bottom) return;
    const a = sat((bottom - vv) * 12 + 0.5) * sat((1 - Math.abs(u)) * hw + 0.5);
    // its normal: a bowl's underside, facing out and down
    const nx = u;
    const ny = vv * 0.8;
    const nz = Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny));
    const hammer = fbm(px * 0.5, py * 0.5, 2) - 0.5;
    const toward = Math.max(0, nx * 0.7 + nz * 0.3 - ny * 0.2);
    const bounce = Math.max(0, ny) * 0.5;
    const v = Math.max(0, 0.06 + toward * 0.16 + bounce * 0.22 + hammer * 0.05);
    // the lip: a rolled edge, hot from the fire above it
    const lip = smooth(0.12, 0, Math.abs(vv)) * (0.6 + 0.4 * Math.max(0, u));
    o[0] = 255 * (v * 1.0 + lip * 0.95);
    o[1] = 255 * (v * 0.62 + lip * 0.6);
    o[2] = 255 * (v * 0.5 + lip * 0.3);
    o[3] = a;
  });
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(x, rim, hw, 24, 0, 0, Math.PI);
  ctx.stroke();
  // the coals heaped above the lip, and the fire
  for (let i = 0; i < 16; i++) {
    const cx = x + (hash(i, 61) - 0.5) * w * 0.82;
    const cr = 4 + hash(i, 62) * 4;
    const cy = rim - 2 - hash(i, 63) * 5 - (1 - Math.abs(cx - x) / hw) * 4;
    const g = ctx.createRadialGradient(cx, cy - cr * 0.3, 0, cx, cy, cr);
    g.addColorStop(0, mix('#fff0a0', '#ff9a2a', hash(i, 64) * 0.6));
    g.addColorStop(0.6, '#e04a10');
    g.addColorStop(1, '#4a0c04');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cr, cr * 0.7, 0, 0, TAU);
    ctx.fill();
  }
  glowAt(ctx, FIRE.x, FIRE.y + 10, 70, '#ff7a1a', 0.5, 0.8);
  for (let i = 0; i < 8; i++) {
    const t = (i + 0.5) / 8;
    const fx = x + (t - 0.5) * w * 0.8;
    const fh = (30 + Math.sin(t * Math.PI) * 40) * (0.75 + hash(i, 71) * 0.4);
    const fw = 14 + hash(i, 72) * 8;
    flameShape(ctx, fx, rim - 4, fw, fh, ['#ff5010', '#ffa024', '#fff2b0'], (0.5 - t) * 0.2 + (hash(i, 73) - 0.5) * 0.18);
  }
  // sparks lifting off it
  ctx.fillStyle = rgba('#ffd890', 0.85);
  for (let i = 0; i < 14; i++) {
    const sx = x + (hash(i, 81) - 0.5) * 70;
    const sy = rim - 60 - hash(i, 82) * 70;
    ctx.fillRect(sx, sy, 1.4, 1.4 + hash(i, 83) * 2);
  }
}

// ——— the cleaver ———

/** The cleaver at rest, bitten into the claw: its edge's heel end (the handle rises from that end) and the way along
 *  its edge from heel to front; the blade's length and depth; how deep its edge is buried. */
const CL = { x: 222, y: 150, ang: Math.atan2(0.86, -0.51), len: 138, depth: 96, bite: 18 };
const EU: [number, number] = [Math.cos(CL.ang), Math.sin(CL.ang)];
/** Across the blade from its edge to its spine (to the right of the edge). */
const EV: [number, number] = [EU[1], -EU[0]];
const HANDLE = { from: -8, to: -98, v: CL.depth - 22, r: 12.5 };
const HOLE = { u: CL.len - 24, v: CL.depth - 24, r: 8 };

/** A card point in the cleaver's own frame (u along the edge from its heel, v across from its edge to its spine). */
const toCl = (x: number, y: number): [number, number] => {
  const dx = x - CL.x;
  const dy = y - CL.y;
  return [dx * EU[0] + dy * EU[1], dx * EV[0] + dy * EV[1]];
};
const fromCl = (u: number, v: number): [number, number] => [CL.x + u * EU[0] + v * EV[0], CL.y + u * EU[1] + v * EV[1]];

/** The blade's signed distance: a rounded box (its corner radius by quadrant) less the hole. */
function sdBlade(u: number, v: number): number {
  const cu = CL.len / 2;
  const cv = CL.depth / 2;
  const pu = u - cu;
  const pv = v - cv;
  // the front's spine corner swept round, the front's edge corner a little, the heel's square
  const r = pu > 0 ? (pv > 0 ? 26 : 5) : 2.5;
  const qu = Math.abs(pu) - (cu - r);
  const qv = Math.abs(pv) - (cv - r);
  const out = Math.hypot(Math.max(qu, 0), Math.max(qv, 0)) + Math.min(Math.max(qu, qv), 0) - r;
  const hole = HOLE.r - Math.hypot(u - HOLE.u, v - HOLE.v);
  return Math.max(out, hole);
}

function sdHandle(u: number, v: number): number {
  const t = Math.max(HANDLE.to, Math.min(HANDLE.from, u));
  // a little fuller at its butt
  const r = HANDLE.r + smooth(HANDLE.to + 30, HANDLE.to, u) * 1.6;
  return Math.hypot(u - t, v - HANDLE.v) - r;
}

/** The bolster: a steel collar where the handle meets the blade. */
function sdBolster(u: number, v: number): number {
  const qu = Math.abs(u + 8) - 9;
  const qv = Math.abs(v - HANDLE.v) - 15;
  return Math.hypot(Math.max(qu, 0), Math.max(qv, 0)) + Math.min(Math.max(qu, qv), 0) - 2;
}

const RIVETS = [-32, -58, -84];

/** The world the steel reflects: the fire (where it is from this point), the floor's warm pool below, the dark. */
function env(px: number, py: number, rx: number, ry: number, rz: number): RGB {
  const fx = FIRE.x - px;
  const fy = FIRE.y - 6 - py;
  const fz = 70;
  const fl = Math.hypot(fx, fy, fz);
  const c = (rx * fx + ry * fy + rz * fz) / fl;
  const fire = Math.pow(Math.max(0, c), 40) * 2.2 + Math.pow(Math.max(0, c), 4) * 0.5;
  // the room behind the eye: warm to the right where the fire lights the floor, dark to the left
  const floorGlow = smooth(-0.3, 0.7, ry) * 0.2 * smooth(-0.5, 0.6, rx) + smooth(-0.4, 0.5, rx) * 0.08;
  // above, the arena's cool dark (it keeps the steel a blued grey, not black)
  const up = 0.07 + smooth(0.3, -0.6, ry) * 0.06;
  return [fire * 1.0 + floorGlow * 0.9 + up * 0.8, fire * 0.62 + floorGlow * 0.45 + up * 0.9, fire * 0.3 + floorGlow * 0.2 + up * 1.2];
}

/** The cleaver pixel by pixel: the blade's brushed face turned a little to the fire, the grind along its edge, the
 *  rounded spine catching the fire, the hole, the steel bolster, a dark rosewood handle with three brass rivets; an ink
 *  line round it. */
function cleaverPx(x: number, y: number, o: Float32Array): void {
  const [u, v] = toCl(x, y);
  const sb = sdBlade(u, v);
  const sh = sdHandle(u, v);
  const so = sdBolster(u, v);
  const sd = Math.min(sb, sh, so);
  if (sd > 1) return;
  const a = sat(0.5 - sd);
  // the normal in the blade's frame (nu along, nv across, nz out of the face), then turned onto the screen
  let nu = 0;
  let nv = 0;
  let nz = 1;
  let alb: RGB = [0.6, 0.62, 0.66];
  let refl = 0.85;
  let rough = 1;
  let diffK = 0.55;
  let specP = 60;
  let aniso = false;
  if (sb <= Math.min(sh, so)) {
    // the blade: its face turned a touch to the fire; the grind along the edge; the spine's round
    // (the face swells a touch along its length, so the fire's streak lands a third of the way from the heel)
    nu = (u / CL.len - 0.62) * 0.8;
    nv = 0.1;
    if (v < 17) nv -= 0.42 * smooth(17, 13, v);
    if (v < 2.5) nv -= 0.8;
    if (v > CL.depth - 4) nv += 0.9 * smooth(CL.depth - 4, CL.depth, v);
    // the hole's rim and the blade's own outline round off
    const edgeIn = -sb;
    if (edgeIn < 2.5 && v > 2.5 && v < CL.depth - 4) {
      const e = 1 - edgeIn / 2.5;
      const eps = 0.5;
      nu += ((sdBlade(u + eps, v) - sdBlade(u - eps, v)) / (2 * eps)) * e * 0.9;
      nv += ((sdBlade(u, v + eps) - sdBlade(u, v - eps)) / (2 * eps)) * e * 0.9;
    }
    // brushed along its length: streaks in the steel; a few dark stains
    const brush = vnoise(u * 0.04, v * 1.3) * 0.6 + vnoise(u * 0.1, v * 3.1) * 0.4;
    rough = 0.75 + brush * 0.5;
    const stain = smooth(0.7, 0.85, fbm(u * 0.03 + 4, v * 0.05, 3)) * smooth(14, 40, v) * 0.5;
    alb = [0.62 - stain * 0.3, 0.64 - stain * 0.32, 0.68 - stain * 0.34];
    refl = 0.9 - stain * 0.5;
    aniso = true;
    // the honed edge: a bright bead
    if (v < 2.5) {
      alb = [0.85, 0.86, 0.88];
      refl = 1;
    }
  } else if (so <= sh) {
    // the bolster: polished steel, round across
    const w = (v - HANDLE.v) / 16;
    nv = w;
    nz = Math.sqrt(Math.max(0.05, 1 - w * w));
    alb = [0.42, 0.43, 0.46];
    refl = 0.6;
    specP = 80;
  } else {
    // the handle: rosewood, round across, the grain along it; brass rivets
    const w = Math.max(-1, Math.min(1, (v - HANDLE.v) / (HANDLE.r + 1)));
    nv = w;
    nz = Math.sqrt(Math.max(0.05, 1 - w * w));
    const grain = fbm(u * 0.05, v * 0.9 + fbm(u * 0.02, v * 0.2, 2) * 3, 3);
    alb = [0.34 + grain * 0.12, 0.14 + grain * 0.06, 0.08 + grain * 0.03];
    refl = 0.12;
    diffK = 1;
    specP = 18;
    for (const ru of RIVETS) {
      const rd = Math.hypot(u - ru, v - HANDLE.v);
      if (rd < 3.8) {
        const t = rd / 3.8;
        nu = ((u - ru) / 3.8) * 0.9;
        nv = ((v - HANDLE.v) / 3.8) * 0.9;
        nz = Math.sqrt(Math.max(0.05, 1 - t * t * 0.8));
        alb = [0.85, 0.62, 0.28];
        refl = 0.7;
        diffK = 0.6;
        specP = 50;
      }
    }
  }
  // onto the screen
  let sx = nu * EU[0] + nv * EV[0];
  let sy = nu * EU[1] + nv * EV[1];
  let sz = nz;
  const nl = Math.hypot(sx, sy, sz) || 1;
  sx /= nl;
  sy /= nl;
  sz /= nl;
  // the fire as a point light, out in front of the picture to the right
  const lx0 = FIRE.x - x;
  const ly0 = FIRE.y - y;
  const lz0 = 150;
  const ll = Math.hypot(lx0, ly0, lz0);
  const lx = lx0 / ll;
  const ly = ly0 / ll;
  const lz = lz0 / ll;
  const fall = 1 / (1 + (ll / 320) ** 2);
  const diff = Math.max(0, sx * lx + sy * ly + sz * lz) * fall;
  // the reflection of the eye's ray (straight in, -z)
  const rx = 2 * sz * sx;
  const ry = 2 * sz * sy;
  const rz = 2 * sz * sz - 1;
  const e = env(x, y, rx, ry, rz);
  // the fire's highlight, smeared across the brushing (Ward's anisotropic lobe: the grooves run along the blade, so
  // the streak runs across it)
  let hx = lx;
  let hy = ly;
  let hz = lz + 1;
  const hn = Math.hypot(hx, hy, hz);
  hx /= hn;
  hy /= hn;
  hz /= hn;
  const hN = Math.max(0.05, sx * hx + sy * hy + sz * hz);
  // the tangent along the grooves (EU laid onto the surface) and the one across
  const td = EU[0] * sx + EU[1] * sy;
  let tx = EU[0] - sx * td;
  let ty = EU[1] - sy * td;
  let tz = -sz * td;
  const tl = Math.hypot(tx, ty, tz) || 1;
  tx /= tl;
  ty /= tl;
  tz /= tl;
  const bx = sy * tz - sz * ty;
  const by = sz * tx - sx * tz;
  const bz = sx * ty - sy * tx;
  const hT = hx * tx + hy * ty + hz * tz;
  const hB = hx * bx + hy * by + hz * bz;
  const aT = aniso ? 0.07 : 0.16;
  const aB = aniso ? 0.6 : 0.16;
  const spec = Math.exp(-((hT / aT) ** 2 + (hB / aB) ** 2) / (hN * hN)) * fall * 1.7 * (specP > 40 ? 1 : 0.4);
  const amb: RGB = [0.07, 0.055, 0.075];
  let r = alb[0] * (amb[0] + diff * diffK * 1.15) + e[0] * refl * rough * alb[0] * 1.3 + spec * rough * 1.0;
  let g = alb[1] * (amb[1] + diff * diffK * 0.7) + e[1] * refl * rough * alb[1] * 1.3 + spec * rough * 0.7;
  let b = alb[2] * (amb[2] + diff * diffK * 0.4) + e[2] * refl * rough * alb[2] * 1.3 + spec * rough * 0.42;
  // the blade falls off away from the fire's side: darker towards its front and down to its spine's far end
  if (sb <= Math.min(sh, so)) {
    const off = 1 - 0.38 * smooth(0.35, 1, u / CL.len) * (0.6 + 0.4 * (v / CL.depth));
    r *= off;
    g *= off;
    b *= off;
  }
  // the ink line round it
  const ink = smooth(-1.6, -0.6, sd);
  r = r * (1 - ink) + 0.05 * ink;
  g = g * (1 - ink) + 0.03 * ink;
  b = b * (1 - ink) + 0.04 * ink;
  o[0] = Math.min(255, r * 255);
  o[1] = Math.min(255, g * 255);
  o[2] = Math.min(255, b * 255);
  o[3] = a;
}

/** A box round points in the cleaver's frame (card units), with a margin, cut to the window's foot. */
function clBox(pts: [number, number][], pad: number): { x: number; y: number; w: number; h: number } {
  const ps = pts.map(([u, v]) => fromCl(u, v));
  const xs = ps.map((p) => p[0]);
  const ys = ps.map((p) => p[1]);
  const x0 = Math.floor(Math.min(...xs)) - pad;
  const y0 = Math.floor(Math.min(...ys)) - pad;
  return { x: x0, y: y0, w: Math.ceil(Math.max(...xs)) + pad - x0, h: Math.min(H, Math.ceil(Math.max(...ys)) + pad) - y0 };
}

const CL_BOX = clBox([[HANDLE.to - 16, HANDLE.v - 16], [HANDLE.to - 16, HANDLE.v + 16], [CL.len + 2, -2], [CL.len + 2, CL.depth + 2], [-2, -2], [-2, CL.depth + 2]], 4);

function cleaver(ctx: Ctx): void {
  pixels(ctx, CL_BOX, cleaverPx);
}

/** The claw in front of the cleaver's buried edge: the toe again, only the strip of it the edge has gone into, and the
 *  cut's dark mouth where the steel goes in. */
function clawFront(ctx: Ctx): void {
  const m = ctx.getTransform();
  const toe = bigfoot(Math.max(1, Math.round(Math.hypot(m.a, m.b))));
  ctx.save();
  const strip = () => {
    const p0 = fromCl(-6, -8);
    const p1 = fromCl(CL.len + 6, -8);
    const p2 = fromCl(CL.len + 6, CL.bite);
    const p3 = fromCl(-6, CL.bite);
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.lineTo(p1[0], p1[1]);
    ctx.lineTo(p2[0], p2[1]);
    ctx.lineTo(p3[0], p3[1]);
    ctx.closePath();
  };
  strip();
  ctx.clip();
  toe.draw(ctx);
  // the cut's mouth: its shadow on the nail, a dark line where the steel goes in
  ctx.globalCompositeOperation = 'source-atop';
  const [ga, gb] = fromCl(CL.len / 2, CL.bite);
  const [gc, gd] = fromCl(CL.len / 2, CL.bite - 9);
  const g = ctx.createLinearGradient(ga, gb, gc, gd);
  g.addColorStop(0, rgba('#1a0c08', 0.85));
  g.addColorStop(1, rgba('#1a0c08', 0));
  ctx.fillStyle = g;
  strip();
  ctx.fill();
  // the split: the nail's broken lip catching the fire, the dark slot the steel goes into
  const line = (v: number, col: string, w: number) => {
    const a = fromCl(0, v);
    const b = fromCl(CL.len, v);
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  };
  nailCrack(ctx);
  line(CL.bite - 3.2, rgba('#fff0c8', 0.75), 1.3);
  line(CL.bite - 0.6, rgba('#0e0604', 1), 2.6);
  ctx.restore();
  toe.canvas.width = toe.canvas.height = 0;
}

const CLAWFRONT_BOX = clBox([[-8, -10], [CL.len + 8, -10], [CL.len + 8, CL.bite + 2], [-8, CL.bite + 2]], 1);

// ——— the chip ———

/** Where the chip comes off the nail (the cut's top, on the claw's right flank) and where it is in the still. */
const CHIP_FROM: [number, number] = [214, 166];
const CHIP_AT: [number, number] = [284, 58];

/** A chip of the claw-nail: a curved, cracked sliver of horn, cream on its outer face, its broken edge raw and darker;
 *  lit by the fire on its right. Drawn at (x, y) turned `rot`, scaled `s`. */
function chipShape(ctx: Ctx, x: number, y: number, rot: number, s = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  // a crescent of horn, like a clipping off the claw: its smooth outer curve, its inner curve, one end broken jagged
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(-18, 3);
    ctx.quadraticCurveTo(-2, -16, 18, 0);
    ctx.lineTo(15, 2.5);
    ctx.lineTo(16.5, 5);
    ctx.lineTo(12.5, 5.5);
    ctx.quadraticCurveTo(-1, -5, -14, 7);
    ctx.closePath();
  };
  path();
  const g = ctx.createLinearGradient(0, -9, 0, 6);
  g.addColorStop(0, '#fff6dc');
  g.addColorStop(0.4, '#efd8a4');
  g.addColorStop(1, '#9a7442');
  ctx.fillStyle = g;
  ctx.fill();
  // the claw's own faint stripes across it
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = rgba('#8a6a40', 0.45);
  ctx.lineWidth = 1;
  for (const xx of [-9, -2, 5, 11]) {
    ctx.beginPath();
    ctx.moveTo(xx, -10);
    ctx.lineTo(xx + 1.5, 8);
    ctx.stroke();
  }
  ctx.restore();
  path();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  // the fire's glint on its curve
  ctx.strokeStyle = rgba('#fff6e0', 0.9);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-2, -10.5);
  ctx.quadraticCurveTo(7, -11, 13, -7.5);
  ctx.stroke();
  ctx.restore();
}

/** The chip in the still: flying off up and right, turning, a faint streak back towards the cut, splinters. */
function chip(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  const p = (t: number): [number, number] => [CHIP_FROM[0] + (CHIP_AT[0] - CHIP_FROM[0]) * t, CHIP_FROM[1] + (CHIP_AT[1] - CHIP_FROM[1]) * t - Math.sin(t * Math.PI) * 26];
  for (let i = 0; i < 6; i++) {
    const [ax, ay] = p(0.35 + (i / 6) * 0.55);
    const [bx, by] = p(0.35 + ((i + 1) / 6) * 0.55);
    ctx.strokeStyle = rgba('#ffc890', 0.06 + 0.1 * ((i + 1) / 6));
    ctx.lineWidth = 3 + 7 * ((i + 1) / 6);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
  ctx.restore();
  glowAt(ctx, CHIP_AT[0] + 4, CHIP_AT[1], 34, '#ffb060', 0.5);
  chipShape(ctx, CHIP_AT[0], CHIP_AT[1], -0.35, 2);
  const spl: [number, number, number][] = [[262, 96, 0.8], [244, 126, -0.6], [236, 106, 2.1], [318, 50, 1.2], [300, 82, -1.1], [254, 74, 0.3], [312, 66, 2.6]];
  for (const [sx, sy, a] of spl) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(a);
    ctx.fillStyle = '#f0d8a8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-4, -1);
    ctx.lineTo(4, -1.6);
    ctx.lineTo(3, 1.4);
    ctx.lineTo(-3, 1.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

const CHIP_BOX = { x: 196, y: 24, w: 150, h: 156 };

/** The bite's flash in the still: hot where the steel went in at the top of the cut, a twinkle. */
const BITE: [number, number] = [212, 165];
function bite(ctx: Ctx): void {
  glowAt(ctx, BITE[0], BITE[1], 50, '#ffb050', 0.6);
  glowAt(ctx, BITE[0], BITE[1], 18, '#fff6d8', 0.95);
  twinkle(ctx, BITE[0] + 2, BITE[1] - 2, 24, 1);
}
const BITE_BOX = { x: BITE[0] - 50, y: BITE[1] - 50, w: 100, h: 100 };

// ——— the picture ———

/** The floor's dark under and round the toes and along the claw (thrown away from the fire), and old chips on the
 *  flags. */
function contacts(ctx: Ctx): void {
  // the flags under the toes catch a little of the fire's light thrown back off the skin
  L.pool(ctx, 120, 262, 150, 30, 0.16);
  L.contact(ctx, TOE.x - 6, TOE.y + TOE.ry - 6, TOE.rx * 1.05, 12, 0.95);
  L.contact(ctx, TOE2.x, TOE2.y + TOE2.ry - 6, TOE2.rx * 1.1, 11, 0.95);
  for (let t = 0; t <= 1; t += 0.1) {
    const x = CLAW.l[0] + 36 + (CLAW.tip[0] - CLAW.l[0] - 36) * t;
    const y = 226 + (CLAW.tip[1] - 226) * t;
    L.contact(ctx, x - 4, y + 2, 26 * (1 - t * 0.7), 5, 0.5);
  }
  const old: [number, number, number, number][] = [[258, 268, 0.4, 0.55], [236, 286, -0.8, 0.45], [292, 252, 1.9, 0.4], [96, 284, 0.3, 0.6], [60, 270, 2.4, 0.5], [28, 290, -0.4, 0.55]];
  for (const [x, y, a, s] of old) {
    L.contact(ctx, x, y + 3, 9 * s * 1.4, 2.5, 0.7);
    chipShape(ctx, x, y, a, s);
  }
}

function world(ctx: Ctx): void {
  wall(ctx);
  floor(ctx);
  L.surround(ctx, 0.75);
  contacts(ctx);
  const m = ctx.getTransform();
  const toe = bigfoot(Math.max(1, Math.round(Math.hypot(m.a, m.b))));
  toe.draw(ctx);
  toe.canvas.width = toe.canvas.height = 0;
  nailCrack(ctx);
  // the fire's warmth laid over the toe's lit side (added), strongest on the big toe's near flank
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, TOE.x + 50, TOE.y + 10, 110, '#ff8a3a', 0.22);
  ctx.restore();
  brazier(ctx);
  L.bloom(ctx, 0.45, 60);
}

export const CLEAVER_CARD: CardSceneSpec = {
  id: 'cleaver',
  frame: 'window',
  motion: 'idle',
  focus: { x: 230, y: 175, r: 120 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'cleaver', motion: 'sprite', box: CL_BOX, draw: (ctx) => cleaver(ctx) },
    { id: 'clawfront', box: CLAWFRONT_BOX, draw: (ctx) => clawFront(ctx) },
    { id: 'chip', motion: 'sprite', box: CHIP_BOX, draw: (ctx) => chip(ctx) },
    { id: 'bite', motion: 'sprite', box: BITE_BOX, draw: (ctx) => bite(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.26, cool: 0.32, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.5, 0.3),
};

/** The beat (0…1): the cleaver wrenches out of the nail and swings back up, then bites in again at HIT; the chip
 *  flies. */
const OUT = 0.32;
const HIT = 0.56;

/** The cleaver's pivot: the handle's butt (it swings out from the bite round its own grip). */
const PIV = fromCl(HANDLE.to, HANDLE.v);

/** The bite's nine splinters: each one's way out (cos, sin) and speed, worked out once. */
const SPLINTERS: [number, number, number][] = Array.from({ length: 9 }, (_, i) => {
  const a = -0.4 - hash(i, 91) * 1.6;
  return [Math.cos(a), Math.sin(a), 60 + hash(i, 92) * 90];
});

registerCardScene(
  CLEAVER_CARD,
  rareLive({
    loop: 5,
    at: 1.4,
    dur: 2,
    sprites: { cleaver: 1, chip: 1, bite: 1 },
    setup(k) {
      const cl = k.sprite('cleaver');
      const ch = k.sprite('chip');
      const bt = k.sprite('bite');
      cl.pivot = PIV;
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          // out: the blade levered free and swung back up and right; then the swing in, fast, to the bite
          let o = 0;
          if (u < OUT) o = smooth(0, 1, u / OUT);
          else if (u < HIT) {
            const t = (u - OUT) / (HIT - OUT);
            o = 1 - t * t * t;
          }
          cl.rotation = -0.34 * o;
          cl.x = 26 * o;
          cl.y = -10 * o;
          // the still's chip and flash are gone while it's out; at the bite the chip flies from the cut to its place
          if (u < HIT) {
            ch.alpha = Math.max(0, 1 - u / 0.06);
            ch.x = ch.y = 0;
            ch.rotation = 0;
            bt.alpha = Math.max(0, 1 - u / 0.05);
          } else {
            const t = sat((u - HIT) / (1 - HIT));
            const e = 1 - (1 - t) ** 3;
            ch.alpha = 1;
            ch.x = (CHIP_FROM[0] - CHIP_AT[0]) * (1 - e);
            ch.y = (CHIP_FROM[1] - CHIP_AT[1]) * (1 - e);
            ch.rotation = (1 - e) * 2.4;
            bt.alpha = 1;
          }
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < HIT) return;
          // the bite: a flash at the cut and splinters thrown up and right
          const f = flash(u - HIT, 0.3);
          if (f > 0) {
            glowFast(ctx, BITE[0], BITE[1], 80, '#ffb050', 0.6 * f);
            glowFast(ctx, BITE[0], BITE[1], 26, '#fff6d8', 0.9 * f);
          }
          const t = (u - HIT) / (1 - HIT);
          if (t < 0.6) {
            ctx.save();
            ctx.lineCap = 'round';
            ctx.lineWidth = 1.6;
            ctx.globalAlpha = 1 - t / 0.6;
            // one path for each of the two colours
            for (let c = 0; c < 2; c++) {
              ctx.strokeStyle = c ? '#ffe0a0' : '#f0d8a8';
              ctx.beginPath();
              for (let i = c; i < SPLINTERS.length; i += 2) {
                const [cx, cy, sp] = SPLINTERS[i];
                const x = BITE[0] + cx * sp * t;
                const y = BITE[1] + cy * sp * t + 90 * t * t;
                ctx.moveTo(x, y);
                ctx.lineTo(x - cx * 5, y - cy * 5);
              }
              ctx.stroke();
            }
            ctx.restore();
          }
        },
      };
    },
  }),
);
