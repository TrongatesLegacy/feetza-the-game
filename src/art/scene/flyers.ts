// Creatures in flight, far off: a dragon (or a great bird) seen small against a sky, its wings beating on a jointed arm
// (shoulder, elbow, wrist, the fingers fanning the membrane), its neck and tail swaying with each beat, its silhouette
// taking the air's colour with distance and caught along its underside by the light below it (a burning land, a
// sunset); a dragon can breathe fire as it flies. A glide path carries it round a loop in the sky (an orbit that comes
// nearer and goes away, or a pass across the frame and off it), so a live layer drawing it at t / its loop is
// seamless: its wingbeats are whole numbers per loop.
//
// - `flyer(ctx, x, y, s, beat, o)`: one, at (x, y), s its scale (1: about 110 units nose to tail), beat its wingbeat's
//   phase (0…1).
// - `glideAt(path, u)`: where a path puts it at u (0…1 round the loop): its place, scale, facing and bank.
// - `flyersLive(o)`: several, each on its path, as a live layer (cardLive's LiveFx).

import { type Ctx, mix, rgba, shade } from '../util';
import { type Air, airMix, glowFast } from './kit';
import { fireJet } from './fx';

export interface FlyerOpts {
  /** Facing: 1 right, −1 left; between (turning towards or away from us), it narrows. */
  face?: number;
  /** Banking (radians, + clockwise). */
  bank?: number;
  /** Its silhouette's colour near (the air takes it with `depth`). */
  col?: string;
  depth?: number;
  air?: Air;
  /** The light catching its underside and the leading edges of its wings (a fire below, a low sun), and how strong. */
  rimCol?: string;
  rim?: number;
  /** The sky behind it: the light along its back and the top of its far wing (the air's colour, lightened, by default). */
  skyCol?: string;
  /** How far its jaw is open (0…1; its breath's strength by default): a dragon whose breath the caller draws. */
  jaw?: number;
  /** Its neck turned (radians, + down towards its belly, − rearing back): the head goes with it and its breath comes
   *  straight out of the jaws along the head. A far dragon breathing turns its head down onto the plain by itself
   *  (`BREATH_NECK`); `aimNeck()` gives the turn that points its jaws at a target. */
  neck?: number;
  /** Breathing fire (0…1), and the breath's phase (fireJet's, periodic). */
  breath?: number;
  breathPh?: number;
  /** 'dragon' (horns, a long neck and tail, membrane wings) or 'bird' (feathered wings, a short tail). */
  kind?: 'dragon' | 'bird';
}

type P = [number, number];

/** A wing's outline in its own plane (x along the body, d out along the span), spread: shoulder, the arm's leading edge
 *  to the wrist, a thumb claw, then the fingers' tips fanning back with the membrane scalloped between them to the hip. */
const DRAGON_WING: P[] = [[10, 0], [0, 26], [-12, 52], [-4, 61], [-12, 52], [-34, 70], [-37, 55], [-56, 54], [-52, 40], [-64, 33], [-53, 21], [-52, 12], [-38, 8], [-22, 2]];
const BIRD_WING: P[] = [[8, 0], [2, 22], [-6, 44], [-10, 60], [-20, 66], [-26, 58], [-30, 46], [-30, 30], [-26, 16], [-18, 4]];
/** The wing's bones: from the shoulder (0) to the elbow (1) and the wrist (2), and the wrist to each finger's tip. */
const BONES = { arm: [0, 1, 2], fingers: [5, 7, 9, 11] };

/** A wing's outline on screen (the body's frame): its plane turned up by `flap` (radians) round the body's axis, seen
 *  from a little below (`view`: the near wing's underside shows, the far wing's top), its span folded in by `fold`. */
function wingAt(pts: P[], flap: number, fold: number, view: number): P[] {
  const sf = Math.sin(flap);
  const cf = Math.cos(flap);
  return pts.map(([x, d], i) => {
    // (folding: the wrist and fingers draw in towards the body, the tips swept back)
    const f = i === 0 ? 0 : fold * Math.min(1, d / 52);
    const dd = d * (1 - f * 0.45);
    return [x - f * 14, -dd * sf + dd * cf * view] as P;
  });
}

/** Where a dragon's neck bends from (its shoulders), and how much of the turn each neck point takes (head first). */
const NECK_PIVOT: P = [12, 1];
const NECK_SHARE = [1, 0.8, 0.4];

/** The body's spine (nose to tail) and its width along it, at a sway (−1…1) and a neck turn: a dragon's or a bird's. */
function spineOf(bird: boolean, sway: number, neck = 0): { spine: P[]; width: number[] } {
  if (bird) return { spine: [[30, -3], [22, -2], [10, 0], [-6, 1], [-16, 1 + sway], [-24, sway * 2]], width: [3, 5, 8, 7, 3.5, 0.8] };
  const spine: P[] = [[42, -9 + sway * 1.5], [34, -8 + sway], [24, -4], [12, 1], [-2, 3], [-16, 3], [-30, 2 + sway * 2], [-46, sway * 4], [-60, -2 + sway * 6]];
  // (the neck curls from the shoulders: each point turned about them, the head the most)
  if (neck)
    for (let i = 0; i < 3; i++) {
      const a = neck * NECK_SHARE[i];
      const dx = spine[i][0] - NECK_PIVOT[0];
      const dy = spine[i][1] - NECK_PIVOT[1];
      spine[i] = [NECK_PIVOT[0] + dx * Math.cos(a) - dy * Math.sin(a), NECK_PIVOT[1] + dx * Math.sin(a) + dy * Math.cos(a)];
    }
  return { spine, width: [4, 4.4, 6.5, 10, 11, 8.5, 4.6, 2.4, 0.8] };
}

/** How far a far dragon turns its head down onto the plain while it breathes (its breath along the head). */
export const BREATH_NECK = 0.5;
/** The breath leaves the jaws a little below the head's line (the jaw drops). */
const BREATH_DROP = 0.12;
/** The neck turn a flyer is drawn with (its own, or turned down to breathe). */
const neckOf = (o: Pick<FlyerOpts, 'neck' | 'breath' | 'kind'>): number => (o.kind === 'bird' ? 0 : (o.neck ?? BREATH_NECK * Math.min(1, (o.breath ?? 0) * 2)));

/** The wingbeat at a phase: the wing's flap and fold, the body's bob and the neck and tail's sway. */
function beatOf(beat: number): { flap: number; fold: number; bob: number; sway: number } {
  // a strong downstroke (the wing spread, sweeping down) and a quicker upstroke with the arm folding; the body rises
  // on the downstroke, the neck and tail sway a beat behind
  const ph = beat * Math.PI * 2;
  return { flap: 0.15 + Math.cos(ph) * 0.85, fold: Math.max(0, Math.sin(ph)) * 0.7, bob: Math.sin(ph) * 2.5, sway: Math.sin(ph - 1.3) };
}

/** Where a flyer's mouth is (its breath comes from there), for flyer(…) with the same arguments. */
export function flyerMouth(x: number, y: number, s: number, beat: number, o: Pick<FlyerOpts, 'face' | 'bank' | 'kind' | 'neck' | 'breath'> = {}): [number, number] {
  const face = o.face ?? 1;
  const fx = Math.sign(face || 1) * Math.max(0.2, Math.abs(face));
  const b = beatOf(beat);
  const neck = neckOf(o);
  const nose = spineOf(o.kind === 'bird', b.sway, neck).spine[0];
  // (the mouth on the head, turned with it)
  const mx = nose[0] + 12 * Math.cos(neck) - 2 * Math.sin(neck);
  const my = nose[1] + 12 * Math.sin(neck) + 2 * Math.cos(neck);
  const c = Math.cos(o.bank ?? 0);
  const sn = Math.sin(o.bank ?? 0);
  const lx = fx * mx * s;
  const ly = my * s;
  return [x + lx * c - ly * sn, y + b.bob * s + lx * sn + ly * c];
}

/** The way its breath goes on screen (radians): straight out of its jaws, along its head. */
export function breathDir(o: Pick<FlyerOpts, 'face' | 'bank' | 'kind' | 'neck' | 'breath'> = {}): number {
  const a = neckOf(o) + BREATH_DROP;
  return ((o.face ?? 1) >= 0 ? a : Math.PI - a) + (o.bank ?? 0);
}

/** The neck turn that points a flyer's jaws (and so its breath) at (tx, ty), held to what a neck can do (`max`, down
 *  towards its belly; it can rear back a little). Its body doesn't turn: past what its neck can reach, it can't aim. */
export function aimNeck(x: number, y: number, s: number, beat: number, o: Pick<FlyerOpts, 'face' | 'bank' | 'kind'>, tx: number, ty: number, max = 1.45): number {
  let neck = 0;
  // (the mouth moves as the neck turns: settle it in a few steps)
  for (let i = 0; i < 3; i++) {
    const [mx, my] = flyerMouth(x, y, s, beat, { ...o, neck });
    const th = Math.atan2(ty - my, tx - mx);
    let a = ((o.face ?? 1) >= 0 ? th : Math.PI - th) - (o.bank ?? 0) - BREATH_DROP;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    neck = Math.max(-0.5, Math.min(max, a));
  }
  return neck;
}

/** A tapered limb from a to b (half-widths w0, w1), round at both ends, as a path. */
function taper(p: Path2D, a: P, b: P, w0: number, w1: number): Path2D {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const nx = -(b[1] - a[1]) / l;
  const ny = (b[0] - a[0]) / l;
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  p.moveTo(a[0] + nx * w0, a[1] + ny * w0);
  p.lineTo(b[0] + nx * w1, b[1] + ny * w1);
  p.arc(b[0], b[1], w1, ang + Math.PI / 2, ang - Math.PI / 2, true);
  p.lineTo(a[0] - nx * w0, a[1] - ny * w0);
  p.arc(a[0], a[1], w0, ang - Math.PI / 2, ang + Math.PI / 2, true);
  p.closePath();
  return p;
}

const poly = (pts: P[], p: Path2D = new Path2D()): Path2D => {
  pts.forEach(([px, py], i) => (i ? p.lineTo(px, py) : p.moveTo(px, py)));
  p.closePath();
  return p;
};
const avg = (pts: P[]): P => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];

/** The near wing's membrane panels (indices into the dragon's wing outline): between each pair of fingers, from the
 *  wrist out to the scalloped edge, and the inner one between the last finger, the body and the arm. */
const PANELS = [
  [2, 5, 6, 7],
  [2, 7, 8, 9],
  [2, 9, 10, 11],
  [2, 11, 12, 13, 0, 1],
];

/**
 * One flyer at (x, y), scale s, at its wingbeat's phase `beat` (0…1), modelled rather than a silhouette: lit from below
 * (`rimCol`: a burning land, a low sun) and from the sky behind (`skyCol`).
 * - The body a tube shaded round, band by band along its curve: dark down its back with the sky's thin rim along it, its
 *   belly and the underside of its neck in the light below, belly plates across it, spines down its back.
 * - A dragon's head: skull, brow and snout, a jaw that drops as it breathes (the throat's glow inside), swept horns, an
 *   ember of an eye; its legs tucked under, claws curled.
 * - Its near wing's underside a membrane in panels between the finger bones, dark at the bones and lit towards its thin
 *   trailing edge (the light coming through it), veined, the bones tapered and caught on their lower edge; its far
 *   wing's top seen behind the body, the sky along its leading edge.
 * Detail drops off with its size on screen and its depth.
 */
export function flyer(ctx: Ctx, x: number, y: number, s: number, beat: number, o: FlyerOpts = {}): void {
  const face = o.face ?? 1;
  const fx = Math.sign(face || 1) * Math.max(0.2, Math.abs(face));
  const depth = o.depth ?? 0;
  const col = o.air ? airMix(o.col ?? '#140a0a', depth, o.air) : (o.col ?? '#140a0a');
  const farCol = mix(col, o.air?.color ?? '#3a2420', 0.22);
  const rimCol = o.rimCol ?? '#ff9a40';
  const rimA = (o.rim ?? 0.6) * (1 - depth * 0.6);
  const skyCol = o.skyCol ?? mix(o.air?.color ?? '#c87850', '#ffe0b0', 0.35);
  const skyA = 1 - depth * 0.5;
  // the light below on the underside: a mid band and the lit belly
  const warm = mix(rimCol, '#b83a14', 0.35);
  const lit = mix(col, warm, Math.min(0.7, 0.4 * rimA + 0.06));
  const midC = mix(col, warm, Math.min(0.4, 0.17 * rimA + 0.03));
  // the membrane's colour with light coming through it: blood-red, going gold at its thinnest
  const memb = mix(rimCol, '#a01c08', 0.55);
  const bird = o.kind === 'bird';
  // (edge-on through a turn it holds its fire: a breath only goes out ahead of it)
  const breath = bird ? 0 : (o.breath ?? 0) * Math.min(1, Math.abs(face) * 2.5);
  // its size on screen (texels per body unit): the fine detail only where it shows
  const m = ctx.getTransform();
  const px = s * (Math.hypot(m.a, m.b) || 1);
  const fine = px > 1 && depth < 0.45;
  const { flap, fold, bob, sway } = beatOf(beat);
  const wing = bird ? BIRD_WING : DRAGON_WING;
  ctx.save();
  ctx.translate(x, y + bob * s);
  ctx.rotate(o.bank ?? 0);
  ctx.scale(fx * s, s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // ——— the far wing, behind the body: its top seen, in the air, lit by the sky along its leading edge
  const far = wingAt(wing, flap * 0.92, fold, -0.32).map(([px0, py0]) => [px0 - 4, py0 - 3] as P);
  const farP = poly(far);
  ctx.fillStyle = farCol;
  ctx.fill(farP);
  if (!bird) {
    ctx.save();
    ctx.clip(farP);
    const tip = avg([far[5], far[7], far[9]]);
    const g = ctx.createLinearGradient(far[0][0], far[0][1], tip[0], tip[1]);
    g.addColorStop(0, rgba(shade(col, -0.4), 0.7));
    g.addColorStop(1, rgba(mix(farCol, skyCol, 0.3), 0.6 * skyA));
    ctx.fillStyle = g;
    ctx.fill(farP);
    if (fine) {
      // its bones as ridges on top
      ctx.strokeStyle = rgba(skyCol, 0.22 * skyA);
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      for (const i of BONES.fingers) {
        ctx.moveTo(far[2][0], far[2][1]);
        ctx.lineTo(far[i][0], far[i][1]);
      }
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = rgba(skyCol, 0.5 * skyA);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    BONES.arm.forEach((i, j) => (j ? ctx.lineTo(far[i][0], far[i][1]) : ctx.moveTo(far[i][0], far[i][1])));
    ctx.stroke();
  }

  // ——— the body: one tube along a swaying curve
  const neck = neckOf(o);
  const { spine, width } = spineOf(bird, sway, neck);
  const n = spine.length;
  const top: P[] = [];
  const bot: P[] = [];
  const nrm: P[] = [];
  for (let i = 0; i < n; i++) {
    const a = spine[Math.max(0, i - 1)];
    const b = spine[Math.min(n - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (b[1] - a[1]) / l;
    const ny = -(b[0] - a[0]) / l;
    nrm.push([nx, ny]);
    top.push([spine[i][0] - nx * width[i] * 0.5, spine[i][1] - ny * width[i] * 0.5]);
    bot.push([spine[i][0] + nx * width[i] * 0.5, spine[i][1] + ny * width[i] * 0.5]);
  }
  const nose = spine[0];
  const body = poly([...top, ...[...bot].reverse()]);
  const tail = spine[n - 1];
  if (!bird) poly([[tail[0] + 2, tail[1]], [tail[0] - 6, tail[1] - 5], [tail[0] - 11, tail[1] + 0.5], [tail[0] - 5, tail[1] + 5]], body);
  // its legs, tucked under: thigh and shin, the foot's claws curled (drawn first: the belly over their tops)
  if (!bird) {
    for (const [hx, hy, kx, ky, fx0, fy0, w] of [
      [10, 3, 6, 9, 9, 12, 2.6],
      [-12, 4, -17, 9, -13, 12.5, 3.4],
    ] as const) {
      const leg = new Path2D();
      taper(leg, [hx, hy], [kx, ky], w, w * 0.55);
      taper(leg, [kx, ky], [fx0, fy0], w * 0.55, w * 0.4);
      ctx.fillStyle = midC;
      ctx.fill(leg);
      if (fine) {
        ctx.strokeStyle = rgba(rimCol, 0.45 * rimA);
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(kx - 1, ky + w * 0.4);
        ctx.lineTo(fx0, fy0 + w * 0.3);
        ctx.stroke();
        ctx.strokeStyle = '#d8c8b0';
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        for (let c = -1; c <= 1; c++) {
          ctx.moveTo(fx0 + c * 1.1, fy0 + 0.5);
          ctx.quadraticCurveTo(fx0 + c * 1.4 + 1.2, fy0 + 2.2, fx0 + c * 1.1 + 2, fy0 + 1.4);
        }
        ctx.stroke();
      }
    }
  }
  ctx.fillStyle = col;
  ctx.fill(body);
  // shaded round, a segment at a time across its width: the sky's rim on its back, dark, then the light below
  // coming up its belly
  ctx.save();
  ctx.clip(body);
  for (let i = 0; i < n - 1; i++) {
    const q = poly([top[i], top[i + 1], bot[i + 1], bot[i]]);
    const t0 = avg([top[i], top[i + 1]]);
    const b0 = avg([bot[i], bot[i + 1]]);
    // (over-reach the seam a little so neighbours meet)
    const dx = (b0[0] - t0[0]) * 0.02;
    const dy = (b0[1] - t0[1]) * 0.02;
    const g = ctx.createLinearGradient(t0[0] - dx, t0[1] - dy, b0[0] + dx, b0[1] + dy);
    g.addColorStop(0, mix(col, skyCol, 0.35 * skyA));
    g.addColorStop(0.14, col);
    g.addColorStop(0.5, mix(col, midC, 0.5));
    g.addColorStop(0.82, lit);
    g.addColorStop(1, mix(lit, col, 0.35));
    ctx.fillStyle = g;
    ctx.fill(q);
    ctx.strokeStyle = g;
    ctx.lineWidth = 0.6;
    ctx.stroke(q);
  }
  if (fine && !bird) {
    // belly plates: lines across the lit underside, from the throat to the tail's root
    ctx.strokeStyle = rgba(shade(col, -0.5), 0.55);
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    for (let i = 1; i < n - 2; i++)
      for (let k = 0; k < 3; k++) {
        const t = k / 3;
        const sx = spine[i][0] + (spine[i + 1][0] - spine[i][0]) * t;
        const sy = spine[i][1] + (spine[i + 1][1] - spine[i][1]) * t;
        const wv = width[i] + (width[i + 1] - width[i]) * t;
        const [nx, ny] = nrm[i];
        ctx.moveTo(sx + nx * wv * 0.18, sy + ny * wv * 0.18);
        ctx.lineTo(sx + nx * wv * 0.48, sy + ny * wv * 0.48);
      }
    ctx.stroke();
    // a scale's speckle over the back
    ctx.fillStyle = rgba(skyCol, 0.12 * skyA);
    for (let i = 1; i < n - 1; i++)
      for (let k = 0; k < 4; k++) {
        const t = (k + 0.5) / 4;
        const sx = spine[i][0] + (spine[i + 1][0] - spine[i][0]) * t;
        const sy = spine[i][1] + (spine[i + 1][1] - spine[i][1]) * t;
        const [nx, ny] = nrm[i];
        const off = -width[i] * (0.2 + ((k * 37 + i * 11) % 5) * 0.05);
        ctx.fillRect(sx + nx * off, sy + ny * off, 0.9, 0.6);
      }
  }
  ctx.restore();
  // the rims: the light below along the belly's edge, the sky along the back
  ctx.strokeStyle = rgba(rimCol, 0.55 * rimA);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  bot.slice(1, n - 1).forEach(([px0, py0], i) => (i ? ctx.lineTo(px0, py0) : ctx.moveTo(px0, py0)));
  ctx.stroke();
  ctx.strokeStyle = rgba(skyCol, 0.45 * skyA);
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  top.slice(1, n - 1).forEach(([px0, py0], i) => (i ? ctx.lineTo(px0, py0) : ctx.moveTo(px0, py0)));
  ctx.stroke();

  if (!bird) {
    // spines down its back, lit at their tips by the sky
    const sp = new Path2D();
    for (let i = 1; i < n - 2; i++)
      for (let k = 0; k < 2; k++) {
        const t = k / 2;
        const bx = top[i][0] + (top[i + 1][0] - top[i][0]) * t;
        const by = top[i][1] + (top[i + 1][1] - top[i][1]) * t;
        const [nx, ny] = nrm[i];
        const hgt = 1.2 + width[i] * 0.22;
        poly([[bx + 1.4, by + 0.3], [bx - nx * hgt - 1.6, by - ny * hgt], [bx - 1.6, by + 0.3]], sp);
      }
    ctx.fillStyle = shade(col, -0.2);
    ctx.fill(sp);
    if (fine) {
      ctx.strokeStyle = rgba(skyCol, 0.35 * skyA);
      ctx.lineWidth = 0.35;
      ctx.stroke(sp);
    }

    // ——— the head: skull and snout, the jaw dropping as it breathes, horns swept back, an eye; turned with the neck
    const [hx, hy] = nose;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(neck);
    ctx.translate(-hx, -hy);
    const jaw = 0.12 + (o.jaw ?? breath) * 0.42;
    const hinge: P = [hx - 3, hy + 1.6];
    const rot = (p: P): P => {
      const dx = p[0] - hinge[0];
      const dy = p[1] - hinge[1];
      return [hinge[0] + dx * Math.cos(jaw) - dy * Math.sin(jaw), hinge[1] + dx * Math.sin(jaw) + dy * Math.cos(jaw)];
    };
    const jawPts = [[hx - 6, hy + 2.6], hinge, [hx + 11.5, hy + 1.8], [hx + 10.5, hy + 3.6], [hx + 2, hy + 4.6], [hx - 6, hy + 4.4]].map((p) => rot(p as P));
    // the open jaws, seen side on, are see-through: nothing fills the gap between them (no inside of the mouth, no
    // far jaw), the sky and the breath show through it; only the throat, in the corner where the jaws meet, is dark,
    // its fire glowing there as it breathes
    const throat = poly([[hinge[0] - 1.2, hinge[1] - 0.2], [hx + 1.5, hy + 1.6], rot([hx + 1.5, hy + 2.2])]);
    ctx.fillStyle = breath > 0 ? mix('#3a0a04', '#ffb040', breath * 0.8) : '#1a0604';
    ctx.fill(throat);
    const jawP = poly(jawPts);
    const jg = ctx.createLinearGradient(0, hy + 1, 0, hy + 6 + jaw * 8);
    jg.addColorStop(0, col);
    jg.addColorStop(0.7, lit);
    jg.addColorStop(1, mix(lit, col, 0.4));
    ctx.fillStyle = jg;
    ctx.fill(jawP);
    if (fine) {
      // teeth standing along the lower jaw's edge (under the skull; they show as the jaw drops, not crowded into the
      // gap while it's nearly shut)
      const lowT = Math.min(1, Math.max(0, (jaw - 0.14) / 0.1));
      if (lowT > 0) {
        ctx.fillStyle = rgba('#e8dcc4', lowT);
        for (let i = 0; i < 3; i++) {
          const tx = hx + 3.6 + i * 2.6;
          const tp = poly([rot([tx, hy + 1.9]), rot([tx + 0.55, hy + 0.5 - breath * 0.3]), rot([tx + 1.1, hy + 2])]);
          ctx.fill(tp);
        }
      }
    }
    const skull = poly([[hx - 7, hy - 4.2], [hx - 2, hy - 6], [hx + 2, hy - 5.2], [hx + 12, hy - 2.6], [hx + 13.6, hy - 0.8], [hx + 12.5, hy + 1.2], [hx + 2, hy + 1.8], [hx - 6, hy + 3]]);
    const sg = ctx.createLinearGradient(0, hy - 6.5, 0, hy + 2.5);
    sg.addColorStop(0, mix(col, skyCol, 0.4 * skyA));
    sg.addColorStop(0.25, col);
    sg.addColorStop(0.75, midC);
    sg.addColorStop(1, lit);
    ctx.fillStyle = sg;
    ctx.fill(skull);
    // horns: two, swept back off the brow, bone at their tips
    const horns = new Path2D();
    taper(horns, [hx - 3, hy - 5], [hx - 15, hy - 10.5], 1.5, 0.25);
    taper(horns, [hx - 5.5, hy - 4], [hx - 18, hy - 6.5], 1.3, 0.2);
    const hg = ctx.createLinearGradient(hx - 3, 0, hx - 18, 0);
    hg.addColorStop(0, shade(col, -0.1));
    hg.addColorStop(1, mix(col, '#c8b498', 0.5 * (1 - depth)));
    ctx.fillStyle = hg;
    ctx.fill(horns);
    if (fine) {
      // the brow's ridge and the snout's top catch the sky; a nostril; the jaw's lower edge lit
      ctx.strokeStyle = rgba(skyCol, 0.6 * skyA);
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(hx - 6, hy - 4.6);
      ctx.lineTo(hx - 2, hy - 6);
      ctx.lineTo(hx + 2, hy - 5.2);
      ctx.lineTo(hx + 12, hy - 2.6);
      ctx.stroke();
      ctx.strokeStyle = rgba(rimCol, 0.7 * rimA);
      ctx.beginPath();
      ctx.moveTo(jawPts[5][0], jawPts[5][1]);
      ctx.lineTo(jawPts[4][0], jawPts[4][1]);
      ctx.lineTo(jawPts[3][0], jawPts[3][1]);
      ctx.stroke();
      ctx.fillStyle = '#0a0302';
      ctx.beginPath();
      ctx.ellipse(hx + 11.4, hy - 1.6, 0.8, 0.5, -0.3, 0, Math.PI * 2);
      ctx.fill();
      // teeth along the upper lip
      ctx.fillStyle = '#e8dcc4';
      for (let i = 0; i < 4; i++) {
        const tx = hx + 3 + i * 2.4;
        ctx.beginPath();
        ctx.moveTo(tx, hy + 1.4);
        ctx.lineTo(tx + 0.6, hy + 2.8 + breath * 0.4);
        ctx.lineTo(tx + 1.1, hy + 1.3);
        ctx.fill();
      }
    }
    // the eye: an ember under the brow
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba('#ffb040', 0.9 * (1 - depth * 0.5));
    ctx.beginPath();
    ctx.ellipse(hx + 1.6, hy - 3.2, 1.3, 0.75, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();
  } else {
    const head = new Path2D();
    head.ellipse(nose[0] + 2, nose[1] - 0.5, 4.5, 3.2, 0, 0, Math.PI * 2);
    poly([[nose[0] + 5, nose[1] - 1.2], [nose[0] + 11, nose[1] + 0.6], [nose[0] + 5, nose[1] + 1.2]], head);
    ctx.fillStyle = midC;
    ctx.fill(head);
  }

  // ——— the near wing, over the body: its underside, lit from below and through
  const nw = wingAt(wing, flap, fold, 0.34);
  const near = poly(nw);
  ctx.fillStyle = mix(col, rimCol, 0.08 * rimA);
  ctx.fill(near);
  if (!bird) {
    ctx.save();
    ctx.clip(near);
    for (const pi of PANELS) {
      const pts = pi.map((i) => nw[i]);
      const pp = poly(pts);
      const edge = avg(pi.slice(1, 4).map((i) => nw[i]));
      // dark at the wrist, the light coming through towards the thin trailing edge
      const g = ctx.createLinearGradient(nw[2][0], nw[2][1], edge[0], edge[1]);
      g.addColorStop(0, shade(col, -0.3));
      g.addColorStop(0.5, mix(col, memb, 0.16 * rimA + 0.03));
      g.addColorStop(0.9, mix(col, memb, 0.42 * rimA + 0.05));
      g.addColorStop(1, mix(col, memb, 0.55 * rimA + 0.06));
      ctx.fillStyle = g;
      ctx.fill(pp);
      // the membrane billowing between its two bones: lit where it bends off the leading one, in shade along the next
      const a = nw[pi[1]];
      const b = nw[pi[3]];
      const bg = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
      bg.addColorStop(0, 'rgba(0,0,0,0)');
      bg.addColorStop(0.65, rgba(shade(col, -0.6), 0.18));
      bg.addColorStop(1, rgba(shade(col, -0.6), 0.45));
      ctx.fillStyle = bg;
      ctx.fill(pp);
      if (fine) {
        // the light through it, hottest where it's thinnest
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const cx0 = edge[0] * 0.7 + nw[2][0] * 0.3;
        const cy0 = edge[1] * 0.7 + nw[2][1] * 0.3;
        glowFast(ctx, cx0, cy0, Math.hypot(edge[0] - nw[2][0], edge[1] - nw[2][1]) * 0.45, memb, 0.22 * rimA);
        ctx.restore();
      }
    }
    if (fine) {
      // veins running out from the bones into the membrane, the membrane's thin edge glowing with the light through it
      ctx.strokeStyle = rgba(shade(col, -0.5), 0.5);
      ctx.lineWidth = 0.35;
      ctx.beginPath();
      for (const [a, b] of [
        [5, 7],
        [7, 9],
        [9, 11],
      ]) {
        for (let k = 1; k <= 2; k++) {
          const t = k / 3;
          const ax = nw[2][0] + (nw[a][0] - nw[2][0]) * (0.35 + t * 0.4);
          const ay = nw[2][1] + (nw[a][1] - nw[2][1]) * (0.35 + t * 0.4);
          const bx = nw[2][0] + (nw[b][0] - nw[2][0]) * (0.5 + t * 0.4);
          const by = nw[2][1] + (nw[b][1] - nw[2][1]) * (0.5 + t * 0.4);
          ctx.moveTo(ax, ay);
          ctx.quadraticCurveTo((ax + bx) / 2 + 1, (ay + by) / 2 + 2, bx, by);
        }
      }
      ctx.stroke();
    }
    // the shoulder's shadow where the wing leaves the body
    const sg = ctx.createRadialGradient(nw[0][0], nw[0][1], 0, nw[0][0], nw[0][1], 16);
    sg.addColorStop(0, rgba(shade(col, -0.6), 0.75));
    sg.addColorStop(1, rgba(shade(col, -0.6), 0));
    ctx.fillStyle = sg;
    ctx.fillRect(nw[0][0] - 16, nw[0][1] - 16, 32, 32);
    ctx.restore();
    // the trailing edge, thin, with the light through it
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(memb, 0.3 * rimA);
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let i = 5; i <= 13; i++) (i === 5 ? ctx.moveTo(nw[i][0], nw[i][1]) : ctx.lineTo(nw[i][0], nw[i][1]));
    ctx.stroke();
    ctx.restore();
    // the bones: the arm thick and tapering to the wrist, the fingers fine to their tips; their lower edge in the light
    const bones = new Path2D();
    taper(bones, nw[0], nw[1], 2.6, 1.9);
    taper(bones, nw[1], nw[2], 1.9, 1.4);
    taper(bones, nw[2], nw[3], 1.1, 0.3);
    for (const i of BONES.fingers) taper(bones, nw[2], nw[i], 1.1, 0.22);
    ctx.fillStyle = shade(col, -0.25);
    ctx.fill(bones);
    if (fine) {
      ctx.strokeStyle = rgba(rimCol, 0.32 * rimA);
      ctx.lineWidth = 0.4;
      ctx.beginPath();
      for (const [a, b] of [
        [0, 1],
        [1, 2],
        [2, 5],
        [2, 7],
        [2, 9],
        [2, 11],
      ]) {
        ctx.moveTo(nw[a][0], nw[a][1] + 1);
        ctx.lineTo(nw[b][0], nw[b][1] + 0.4);
      }
      ctx.stroke();
      // the thumb's claw
      ctx.strokeStyle = '#d8c8b0';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(nw[3][0], nw[3][1]);
      ctx.quadraticCurveTo(nw[3][0] + 2, nw[3][1] + 0.5, nw[3][0] + 2.4, nw[3][1] + 2.2);
      ctx.stroke();
    }
  } else {
    ctx.save();
    ctx.clip(near);
    const g = ctx.createLinearGradient(nw[0][0], nw[0][1], nw[5][0], nw[5][1]);
    g.addColorStop(0, col);
    g.addColorStop(1, mix(col, rimCol, 0.45 * rimA + 0.05));
    ctx.fillStyle = g;
    ctx.fill(near);
    ctx.restore();
  }
  // the light from below, soft over the underside of everything
  if (rimA > 0) {
    ctx.save();
    const all = new Path2D();
    all.addPath(body);
    all.addPath(near);
    ctx.clip(all);
    const g = ctx.createLinearGradient(0, -6, 0, 40);
    g.addColorStop(0, rgba(rimCol, 0));
    g.addColorStop(0.3, rgba(rimCol, rimA * 0.06));
    g.addColorStop(1, rgba(rimCol, rimA * 0.2));
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.fillRect(-80, -80, 160, 160);
    ctx.restore();
  }
  ctx.restore();
  // its breath: a jet of fire out of the jaws, down and ahead of it
  if (breath > 0) {
    const [bx, by] = flyerMouth(x, y, s, beat, o);
    const ang = breathDir(o);
    fireJet(ctx, bx, by, ang, 130 * s * breath, 3.5 * s, 38 * s * breath, o.breathPh ?? 0, { n: 12, a: 0.95 * (1 - depth * 0.4), stretch: 1.8, smoke: 0.35, rise: 10 * s });
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, bx, by, 16 * s, '#ffd070', 0.5 * breath);
    ctx.restore();
  }
}

export interface GlidePath {
  /** 'orbit': round an ellipse in the sky, nearer (bigger, higher) on one side, further on the other; 'pass': across
   *  the frame from (x, y) to (x1, y1), off it at both ends. */
  kind: 'orbit' | 'pass';
  x: number;
  y: number;
  /** Orbit: its half-width and how far it rises and falls; pass: where it ends. */
  rx?: number;
  ry?: number;
  x1?: number;
  y1?: number;
  /** Scale at its mid point, and how much it grows nearer (orbit: 0…1). */
  s: number;
  depth?: number;
  /** Where on the path it starts (0…1). */
  phase?: number;
  /** Orbit the other way round. */
  ccw?: boolean;
}

/** Where a path puts a flyer at u (0…1 round its loop), before its heading. */
function pathAt(p: GlidePath, u: number): { x: number; y: number; s: number; near: number } {
  const k = (((u + (p.phase ?? 0)) % 1) + 1) % 1;
  if (p.kind === 'pass') {
    const x1 = p.x1 ?? p.x + 600;
    const y1 = p.y1 ?? p.y;
    return { x: p.x + (x1 - p.x) * k, y: p.y + (y1 - p.y) * k + Math.sin(k * Math.PI * 4) * (p.ry ?? 4), s: p.s, near: 0 };
  }
  const a = k * Math.PI * 2 * (p.ccw ? -1 : 1);
  const near = Math.cos(a);
  // (nearer is bigger and higher in the sky)
  return { x: p.x + (p.rx ?? 120) * Math.sin(a), y: p.y - (p.ry ?? 20) * near, s: p.s * (1 + (p.depth ?? 0.35) * near), near };
}

/** Where a path puts a flyer at u (0…1 round its loop): its place, scale, and its heading: facing the way it travels
 *  (1 right … −1 left: edge-on, narrowed, as it turns towards or away from us at an orbit's ends, never tail first),
 *  its nose pitched along its climb or dive (`bank`: negative is nose up, for a flyer facing right). */
export function glideAt(p: GlidePath, u: number): { x: number; y: number; s: number; face: number; bank: number; near: number } {
  const at = pathAt(p, u);
  // its velocity across the screen, from either side of u (a pass's wrap jumps: take the side within it)
  const e = 1e-3;
  const a = pathAt(p, u - e);
  const b = pathAt(p, u + e);
  const jump = Math.abs(b.x - a.x) > Math.abs((p.x1 ?? p.x + 600) - p.x) * 0.5;
  // (across the wrap one side jumps: take the side that doesn't)
  const back = Math.abs(at.x - a.x) <= Math.abs(b.x - at.x);
  const [vx, vy] = !jump ? [b.x - a.x, b.y - a.y] : back ? [at.x - a.x, at.y - a.y] : [b.x - at.x, b.y - at.y];
  // (its fastest sideways speed round the path: the face narrows towards 0 only where it's heading in or out)
  const vmax = (p.kind === 'pass' ? Math.abs((p.x1 ?? p.x + 600) - p.x) : Math.PI * 2 * (p.rx ?? 120)) * 2 * e || 1;
  const face = Math.tanh((vx / vmax) * 4);
  // (pitched along its path while it's side-on; rolled into an orbit's turn a little)
  const pitch = Math.max(-0.45, Math.min(0.45, Math.sign(vx) * Math.atan2(vy, Math.abs(vx) + vmax * 0.15)));
  return { x: at.x, y: at.y, s: at.s, face, bank: pitch * Math.min(1, Math.abs(face) * 1.5), near: at.near };
}

export interface FlyerSpec extends Omit<FlyerOpts, 'face' | 'bank' | 'breathPh' | 'breath'> {
  path: GlidePath;
  /** Wingbeats a loop (a whole number: seamless). */
  beats: number;
  /** When it breathes fire: spans of the loop (0…1). */
  breath?: [number, number][];
}

/** How strongly a flyer breathes at u (each span eased in and out). */
export function breathAt(spans: [number, number][] | undefined, u: number): number {
  if (!spans) return 0;
  for (const [a, b] of spans) {
    if (u < a || u > b) continue;
    const k = (u - a) / (b - a);
    return Math.min(1, k / 0.15) * Math.min(1, (1 - k) / 0.2);
  }
  return 0;
}

/** Flyers on their paths as a live layer: each drawn at t over the loop `loop` (seconds). Far ones first. */
export function flyersLive(o: { flyers: FlyerSpec[]; loop: number }): { update(dt: number): void; draw(ctx: Ctx, t: number): void } {
  return {
    update() {},
    draw(ctx, t) {
      const u = (((t / o.loop) % 1) + 1) % 1;
      const at = o.flyers.map((f) => ({ f, g: glideAt(f.path, u) })).sort((a, b) => a.g.s - b.g.s);
      for (const { f, g } of at) {
        flyer(ctx, g.x, g.y, g.s, (u * f.beats) % 1, { ...f, face: g.face, bank: g.bank, breath: breathAt(f.breath, u), breathPh: (u * Math.max(1, Math.round(o.loop / 1.2))) % 1 });
      }
    },
  };
}
