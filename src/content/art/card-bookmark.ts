// Mark of the Peel's card (Rare: a still and one idle beat; the gate's MP2, the searchlight, with the pilot's re-check:
// the searchlight's circle the light, hard white, the yard in navy; painted in Rare batch 15,
// 2026-12-15, the foot-as-subject pilot; finished in Rare batch 16 under the Epic feet bar). The card marks the foot it smacks: it takes more for a while. A prison yard at
// night: a searchlight (its lamp leaning in at the top left) has snapped onto one foot creeping across the yard,
// and it stands frozen in the hard white circle, toes splayed, a ball and chain at its ankle; the empty yard, the fence
// and the mist round the circle (no other foot: the filler-feet run, 2026-12-22). Every few seconds the light snaps on again: a flash, the iris closing on it, the foot
// flinching.
//
// Lit with the kit's lighting pass (keyLight): the searchlight is the one light, a hard white beam from the front,
// above and to the left; the yard falls away into a navy night. The yard, the cell block, the sky and the beam's haze
// are traced pixel by pixel (the asphalt's aggregate, cracks, patches and a worn yellow line in perspective, lit only
// inside the beam, the hero's shadow thrown back across it from the foot's own silhouette); the fence, its razor wire
// and the tower are painted over it; the hero is the game's Tattoo Tony lit by the beam (`hero`), its far side split
// off in a hard, cool terminator (the kit's `terminator`).
//
// Far to near: the sky, the cell block, the yard and the beam (traced), the tower, the fence and the wire, the mist at
// its foot, the beam's haze, the circle's bright rim, the hero's contact, the ball and chain, the lamp
// and its glare (all still); the hero foot with its shackle and chain (a sprite). Live: the snap's flash, the iris and
// the rim ringing (top), the foot's flinch.

import { type CardSceneSpec } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFoot, terminator } from '../../art/scene/litFoot';
import { smooth } from '../../art/scene/paint';
import { RARE_BUDGET, ambientMotes, flash, rareLive, rise, spring } from '../../art/scene/rare';
import { pose, pxPerUnit } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const C = cardCache('bookmark');

const W = 560;
const H = 300;
const TAU = Math.PI * 2;

type V3 = [number, number, number];
type RGB = [number, number, number];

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
const norm3 = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const tone = (v: number): number => (v < 180 ? v : 255 - 75 * Math.exp(-(v - 180) / 75));

// ——— the camera (world: x right, y up, z away; the yard at y 0, the hero's sole at the origin; a unit is the hero
// foot's width). A shift lens: the camera looks level (verticals stay upright, the foot front-on), its horizon high. ———

const FL = 520;
const EYE: V3 = [0, 1.0, -4];
const HZ = 100;
const CX = 280;

/** A world point on screen. */
function proj(x: number, y: number, z: number): [number, number] {
  const d = z - EYE[2];
  return [CX + (FL * (x - EYE[0])) / d, HZ + (FL * (EYE[1] - y)) / d];
}

// ——— the beam ———

/** The searchlight: the way to it (from the front, above, a little left), the beam's axis (through `A0`) and radius. */
const LD = norm3([-0.62, 0.62, -0.48]);
const A0: V3 = [0.15, 0.32, 0.1];
const RB = 1.04;
/** How far a world point is from the beam's axis. */
function beamDist(x: number, y: number, z: number): number {
  const vx = x - A0[0];
  const vy = y - A0[1];
  const vz = z - A0[2];
  const al = vx * LD[0] + vy * LD[1] + vz * LD[2];
  return Math.sqrt(Math.max(0, vx * vx + vy * vy + vz * vz - al * al));
}
/** The beam's light at a distance from its axis: a hard edge, a hot middle, the bright ring a searchlight's lens throws. */
function beamAt(d: number): number {
  const u = d / RB;
  if (u > 1.03) return 0;
  const edge = smooth(1.012, 0.992, u);
  return edge * (1 - 0.3 * u * u + 0.34 * Math.exp(-(((u - 0.95) / 0.03) ** 2)));
}
/** The beam's edge on the yard at `s` times its radius: the circle's outline (card units), traced round its axis. */
function circleAt(s: number, n = 48): [number, number][] {
  // two directions across the beam
  const ux = norm3([LD[2], 0, -LD[0]]);
  const vx = norm3([LD[1] * ux[2] - LD[2] * ux[1], LD[2] * ux[0] - LD[0] * ux[2], LD[0] * ux[1] - LD[1] * ux[0]]);
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const ox = A0[0] + RB * s * (Math.cos(a) * ux[0] + Math.sin(a) * vx[0]);
    const oy = A0[1] + RB * s * (Math.cos(a) * ux[1] + Math.sin(a) * vx[1]);
    const oz = A0[2] + RB * s * (Math.cos(a) * ux[2] + Math.sin(a) * vx[2]);
    const t = -oy / LD[1];
    pts.push(proj(ox + LD[0] * t, 0, oz + LD[2] * t));
  }
  return pts;
}

/** Where the beam's axis meets the yard: the middle of the circle. */
const SPOT: V3 = [A0[0] - (A0[1] / LD[1]) * LD[0], 0, A0[2] - (A0[1] / LD[1]) * LD[2]];

const LIGHT: RGB = [1.0, 0.98, 0.95];
const FILL: RGB = [0.16, 0.22, 0.42];

// ——— the hero ———

/** The hero: its sole (card units) and width; frozen, toes splayed. */
const FOOT = { x: 280, y: 234, w: 162 };
const POSE = pose({ curl: -0.55, wiggle: [-0.75, 0.6, -0.5, 0.7, -0.6] });
/** Tattoo Tony: a con in the yard. */
const HERO = 'tony';
/** The toes' band (of the foot's width, up from the sole) and how much the instep above it is foreshortened. */
const TOE_BAND = 0.3;
const INSTEP = 0.74;
const FOOT_BOX = { x: FOOT.x - 112, y: 0, w: 224, h: FOOT.y + 10 };

/** The ball and its chain: the ball's centre (world) and radius; the shackle on the ankle (card units). */
const BALL: V3 = [-0.72, 0.17, -0.52];
const BALL_R = 0.17;
const CUFF = { x: FOOT.x - 4, y: FOOT.y - FOOT.w * (TOE_BAND + (1.2 - TOE_BAND) * INSTEP), rx: 37, ry: 12 };

/** The searchlight on the hero: from the front, above, a little left; its shade the yard's navy; a navy rim behind. */
const SPOT_LIGHT: FootLight = {
  key: { from: [-0.7, -0.6], lit: '#fffaf4', shade: '#5a5288' },
  wash: '#fff6ee',
  bounce: { col: '#f4d8c0', a: 0.25, h: 0.3 },
  rims: [
    { from: [-0.85, -0.5], col: '#fff6ec', a: 0.75, w: 3.5 },
    { from: [0.95, 0.1], col: '#3a56c8', a: 0.6, w: 3 },
  ],
};

interface Hero {
  /** The hero foot in screen space over FOOT_BOX, lit by the beam: its canvas and its texels a unit. */
  canvas: HTMLCanvasElement;
  k: number;
  /** Its alpha over FOOT_BOX (for its shadow). */
  alpha: Uint8ClampedArray;
}
const heroC = C.slot<Hero>();

/** The hero foot, painted once at `k` texels a unit: the game's Tattoo Tony at its pose, lit by the beam pixel by pixel
 *  (in it the searchlight's white, out of it the yard's navy: the beam's hard edge runs across the shin). */
function hero(k: number): Hero {
  if (heroC.v && heroC.v.k === k) return heroC.v;
  const lf: LitFoot = litFoot(HERO, POSE, FOOT.w, { leg: 300, light: SPOT_LIGHT, res: k, flip: true });
  const B = FOOT_BOX;
  const cw = Math.ceil(B.w * k);
  const ch = Math.ceil(B.h * k);
  // drawn first on a taller canvas (its leg reaching above the box), then its instep foreshortened into the box: seen
  // from a little above, the top of the foot runs back away from us and the toes stand bigger in front of it
  const extra = Math.ceil(FOOT.w * 0.4 * k);
  const [tv, tx] = makeCanvas(cw, ch + extra);
  tx.setTransform(k, 0, 0, k, -B.x * k, -B.y * k + extra);
  drawLitFoot(tx, lf, { tilt: 0, sx: 1, sy: 1, lift: 0 }, FOOT.x, FOOT.y, FOOT.w);
  const [cv, cx] = makeCanvas(cw, ch);
  const sole = (FOOT.y - B.y) * k;
  const toe = sole - FOOT.w * TOE_BAND * k;
  const ank = sole - FOOT.w * 1.22 * k;
  const nk = toe - (toe - ank) * INSTEP;
  // (the toes as they are; the instep squeezed between the toes' tops and the ankle; the leg on up, moved down)
  cx.drawImage(tv, 0, toe + extra, cw, ch - toe, 0, toe, cw, ch - toe);
  cx.drawImage(tv, 0, ank + extra, cw, toe - ank, 0, nk, cw, toe - nk);
  cx.drawImage(tv, 0, extra - (ank - nk), cw, ank + (ank - nk), 0, 0, cw, nk);
  tv.width = tv.height = 0;
  const img = cx.getImageData(0, 0, cw, ch);
  const d = img.data;
  const [nr, ng, nb] = [0.2, 0.24, 0.42];
  const zf = -0.1;
  const dz = zf - EYE[2];
  for (let j = 0; j < ch; j++) {
    const sy = B.y + (j + 0.5) / k;
    const wy = EYE[1] - ((sy - HZ) * dz) / FL;
    for (let i = 0; i < cw; i++) {
      const q = (j * cw + i) * 4;
      if (!d[q + 3]) continue;
      const sx = B.x + (i + 0.5) / k;
      const wx = EYE[0] + ((sx - CX) * dz) / FL;
      const b = Math.min(1, beamAt(beamDist(wx, wy, zf)) * 1.05);
      // out of the beam, only the yard's navy on it
      const o = 1 - b;
      d[q] = d[q] * (b + o * nr);
      d[q + 1] = d[q + 1] * (b + o * ng);
      d[q + 2] = d[q + 2] * (b + o * nb);
    }
  }
  split(d, cw, ch, k);
  cx.putImageData(img, 0, 0);
  finish(cx, cw, ch, k, d);
  const alpha = new Uint8ClampedArray(cw * ch);
  for (let i = 0; i < alpha.length; i++) alpha[i] = d[i * 4 + 3];
  return (heroC.v = { canvas: cv, k, alpha });
}

/** The searchlight's hard terminator (the kit's `terminator`): the far side (away from the light, on the right) a flat,
 *  cool shade, the split bending out towards the edge above and below the foot's widest part. */
function split(d: Uint8ClampedArray, cw: number, ch: number, k: number): void {
  const sole = (FOOT.y - FOOT_BOX.y) * k;
  const top = sole - FOOT.w * (TOE_BAND + (1.2 - TOE_BAND) * INSTEP) * k;
  terminator(d, cw, ch, { at: 0.6, depth: 0.58, lift: 0.2, shade: [0.5, 0.4, 0.68], bend: { mid: (sole + top) / 2, half: (sole - top) / 2, k: 0.1 } });
}

/** The foot finished for its size, on its own canvas (`px` its pixels before): its toes found from the bottom of its
 *  silhouette; a short crease over each toe's root; one shine on the big toe; its toes darkening where they press the
 *  yard. */
function finish(x: Ctx, cw: number, ch: number, k: number, px: Uint8ClampedArray): void {
  const s = (FOOT.w / 220) * k;
  const soleJ = (FOOT.y - FOOT_BOX.y) * k;
  // the silhouette's lowest row in each column, near the sole
  const b = new Float32Array(cw).fill(NaN);
  for (let i = 0; i < cw; i++) {
    for (let j = Math.min(ch - 1, Math.ceil(soleJ + 4 * s)); j > soleJ - 70 * s; j--) {
      if (px[(j * cw + i) * 4 + 3] > 140) {
        b[i] = j;
        break;
      }
    }
  }
  const sb = Float32Array.from(b, (_, i) => {
    let t = 0;
    let n = 0;
    for (let e = -2; e <= 2; e++) {
      const v = b[i + e];
      if (v !== undefined && !Number.isNaN(v)) {
        t += v;
        n++;
      }
    }
    return n ? t / n : NaN;
  });
  const notches: number[] = [];
  const r = Math.max(2, Math.round(8 * s));
  const r2 = Math.max(4, Math.round(24 * s));
  for (let i = r; i < cw - r; i++) {
    if (Number.isNaN(sb[i])) continue;
    let isMin = true;
    for (let e = -r; e <= r && isMin; e++) if (sb[i + e] < sb[i] || Number.isNaN(sb[i + e])) isMin = false;
    if (!isMin) continue;
    let l = 0;
    let rr = 0;
    for (let e = 1; e <= r2; e++) {
      if (!Number.isNaN(sb[i - e])) l = Math.max(l, sb[i - e] - sb[i]);
      if (!Number.isNaN(sb[i + e])) rr = Math.max(rr, sb[i + e] - sb[i]);
    }
    if (l > 3 * s && rr > 3 * s && (!notches.length || i - notches[notches.length - 1] > r)) notches.push(i);
  }
  let L0 = 0;
  while (L0 < cw && Number.isNaN(sb[L0])) L0++;
  let R0 = cw - 1;
  while (R0 > 0 && Number.isNaN(sb[R0])) R0--;
  const bounds = [L0, ...notches, R0];
  const toes: [number, number, number][] = [];
  for (let t = 0; t + 1 < bounds.length; t++) {
    let best = bounds[t];
    for (let i = bounds[t]; i <= bounds[t + 1]; i++) if (sb[i] > sb[best]) best = i;
    toes.push([best, sb[best], bounds[t + 1] - bounds[t]]);
  }
  const fx = FOOT.x - FOOT_BOX.x;
  const top = soleJ - FOOT.w * (TOE_BAND + (1.2 - TOE_BAND) * INSTEP) * k;
  x.save();
  x.globalCompositeOperation = 'source-atop';
  // the leg falling into the night as it rises (the beam is brightest low, at the yard)
  const lg = x.createLinearGradient(0, top + 6 * k, 0, 0);
  lg.addColorStop(0, rgba('#0a0e28', 0));
  lg.addColorStop(1, rgba('#0a0e28', 0.55));
  x.fillStyle = lg;
  x.fillRect(0, 0, cw, top + 6 * k);
  // the searchlight's hot wash across the top of the foot, towards the light
  x.globalCompositeOperation = 'lighter';
  const hw = x.createRadialGradient((fx - FOOT.w * 0.12) * k, top + FOOT.w * 0.4 * k, 0, (fx - FOOT.w * 0.12) * k, top + FOOT.w * 0.4 * k, FOOT.w * 0.4 * k);
  hw.addColorStop(0, rgba('#fff4ea', 0.3));
  hw.addColorStop(1, rgba('#fff4ea', 0));
  x.fillStyle = hw;
  x.fillRect(0, 0, cw, ch);
  // each toe a round form: lit on its upper left, shaded on its lower right, its tip flushed (the blood under thin skin)
  for (const [tx, ty, tw] of toes) {
    x.globalCompositeOperation = 'source-atop';
    const fl = x.createRadialGradient(tx, ty - tw * 0.25, 0, tx, ty - tw * 0.25, tw * 0.55);
    fl.addColorStop(0, rgba('#e0606a', 0.22));
    fl.addColorStop(1, rgba('#e0606a', 0));
    x.fillStyle = fl;
    x.fillRect(tx - tw, ty - tw, tw * 2, tw * 1.4);
    const cy = ty - tw * 0.45;
    const hl = x.createRadialGradient(tx - tw * 0.2, cy - tw * 0.2, 0, tx - tw * 0.2, cy - tw * 0.2, tw * 0.45);
    hl.addColorStop(0, rgba('#fff0e4', 0.32));
    hl.addColorStop(1, rgba('#fff0e4', 0));
    x.globalCompositeOperation = 'lighter';
    x.fillStyle = hl;
    x.fillRect(tx - tw, cy - tw, tw * 2, tw * 2);
    const sh = x.createRadialGradient(tx + tw * 0.28, cy + tw * 0.25, 0, tx + tw * 0.28, cy + tw * 0.25, tw * 0.5);
    sh.addColorStop(0, rgba('#3a2448', 0.45));
    sh.addColorStop(1, rgba('#3a2448', 0));
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = sh;
    x.fillRect(tx - tw, cy - tw, tw * 2, tw * 2);
  }
  x.globalCompositeOperation = 'source-atop';
  // a short crease over each toe's root (a fold where it joins the foot: short, never down the toe)
  x.lineCap = 'round';
  for (const [tx, ty, tw] of toes) {
    const rt = ty - tw * 1.05;
    for (const [dy, a, lw] of [[0, 0.42, 1.8], [tw * 0.16, 0.22, 1.2]] as const) {
      x.strokeStyle = rgba('#5a3440', a);
      x.lineWidth = lw * s;
      x.beginPath();
      x.moveTo(tx - tw * 0.24, rt + dy + tw * 0.06);
      x.quadraticCurveTo(tx, rt + dy - tw * 0.05, tx + tw * 0.24, rt + dy + tw * 0.06);
      x.stroke();
    }
  }
  // the notches' tops: a dark tuck where each toe parts from the next
  const tw0 = toes.reduce((a, t) => a + t[2], 0) / Math.max(1, toes.length);
  for (const i of notches) {
    const y0 = sb[i];
    const gg = x.createRadialGradient(i, y0 - 2 * s, 0, i, y0 - 2 * s, 9 * s);
    gg.addColorStop(0, rgba('#22101c', 0.85));
    gg.addColorStop(1, rgba('#22101c', 0));
    x.fillStyle = gg;
    x.fillRect(i - 10 * s, y0 - 13 * s, 20 * s, 17 * s);
    // the gap running up between the two toes, fading where they join the foot
    const lg2 = x.createLinearGradient(0, y0, 0, y0 - tw0 * 0.8);
    lg2.addColorStop(0, rgba('#2a1220', 0.7));
    lg2.addColorStop(1, rgba('#2a1220', 0));
    x.strokeStyle = lg2;
    x.lineWidth = Math.max(1.2, 2.2 * s);
    x.beginPath();
    x.moveTo(i, y0);
    x.lineTo(i - 1.5 * s, y0 - tw0 * 0.8);
    x.stroke();
  }
  // a small glint on each lesser toe's nail (the big toe has its own below)
  x.globalCompositeOperation = 'lighter';
  const bigW = Math.max(...toes.map((t) => t[2]));
  for (const [tx, ty, tw] of toes) {
    if (tw === bigW) continue;
    x.fillStyle = rgba('#ffffff', 0.5);
    x.beginPath();
    x.ellipse(tx - tw * 0.1, ty - tw * 0.32, tw * 0.11, tw * 0.045, -0.2, 0, TAU);
    x.fill();
  }
  x.globalCompositeOperation = 'source-atop';
  // the shackle's shadow, curving round the ankle under it
  const cg = x.createRadialGradient((CUFF.x - FOOT_BOX.x) * k, (CUFF.y + CUFF.ry + 2) * k, 0, (CUFF.x - FOOT_BOX.x) * k, (CUFF.y + CUFF.ry + 2) * k, CUFF.rx * k);
  cg.addColorStop(0, rgba('#1a1030', 0.6));
  cg.addColorStop(0.6, rgba('#1a1030', 0.3));
  cg.addColorStop(1, rgba('#1a1030', 0));
  x.fillStyle = cg;
  x.save();
  x.translate((CUFF.x - FOOT_BOX.x) * k, (CUFF.y + CUFF.ry + 2) * k);
  x.scale(1, 0.32);
  x.translate(-(CUFF.x - FOOT_BOX.x) * k, -(CUFF.y + CUFF.ry + 2) * k);
  x.fillRect(0, 0, cw, ch * 4);
  x.restore();
  // one main shine, on the big toe's top towards the light, and a glint on its nail
  const big = toes.reduce((a, t) => (t[2] > a[2] ? t : a), toes[0]);
  if (big) {
    const [tx, ty, tw] = big;
    x.globalCompositeOperation = 'lighter';
    const sg = x.createRadialGradient(tx - tw * 0.16, ty - tw * 0.66, 0, tx - tw * 0.16, ty - tw * 0.66, tw * 0.32);
    sg.addColorStop(0, rgba('#ffffff', 0.7));
    sg.addColorStop(0.5, rgba('#ffffff', 0.22));
    sg.addColorStop(1, rgba('#ffffff', 0));
    x.fillStyle = sg;
    x.fillRect(tx - tw * 0.5, ty - tw * 1.05, tw, tw * 0.8);
    x.fillStyle = rgba('#ffffff', 0.75);
    x.beginPath();
    x.ellipse(tx - tw * 0.12, ty - tw * 0.3, tw * 0.13, tw * 0.05, -0.2, 0, TAU);
    x.fill();
  }
  x.restore();
}

/** The hero's alpha at a card point (0…1). */
function heroAlpha(h: Hero, sx: number, sy: number): number {
  const i = Math.floor((sx - FOOT_BOX.x) * h.k);
  const j = Math.floor((sy - FOOT_BOX.y) * h.k);
  const cw = Math.ceil(FOOT_BOX.w * h.k);
  if (i < 0 || j < 0 || i >= cw || j >= Math.ceil(FOOT_BOX.h * h.k)) return 0;
  return h.alpha[j * cw + i] / 255;
}

// ——— the traced world: sky, cell block, yard, beam ———

/** The cell block across the yard: its front's distance and height; its windows. */
const BLOCK_Z = 13;
const BLOCK_H = 3.4;

function sky(dy: number, dx: number, out: RGB): void {
  const u = sat((0.25 - dy) / 0.4);
  out[0] = 6 + 10 * (1 - u);
  out[1] = 10 + 14 * (1 - u);
  out[2] = 26 + 26 * (1 - u);
  // stars
  const si = Math.floor(dx * 300);
  const sj = Math.floor(dy * 300);
  const hs = hash(si, sj + 991);
  if (hs > 0.996) {
    const b = (hs - 0.996) * 250 * 90;
    out[0] += b * 0.8;
    out[1] += b * 0.85;
    out[2] += b;
  }
}

/** The cell block's front at (x, y): concrete in courses, dark barred windows, a few lit low and warm. */
function block(x: number, y: number, out: RGB): void {
  const n = fbm(x * 1.5, y * 1.5);
  let v = 0.075 + 0.04 * n;
  // courses
  const cy = y / 0.4;
  if (Math.abs(cy - Math.round(cy)) < 0.04) v *= 0.7;
  // stains running down from the roof
  v *= 1 - 0.3 * smooth(0.55, 0.8, vnoise(x * 4, 1)) * smooth(BLOCK_H - 1.6, BLOCK_H, y);
  let r = v * 0.85;
  let g = v * 0.95;
  let b = v * 1.25;
  // windows: rows of narrow slots
  const wx = (x + 30) / 1.1;
  const fx = wx - Math.floor(wx);
  const row = Math.floor((y - 0.5) / 1.0);
  const fy = (y - 0.5) / 1.0 - row;
  if (row >= 0 && row < 3 && fx > 0.42 && fx < 0.58 && fy > 0.25 && fy < 0.78) {
    const on = hash(Math.floor(wx), row + 40) > 0.88;
    const bar = Math.abs(((fx - 0.42) / 0.16) * 3 - Math.round(((fx - 0.42) / 0.16) * 3)) < 0.12;
    if (on && !bar) {
      r = 0.32;
      g = 0.22;
      b = 0.12;
    } else {
      r = 0.03;
      g = 0.035;
      b = 0.06;
    }
  }
  out[0] = r * 255;
  out[1] = g * 255;
  out[2] = b * 255;
}

/** The yard's height at (x, z): the asphalt's aggregate and its wear. */
function yardH(x: number, z: number): number {
  return fbm(x * 9, z * 9) * 0.01 + smooth(0.62, 0.8, vnoise(x * 24, z * 24)) * 0.004;
}

/** The yard's colour (0…1 albedo) at (x, z), `far` its distance (detail fades with it). */
function yardAlbedo(x: number, z: number, far: number, out: RGB): void {
  const det = sat(1.6 - far / 7);
  let v = 0.4 + 0.1 * (fbm(x * 2.2, z * 2.2) - 0.5);
  // the slabs' joints, a little chipped
  const sx2 = (x + 0.37) / 1.4;
  const sz2 = (z + 0.55) / 1.4;
  const jx = Math.abs(sx2 - Math.round(sx2)) * 1.4;
  const jz = Math.abs(sz2 - Math.round(sz2)) * 1.4;
  const jw = 0.012 + 0.008 * vnoise(x * 20, z * 20);
  const joint = smooth(jw + 0.006, jw, Math.min(jx, jz));
  v *= 1 - 0.7 * joint;
  // each slab its own shade, stains and tyre-dark smears
  v *= 0.9 + 0.2 * hash(Math.round(sx2) + 50, Math.round(sz2) + 9);
  v *= 1 - 0.25 * smooth(0.55, 0.75, fbm(x * 0.9 + 21, z * 1.6));
  // aggregate: light and dark stones
  const hs = vnoise(x * 24 + 3, z * 24 + 1);
  v += (smooth(0.7, 0.85, hs) * 0.05 - smooth(0.3, 0.15, hs) * 0.05) * det;
  // repair patches, darker and smoother
  const pt = fbm(x * 0.8 + 3, z * 0.8 + 11);
  const patch = smooth(0.6, 0.62, pt);
  v = v * (1 - patch * 0.35);
  let r = v * 0.96;
  let g = v * 0.97;
  let b = v * 1.04;
  // cracks: thin dark lines where the noise crosses its middle
  const cn = fbm(x * 1.3 + 7, z * 1.3 + 2);
  const cw = Math.abs(cn - 0.5);
  if (cw < 0.008 * det + 0.002) {
    const e = smooth(0.008, 0.002, cw) * det;
    r *= 1 - 0.45 * e;
    g *= 1 - 0.45 * e;
    b *= 1 - 0.42 * e;
  }
  out[0] = r;
  out[1] = g;
  out[2] = b;
}

/** The ball's shadow: is the ray from (x, 0, z) towards the light blocked by it? (soft at its edge) */
function ballShadow(x: number, z: number): number {
  const ox = x - BALL[0];
  const oy = -BALL[1];
  const oz = z - BALL[2];
  const b = ox * LD[0] + oy * LD[1] + oz * LD[2];
  if (b > 0) return 1;
  const d2 = ox * ox + oy * oy + oz * oz - b * b;
  return smooth(BALL_R * 0.92, BALL_R * 1.04, Math.sqrt(Math.max(0, d2)));
}

const albedo: RGB = [0, 0, 0];

/** One card point of the traced world: the sky, the cell block or the yard, and the beam's haze in front of it. */
function traceAt(sx: number, sy: number, h: Hero, out: RGB, haze: RGB): void {
  const rd = norm3([(sx - CX) / FL, (HZ - sy) / FL, 1]);
  // what it hits: the yard, else the block, else the sky
  const tg = rd[1] < 0 ? -EYE[1] / rd[1] : Infinity;
  const tb = (BLOCK_Z - EYE[2]) / rd[2];
  let tHit = Infinity;
  if (tg < tb) {
    tHit = tg;
    const x = EYE[0] + rd[0] * tg;
    const z = EYE[2] + rd[2] * tg;
    yardAlbedo(x, z, tg, albedo);
    // its normal from its height
    const e = 0.004;
    const h0 = yardH(x, z);
    const nx = -(yardH(x + e, z) - h0) / e;
    const nz = -(yardH(x, z + e) - h0) / e;
    const n = norm3([nx, 1, nz]);
    // the beam on it, blocked by the hero (its silhouette found where the ray to the light crosses its plane) and the ball
    let lit = beamAt(beamDist(x, 0, z));
    if (lit > 0) {
      if (z > -0.1) {
        const t = (-0.1 - z) / LD[2];
        const [px, py] = proj(x + LD[0] * t, LD[1] * t, -0.1);
        lit *= 1 - heroAlpha(h, px, py) * 0.96;
      }
      lit *= ballShadow(x, z);
    }
    const dif = Math.max(0, dot(n, LD)) * lit * 2.9;
    // the beam's middle runs a touch warm (the arc's colour), its edge cold white
    const core = Math.exp(-((beamDist(x, 0, z) / RB) ** 2) * 2.5);
    // the yard's own night: the sky's navy, darker near the fence and the block
    const amb = 0.4 * (0.7 + 0.3 * n[1]) * (1 - 0.35 * smooth(1.6, 2.4, z));
    out[0] = albedo[0] * (LIGHT[0] * (1 + 0.1 * core) * dif + FILL[0] * amb) * 255;
    out[1] = albedo[1] * (LIGHT[1] * (1 + 0.03 * core) * dif + FILL[1] * amb) * 255;
    out[2] = albedo[2] * (LIGHT[2] * (1 - 0.1 * core) * dif + FILL[2] * amb) * 255;
  } else {
    const y = EYE[1] + rd[1] * tb;
    if (y < BLOCK_H) {
      tHit = tb;
      block(EYE[0] + rd[0] * tb, y, out);
    } else sky(rd[1], rd[0], out);
  }
  // the beam's haze: how far the ray runs inside the beam before it hits something
  const mx = EYE[0] - A0[0];
  const my = EYE[1] - A0[1];
  const mz = EYE[2] - A0[2];
  const mL = mx * LD[0] + my * LD[1] + mz * LD[2];
  const rL = dot(rd, LD);
  const px = mx - mL * LD[0];
  const py = my - mL * LD[1];
  const pz = mz - mL * LD[2];
  const qx = rd[0] - rL * LD[0];
  const qy = rd[1] - rL * LD[1];
  const qz = rd[2] - rL * LD[2];
  const a = qx * qx + qy * qy + qz * qz;
  const b = 2 * (px * qx + py * qy + pz * qz);
  const c = px * px + py * py + pz * pz - RB * RB;
  const disc = b * b - 4 * a * c;
  haze[0] = haze[1] = haze[2] = 0;
  if (disc > 0) {
    const s = Math.sqrt(disc);
    const t0 = Math.max(0, (-b - s) / (2 * a));
    const t1 = Math.min(tHit, (-b + s) / (2 * a));
    if (t1 > t0) {
      // denser low down, where the yard's dust hangs; brighter along the beam's middle
      const tm = (t0 + t1) / 2;
      const hy = EYE[1] + rd[1] * tm;
      const len = t1 - t0;
      const dust = 0.6 + 0.4 * fbm((EYE[0] + rd[0] * tm) * 3, hy * 3);
      const v = len * 60 * (0.55 + 0.45 * Math.exp(-hy * 0.6)) * dust;
      haze[0] = v * LIGHT[0];
      haze[1] = v * LIGHT[1];
      haze[2] = v * LIGHT[2];
    }
  }
  out[0] = tone(out[0]);
  out[1] = tone(out[1]);
  out[2] = tone(out[2]);
}

const SS: [number, number][] = [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]];

function traced(ctx: Ctx): HTMLCanvasElement {
  const k = Math.min(2, pxPerUnit(ctx));
  const h = hero(k);
  const w = Math.ceil(W * k);
  const hh = Math.ceil(H * k);
  const [cv, cg] = makeCanvas(w, hh);
  const [hv, hg] = makeCanvas(w, hh);
  const img = cg.createImageData(w, hh);
  const himg = hg.createImageData(w, hh);
  const d = img.data;
  const hd = himg.data;
  const rgb: RGB = [0, 0, 0];
  const hz: RGB = [0, 0, 0];
  for (let j = 0; j < hh; j++) {
    for (let i = 0; i < w; i++) {
      // four samples a texel (the yard's grain runs fine near the horizon)
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (const [ox, oy] of SS) {
        traceAt((i + ox) / k, (j + oy) / k, h, rgb, hz);
        r += rgb[0];
        g += rgb[1];
        b += rgb[2];
        a += hz[0];
      }
      const q = (j * w + i) * 4;
      d[q] = r / 4;
      d[q + 1] = g / 4;
      d[q + 2] = b / 4;
      d[q + 3] = 255;
      hd[q] = 255;
      hd[q + 1] = 255;
      hd[q + 2] = 255;
      hd[q + 3] = Math.min(255, a / 4);
    }
  }
  cg.putImageData(img, 0, 0);
  hg.putImageData(himg, 0, 0);
  ctx.drawImage(cv, 0, 0, W, H);
  cv.width = cv.height = 0;
  return hv;
}

// ——— painted over: the fence, the wire, the tower ———

/** The fence: its line across the yard (world z), its height; posts every so often. */
const FENCE_Z = 2.6;
const FENCE_H = 1.75;
/** The searchlight's lamp in the corner: where its face is held at least (card units), its lens's radius and its turn
 *  (facing down to the right, at the foot). */
const LAMP = { x: 80, y: 40, r: 40, rot: 0.55 };

function fence(ctx: Ctx): void {
  const [, yb] = proj(0, 0, FENCE_Z);
  const [, yt] = proj(0, FENCE_H, FENCE_Z);
  const s = FL / (FENCE_Z - EYE[2]);
  ctx.save();
  // the chain-link mesh: diamonds, galvanised, catching only the night and a little of the circle's bounce
  const m = 0.13 * s;
  ctx.beginPath();
  for (let x = -m * 4; x < W + (yb - yt); x += m) {
    ctx.moveTo(x, yt);
    ctx.lineTo(x - (yb - yt), yb);
    ctx.moveTo(x - (yb - yt), yt);
    ctx.lineTo(x, yb);
  }
  ctx.save();
  ctx.rect(0, yt, W, yb - yt);
  ctx.clip();
  ctx.strokeStyle = rgba('#5a6a96', 0.2);
  ctx.lineWidth = 0.7;
  ctx.stroke();
  // the circle's light bouncing up onto its foot
  const g = ctx.createRadialGradient(FOOT.x + 10, yb, 4, FOOT.x + 10, yb, 150);
  g.addColorStop(0, rgba('#e8ecff', 0.6));
  g.addColorStop(0.5, rgba('#e8ecff', 0.18));
  g.addColorStop(1, rgba('#e8ecff', 0));
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.beginPath();
  ctx.rect(0, yt, W, yb - yt);
  ctx.clip();
  ctx.strokeStyle = g;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  for (let x = -m * 4; x < W + (yb - yt); x += m) {
    ctx.moveTo(x, yt);
    ctx.lineTo(x - (yb - yt), yb);
    ctx.moveTo(x - (yb - yt), yt);
    ctx.lineTo(x, yb);
  }
  ctx.stroke();
  ctx.restore();
  // posts and the top rail
  for (let xw = -6; xw <= 6; xw += 2.4) {
    const [px] = proj(xw, 0, FENCE_Z);
    const g2 = ctx.createLinearGradient(px - 2.5, 0, px + 2.5, 0);
    g2.addColorStop(0, '#2a3456');
    g2.addColorStop(0.35, '#5a6890');
    g2.addColorStop(1, '#141a30');
    ctx.fillStyle = g2;
    ctx.fillRect(px - 2.5, yt - 4, 5, yb - yt + 4);
  }
  const rg = ctx.createLinearGradient(0, yt - 3, 0, yt + 2);
  rg.addColorStop(0, '#46527a');
  rg.addColorStop(1, '#1a2240');
  ctx.fillStyle = rg;
  ctx.fillRect(0, yt - 3, W, 4);
  // razor wire: a coil along the top, its loops catching the sky
  const R = 13;
  for (let i = 0; i < 46; i++) {
    const x = -10 + i * 13;
    ctx.strokeStyle = rgba('#8090b8', 0.55);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(x, yt - R - 2, R * 0.55, R, 0.25, 0, TAU);
    ctx.stroke();
    // barbs
    ctx.strokeStyle = rgba('#a0b0d8', 0.6);
    ctx.beginPath();
    for (let t = 0; t < 4; t++) {
      const a = t * 1.6 + i;
      const bx = x + Math.cos(a) * R * 0.55;
      const by = yt - R - 2 + Math.sin(a) * R;
      ctx.moveTo(bx - 1.8, by - 1);
      ctx.lineTo(bx + 1.8, by + 1);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** A guard tower far off to the left, against the sky: its legs, its cabin with a dark window, its roof. */
function tower(ctx: Ctx): void {
  const [x0, yb] = proj(-5.2, 0, 11);
  const [x1] = proj(-4.0, 0, 11);
  const [, yc] = proj(0, 5.2, 11);
  const [, yr] = proj(0, 6.2, 11);
  ctx.save();
  ctx.fillStyle = '#0a1024';
  ctx.strokeStyle = '#0a1024';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0 + 6, yb);
  ctx.lineTo(x0 + 14, yc);
  ctx.moveTo(x1 - 6, yb);
  ctx.lineTo(x1 - 14, yc);
  ctx.moveTo(x0 + 8, (yb + yc) / 2);
  ctx.lineTo(x1 - 9, (yb + yc) / 2 - 14);
  ctx.stroke();
  ctx.fillRect(x0, yc - 24, x1 - x0, 26);
  ctx.beginPath();
  ctx.moveTo(x0 - 6, yc - 22);
  ctx.lineTo((x0 + x1) / 2, yr);
  ctx.lineTo(x1 + 6, yc - 22);
  ctx.fill();
  ctx.fillStyle = '#1c2a50';
  ctx.fillRect(x0 + 5, yc - 18, x1 - x0 - 10, 8);
  ctx.restore();
}

// ——— the ball and chain ———

function ballAndChain(ctx: Ctx): void {
  const [bx, by] = proj(BALL[0], BALL[1], BALL[2]);
  const r = (BALL_R * FL) / (BALL[2] - EYE[2]);
  const [, gy] = proj(BALL[0], 0, BALL[2]);
  // its contact on the yard
  L.contact(ctx, bx + 2, gy, r * 0.9, r * 0.22, 0.9);
  // the ball: cast iron, lit hard from the upper left, a navy rim, rust and pits
  ctx.save();
  const g = ctx.createRadialGradient(bx - r * 0.42, by - r * 0.5, r * 0.05, bx, by, r * 1.05);
  g.addColorStop(0, '#8a8c96');
  g.addColorStop(0.35, '#3a3c48');
  g.addColorStop(0.8, '#121420');
  g.addColorStop(1, '#1a2450');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, TAU);
  ctx.fill();
  ctx.clip();
  for (let i = 0; i < 40; i++) {
    const a = hash(i, 3) * TAU;
    const rr = Math.sqrt(hash(i, 4)) * r;
    ctx.fillStyle = rgba(hash(i, 5) > 0.5 ? '#5a3a22' : '#0a0a10', 0.35);
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * rr, by + Math.sin(a) * rr, 0.8 + hash(i, 6) * 1.6, 0, TAU);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba('#ffffff', 0.75);
  ctx.beginPath();
  ctx.ellipse(bx - r * 0.4, by - r * 0.48, r * 0.18, r * 0.11, -0.6, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#06080f';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, TAU);
  ctx.stroke();
}

/** The chain's path (card units): from the shackle's front, down over the instep and the big toe's outer edge to the
 *  yard, and along it to the ball's ring. */
function chainPath(): [number, number][] {
  const [bx, by] = proj(BALL[0], BALL[1], BALL[2]);
  const r = (BALL_R * FL) / (BALL[2] - EYE[2]);
  return [[CUFF.x - 14, CUFF.y + CUFF.ry + 2], [CUFF.x - 30, CUFF.y + 52], [FOOT.x - 64, FOOT.y - 48], [FOOT.x - 76, FOOT.y - 4], [bx + r * 0.95, by + r * 0.35]];
}

/** The chain: iron links along its path, each lit from the upper left, alternate links seen edge-on. */
function chain(ctx: Ctx): void {
  const P = chainPath();
  // (points evenly along it: a Catmull-Rom through the path, sampled finely, then walked a link at a time)
  const fine: [number, number][] = [];
  for (let s = 0; s + 1 < P.length; s++) {
    const p0 = P[Math.max(0, s - 1)];
    const p1 = P[s];
    const p2 = P[s + 1];
    const p3 = P[Math.min(P.length - 1, s + 2)];
    for (let i = 0; i < 20; i++) {
      const t = i / 20;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      fine.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  fine.push(P[P.length - 1]);
  const step = 8.5;
  let acc = 0;
  let n = 0;
  for (let i = 1; i < fine.length; i++) {
    const [x0, y0] = fine[i - 1];
    const [x1, y1] = fine[i];
    const seg = Math.hypot(x1 - x0, y1 - y0);
    acc += seg;
    if (acc < step) continue;
    acc = 0;
    const ang = Math.atan2(y1 - y0, x1 - x0);
    const edge = n++ % 2 === 1;
    const lr = 5.6;
    ctx.save();
    ctx.translate(x1, y1);
    ctx.rotate(ang);
    const ry = edge ? lr * 0.28 : lr * 0.62;
    ctx.strokeStyle = '#0a0c16';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 0, lr, ry, 0, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = edge ? '#6a6e7e' : '#8a8e9e';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.strokeStyle = rgba('#f4f6ff', 0.9);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(0, 0, lr, ry, 0, Math.PI * 1.05, Math.PI * 1.6);
    ctx.stroke();
    ctx.restore();
  }
}

/** The shackle round the ankle: an iron cuff, lit from the upper left, its hinge and rivet. */
function cuff(ctx: Ctx): void {
  const { x, y, rx, ry } = CUFF;
  ctx.save();
  const g = ctx.createLinearGradient(x - rx, 0, x + rx, 0);
  g.addColorStop(0, '#9a9ca8');
  g.addColorStop(0.3, '#d8dae4');
  g.addColorStop(0.65, '#4a4c58');
  g.addColorStop(1, '#1a2040');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y + 5, rx, ry, 0, 0, Math.PI);
  ctx.lineTo(x - rx, y - 5);
  ctx.ellipse(x, y - 5, rx, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#06080f';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // its lower edge caught hard by the beam on the lit side, cool on the far side; the hinge and two rivets
  const eg = ctx.createLinearGradient(x - rx, 0, x + rx, 0);
  eg.addColorStop(0, rgba('#ffffff', 0.95));
  eg.addColorStop(0.55, rgba('#ffffff', 0.5));
  eg.addColorStop(0.7, rgba('#5a6ab0', 0.5));
  eg.addColorStop(1, rgba('#5a6ab0', 0.3));
  ctx.strokeStyle = eg;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(x, y + 4, rx - 1, ry, 0, Math.PI * 0.08, Math.PI * 0.92);
  ctx.stroke();
  ctx.fillStyle = '#20263c';
  ctx.fillRect(x + rx * 0.42, y - 4, 6, 10 + ry * 0.9);
  for (const [rx0, ry0] of [[-0.55, 0.62], [0.05, 0.98]] as const) {
    const px = x + rx * rx0;
    const py = y + ry * ry0;
    ctx.fillStyle = '#3a3e4c';
    ctx.beginPath();
    ctx.arc(px, py, 2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.85);
    ctx.beginPath();
    ctx.arc(px - 0.6, py - 0.6, 0.8, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// ——— the picture ———

/** The one light: the searchlight's circle round the hero, hard white; the yard a navy night. */
const [LX, LY] = proj(SPOT[0], 0.55, SPOT[2]);
const L = keyLight({ x: LX, y: LY, col: '#f2f4ff', reach: 230, dark: '#040818', fill: '#24346a', hot: '#ffffff', rimCol: '#ffffff' });

function world(ctx: Ctx): void {
  const haze = traced(ctx);
  tower(ctx);
  fence(ctx);
  fog(ctx);
  L.surround(ctx, 0.3);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.85;
  ctx.drawImage(haze, 0, 0, W, H);
  ctx.restore();
  haze.width = haze.height = 0;
  ring(ctx);
  puddle(ctx);
  contact(ctx);
  ballAndChain(ctx);
  glare(ctx);
}

/** A rain puddle out on the dark yard at the right, past the circle: black water holding a cool sliver of the sky's navy
 *  along its far edge and two glints of the searchlight. */
function puddle(ctx: Ctx): void {
  const [x, y, rx, ry] = [478, 262, 46, 7];
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, -0.03, 0, TAU);
  ctx.fillStyle = rgba('#02040c', 0.6);
  ctx.fill();
  ctx.clip();
  const g = ctx.createLinearGradient(0, y - ry, 0, y + ry);
  g.addColorStop(0, rgba('#5a6ab0', 0.5));
  g.addColorStop(0.35, rgba('#1a2450', 0.25));
  g.addColorStop(1, rgba('#000000', 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - rx, y - ry, rx * 2, ry * 2);
  ctx.restore();
  ctx.strokeStyle = rgba('#8a9ae0', 0.45);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, -0.03, Math.PI * 1.08, Math.PI * 1.75);
  ctx.stroke();
  glowFast(ctx, x - 18, y - 3, 5, '#e8eeff', 0.7);
  glowFast(ctx, x + 10, y - 4, 3, '#e8eeff', 0.5);
}

/** The searchlight itself, at the top left where the beam comes in: the lamp's steel drum leaning into the picture, its
 *  lens blazing (the Fresnel rings, a hot core), the glare round it and a few streaks across the night. */
/** The lamp's face on the screen: where the beam's axis leaves the top of the picture, pulled in so the face shows. */
const LAMP_AT = ((): [number, number] => {
  const t = (EYE[1] + (HZ * (A0[2] - EYE[2])) / FL - A0[1]) / LD[1];
  const [gx, gy] = proj(A0[0] + LD[0] * t, A0[1] + LD[1] * t, A0[2] + LD[2] * t);
  return [Math.max(LAMP.x, gx), Math.max(LAMP.y, gy)];
})();

function glare(ctx: Ctx): void {
  const [gx, gy] = LAMP_AT;
  const { r, rot } = LAMP;
  glowAt(ctx, gx, gy, 170, '#c8d4ff', 0.3);
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(rot);
  // the drum behind the lens: dark steel, seen a little from its side, a navy rim from the sky
  ctx.fillStyle = '#0c1226';
  ctx.beginPath();
  ctx.ellipse(-r * 0.42, -r * 0.05, r * 0.98, r * 1.08, 0, 0, TAU);
  ctx.fill();
  const dg = ctx.createLinearGradient(-r * 1.4, 0, r * 0.2, 0);
  dg.addColorStop(0, '#1a2440');
  dg.addColorStop(0.55, '#2c3858');
  dg.addColorStop(1, '#0c1226');
  ctx.fillStyle = dg;
  ctx.fillRect(-r * 0.42, -r * 1.08, r * 0.42, r * 2.16);
  // its cooling fins
  ctx.strokeStyle = rgba('#5a6c9c', 0.55);
  ctx.lineWidth = 1.2;
  for (let i = 1; i < 6; i++) {
    const fx = -r * 0.42 + (i / 6) * r * 0.42;
    ctx.beginPath();
    ctx.ellipse(fx - r * 0.2, 0, r * 0.12, r * 1.04, 0, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
  }
  // the bezel: a steel ring, lit on its lower right by its own spill
  const bg = ctx.createLinearGradient(0, -r, 0, r);
  bg.addColorStop(0, '#2a3456');
  bg.addColorStop(0.6, '#8a96bc');
  bg.addColorStop(1, '#dfe6ff');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.5, r * 1.1, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#05070f';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // the lens: white-hot, its Fresnel rings, a core
  const lg = ctx.createRadialGradient(r * 0.05, 0, 0, 0, 0, r * 0.95);
  lg.addColorStop(0, '#ffffff');
  lg.addColorStop(0.35, '#f4f7ff');
  lg.addColorStop(0.75, '#c4d0fa');
  lg.addColorStop(1, '#7484c4');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.ellipse(r * 0.04, 0, r * 0.4, r * 0.92, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#8090c8', 0.45);
  ctx.lineWidth = 1;
  for (const f of [0.82, 0.64, 0.46]) {
    ctx.beginPath();
    ctx.ellipse(r * 0.04, 0, r * 0.4 * f, r * 0.92 * f, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
  glowAt(ctx, gx, gy, 60, '#ffffff', 0.75);
  glowAt(ctx, gx, gy, 24, '#ffffff', 0.9);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [ang, len, a] of [[0.55, 220, 0.24], [0.9, 140, 0.16], [0.25, 160, 0.14], [-0.2, 110, 0.12]] as const) {
    const g = ctx.createLinearGradient(gx, gy, gx + Math.cos(ang) * len, gy + Math.sin(ang) * len);
    g.addColorStop(0, rgba('#eef2ff', a));
    g.addColorStop(1, rgba('#eef2ff', 0));
    ctx.strokeStyle = g;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(ang) * len, gy + Math.sin(ang) * len);
    ctx.stroke();
  }
  ctx.restore();
}

/** A low mist along the fence's foot, between the wall and the yard: the night's navy, lifted a little. */
function fog(ctx: Ctx): void {
  const [, yb] = proj(0, 0, FENCE_Z);
  const g = ctx.createLinearGradient(0, yb - 40, 0, yb + 12);
  g.addColorStop(0, rgba('#5a6aa0', 0));
  g.addColorStop(0.7, rgba('#5a6aa0', 0.22));
  g.addColorStop(1, rgba('#5a6aa0', 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, yb - 40, W, 52);
}

/** The circle's hard rim on the yard: the lens's bright ring, a thin white line round the light's edge. */
function ring(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#ffffff', 0.3);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  circleAt(0.99).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

/** The hero's contact on the yard: a hard dark line under its toes, the shadow thrown right, away from the light. */
function contact(ctx: Ctx): void {
  const { x, y, w } = FOOT;
  ctx.save();
  ctx.filter = 'blur(1px)';
  ctx.fillStyle = rgba('#05070f', 0.95);
  ctx.beginPath();
  ctx.ellipse(x + w * 0.06, y + 1, w * 0.46, 3.5, 0, 0, TAU);
  ctx.fill();
  ctx.filter = 'blur(4px)';
  ctx.fillStyle = rgba('#05070f', 0.55);
  ctx.beginPath();
  ctx.ellipse(x + w * 0.2, y - 2, w * 0.5, 9, -0.05, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function heroFoot(ctx: Ctx): void {
  const k = Math.min(2, pxPerUnit(ctx));
  const h = hero(k);
  ctx.drawImage(h.canvas, FOOT_BOX.x, FOOT_BOX.y, FOOT_BOX.w, FOOT_BOX.h);
  cuff(ctx);
  const P = chainPath();
  ctx.save();
  ctx.filter = 'blur(1.5px)';
  ctx.strokeStyle = rgba('#05070f', 0.7);
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(P[3][0] + 2, P[3][1] + 4);
  ctx.lineTo(P[4][0] + 2, P[4][1] + 4);
  ctx.stroke();
  ctx.restore();
  chain(ctx);
}

export const BOOKMARK_CARD: CardSceneSpec = {
  id: 'bookmark',
  frame: 'window',
  motion: 'idle',
  focus: { x: 286, y: 170, r: 120 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'foot', motion: 'sprite', box: FOOT_BOX, draw: (ctx) => heroFoot(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.1, cool: 0.25 }),
  shade: L.shade({ w: W, h: H }, 0.5, 0.3),
};

/** The beat's length (s): its ramps at the edges are 0.1 s of it. */
const DUR = 1.4;

/** The circle's middle on the yard (the beam's axis lands there). */
const SPOT_AT = proj(SPOT[0], 0, SPOT[2]);

/** Whether (x, y) is on the hero, its leg or the ball (soft-edged, 0 clear … 1 on it): the beam's dust stays off them. */
function onHero(x: number, y: number): number {
  const leg = sat(Math.min(x - 222, 336 - x) / 10) * sat((96 - y) / 10);
  const foot = sat(1 - (Math.hypot((x - FOOT.x + 4) / 92, (y - 168) / 86) - 1) * 8);
  const ball = sat(1 - (Math.hypot(x - 172, y - 222) - 32) / 8);
  return Math.max(leg, foot, ball);
}

/** One moth, front-on to us, its four wings and its body one outline (a body tapering to the tail, the wings swept
 *  out from its shoulders), the wings' spread `s` (1 open … about 0.2 edge-on in the beat of its wings). */
function moth(ctx: Ctx, x: number, y: number, z: number, s: number, rot: number, body: string, edge: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(z, z);
  const w = 4.6 * s;
  ctx.beginPath();
  ctx.moveTo(0, -2.2);
  // the right forewing out from the shoulder to its tip and back along its trailing edge to the hindwing
  ctx.bezierCurveTo(w * 0.4, -2.8, w * 0.95, -2.6, w, -1.2);
  ctx.bezierCurveTo(w * 0.9, -0.2, w * 0.5, 0, w * 0.42, 0.3);
  ctx.bezierCurveTo(w * 0.7, 1.2, w * 0.5, 2.4, w * 0.18, 1.9);
  // the tail
  ctx.quadraticCurveTo(0.4, 2.6, 0, 3.4);
  ctx.quadraticCurveTo(-0.4, 2.6, -w * 0.18, 1.9);
  ctx.bezierCurveTo(-w * 0.5, 2.4, -w * 0.7, 1.2, -w * 0.42, 0.3);
  ctx.bezierCurveTo(-w * 0.5, 0, -w * 0.9, -0.2, -w, -1.2);
  ctx.bezierCurveTo(-w * 0.95, -2.6, -w * 0.4, -2.8, 0, -2.2);
  ctx.closePath();
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 0.5;
  ctx.stroke();
  // shaded inside the one outline: the furry body down its middle, the fold between fore and hind wings
  ctx.strokeStyle = rgba(edge === body ? '#000000' : '#1a1d2c', 0.45);
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, -1.8);
  ctx.lineTo(0, 2.6);
  ctx.stroke();
  ctx.lineWidth = 0.4;
  ctx.beginPath();
  ctx.moveTo(w * 0.15, 0.1);
  ctx.lineTo(w * 0.42, 0.3);
  ctx.moveTo(-w * 0.15, 0.1);
  ctx.lineTo(-w * 0.42, 0.3);
  ctx.stroke();
  ctx.restore();
}

/** The ambient (all loop, under the beat): moths circling the searchlight's lens, dark against its white face and lit
 *  pale out of it, wings beating, hidden behind the lamp's drum as they go round it; and dust drifting down the beam. */
function bookmarkAmbient(k: CardLive) {
  const [gx, gy] = LAMP_AT;
  const dust = ambientMotes({
    box: { x: 0, y: 20, w: 470, h: 250 },
    n: 80,
    down: true,
    cross: 1,
    size: [1, 2.1],
    col: '#f4f6ff',
    a: 1,
    // lit in the beam (from the lens to the circle round the hero), brighter near the lens; none on the hero
    lit: (x, y) => {
      const ax = SPOT_AT[0] - gx;
      const ay = SPOT_AT[1] - gy;
      const l2 = ax * ax + ay * ay;
      const t = ((x - gx) * ax + (y - gy) * ay) / l2;
      if (t <= 0.08 || t >= 1.05) return 0;
      const d = Math.abs((x - gx) * ay - (y - gy) * ax) / Math.sqrt(l2);
      const hw = 24 + t * 150;
      return sat((hw - d) / 30) * sat((t - 0.08) / 0.12) * (1 - 0.5 * t) * (1 - onHero(x, y));
    },
    calm: k.calm,
  });
  // each loops and doubles back in the air before the lens (whole cycles a loop: a Lissajous path, its own flutter on
  // top), never behind the lamp
  const MOTHS = Array.from({ length: k.calm ? 2 : 4 }, (_, i) => ({
    fx: [2, 3, 1, 2][i],
    fy: [3, 2, 2, 5][i],
    ph: [0.1, 0.45, 0.7, 0.3][i],
    ax: [34, 44, 52, 30][i],
    ay: [26, 30, 22, 34][i],
    cx: gx + [34, 46, 58, 30][i],
    cy: gy + [30, 22, 44, 40][i],
    beat: 37 + i * 6,
    wob: 5 + i,
    z: 1.5 + 0.2 * (i % 2),
  }));
  return {
    draw(ctx: Ctx, p: number) {
      dust.draw?.(ctx, p, -1);
      for (const m of MOTHS) {
        const x = m.cx + Math.sin(TAU * (m.fx * p + m.ph)) * m.ax + Math.sin(TAU * m.wob * p + m.ph * 9) * 3;
        const y = m.cy + Math.sin(TAU * (m.fy * p + m.ph * 1.7)) * m.ay + Math.cos(TAU * (m.wob + 3) * p + m.ph * 5) * 4;
        // banking into its sideways flight
        const vx = m.fx * m.ax * Math.cos(TAU * (m.fx * p + m.ph));
        const flap = Math.abs(Math.cos(TAU * m.beat * p));
        // dark against the lens, lit pale out of it
        const nearLens = sat(1 - (Math.hypot(x - gx, y - gy) - LAMP.r * 0.6) / 22);
        const body = mix('#dde4f6', '#20243a', nearLens);
        const edge = rgba(mix('#ffffff', '#0a0c18', nearLens), 0.7);
        const z = m.z * (0.9 + 0.1 * Math.sin(TAU * (m.fx * p + m.ph) + 1));
        moth(ctx, x, y, z, 0.35 + 0.65 * flap, Math.tanh(vx / 120) * 0.35, body, edge);
        if (nearLens < 0.5) glowFast(ctx, x, y, 8 * z, '#dfe6ff', 0.22 * (1 - nearLens * 2));
      }
    },
  };
}

registerCardScene(
  BOOKMARK_CARD,
  rareLive({
    loop: 5,
    at: 1.4,
    dur: DUR,
    sprites: { foot: 1 },
    ambient: bookmarkAmbient,
    setup(k) {
      const foot = k.sprite('foot');
      foot.pivot = [FOOT.x, FOOT.y];
      return {
        beat(u) {
          // the light snaps on: the foot jolts, squashed, and rings back
          const s = spring(Math.max(0, u - 0.15) / 0.85, 3);
          foot.scaleX = 1 + 0.14 * s;
          foot.scaleY = 1 - 0.14 * s;
          foot.y = -14 * Math.max(0, s);
        },
        draw(ctx, u) {
          // the iris snapping in onto him from wide, a ring of hard light, then the circle flaring
          const [sx, sy] = proj(SPOT[0], 0, SPOT[2]);
          const close = sat(u / 0.16);
          if (close < 1) {
            const sc = 1 + 1.1 * (1 - close) ** 2;
            const pts = circleAt(sc);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            // (faded in over the beat's first 0.1 s)
            ctx.strokeStyle = rgba('#eef2ff', 0.55 * (0.4 + 0.6 * close) * rise(u, 0.1 / DUR));
            ctx.lineWidth = 3;
            ctx.beginPath();
            pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
            ctx.closePath();
            ctx.stroke();
            ctx.restore();
          }
          const f = flash(Math.max(0, u - 0.15), 0.45);
          if (f > 0) {
            glowFast(ctx, sx - 10, sy + 4, 200, '#eef2ff', 0.5 * f);
            // the circle's rim ringing hard white as it lands
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = rgba('#ffffff', 0.7 * f);
            ctx.lineWidth = 4;
            ctx.beginPath();
            circleAt(1).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
            ctx.closePath();
            ctx.stroke();
            ctx.restore();
          }
        },
      };
    },
  }),
);
