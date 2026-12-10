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

import { type Ctx, mix, rgba } from '../util';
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

/** One flyer at (x, y), scale s, at its wingbeat's phase `beat` (0…1). */
export function flyer(ctx: Ctx, x: number, y: number, s: number, beat: number, o: FlyerOpts = {}): void {
  const face = o.face ?? 1;
  const fx = Math.sign(face || 1) * Math.max(0.2, Math.abs(face));
  const depth = o.depth ?? 0;
  const col = o.air ? airMix(o.col ?? '#140a0a', depth, o.air) : (o.col ?? '#140a0a');
  const farCol = mix(col, o.air?.color ?? '#3a2420', 0.22);
  const rimA = (o.rim ?? 0.6) * (1 - depth * 0.6);
  const bird = o.kind === 'bird';
  // the beat: a strong downstroke (the wing spread, sweeping down) and a quicker upstroke with the arm folding
  const ph = beat * Math.PI * 2;
  const flap = 0.15 + Math.cos(ph) * 0.85;
  const fold = Math.max(0, Math.sin(ph)) * 0.7;
  // the body rises on the downstroke; the neck and tail sway a beat behind
  const bob = Math.sin(ph) * 2.5;
  const sway = Math.sin(ph - 1.3);
  const wing = bird ? BIRD_WING : DRAGON_WING;
  ctx.save();
  ctx.translate(x, y + bob * s);
  ctx.rotate(o.bank ?? 0);
  ctx.scale(fx * s, s);
  const poly = (pts: P[], p: Path2D = new Path2D()) => {
    pts.forEach(([px, py], i) => (i ? p.lineTo(px, py) : p.moveTo(px, py)));
    p.closePath();
    return p;
  };
  // the far wing, behind the body (its top seen: a shade lighter, in the air)
  const far = wingAt(wing, flap * 0.92, fold, -0.32).map(([px, py]) => [px - 4, py - 3] as P);
  ctx.fillStyle = farCol;
  ctx.fill(poly(far));
  // the body: neck, chest, belly and tail as one tube of varying width along a swaying curve
  const spine: P[] = bird
    ? [[30, -3], [22, -2], [10, 0], [-6, 1], [-16, 1 + sway], [-24, sway * 2]]
    : [[42, -9 + sway * 1.5], [34, -8 + sway], [24, -4], [12, 1], [-2, 3], [-16, 3], [-30, 2 + sway * 2], [-46, sway * 4], [-60, -2 + sway * 6]];
  const width = bird ? [3, 5, 8, 7, 3.5, 0.8] : [4, 4.4, 6.5, 10, 11, 8.5, 4.6, 2.4, 0.8];
  const top: P[] = [];
  const bot: P[] = [];
  for (let i = 0; i < spine.length; i++) {
    const a = spine[Math.max(0, i - 1)];
    const b = spine[Math.min(spine.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (b[1] - a[1]) / l;
    const ny = -(b[0] - a[0]) / l;
    top.push([spine[i][0] - nx * width[i] * 0.5, spine[i][1] - ny * width[i] * 0.5]);
    bot.push([spine[i][0] + nx * width[i] * 0.5, spine[i][1] + ny * width[i] * 0.5]);
  }
  const body = poly([...top, ...[...bot].reverse()]);
  const nose = spine[0];
  if (!bird) {
    // the head: a heavy wedge of a snout, the jaw under it; horns swept back; the tail's spade; legs tucked
    poly([[nose[0] - 9, nose[1] - 3.6], [nose[0] + 9, nose[1] - 0.8], [nose[0] + 8.5, nose[1] + 1.4], [nose[0] - 7, nose[1] + 4]], body);
    const t = spine[spine.length - 1];
    poly([[t[0] + 2, t[1]], [t[0] - 6, t[1] - 5], [t[0] - 11, t[1] + 0.5], [t[0] - 5, t[1] + 5]], body);
    poly([[8, 4], [3, 11], [1, 10.5], [4, 4]], body);
    poly([[-10, 5], [-16, 11], [-18, 10], [-14, 4]], body);
  } else {
    body.ellipse(nose[0] + 2, nose[1] - 0.5, 4.5, 3.2, 0, 0, Math.PI * 2);
    poly([[nose[0] + 5, nose[1] - 1.2], [nose[0] + 11, nose[1] + 0.6], [nose[0] + 5, nose[1] + 1.2]], body);
  }
  ctx.fillStyle = col;
  ctx.fill(body);
  if (!bird) {
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(nose[0] - 7, nose[1] - 3);
    ctx.quadraticCurveTo(nose[0] - 13, nose[1] - 6, nose[0] - 18, nose[1] - 6);
    ctx.moveTo(nose[0] - 4, nose[1] - 3.2);
    ctx.quadraticCurveTo(nose[0] - 9, nose[1] - 8, nose[0] - 13, nose[1] - 10);
    ctx.stroke();
  }
  // the near wing, over the body (its underside seen)
  const nw = wingAt(wing, flap, fold, 0.34);
  const near = poly(nw);
  ctx.fill(near);
  // the light from below, soft over the underside of everything (a fire under it, a low sun)
  if (rimA > 0 && o.rimCol) {
    ctx.save();
    const all = new Path2D();
    all.addPath(body);
    all.addPath(near);
    ctx.clip(all);
    const g = ctx.createLinearGradient(0, -6, 0, 40);
    g.addColorStop(0, rgba(o.rimCol, 0));
    g.addColorStop(0.3, rgba(o.rimCol, rimA * 0.12));
    g.addColorStop(1, rgba(o.rimCol, rimA * 0.32));
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.fillRect(-80, -80, 160, 160);
    ctx.restore();
  }
  // the bones over the membrane: the arm and the fingers, dark, the arm's edge catching the light
  if (!bird) {
    ctx.strokeStyle = mix(col, '#000000', 0.45);
    ctx.lineWidth = 1.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    BONES.arm.forEach((i, j) => (j ? ctx.lineTo(nw[i][0], nw[i][1]) : ctx.moveTo(nw[i][0], nw[i][1])));
    for (const i of BONES.fingers) {
      ctx.moveTo(nw[2][0], nw[2][1]);
      ctx.lineTo(nw[i][0], nw[i][1]);
    }
    ctx.stroke();
  }
  ctx.restore();
  // its breath: a jet of fire out of the jaws, down and ahead of it
  if ((o.breath ?? 0) > 0 && !bird) {
    const c = Math.cos(o.bank ?? 0);
    const sn = Math.sin(o.bank ?? 0);
    const lx = fx * (nose[0] + 9) * s;
    const ly = (nose[1] + 1) * s;
    const bx = x + lx * c - ly * sn;
    const by = y + bob * s + lx * sn + ly * c;
    const ang = (fx > 0 ? 0.55 : Math.PI - 0.55) + (o.bank ?? 0);
    const b = o.breath!;
    fireJet(ctx, bx, by, ang, 130 * s * b, 3.5 * s, 38 * s * b, o.breathPh ?? 0, { n: 12, a: 0.95 * (1 - depth * 0.4), stretch: 1.8, smoke: 0.35, rise: 10 * s });
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, bx, by, 16 * s, '#ffd070', 0.5 * b);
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

/** Where a path puts a flyer at u (0…1 round its loop): its place, scale, facing (1 right … −1 left) and bank. */
export function glideAt(p: GlidePath, u: number): { x: number; y: number; s: number; face: number; bank: number; near: number } {
  const a = ((u + (p.phase ?? 0)) % 1) * Math.PI * 2 * (p.ccw ? -1 : 1);
  if (p.kind === 'pass') {
    const k = (u + (p.phase ?? 0)) % 1;
    const x1 = p.x1 ?? p.x + 600;
    const y1 = p.y1 ?? p.y;
    return { x: p.x + (x1 - p.x) * k, y: p.y + (y1 - p.y) * k + Math.sin(k * Math.PI * 4) * (p.ry ?? 4), s: p.s, face: Math.sign(x1 - p.x), bank: Math.cos(k * Math.PI * 4) * 0.08, near: 0 };
  }
  const near = Math.cos(a);
  const d = p.depth ?? 0.35;
  // (nearer is bigger and higher in the sky; it faces the way it's going across)
  const vx = Math.cos(a + Math.PI / 2) * (p.ccw ? -1 : 1);
  // (it turns quickly: a moment edge-on, not a long sliver)
  return { x: p.x + (p.rx ?? 120) * Math.sin(a), y: p.y - (p.ry ?? 20) * near, s: p.s * (1 + d * near), face: -Math.tanh(vx * 5), bank: -vx * 0.12 + Math.sin(a) * 0.06, near };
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
