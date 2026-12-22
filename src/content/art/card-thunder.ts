// Thunder Crust's card (Rare: a still and one idle beat; the feet budget re-gate's TC5, the eel; painted in Rare batch
// 25, 2026-12-17). The card chains lightning from a kill to four more feet, so: in a dark aquarium tank an electric eel
// whose body is a baked pizza crust (a puffed, blistered cornicione, golden where the light catches it) coils across
// the picture and fires from its open mouth; a violet-white bolt chains through exactly four blue-white jellyfish in
// an arc over its coil, each one lit up as the bolt reaches it, each jump leaving from inside a bell and crossing a
// clear gap of open water before it strikes the next. Every few seconds the bolt goes out and fires again, jelly to
// jelly. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the charge in the eel's mouth, violet-white; it and
// the bolt light the crust's near side and rim it violet, the jellies glow from within, and the tank falls away to
// deep teal and black. Glass edges at the sides and the water's silver ceiling frame the tank; no floor, no rocks.
// The eel is painted pixel by pixel as a tube along its spine (its puffs, blisters, char and flour, the glowing
// organ spots down its back, a translucent fin along its belly).
//
// Far to near: the tank, the jellies, the eel (still); the four jumps of the bolt (sprites). Live: each jelly's flash
// as the bolt reaches it, the mouth's flare (top).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { softly } from '../../art/scene/paint';
import { RARE_BUDGET, flash, rareLive } from '../../art/scene/rare';
import { twinkle } from '../../art/scene/treasure';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;

/** The charge in the eel's mouth (the one light). */
const MOUTH: [number, number] = [214, 122];
const L = keyLight({ x: MOUTH[0], y: MOUTH[1], col: '#b47aff', reach: 240, dark: '#020c10', fill: '#0c3e4a', hot: '#f4ecff', rimCol: '#d8b8ff' });

/** The four jellyfish: each bell's middle and radius, in the order the bolt reaches them. */
const JELLY: [number, number, number][] = [
  [250, 70, 24],
  [318, 50, 25],
  [384, 64, 24],
  [422, 110, 23],
];

/** The eel's spine, snout to tail (card units), and its radius along it. */
const SPINE: [number, number][] = [
  [212, 124],
  [190, 142],
  [163, 174],
  [150, 212],
  [172, 246],
  [238, 264],
  [330, 266],
  [418, 252],
  [474, 216],
  [482, 176],
  [456, 148],
  [410, 140],
  [372, 152],
];
const body = (t: number): number => 28 + 2 * Math.sin(t * 9);
/** (continuous: the head swells up into the body, the tail tapers from where the body leaves off) */
const radius = (t: number): number => {
  if (t < 0.05) return 18 + (body(0.05) - 18) * Math.sin((t / 0.05) * Math.PI * 0.5);
  if (t < 0.55) return body(t);
  return 4 + (body(0.55) - 4) * Math.pow((1 - t) / 0.45, 0.8);
};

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

// ——— the spine, sampled ———

/** The spine as a Catmull-Rom curve sampled finely: each sample's point, its tangent, how far along (0 snout … 1 tail). */
const SAMPLES: { x: number; y: number; tx: number; ty: number; t: number }[] = (() => {
  const out: { x: number; y: number; tx: number; ty: number; t: number }[] = [];
  const P = SPINE;
  const n = P.length - 1;
  const per = 40;
  for (let i = 0; i < n; i++) {
    const p0 = P[Math.max(0, i - 1)];
    const p1 = P[i];
    const p2 = P[i + 1];
    const p3 = P[Math.min(n, i + 2)];
    for (let s = 0; s < per; s++) {
      const u = s / per;
      const u2 = u * u;
      const u3 = u2 * u;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
      out.push({ x: f(p0[0], p1[0], p2[0], p3[0]), y: f(p0[1], p1[1], p2[1], p3[1]), tx: 0, ty: 0, t: 0 });
    }
  }
  out.push({ x: P[n][0], y: P[n][1], tx: 0, ty: 0, t: 1 });
  let len = 0;
  const acc = [0];
  for (let i = 1; i < out.length; i++) {
    len += Math.hypot(out[i].x - out[i - 1].x, out[i].y - out[i - 1].y);
    acc.push(len);
  }
  for (let i = 0; i < out.length; i++) {
    const a = out[Math.max(0, i - 1)];
    const b = out[Math.min(out.length - 1, i + 1)];
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    out[i].tx = (b.x - a.x) / l;
    out[i].ty = (b.y - a.y) / l;
    out[i].t = acc[i] / len;
  }
  return out;
})();
const SPINE_LEN = (() => {
  let l = 0;
  for (let i = 1; i < SAMPLES.length; i++) l += Math.hypot(SAMPLES[i].x - SAMPLES[i - 1].x, SAMPLES[i].y - SAMPLES[i - 1].y);
  return l;
})();

/** The open mouth, seen side on: a V from the hinge (deep in the head, under the eye) opening forward past the snout.
 *  It's see-through (no inside of the mouth, no far jaw): the eel isn't painted in it, so the tank shows between the
 *  jaws with the charge in the gap. `hinge`, and the unit directions of the upper (back) jaw's and lower (belly) jaw's
 *  inner edges from it. */
const GAPE = (() => {
  const s = SAMPLES[0];
  // (the eel faces along -tangent at the snout; + across is its belly)
  const fx = -s.tx;
  const fy = -s.ty;
  const px = -fy;
  const py = fx;
  const hinge: [number, number] = [MOUTH[0] - fx * 24 + px, MOUTH[1] - fy * 24 + py];
  const dir = (a: number, b: number): [number, number] => {
    const x = fx * a + px * b;
    const y = fy * a + py * b;
    const l = Math.hypot(x, y);
    return [x / l, y / l];
  };
  return { hinge, up: dir(26, -10), lo: dir(26, 9), f: [fx, fy] as [number, number], p: [px, py] as [number, number] };
})();
/** How far (card units) a point is outside the open mouth's V: negative inside the gap. */
function gapeDist(x: number, y: number): number {
  const dx = x - GAPE.hinge[0];
  const dy = y - GAPE.hinge[1];
  // (each edge's line: + away from the gap, towards its jaw)
  const du = GAPE.up[1] * dx - GAPE.up[0] * dy;
  const dl = GAPE.lo[0] * dy - GAPE.lo[1] * dx;
  return Math.max(du, dl);
}

/** The nearest spine sample to a point (a coarse pass, then the neighbours), with the signed distance across. */
function nearest(x: number, y: number): { i: number; d: number; across: number } {
  let bi = 0;
  let bd = 1e9;
  for (let i = 0; i < SAMPLES.length; i += 6) {
    const s = SAMPLES[i];
    const d = (s.x - x) ** 2 + (s.y - y) ** 2;
    if (d < bd) {
      bd = d;
      bi = i;
    }
  }
  const lo = Math.max(0, bi - 6);
  const hi = Math.min(SAMPLES.length - 1, bi + 6);
  for (let i = lo; i <= hi; i++) {
    const s = SAMPLES[i];
    const d = (s.x - x) ** 2 + (s.y - y) ** 2;
    if (d < bd) {
      bd = d;
      bi = i;
    }
  }
  const s = SAMPLES[bi];
  // across: + to the spine's left as it runs snout to tail (its belly), - its back
  let across = (x - s.x) * -s.ty + (y - s.y) * s.tx;
  // past either end the tube is capped round
  const ahead = (x - s.x) * s.tx + (y - s.y) * s.ty;
  if ((bi === 0 && ahead < 0) || (bi === SAMPLES.length - 1 && ahead > 0)) across = Math.sign(across || 1) * Math.sqrt(bd);
  return { i: bi, d: Math.sqrt(bd), across };
}

// ——— the tank ———

/** The water: deep teal, darker down and away from the charge; the silver ceiling of the water's surface seen from
 *  under it at the top, shafts of light down from it; the glass's two edges at the sides. */
function tank(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, (x, y, o) => {
    const depth = y / H;
    let r = 6 + 10 * (1 - depth);
    let g = 40 + 48 * (1 - depth);
    let b = 52 + 52 * (1 - depth);
    // shafts from the surface, slanting, soft
    const sh = Math.max(0, Math.sin((x + y * 0.35) * 0.045 + fbm(x * 0.01, 0, 2) * 3)) ** 6 * (1 - depth) * 0.6;
    r += 30 * sh;
    g += 70 * sh;
    b += 70 * sh;
    // suspended murk
    const mk = fbm(x * 0.02, y * 0.03, 4);
    r *= 0.8 + 0.4 * mk;
    g *= 0.8 + 0.4 * mk;
    b *= 0.8 + 0.4 * mk;
    // the surface: a rippled silver ceiling at the top, mirroring the water
    const sy = 14 + 2.5 * Math.sin(x * 0.07) + 1.5 * Math.sin(x * 0.19 + 1);
    if (y < sy) {
      const c = 0.5 + 0.5 * Math.sin(x * 0.11 + fbm(x * 0.05, 3, 2) * 6);
      r = 60 + 90 * c;
      g = 120 + 100 * c;
      b = 130 + 100 * c;
    } else if (y < sy + 2) {
      r = g = b = 220;
    }
    // the glass's edges: a thick green-tinted pane edge at each side, bright on its inner face
    for (const [gx, dir] of [[16, 1], [W - 16, -1]] as const) {
      const dx = (x - gx) * dir;
      if (dx < 0) {
        const e = smooth(-16, 0, dx);
        r = 10 + 30 * e;
        g = 46 + 90 * e;
        b = 48 + 80 * e;
      } else if (dx < 3) {
        const e = 1 - dx / 3;
        r += 150 * e;
        g += 200 * e;
        b += 190 * e;
      }
    }
    o[0] = Math.min(255, r);
    o[1] = Math.min(255, g);
    o[2] = Math.min(255, b);
    o[3] = 1;
  });
  // bubbles rising
  ctx.save();
  for (let i = 0; i < 26; i++) {
    const bx = 40 + hash(i, 1) * 480;
    const by = 30 + hash(i, 2) * 250;
    const br = 1 + hash(i, 3) * 3;
    ctx.strokeStyle = rgba('#bff6ff', 0.35);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = rgba('#ffffff', 0.5);
    ctx.fillRect(bx - br * 0.4, by - br * 0.5, 1, 1);
  }
  ctx.restore();
}

// ——— the jellyfish ———

/** A jellyfish lit up by the bolt: a translucent blue-white bell glowing from within, its four-leaf gonads bright, a
 *  frilled margin, oral arms and long trailing tentacles. */
function jelly(ctx: Ctx, x: number, y: number, r: number, k: number): void {
  // tentacles: long thin curves trailing down, swaying
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const tx = x + (i / 8 - 0.5) * r * 1.7;
    const len = r * (2 + hash(i, k) * 1.6);
    const sw = (hash(i, k + 9) - 0.5) * r * 0.8;
    ctx.strokeStyle = rgba('#b8e4ff', 0.45);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(tx, y + r * 0.35);
    ctx.bezierCurveTo(tx + sw, y + r * 0.35 + len * 0.4, tx - sw, y + r * 0.35 + len * 0.7, tx + sw * 0.5, y + r * 0.35 + len);
    ctx.stroke();
  }
  // oral arms: frilly ribbons
  for (let i = 0; i < 4; i++) {
    const ax = x + (i - 1.5) * r * 0.22;
    ctx.strokeStyle = rgba('#e0f2ff', 0.55);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(ax, y + r * 0.3);
    for (let s = 1; s <= 6; s++) ctx.lineTo(ax + Math.sin(s * 1.7 + i) * 2.5, y + r * 0.3 + s * r * 0.24);
    ctx.stroke();
  }
  ctx.restore();
  // the bell: a dome, see-through, brighter at its rim and in its heart
  const bell = () => {
    ctx.beginPath();
    ctx.moveTo(x - r, y + r * 0.3);
    ctx.bezierCurveTo(x - r * 1.05, y - r * 0.9, x + r * 1.05, y - r * 0.9, x + r, y + r * 0.3);
    // the scalloped margin
    for (let i = 8; i >= 0; i--) {
      const mx = x - r + (i / 8) * 2 * r;
      ctx.quadraticCurveTo(mx + r / 8, y + r * 0.45, mx, y + r * 0.3);
    }
    ctx.closePath();
  };
  bell();
  const g = ctx.createRadialGradient(x, y - r * 0.1, r * 0.1, x, y, r * 1.1);
  g.addColorStop(0, rgba('#f4fbff', 0.85));
  g.addColorStop(0.55, rgba('#9cd4ff', 0.45));
  g.addColorStop(0.9, rgba('#5aa8ff', 0.35));
  g.addColorStop(1, rgba('#dff4ff', 0.75));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = rgba('#e8f8ff', 0.9);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // the gonads: a four-leaf ring, glowing
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    ctx.fillStyle = rgba('#c8a8ff', 0.6);
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * r * 0.25, y - r * 0.12 + Math.sin(a) * r * 0.12, r * 0.18, r * 0.11, a, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // the bell's rim, lit by the bolt
  ctx.strokeStyle = rgba('#d8c8ff', 0.85);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x, y + r * 0.25, r * 0.98, -2.9, -0.25);
  ctx.stroke();
  // the bell's shine
  ctx.strokeStyle = rgba('#ffffff', 0.8);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x - r * 0.15, y - r * 0.05, r * 0.62, -2.6, -1.9);
  ctx.stroke();
}

/** A jelly lit from within by the bolt (a sprite over its bell, dark until the bolt reaches it in the beat): a blue
 *  halo round it and a hot heart in the bell. */
function jellyGlow(ctx: Ctx, i: number): void {
  const [x, y, r] = JELLY[i];
  glowAt(ctx, x, y + r * 0.1, r * 2.6, '#6ab8ff', 0.6);
  glowAt(ctx, x, y - r * 0.05, r * 1.3, '#a8dcff', 0.6);
  glowAt(ctx, x, y - r * 0.1, r * 0.5, '#ffffff', 0.7);
}
const glowBox = (i: number) => {
  const [x, y, r] = JELLY[i];
  const R = Math.ceil(r * 2.7);
  // (cut at the window's top: nothing shows above it)
  const y0 = Math.max(0, Math.floor(y - R));
  return { x: Math.floor(x - R), y: y0, w: R * 2, h: Math.floor(y + R) - y0 };
};

// ——— the eel ———

/** The eel pixel by pixel: a tube round its spine; its crust puffed in rolls along it, blistered and charred, floured;
 *  lit by the charge in its mouth and the bolt above (the near side warm gold, a violet rim, a teal shade); its back's
 *  organ spots glowing; a translucent fin along its belly. */
function eelPx(x: number, y: number, o: Float32Array): void {
  const nb = nearest(x, y);
  const s = SAMPLES[nb.i];
  const t = s.t;
  // (well clear of the body and its fin: nothing to paint)
  if (nb.d > radius(t) * 1.6 + 4) return;
  // the open mouth: nothing painted in it, the tank shows through
  const gd = t < 0.1 ? gapeDist(x, y) : 9;
  if (gd < 0) return;
  const along = t * SPINE_LEN;
  // the puffs: the radius swells and pinches along it, like a cornicione's rolls
  const puff = 1 + 0.05 * Math.sin(along * 0.24) + 0.06 * (fbm(along * 0.08, 3, 2) - 0.5);
  const r = radius(t) * puff;
  const w = nb.across / r;
  // the fin along the belly (to the spine's left, + across): a translucent amber ribbon with fine rays
  if (Math.abs(w) >= 1) {
    const r0 = radius(t);
    const fw = (nb.across - r0) / (r0 * 0.5 + 3);
    if (nb.across > 0 && fw > -0.1 && fw < 1 && t > 0.14 && t < 0.95) {
      const rays = 0.85 + 0.15 * Math.sin(along * 1.4);
      const fade = smooth(0.14, 0.24, t) * smooth(0.95, 0.85, t);
      const gl = smooth(280, 60, Math.hypot(x - MOUTH[0], y - MOUTH[1]));
      const edge = smooth(0.82, 0.95, fw) * (1 - smooth(0.95, 1, fw));
      o[0] = 230 * rays + 60 * gl + 30 * edge;
      o[1] = 150 * rays + 40 * gl + 50 * edge;
      o[2] = 90 * rays + 120 * gl + 90 * edge;
      o[3] = (0.4 * (1 - fw * 0.7) + edge * 0.35) * fade * (1 - smooth(0.97, 1, fw));
    }
    return;
  }
  // the tube's normal: across it (w), towards us; the screen's across vector
  const ax = -s.ty;
  const ay = s.tx;
  const nz = Math.sqrt(Math.max(0, 1 - w * w));
  let nx = ax * w;
  let ny = ay * w;
  // the puffs' slopes along it
  const slope = 0.12 * Math.cos(along * 0.24);
  nx += s.tx * slope * nz;
  ny += s.ty * slope * nz;
  // the light: the charge in the mouth (out in front of it) and the bolt above
  const lx = MOUTH[0] - x;
  const ly = MOUTH[1] - y;
  const lz = 60;
  const ll = Math.hypot(lx, ly, lz);
  const fall = 1 / (1 + (ll / 170) ** 2);
  const dif = Math.max(0, (nx * lx + ny * ly + nz * lz) / ll) * fall;
  const top = Math.max(0, -ny * 0.8 + nz * 0.2) * smooth(260, 120, y) * 0.35;
  // the crust: golden, browned in patches, charred blisters, flour
  // (in the picture's own space, so the patterns are smooth)
  const n = fbm(x * 0.05 + 3, y * 0.05, 4);
  const brown = smooth(0.42, 0.78, n) * (0.5 + 0.5 * smooth(-0.2, -0.9, w));
  // blisters: small raised bubbles, a charred top and a pale ring
  const bv = fbm(x * 0.16 + 9, y * 0.16, 3);
  const bl = smooth(0.7, 0.76, bv);
  const ring = smooth(0.64, 0.69, bv) * (1 - bl) * 0.25;
  let cr = 0.95 - brown * 0.3 - bl * 0.45 + ring;
  let cg = 0.66 - brown * 0.25 - bl * 0.38 + ring * 0.8;
  let cb = 0.32 - brown * 0.14 - bl * 0.18 + ring * 0.4;
  const flour = smooth(0.8, 0.86, fbm(x * 0.3, y * 0.3 + 2, 2)) * 0.25;
  cr += flour;
  cg += flour;
  cb += flour;
  // lit: the key's violet-white makes the crust's gold glow warm on the near side; the shade teal
  const amb = 0.2;
  const warm = 0.16 * nz;
  let R = cr * (amb * 0.6 + warm + dif * 2.0 * 1.05 + top * 0.9);
  let G = cg * (amb * 1.1 + warm * 0.9 + dif * 2.0 * 0.92 + top * 0.9);
  let B = cb * (amb * 1.6 + warm * 0.5 + dif * 2.0 * 1.1 + top * 1.1) + 0.03;
  // a violet rim on the edges facing the light
  const facing = (ax * lx + ay * ly) / Math.hypot(lx, ly) * Math.sign(w);
  const rim = smooth(0.7, 0.97, Math.abs(w)) * smooth(0.1, 0.7, facing) * (0.4 + 1.6 * fall);
  R += 0.7 * rim;
  G += 0.5 * rim;
  B += 1.0 * rim;
  // a teal bounce from the water on the shade side
  const bounce = smooth(0.4, 1, Math.abs(w)) * (1 - smooth(0.1, 0.7, facing)) * 0.12;
  G += bounce;
  B += bounce * 1.1;
  // the oily sheen of the light
  const hx = lx / ll;
  const hy = ly / ll;
  const hz = lz / ll + 1;
  const hn = Math.hypot(hx, hy, hz);
  const sp = Math.pow(Math.max(0, (nx * hx + ny * hy + nz * hz) / hn), 24) * fall * 1.4;
  R += sp * 0.9;
  G += sp * 0.8;
  B += sp * 1.0;
  // the organ spots down its back (- across), glowing violet-white
  const per = 19;
  const ph = (((along + 4) % per) + per) % per;
  const sx = (ph - per / 2) / 3.2;
  const sw = (w + 0.6) / 0.14;
  const spot = Math.exp(-(sx * sx + sw * sw)) * smooth(0.02, 0.07, t) * smooth(0.82, 0.7, t);
  R += spot * 0.95;
  G += spot * 0.8;
  B += spot * 1.1;
  // the jaws' inner edges along the gap: a lit pink gum, inked at the edge
  const gum = smooth(3.2, 1.6, gd) * smooth(0.3, 1.2, gd);
  R = R * (1 - gum * 0.6) + gum * 0.6 * 0.95;
  G = G * (1 - gum * 0.6) + gum * 0.6 * 0.5;
  B = B * (1 - gum * 0.6) + gum * 0.6 * 0.62;
  // the ink line round it, and along the gap's edges
  const ink = Math.max(smooth(0.9, 0.99, Math.abs(w)) * (1 - rim * 0.6), smooth(1.1, 0.4, gd) * 0.9);
  R = R * (1 - ink) + 0.02 * ink;
  G = G * (1 - ink) + 0.04 * ink;
  B = B * (1 - ink) + 0.06 * ink;
  o[0] = Math.min(255, R * 255);
  o[1] = Math.min(255, G * 255);
  o[2] = Math.min(255, B * 255);
  o[3] = sat((1 - Math.abs(w)) * r * 1.2 + 0.2);
}

/** The head's face: its gaping mouth at the snout with the charge in it, an eye behind it, a gill slit. */
function face(ctx: Ctx): void {
  const s = SAMPLES[0];
  // the eel faces along -tangent at the snout
  const fx = -s.tx;
  const fy = -s.ty;
  const px = -fy;
  const py = fx;
  // the mouth: open, see-through (the eel's pixels leave its V out); only a little dark in the corner where the jaws
  // meet, and little crust teeth on both jaws' inner edges, pointing into the gap
  const [hx, hy] = GAPE.hinge;
  ctx.fillStyle = rgba('#12061c', 0.85);
  ctx.beginPath();
  ctx.moveTo(hx - fx * 1.5, hy - fy * 1.5);
  ctx.lineTo(hx + GAPE.up[0] * 7, hy + GAPE.up[1] * 7);
  ctx.quadraticCurveTo(hx + fx * 4, hy + fy * 4, hx + GAPE.lo[0] * 7, hy + GAPE.lo[1] * 7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2dcb0';
  ctx.strokeStyle = rgba('#2a1208', 0.8);
  ctx.lineWidth = 0.6;
  for (const [d, k] of [[GAPE.up, 1], [GAPE.lo, -1]] as const) {
    // (into the gap: from the upper jaw towards the belly, from the lower towards the back)
    const ix = px * k;
    const iy = py * k;
    for (let i = 0; i < 4; i++) {
      const l = 10 + i * 4.6;
      const bx = hx + d[0] * l;
      const by = hy + d[1] * l;
      ctx.beginPath();
      ctx.moveTo(bx - d[0] * 1.4, by - d[1] * 1.4);
      ctx.lineTo(bx + ix * 3.2 + d[0] * 0.6, by + iy * 3.2 + d[1] * 0.6);
      ctx.lineTo(bx + d[0] * 1.6, by + d[1] * 1.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  // the charge: a violet-white ball in its jaws (its glow lies on the water behind, eel())
  glowAt(ctx, MOUTH[0], MOUTH[1], 13, '#f8f2ff', 1);
  twinkle(ctx, MOUTH[0], MOUTH[1], 30, 1, 0.2, '#f6eeff');
  // the eye: behind the mouth on its back side, glaring, rimmed violet
  const ex = s.x - fx * 26 - px * 11;
  const ey = s.y - fy * 26 - py * 11;
  ctx.fillStyle = '#fff8e8';
  ctx.beginPath();
  ctx.ellipse(ex, ey, 6.5, 5.5, Math.atan2(fy, fx), 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#1a0a06';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#140818';
  ctx.beginPath();
  ctx.arc(ex + fx * 2.2, ey + fy * 2.2, 2.8, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ex + fx * 2.2 - 1.6, ey + fy * 2.2 - 1.8, 1.4, 1.4);
  // a frown over it
  ctx.strokeStyle = '#3a1a0a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ex - fx * 7 - px * 6, ey - fy * 7 - py * 6);
  ctx.lineTo(ex + fx * 6 - px * 3, ey + fy * 6 - py * 3);
  ctx.stroke();
  // the gill slit
  ctx.strokeStyle = rgba('#2a1208', 0.8);
  ctx.lineWidth = 1.5;
  const gx = s.x - fx * 58;
  const gy = s.y - fy * 58;
  ctx.beginPath();
  ctx.arc(gx, gy, 10, Math.atan2(fy, fx) - 0.7, Math.atan2(fy, fx) + 0.5);
  ctx.stroke();
}

const EEL_BOX = { x: 100, y: 100, w: 420, h: 200 };

function eel(ctx: Ctx): void {
  // the charge's light thrown on the water round the head
  L.pool(ctx, MOUTH[0] + 10, MOUTH[1] + 30, 140, 90, 0.18);
  // the coil's shadow in the water behind it, away from the charge: a soft dark band along its spine
  softly(ctx, { x: 90, y: 100, w: 450, h: 200 }, (c) => {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = rgba('#00080c', 0.55);
    c.lineWidth = 46;
    c.beginPath();
    SAMPLES.forEach((p, i) => (i ? c.lineTo(p.x + 7, p.y + 12) : c.moveTo(p.x + 7, p.y + 12)));
    c.stroke();
  }, 0.25);
  // the charge's glow on the water round its head: behind the eel, so the open jaws stand dark against it and it
  // shows through the gap between them
  glowAt(ctx, MOUTH[0], MOUTH[1], 90, '#9a50ff', 0.45);
  glowAt(ctx, MOUTH[0], MOUTH[1], 40, '#c08aff', 0.7);
  glowAt(ctx, MOUTH[0], MOUTH[1], 26, '#d8b8ff', 0.5);
  pixels(ctx, EEL_BOX, eelPx);
  face(ctx);
}

function world(ctx: Ctx): void {
  tank(ctx);
  L.surround(ctx, 0.55);
  JELLY.forEach(([x, y, r], i) => jelly(ctx, x, y, r, i * 7 + 3));
  eel(ctx);
  L.bloom(ctx, 0.3, 50);
}

// ——— the bolt ———

/** A jump of the bolt from a to b: a jagged path (seeded), stopping short of each end by `gap`. */
function boltPts(a: [number, number], b: [number, number], seed: number, gapA: number, gapB: number): [number, number][] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = Math.hypot(dx, dy);
  const ux = dx / l;
  const uy = dy / l;
  const x0 = a[0] + ux * gapA;
  const y0 = a[1] + uy * gapA;
  const x1 = b[0] - ux * gapB;
  const y1 = b[1] - uy * gapB;
  const n = 9;
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const off = i === 0 || i === n ? 0 : (hash(i, seed) - 0.5) * 18 * Math.sin(t * Math.PI);
    // a slight bow upwards
    const bow = -Math.sin(t * Math.PI) * l * 0.12;
    pts.push([x0 + (x1 - x0) * t - uy * (off + bow), y0 + (y1 - y0) * t + ux * (off + bow)]);
  }
  return pts;
}

/** The four jumps: from the mouth to the first jelly, then jelly to jelly. */
const JUMPS: [number, number][][] = JELLY.map(([x, y, r], i) => {
  const from: [number, number] = i === 0 ? MOUTH : [JELLY[i - 1][0], JELLY[i - 1][1]];
  const fromGap = i === 0 ? 6 : JELLY[i - 1][2] * 0.7;
  return boltPts(from, [x, y], i * 13 + 5, fromGap, r + 6);
});

function stroke(ctx: Ctx, pts: [number, number][], w: number, col: string): void {
  ctx.lineWidth = w;
  ctx.strokeStyle = col;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

function jumpBox(i: number): { x: number; y: number; w: number; h: number } {
  const pts = JUMPS[i];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const pad = 20;
  const x0 = Math.floor(Math.min(...xs)) - pad;
  const y0 = Math.floor(Math.min(...ys)) - pad;
  return { x: x0, y: y0, w: Math.ceil(Math.max(...xs)) + pad - x0, h: Math.ceil(Math.max(...ys)) + pad - y0 };
}

/** One jump of the bolt, painted: a violet glow, a lilac body and a white heart, a small fork, the spark where it
 *  lands. Added light. */
function jump(ctx: Ctx, i: number): void {
  const pts = JUMPS[i];
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter';
  softly(ctx, jumpBox(i), (c) => {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    stroke(c, pts, 22, rgba('#7a3aff', 0.4));
    stroke(c, pts, 9, rgba('#a070ff', 0.55));
  }, 0.3, 'lighter');
  stroke(ctx, pts, 7, rgba('#b890ff', 0.75));
  stroke(ctx, pts, 3.8, rgba('#eadcff', 0.95));
  stroke(ctx, pts, 1.8, '#ffffff');
  // a fork off its middle
  const m = pts[4];
  const fk: [number, number][] = [m, [m[0] + 7, m[1] - 9], [m[0] + 4, m[1] - 16]];
  stroke(ctx, fk, 1.2, rgba('#d8c4ff', 0.8));
  const e = pts[pts.length - 1];
  glowAt(ctx, e[0], e[1], 7, '#ffffff', 0.9);
  // the strike into the bell: a few short bright tendrils across the last gap
  const [jx, jy, jr] = JELLY[i];
  const a0 = Math.atan2(e[1] - jy, e[0] - jx);
  for (let s = -1; s <= 1; s++) {
    const a = a0 + s * 0.35;
    const tip: [number, number] = [jx + Math.cos(a) * jr * 0.85, jy + Math.sin(a) * jr * 0.85];
    const mid: [number, number] = [(e[0] + tip[0]) / 2 + s * 2, (e[1] + tip[1]) / 2 - 2];
    stroke(ctx, [e, mid, tip], 1, rgba('#f2eaff', 0.85));
  }
  ctx.restore();
}

export const THUNDER_CARD: CardSceneSpec = {
  id: 'thunder',
  frame: 'window',
  motion: 'idle',
  focus: { x: 282, y: 140, r: 125 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    ...JELLY.map((_, i) => ({ id: `glow${i}`, motion: 'sprite' as const, box: glowBox(i), draw: (ctx: Ctx) => jellyGlow(ctx, i) })),
    ...JUMPS.map((_, i) => ({ id: `jump${i}`, motion: 'sprite' as const, box: jumpBox(i), draw: (ctx: Ctx) => jump(ctx, i) })),
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.2, cool: 0.3, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.45, 0.45),
};

/** The beat (0…1): the bolt goes out, the mouth flares, then the bolt reaches each jelly in turn (at HITS). */
const HITS = [0.3, 0.42, 0.54, 0.66];

registerCardScene(
  THUNDER_CARD,
  rareLive({
    loop: 5,
    at: 1.4,
    dur: 2.2,
    sprites: { jump0: 1, jump1: 1, jump2: 1, jump3: 1, glow0: 1, glow1: 1, glow2: 1, glow3: 1 },
    setup(k) {
      const js = JUMPS.map((_, i) => k.sprite(`jump${i}`));
      const gs = JELLY.map((_, i) => k.sprite(`glow${i}`));
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          for (let i = 0; i < js.length; i++) {
            js[i].alpha = u < 0.06 ? 1 - u / 0.06 : u < HITS[i] ? 0 : Math.min(1, (u - HITS[i]) / 0.03);
            gs[i].alpha = u < 0.08 ? 1 - u / 0.08 : u < HITS[i] ? 0 : Math.min(1, (u - HITS[i]) / 0.05);
          }
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // the mouth's charge flares before it fires
          const ch = u < HITS[0] ? smooth(0.1, HITS[0], u) : flash(u - HITS[0], 0.2);
          if (ch > 0) glowFast(ctx, MOUTH[0], MOUTH[1], 60, '#b47aff', 0.6 * ch);
          for (let i = 0; i < JELLY.length; i++) {
            const [x, y, r] = JELLY[i];
            const f = flash(u - HITS[i], 0.22);
            if (f > 0) {
              glowFast(ctx, x, y, r * 3.4, '#8ac8ff', 0.6 * f);
              glowFast(ctx, x, y - r * 0.1, r * 1.2, '#f4fbff', 0.8 * f);
            }
          }
        },
      };
    },
  }),
);
