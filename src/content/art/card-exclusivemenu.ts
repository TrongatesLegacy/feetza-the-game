// Exclusive Menu's card (Legendary: full art, layered, tilting): the golden carriage (run 14's concept gate, EM1). A night
// train crosses a tall stone viaduct over a river gorge at blue hour, seen wide from far below on the water: a golden
// saloon car at its head, lamps lit, the silhouettes of a few feet at its windows, and two plain dark carriages behind it
// (the shop's two fewer cards). The coupling flashes and lets go: the plain ones slow, stop and roll back into the
// tunnel they came out of, their lamps going out, while the golden carriage runs on alone, faster and faster, its
// windows' light streaking behind it, and away off the viaduct. The next train comes out of the tunnel, gold first. Far
// to near: the sky, the moon and the gorge beyond (depth 1), the viaduct and its cliffs (0.5), the river with
// the viaduct's reflection (0.45), the train and its light (the top drawing, 0.5).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { reflect } from '../../art/scene/mirror';
import { surface } from '../../art/scene/paint';
import { cirrus, cloud, stars } from '../../art/scene/sky';
import { bump, texture } from '../../art/scene/texture';
import { crag, farRidges } from '../../art/scene/world';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('exclusivemenu');

const W = 560;
const H = 600;
const LOOP = 8;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// ——— the layout ———

/** The rail (the wheels' foot), the deck's cornice under it, the arches' crowns and springings, the river. */
const RAIL = 192;
const CORNICE = 206;
const CROWN = 226;
const SPRING = 252;
const WATER = 440;
/** The piers: the first abuts the left cliff; one every SPAN; each PIER wide. */
const SPAN = 74;
const PIER = 17;
const PIERS = Array.from({ length: 9 }, (_, i) => 52 + i * SPAN);
/** Seen from far below, the piers lean in towards the top: a pier's middle and half-width at height y (they spread
 *  as they go down to the water). */
const spread = (y: number) => 1 + Math.max(0, y - CROWN) * 0.0008;
const pierX = (P: number, y: number) => 280 + (P - 280) * spread(y);
const pierHW = (y: number) => (PIER / 2) * spread(y);
/** The arch between pier i and i+1: its two jambs at the springing, its middle and radius. */
function archOf(i: number): { x0: number; x1: number; cx: number; rr: number } {
  const x0 = pierX(PIERS[i], SPRING) + pierHW(SPRING);
  const x1 = pierX(PIERS[i + 1], SPRING) - pierHW(SPRING);
  return { x0, x1, cx: (x0 + x1) / 2, rr: (x1 - x0) / 2 };
}
/** A pier's outline from y0 down to y1. */
function pierPath(c: Ctx, P: number, y0: number, y1: number): void {
  c.moveTo(pierX(P, y0) - pierHW(y0), y0);
  c.lineTo(pierX(P, y0) + pierHW(y0), y0);
  c.lineTo(pierX(P, y1) + pierHW(y1), y1);
  c.lineTo(pierX(P, y1) - pierHW(y1), y1);
  c.closePath();
}
/** The tunnel's mouth in the left cliff: the train is hidden left of it. */
const PORT_X = 46;
/** The moon. */
const MOON = { x: 452, y: 64, r: 17 };

/** The cars: the golden saloon (its half-length, height over the rail) and a plain carriage; the gap between them. */
const GH = 98;
const PH = 78;
const CAR_H = 88;
const GAP = 8;
/** Where the plain cars' middles sit behind the gold one's while coupled. */
const BEHIND = [GH + GAP + PH, GH + GAP + PH * 3 + GAP];

// ——— the beats ———
const T = { unhook: 2.6, out: 4.7, stop: 3.2, back0: 3.25, back1: 4.5 };
const STILL_T = 3.7;

/** A cubic from p0 (speed v0) to p1 (speed v1) over d seconds, at u (0…1). */
function hermite(p0: number, p1: number, v0: number, v1: number, d: number, u: number): number {
  const u2 = u * u;
  const u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * d * v0 + (-2 * u3 + 3 * u2) * p1 + (u3 - u2) * d * v1;
}

/** The gold car's middle at t (and its speed). Creeping over the viaduct, away from the unhook, gone; out of the
 *  tunnel again and slowing to the creep where the loop began. */
function goldX(t: number): { x: number; v: number } {
  const V = 20;
  const A = 140;
  if (t < T.unhook) return { x: 300 + V * t, v: V };
  if (t < T.out) {
    const s = t - T.unhook;
    return { x: 300 + V * T.unhook + V * s + 0.5 * A * s * s, v: V + A * s };
  }
  const d = LOOP - T.out;
  const u = (t - T.out) / d;
  const p0 = PORT_X - GH;
  const v0 = 170;
  // (the cubic's slope at u, in units a second)
  const du = (6 * u * u - 6 * u) * p0 + (3 * u * u - 4 * u + 1) * d * v0 + (-6 * u * u + 6 * u) * 300 + (3 * u * u - 2 * u) * d * V;
  return { x: hermite(p0, 300, v0, V, d, u), v: du / d };
}

/** The plain cars' lead middle at t: coupled behind the gold one; after the unhook coasting to a stop, then rolling
 *  back into the tunnel. Their lamps (0…1). */
function plainX(t: number): { x: number; lamps: number } {
  if (t < T.unhook || t >= T.out) return { x: goldX(t).x - BEHIND[0], lamps: 1 };
  const x0 = 300 + 20 * T.unhook - BEHIND[0];
  const s = Math.min(t, T.stop) - T.unhook;
  const coast = 20 * s - (20 / (2 * (T.stop - T.unhook))) * s * s;
  const back = sstep(T.back0, T.back1, t);
  const x = x0 + coast - back * (x0 + coast - (PORT_X - PH - 30));
  return { x, lamps: 1 - sstep(T.unhook + 0.3, T.unhook + 1.5, t) };
}

// ——— the sky and the gorge ———

function sky(ctx: Ctx, r: R): void {
  // blue hour: deep cobalt overhead, lighter and cooler down to a last warmth over the far hills
  const g = ctx.createLinearGradient(0, 0, 0, 330);
  g.addColorStop(0, '#0a1230');
  g.addColorStop(0.45, '#1c2c5c');
  g.addColorStop(0.78, '#46548a');
  g.addColorStop(0.92, '#7a6e8e');
  g.addColorStop(1, '#b88a7a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 340);
  stars(ctx, r, { x: 0, y: 0, w: W, h: 130 }, 26, '#e8eeff');
  // the moon, rising pale, its halo in the thin cloud
  const hg = ctx.createRadialGradient(MOON.x, MOON.y, MOON.r, MOON.x, MOON.y, MOON.r * 6);
  hg.addColorStop(0, rgba('#c8d4ff', 0.35));
  hg.addColorStop(1, rgba('#c8d4ff', 0));
  ctx.fillStyle = hg;
  ctx.fillRect(MOON.x - MOON.r * 6, MOON.y - MOON.r * 6, MOON.r * 12, MOON.r * 12);
  const mg = ctx.createRadialGradient(MOON.x - 5, MOON.y - 5, 2, MOON.x, MOON.y, MOON.r);
  mg.addColorStop(0, '#fbfaf2');
  mg.addColorStop(0.8, '#dcdcd0');
  mg.addColorStop(1, '#b8bab4');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.arc(MOON.x, MOON.y, MOON.r, 0, TAU);
  ctx.fill();
  // its seas
  ctx.fillStyle = rgba('#9a9ca0', 0.2);
  for (const [dx, dy, rr] of [
    [-5, -3, 4],
    [4, 5, 3],
    [6, -5, 2.4],
    [-2, 7, 2],
  ]) {
    ctx.beginPath();
    ctx.arc(MOON.x + dx, MOON.y + dy, rr, 0, TAU);
    ctx.fill();
  }
  cirrus(ctx, r, { x: 0, y: 40, w: W, h: 120 }, '#8a94c8', 0.22, -0.04, 12);
  // a long bank of cloud low over the gorge on the left, its top caught by the moon
  cloud(ctx, r, 150, 118, 300, 34, { lit: '#c8d0f0', body: '#3a4272', shadow: '#1e2448', sunX: MOON.x, sunY: MOON.y, kind: 'stratus', rim: 0.6, a: 0.8 });
  cloud(ctx, r, 90, 70, 180, 22, { lit: '#b8c0e8', body: '#2e3664', shadow: '#1a2040', sunX: MOON.x, sunY: MOON.y, kind: 'stratus', rim: 0.5, a: 0.6 });
  // the gorge beyond the viaduct: far hills, then its walls closing in, mist in its depths
  const air = { color: '#5a6490', far: 0.8 };
  farRidges(ctx, r, 0, W, { horizon: 318, n: 3, h: 60, kind: 'hills', col: '#1a2038', air, light: [MOON.x, MOON.y], lightCol: '#a8b4e0' });
  // the gorge's wooded sides falling away into its depths, ridge behind ridge, paler and bluer the farther, mist between
  const ridge = (side: number, y0: number, y1: number, depth: number, seed: number) => {
    const rr = rng(seed);
    const col = mix('#141a32', '#5a6490', depth);
    const pts: [number, number][] = [];
    const xa = side < 0 ? -10 : W + 10;
    const xb = side < 0 ? 300 : 260;
    for (let k = 0; k <= 24; k++) {
      const u = k / 24;
      const x = xa + (xb - xa) * u;
      const y = y0 + (y1 - y0) * Math.pow(u, 1.3) - Math.sin(u * 9 + seed) * 6 - rr() * 5;
      pts.push([x, y]);
    }
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(xa, WATER + 2);
    pts.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.lineTo(xb, WATER + 2);
    ctx.closePath();
    ctx.fill();
    // (its trees along the crest: a ragged fringe, the moon catching the side towards it)
    ctx.fillStyle = col;
    for (const [x, y] of pts) {
      for (let j = 0; j < 2; j++) {
        const tx = x + (rr() - 0.5) * 14;
        const th = 6 + rr() * 8 * (1 - depth);
        ctx.beginPath();
        ctx.moveTo(tx, y - th);
        ctx.lineTo(tx + th * 0.3, y + 2);
        ctx.lineTo(tx - th * 0.3, y + 2);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.strokeStyle = rgba('#a8b4e0', 0.12 * (1 - depth) + (side > 0 ? 0 : 0.06));
    ctx.lineWidth = 1;
    ctx.beginPath();
    pts.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    const mg = ctx.createLinearGradient(0, y1 - 10, 0, WATER);
    mg.addColorStop(0, rgba('#7a84b0', 0));
    mg.addColorStop(1, rgba('#7a84b0', 0.35));
    ctx.fillStyle = mg;
    ctx.fillRect(0, y1 - 10, W, WATER - y1 + 10);
  };
  ridge(-1, 250, 352, 0.7, 3);
  ridge(1, 236, 346, 0.62, 5);
  ridge(-1, 286, 390, 0.42, 7);
  ridge(1, 270, 384, 0.36, 9);
  ridge(-1, 330, 420, 0.18, 11);
  ridge(1, 318, 414, 0.14, 13);
}

// ——— the viaduct ———

/** The masonry's outline: the deck from the cliff to past the card's edge, the piers down into the water, the arches
 *  cut out between them (round heads on tall openings). */
function masonry(c: Ctx): void {
  c.beginPath();
  c.rect(PORT_X - 6, RAIL - 12, W + 30 - PORT_X, CORNICE - RAIL + 14);
  c.rect(PORT_X - 6, CORNICE, W + 30 - PORT_X, CROWN - CORNICE + 2);
  for (const P of PIERS) pierPath(c, P, CORNICE, WATER + 8);
  // the spandrels down to each arch's head
  for (let i = 0; i < PIERS.length - 1; i++) {
    const { x0, x1, cx, rr } = archOf(i);
    c.moveTo(x0, CROWN);
    c.lineTo(x0, SPRING);
    c.arc(cx, SPRING, rr, Math.PI, 0);
    c.lineTo(x1, CROWN);
    c.closePath();
  }
}

/** The viaduct painted alone (also mirrored in the river): stone in courses lit by the moon from the upper right, each
 *  arch's soffit seen from below, voussoirs round the heads, the cornice's shadow, the parapet and the rail. */
function viaductImg(r: R, k: number): HTMLCanvasElement {
  const [c, x] = makeCanvas(Math.ceil(W * k), Math.ceil((WATER + 12) * k));
  x.scale(k, k);
  x.save();
  masonry(x);
  x.clip();
  surface(x, r, { x: 0, y: RAIL - 14, w: W, h: WATER + 30 - RAIL }, '#4e4a58', { warm: '#7a6a70', cool: '#262a44', cells: 6, mottle: 0.5, strokes: 0.3, grain: 0.3, seed: 12 });
  texture(x, 'stone', 'alpha', { x: 0, y: RAIL - 14, w: W, h: WATER + 30 - RAIL }, { scale: 70, alpha: 0.6 });
  bump(x, 'stone', 'alpha', { x: 0, y: RAIL - 14, w: W, h: WATER + 30 - RAIL }, { scale: 70, alpha: 0.45, light: [0.6, -1] });
  // the piers: a front face and a narrow side face turned from the moon, courses of ashlar, the stone darker and wetter
  // towards the water, mist round their feet
  for (const P of PIERS) {
    x.save();
    x.beginPath();
    pierPath(x, P, CROWN, WATER + 10);
    x.clip();
    const mid = (SPRING + WATER) / 2;
    const sg = x.createLinearGradient(pierX(P, mid) - pierHW(mid), 0, pierX(P, mid) + pierHW(mid), 0);
    sg.addColorStop(0, rgba('#0a0c1a', 0.5));
    sg.addColorStop(0.28, rgba('#0a0c1a', 0.1));
    sg.addColorStop(0.7, rgba('#c8d0f0', 0.06));
    sg.addColorStop(1, rgba('#d8e0ff', 0.2));
    x.fillStyle = sg;
    x.fillRect(pierX(P, WATER) - pierHW(WATER) - 4, CROWN, pierHW(WATER) * 2 + 8, WATER - CROWN + 10);
    x.strokeStyle = rgba('#0a0a16', 0.4);
    x.lineWidth = 0.9;
    for (let y = CROWN + 8; y < WATER; y += 9) {
      x.beginPath();
      x.moveTo(pierX(P, y) - pierHW(y), y);
      x.lineTo(pierX(P, y) + pierHW(y), y);
      x.stroke();
      const jx = pierX(P, y) + ((Math.floor(y / 9) % 2) - 0.5) * 5 * spread(y);
      x.beginPath();
      x.moveTo(jx, y - 9);
      x.lineTo(jx, y);
      x.stroke();
    }
    // streaks of damp down it from the impost, and the water line's darker wet stone
    const wg = x.createLinearGradient(0, WATER - 40, 0, WATER + 6);
    wg.addColorStop(0, rgba('#0a0c18', 0));
    wg.addColorStop(1, rgba('#0a0c18', 0.45));
    x.fillStyle = wg;
    x.fillRect(pierX(P, WATER) - 20, WATER - 40, 40, 50);
    x.restore();
    // the impost at the springing: a moulded band, lit on top
    const ix = pierX(P, SPRING);
    const ih = pierHW(SPRING);
    x.fillStyle = rgba('#8a86a0', 0.5);
    x.fillRect(ix - ih - 2, SPRING - 2, ih * 2 + 4, 3);
    x.fillStyle = rgba('#05060e', 0.45);
    x.fillRect(ix - ih - 2, SPRING + 1, ih * 2 + 4, 2);
  }
  // each arch's head: the soffit seen from under it (a band of shadowed stone inside the curve), the voussoirs fanned
  // round it, the keystone
  for (let i = 0; i < PIERS.length - 1; i++) {
    const { cx, rr } = archOf(i);
    x.lineWidth = 1;
    for (let a = Math.PI; a <= TAU + 0.01; a += Math.PI / 9) {
      x.strokeStyle = rgba('#0a0a16', 0.45);
      x.beginPath();
      x.moveTo(cx + Math.cos(a) * rr, SPRING + Math.sin(a) * rr);
      x.lineTo(cx + Math.cos(a) * (rr + 9), SPRING + Math.sin(a) * (rr + 9));
      x.stroke();
    }
    x.strokeStyle = rgba('#0a0a16', 0.5);
    x.beginPath();
    x.arc(cx, SPRING, rr + 9, Math.PI, 0);
    x.stroke();
    // (the ring's outer edge catching the moon on its right)
    x.strokeStyle = rgba('#c8d4ff', 0.22);
    x.beginPath();
    x.arc(cx, SPRING, rr + 0.8, -Math.PI / 2, -0.1);
    x.stroke();
    x.fillStyle = rgba('#8a88a0', 0.35);
    x.fillRect(cx - 3, SPRING - rr - 9, 6, 9);
  }
  // the deck: its face in courses, the cornice jutting under the parapet with its shadow, the parapet's coping lit
  x.strokeStyle = rgba('#0a0a16', 0.35);
  x.lineWidth = 0.9;
  for (let y = CORNICE + 7; y < CROWN; y += 7) {
    x.beginPath();
    x.moveTo(PORT_X, y);
    x.lineTo(W + 20, y);
    x.stroke();
  }
  // (corbels under the cornice, seen from below: a row of small brackets, each with its shadow)
  for (let cx = PORT_X + 4; cx < W + 10; cx += 11) {
    x.fillStyle = '#4a4658';
    x.fillRect(cx, CORNICE + 1, 5, 5);
    x.fillStyle = rgba('#05060e', 0.5);
    x.fillRect(cx + 5, CORNICE + 2, 2, 5);
    x.fillStyle = rgba('#b8c0e8', 0.25);
    x.fillRect(cx, CORNICE + 5.2, 5, 0.8);
  }
  x.fillStyle = '#5c586a';
  x.fillRect(PORT_X - 6, CORNICE - 4, W, 5);
  x.fillStyle = rgba('#d0d8ff', 0.25);
  x.fillRect(PORT_X - 6, CORNICE - 4, W, 1.2);
  const cg = x.createLinearGradient(0, CORNICE + 1, 0, CORNICE + 9);
  cg.addColorStop(0, rgba('#05060e', 0.6));
  cg.addColorStop(1, rgba('#05060e', 0));
  x.fillStyle = cg;
  x.fillRect(PORT_X - 6, CORNICE + 1, W, 8);
  x.fillStyle = rgba('#3a3648', 0.8);
  x.fillRect(PORT_X - 6, RAIL - 2, W, CORNICE - 4 - RAIL + 2);
  x.fillStyle = rgba('#b8c0e8', 0.3);
  x.fillRect(PORT_X - 6, RAIL - 2, W, 1.4);
  // the rails on the deck, a glint of the moon along them
  x.strokeStyle = rgba('#d8e0ff', 0.45);
  x.lineWidth = 1;
  x.beginPath();
  x.moveTo(PORT_X, RAIL - 1);
  x.lineTo(W + 20, RAIL - 1);
  x.stroke();
  // the air between us and it: the mist rising off the river up the piers, the far piers a touch paler
  const hg = x.createLinearGradient(0, SPRING, 0, WATER + 8);
  hg.addColorStop(0, rgba('#6a74a0', 0));
  hg.addColorStop(1, rgba('#6a74a0', 0.4));
  x.fillStyle = hg;
  x.fillRect(0, SPRING, W, WATER + 8 - SPRING);
  x.restore();
  // the arches' soffits, seen from under them: a crescent of shadowed stone inside each head, its far edge lit
  for (let i = 0; i < PIERS.length - 1; i++) {
    const { x0, x1, cx, rr } = archOf(i);
    x.save();
    x.beginPath();
    x.arc(cx, SPRING, rr, Math.PI, 0);
    x.lineTo(x1, SPRING + 30);
    x.lineTo(x0, SPRING + 30);
    x.closePath();
    x.clip();
    x.beginPath();
    x.rect(x0 - 2, SPRING - rr - 2, rr * 2 + 4, rr + 40);
    x.arc(cx, SPRING + 8, rr, 0, Math.PI, true);
    x.lineTo(x0 - 2, SPRING + 40);
    x.fillStyle = '#26243a';
    x.fill('evenodd');
    x.strokeStyle = rgba('#05060e', 0.6);
    x.lineWidth = 0.8;
    for (let a = Math.PI + 0.2; a < TAU - 0.1; a += 0.3) {
      x.beginPath();
      x.moveTo(cx + Math.cos(a) * rr, SPRING + Math.sin(a) * rr);
      x.lineTo(cx + Math.cos(a) * rr, SPRING + 8 + Math.sin(a) * rr);
      x.stroke();
    }
    x.strokeStyle = rgba('#a8b0d8', 0.25);
    x.lineWidth = 1;
    x.beginPath();
    x.arc(cx, SPRING + 8, rr, Math.PI * 1.05, Math.PI * 1.95);
    x.stroke();
    x.restore();
  }
  return c;
}

/** The left cliff: the gorge's near wall, the tunnel's portal cut into it at the rail (its stone ring seen side on, the
 *  dark inside), pines on top; and the right bank's foot at the card's edge. */
const LEFT_CLIFF: [number, number][] = [
  [-10, -10],
  [12, -10],
  [26, 24],
  [22, 58],
  [40, 92],
  [36, 128],
  [50, 150],
  [52, RAIL + 8],
  [68, 300],
  [92, 384],
  [128, WATER + 6],
  [-10, WATER + 6],
];
function cliffs(ctx: Ctx, r: R): void {
  crag(ctx, r, LEFT_CLIFF, { col: '#2a2c3e', light: [0.8, -0.6], lightCol: '#8a96d0', wet: 0.3, facet: 18, strata: 26, dip: 0.1, edgeX: 30 });
  // the portal: dressed stone round the tunnel's mouth, its inside dark
  ctx.fillStyle = '#4a4656';
  ctx.beginPath();
  ctx.moveTo(PORT_X - 12, RAIL + 10);
  ctx.lineTo(PORT_X - 12, RAIL - CAR_H - 10);
  ctx.quadraticCurveTo(PORT_X - 2, RAIL - CAR_H - 22, PORT_X + 6, RAIL - CAR_H - 8);
  ctx.lineTo(PORT_X + 6, RAIL + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#05060c';
  ctx.fillRect(PORT_X - 30, RAIL - CAR_H - 4, PORT_X - 12 - (PORT_X - 30), CAR_H + 6);
  ctx.strokeStyle = rgba('#0a0a14', 0.6);
  ctx.lineWidth = 1;
  for (let y = RAIL - CAR_H; y < RAIL + 6; y += 10) {
    ctx.beginPath();
    ctx.moveTo(PORT_X - 12, y);
    ctx.lineTo(PORT_X + 6, y);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#c8d0ff', 0.3);
  ctx.beginPath();
  ctx.moveTo(PORT_X + 6, RAIL - CAR_H - 8);
  ctx.lineTo(PORT_X + 6, RAIL + 8);
  ctx.stroke();
}

/** The river: the sky and the viaduct mirrored in it, broken into bands by a slow current, darker towards us; a few
 *  rocks and foam lines at the piers' cutwaters. */
function river(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, WATER, 0, H);
  g.addColorStop(0, '#5a6290');
  g.addColorStop(0.35, '#2a3460');
  g.addColorStop(1, '#0a1028');
  ctx.fillStyle = g;
  ctx.fillRect(0, WATER, W, H - WATER);
  const k = ctx.getTransform().a || 1;
  const img = viaductImg(rng(12), k);
  const wob = (y: number) => Math.sin(y * 0.55) * (0.6 + (y - WATER) * 0.03) + Math.sin(y * 0.19 + 1) * 1.2;
  reflect(ctx, img, { x: 0, y: 0, w: W, h: WATER + 12 }, WATER + 2, { a: 0.6, row: 2, wobble: wob, clip: { x: 0, y: WATER, w: W, h: H - WATER }, squash: 0.92 });
  // the cliff mirrored too, dark
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, WATER, W, H - WATER);
  ctx.clip();
  ctx.translate(0, WATER * 2 + 4);
  ctx.scale(1, -1);
  ctx.fillStyle = rgba('#10142a', 0.7);
  ctx.beginPath();
  LEFT_CLIFF.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // the current: long pale streaks and dark troughs across it
  for (let i = 0; i < 60; i++) {
    const y = WATER + 4 + r() ** 1.3 * (H - WATER);
    const len = 20 + r() * 80 * (1 + (y - WATER) / 100);
    ctx.fillStyle = rgba(r() < 0.5 ? '#c8d0f0' : '#05081a', 0.06 + r() * 0.08);
    ctx.fillRect(r() * W - len / 2, y, len, 0.8 + (y - WATER) * 0.008);
  }
  // foam round the cutwaters at the piers' feet
  for (const P of PIERS) {
    const px = pierX(P, WATER);
    ctx.fillStyle = rgba('#dfe6ff', 0.35);
    ctx.beginPath();
    ctx.ellipse(px, WATER + 3, PIER * 0.9, 2.4, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#dfe6ff', 0.15);
    ctx.beginPath();
    ctx.ellipse(px + 10, WATER + 8, PIER * 1.3, 2, 0, 0, TAU);
    ctx.fill();
  }
  // nearer the water darkens: calm under the text
  const ng = ctx.createLinearGradient(0, 470, 0, H);
  ng.addColorStop(0, rgba('#04060e', 0));
  ng.addColorStop(1, rgba('#04060e', 0.5));
  ctx.fillStyle = ng;
  ctx.fillRect(0, 470, W, H - 470);
}

// ——— the train ———

const FEET: { id: string; win: number }[] = [
  { id: 'bob', win: 0 },
  { id: 'patty', win: 1 },
  { id: 'tina', win: 2 },
];
/** The feet at the windows: lit by the saloon's lamps from above and behind, a warm rim round them against the glow. */
const SIL_LIGHT: FootLight = { key: { from: [0.3, -1], lit: '#ffe0b0', shade: '#8a5a48' }, rims: [{ from: [0, -1], col: '#fff0c0', w: 1.6, soft: 0.8, a: 0.9 }], fade: [170, 110] };
const feetC = C.map<string, LitFoot>();
function* footSteps(id: string): Generator<void, LitFoot> {
  const got = feetC.get(id);
  if (got) return got;
  const f = yield* litFootSteps(id, STANCES.awe.pose, 34, { leg: 120, light: SIL_LIGHT });
  feetC.set(id, f);
  return f;
}

/** A car's box on its canvas: the body from x 0 to 2·half, the roof over it, the bogies under it. */
const PAD = 6;
const carCanvas = (half: number) => makeCanvas(Math.ceil(half * 2 + PAD * 2), CAR_H + PAD * 2);

/** A car's body: its outline (a long box, its ends rounded, the clerestory along its roof). */
function carBody(c: Ctx, half: number): void {
  const x0 = PAD;
  const x1 = PAD + half * 2;
  const top = PAD + 14;
  const bot = PAD + CAR_H - 14;
  c.beginPath();
  c.moveTo(x0 + 6, top);
  c.lineTo(x1 - 6, top);
  c.quadraticCurveTo(x1, top, x1, top + 8);
  c.lineTo(x1, bot);
  c.lineTo(x0, bot);
  c.lineTo(x0, top + 8);
  c.quadraticCurveTo(x0, top, x0 + 6, top);
  c.closePath();
}

/** The roof (its curve and the clerestory with its little lit lights) and the bogies, wheels and underframe. */
function carRoofAndBogies(c: Ctx, half: number, metal: string, lit: string, litA: number): void {
  const x0 = PAD;
  const x1 = PAD + half * 2;
  const top = PAD + 14;
  const bot = PAD + CAR_H - 14;
  // the roof: a low curve, the clerestory raised along its middle
  const rg = c.createLinearGradient(0, PAD, 0, top + 2);
  rg.addColorStop(0, mix(metal, '#ffffff', 0.15));
  rg.addColorStop(1, mix(metal, '#000000', 0.4));
  c.fillStyle = rg;
  c.beginPath();
  c.moveTo(x0 + 2, top + 2);
  c.quadraticCurveTo(x0 + 6, PAD + 6, x0 + 18, PAD + 6);
  c.lineTo(x1 - 18, PAD + 6);
  c.quadraticCurveTo(x1 - 6, PAD + 6, x1 - 2, top + 2);
  c.closePath();
  c.fill();
  c.fillStyle = mix(metal, '#000000', 0.3);
  c.fillRect(x0 + 22, PAD + 1, half * 2 - 44, 6);
  for (let x = x0 + 28; x < x1 - 26; x += 12) {
    c.fillStyle = rgba(lit, litA);
    c.fillRect(x, PAD + 2.5, 6, 3);
  }
  // the underframe, the bogies and their wheels
  c.fillStyle = '#0c0a10';
  c.fillRect(x0 + 8, bot, half * 2 - 16, 4);
  for (const bx of [x0 + 26, x1 - 26]) {
    c.fillStyle = '#141018';
    c.fillRect(bx - 18, bot + 2, 36, 5);
    for (const dx of [-10, 10]) {
      c.fillStyle = '#1a1620';
      c.beginPath();
      c.arc(bx + dx, bot + 8, 6, 0, TAU);
      c.fill();
      c.strokeStyle = rgba('#9aa0c0', 0.45);
      c.lineWidth = 0.9;
      c.beginPath();
      c.arc(bx + dx, bot + 8, 5.4, Math.PI * 1.1, Math.PI * 1.8);
      c.stroke();
      c.fillStyle = '#5a5668';
      c.beginPath();
      c.arc(bx + dx, bot + 8, 1.4, 0, TAU);
      c.fill();
    }
  }
}

/** The windows' boxes along a car (canvas units). */
function windows(half: number, n: number, maxW = 18, h = 30): { x: number; y: number; w: number; h: number }[] {
  const top = PAD + 14;
  const span = half * 2 - 28;
  const ww = Math.min(maxW, span / n - 9);
  return Array.from({ length: n }, (_, i) => ({ x: PAD + 14 + ((i + 0.5) * span) / n - ww / 2, y: top + 7, w: ww, h }));
}

const goldC = C.slot<HTMLCanvasElement>();
/** The golden saloon: a body of polished gold (the sky's blue in its upper curve, the moon's glint, its own lamps'
 *  warmth along its waist), beaded panels, tall lamplit windows with the feet at them, a cartouche, its headlamp.
 *  Painted once. */
function goldImg(): HTMLCanvasElement {
  if (goldC.v) return goldC.v;
  const [c, x] = carCanvas(GH);
  const top = PAD + 14;
  const bot = PAD + CAR_H - 14;
  carBody(x, GH);
  // polished gold, as a mirror of what's round it: the blue of the sky in its upper curve, the pale horizon caught in a
  // bright line, the dark gorge below it, the river's glimmer in its lower curve as it turns under (seen from below)
  const g = x.createLinearGradient(0, top, 0, bot);
  g.addColorStop(0, '#8a92b8');
  g.addColorStop(0.06, '#fff4c8');
  g.addColorStop(0.16, '#f4c858');
  g.addColorStop(0.3, '#ffe8a0');
  g.addColorStop(0.34, '#d89a30');
  g.addColorStop(0.62, '#9a6018');
  g.addColorStop(0.82, '#6a3c0c');
  g.addColorStop(0.9, '#b88a48');
  g.addColorStop(1, '#3a2006');
  x.fillStyle = g;
  x.fill();
  x.save();
  x.clip();
  // round at its ends: darker as the body turns away
  const eg = x.createLinearGradient(PAD, 0, PAD + GH * 2, 0);
  eg.addColorStop(0, rgba('#1a0c02', 0.55));
  eg.addColorStop(0.08, rgba('#1a0c02', 0));
  eg.addColorStop(0.92, rgba('#1a0c02', 0));
  eg.addColorStop(1, rgba('#1a0c02', 0.45));
  x.fillStyle = eg;
  x.fillRect(PAD, top, GH * 2, bot - top);
  // the beading: panels between the windows, a lit edge and a shadow
  const wins = windows(GH, 3, 40, 38);
  for (const wn of wins) {
    x.strokeStyle = rgba('#5a3408', 0.6);
    x.lineWidth = 1.2;
    x.strokeRect(wn.x - 3, wn.y - 3, wn.w + 6, wn.h + 6);
    x.strokeStyle = rgba('#fff0b0', 0.6);
    x.lineWidth = 0.7;
    x.strokeRect(wn.x - 2.2, wn.y - 2.2, wn.w + 4.4, wn.h + 4.4);
  }
  x.strokeStyle = rgba('#5a3408', 0.5);
  x.lineWidth = 1;
  x.strokeRect(PAD + 6, bot - 12, GH * 2 - 12, 8);
  x.strokeStyle = rgba('#fff0b0', 0.4);
  x.strokeRect(PAD + 6.8, bot - 11.2, GH * 2 - 13.6, 6.4);
  // rivets along its sill and its waist, each a lit dot over a dark one
  for (let rx = PAD + 10; rx < PAD + GH * 2 - 8; rx += 7) {
    for (const ry of [bot - 2.5, top + 4.5]) {
      x.fillStyle = rgba('#4a2a06', 0.7);
      x.fillRect(rx + 0.4, ry + 0.4, 1.4, 1.4);
      x.fillStyle = rgba('#fff4c0', 0.8);
      x.fillRect(rx, ry, 1, 1);
    }
  }
  // the moon's glint along its shoulder, the sky's sheen
  const sh = x.createLinearGradient(PAD, 0, PAD + GH * 2, 0);
  sh.addColorStop(0, rgba('#ffffff', 0));
  sh.addColorStop(0.7, rgba('#ffffff', 0.5));
  sh.addColorStop(0.8, rgba('#ffffff', 0.9));
  sh.addColorStop(0.9, rgba('#ffffff', 0.3));
  sh.addColorStop(1, rgba('#ffffff', 0));
  x.fillStyle = sh;
  x.fillRect(PAD, top + 1.5, GH * 2, 2.2);
  x.restore();
  // the windows: lamplit rooms, curtains drawn back, a foot at three of them
  for (const [i, wn] of wins.entries()) {
    const wg = x.createLinearGradient(0, wn.y, 0, wn.y + wn.h);
    wg.addColorStop(0, '#ffd890');
    wg.addColorStop(0.25, '#a8502a');
    wg.addColorStop(1, '#3a120c');
    x.fillStyle = wg;
    x.fillRect(wn.x, wn.y, wn.w, wn.h);
    const foot = FEET.find((f) => f.win === i);
    if (foot) {
      const f = footNow(foot.id);
      x.save();
      x.beginPath();
      x.rect(wn.x, wn.y, wn.w, wn.h);
      x.clip();
      drawLitFoot(x, f, STANCES.rest, wn.x + wn.w / 2, wn.y + wn.h - 2, 30, 34);
      x.restore();
    }
    // curtains tied back at its sides
    x.fillStyle = '#8a1a22';
    x.beginPath();
    x.moveTo(wn.x, wn.y);
    x.lineTo(wn.x + 4, wn.y);
    x.quadraticCurveTo(wn.x + 1, wn.y + wn.h * 0.5, wn.x + 3, wn.y + wn.h);
    x.lineTo(wn.x, wn.y + wn.h);
    x.closePath();
    x.fill();
    x.beginPath();
    x.moveTo(wn.x + wn.w, wn.y);
    x.lineTo(wn.x + wn.w - 4, wn.y);
    x.quadraticCurveTo(wn.x + wn.w - 1, wn.y + wn.h * 0.5, wn.x + wn.w - 3, wn.y + wn.h);
    x.lineTo(wn.x + wn.w, wn.y + wn.h);
    x.closePath();
    x.fill();
    x.fillStyle = rgba('#ffffff', 0.25);
    x.fillRect(wn.x + 1, wn.y + 1, wn.w * 0.3, 2);
  }
  // the lamps' light spilling round the windows onto the gold
  x.save();
  carBody(x, GH);
  x.clip();
  x.globalCompositeOperation = 'lighter';
  for (const wn of wins) {
    const gg = x.createRadialGradient(wn.x + wn.w / 2, wn.y + wn.h / 2, wn.w * 0.4, wn.x + wn.w / 2, wn.y + wn.h / 2, wn.w * 1.1);
    gg.addColorStop(0, rgba('#ffb050', 0.16));
    gg.addColorStop(1, rgba('#ffb050', 0));
    x.fillStyle = gg;
    x.fillRect(wn.x - wn.w, wn.y - wn.h, wn.w * 3, wn.h * 3);
  }
  x.restore();
  // the cartouche between the middle windows: a gold oval, two crossed strokes
  const cx = PAD + GH;
  const cy = bot - 8;
  x.fillStyle = '#ffe080';
  x.beginPath();
  x.ellipse(cx, cy, 9, 5.5, 0, 0, TAU);
  x.fill();
  x.strokeStyle = '#6a3a08';
  x.lineWidth = 1;
  x.stroke();
  x.beginPath();
  x.moveTo(cx - 4, cy + 3);
  x.lineTo(cx + 4, cy - 3);
  x.moveTo(cx + 4, cy + 3);
  x.lineTo(cx - 4, cy - 3);
  x.stroke();
  carRoofAndBogies(x, GH, '#c89a3a', '#ffe0a0', 0.9);
  // the headlamp at its front end (the right)
  const hx = PAD + GH * 2 - 2;
  const hy = bot - 6;
  x.fillStyle = '#fff8e0';
  x.beginPath();
  x.arc(hx, hy, 3.2, 0, TAU);
  x.fill();
  goldC.v = c;
  return c;
}

const plainC = C.slot<{ body: HTMLCanvasElement; lamps: HTMLCanvasElement }>();
/** A plain carriage: dull dark green, its paint worn, small windows; its lamps on their own canvas (they go out). */
function plainImg(): { body: HTMLCanvasElement; lamps: HTMLCanvasElement } {
  if (plainC.v) return plainC.v;
  const [c, x] = carCanvas(PH);
  const top = PAD + 14;
  const bot = PAD + CAR_H - 14;
  carBody(x, PH);
  const g = x.createLinearGradient(0, top, 0, bot);
  g.addColorStop(0, '#8a94b0');
  g.addColorStop(0.1, '#3e5048');
  g.addColorStop(0.5, '#2a3a34');
  g.addColorStop(1, '#101a16');
  x.fillStyle = g;
  x.fill();
  const wins = windows(PH, 6, 14, 28);
  for (const wn of wins) {
    x.fillStyle = '#0a0c10';
    x.fillRect(wn.x, wn.y + 2, wn.w, wn.h - 6);
  }
  x.strokeStyle = rgba('#8a9a90', 0.25);
  x.lineWidth = 0.8;
  x.beginPath();
  x.moveTo(PAD + 4, bot - 6);
  x.lineTo(PAD + PH * 2 - 4, bot - 6);
  x.stroke();
  carRoofAndBogies(x, PH, '#2a2e3a', '#ffc070', 0);
  const [lc, lx] = carCanvas(PH);
  for (const [i, wn] of wins.entries()) {
    lx.fillStyle = rgba('#e8a050', 0.75);
    lx.fillRect(wn.x, wn.y + 2, wn.w, wn.h - 6);
    if (i === 2) {
      const f = footNow('clara');
      lx.save();
      lx.beginPath();
      lx.rect(wn.x, wn.y + 2, wn.w, wn.h - 6);
      lx.clip();
      drawLitFoot(lx, f, STANCES.rest, wn.x + wn.w / 2, wn.y + wn.h + 2, 26, 34);
      lx.restore();
    }
  }
  plainC.v = { body: c, lamps: lc };
  return plainC.v;
}

function footNow(id: string): LitFoot {
  const g = footSteps(id);
  let s = g.next();
  while (!s.done) s = g.next();
  return s.value;
}

/** Draw a car with its middle at x. */
function drawCar(ctx: Ctx, img: HTMLCanvasElement, half: number, x: number, a = 1): void {
  if (a <= 0.01) return;
  ctx.globalAlpha = a;
  ctx.drawImage(img, x - half - PAD, RAIL - CAR_H - PAD + 8);
  ctx.globalAlpha = 1;
}

/** The train at t: the plain cars, the golden one, the coupling's flash, the gold car's light on the viaduct and in the
 *  river, the streaks of its windows as it runs away. */
function train(ctx: Ctx, t: number): void {
  const { x: gx, v } = goldX(t);
  const { x: px, lamps } = plainX(t);
  const pl = plainImg();
  const gold = goldImg();
  const fast = sat((v - 40) / 300);
  // (the tunnel's mouth hides what's still inside)
  ctx.save();
  ctx.beginPath();
  ctx.rect(PORT_X, 0, W - PORT_X + 40, H);
  ctx.clip();
  // the light of the cars on the viaduct's face under them and on the rail
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [i, off] of [0, BEHIND[1] - BEHIND[0]].entries()) {
    const x = px - off;
    if (x > -PH && x < W + PH) {
      ctx.save();
      ctx.translate(x, CORNICE + 6);
      ctx.scale(2.2, 0.5);
      glowFast(ctx, 0, 0, 40, '#ffa850', 0.16 * lamps * (1 - i * 0.2));
      ctx.restore();
    }
  }
  if (gx > -GH && gx < W + GH) {
    ctx.save();
    ctx.translate(gx, CORNICE + 10);
    ctx.scale(2.4, 0.6);
    glowFast(ctx, 0, 0, 50, '#ffc860', 0.34);
    ctx.restore();
    glowFast(ctx, gx, RAIL - CAR_H * 0.45, GH * 1.4, '#ffd070', 0.06);
  }
  ctx.restore();
  // the plain carriages: their lamps going out as they fall back into the dark of the tunnel
  for (const off of [0, BEHIND[1] - BEHIND[0]]) {
    const x = px - off;
    if (x < PORT_X - PH || x > W + PH) continue;
    drawCar(ctx, pl.body, PH, x, 1);
    drawCar(ctx, pl.lamps, PH, x, lamps);
    // (darkening as they go back into the tunnel's shadow)
    const dark = sat((PORT_X + 140 - x) / 200) * (1 - lamps);
    if (dark > 0.02) {
      ctx.fillStyle = rgba('#05060e', 0.5 * dark);
      ctx.fillRect(x - PH, RAIL - CAR_H + 8, PH * 2, CAR_H - 6);
    }
  }
  // the plain ones' brakes biting as they coast to a stop: sparks off their wheels, dying away
  const kb = (t - T.unhook) / (T.stop - T.unhook + 0.2);
  if (kb > 0 && kb < 1) {
    ctx.fillStyle = rgba('#ffd090', 0.9 * (1 - kb));
    for (const off of [0, BEHIND[1] - BEHIND[0]]) {
      for (let i = 0; i < 10; i++) {
        const ph = (kb * 4 + i * 0.173) % 1;
        const bx = px - off + (i % 2 ? PH - 26 : -PH + 26) + (i % 4 < 2 ? -10 : 10);
        ctx.fillRect(bx + ph * 26, RAIL - 2 - ph * 8 + ph * ph * 30, 1.4, 1.4);
      }
    }
  }
  // the couplings: while hooked, a link between the cars; at the unhook a flash and sparks
  const ku = t - T.unhook;
  const cx = gx - GH - GAP / 2;
  if (t < T.unhook || t >= T.out) {
    ctx.strokeStyle = '#1a1418';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - GAP, RAIL - 12);
    ctx.lineTo(cx + GAP, RAIL - 12);
    ctx.stroke();
  }
  // the light streaks behind the gold car's windows as it runs away, and a glow of speed round it
  // (fading as the car runs off the card's edge, gone before the next one comes out of the tunnel)
  const away = 1 - sstep(W - 120, W + 60, gx - GH);
  if (fast * away > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = away;
    for (const wn of windows(GH, 3, 40, 38)) {
      const y = RAIL - CAR_H - PAD + 8 + wn.y + wn.h / 2;
      const x1 = gx - GH - PAD + wn.x;
      const len = 30 + fast * 320;
      const g = ctx.createLinearGradient(x1 - len, 0, x1, 0);
      g.addColorStop(0, rgba('#ffb040', 0));
      g.addColorStop(1, rgba('#ffd890', 0.55 * fast));
      ctx.fillStyle = g;
      ctx.fillRect(x1 - len, y - wn.h * 0.3, len, wn.h * 0.6);
    }
    ctx.restore();
  }
  // its contact with the rail: shadow under its bogies on the deck
  for (const bx of [gx - GH + 26, gx + GH - 26]) {
    ctx.save();
    ctx.translate(bx, RAIL);
    ctx.scale(1, 0.18);
    glowFast(ctx, 0, 0, 30, '#05060c', 0.7);
    ctx.restore();
  }
  drawCar(ctx, gold, GH, gx);
  // its headlamp's beam ahead along the rail
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const hx = gx + GH;
  const hy = RAIL - 20;
  // (coming on as it leaves the tunnel)
  ctx.globalAlpha = t >= T.out ? sstep(T.out, T.out + 0.35, t) : 1;
  glowFast(ctx, hx, hy, 16, '#fff4d0', 0.8);
  const bg = ctx.createLinearGradient(hx, 0, hx + 150, 0);
  bg.addColorStop(0, rgba('#fff0c0', 0.3));
  bg.addColorStop(1, rgba('#fff0c0', 0));
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(hx, hy - 3);
  ctx.lineTo(hx + 150, hy - 18);
  ctx.lineTo(hx + 150, hy + 10);
  ctx.lineTo(hx, hy + 3);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  // the gold's shine travelling along it (a glint sweeping its flank every two seconds)
  const gp = (t * 0.5) % 1;
  glowFast(ctx, gx - GH + 12 + gp * (GH * 2 - 24), RAIL - CAR_H + 22, 12, '#fffbe0', 0.5 * Math.sin(gp * Math.PI));
  if (ku >= 0 && ku < 0.9) {
    const a = Math.exp(-ku * 5);
    glowFast(ctx, cx, RAIL - 12, 30, '#fff0c0', 0.9 * a);
    ctx.fillStyle = rgba('#fff6d0', a);
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i - 4.5) * 0.3;
      const d = ku * (60 + i * 6);
      ctx.fillRect(cx + Math.cos(ang) * d, RAIL - 12 + Math.sin(ang) * d + ku * ku * 120, 1.6, 1.6);
    }
  }
  // sparks off its wheels as it picks up speed
  if (fast > 0.05) {
    ctx.fillStyle = rgba('#ffe0a0', 0.8 * fast);
    for (let i = 0; i < 8; i++) {
      const ph = (t * 3 + i * 0.137) % 1;
      const bx = gx - GH + 26 + (i % 2) * (GH * 2 - 52);
      ctx.fillRect(bx - ph * 40, RAIL - 4 + ph * ph * 22, 1.4, 1.4);
    }
  }
  ctx.restore();
  ctx.restore();
  // the tunnel's glow as the next train comes up it
  const glow = sstep(T.out - 0.6, T.out, t) * (1 - sstep(T.out + 0.3, T.out + 0.9, t));
  if (glow > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, PORT_X - 4, RAIL - 30, 46, '#ffc860', 0.5 * glow);
    ctx.restore();
  }
}

/** The train's lights in the river: each lit car laid in the water as long vertical streaks under it, broken by the
 *  current. */
function reflections(ctx: Ctx, t: number): void {
  const { x: gx, v } = goldX(t);
  const { x: px, lamps } = plainX(t);
  const fast = sat((v - 40) / 300);
  ctx.save();
  ctx.beginPath();
  ctx.rect(PORT_X, WATER, W, H - WATER);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  const streak = (x: number, half: number, col: string, a: number, smear: number) => {
    if (a < 0.01 || x < -half || x > W + half) return;
    for (let i = 0; i < 6; i++) {
      const sx = x - half + ((i + 0.5) / 6) * half * 2;
      const wob = Math.sin(t * w(3) + i * 1.7) * 2;
      ctx.save();
      ctx.translate(sx + wob - smear * 0.5, WATER + 70);
      ctx.scale(0.12 + smear / 120, 1);
      glowFast(ctx, 0, 0, 60, col, a);
      ctx.restore();
    }
  };
  streak(px, PH, '#e8a050', 0.12 * lamps, 0);
  streak(px - (BEHIND[1] - BEHIND[0]), PH, '#e8a050', 0.1 * lamps, 0);
  streak(gx, GH, '#ffc860', 0.22, fast * 60);
  // the moon's path on the water under it
  for (let i = 0; i < 18; i++) {
    const y = WATER + 10 + i * 8;
    const ww = 4 + i * 1.4 + Math.sin(t * w(2) + i) * 2;
    ctx.fillStyle = rgba('#dfe6ff', 0.1 * (1 - i / 20) * (0.6 + 0.4 * Math.sin(t * w(5) + i * 2.1)));
    ctx.fillRect(MOON.x - ww / 2 + Math.sin(i * 1.3 + t * w(1)) * 3, y, ww, 1.2);
  }
  ctx.restore();
}

function scene(ctx: Ctx, t: number): void {
  reflections(ctx, t);
  train(ctx, t);
}

export const EXCLUSIVE_MENU_CARD: CardSceneSpec = {
  id: 'exclusivemenu',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 400, y: 160, r: 80 },
  // (the list row: the gold car whole, the coupling behind it)
  row: { x: 330, y: 140, w: 230, h: 90 },
  budget: 4.5 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'sky', depth: 1, box: { x: 0, y: 0, w: W, h: WATER + 4 }, draw: (ctx, r) => sky(ctx, r) },
    { id: 'river', depth: 0.45, box: { x: 0, y: WATER - 4, w: W, h: H - WATER + 4 }, draw: (ctx, r) => river(ctx, r) },
    {
      id: 'viaduct',
      depth: 0.5,
      box: { x: 0, y: RAIL - 16, w: W, h: WATER + 14 - RAIL + 16 },
      draw(ctx, r) {
        const k = ctx.getTransform().a || 1;
        ctx.drawImage(viaductImg(r, k), 0, 0, W, WATER + 12);
      },
    },
    { id: 'cliffs', depth: 0.5, box: { x: 0, y: 0, w: 130, h: WATER + 8 }, draw: (ctx, r) => cliffs(ctx, r) },
    { id: 'moment', stillOnly: true, depth: 0.5, motion: 'sprite', box: { x: 0, y: 0, w: W, h: H }, draw: (ctx) => scene(ctx, STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#8a9ad8', 0.05, { warm: '#ffc070', cool: '#3a4a9a', a: 0.2 }),
  shade: cardVignette({ frame: 'full' }, 0.45, '#04060e', 0.5),
};

registerCardScene(EXCLUSIVE_MENU_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      for (const f of [...FEET.map((f) => f.id), 'clara']) yield* footSteps(f);
      goldImg();
      yield;
      plainImg();
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      ctx.save();
      ctx.translate(...k.shift(0.5));
      scene(ctx, t);
      ctx.restore();
    },
  };
});
