// Hot Streak's card (Common: a still; Common batch 10, the gate's HT1, the tomato timer). The card stretches the time a
// combo stays alive, so the picture is a timer pushed past what it's made for: a red wind-up tomato kitchen timer, its
// dial wound well past 60 (past its stop, the pointer in the blank beyond the scale), glowing red-hot from inside, the
// light leaking hot gold through its seam, steam curling off it. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the timer's own red heat, into near-black. It lights
// the sliver of hob it stands on (its reflection in the black glass, the hob's printed rings) and the steam from below.
// The counter-colour is cool: the night's blue from a window up behind on the left, a crisp rim on the timer's edge
// and the leaves, a glint on its gloss and the steam's far side, the window itself a few cool panes in the corner.
//
// Far to near: the dark kitchen wall (a tiled backsplash just lit red near the timer, the window's cool panes); the
// hob's black glass (the timer mirrored in it, its rings); the timer (traced pixel by pixel as a solid with march.ts:
// the ribbed tomato, the dial's printed scale, the seam, the green calyx and stem, every edge inked); the steam.
// All still (a Common has no motion: the shop's pop on buy is shared code).
//
// Scale: the timer stands about 65% of the frame's height, in the middle of the clear band.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, cross, dot, march, norm, normalAt, reflect, sub, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx, makeCanvas } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

/** The colours the shading asks for, parsed once (`hex` parses its string on every call, and these run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));

const W = 560;
const H = 300;
const INK = '#0a0204';

// ——— the timer (world units: its body's radius 1, z up, y away from us; its middle at the origin) ———

const CAM = camera({ cx: 282, cy: 156, k: 960, pitch: (20 * Math.PI) / 180, dist: 9 });

/** The body: a squashed, ribbed tomato (ZS its squash), split at the seam (z = SEAM) into the dial above and the
 *  base below; it stands on the hob at z = FLOOR. */
const ZS = 0.8;
const SEAM = 0.06;
const FLOOR = -ZS + 0.04;
const RIBS = 7;

/** Where the pointer is (its angle round the body: towards us, a little right); the scale's end (60) and its stop. */
const PHI_P = -Math.PI / 2 + 0.12;
const PHI_60 = PHI_P - 0.58;
const PHI_STOP = PHI_60 + 0.105;
/** The scale's numbers every NUM_STEP radians back from 60. */
const NUM_STEP = 0.3;

/** Each part's distance at the last point asked, by id (0 unused): 1 the dial, 2 the base, 3 the calyx's leaves, 4 the stem. */
const D = [9, 9, 9, 9, 9];
const IDS = [1, 2, 3, 4];

/** The calyx's leaves: their angles round the top. */
const LEAVES = [0.3, 1.55, 2.8, 4.0, 5.2];

function body(p: V3): number {
  const qx = p[0];
  const qy = p[1];
  const qz = p[2] / ZS;
  const r = Math.hypot(qx, qy, qz);
  const phi = Math.atan2(qy, qx);
  // the ribs: shallow grooves down the sides, fading to the poles; a dimple at the top round the stem
  const side = 1 - Math.min(1, (qz / Math.max(r, 1e-6)) ** 2);
  const rib = 0.07 * (0.5 - 0.5 * Math.cos(RIBS * phi)) ** 2 * side;
  const dimple = 0.12 * Math.exp(-((Math.hypot(qx, qy) / 0.32) ** 2)) * smooth(0, 0.6, qz);
  return (r - 1 + rib + dimple) * 0.78;
}

function parts(p: V3): void {
  const b = body(p);
  // the seam: a fine gap round the waist between the dial and the base
  const gap = 0.012 - Math.abs(p[2] - SEAM);
  const bb = Math.max(b, Math.min(gap, -b - 0.05));
  D[1] = Math.max(bb, SEAM - p[2]);
  D[2] = Math.max(bb, p[2] - SEAM);
  // the calyx: five leaves lying on the top, each a flattened, pointed lobe curling up at its tip
  let lv = 9;
  for (const a of LEAVES) {
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const u = p[0] * ca + p[1] * sa;
    const w = -p[0] * sa + p[1] * ca;
    const along = u - 0.05;
    const len = 0.46;
    const t = Math.max(0, Math.min(1, along / len));
    const hw = 0.11 * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.05)) + 0.01;
    const top = ZS * Math.sqrt(Math.max(0, 1 - (u * u + w * w))) + 0.015 + 0.12 * t * t;
    const dz = p[2] - top;
    const dl = Math.max(Math.abs(w) - hw, Math.max(-along, along - len), Math.abs(dz) - 0.025);
    lv = Math.min(lv, dl);
  }
  D[3] = lv * 0.8;
  // the stem: a short knurled knob, bent
  const sx = p[0] - 0.04 * Math.max(0, p[2] - ZS);
  D[4] = Math.max(Math.hypot(sx, p[1]) - 0.075, Math.abs(p[2] - (ZS + 0.06)) - 0.13);
}
function bound(p: V3): number {
  return Math.hypot(p[0], p[1], p[2] / 1.05) - 1.12;
}
function sdf(p: V3): number {
  const b = bound(p);
  if (b > 0.1) return b;
  parts(p);
  let m = 9;
  for (const i of IDS) m = Math.min(m, D[i]);
  return m;
}
function partAt(p: V3): number {
  parts(p);
  let m = 9;
  let id = 0;
  for (const i of IDS) {
    if (D[i] < m) {
      m = D[i];
      id = i;
    }
  }
  return id;
}

// ——— the light ———

/** The window's cool light: towards it (up, left, behind the timer). */
const COOL = norm([-0.75, 0.55, 0.45]);
const COOL_C = hx('#5ac0ff');
/** Two directions across the window as the gloss sees it (level, and up), for its panes' reflection. */
const COOL_U = norm([-COOL[1], COOL[0], 0]);
const COOL_V = norm(cross(COOL, COOL_U));

const L = keyLight({ x: 282, y: 150, col: '#ff3a18', reach: 360, dark: '#0a0306', fill: '#1a0a18', hot: '#ffe0a0', rimCol: '#ff9a60' });

/** The printed scale, as a mask: a strip of the dial's band unrolled (x along the angle, y down the band). */
interface Scale {
  w: number;
  h: number;
  a: Uint8ClampedArray;
}
const BAND_TOP = SEAM + 0.36;
const BAND_BOT = SEAM + 0.035;
const PHI0 = PHI_P - 2.4;
const PHI1 = PHI_P + 0.9;

/** The scale for this paint: built by the first layer that asks, let go by the timer's layer (the last). */
let scaleMemo: Scale | null = null;
const scale = (): Scale => (scaleMemo ??= makeScale());

function makeScale(): Scale {
  const w = 900;
  const h = 60;
  const [cv, cx] = makeCanvas(w, h);
  const xOf = (phi: number): number => ((phi - PHI0) / (PHI1 - PHI0)) * w;
  cx.fillStyle = '#f00';
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  cx.font = 'bold 34px "Lilita One", "Fredoka", sans-serif';
  // the numbers, every five minutes up to 60, and the ticks between them
  for (let i = 0; i <= 6; i++) {
    const phi = PHI_60 - i * NUM_STEP;
    cx.fillText(String(60 - i * 5), xOf(phi), h * 0.42);
    for (let j = 1; j < 5 && i > 0; j++) {
      const tp = xOf(phi + (j * NUM_STEP) / 5);
      cx.fillRect(tp - 1.5, h * 0.84, 3, h * 0.16);
    }
    cx.fillRect(xOf(phi) - 2.5, h * 0.78, 5, h * 0.22);
  }
  // the stop: a heavy bar at the end of the scale
  cx.fillRect(xOf(PHI_STOP) - 10, 0, 20, h);
  // past it, the scale carried on by hand: 65, 70, 75 scratched in, uneven, the last over the pointer
  cx.font = 'italic 700 34px "Fredoka", sans-serif';
  for (let i = 1; i <= 3; i++) {
    const phi = PHI_60 + 0.04 + i * 0.18;
    for (const pass of [0, 1]) {
      // (first its halo in the blue channel, then the gouge itself in the green)
      cx.save();
      cx.translate(xOf(phi), h * 0.42 + (i % 2) * 3);
      cx.rotate(-0.14 + 0.09 * i);
      cx.fillStyle = pass ? '#0f0' : '#00f';
      cx.shadowColor = pass ? 'transparent' : '#00f';
      cx.shadowBlur = pass ? 0 : 6;
      cx.fillText(String(60 + i * 5), 0, 0);
      cx.restore();
    }
    cx.fillStyle = '#0f0';
    cx.fillRect(xOf(phi) - 2, h * 0.8, 4, h * 0.2);
    cx.fillStyle = '#f00';
  }
  const a = cx.getImageData(0, 0, w, h).data;
  cv.width = cv.height = 0;
  return { w, h, a };
}

/** The scale's ink at a point of the dial (0 … 1). */
function scaleAt(sc: Scale, phi: number, z: number, ch = 0): number {
  if (z <= BAND_BOT || z > BAND_TOP || phi < PHI0 || phi >= PHI1) return 0;
  const x = Math.floor(((phi - PHI0) / (PHI1 - PHI0)) * sc.w);
  const y = Math.floor(((BAND_TOP - z) / (BAND_TOP - BAND_BOT)) * sc.h);
  // (the printed scale in the red channel's ink, the scratched numbers in the green's)
  const q = (y * sc.w + x) * 4;
  return sc.a[q + 3] > 0 ? sc.a[q + ch] / 255 : 0;
}

/** The timer's heat seen through its shell at a point: hot gold where the shell faces us (thin to the eye), deep red
 *  towards its edges, hotter in the ribs' grooves and near the seam. */
function heat(n: V3, d: V3, p: V3): RGB {
  const nv = Math.max(0, -dot(n, d));
  const phi = Math.atan2(p[1], p[0]);
  const groove = (0.5 - 0.5 * Math.cos(RIBS * phi)) ** 2;
  let k = smooth(0.3, 0.85, nv) * 0.5 + nv * 0.22 + 0.15 * groove * nv + 0.25 * Math.exp(-(((p[2] - SEAM) / 0.1) ** 2));
  // the ribs' valleys: the plastic thinnest there, a crisp hotter line down each
  k += 0.2 * smooth(0.86, 0.94, groove) * (0.3 + nv);
  // the heat's not even: a slow mottle, as if the inside glows through thicker and thinner plastic
  k *= 0.85 + 0.3 * fbm(phi * 2.5 + 3, p[2] * 3, 3);
  const c = k < 0.45 ? lerp3(hx('#4a0404'), hx('#d8240a'), k / 0.45) : lerp3(hx('#d8240a'), hx('#ffc040'), Math.min(1, (k - 0.45) / 0.5));
  return c;
}

/** The cool window on a point: a crisp rim on edges turned to it, a hard glint in the gloss. */
function coolOn(c: RGB, n: V3, d: V3, gloss: number, rim = 1): RGB {
  const nv = Math.max(0, -dot(n, d));
  const nc = dot(n, COOL);
  c = add3(c, COOL_C, rim * 2.4 * (1 - nv) ** 2 * smooth(0, 0.3, nc));
  const r = reflect(d, n);
  const rk = Math.max(0, dot(r, COOL));
  c = add3(c, hx('#e8f4ff'), gloss * 0.25 * rk ** 8);
  // the window mirrored in the gloss: its four panes, crisp, cut by the mullions
  const a = dot(r, COOL_U);
  const b = dot(r, COOL_V);
  if (rk > 0 && Math.abs(a) < 0.26 && Math.abs(b) < 0.32 && Math.abs(a) > 0.025 && Math.abs(b - 0.02) > 0.025) {
    c = add3(c, hx('#d8ecff'), gloss * 1.2 * smooth(0.26, 0.22, Math.abs(a)) * smooth(0.32, 0.28, Math.abs(b)));
  }
  return c;
}

function shade(id: number, p: V3, n: V3, d: V3, sc: Scale): RGB {
  const phi = Math.atan2(p[1], p[0]);
  if (id === 1 || id === 2) {
    let c = heat(n, d, p);
    // the seam's lips: light leaking out between dial and base, white-gold
    const sz = Math.abs(p[2] - SEAM);
    if (sz < 0.035) c = lerp3(c, hx('#fff0b0'), smooth(0.035, 0.014, sz));
    if (id === 1) {
      // the dial's printed scale, dark against the glow; beyond the stop, the blank the pointer has been wound into,
      // scorched and crazed with hot cracks
      const ink = scaleAt(sc, phi, p[2]);
      if (ink > 0) c = lerp3(c, hx('#1a0402'), ink * 0.92);
      if (phi > PHI_STOP + 0.04 && phi < PHI1 && p[2] > SEAM + 0.02 && p[2] < BAND_TOP + 0.05) {
        // the numbers someone scratched on past the stop (65, 70, 75), gouged into the plastic so the heat shows
        // through them white-hot, each with a dark lip
        const sc2 = scaleAt(sc, phi, p[2], 1);
        if (sc2 > 0) c = lerp3(c, hx('#ffffff'), sc2);
        else {
          const lip = Math.max(scaleAt(sc, phi - 0.006, p[2] + 0.006, 1), scaleAt(sc, phi + 0.004, p[2] - 0.008, 1));
          if (lip > 0) c = lerp3(c, hx('#3a0604'), 0.8 * lip);
          // the white heat glowing out round them
          else c = add3(c, hx('#ffd060'), 0.4 * scaleAt(sc, phi, p[2], 2));
        }
      }
    } else {
      // the pointer: a dark triangle on the base just under the seam, pointing up at the dial
      const dp = phi - PHI_P;
      const zz = SEAM - p[2];
      if (zz > 0.03 && zz < 0.17 && Math.abs(dp) < (zz - 0.03) * 0.55) c = lerp3(c, hx('#1a0402'), 0.95);
    }
    return coolOn(c, n, d, 1);
  }
  if (id === 3 || id === 4) {
    // the calyx and the stem: green plastic, opaque, lit from below by the body's heat (red on their undersides and
    // edges), the window's cool on their tops
    const up = n[2];
    let c: RGB = mul3(hx('#3a8a22'), 0.4 + 0.3 * up + 0.12 * fbm(p[0] * 20, p[1] * 20, 2));
    c = add3(c, hx('#ff4818'), 0.55 * Math.max(0, -up + 0.3));
    c = add3(c, hx('#4a9a2a'), 0.3 * Math.max(0, up));
    if (id === 4) c = mul3(c, 0.85 + 0.3 * smooth(-0.3, 0.3, Math.sin(Math.atan2(p[1], p[0]) * 10)));
    return coolOn(c, n, d, 0.35, 0.25);
  }
  return [0, 0, 0];
}

function inkW(a: number, b: number): number {
  if (!a || !b) return 3.8;
  if ((a === 1 && b === 2) || (a === 2 && b === 1)) return 0;
  return 1.8;
}

function paintTimer(ctx: Ctx): void {
  const sc = scale();
  scaleMemo = null;
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    const d = CAM.ray(x, y);
    const t = march(sdf, eye, d, 6, 12, 0.0015, 90);
    if (t < 0) return null;
    const p = addV(eye, d, t);
    const id = partAt(p);
    return { id, c: shade(id, p, normalAt(sdf, p, 0.004), d, sc) };
  };
  traceSolid(ctx, { x: 120, y: 10, w: 330, h: 250 }, 2, sample, inkW, hex(INK), 70);
}

// ——— the kitchen in the dark ———

/** The timer's heat on a point at (world) p, a surface facing n: its falloff from the body's middle. */
function glowOn(p: V3, n: V3): number {
  const t = sub([0, 0, 0], p);
  const dl = Math.hypot(...t);
  const lam = Math.max(0, dot(n, [t[0] / dl, t[1] / dl, t[2] / dl]));
  return (lam * 1.0) / (1 + ((dl - 0.9) / 0.9) ** 2);
}

/** The wall behind (a tiled backsplash) and the hob's black glass, pixel by pixel. */
function kitchenPx(x: number, y: number, o: Float32Array, sc: Scale): void {
  const d = CAM.ray(x, y);
  const e = CAM.eye;
  // the hob: a plane at the timer's foot, its front edge a sliver from the card's foot
  const th = d[2] < 0 ? (FLOOR - e[2]) / d[2] : -1;
  const ph: V3 = th > 0 ? addV(e, d, th) : [0, 0, 0];
  const WALL_Y = 2.4;
  if (th > 0 && ph[1] < WALL_Y) {
    if (ph[1] < -1.75) {
      // the hob's front edge: a bevelled lip of glass catching the heat, then the dark below it
      const k = -1.75 - ph[1];
      let c: RGB = k < 0.05 ? mul3(hx('#ff6030'), 0.25 + 1.2 * glowOn(ph, [0, -0.6, 0.8])) : mul3(hx('#120608'), 0.6);
      if (k < 0.012) c = add3(c, hx('#9ac0ff'), 0.25);
      put(o, c);
      return;
    }
    // black glass: the timer's glow pooling round its foot, its printed rings; the timer itself mirrored in it
    // (painted after), and the window's cool glint far back
    const r = Math.hypot(ph[0], ph[1]);
    let c: RGB = mul3(hx('#0a0406'), 0.9 + 0.2 * fbm(ph[0] * 3, ph[1] * 3, 2));
    const pool = (1.3 / (1 + ((r - 0.9) / 0.32) ** 2)) * smooth(0.85, 1.05, r);
    c = add3(c, hx('#ff3010'), 0.42 * pool);
    // the hob's printed rings (a cooking zone round the timer) and a second zone off to the left
    for (const [cx0, cy0, rr] of [[0, 0, 1.55], [0, 0, 1.68], [-2.6, 0.6, 1.2]] as [number, number, number][]) {
      const dr = Math.abs(Math.hypot(ph[0] - cx0, ph[1] - cy0) - rr);
      if (dr < 0.018) c = add3(c, hx('#ff8060'), 0.7 * pool + 0.05);
    }
    // the timer mirrored in the black glass: dimmed, fading with the height it's mirrored from
    if (r < 1.5) {
      const rd: V3 = [d[0], d[1], -d[2]];
      const t = march(sdf, ph, rd, 0.004, 4, 0.002, 70);
      if (t > 0) {
        const q = addV(ph, rd, t);
        const id = partAt(q);
        const mc = shade(id, q, normalAt(sdf, q, 0.004), rd, sc);
        c = lerp3(c, mul3(mc, 0.5), 0.9 * smooth(1.3, 0.0, q[2] - FLOOR));
      }
    }
    // the window's light lying along the glass far back: a cool sheen
    const rv: V3 = [d[0], d[1], -d[2]];
    c = add3(c, hx('#6a9ae8'), 0.5 * Math.max(0, dot(rv, COOL)) ** 12);
    put(o, c);
    return;
  }
  // the wall: a tiled backsplash, its glaze catching the timer's red near it and falling into the dark; the window's
  // cool panes up on the left
  const tw = (WALL_Y - e[1]) / d[1];
  const pw = addV(e, d, tw);
  const u = pw[0] / 0.34;
  const v = (pw[2] - FLOOR) / 0.34;
  const fu = u - Math.floor(u);
  const fv = v - Math.floor(v);
  let c: RGB = mul3(hx('#2a2026'), 0.85 + 0.25 * hash(Math.floor(u), Math.floor(v)));
  const grout = fu < 0.05 || fv < 0.05;
  if (grout) c = mul3(c, 0.3);
  const g = glowOn(pw, [0, -1, 0]) * 0.95;
  c = mul3(c, 0.05 + g);
  c = add3(c, hx('#ff2a0c'), 0.06 * g);
  // each tile's glaze: a hot glint on its upper edge where it faces the timer
  if (!grout && fv > 0.85 && fv < 0.93) c = add3(c, hx('#ff8050'), 0.5 * g);
  // the window: four cool panes, its frame dark, far up on the left
  const wx = pw[0] + 2.2;
  const wz = pw[2] - 0.55;
  // its cool light on the tiles round it
  c = add3(c, hx('#3a6ab8'), 0.22 * Math.exp(-((wx / 1.3) ** 2 + ((wz + 0.3) / 1.1) ** 2)) * (grout ? 0.4 : 1));
  if (wx > -0.7 && wx < 0.7 && wz > -0.55 && wz < 0.9) {
    const inPane = Math.abs(wx) > 0.04 && Math.abs(wz - 0.15) > 0.04 && wx > -0.64 && wx < 0.64 && wz > -0.49 && wz < 0.84;
    c = inPane ? lerp3(hx('#4a7ad0'), hx('#1c3468'), smooth(0.84, -0.49, wz) * 0.8 + 0.2 * smooth(-0.6, 0.6, wx)) : hx('#06040a');
    // the sill: a lit lip of cool light under it
    if (!inPane && wz < -0.49 && wz > -0.55) c = hx('#5a8ad8');
    if (inPane && hash(Math.floor(wx * 40), Math.floor(wz * 40)) > 0.985) c = add3(c, hx('#ffffff'), 0.5);
  }
  put(o, c);
}

/** The timer's contact on the hob's glass: tight and dark where its foot presses. */
function contact(ctx: Ctx): void {
  const [cx0, cyFoot] = CAM.proj([0, 0, FLOOR]);
  const [, cyTop] = CAM.proj([0, 0, ZS]);
  const h = cyFoot - cyTop;
  L.contact(ctx, cx0, cyFoot, h * 0.36, 4, 1);
  L.contact(ctx, cx0, cyFoot - 1, h * 0.28, 2, 1);
}

/** The steam: crisp, tapering ribbons curling up off the timer (never puffs), lit red from below and cool on their
 *  far side. */
function steam(ctx: Ctx): void {
  const [px, py] = CAM.proj([0, 0, ZS + 0.15]);
  const RIBBONS: [number, number, number, number, number][] = [
    [-40, 10, 96, 0.5, 16],
    [-8, 0, 132, 2.4, 20],
    [30, 8, 104, 4.3, 15],
    [58, 22, 74, 1.2, 11],
  ];
  ctx.save();
  for (const [ox, oy, h, ph, w] of RIBBONS) {
    const N = 26;
    const left: [number, number][] = [];
    const right: [number, number][] = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const x = px + ox + Math.sin(t * 5.8 + ph) * 12 * t + 18 * t * t;
      const y = py + oy - t * h;
      const hw = (w / 2) * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.95)) * (1 - 0.35 * t);
      left.push([x - hw, y]);
      right.push([x + hw, y]);
    }
    const g = ctx.createLinearGradient(0, py + oy, 0, py + oy - h);
    g.addColorStop(0, 'rgba(255, 120, 80, 0)');
    g.addColorStop(0.12, 'rgba(255, 170, 130, 0.9)');
    g.addColorStop(0.55, 'rgba(210, 160, 190, 0.55)');
    g.addColorStop(1, 'rgba(160, 190, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    left.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
    ctx.closePath();
    ctx.fill();
    // the cool window's edge on its left side, a crisp line
    const gc = ctx.createLinearGradient(0, py + oy, 0, py + oy - h);
    gc.addColorStop(0, 'rgba(150, 200, 255, 0)');
    gc.addColorStop(0.3, 'rgba(170, 210, 255, 0.75)');
    gc.addColorStop(1, 'rgba(170, 210, 255, 0)');
    ctx.strokeStyle = gc;
    ctx.lineWidth = 2;
    ctx.beginPath();
    left.forEach(([x, y], i) => (i ? ctx.lineTo(x + 0.7, y) : ctx.moveTo(x + 0.7, y)));
    ctx.stroke();
  }
  ctx.restore();
}

function kitchen(ctx: Ctx): void {
  const sc = scale();
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, (x, y, o) => kitchenPx(x, y, o, sc));
  L.surround(ctx, 0.75);
  contact(ctx);
  L.bloom(ctx, 0.4, 150);
}

export const STREAK_CARD: CardSceneSpec = {
  id: 'streak',
  frame: 'window',
  motion: 'still',
  focus: { x: 282, y: 150, r: 105 },
  budget: 1.5 * 1048576,
  layers: [
    { id: 'kitchen', draw: (ctx) => kitchen(ctx) },
    {
      id: 'timer',
      draw: (ctx) => {
        paintTimer(ctx);
        steam(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.1, cool: 0.3, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.45, 0.4),
};

registerCardScene(STREAK_CARD);
