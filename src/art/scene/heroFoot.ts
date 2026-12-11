// RETIRED FROM THE CARDS (Tron 2026-12-11: its toes "are worse and do not match the style"; every card foot is now the
// game's own, lit by litFoot.ts). Kept, used by no card, for its tendon ridges: the reference for an idea for the
// game's feet (.claude/plans/ideas.md, "Tendons on the game feet"). On the kit sheet (`hero`).
//
// The hero foot: any roster foot drawn big (a card's hero, filling a third of it) as one sculpted form instead of the
// roster's flat art scaled up. At a card's hero size the roster foot reads as a flat column of a leg with rings for
// toes; this one is modelled.
//
// - Its form is one height field (carveField's way: every pixel's height towards us, in the foot's design units),
//   lit pixel by pixel: the leg a tapering cylinder with the calf swelling out of it (the inner calf lower and fuller),
//   the shin's crest down its front; the ankle bones standing out on both sides (the inner one higher); the tendons
//   running over the front of the ankle and fanning over the instep to the toes; the instep a dome rising towards us,
//   highest along the big toe's side, falling off at the outer edge; the toes its own (the roster foot's toes at the
//   pose, heard from its style: spyBare), each a rounded volume coming at us, its knuckle creases and its nail a raised
//   plate in a groove. Fine relief over all of it: pores, the creases at the front of the ankle.
// - Its look is the roster foot's: its colours, its polish, its socks, tattoos and anklets come from the roster's own
//   painting at that pose and size, with the roster's painted light and outline taken out of it (what's darker or
//   lighter than its surroundings, an ink line or a painted glint, is filled from round it; the broad shading is
//   flattened), and the calf stretches the leg's own pattern round itself.
// - Its light is the card's: a key (a direction, wrapped a little round the form, warmer where it wraps: light through
//   skin), any fills, an ambient for the shade, a bounce from below, a rim on the edge towards a light behind it,
//   occlusion where forms meet, a sheen on the skin and a hard glint on the nails.
//
// It stays front-on (toes to camera, like every foot). A foot that isn't bare-toed (a sock, a boot) gets the same leg
// and its silhouette domed. Paint it once a stance in a card's `prepare` (heroFootSteps: a band of rows a step) and keep
// it in the card's cache.

import { FOOT_BY_ID, type FootType } from '../../data/feet';
import { CX } from '../feetCommon';
import { FOOT_FRAME } from '../feetArt';
import { type StyleToe } from '../style/anatomy';
import { type BareLook, spyBare } from '../style/bare';
import { footFigure, type Figure, type Stance } from '../style/figure';
import { type Pose, vnoise } from '../style/kit';
import { styleFor } from '../style/registry';
import { type Ctx, makeCanvas } from '../util';
import { boxBlur } from './sculpt';

type V3 = [number, number, number];

/** A light on the hero foot. `dir` is the way to the light (screen: x right, y down, z towards us); `col` a hex colour
 *  and `k` its strength. */
export interface HeroLamp {
  dir: V3;
  col: string;
  k?: number;
  /** How far it wraps round the form (0.3 by default; skin lets it wrap further in the red). */
  wrap?: number;
}

export interface HeroLight {
  key: HeroLamp;
  fills?: HeroLamp[];
  /** The shade's colour (the sky's light in it) and its strength. */
  ambient: string;
  ambientK?: number;
  /** Light coming up from the ground under it. */
  bounce?: { col: string; k: number };
  /** A light behind it catching the edge towards it: `from` the screen way to it. */
  rim?: { from: [number, number]; col: string; k: number; /** How deep it runs in from the silhouette (design units, 7). */ w?: number };
}

export interface HeroFootOpts {
  pose: Pose;
  /** Texels per design unit (the foot is 220 units across). */
  s: number;
  /** Design units of leg above the ankle (the leg runs up off the top: give it enough to leave the frame). */
  leg: number;
  light: HeroLight;
  /** Mirrored (its big toe on the left), the light staying where it is. */
  flip?: boolean;
  /** How much the calf swells (1: an ordinary calf). */
  calf?: number;
  /** The skin's sheen (moisturised, oiled, sweaty): 0.15 by default. */
  sheen?: number;
  /** How strongly the form turns in the light (1.3: a little more than its height says, as a painter models). */
  form?: number;
  /** The outline's strength (0.2). */
  ink?: number;
  seed?: number;
}

/** A painted hero foot: as a roster Figure (its canvas, the sole's contact point, texels per unit). */
export type HeroFigure = Figure;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const sstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const smax = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
};
const hexV = (h: string, k = 1): V3 => {
  let s = h.replace('#', '');
  if (s.length === 3) s = s.split('').map((c) => c + c).join('');
  const n = parseInt(s, 16);
  return [(((n >> 16) & 255) / 255) * k, (((n >> 8) & 255) / 255) * k, ((n & 255) / 255) * k];
};
const norm = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** The bare foot's toes at a pose and its look (null for a foot that isn't drawn from the bare foot). */
function bareOf(type: FootType, p: Pose): { toes: StyleToe[]; look: BareLook } | null {
  const st = styleFor(type.id);
  if (!st) return null;
  let got: { toes: StyleToe[]; look: BareLook } | null = null;
  const [, g] = makeCanvas(4, 4);
  spyBare(
    () => st.draw(g, type.art, p, { live: false }),
    (toes, look) => (got = { toes, look }),
  );
  return got;
}

/** A point's distance to a quadratic curve (sampled), and how far along it (0…1). */
function curveDist(px: number, py: number, c: number[]): [number, number] {
  let best = 1e9;
  let bt = 0;
  const N = 10;
  let ax = c[0];
  let ay = c[1];
  for (let i = 1; i <= N; i++) {
    const t = i / N;
    const u = 1 - t;
    const bx = u * u * c[0] + 2 * u * t * c[2] + t * t * c[4];
    const by = u * u * c[1] + 2 * u * t * c[3] + t * t * c[5];
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy || 1e-6;
    const k = clamp01(((px - ax) * dx + (py - ay) * dy) / l2);
    const ex = ax + dx * k - px;
    const ey = ay + dy * k - py;
    const d = ex * ex + ey * ey;
    if (d < best) {
      best = d;
      bt = (i - 1 + k) / N;
    }
    ax = bx;
    ay = by;
  }
  return [Math.sqrt(best), bt];
}

/** The hero foot, painted in one go. */
export function heroFoot(id: string, o: HeroFootOpts): HeroFigure {
  const g = heroFootSteps(id, o);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** The hero foot a band of rows at a time (a card's prepare). */
export function* heroFootSteps(id: string, o: HeroFootOpts): Generator<void, HeroFigure> {
  const type = FOOT_BY_ID[id] as FootType | undefined;
  if (!type) throw new Error(`heroFoot: no foot ${id}`);
  const s = o.s;
  const { padX, padY } = FOOT_FRAME;
  // the roster's own painting at this pose and size: its colours, its silhouette
  const fig = footFigure(id, o.pose, s, o.leg, false);
  const W = fig.canvas.width;
  const H = fig.canvas.height;
  const legH = o.leg * s;
  const src = fig.canvas.getContext('2d')!.getImageData(0, 0, W, H).data;
  yield;
  const bare = bareOf(type, o.pose);
  const look = bare?.look;
  const toes = bare?.toes ?? [];
  const an = look?.ankle ?? 50;
  const det = look?.detail ?? 1;
  const curl = Math.max(0, o.pose.curl);
  const calf = o.calf ?? 1;
  const seed = o.seed ?? 7;
  const N = W * H;
  // design units of a pixel's centre
  const dxOf = (i: number) => (i + 0.5) / s - padX;
  const dyOf = (j: number) => (j + 0.5 - legH) / s - padY;
  const iOf = (dx: number) => (dx + padX) * s - 0.5;
  const jOf = (dy: number) => (dy + padY) * s + legH - 0.5;

  // ——— the roster's look, its painted light taken out ———
  const A = new Float32Array(N);
  const L = new Float32Array(N);
  for (let p = 0; p < N; p++) {
    A[p] = src[p * 4 + 3] / 255;
    L[p] = (0.3 * src[p * 4] + 0.59 * src[p * 4 + 1] + 0.11 * src[p * 4 + 2]) / 255;
  }
  const wBlur = (v: Float32Array, w: Float32Array, r: number) => {
    const vw = new Float32Array(N);
    for (let p = 0; p < N; p++) vw[p] = v[p] * w[p];
    const a = boxBlur(vw, W, H, r);
    const b = boxBlur(w, W, H, r);
    for (let p = 0; p < N; p++) a[p] = b[p] > 1e-4 ? a[p] / b[p] : 0;
    return a;
  };
  const r1 = Math.max(1, Math.round(4 * s));
  const Lm = wBlur(L, A, r1);
  yield;
  // how far inside the roster's silhouette each pixel is (design units): its edges rounded off
  const dIn = new Float32Array(N);
  for (let p = 0; p < N; p++) dIn[p] = A[p] > 0.5 ? 1e4 : 0;
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const p = j * W + i;
      if (dIn[p]) dIn[p] = Math.min(dIn[p], i > 0 ? dIn[p - 1] + 1 : 1, j > 0 ? dIn[p - W] + 1 : 1);
    }
  for (let j = H - 1; j >= 0; j--)
    for (let i = W - 1; i >= 0; i--) {
      const p = j * W + i;
      if (dIn[p]) dIn[p] = Math.min(dIn[p], i < W - 1 ? dIn[p + 1] + 1 : 1, j < H - 1 ? dIn[p + W] + 1 : 1);
    }
  {
    // (softened a pixel or two, so the rounded edges have no steps)
    const b = boxBlur(dIn, W, H, Math.max(1, Math.round(s)));
    for (let p = 0; p < N; p++) dIn[p] = dIn[p] > 0 ? b[p] / s : 0;
  }
  // (an ink line, a painted crease or glint: out of step with what's round it)
  const trust = new Float32Array(N);
  for (let p = 0; p < N; p++) {
    const q = Lm[p] > 1e-3 ? L[p] / Lm[p] : 1;
    // (and the roster's own outline round its silhouette: the colour comes from just inside it)
    trust[p] = A[p] > 0.6 ? clamp01((q - 0.66) / 0.12) * clamp01((1.3 - q) / 0.12) * sstep(3, 5.5, dIn[p]) : 0;
  }
  const ch = [0, 1, 2].map((c) => {
    const v = new Float32Array(N);
    for (let p = 0; p < N; p++) v[p] = src[p * 4 + c] / 255;
    return v;
  });
  const r2 = Math.max(1, Math.round(3 * s));
  const fill = ch.map((v) => wBlur(v, trust, r2));
  yield;
  const C0 = ch.map((v, c) => {
    const out = new Float32Array(N);
    for (let p = 0; p < N; p++) out[p] = v[p] * trust[p] + fill[c][p] * (1 - trust[p]);
    return out;
  });
  // (the broad shading flattened: each pixel brought to the brightness of the region round it)
  const L0 = new Float32Array(N);
  for (let p = 0; p < N; p++) L0[p] = 0.3 * C0[0][p] + 0.59 * C0[1][p] + 0.11 * C0[2][p];
  const Lmid = wBlur(L0, A, Math.max(1, Math.round(6 * s)));
  const Lbig = wBlur(L0, A, Math.max(1, Math.round(40 * s)));
  yield;
  for (let p = 0; p < N; p++) {
    const f = Lmid[p] > 1e-3 ? Math.min(1.7, Math.max(0.65, Lbig[p] / Lmid[p])) : 1;
    const ff = f ** 0.85;
    for (let c = 0; c < 3; c++) C0[c][p] *= ff;
  }

  // ——— the silhouette's rows (where the roster's foot is) ———
  // the leg tile's half width (high up its leg) and each row's extent of the foot
  const rowExt = (j: number): [number, number] => {
    let l = -1;
    let r = -1;
    for (let i = 0; i < W; i++)
      if (A[j * W + i] > 0.5) {
        if (l < 0) l = i;
        r = i;
      }
    return [l, r];
  };
  const [tl, tr] = rowExt(Math.round(jOf(-o.leg * 0.5)));
  const tileHw = tl >= 0 ? (tr - tl + 1) / s / 2 : an;
  const ballY = toes.length ? Math.min(...toes.map((t) => t.cy)) - 4 : 200;
  const bodyL = new Float32Array(H);
  const bodyR = new Float32Array(H);
  // (each row's own extent, as painted: the leg's look is stretched round the calf from it, row by row, so a cuff, an
  // anklet or a sock's top stays where it was painted)
  const rawL = new Float32Array(H);
  const rawR = new Float32Array(H);
  {
    let last: [number, number] = [0, 0];
    for (let j = 0; j < H; j++) {
      const [l0, r0] = rowExt(j);
      rawL[j] = l0 >= 0 ? dxOf(l0) : CX - tileHw;
      rawR[j] = l0 >= 0 ? dxOf(r0) : CX + tileHw;
      const [l, r] = [l0, r0];
      if (l >= 0) last = [dxOf(l), dxOf(r)];
      bodyL[j] = last[0];
      bodyR[j] = last[1];
    }
    // (smoothed down the rows: a tuft or a strap standing off its side isn't the foot's form)
    const k = Math.max(1, Math.round(8 * s));
    const sm = (a: Float32Array) => {
      const out = new Float32Array(H);
      for (let j = 0; j < H; j++) {
        let t = 0;
        let n = 0;
        for (let q = -k; q <= k; q++) {
          const jj = j + q;
          if (jj < 0 || jj >= H) continue;
          t += a[jj];
          n++;
        }
        out[j] = t / n;
      }
      return out;
    };
    bodyL.set(sm(bodyL));
    bodyR.set(sm(bodyR));
  }
  yield;

  // ——— the form ———
  yield;
  // the leg's half widths (outer on the left, inner on the right) up from the ankle: as wide as the roster's ankle at
  // the ankle, a little narrower over it, the calf swelling out (the inner head lower and fuller)
  const ANK = 22;
  const legHw = (dy: number, j: number): [number, number, number] => {
    const up = ANK - dy;
    // (as wide as the roster's own leg and ankle where they meet the foot, so the silhouette runs on without a step)
    const rw = (rawR[j] - rawL[j]) / 2;
    const base = an * (1 - 0.07 * sstep(0, 60, up)) + (rw - an * (1 - 0.07 * sstep(0, 60, up))) * sstep(-30, 10, dy) * (rw > 0 ? 1 : 0);
    const l = base + an * 0.42 * calf * sstep(80, 440, up) ** 1.15;
    const r = base + an * 0.62 * calf * sstep(40, 360, up) ** 1.2;
    return [l, r, CX + (r - l) * 0.5 * 0.4];
  };
  const legFront = (hw: number) => hw * 0.85;
  // the ankle bones: the outer one lower
  const MAL: [number, number, number][] = [
    [CX - an * 0.95, 30, 12],
    [CX + an * 0.97, 20, 13],
  ];
  // tendons over the front of the ankle and the instep (quadratic curves: x0 y0, control, end), fading towards the toes
  const tendons: { c: number[]; amp: number; w: number }[] = [];
  if (det > 0) {
    tendons.push({ c: [CX + 6, -60, CX + 18, 30, CX + 54, 118], amp: 1.2 * det, w: 6 });
    for (let i = 0; i < toes.length; i++) {
      const t = toes[i];
      const big = i === toes.length - 1;
      const rx = t.cx + (t.cx - CX) * 0.02;
      const ry = t.cy - t.ry * 0.8;
      const sx = big ? CX + 8 : CX - 6 + (t.cx - CX) * 0.12;
      tendons.push({ c: [sx, big ? -30 : -10, sx + (rx - sx) * 0.35, 70, rx, ry], amp: (big ? 0.9 : 0.5) * det, w: big ? 5 : 4 });
    }
  }
  // the foot's body: a dome rising towards us down the foot (the instep), highest along the big toe's side, round as the
  // leg at the ankle and flatter at the ball; its edges rounded off; tucked away under the toes below the ball
  const instep = (dy: number) => Math.max(0, dy - 18) * 0.6;
  const bodyAt = (dx: number, dy: number, j: number, p: number): number => {
    const bl = bodyL[j];
    const br = bodyR[j];
    const bcx = (bl + br) / 2;
    const bhw = Math.max(1, (br - bl) / 2);
    const xn = (dx - bcx) / bhw;
    const tk = sstep(10, 70, dy);
    const pk = 0.14 * tk;
    const xs = xn > pk ? (xn - pk) / (1 - pk) : (xn - pk) / (1 + pk);
    const q = Math.min(1, Math.abs(xs));
    const rz = bhw * (0.85 + (0.72 - 0.12 * sstep(30, ballY, dy) - 0.85) * tk);
    let bh = instep(dy) + an * 0.3 * tk + rz * Math.max(0, 1 - q * q) ** (0.5 + 0.45 * tk);
    // (the outer edge lower and flatter: the foot lies on it)
    if (xn < 0) bh -= 6 * (-xn) ** 2 * sstep(40, 160, dy);
    // the big toe's joint at the ball's inner edge
    bh += 4 * Math.exp(-(((dx - (CX + bhw * 0.78)) / 18) ** 2 + ((dy - (ballY - 12)) / 16) ** 2));
    // the hollow of the arch under the inner ankle bone
    bh -= 3 * Math.exp(-(((dx - (CX + an * 0.9)) / 14) ** 2 + ((dy - 62) / 16) ** 2));
    if (toes.length) bh -= Math.max(0, dy - ballY) * 1.3;
    // (its edges rounded off where the roster's silhouette ends: a sock's toes, a boot's sole)
    const R = 9;
    if (p >= 0 && dy > 20) {
      const e = 1 - Math.min(1, dIn[p] / R);
      bh -= R * (1 - Math.sqrt(1 - e * e)) * sstep(20, 50, dy);
    }
    return bh;
  };
  const rowOf = (dy: number) => Math.min(H - 1, Math.max(0, Math.round(jOf(dy))));
  // (the big toe stands out ahead of the rest, the little toe set back: they fall away round the foot)
  const TOE_FWD = toes.map((_, i) => (i === toes.length - 1 ? 5 : -6 + i * 1.8));
  const toeRoot = toes.map((t) => {
    const ry = t.cy - t.ry * 0.85;
    return bodyAt(t.cx, ry, rowOf(ry), -1) - 1;
  });

  const Hf = new Float32Array(N).fill(-1e9);
  const Sf = new Float32Array(N).fill(1e9);
  const Mf = new Uint8Array(N);
  const AL = new Float32Array(N);
  const ROWS = Math.max(8, Math.round(4000 / W));
  for (let j = 0; j < H; j++) {
    if (j % ROWS === ROWS - 1) yield;
    const dy = dyOf(j);
    const [hwl, hwr, lcx] = legHw(dy, j);
    const inLeg = dy < 52;
    const inBody = dy > -8;
    const footK = sstep(4, 30, dy);
    for (let i = 0; i < W; i++) {
      const p = j * W + i;
      const dx = dxOf(i);
      let h = -1e9;
      let sdLeg = 1e9;
      let sd = 1e9;
      let mat = 0;
      // the leg
      if (inLeg) {
        const side = dx < lcx ? hwl : hwr;
        const xn = (dx - lcx) / side;
        sdLeg = Math.abs(dx - lcx) - side + Math.max(0, dy - 46) * 2;
        if (sdLeg < 3) {
          const q = Math.min(1, Math.abs(xn));
          // (one depth for both sides, so the two halves meet without a step down the middle)
          let lh = legFront((hwl + hwr) / 2) * Math.sqrt(Math.max(0, 1 - q * q));
          const up = ANK - dy;
          // the shin's crest, a little inside the middle, fading out over the ankle; the muscle beside it up high
          lh += 1.2 * Math.exp(-(((xn - 0.12) / 0.2) ** 2)) * sstep(10, 140, up);
          lh += 4 * calf * Math.exp(-(((xn + 0.32) / 0.3) ** 2)) * sstep(120, 400, up);
          h = lh;
        }
      }
      // the ankle bones
      for (const [mx, my, mr] of MAL) {
        const d = Math.hypot(dx - mx, (dy - my) * 0.8);
        if (d < mr * 2) {
          const b = Math.exp(-((d / mr) ** 2) * 1.6);
          if (h > -1e8) h += 7.5 * b;
          sdLeg = Math.min(sdLeg, d - mr * 0.5);
        }
      }
      sd = sdLeg;
      // the foot's body
      if (inBody && A[p] > 0) {
        // (coming in from under the leg above the ankle, so the two meet without a step)
        const bh = bodyAt(dx, dy, j, p) - 30 * (1 - sstep(-8, 24, dy));
        h = h < -1e8 ? bh : smax(h, bh, 14);
        sd = Math.min(sd, -dIn[p]);
      }
      // the toes: each a rounded volume coming at us, its top rising from its root to its nail
      for (let ti = 0; ti < toes.length; ti++) {
        const t = toes[ti];
        const c = Math.cos(-t.rot);
        const sn = Math.sin(-t.rot);
        const ex = dx - t.cx;
        const ey = dy - t.cy;
        const a = (ex * c - ey * sn) / t.rx;
        const b = (ex * sn + ey * c) / t.ry;
        const q2 = a * a + b * b;
        if (q2 >= 1.15) continue;
        const rz = t.rx * 0.7;
        let th = toeRoot[ti] + TOE_FWD[ti] + t.ry * (0.65 + 0.06 * ti) * clamp01((b + 1) / 1.7) + rz * Math.sqrt(Math.max(0, 1 - q2)) ** 0.9 - Math.max(0, q2 - 1) * 30;
        // knuckle creases (deeper as the toes curl)
        for (const [f, dp] of [[0.3, 0.5], [0.5, 0.25]]) th -= (dp + curl * 1.6) * Math.exp(-(((b + f - curl * 0.08) / 0.05) ** 2)) * (1 - a * a);
        // the nail: a raised plate in its groove, near the tip
        const big = t.rx > 28;
        const nw = big ? 0.56 : 0.52;
        const nh = 0.42 - curl * 0.1;
        const nb0 = 0.8 - nh * 0.45;
        const na = a / nw;
        const nbb = (b - nb0) / nh;
        const se = Math.abs(na) ** 2.4 + Math.abs(nbb < 0 ? nbb / 0.95 : nbb / 0.9) ** 2.2;
        let nail = false;
        if (look?.nails !== null && se < 1.6) {
          const ins = sstep(1.05, 0.85, se);
          th += ins * (0.7 + 0.5 * (1 - na * na)) * Math.min(1, t.rx / 20);
          // (the groove round it, deepest at the cuticle)
          th -= Math.exp(-(((se - 1) / 0.12) ** 2)) * (nbb < 0.2 ? 1.1 : 0.4);
          nail = ins > 0.5;
        }
        if (th > h - 2) {
          h = h > -1e8 ? smax(h, th, 7) : th;
          mat = nail ? 1 : 0;
        }
        sd = Math.min(sd, (Math.sqrt(q2) - 1) * Math.min(t.rx, t.ry));
      }
      if (h < -1e8) continue;
      // the tendons
      for (const tn of tendons) {
        const c = tn.c;
        if (dy < Math.min(c[1], c[5]) - 10 || dy > Math.max(c[1], c[5]) + 10) continue;
        const [d, tt] = curveDist(dx, dy, c);
        if (d > tn.w * 2.5) continue;
        h += tn.amp * Math.exp(-((d / tn.w) ** 2)) * sstep(0, 0.15, tt) * (1 - sstep(0.45, 0.9, tt));
      }
      // fine relief: the creases across the front of the ankle, pores
      const fr = Math.exp(-(((dx - CX - 4) / (an * 0.75)) ** 2)) * sstep(14, 30, dy) * (1 - sstep(48, 70, dy));
      if (fr > 0.01) h -= fr * 0.5 * Math.max(0, Math.sin(dy * 0.62 + vnoise(dx * 0.05, dy * 0.05, seed) * 4) - 0.3);
      h += (vnoise(dx * 0.9, dy * 0.9, seed + 3) - 0.5) * 0.14 + (vnoise(dx * 2.2, dy * 2.2, seed + 4) - 0.5) * 0.07;
      Hf[p] = h;
      Sf[p] = sd;
      Mf[p] = mat;
      // the coverage: this leg (and its ankle bones) down to the ankle, the roster's silhouette below it
      const legA = clamp01(0.5 - sdLeg * s);
      AL[p] = Math.max(legA * (1 - footK), A[p] * footK, dy > 8 && dy < 46 ? legA * (1 - sstep(36, 46, dy)) : 0);
    }
  }
  yield;
  // the occlusion: where the height sits under its surroundings (a soft blur of the height)
  let floorH = 1e9;
  for (let p = 0; p < N; p++) if (AL[p] > 0 && Hf[p] < floorH) floorH = Hf[p];
  const Hc = new Float32Array(N);
  for (let p = 0; p < N; p++) Hc[p] = AL[p] > 0 ? Hf[p] : floorH;
  const rb = Math.max(1, Math.round(5 * s));
  const blur = boxBlur(boxBlur(Hc, W, H, rb), W, H, rb);
  // (how far inside the silhouette each pixel is, px: the outline)
  const inside = new Float32Array(N);
  for (let p = 0; p < N; p++) inside[p] = AL[p] > 0.5 ? 1e4 : 0;
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const p = j * W + i;
      if (!inside[p]) continue;
      inside[p] = Math.min(inside[p], i > 0 ? inside[p - 1] + 1 : 1, j > 0 ? inside[p - W] + 1 : 1);
    }
  for (let j = H - 1; j >= 0; j--)
    for (let i = W - 1; i >= 0; i--) {
      const p = j * W + i;
      if (!inside[p]) continue;
      inside[p] = Math.min(inside[p], i < W - 1 ? inside[p + 1] + 1 : 1, j < H - 1 ? inside[p + W] + 1 : 1);
    }
  yield;

  // ——— the light ———
  const fl = o.flip ? -1 : 1;
  const lampOf = (l: HeroLamp) => {
    const d = norm([l.dir[0] * fl, l.dir[1], l.dir[2]]);
    const w = l.wrap ?? 0.3;
    return { d, c: hexV(l.col, l.k ?? 1), w: [w + 0.22, w + 0.04, w - 0.02] as V3 };
  };
  const lamps = [o.light.key, ...(o.light.fills ?? [])].map(lampOf);
  const key = lamps[0].d;
  const half = norm([key[0], key[1], key[2] + 1]);
  const keyC = lamps[0].c;
  const amb = hexV(o.light.ambient, o.light.ambientK ?? 0.35);
  const bnc = o.light.bounce ? hexV(o.light.bounce.col, o.light.bounce.k) : null;
  const rim = o.light.rim;
  const rimD = rim ? (() => { const l = Math.hypot(rim.from[0], rim.from[1]) || 1; return [(rim.from[0] * fl) / l, rim.from[1] / l]; })() : [0, 0];
  const rimC = rim ? hexV(rim.col, rim.k) : [0, 0, 0];
  const sheen = o.sheen ?? 0.15;
  // (the form a little stronger than the height says: a painter's modelling)
  const FORM = o.form ?? 1.3;
  const ink = o.ink ?? 0.2;
  const skin = look ? hexV(look.skin) : null;
  const tint = hexV(look?.shadowTint ?? '#b0402a');
  const [c, g] = makeCanvas(W, H);
  const img = g.createImageData(W, H);
  const d = img.data;
  const ROWS2 = Math.max(8, Math.round(6000 / W));
  for (let j = 0; j < H; j++) {
    if (j % ROWS2 === ROWS2 - 1) yield;
    const dy = dyOf(j);
    const [hwl, hwr, lcx] = legHw(dy, j);
    for (let i = 0; i < W; i++) {
      const p = j * W + i;
      const a = AL[p];
      if (a <= 0) continue;
      const h0 = Hf[p];
      const nb = (q: number) => (AL[q] > 0 && Hf[q] > -1e8 ? Hf[q] : h0 - 0.6 / s);
      const hl = i > 0 ? nb(p - 1) : h0;
      const hr = i < W - 1 ? nb(p + 1) : h0;
      const ht = j > 0 ? nb(p - W) : h0;
      const hd = j < H - 1 ? nb(p + W) : h0;
      // (the slope per design unit: a pixel is 1/s units)
      let nx = ((hl - hr) / 2) * s * FORM;
      let ny = ((ht - hd) / 2) * s * FORM;
      let nz = 1;
      const nl = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      nx *= nl;
      ny *= nl;
      nz *= nl;
      // its colour: the roster's, the calf's sampled from the leg's own pattern
      const dx = dxOf(i);
      let R = C0[0][p];
      let G = C0[1][p];
      let B = C0[2][p];
      if (A[p] < 0.3 && dy >= 24 && skin) [R, G, B] = skin;
      if (dy < 36) {
        // (the leg's look stretched round the calf from the same row as painted, becoming the foot's own over the ankle)
        const side = dx < lcx ? hwl : hwr;
        const u = Math.max(-0.97, Math.min(0.97, (dx - lcx) / side));
        const rc = (rawL[j] + rawR[j]) / 2;
        const rh = (rawR[j] - rawL[j]) / 2;
        const k = sstep(10, 36, dy);
        const si = Math.round(iOf((rc + u * rh) * (1 - k) + dx * k));
        if (si >= 0 && si < W && A[j * W + si] > 0.3) {
          // (up the leg, its look averaged over a few rows: the roster's leg is a repeated tile, and its seams would
          // run round the calf as bands)
          const n = dy < -10 ? 2 : 0;
          const step = Math.max(1, Math.round(4 * s));
          R = 0;
          G = 0;
          B = 0;
          let m = 0;
          for (let o2 = -n; o2 <= n; o2++) {
            const jj = Math.min(H - 1, Math.max(0, j + o2 * step));
            const q = jj * W + si;
            if (A[q] < 0.3) continue;
            R += C0[0][q];
            G += C0[1][q];
            B += C0[2][q];
            m++;
          }
          R /= m;
          G /= m;
          B /= m;
        } else if (skin) [R, G, B] = skin;
      }
      const m = Mf[p];
      const occ = Math.max(0.4, Math.min(1.1, 1 + (h0 - blur[p]) * 0.06));
      // the light: the key wrapping further in the red (light through skin), fills, the shade, the bounce
      let LR = amb[0] * (0.75 + 0.25 * tint[0]);
      let LG = amb[1] * (0.75 + 0.25 * tint[1]);
      let LB = amb[2] * (0.75 + 0.25 * tint[2]);
      for (const l of lamps) {
        const nd = nx * l.d[0] + ny * l.d[1] + nz * l.d[2];
        LR += l.c[0] * Math.max(0, (nd + l.w[0]) / (1 + l.w[0]));
        LG += l.c[1] * Math.max(0, (nd + l.w[1]) / (1 + l.w[1]));
        LB += l.c[2] * Math.max(0, (nd + l.w[2]) / (1 + l.w[2]));
      }
      if (bnc) {
        const up = Math.max(0, ny * 0.8 + nz * 0.2);
        LR += bnc[0] * up;
        LG += bnc[1] * up;
        LB += bnc[2] * up;
      }
      R *= LR * occ;
      G *= LG * occ;
      B *= LB * occ;
      // the sheen off the key: soft on skin, a hard glint on a nail
      const nh = Math.max(0, nx * half[0] + ny * half[1] + nz * half[2]);
      const spc = (m === 1 ? nh ** 70 * 1.1 + nh ** 12 * 0.18 : nh ** 22 * sheen + nh ** 6 * sheen * 0.25) * occ;
      R += spc * keyC[0];
      G += spc * keyC[1];
      B += spc * keyC[2];
      // the rim: the edge turned away from us, towards the light behind
      // (how far the surface has turned towards it, strongest along the silhouette: the instep tipped up at the sky
      // isn't an edge)
      if (rim) {
        const face = Math.max(0, nx * rimD[0] + ny * rimD[1]);
        const near = 1 - sstep(1, (rim.w ?? 7) * s, inside[p]);
        const rr = face ** 3 * (0.12 + 0.88 * near) * (0.6 + 0.4 * occ);
        R += rimC[0] * rr;
        G += rimC[1] * rr;
        B += rimC[2] * rr;
      }
      // the one outline, thin
      const e = (1 - sstep(0.5, 1.8, -Sf[p] * s + 0.5)) * ink;
      R *= 1 - e;
      G *= 1 - e;
      B *= 1 - e;
      const q4 = p * 4;
      d[q4] = Math.min(255, R * 255);
      d[q4 + 1] = Math.min(255, G * 255);
      d[q4 + 2] = Math.min(255, B * 255);
      d[q4 + 3] = a * 255;
    }
  }
  g.putImageData(img, 0, 0);
  if (o.flip) {
    const [m, mx] = makeCanvas(W, H);
    mx.translate(W, 0);
    mx.scale(-1, 1);
    mx.drawImage(c, 0, 0);
    return { canvas: m, ox: W - fig.ox, oy: fig.oy, s };
  }
  return { canvas: c, ox: fig.ox, oy: fig.oy, s };
}

/** Draw a hero foot at a stance with its sole's contact point at (x, y), `width` across (its design width, 220
 *  units), as drawFigure draws a roster foot. */
export function drawHeroFoot(ctx: Ctx, f: HeroFigure, stance: Pick<Stance, 'tilt' | 'sx' | 'sy' | 'lift'>, x: number, y: number, width: number): void {
  const k = width / 220;
  ctx.save();
  ctx.translate(x, y - stance.lift * k);
  ctx.rotate(stance.tilt);
  ctx.scale(stance.sx, stance.sy);
  const dd = k / f.s;
  ctx.drawImage(f.canvas, -f.ox * dd, -f.oy * dd, f.canvas.width * dd, f.canvas.height * dd);
  ctx.restore();
}
