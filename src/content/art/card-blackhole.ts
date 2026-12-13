// Black Hole's card (Legendary: full art, layered, tilting). The concept gate's pick (run 5, "spaghettified"): out in
// deep space a black hole hangs over the card, its accretion disc a burning ring bent up over its shadow, and the three
// toughest feet are falling in: each drifts in out of the dark, turns leg first to the hole and is stretched long and
// thin, then its leg frays into noodles, long thin strands twisting round each other, that wind on round the hole along
// the disc and burn out at its inner edge; the foot is paid out into them from the top down, and the toes go last, drawn
// out thin and zipped in after the rest. Everyone else hangs where they are, stunned, stars circling them (every foot
// stunned).
//
// Far to near: deep space (1: stars, a nebula's haze, the hole's glow, a dead world's night side below lit by a
// crescent), the black hole (0.8), the stunned feet (0.5), the feet falling in (0.4, live). Reduced motion: the still
// (one foot stretching, one paid half out into noodles round the hole, one down to its toes).
//
// One loop, 9 s: each of the three falls in over the whole loop, a third of a loop apart, so one is always arriving,
// one fraying and one going in toes last.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { dizzy } from '../../art/scene/fx';
import { SPLIT, glowFast } from '../../art/scene/kit';
import { blackHole, blackHoleGlow, nebula, planet } from '../../art/scene/space';
import { stars } from '../../art/scene/sky';
import { rimLit } from '../../art/scene/burn';
import { STANCES, drawFigure } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { H, W } from './cardSky';
import { cardCache } from '../../art/scene/cardCache';

const C = cardCache('blackhole');

const LOOP = 9;
/** The black hole: its centre and its shadow's radius; its disc's tilt and turn. */
const HOLE = { x: 286, y: 164, r: 62, tilt: 0.26, rot: -0.1 };
/** The hole's own piece: the disc and its lensed far side (its glow is the sky's). */
const HOLE_BOX = { x: HOLE.x - 196, y: HOLE.y - 112, w: 392, h: 204 };

// ——— the feet ———

interface Faller {
  id: string;
  /** Where it starts round the disc (radians: 0 to the right, π/2 in front, below the hole) and how far out. */
  a0: number;
  r0: number;
  /** Its width when it arrives. */
  w: number;
  /** Where it is in its fall at the loop's start (0…1). */
  off: number;
}
/** The three toughest, falling in a third of a loop apart. */
const FALLERS: Faller[] = [
  { id: 'troll', a0: Math.PI * 1.75, r0: 225, w: 106, off: 0 },
  { id: 'harold', a0: Math.PI * 1.2, r0: 215, w: 94, off: 1 / 3 },
  { id: 'stan', a0: Math.PI * 0.6, r0: 230, w: 100, off: 2 / 3 },
];
/** The feet stunned where they hang: each frozen at its own tilt, stars circling it. */
const STUNNED = [
  { id: 'bob', x: 112, y: 352, w: 72, tilt: -0.22 },
  { id: 'tina', x: 488, y: 330, w: 66, tilt: 0.18 },
  { id: 'patty', x: 470, y: 74, w: 40, tilt: 0.3 },
];

/** Each foot's picture (its sprite): the roster's own foot, front-on, its leg fading up, lit by the disc's fire from
 *  the hole's side (a hot rim) and by starlight from the other (cool). */
const FOOT_H = 1.7;
/** A foot picture's box for its width (worked out, not painted: the packs needn't paint the feet to know it). */
const footBox = (w: number) => ({ x: 0, y: 0, w: Math.round(w * 1.6), h: Math.round(w * FOOT_H) });
const footCache = C.map<string, HTMLCanvasElement>();
function footImg(id: string, w: number, from: [number, number]): HTMLCanvasElement {
  const key = `${id}:${w}:${from[0]}:${from[1]}`;
  const got = footCache.get(key);
  if (got) return got;
  const cw = Math.round(w * 1.6);
  const ch = Math.round(w * FOOT_H);
  const [c, x] = makeCanvas(cw, ch);
  drawFigure(x, id, STANCES.struck, cw / 2, ch - w * 0.1, w, { leg: ch });
  // (the dark of space over him: the far side in shade)
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(cw * (from[0] < 0 ? 0 : 1), 0, cw * (from[0] < 0 ? 1 : 0), 0);
  g.addColorStop(0, 'rgba(255,170,90,0.18)');
  g.addColorStop(0.5, 'rgba(20,16,40,0.15)');
  g.addColorStop(1, 'rgba(12,14,40,0.5)');
  x.fillStyle = g;
  x.fillRect(0, 0, cw, ch);
  // (his leg fading up into the dark)
  x.globalCompositeOperation = 'destination-out';
  const lg = x.createLinearGradient(0, 0, 0, ch * 0.4);
  lg.addColorStop(0, 'rgba(0,0,0,1)');
  lg.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = lg;
  x.fillRect(0, 0, cw, ch * 0.4);
  const lit = rimLit(c, [
    { from, col: '#ffb060', w: 3, soft: 1.2, a: 0.9 },
    { from: [-from[0], -0.3], col: '#8aa8ff', w: 2, soft: 1.2, a: 0.4 },
  ]);
  footCache.set(key, lit);
  return lit;
}

/** The same picture burning: the hot colour of the disc's inner edge over its own shape. */
const hotCache = C.map<HTMLCanvasElement, HTMLCanvasElement>();
function hotOf(img: HTMLCanvasElement): HTMLCanvasElement {
  const got = hotCache.get(img);
  if (got) return got;
  const [c, x] = makeCanvas(img.width, img.height);
  x.drawImage(img, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = '#ffb050';
  x.fillRect(0, 0, img.width, img.height);
  hotCache.set(img, c);
  return c;
}

// ——— the fall ———

const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** How far round it goes in all: a turn and a tenth. Each starts where it ends beside or over the hole (the far side's
 *  bent up over the shadow), so a noodle burns out on the bright ring and never across the dark. */
const TURN = Math.PI * 2.2;
/** How far round the disc a faller's toes have gone by k (radians from where it started): slow far out, faster as it
 *  falls; the toes, last to go, reach the inner edge at the end. */
const turnAt = (_f: Faller, k: number) => TURN * sat(Math.max(0, k) / 0.97) ** 2.2;
/** The disc's inner edge, where a noodle burns out (its radius over the shadow's). */
const INNER = 1.42;
/** How fast a faller's spiral closes: from where it starts to the disc's inner edge over its whole turn. */
const fallOf = (f: Faller) => Math.log(f.r0 / (HOLE.r * INNER)) / TURN;

type P = [number, number];

/**
 * A faller's point on its spiral at angle a (radians round the hole, increasing as it falls in): on the tilted disc in
 * front of the hole; round its far side the light is bent up over the shadow (as the disc's own far side is), so near
 * the hole the far half of the spiral rides over the top of the shadow as a ring and a noodle is seen wrapping right
 * round it.
 */
function posAt(f: Faller, a: number): P {
  const r = f.r0 * Math.exp(-fallOf(f) * (a - f.a0));
  const s = Math.sin(a);
  const lens = s < 0 ? sstep(2.6, 1.45, r / HOLE.r) : 0;
  const ex = Math.cos(a) * r;
  const ey = s * r * (HOLE.tilt + (1 - HOLE.tilt) * lens * 0.92);
  const c = Math.cos(HOLE.rot);
  const sn = Math.sin(HOLE.rot);
  return [HOLE.x + ex * c - ey * sn, HOLE.y + ex * sn + ey * c];
}

/** Points along a faller's spiral from angle a, `len` scene units on (no further than angle aMax), n segments; and the
 *  angle it ends at. */
function spiralRun(f: Faller, a: number, len: number, aMax: number, n: number): { pts: P[]; angs: number[]; end: number } {
  // (march in small steps, then share the length out evenly)
  const steps: [number, number, number][] = [[...posAt(f, a), a]];
  let got = 0;
  let aa = a;
  while (got < len && aa < aMax) {
    aa = Math.min(aMax, aa + 0.04);
    const p = posAt(f, aa);
    const q = steps[steps.length - 1];
    got += Math.hypot(p[0] - q[0], p[1] - q[1]);
    steps.push([p[0], p[1], aa]);
  }
  if (steps.length < 2) steps.push([steps[0][0] + 0.3, steps[0][1] - 0.3, a]);
  const pts: P[] = [];
  const angs: number[] = [];
  for (let i = 0; i <= n; i++) {
    const j = Math.min(steps.length - 1, Math.round((i / n) * (steps.length - 1)));
    pts.push([steps[j][0], steps[j][1]]);
    angs.push(steps[j][2]);
  }
  return { pts, angs, end: steps[steps.length - 1][2] };
}

/** The noodles a foot is drawn out into, side by side across it. */
const NS = 10;
/** The columns across the foot its colours are read in. */
const LOOK_COLS = 5;
/** Each noodle's colour and strength at a row band of the foot's picture (its skin, its hair, its trousers). */
const BANDS = 12;
interface Look {
  col: string[][];
  a: number[][];
}
const looks = C.map<HTMLCanvasElement, Look>();
/** The part of the picture the foot is in (across). */
const SRC_X = [0.2, 0.8] as const;
function lookOf(img: HTMLCanvasElement): Look {
  const got = looks.get(img);
  if (got) return got;
  const d = img.getContext('2d')!.getImageData(0, 0, img.width, img.height).data;
  const hex = (v: number) => Math.round(v).toString(16).padStart(2, '0');
  const col: string[][] = [];
  const a: number[][] = [];
  for (let j = 0; j < LOOK_COLS; j++) {
    col.push([]);
    a.push([]);
    const x0 = Math.floor(img.width * (SRC_X[0] + ((SRC_X[1] - SRC_X[0]) * j) / LOOK_COLS));
    const x1 = Math.floor(img.width * (SRC_X[0] + ((SRC_X[1] - SRC_X[0]) * (j + 1)) / LOOK_COLS));
    for (let b = 0; b < BANDS; b++) {
      const y0 = Math.floor((img.height * b) / BANDS);
      const y1 = Math.floor((img.height * (b + 1)) / BANDS);
      let r = 0;
      let g = 0;
      let bl = 0;
      let w = 0;
      let n = 0;
      for (let y = y0; y < y1; y += 2)
        for (let x = x0; x < x1; x += 2) {
          const i = (y * img.width + x) * 4;
          const al = d[i + 3] / 255;
          r += d[i] * al;
          g += d[i + 1] * al;
          bl += d[i + 2] * al;
          w += al;
          n++;
        }
      col[j].push(w > 0 ? `#${hex(r / w)}${hex(g / w)}${hex(bl / w)}` : '#806050');
      a[j].push(n ? w / n : 0);
    }
  }
  const l = { col, a };
  looks.set(img, l);
  return l;
}

/** How far a faller's noodles have run on towards the inner edge by k (0 at its stump … 1 there). */
const reachAt = (k: number) => sstep(0.25, 0.52, k);
/** How much of the foot has gone into noodles by k (a fraction of its picture's rows, from the leg's top down; the
 *  toes, the bottom fifth, last). */
const cutAt = (k: number) => 0.55 * sstep(0.22, 0.42, k) + 0.25 * sstep(0.42, 0.86, k);

/**
 * A faller at k (0…1 through its fall): drifting in out of the dark, upright; turned leg first towards the hole and
 * stretched (tidal), thinning; its leg frayed into noodles, long thin strands twisting round each other, that run on
 * round the disc, hotter as they go, and burn out at its inner edge; the foot is paid out into them from the top down
 * and the toes, still a foot, go last: drawn out thin and zipped in after the rest. Nothing of it shows on the hole's
 * shadow (it's swallowed there, so the hole stays a clean black at every size).
 */
function faller(ctx: Ctx, f: Faller, k: number, img: HTMLCanvasElement, sparks: boolean): void {
  if (k <= 0 || k >= 0.985) return;
  const look = lookOf(img);
  const aEnd = f.a0 + TURN;
  const appear = sstep(0, 0.07, k);
  // (turning leg first to the hole, and onto the spiral)
  const turn = sstep(0.08, 0.3, k);
  // (stretched: longer and thinner; the toes at the last the most)
  const pull = sstep(0.12, 0.36, k);
  const last = sstep(0.8, 0.96, k);
  const cut = cutAt(k);
  const aT = f.a0 + turnAt(f, k);
  const toH = f.w * FOOT_H;
  const left = 1 - cut;
  const stumpLen = toH * left * (1 + pull * 0.45 + last * 2.4);
  const stumpW = f.w * (1 - pull * 0.3 - last * 0.45);
  ctx.save();
  ctx.globalAlpha *= appear * (1 - sstep(0.95, 0.985, k));
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.moveTo(HOLE.x + HOLE.r * 1.02, HOLE.y);
  ctx.arc(HOLE.x, HOLE.y, HOLE.r * 1.02, 0, Math.PI * 2);
  ctx.clip('evenodd');
  // the stump's axis: from its toes on the spiral to where the spiral is a stump's length on (upright until it turns)
  const run = spiralRun(f, aT, stumpLen, aEnd, 2);
  const P0 = run.pts[0];
  const PN = run.pts[2];
  const up = -Math.PI / 2;
  const chord = Math.atan2(PN[1] - P0[1], PN[0] - P0[0]);
  let dA = (chord - up) % (Math.PI * 2);
  if (dA > Math.PI) dA -= Math.PI * 2;
  if (dA < -Math.PI) dA += Math.PI * 2;
  const dir = up + dA * turn;
  const ux = Math.cos(dir);
  const uy = Math.sin(dir);
  // (a shadow of the dark round it, so a pale foot stands off the bright disc)
  if (turn < 0.8) {
    const cx = P0[0] + ux * toH * 0.3;
    const cy = P0[1] + uy * toH * 0.3;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, f.w * 1.2);
    g.addColorStop(0, rgba('#05030a', 0.4 * (1 - turn / 0.8)));
    g.addColorStop(1, rgba('#05030a', 0));
    ctx.fillStyle = g;
    ctx.fillRect(cx - f.w * 1.2, cy - f.w * 1.2, f.w * 2.4, f.w * 2.4);
  }
  // the noodles, under the stump: each from its place across the stump's frayed top, twisting round the others, on
  // round the disc to the inner edge
  const reach = reachAt(k);
  const aC = run.end;
  const tail: P = [P0[0] + ux * stumpLen * 0.8, P0[1] + uy * stumpLen * 0.8];
  if (reach > 0 && cut > 0.005 && aC < aEnd - 0.02) {
    const aH = aC + (aEnd - aC) * reach;
    const M = 28;
    const band = Math.min(BANDS - 1, Math.floor(cut * BANDS));
    // (the spiral from the stump's top to the noodles' heads, its normals, and how hot it is along it)
    const spine: { x: number; y: number; nx: number; ny: number; heat: number }[] = [];
    for (let i = 0; i <= M; i++) {
      const a = aC + ((aH - aC) * i) / M;
      const p = i === 0 ? tail : posAt(f, a);
      spine.push({ x: p[0], y: p[1], nx: 0, ny: 0, heat: sstep(2.7, 1.45, (f.r0 * Math.exp(-fallOf(f) * (a - f.a0))) / HOLE.r) });
    }
    for (let i = 0; i <= M; i++) {
      const q = spine[Math.min(M, i + 1)];
      const p = spine[Math.max(0, i - 1)];
      const tl = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      spine[i].nx = -(q.y - p.y) / tl;
      spine[i].ny = (q.x - p.x) / tl;
    }
    const spin = k * 30;
    const L: P[] = [];
    const R: P[] = [];
    const C: P[] = [];
    const D: P[] = [];
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let j = 0; j < NS; j++) {
      const cj = (j + 0.5) / NS - 0.5;
      const col = Math.min(LOOK_COLS - 1, Math.floor(((j + 0.5) / NS) * LOOK_COLS));
      const al = sat(look.a[col][band] * 3) * sat(cut * 12);
      if (al <= 0.02) continue;
      const base = look.col[col][band];
      // (hair-fine to fat, each its own)
      const wj = (stumpW / NS) * (0.7 + 0.9 * (((j * 7919) % 11) / 10));
      const ph = j * 2.4;
      L.length = 0;
      R.length = 0;
      C.length = 0;
      D.length = 0;
      for (let i = 0; i <= M; i++) {
        const u = i / M;
        const sp = spine[i];
        // (spread across the stump's width at the tail, closing into a twisted rope further on: a helix seen side on)
        const o = cj * stumpW * 0.8 * (1 - u) ** 1.5 + stumpW * 0.1 * (1 - u * 0.6) * Math.sin(ph + u * 17 - spin);
        const x = sp.x + sp.nx * o;
        const y = sp.y + sp.ny * o;
        // (fine where it leaves the foot, thickest just after, tapering to a point; it bulges and pinches a little as it twists)
        const hw = (wj * (1 - u) ** 0.8 * (0.25 + 0.75 * sstep(0, 0.12, u)) * (1 + 0.18 * Math.sin(ph * 1.7 + u * 34 - spin * 2))) / 2 + 0.15;
        L.push([x + sp.nx * hw, y + sp.ny * hw]);
        R.push([x - sp.nx * hw, y - sp.ny * hw]);
        // (its lit line towards the hole's light, winding from edge to edge as it twists; its shade on the other side)
        const side = sp.nx * (HOLE.x - x) + sp.ny * (HOLE.y - y) > 0 ? 1 : -1;
        const wind = 0.25 + 0.5 * Math.sin(ph * 0.7 + u * 46 - spin * 3);
        C.push([x + sp.nx * hw * wind * side, y + sp.ny * hw * wind * side]);
        D.push([x - sp.nx * hw * 0.5 * side, y - sp.ny * hw * 0.5 * side]);
      }
      // its body: its own colour far out, the disc's orange nearer in, white-hot at the inner edge (by its distance from
      // the hole: the near side, where that's untrue, is under the shadow), a dark edge keeping it apart from the others
      const g = ctx.createRadialGradient(HOLE.x, HOLE.y, HOLE.r * 1.4, HOLE.x, HOLE.y, HOLE.r * 3.4);
      g.addColorStop(0, rgba('#fff0c8', al));
      g.addColorStop(0.18, rgba('#ff9a40', al));
      g.addColorStop(0.45, rgba(mix(base, '#d8582a', 0.65), al));
      g.addColorStop(1, rgba(mix(base, '#c86a3a', 0.25), al));
      ctx.beginPath();
      ctx.moveTo(L[0][0], L[0][1]);
      for (let i = 1; i <= M; i++) ctx.lineTo(L[i][0], L[i][1]);
      for (let i = M; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 0.6;
      ctx.strokeStyle = rgba('#140810', 0.35 * al);
      ctx.stroke();
      // its round: a shade along its underside, a lit line winding along its top
      ctx.lineWidth = Math.max(0.5, wj * 0.28);
      ctx.strokeStyle = rgba('#140818', 0.3 * al);
      ctx.beginPath();
      ctx.moveTo(D[0][0], D[0][1]);
      for (let i = 1; i <= M; i++) ctx.lineTo(D[i][0], D[i][1]);
      ctx.stroke();
      ctx.lineWidth = Math.max(0.5, wj * 0.2);
      ctx.strokeStyle = rgba('#fff4e2', 0.5 * al);
      ctx.beginPath();
      ctx.moveTo(C[0][0], C[0][1]);
      for (let i = 1; i <= M; i++) ctx.lineTo(C[i][0], C[i][1]);
      ctx.stroke();
      // where it burns out: a glow along its hottest stretch and a spark at its head
      if (sparks && reach > 0.9) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        glowFast(ctx, (L[M][0] + R[M][0]) / 2, (L[M][1] + R[M][1]) / 2, 5, '#ffc070', 0.7 * al);
        ctx.restore();
      }
    }
  }
  // the stump: what's left of the foot, the toes last, laid along its axis; its top melts away into the noodles (laid
  // on a scratch canvas of its own and faded there, so there's no edge where the foot ends and the noodles begin)
  const sx = img.width * SRC_X[0];
  const sw = img.width * (SRC_X[1] - SRC_X[0]);
  const sy = img.height * cut;
  const sh = img.height * left;
  const burn = sstep(0.82, 0.96, k);
  const [sc, sx2] = scratchOf(f);
  const cw = Math.min(sc.width, Math.ceil(stumpW));
  const chh = Math.min(sc.height, Math.ceil(stumpLen));
  sx2.globalCompositeOperation = 'source-over';
  sx2.globalAlpha = 1;
  sx2.clearRect(0, 0, cw + 1, chh + 1);
  // (narrowing towards its top once it frays: the foot itself drawn in towards the noodles)
  const taper = sat(cut * 4);
  const lay = (pic: HTMLCanvasElement) => {
    for (let b = 0; b < TAPER.length; b++) {
      const [f0, f1, wk] = TAPER[b];
      const ww = cw * (1 - (1 - wk) * taper);
      sx2.drawImage(pic, sx, sy + sh * f0, sw, sh * (f1 - f0), (cw - ww) / 2, chh * f0, ww, chh * (f1 - f0) + 0.5);
    }
  };
  lay(img);
  if (burn > 0) {
    sx2.globalAlpha = burn * 0.8;
    lay(hotOf(img));
    sx2.globalAlpha = 1;
  }
  if (cut > 0.005) {
    sx2.globalCompositeOperation = 'destination-out';
    const g = sx2.createLinearGradient(0, 0, 0, chh * 0.45);
    g.addColorStop(0, `rgba(0,0,0,${0.95 * sat(cut * 6)})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    sx2.fillStyle = g;
    sx2.fillRect(0, 0, cw, chh * 0.45);
  }
  ctx.save();
  ctx.translate(P0[0], P0[1]);
  ctx.rotate(dir + Math.PI / 2);
  // (placed along the axis from its toes, at 0, back up)
  ctx.drawImage(sc, 0, 0, cw, chh, -stumpW / 2, -stumpLen, stumpW, stumpLen);
  ctx.restore();
  if (sparks && burn > 0.5) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, P0[0] + ux * stumpLen, P0[1] + uy * stumpLen, 16, '#ffd080', burn * 0.8);
    ctx.restore();
  }
  ctx.restore();
}

/** The stump's rows from its top (fractions) and how wide each band is drawn once it frays. */
const TAPER = [
  [0, 0.16, 0.5],
  [0.16, 0.32, 0.68],
  [0.32, 0.5, 0.85],
  [0.5, 1, 1],
] as const;

/** A scratch canvas a faller's stump is laid out on each frame (big enough for its longest stretch). */
const scratches = C.map<string, [HTMLCanvasElement, Ctx]>();
function scratchOf(f: Faller): [HTMLCanvasElement, Ctx] {
  let s = scratches.get(f.id);
  if (!s) {
    s = makeCanvas(Math.ceil(f.w * 1.05), Math.ceil(f.w * FOOT_H * 1.5));
    scratches.set(f.id, s);
  }
  return s;
}

// ——— the stunned ———

function stunnedFoot(ctx: Ctx, s: (typeof STUNNED)[number], bob: number, img: HTMLCanvasElement, sway = 0): void {
  ctx.save();
  ctx.translate(s.x, s.y + bob);
  ctx.rotate(s.tilt + sway);
  ctx.drawImage(img, -img.width / 2, -img.height + s.w * 0.1);
  ctx.restore();
}

// ——— the still ———

/** Where each faller is in the still: one stretching, one paid half out round the hole, one down to its toes. */
const STILL_K = [0.3, 0.56, 0.87];

function stillMoment(ctx: Ctx, fImg: HTMLCanvasElement[] = FALLERS.map(fallerImg)): void {
  for (const s of STUNNED) {
    stunnedFoot(ctx, s, 0, footImg(s.id, s.w, [s.x < HOLE.x ? 1 : -1, -0.4]));
    dizzy(ctx, s.x, s.y - s.w * 1.25, s.w * 0.45, 3, 0.4);
  }
  FALLERS.forEach((f, i) => faller(ctx, f, STILL_K[i], fImg[i], true));
}

/** A faller's picture, lit from the hole's side. */
function fallerImg(f: Faller): HTMLCanvasElement {
  const p = posAt(f, f.a0);
  return footImg(f.id, f.w, [p[0] < HOLE.x ? 1 : -1, -0.6]);
}

// ——— the card ———

export const BLACKHOLE_CARD: CardSceneSpec = {
  id: 'blackhole',
  frame: 'full',
  motion: 'tilt',
  focus: { x: HOLE.x, y: 178, r: 104 },
  budget: 5.25 * 1048576,
  layers: [
    {
      // deep space: the dark, a nebula's haze in it, stars, the light bent round the hole (stars crowding at its edge),
      // the glow its disc throws
      id: 'space',
      depth: 1,
      draw(ctx, r) {
        const g = ctx.createRadialGradient(HOLE.x, HOLE.y, 0, HOLE.x, HOLE.y, 520);
        g.addColorStop(0, '#1a0e1e');
        g.addColorStop(0.5, '#0a0818');
        g.addColorStop(1, '#04040c');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        nebula(ctx, r, { x: -40, y: -40, w: W + 80, h: H + 80 }, ['#3a1a5a', '#1a2a6a', '#5a1a3a'], 0.3, 7);
        stars(ctx, r, { x: 0, y: 0, w: W, h: H }, 260);
        // (the stars' light bent round it: a ring of them crowding its edge)
        for (let i = 0; i < 70; i++) {
          const a = r() * Math.PI * 2;
          const d = HOLE.r * (1.6 + r() ** 2 * 2.2);
          ctx.fillStyle = rgba('#e8eeff', 0.3 + r() * 0.5);
          ctx.fillRect(HOLE.x + Math.cos(a) * d, HOLE.y + Math.sin(a) * d, 1.1, 1.1);
        }
        blackHoleGlow(ctx, HOLE.x, HOLE.y, HOLE.r);
        // a dead world close by under it all, its night side towards us, a thin crescent lit by the disc's fire
        const px = 60;
        const py = 640;
        planet(ctx, r, px, py, 300, { ocean: '#2a1c1e', land: '#4a3430', land2: '#5a4238', clouds: 0.2, cloud: '#8a6a60', atmo: '#ff9a50', sunAng: Math.atan2(HOLE.y - py, HOLE.x - px), phase: -0.55, scale: 0.6, view: { x: 0, y: 320, w: W, h: H - 320 }, seed: 9 });
      },
    },
    {
      // the hole: its shadow, the disc lensed over it, the near disc across it dimmed (no pale bar over the dark)
      id: 'hole',
      depth: 0.8,
      box: HOLE_BOX,
      draw(ctx, r) {
        blackHole(ctx, r, HOLE.x, HOLE.y, HOLE.r, { tilt: HOLE.tilt, spin: HOLE.rot, glow: false, front: 0 });
      },
    },
    {
      // the feet: falling in, and the stunned (the still and reduced motion; live, the top drawing plays them)
      id: 'moment', stillOnly: true,
      depth: 0.45,
      motion: 'sprite',
      box: { x: 0, y: 0, w: W, h: 390 },
      draw(ctx) {
        stillMoment(ctx);
      },
    },
    ...FALLERS.map((f) => {
      const img = () => fallerImg(f);
      return { id: `f-${f.id}`, depth: 0.4, motion: 'sprite' as const, liveOnly: true, box: footBox(f.w), draw: (ctx: Ctx) => ctx.drawImage(img(), 0, 0) };
    }),
    ...STUNNED.map((s) => {
      const img = () => footImg(s.id, s.w, [s.x < HOLE.x ? 1 : -1, -0.4]);
      return { id: `s-${s.id}`, depth: 0.5, motion: 'sprite' as const, liveOnly: true, box: footBox(s.w), draw: (ctx: Ctx) => ctx.drawImage(img(), 0, 0) };
    }),
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffb080', 0.04, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.55, '#020208', 0.45),
};

/** A canvas of a sprite's image. */
function canvasOf(img: CanvasImageSource, w0: number, h0: number): HTMLCanvasElement {
  const [c, x] = makeCanvas(w0, h0);
  x.drawImage(img, 0, 0, w0, h0);
  return c;
}

registerCardScene(BLACKHOLE_CARD, (k) => {
  const moment = k.sprite('moment');
  moment.visible = k.calm;
  const fImg = FALLERS.map((f) => {
    const i = k.image(`f-${f.id}`);
    return canvasOf(i.img, i.box.w, i.box.h);
  });
  const sImg = STUNNED.map((s) => {
    const i = k.image(`s-${s.id}`);
    return canvasOf(i.img, i.box.w, i.box.h);
  });
  let u = 0;
  return {
    loop: LOOP,
    update(_dt, t) {
      moment.visible = k.calm;
      u = (((t / LOOP) % 1) + 1) % 1;
    },
    draw(ctx) {
      if (k.calm) return;
      // the stunned, hanging where they are, bobbing a hair, stars circling them
      ctx.save();
      ctx.translate(...k.shift(0.5));
      STUNNED.forEach((s, i) => {
        stunnedFoot(ctx, s, Math.sin(u * Math.PI * 2 + i * 2) * 3, sImg[i], Math.sin(u * Math.PI * 4 + i) * 0.05);
        dizzy(ctx, s.x, s.y - s.w * 1.25 + Math.sin(u * Math.PI * 2 + i * 2) * 3, s.w * 0.45, 3, u * Math.PI * 6 + i * 2.1);
      });
      ctx.restore();
      // the three falling in
      ctx.save();
      ctx.translate(...k.shift(0.4));
      FALLERS.forEach((f, i) => faller(ctx, f, (u + f.off) % 1, fImg[i], true));
      ctx.restore();
    },
  };
});
